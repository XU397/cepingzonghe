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
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import fieldStyles from '../styles/InteractiveFields.module.css';
import experimentStyles from '../components/SimulationPanel.module.css';
import {
  ANSWER_KEY_BY_INSTANCE_ID,
  adaptAssemblyTraceLogger,
  collectAnswerValueFromInstanceValue,
  restoreInstanceValueFromAnswers,
} from './adapters';

/**
 * banana 声明式组装页上下文（HCI-CP-05）。
 *
 * 页面文件保留 banana 原有布局与专有部件（聊天动画/资料弹层/图表/
 * 动态表格），交互位（文本/选择/实验/内容）从声明渲染共享组件：
 * - AssemblyPageProvider 提供按 instanceId 隔离的值域与 flush 注册
 *   （共享组件状态互不覆盖）；
 * - traceLogger 经 adaptAssemblyTraceLogger 装饰为 banana 迁移前语义；
 * - 共享组件值变化经值转换回写 banana 答案路径（collectAnswer）；
 * - 挂载时按既有答案种子化选择类实例恢复值（恢复不是学生操作，
 *   零事件、不回写答案路径）。
 *
 * C2R1-F1：文本实例的恢复走 initialText（共享组件首渲染初始化本地
 * state + 种子化值域，无学生事件）——UI 显示、已存答案与 TEXT_FOCUS
 * 前值三者一致；Seeder 仅负责选择类实例（文本经 initialText 已达
 * 一致，双写幂等无害）。
 *
 * C2R1-F3：文本呈现约束（多行/行数/字数上限）唯一源自声明
 * presentation 配置（变更升 declarationVersion 并被 sync 捕获），
 * 本文件不再维护第二份规则表。
 *
 * C2R1-F5：实验位带 banana 运行锁——运行后的呈现过渡窗口内拦截
 * 面板交互（迁移前 1200ms 动画期间的按钮禁用语义；防双击由共享
 * collector debounce 与本锁共同保证）。
 */

const componentById = new Map(BUILTIN_COMPONENT_DECLARATIONS.map(c => [c.componentId, c]));

/** C2R1-F5：迁移前动画时长（运行后交互锁定窗口） */
const EXPERIMENT_RUN_LOCK_MS = 1200;

// Local presentation belongs to banana; the shared components retain all value/trace handling.
const choiceClasses = {
  root: fieldStyles.choice,
  label: fieldStyles.question,
  requiredMark: fieldStyles.required,
  optionList: fieldStyles.options,
  option: fieldStyles.option,
  optionSelected: fieldStyles.selected,
  optionLabel: fieldStyles.optionLabel,
};

const experimentClasses = {
  root: experimentStyles.container,
  heading: fieldStyles.visuallyHidden,
  controls: experimentStyles.controlsRow,
  parameter: experimentStyles.daySelector,
  parameterLabel: fieldStyles.visuallyHidden,
  parameterGroup: experimentStyles.daySelector,
  parameterValue: experimentStyles.dayDisplay,
  parameterButton: experimentStyles.dayAdjustButton,
  runButton: experimentStyles.btnStart,
  resetButton: experimentStyles.btnReset,
};

const renderExperimentControls = ({
  parameters,
  runButton,
  resetButton,
}: {
  parameters: React.ReactNode;
  runButton: React.ReactNode;
  resetButton: React.ReactNode;
}) => (
  <>
    {resetButton}
    {parameters}
    {runButton}
  </>
);

export function useBananaDeclarationInstance(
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
 * 专有部件（聊天/弹层/图表/动态表格）由页面布局直接渲染，不经此处。
 */
export function DeclarativeSlot({
  standardPageId,
  instanceId,
}: {
  standardPageId: string;
  instanceId: string;
}) {
  const instance = useBananaDeclarationInstance(standardPageId, instanceId);
  const { answers } = useG8BananaBrowningContext();
  if (!instance) {
    return null;
  }
  const component = componentById.get(instance.componentId);
  const kind = component?.componentKind;

  if (kind === 'text_input') {
    // C2R1-F1：恢复值经 initialText 进入共享组件（首渲染初始化 + 值域种子化）
    const restored = restoreInstanceValueFromAnswers(standardPageId, instanceId, answers);
    const runtimeInstance =
      typeof restored === 'string' && restored.length > 0
        ? { ...instance, initialText: restored }
        : instance;
    const presentation = instance.presentation;
    const ideaNumber = instance.fieldId.match(/^input_idea_(\d)$/)?.[1];
    const isEvaluation = /^method_\d_(advantage|disadvantage)$/.test(instance.fieldId);
    const isQuestion = instance.fieldId === 'input_question_1';
    const labelContent = ideaNumber ? (
      <>
        <span className={fieldStyles.ideaNumber}>{ideaNumber}</span>
        <span>{instance.questionText?.match(/想法\d$/)?.[0] || instance.questionText}</span>
        <svg className={fieldStyles.filledMark} viewBox="0 0 24 24" aria-hidden="true">
          <path d="m5 12 4 4L19 6" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      </>
    ) : isEvaluation ? (
      instance.questionText?.split('的').pop()
    ) : undefined;
    const rootClass = ideaNumber
      ? fieldStyles.ideaField
      : isEvaluation
        ? `${fieldStyles.field} ${instance.fieldId.endsWith('_disadvantage') ? fieldStyles.cons : fieldStyles.pros}`
        : fieldStyles.field;
    return (
      <DeclarativeTextInput
        instance={runtimeInstance}
        classNames={{
          root: rootClass,
          label: isQuestion ? fieldStyles.visuallyHidden : fieldStyles.label,
          requiredMark: fieldStyles.required,
          control: ideaNumber ? fieldStyles.ideaInput : fieldStyles.input,
          counter: fieldStyles.counter,
        }}
        showCharacterCount
        labelContent={labelContent}
        {...(presentation?.multiline !== undefined ? { multiline: presentation.multiline } : {})}
        {...(presentation?.rows !== undefined ? { rows: presentation.rows } : {})}
        {...(presentation?.maxLength !== undefined ? { maxLength: presentation.maxLength } : {})}
      />
    );
  }
  if (kind === 'single_choice') {
    return (
      <DeclarativeSingleChoice
        instance={instance}
        classNames={choiceClasses}
        showOptionPrefix={false}
      />
    );
  }
  if (kind === 'multi_choice') {
    return (
      <DeclarativeMultiChoice
        instance={instance}
        classNames={{
          ...choiceClasses,
          root: fieldStyles.multiChoice,
          label: fieldStyles.visuallyHidden,
        }}
        showOptionPrefix={false}
      />
    );
  }
  if (kind === 'experiment') {
    if (!instance.experimentModel) {
      return null;
    }
    return (
      <ExperimentSlotWithRunLock instance={instance} modelId={instance.experimentModel.modelId} />
    );
  }
  if (kind === 'content') {
    return <DeclarativeContent instance={instance} />;
  }
  return null;
}

/**
 * C2R1-F5：实验位运行锁壳。监听实例值域中的运行记录数量，新增运行
 * 后锁定交互窗口（捕获阶段拦截 click/pointer/key——CSS pointer-events
 * 对 jsdom fireEvent 无效）；重置（runs 清空）不触发锁定（与迁移前
 * 重置立即可用一致）。不改共享 collector 的通用防抖语义。
 */
function ExperimentSlotWithRunLock({
  instance,
  modelId,
}: {
  instance: InstanceDeclaration;
  modelId: string;
}) {
  const { getInstanceValue } = useAssemblyPage();
  const snapshot = getInstanceValue(instance.instanceId) as { runs?: unknown[] } | undefined;
  const runsTotal = Array.isArray(snapshot?.runs) ? snapshot!.runs!.length : 0;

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
      setLocked(true);
      if (lockTimerRef.current !== null) {
        clearTimeout(lockTimerRef.current);
      }
      lockTimerRef.current = setTimeout(() => {
        lockTimerRef.current = null;
        setLocked(false);
      }, EXPERIMENT_RUN_LOCK_MS);
      return;
    }
    // R3-2：runs 清空（重置）= 学生主动中断呈现窗口——立即取消当前
    // 锁窗并恢复参数/运行操作（Base 行为：重置后可立即再次调整并运行）
    if (runsTotal < prevRunsTotalRef.current && locked) {
      if (lockTimerRef.current !== null) {
        clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
      setLocked(false);
    }
    prevRunsTotalRef.current = runsTotal;
  }, [runsTotal, locked]);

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
    // 3D 画布拖拽为纯呈现状态，不采集不提交；运行锁窗内仍允许
    // 旋转和俯仰，参数与再次运行继续被拦截。
    if (typeof target.closest === 'function' && target.closest('[data-banana-view-control]')) {
      return;
    }
    // 旧行为（SimulationPanel.handleReset 无 isAnimating 门控）：运行锁
    // 窗口内"重置"保持可用（可中断呈现回到初始），仅拦截参数与再次运行
    const button = typeof target.closest === 'function' ? target.closest('button') : null;
    if (button && button.textContent === '重置') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      data-banana-experiment-runlock={locked ? 'locked' : 'open'}
      aria-busy={locked}
      {...(locked
        ? {
            onClickCapture: intercept,
            onPointerDownCapture: intercept,
            onKeyDownCapture: intercept,
          }
        : {})}
    >
      <DeclarativeExperimentPanel
        instance={instance}
        experiment={resolveExperimentModel(modelId)}
        classNames={experimentClasses}
        controlsPosition="after-result"
        renderControls={renderExperimentControls}
        busy={locked}
      />
    </div>
  );
}

/**
 * C2R1-F3/F7：声明正文渲染器——迁移页的说明性正文唯一源自任务声明
 * （content.body），页面不得维护第二份副本；`{taskDurationMinutes}`
 * 等占位符由调用方插值（F7：注意事项用时从 options.timers.task
 * 派生，不写死）；highlightTerms 声明的关键值渲染为高亮片段
 * （每项可指定 className，未指定时用 highlightClassName，保持既有视觉）。
 */
export interface DeclarationHighlightTerm {
  term: string;
  className?: string;
}

export function DeclarationInstructionText({
  standardPageId,
  fieldId,
  interpolations = {},
  highlightTerms = [],
  highlightClassName,
}: {
  standardPageId: string;
  fieldId: string;
  interpolations?: Record<string, string | number>;
  highlightTerms?: Array<string | DeclarationHighlightTerm>;
  highlightClassName?: string;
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

  let rendered: string = body;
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

export interface BananaAssemblyProviderProps {
  standardPageId: string;
  pageNumber: string;
  /** 页面级 trace logger（useTracePageStart 产物；null = 本页无 L2 采集） */
  traceLogger: PageTraceLogger | null;
  /** banana 既有答案（恢复源） */
  answers: Record<string, unknown>;
  /** 答案回写（context 的 collectAnswer；值已完成 banana 语义转换） */
  onCollectAnswer: (_answerKey: string, _value: unknown) => void;
  children: React.ReactNode;
}

export function BananaAssemblyProvider({
  standardPageId,
  pageNumber,
  traceLogger,
  answers,
  onCollectAnswer,
  children,
}: BananaAssemblyProviderProps) {
  const pageDeclaration = useMemo(
    () => getDeclarationPageByStandardPageId(standardPageId),
    [standardPageId]
  );
  const adaptedLogger = useMemo(
    () => (traceLogger ? adaptAssemblyTraceLogger(traceLogger, { standardPageId }) : null),
    [traceLogger, standardPageId]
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
      traceLogger={adaptedLogger}
      onValueChange={handleValueChange}
    >
      <BananaAssemblyFlushBridge />
      <BananaRestoreSeeder
        standardPageId={standardPageId}
        answers={answers}
        seedingRef={seedingRef}
      />
      {children}
    </AssemblyPageProvider>
  );
}

/**
 * flush 桥接：把共享组件注册到 AssemblyPageProvider 的收尾
 * （collectors 的 flush('submit')）接入 banana 提交管线
 * （context 的 flushTraceCollectors——buildSubmissionMark 在提交前
 * 调用）。缺失时共享文本/实验组件的提交收尾事件会丢失。
 */
function BananaAssemblyFlushBridge() {
  const contextValue = useG8BananaBrowningContext();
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
 * C2R1-F1：文本实例的显示恢复由 DeclarativeSlot 的 initialText 路径
 * 承担（首渲染一致）；本 Seeder 对全部实例幂等种子化值域（选择类
 * 实例的显示恢复依赖此处）。
 */
function BananaRestoreSeeder({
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
        const restored = restoreInstanceValueFromAnswers(
          standardPageId,
          instance.instanceId,
          answers
        );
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
