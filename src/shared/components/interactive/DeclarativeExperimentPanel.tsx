import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import {
  EXP_RUN_DEBOUNCE_MS,
  createExperimentEventCollector,
} from '@shared/services/submission/trace';
import type {
  ExperimentModel,
  ExperimentParamDefinition,
  ExperimentRunRecord,
} from '@shared/experiment/types';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';
import type { ExperimentClassNames } from './presentation';

/**
 * 声明式共享实验流程（hci.experiment.simulation，HCI-CP-02）。
 *
 * 相同实验操作流程可装载不同任务模型：任务通过 `experiment` 提供参数
 * 定义、计算与结果渲染；本组件只编排操作与采集（不复制任务计算模型）。
 *
 * 采集（hci-common-l2-contract v1.1.0 实验边界）：
 * - 修改参数 → SET_EXP_PARAM（前后值保留；同值重复选择不产生事件）；
 * - 运行 → EXECUTE_EXP（param_snapshot/result_snapshot/run_seq 与运行记录
 *   一一对应；相同参数在 expRunDebounceMs 窗口内的重复运行被抑制——
 *   已确认的防双击抑制）；
 * - 重置 → RESET_EXP（重置前状态保留在 param_snapshot_before_reset）。
 *
 * 实例隔离：每个面板实例持有独立采集器（run_seq/reset_count/抑制窗口）
 * 与运行历史（previous/lastRun），expRunId 以 instanceId 为前缀。
 * 系统初始呈现不产生任何实验事件，不冒充学生操作。
 */
/**
 * 声明式共享实验流程外壳：按「页面+实例+模型」身份 keyed 重挂内部作用域
 * 组件（R2a）。keyed 重挂是唯一的状态重建机制——不使用渲染期 ref 改写
 * （该方案在 StrictMode 二渲与并发挂起切页下会丢弃渲染/跳过 state 重建，
 * 导致显示与记录失配）。身份变化 = 全新实验会话。
 *
 * 呈现层可选 props（HCI-CP-06，承接 CP-05 multiline/maxLength 先例）：
 * runLabel/resetLabel 只影响运行/重置按钮文案，不改变采集语义、值结构
 * 与组件声明（configKeys/版本不变，任务包身份不受影响）；调用方按任务
 * 原有按钮文字提供（如蜂蜜原面板"计时开始"），任务侧经声明
 * presentation.runLabel 同源覆盖（变更升 declarationVersion 被 sync 捕获）。
 */
export interface DeclarativeExperimentPanelProps {
  instance: InstanceDeclaration;
  experiment: ExperimentModel;
  /** 运行按钮文案（默认"开始实验"） */
  runLabel?: string;
  /** 重置按钮文案（默认"重置"） */
  resetLabel?: string;
  /**
   * 重置时保留当前参数选择（默认 false=重置同时回到初始参数——
   * 现行共享行为，既有模块不受影响）。HCI-CP-06：蜂蜜任务原面板的
   * 重置语义为"只清实验结果不改已选温度"，经蜂蜜适配层启用本开关；
   * RESET_EXP 事件语义不变（param_snapshot_before_reset 记重置前参数）。
   */
  preserveParamsOnReset?: boolean;
  classNames?: ExperimentClassNames;
  controlsPosition?: 'before-result' | 'after-result';
  /** Reorder the existing controls without reimplementing their state or event handlers. */
  renderControls?: (_parts: {
    parameters: React.ReactNode;
    runButton: React.ReactNode;
    resetButton: React.ReactNode;
  }) => React.ReactNode;
  /** Presentation lock supplied by a task; resetting remains available. */
  busy?: boolean;
}

export default function DeclarativeExperimentPanel({
  instance,
  experiment,
  runLabel = '开始实验',
  resetLabel = '重置',
  preserveParamsOnReset = false,
  classNames,
  controlsPosition,
  renderControls,
  busy,
}: DeclarativeExperimentPanelProps) {
  const { pageDeclaration } = useAssemblyPage();
  const scopeKey = `${pageDeclaration.pageId}::${instance.instanceId}::${experiment.modelId}@${experiment.modelVersion}`;
  return (
    <ExperimentPanelScope
      key={scopeKey}
      instance={instance}
      experiment={experiment}
      runLabel={runLabel}
      resetLabel={resetLabel}
      preserveParamsOnReset={preserveParamsOnReset}
      classNames={classNames}
      controlsPosition={controlsPosition}
      renderControls={renderControls}
      busy={busy}
    />
  );
}

function ExperimentPanelScope({
  instance,
  experiment,
  runLabel,
  resetLabel,
  preserveParamsOnReset,
  classNames = {},
  controlsPosition = 'before-result',
  renderControls,
  busy = false,
}: DeclarativeExperimentPanelProps) {
  const { pageDeclaration, traceLogger, updateInstanceValue } = useAssemblyPage();
  const instanceId = instance.instanceId;

  const initialParamValues = useMemo(
    () =>
      experiment.params.reduce<Record<string, string | number>>((acc, param) => {
        acc[param.paramName] = param.initialValue;
        return acc;
      }, {}),
    [experiment]
  );

  const [paramValues, setParamValues] =
    useState<Record<string, string | number>>(initialParamValues);
  const [runs, setRuns] = useState<ExperimentRunRecord[]>([]);
  const [, setResetCount] = useState(0);

  /**
   * 批处理安全的当前值源（HCI-CP-02）：React 18 会合并同一 act 批内的
   * 多次交互，state 更新器必须保持纯函数——采集与快照发布等副作用不放在
   * 更新器内，读写一律走 ref，state 仅作渲染镜像。
   */
  const paramValuesRef = useRef<Record<string, string | number>>(initialParamValues);
  const runsRef = useRef<ExperimentRunRecord[]>([]);
  const resetCountRef = useRef(0);

  const runIdentityRef = useRef<{ expRunId: string; runSeq: number } | null>(null);

  const collector = useMemo(() => {
    if (!traceLogger) {
      return null;
    }
    const initialSnapshot = experiment.params.reduce<Record<string, unknown>>((acc, param) => {
      acc[param.paramName] = param.initialValue;
      return acc;
    }, {});
    return createExperimentEventCollector({
      standardPageId: pageDeclaration.pageId,
      logger: traceLogger,
      nowMs: () => Date.now(),
      expRunDebounceMs: EXP_RUN_DEBOUNCE_MS,
      // 运行身份由采集器分配并在工厂回调中捕获，保证运行记录与
      // EXECUTE_EXP 事件的 run_seq/exp_run_id 来自同一来源。
      expRunIdFactory: (_pageId: string, runSeq: number) => {
        const expRunId = `${instanceId}_exp_run_${runSeq}`;
        runIdentityRef.current = { expRunId, runSeq };
        return expRunId;
      },
      initialParamSnapshot: initialSnapshot,
      eventMetadata: {
        actor: 'student',
        source_instance_id: instanceId,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    traceLogger,
    pageDeclaration.pageId,
    instanceId,
    experiment.modelId,
    experiment.modelVersion,
  ]);

  const publishSnapshot = useCallback(
    (
      nextParams: Record<string, string | number>,
      nextRuns: ExperimentRunRecord[],
      nextResetCount: number
    ) => {
      updateInstanceValue(instanceId, {
        paramValues: { ...nextParams },
        runs: nextRuns.map(run => ({
          ...run,
          params: { ...run.params },
          result: { ...run.result },
        })),
        resetCount: nextResetCount,
      });
    },
    [instanceId, updateInstanceValue]
  );

  /**
   * R2b：挂载即种子化当前作用域的值快照（初始参数/零运行/零重置）。
   * 系统初始呈现不产生任何学生事件；keyed 重挂（新页面/新模型）后
   * 自动重新种子化，旧页快照不泄入新页。
   */
  useEffect(() => {
    publishSnapshot(initialParamValues, [], 0);
    // 仅挂载一次（keyed 重挂即新作用域）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSetParam = useCallback(
    (param: ExperimentParamDefinition, nextValue: string | number) => {
      if (paramValuesRef.current[param.paramName] === nextValue) {
        return;
      }
      collector?.setParam(param.paramId, param.paramName, nextValue);
      paramValuesRef.current = { ...paramValuesRef.current, [param.paramName]: nextValue };
      setParamValues(paramValuesRef.current);
      publishSnapshot(paramValuesRef.current, runsRef.current, resetCountRef.current);
    },
    [collector, publishSnapshot]
  );

  const handleRun = useCallback(() => {
    const paramsSnapshot: Record<string, unknown> = { ...paramValuesRef.current };
    const result = experiment.compute(paramsSnapshot);
    const accepted = collector?.execute(paramsSnapshot, result) ?? true;
    if (!accepted) {
      return;
    }
    const nextRunIndex = runsRef.current.length + 1;
    const identity =
      collector === null
        ? { expRunId: `${instanceId}_exp_run_${nextRunIndex}`, runSeq: nextRunIndex }
        : (runIdentityRef.current ?? {
            expRunId: `${instanceId}_exp_run_${nextRunIndex}`,
            runSeq: nextRunIndex,
          });
    const record: ExperimentRunRecord = {
      runIndex: identity.runSeq,
      expRunId: identity.expRunId,
      params: { ...paramsSnapshot },
      result: { ...result },
    };
    runsRef.current = [...runsRef.current, record];
    setRuns(runsRef.current);
    publishSnapshot(paramValuesRef.current, runsRef.current, resetCountRef.current);
  }, [collector, experiment, instanceId, publishSnapshot]);

  const handleReset = useCallback(() => {
    // preserveParamsOnReset（HCI-CP-06/C6R7）：保留学生当前参数选择，
    // 只清运行历史（蜂蜜原面板语义）——UI/ref 与 collector 事件侧参数
    // 源两层一致保留（C6R7 修复：此前仅 UI/ref 保留，collector.reset
    // 仍把事件源回滚 initial，SET.value_before/再 RESET 快照与 UI 分叉）；
    // 默认路径保持共享现行行为（回初始参数），collector 收 undefined
    const nextParams = preserveParamsOnReset ? { ...paramValuesRef.current } : initialParamValues;
    collector?.reset(preserveParamsOnReset ? nextParams : undefined);
    paramValuesRef.current = nextParams;
    runsRef.current = [];
    resetCountRef.current += 1;
    setParamValues(nextParams);
    setRuns([]);
    setResetCount(resetCountRef.current);
    publishSnapshot(nextParams, [], resetCountRef.current);
  }, [collector, initialParamValues, preserveParamsOnReset, publishSnapshot]);

  /**
   * 区间步进（F1）：目标值基于 ref 当前值计算并钳制（同一 React 批内
   * 连续步进、或与重置同批时不读旧渲染闭包值），仍经 handleSetParam
   * 统一走"同值跳过 + 采集 + 快照发布"路径。
   */
  const adjustRangeParam = useCallback(
    (param: ExperimentParamDefinition, direction: -1 | 1) => {
      if (param.domain.kind !== 'range') {
        return;
      }
      const current = Number(paramValuesRef.current[param.paramName]);
      const target =
        direction < 0
          ? Math.max(param.domain.min, current - param.domain.step)
          : Math.min(param.domain.max, current + param.domain.step);
      handleSetParam(param, target);
    },
    [handleSetParam]
  );

  const current = runs.length > 0 ? runs[runs.length - 1] : null;
  const previous = runs.length > 1 ? runs[runs.length - 2] : null;

  const parameters = experiment.params.map(param => (
    <div
      key={param.paramId}
      data-experiment-param={param.paramId}
      className={classNames.parameter ?? styles.experimentParam}
    >
      <span className={classNames.parameterLabel ?? styles.paramLabel}>{param.label}</span>
      {param.domain.kind === 'discrete' ? (
        <div role="group" aria-label={param.label} className={classNames.parameterGroup}>
          {param.domain.options.map(option => {
            const pressed = paramValues[param.paramName] === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={pressed}
                className={classNames.parameterButton}
                disabled={busy}
                onClick={() => handleSetParam(param, option.value)}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div role="group" aria-label={param.label} className={classNames.parameterGroup}>
          <button
            type="button"
            aria-label={`减少${param.label}`}
            className={classNames.parameterButton}
            disabled={busy || Number(paramValues[param.paramName]) <= param.domain.min}
            onClick={() => adjustRangeParam(param, -1)}
          >
            −
          </button>
          <span className={classNames.parameterValue}>
            {String(paramValues[param.paramName])}
            {param.domain.unit ? ` ${param.domain.unit}` : ''}
          </span>
          <button
            type="button"
            aria-label={`增加${param.label}`}
            className={classNames.parameterButton}
            disabled={busy || Number(paramValues[param.paramName]) >= param.domain.max}
            onClick={() => adjustRangeParam(param, 1)}
          >
            +
          </button>
        </div>
      )}
    </div>
  ));
  const runButton = (
    <button type="button" className={classNames.runButton} disabled={busy} onClick={handleRun}>
      {runLabel}
    </button>
  );
  const resetButton = (
    <button type="button" className={classNames.resetButton} onClick={handleReset}>
      {resetLabel}
    </button>
  );
  const controls = (
    <div className={classNames.controls ?? styles.experimentControls}>
      {renderControls ? (
        renderControls({ parameters, runButton, resetButton })
      ) : (
        <>
          {parameters}
          {runButton}
          {resetButton}
        </>
      )}
    </div>
  );
  return (
    <section
      className={classNames.root ?? styles.declarativeBlock}
      data-declarative-instance={instanceId}
      aria-label={instance.questionText || experiment.displayName}
    >
      <h3 className={classNames.heading ?? styles.fieldLabel}>
        {instance.questionText || experiment.displayName}
      </h3>
      {controlsPosition === 'before-result' && controls}
      <div data-experiment-result className={classNames.result}>
        {experiment.renderResult({
          params: { ...paramValues },
          current,
          previous,
          runCount: runs.length,
        })}
      </div>
      {controlsPosition === 'after-result' && controls}
    </section>
  );
}
