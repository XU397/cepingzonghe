import React, { useCallback, useMemo, useRef, useState } from 'react';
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
export default function DeclarativeExperimentPanel({
  instance,
  experiment,
}: {
  instance: InstanceDeclaration;
  experiment: ExperimentModel;
}) {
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
  const [resetCount, setResetCount] = useState(0);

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
  }, [traceLogger, pageDeclaration.pageId, instanceId, experiment.modelId, experiment.modelVersion]);

  const publishSnapshot = useCallback(
    (nextParams: Record<string, string | number>, nextRuns: ExperimentRunRecord[], nextResetCount: number) => {
      updateInstanceValue(instanceId, {
        paramValues: { ...nextParams },
        runs: nextRuns.map(run => ({ ...run, params: { ...run.params }, result: { ...run.result } })),
        resetCount: nextResetCount,
      });
    },
    [instanceId, updateInstanceValue]
  );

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
        : runIdentityRef.current ?? {
            expRunId: `${instanceId}_exp_run_${nextRunIndex}`,
            runSeq: nextRunIndex,
          };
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
    collector?.reset();
    paramValuesRef.current = initialParamValues;
    runsRef.current = [];
    resetCountRef.current += 1;
    setParamValues(initialParamValues);
    setRuns([]);
    setResetCount(resetCountRef.current);
    publishSnapshot(initialParamValues, [], resetCountRef.current);
  }, [collector, initialParamValues, publishSnapshot]);

  const current = runs.length > 0 ? runs[runs.length - 1] : null;
  const previous = runs.length > 1 ? runs[runs.length - 2] : null;

  return (
    <section
      className={styles.declarativeBlock}
      data-declarative-instance={instanceId}
      aria-label={instance.questionText || experiment.displayName}
    >
      <legend className={styles.fieldLabel}>
        {instance.questionText || experiment.displayName}
      </legend>
      <div className={styles.experimentControls}>
        {experiment.params.map(param => (
          <div key={param.paramId} data-experiment-param={param.paramId} className={styles.experimentParam}>
            <span className={styles.paramLabel}>{param.label}</span>
            {param.domain.kind === 'discrete' ? (
              <div role="group" aria-label={param.label}>
                {param.domain.options.map(option => {
                  const pressed = paramValues[param.paramName] === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => handleSetParam(param, option.value)}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div role="group" aria-label={param.label}>
                <button
                  type="button"
                  aria-label={`减少${param.label}`}
                  disabled={Number(paramValues[param.paramName]) <= param.domain.min}
                  onClick={() =>
                    handleSetParam(
                      param,
                      Math.max(
                        param.domain.min,
                        Number(paramValues[param.paramName]) - param.domain.step
                      )
                    )
                  }
                >
                  −
                </button>
                <span>
                  {String(paramValues[param.paramName])}
                  {param.domain.unit ? ` ${param.domain.unit}` : ''}
                </span>
                <button
                  type="button"
                  aria-label={`增加${param.label}`}
                  disabled={Number(paramValues[param.paramName]) >= param.domain.max}
                  onClick={() =>
                    handleSetParam(
                      param,
                      Math.min(
                        param.domain.max,
                        Number(paramValues[param.paramName]) + param.domain.step
                      )
                    )
                  }
                >
                  +
                </button>
              </div>
            )}
          </div>
        ))}
        <button type="button" onClick={handleRun}>
          开始实验
        </button>
        <button type="button" onClick={handleReset}>
          重置
        </button>
      </div>
      <div data-experiment-result>
        {experiment.renderResult({
          params: { ...paramValues },
          current,
          previous,
          runCount: runs.length,
        })}
      </div>
    </section>
  );
}
