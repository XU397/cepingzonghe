import React, { useEffect, useMemo } from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import type { PageTraceLogger } from '@shared/services/submission/trace/logger';
import {
  DeclarativeSingleChoice,
  DeclarativeMultiChoice,
  DeclarativeTextInput,
  DeclarativeRouteMap,
  DeclarativeTimelinePlanBoard,
  DeclarativeConditionFilter,
  DeclarativePricingKeyboard,
} from '@shared/components/interactive';
import type { TimelinePlacement } from '@shared/components/interactive/DeclarativeTimelinePlanBoard';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import fieldStyles from '../styles/InteractiveFields.module.css';
import RouteVehicle from '../components/RouteVehicle';
import { ActivityLabel, MinuteAxis } from '../components/ActivityPresentation';
import { activityStyle } from '../components/activityTheme';
import type { RouteMapPresentation } from '@shared/components/interactive/DeclarativeRouteMap';
import type { TimelinePlanPresentation } from '@shared/components/interactive/DeclarativeTimelinePlanBoard';

const choiceClasses = {
  root: fieldStyles.declarativeBlock,
  label: fieldStyles.fieldLabel,
  requiredMark: fieldStyles.requiredMark,
  optionList: fieldStyles.optionList,
  option: fieldStyles.optionItem,
  optionSelected: fieldStyles.optionItemChecked,
  optionLabel: fieldStyles.optionText,
};
const renderRouteVehicle: NonNullable<RouteMapPresentation['renderVehicle']> = ({
  route,
  stations,
  replayKey,
}) => (
  <RouteVehicle
    points={route.path
      .map((id) => stations.find((station) => station.stationId === id))
      .filter(Boolean)}
    routeId={route.routeId}
    replayKey={replayKey}
  />
);
const mapPresentation: RouteMapPresentation = {
  classNames: { ...fieldStyles, declarativeBlock: fieldStyles.integratedMap },
  stationPositions: {
    nanchong_north: { x: 12, y: 17 },
    nn_a: { x: 36, y: 23 },
    nn_b: { x: 22, y: 42 },
    xiaoming: { x: 46, y: 60 },
    nanchong: { x: 88, y: 90 },
    n1: { x: 73, y: 88 },
    n2a: { x: 66, y: 74 },
    n2b: { x: 67, y: 88 },
    n3a: { x: 59, y: 57 },
    n3b: { x: 53, y: 77 },
  },
  renderVehicle: renderRouteVehicle,
};
const timelinePresentation: TimelinePlanPresentation = {
  classNames: fieldStyles,
  compact: true,
  axis: <MinuteAxis />,
  renderItem: (item) => <ActivityLabel item={item} />,
  itemStyle: activityStyle,
};
import { deriveStatePatchFromInstanceValue, restoreInstanceValueFromState } from './adapters';

/**
 * g4 声明式组装页上下文（HCI-CP-08，形态承接 CP-05 banana / CP-06 蜂蜜）。
 *
 * 页面文件保留 g4 原有布局与专有部件（对话动画/背景素材图），交互位
 * （文本/选择/地图路线）从声明渲染共享组件：
 * - AssemblyPageProvider 提供按 instanceId 隔离的值域与 flush 注册；
 * - 共享组件值变化经适配层转换回写 G4Context 既有 state 字段
 *   （answerList 与 validateCurrentPage 管线零改动，答案语义等价）；
 * - 恢复不是学生操作：值域种子化零事件；文本显示恢复走 initialText
 *   （首渲染一致）、地图里程走 initialMileages（呈现层 props）、
 *   选择类经值域恢复（受控读取）。
 *
 * 正文渲染（注意事项条目/对话气泡/页面指令）唯一源自任务声明
 * （DeclarationInstructionText），页面不维护第二份副本（CP-05 R3-1
 * 纪律）；共享 DeclarativeContent 组件不用于 L2 页（不新增展示事件，
 * 迁移前 g4 无 CONTENT_EXPOSE 类采集）。
 */

const componentById = new Map(BUILTIN_COMPONENT_DECLARATIONS.map((c) => [c.componentId, c]));

/**
 * 同页操作流内本实例已用的最大拖拽尝试序号（HCI-CP-09 修复轮 F1）：
 * 从 G4Context operations 的 DRAG_START.drag_id（`${instanceId}_drag_N`）
 * 解析——条件分支重入/页面重挂重建编排板 scope 时作为 initialDragSeq
 * 种子，使新尝试 ID 接续而非归零（历史尝试事件不删除，同一提交内
 * drag_id 全程唯一；operations 提交成功即清空，无跨页累积）。
 */
const maxDragSeqInOperations = (
  operations: Array<Record<string, unknown>> | undefined,
  instanceId: string
): number => {
  const prefix = `${instanceId}_drag_`;
  return (operations ?? []).reduce((max, operation) => {
    if (operation?.eventType !== 'DRAG_START') {
      return max;
    }
    const value = operation.value as { drag_id?: unknown } | undefined;
    const dragId = value?.drag_id;
    if (typeof dragId !== 'string' || !dragId.startsWith(prefix)) {
      return max;
    }
    const seq = Number.parseInt(dragId.slice(prefix.length), 10);
    return Number.isFinite(seq) && seq > max ? seq : max;
  }, 0);
};

export function useG4DeclarationInstance(pageId: string, instanceId: string) {
  return useMemo(
    () => getDeclarationPage(pageId)?.instances.find((inst) => inst.instanceId === instanceId),
    [pageId, instanceId]
  );
}

/** 声明实例渲染器：按组件类型分发到共享交互组件（专有部件由页面布局渲染） */
export function DeclarativeSlot({ pageId, instanceId }: { pageId: string; instanceId: string }) {
  const instance = useG4DeclarationInstance(pageId, instanceId);
  const { state } = useG4Context();
  if (!instance) {
    return null;
  }
  const component = componentById.get(instance.componentId);
  const kind = component?.componentKind;

  if (kind === 'text_input') {
    // 恢复值经 initialText 进入共享组件（首渲染初始化 + 值域种子化双达成）
    const restored = restoreInstanceValueFromState(pageId, instanceId, state);
    const runtimeInstance =
      typeof restored === 'string' && restored.length > 0
        ? { ...instance, initialText: restored }
        : instance;
    const presentation = instance.presentation;
    return (
      <DeclarativeTextInput
        instance={runtimeInstance}
        classNames={{
          root: fieldStyles.declarativeBlock,
          label: fieldStyles.fieldLabel,
          requiredMark: fieldStyles.requiredMark,
          control: presentation?.multiline
            ? `${fieldStyles.textInput} ${fieldStyles.textArea}`
            : fieldStyles.textInput,
          counter: fieldStyles.characterCount,
        }}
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
        classNames={{
          ...choiceClasses,
          root:
            instanceId === 'inst_plan_optimal'
              ? `${fieldStyles.declarativeBlock} ${fieldStyles.inlineChoice}`
              : fieldStyles.declarativeBlock,
        }}
      />
    );
  }
  if (kind === 'multi_choice') {
    return (
      <DeclarativeMultiChoice
        instance={instance}
        classNames={{
          ...choiceClasses,
          label:
            instanceId === 'inst_factor_selection'
              ? fieldStyles.visuallyHidden
              : fieldStyles.fieldLabel,
        }}
      />
    );
  }
  if (kind === 'route_map') {
    // 已填里程经 initialMileages 进入共享组件（首渲染一致，keyed 重挂即新作用域）
    const restored = restoreInstanceValueFromState(pageId, instanceId, state);
    const restoredMileages =
      restored && typeof restored === 'object'
        ? (restored as { mileages?: Record<string, string> }).mileages
        : undefined;
    return (
      <DeclarativeRouteMap
        instance={instance}
        presentation={mapPresentation}
        {...(restoredMileages && Object.keys(restoredMileages).length > 0
          ? { initialMileages: restoredMileages }
          : {})}
      />
    );
  }
  if (kind === 'timeline_plan') {
    // 已放置方案经 initialPlacements 进入共享编排板（HCI-CP-09 恢复路径，
    // 首渲染一致；重挂后拖拽序列接续已恢复的 placementId 递增）
    const restored = restoreInstanceValueFromState(pageId, instanceId, state);
    const restoredPlacements =
      restored && typeof restored === 'object'
        ? (restored as { placements?: Array<Record<string, unknown>> }).placements
        : undefined;
    // F1：drag_id 序号从 operations 接续（条件重入/重挂后不与历史尝试冲突）
    const dragSeqSeed = maxDragSeqInOperations(state.operations, instanceId);
    return (
      <DeclarativeTimelinePlanBoard
        instance={instance}
        presentation={timelinePresentation}
        {...(restoredPlacements && restoredPlacements.length > 0
          ? { initialPlacements: restoredPlacements as TimelinePlacement[] }
          : {})}
        {...(dragSeqSeed > 0 ? { initialDragSeq: dragSeqSeed } : {})}
      />
    );
  }
  if (kind === 'condition_filter') {
    // 已选条目经 initialSelectedItemIds 进入共享筛选（HCI-CP-10 恢复路径，
    // 首渲染一致；恢复零事件）
    const restored = restoreInstanceValueFromState(pageId, instanceId, state);
    const restoredItemIds =
      restored && typeof restored === 'object'
        ? (restored as { selectedItemIds?: string[] }).selectedItemIds
        : undefined;
    return (
      <DeclarativeConditionFilter
        instance={instance}
        classNames={{
          ...fieldStyles,
          ...(instanceId === 'inst_page11_filter'
            ? { fieldLabel: fieldStyles.visuallyHidden }
            : {}),
        }}
        {...(restoredItemIds && restoredItemIds.length > 0
          ? { initialSelectedItemIds: restoredItemIds }
          : {})}
      />
    );
  }
  if (kind === 'pricing_input') {
    // 已输入计算过程/总票价经 initialCalculation/initialTotal 进入共享
    // 计价键盘（HCI-CP-10 恢复路径，首渲染一致；恢复零事件）
    const restored = restoreInstanceValueFromState(pageId, instanceId, state);
    const restoredCalc =
      restored && typeof restored === 'object'
        ? (restored as { calculationProcess?: string }).calculationProcess
        : undefined;
    const restoredTotal =
      restored && typeof restored === 'object'
        ? (restored as { totalPrice?: string }).totalPrice
        : undefined;
    return (
      <DeclarativePricingKeyboard
        instance={instance}
        classNames={fieldStyles}
        {...(typeof restoredCalc === 'string' && restoredCalc.length > 0
          ? { initialCalculation: restoredCalc }
          : {})}
        {...(typeof restoredTotal === 'string' && restoredTotal.length > 0
          ? { initialTotal: restoredTotal }
          : {})}
      />
    );
  }
  return null;
}

export interface DeclarationHighlightTerm {
  term: string;
  className?: string;
}

/**
 * 声明正文渲染器——迁移页说明性正文唯一源自任务声明（content.body），
 * 页面不得维护第二份副本；`{taskDurationMinutes}` 等占位符由调用方插值；
 * highlightTerms 声明的关键值渲染为高亮片段。
 */
export function DeclarationInstructionText({
  pageId,
  fieldId,
  interpolations = {},
  highlightTerms = [
    '40分钟',
    '无法进入下一步',
    '无法返回修改',
    '18时30分前',
    '【路线1】',
    '【路线5】',
  ],
  highlightClassName = fieldStyles.important,
}: {
  pageId: string;
  fieldId: string;
  interpolations?: Record<string, string | number>;
  highlightTerms?: Array<string | DeclarationHighlightTerm>;
  highlightClassName?: string;
}) {
  const instance = useMemo(
    () => getDeclarationPage(pageId)?.instances.find((inst) => inst.fieldId === fieldId),
    [pageId, fieldId]
  );
  const body = instance?.content?.body || '';
  if (!body) {
    return null;
  }

  let rendered: string = body;
  Object.entries(interpolations).forEach(([key, value]) => {
    rendered = rendered.split(`{${key}}`).join(String(value));
  });

  const normalizedTerms: DeclarationHighlightTerm[] = highlightTerms.map((term) =>
    typeof term === 'string' ? { term } : term
  );
  if (normalizedTerms.length === 0) {
    return <>{rendered}</>;
  }

  const pattern = new RegExp(
    `(${normalizedTerms.map(({ term }) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`
  );
  const parts = rendered.split(pattern);
  const termByExact = new Map(normalizedTerms.map((item) => [item.term, item]));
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

/** 共享组件值 → G4Context 既有 state 字段的回写表（setters 为稳定引用） */
function useValueWriters() {
  const context = useG4Context();
  return useMemo(
    () => ({
      problemAnswer: (value: unknown) => context.setProblemAnswer(String(value ?? '')),
      selectedFactors: (value: unknown) =>
        context.setSelectedFactorsBatch(Array.isArray(value) ? value : []),
      selectedStation: (value: unknown) => context.setSelectedStation(value as string | null),
      stationReason: (value: unknown) => context.setStationReason(String(value ?? '')),
      route1: (value: unknown) => context.updateRouteInput('route1', String(value ?? '')),
      route5: (value: unknown) => context.updateRouteInput('route5', String(value ?? '')),
      // HCI-CP-09：时间线方案快照/总用时/是否最优（页 8/9 声明实例回写）
      solutionPlan: (value: unknown) => {
        const patch = value as { solutionId: string; tasks: unknown[]; relationships: unknown[] };
        context.setSolutionPlan(patch.solutionId, patch.tasks, patch.relationships);
      },
      solutionInputTime: (value: unknown) => {
        const patch = value as { solutionId: string; time: string };
        context.setSolutionInputTime(patch.solutionId, patch.time);
      },
      isOptimal: (value: unknown) => context.setIsOptimal(value as boolean | null),
      // HCI-CP-10：车票筛选/计价实例（页 10/11 声明实例回写）
      selectedTrains: (value: unknown) =>
        context.setSelectedTrainsBatch(Array.isArray(value) ? (value as string[]) : []),
      recommendedTrain: (value: unknown) => context.setRecommendedTrain((value as string) ?? null),
      recommendReason: (value: unknown) => context.setRecommendReason(String(value ?? '')),
      pricingSnapshot: (value: unknown) => {
        const patch = value as { calculationProcess: string; totalPrice: string };
        context.setCalculationProcess(patch.calculationProcess);
        context.setTotalPrice(patch.totalPrice);
      },
    }),
    // G4Context 的 setters 均为 useCallback 稳定引用
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
}

/**
 * flush 桥接（CP-05 D1 教训）：把共享组件注册到 AssemblyPageProvider 的
 * 收尾（collectors 的 flush('submit')）接入 G4Context 通道——Component
 * 提交管线在组装 mark 前统一调用。缺失时共享文本/地图组件的提交收尾
 * 事件会丢失。
 */
function G4AssemblyFlushBridge() {
  const contextValue = useG4Context();
  const { flushCollectors } = useAssemblyPage();
  const registerTraceCollectorFlush = contextValue?.registerTraceCollectorFlush;

  useEffect(() => {
    if (typeof registerTraceCollectorFlush !== 'function') {
      return undefined;
    }
    return registerTraceCollectorFlush(flushCollectors);
  }, [flushCollectors, registerTraceCollectorFlush]);

  return null;
}

/**
 * 恢复种子化：挂载时把 G4Context 既有 state 解析为共享实例值（与迁移前
 * "回到页面恢复已答内容"一致——G4Context state 在页间持久）。恢复初始
 * 化不是学生操作——不产生 trace 事件，也不向答案路径重复回写（写回写
 * 的是相同值，幂等）。文本/地图里程的显示恢复由 DeclarativeSlot 的
 * initialText/initialMileages 路径承担（首渲染一致）；本 Seeder 对全部
 * 实例幂等种子化值域（选择类实例的显示恢复依赖此处）。
 */
function G4RestoreSeeder({ pageId }: { pageId: string }) {
  const { state } = useG4Context();
  const { updateInstanceValue } = useAssemblyPage();

  useEffect(() => {
    const page = getDeclarationPage(pageId);
    page?.instances.forEach((instance) => {
      const restored = restoreInstanceValueFromState(pageId, instance.instanceId, state);
      if (restored === undefined) {
        return;
      }
      const isEmpty = restored === '' || (Array.isArray(restored) && restored.length === 0);
      if (isEmpty) {
        return;
      }
      updateInstanceValue(instance.instanceId, restored);
    });
    // 仅挂载时执行一次恢复
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

export interface G4AssemblyProviderProps {
  pageId: string;
  /** 页面级 trace logger（useG4TracePageStart 产物；null = 本页无 L2 采集） */
  traceLogger: PageTraceLogger | null;
  children: React.ReactNode;
}

/**
 * g4 声明页组装外壳（页面布局内使用）：值域 + trace logger + flush 桥接
 * + 恢复种子化；children 为页面布局（含 DeclarativeSlot 渲染位与专有部件）。
 */
export function G4AssemblyProvider({ pageId, traceLogger, children }: G4AssemblyProviderProps) {
  const pageDeclaration = useMemo(() => getDeclarationPage(pageId), [pageId]);
  const { pageNumber } = useG4Context();
  const writers = useValueWriters();

  const handleValueChange = useMemo(
    () => (instanceId: string, value: unknown) => {
      const patch = deriveStatePatchFromInstanceValue(pageId, instanceId, value);
      if (!patch) {
        return;
      }
      Object.entries(patch).forEach(([key, patchValue]) => {
        const writer = writers[key as keyof typeof writers];
        if (typeof writer === 'function') {
          writer(patchValue);
        }
      });
    },
    [pageId, writers]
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
      <G4AssemblyFlushBridge />
      <G4RestoreSeeder pageId={pageId} />
      {children}
    </AssemblyPageProvider>
  );
}

export default G4AssemblyProvider;
