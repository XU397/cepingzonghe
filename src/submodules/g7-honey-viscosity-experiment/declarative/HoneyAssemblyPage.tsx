import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import type { PageTraceLogger } from '@shared/services/submission/trace/logger';
import {
  DeclarativeContent,
  DeclarativeSingleChoice,
  DeclarativeMultiChoice,
  DeclarativeTextInput,
  DeclarativeExperimentPanel,
} from '@shared/components/interactive';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { getDeclarationPageByStandardPageId } from '../declaration';
import { resolveExperimentModel } from '../models';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import fieldStyles from '../styles/InteractiveFields.module.css';
import experimentStyles from '../styles/ExperimentPresentation.module.css';
import {
  ANSWER_KEY_BY_INSTANCE_ID,
  collectAnswerValueFromInstanceValue,
  restoreInstanceValueFromAnswers,
} from './adapters';

/**
 * 蜂蜜声明式组装页上下文（HCI-CP-06，形态承接 CP-05 banana）。
 *
 * 页面文件保留蜂蜜原有布局与专有部件（对话动画/资料图片弹层/天气
 * 日历/折线图/动态方案表格），交互位（文本/选择/实验/内容）从声明
 * 渲染共享组件：
 * - AssemblyPageProvider 提供按 instanceId 隔离的值域与 flush 注册
 *   （共享组件状态互不覆盖）；
 * - 共享组件值变化经适配层转换回写蜂蜜答案路径（collectAnswer）；
 * - 挂载时按既有答案种子化实例恢复值（恢复不是学生操作，零事件、
 *   不回写答案路径）；文本实例恢复走 initialText（首渲染初始化 +
 *   值域种子化，CP-05 C2R1-F1 纪律）；
 * - 文本呈现约束（多行/行数/字数上限）唯一源自声明 presentation
 *   配置，本文件不维护第二份规则表（CP-05 C2R1-F3 纪律）。
 *
 * 蜂蜜实验锁（与 banana 1200ms 固定窗+重置豁免不同，保留蜂蜜原面板
 * 语义）：一次运行后的动画窗口=该次运行最长下落时间（最长 16.5s），
 * 期间温度/计时/重置全部锁定（原面板 isExperimenting 期间按钮均
 * disabled，重置不豁免）；动画结束恢复操作。
 */

const componentById = new Map(BUILTIN_COMPONENT_DECLARATIONS.map(c => [c.componentId, c]));
const choiceClasses = {
  root: fieldStyles.choice, label: fieldStyles.question,
  requiredMark: fieldStyles.required, optionList: fieldStyles.options,
  option: fieldStyles.option, optionSelected: fieldStyles.selected,
  optionLabel: fieldStyles.optionLabel,
};

export function useHoneyDeclarationInstance(
  standardPageId: string,
  instanceId: string
): InstanceDeclaration | undefined {
  return useMemo(
    () =>
      getDeclarationPageByStandardPageId(standardPageId)?.instances.find(
        inst => inst.instanceId === instanceId
      ),
    [standardPageId, instanceId]
  );
}

/**
 * 声明实例渲染器：按组件类型分发到共享交互组件。
 * 专有部件（对话/弹层/图表/动态表格）由页面布局直接渲染，不经此处。
 */
export function DeclarativeSlot({
  standardPageId,
  instanceId,
}: {
  standardPageId: string;
  instanceId: string;
}) {
  const instance = useHoneyDeclarationInstance(standardPageId, instanceId);
  const { answers } = useG7HoneyViscosityContext();
  if (!instance) {
    return null;
  }
  const component = componentById.get(instance.componentId);
  const kind = component?.componentKind;

  if (kind === 'text_input') {
    // 恢复值经 initialText 进入共享组件（首渲染初始化 + 值域种子化）
    const restored = restoreInstanceValueFromAnswers(standardPageId, instanceId, answers);
    const runtimeInstance =
      typeof restored === 'string' && restored.length > 0
        ? { ...instance, initialText: restored }
        : instance;
    const presentation = instance.presentation;
    const isIdea = /^input_idea_\d$/.test(instance.fieldId);
    const isEvaluation = /^method_\d_(advantage|disadvantage)$/.test(instance.fieldId);
    return (
      <DeclarativeTextInput
        instance={runtimeInstance}
        classNames={{
          root: isIdea ? fieldStyles.ideaField : isEvaluation ? fieldStyles.evaluationField : instance.fieldId === 'input_question_1' ? fieldStyles.questionField : fieldStyles.field,
          label: isIdea || isEvaluation || instance.fieldId === 'input_question_1' || instance.fieldId === 'reason_text' ? fieldStyles.visuallyHidden : fieldStyles.label,
          requiredMark: fieldStyles.required,
          control: isIdea ? fieldStyles.ideaInput : fieldStyles.input,
          counter: fieldStyles.counter,
        }}
        showCharacterCount={isIdea || instance.fieldId === 'input_question_1'}
        {...(presentation?.multiline !== undefined ? { multiline: presentation.multiline } : {})}
        {...(presentation?.rows !== undefined ? { rows: presentation.rows } : {})}
        {...(presentation?.maxLength !== undefined ? { maxLength: presentation.maxLength } : {})}
      />
    );
  }
  if (kind === 'single_choice') {
    return <DeclarativeSingleChoice instance={instance} classNames={choiceClasses} />;
  }
  if (kind === 'multi_choice') {
    return <DeclarativeMultiChoice instance={instance} classNames={{ ...choiceClasses, root: fieldStyles.multiChoice }} showOptionPrefix={false} />;
  }
  if (kind === 'experiment') {
    if (!instance.experimentModel) {
      return null;
    }
    return (
      <ExperimentSlotWithFallLock
        instance={instance}
        modelId={instance.experimentModel.modelId}
      />
    );
  }
  if (kind === 'content') {
    return <DeclarativeContent instance={instance} />;
  }
  return null;
}

/** 最近一次运行的落球结果形态（模型 compute 输出） */
interface HoneyRunSnapshot {
  runs?: Array<{ result?: { fall_times?: number[] } }>;
}

/**
 * 蜂蜜实验锁壳：监听实例值域中的运行记录，新增运行后按该次运行的
 * 最长下落时间锁定全部面板交互（捕获阶段拦截 click/pointer/key——
 * CSS pointer-events 对 jsdom fireEvent 无效）。与 banana 的差异：
 * 锁窗时长=实际动画时长（非固定 1200ms），重置不豁免（原面板动画
 * 期间重置按钮同样 disabled）。不改共享 collector 的通用防抖语义。
 */
function ExperimentSlotWithFallLock({
  instance,
  modelId,
}: {
  instance: InstanceDeclaration;
  modelId: string;
}) {
  const { getInstanceValue } = useAssemblyPage();
  const snapshot = getInstanceValue(instance.instanceId) as HoneyRunSnapshot | undefined;
  const runs = Array.isArray(snapshot?.runs) ? snapshot!.runs : [];
  const runsTotal = runs.length;
  const lastRunResult = runsTotal > 0 ? runs[runsTotal - 1]?.result : undefined;

  const [locked, setLocked] = useState(false);
  const prevRunsTotalRef = useRef<number | null>(null);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (prevRunsTotalRef.current === null) {
      prevRunsTotalRef.current = runsTotal;
      return;
    }
    if (runsTotal > prevRunsTotalRef.current) {
      prevRunsTotalRef.current = runsTotal;
      const fallTimes = Array.isArray(lastRunResult?.fall_times) ? lastRunResult!.fall_times! : [];
      // 取整：浮点尾差（如 1.6*1000=1600.0000000000002）会让定时器
      // 比名义动画窗多出不可达的碎片，动画结束后无法解锁
      const lockMs = fallTimes.length > 0 ? Math.round(Math.max(...fallTimes) * 1000) : 0;
      if (lockTimerRef.current !== null) {
        clearTimeout(lockTimerRef.current);
      }
      if (lockMs <= 0) {
        setLocked(false);
        return;
      }
      setLocked(true);
      lockTimerRef.current = setTimeout(() => {
        lockTimerRef.current = null;
        setLocked(false);
      }, lockMs);
      return;
    }
    // runs 清空（重置）：清锁计时器并立即解锁（防御路径——正常情况下
    // 重置在锁窗内不可达，与原面板"动画期间重置 disabled"一致）
    if (runsTotal < prevRunsTotalRef.current) {
      if (lockTimerRef.current !== null) {
        clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
      setLocked(false);
    }
    prevRunsTotalRef.current = runsTotal;
  }, [runsTotal, lastRunResult]);

  useEffect(
    () => () => {
      if (lockTimerRef.current !== null) {
        clearTimeout(lockTimerRef.current);
      }
    },
    []
  );

  const intercept = (event: React.SyntheticEvent) => {
    const target = event.target as HTMLElement;
    // 3D 画布拖拽为纯呈现状态，不采集不提交；落球锁窗内仍允许旋转
    // 和俯仰，温度/计时/重置继续被拦截（蜂蜜原面板无重置豁免）
    if (typeof target.closest === 'function' && target.closest('[data-honey-view-control]')) {
      return;
    }
    // 蜂蜜原面板语义：动画窗口内温度/计时/重置全部禁用（无豁免按钮）
    event.preventDefault();
    event.stopPropagation();
  };

  const presentation = instance.presentation;

  return (
    <div
      data-honey-experiment-runlock={locked ? 'locked' : 'open'}
      aria-busy={locked}
      {...(locked
        ? {
            onClickCapture: intercept,
            onPointerDownCapture: intercept,
            onKeyDownCapture: intercept,
          }
        : {})}
    >
      <fieldset disabled={locked} className={experimentStyles.lock} aria-label="蜂蜜实验操作区">
      <DeclarativeExperimentPanel
        instance={instance}
        experiment={resolveExperimentModel(modelId)}
        {...(presentation?.runLabel !== undefined ? { runLabel: presentation.runLabel } : {})}
        // C6R2：蜂蜜原面板重置语义=只清实验结果不改已选温度
        //（Base 行为；共享默认 reset 回初始参数，故显式 opt-out）
        preserveParamsOnReset
        busy={locked}
        classNames={{
          root: experimentStyles.panel, heading: experimentStyles.heading,
          controls: experimentStyles.controls, parameter: experimentStyles.parameter,
          parameterLabel: experimentStyles.parameterLabel,
          parameterGroup: experimentStyles.parameterGroup, parameterValue: experimentStyles.parameterValue,
          parameterButton: experimentStyles.adjust, runButton: experimentStyles.start,
          resetButton: experimentStyles.reset,
        }}
        controlsPosition="after-result"
        renderControls={({ parameters, runButton, resetButton }) => <>{resetButton}{parameters}{runButton}</>}
      />
      </fieldset>
    </div>
  );
}

export interface DeclarationHighlightTerm {
  term: string;
  className?: string;
}

/**
 * 声明正文渲染器——迁移页的说明性正文唯一源自任务声明
 * （content.body），页面不得维护第二份副本（CP-05 R3-1 纪律）；
 * `{taskDurationMinutes}` 等占位符由调用方插值（注意事项用时从
 * options.timers.task 派生，不写死）；highlightTerms 声明的关键值
 * 渲染为高亮片段（每项可指定 className）。
 */
export function DeclarationInstructionText({
  standardPageId,
  fieldId,
  interpolations = {},
  highlightTerms = [],
  highlightClassName,
  beforeText,
}: {
  standardPageId: string;
  fieldId: string;
  interpolations?: Record<string, string | number>;
  highlightTerms?: Array<string | DeclarationHighlightTerm>;
  highlightClassName?: string;
  /** Present the introductory portion when the remaining guidance is shown by the choice group. */
  beforeText?: string;
}) {
  const instance = useMemo(
    () =>
      getDeclarationPageByStandardPageId(standardPageId)?.instances.find(
        inst => inst.fieldId === fieldId
      ),
    [standardPageId, fieldId]
  );
  const body = instance?.content?.body || '';
  if (!body) {
    return null;
  }

  const boundary = beforeText ? body.indexOf(beforeText) : -1;
  let rendered: string = boundary >= 0 ? body.slice(0, boundary) : body;
  Object.entries(interpolations).forEach(([key, value]) => {
    rendered = rendered.split(`{${key}}`).join(String(value));
  });

  const normalizedTerms: DeclarationHighlightTerm[] = highlightTerms.map(term =>
    typeof term === 'string' ? { term } : term
  );
  if (normalizedTerms.length === 0) {
    return <>{rendered}</>;
  }

  // 按首个命中的术语切分（术语互不嵌套）
  const pattern = new RegExp(
    `(${normalizedTerms.map(({ term }) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`
  );
  const parts = rendered.split(pattern);
  const termByExact = new Map(normalizedTerms.map(item => [item.term, item]));
  return (
    <>
      {parts.map((part, index) => {
        const matched = termByExact.get(part);
        return matched ? (
          <span key={index} className={matched.className ?? highlightClassName}>
            {part}
          </span>
        ) : (
          part
        );
      })}
    </>
  );
}

export interface HoneyAssemblyProviderProps {
  standardPageId: string;
  pageNumber: string;
  /** 页面级 trace logger（useTracePageStart 产物；null = 本页无 L2 采集） */
  traceLogger: PageTraceLogger | null;
  /** 蜂蜜既有答案（恢复源） */
  answers: Record<string, unknown>;
  /** 答案回写（context 的 collectAnswer；值已完成蜂蜜语义转换） */
  onCollectAnswer: (_answerKey: string, _value: unknown) => void;
  children: React.ReactNode;
}

export function HoneyAssemblyProvider({
  standardPageId,
  pageNumber,
  traceLogger,
  answers,
  onCollectAnswer,
  children,
}: HoneyAssemblyProviderProps) {
  const pageDeclaration = useMemo(
    () => getDeclarationPageByStandardPageId(standardPageId),
    [standardPageId]
  );

  const seedingRef = useRef(false);

  const handleValueChange = useMemo(
    () => (instanceId: string, value: unknown) => {
      if (seedingRef.current) {
        return;
      }
      const converted = collectAnswerValueFromInstanceValue(standardPageId, instanceId, value);
      const answerKey = ANSWER_KEY_BY_INSTANCE_ID[instanceId];
      if (converted !== undefined && answerKey) {
        onCollectAnswer(answerKey, converted);
      }
    },
    [onCollectAnswer, standardPageId]
  );

  if (!pageDeclaration) {
    return <>{children}</>;
  }

  return (
    <AssemblyPageProvider
      pageDeclaration={pageDeclaration}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      onValueChange={handleValueChange}
    >
      <HoneyAssemblyFlushBridge />
      <HoneyRestoreSeeder
        standardPageId={standardPageId}
        answers={answers}
        seedingRef={seedingRef}
      />
      {children}
    </AssemblyPageProvider>
  );
}

/**
 * flush 桥接（CP-05 D1 教训）：把共享组件注册到 AssemblyPageProvider
 * 的收尾（collectors 的 flush('submit')）接入蜂蜜提交管线
 * （context 的 flushTraceCollectors——buildSubmissionMark 在提交前
 * 调用）。缺失时共享文本/实验组件的提交收尾事件会丢失。
 */
function HoneyAssemblyFlushBridge() {
  const contextValue = useG7HoneyViscosityContext();
  const { flushCollectors } = useAssemblyPage();
  const registerTraceCollectorFlush = contextValue?.registerTraceCollectorFlush;

  useEffect(() => {
    // 测试 harness 可能提供部分 context；无注册通道时跳过（不影响渲染）
    if (typeof registerTraceCollectorFlush !== 'function') {
      return undefined;
    }
    return registerTraceCollectorFlush(flushCollectors);
  }, [flushCollectors, registerTraceCollectorFlush]);

  return null;
}

/**
 * 恢复种子化：挂载时把既有答案解析为共享实例值（与迁移前
 * "回到页面恢复已答内容"一致）。恢复初始化不是学生操作——不产生
 * trace 事件，也不向答案路径重复回写。
 *
 * 文本实例的显示恢复由 DeclarativeSlot 的 initialText 路径承担
 * （首渲染一致）；本 Seeder 对全部实例幂等种子化值域（选择类实例
 * 的显示恢复依赖此处）。
 */
function HoneyRestoreSeeder({
  standardPageId,
  answers,
  seedingRef,
}: {
  standardPageId: string;
  answers: Record<string, unknown>;
  seedingRef: React.MutableRefObject<boolean>;
}) {
  const { updateInstanceValue } = useAssemblyPage();

  useEffect(() => {
    seedingRef.current = true;
    try {
      const page = getDeclarationPageByStandardPageId(standardPageId);
      page?.instances.forEach(instance => {
        const restored = restoreInstanceValueFromAnswers(standardPageId, instance.instanceId, answers);
        if (restored === undefined) {
          return;
        }
        const isEmpty = restored === '' || (Array.isArray(restored) && restored.length === 0);
        if (isEmpty) {
          return;
        }
        updateInstanceValue(instance.instanceId, restored);
      });
    } finally {
      seedingRef.current = false;
    }
    // 仅挂载时执行一次恢复
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
