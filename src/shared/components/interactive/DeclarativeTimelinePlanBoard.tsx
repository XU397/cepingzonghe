import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TimelinePaletteOutlet } from './TimelinePaletteGroup';
import { useTimelinePaletteGroup } from './timelinePaletteContext';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration, TimelineItemDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';
import type { MechanismClassNames } from './presentation';

/**
 * 声明式共享时间线方案编排板（hci.timeline.plan_board，HCI-CP-03）。
 *
 * 一个实例 = 一套独立时间安排（方案）：任务通过声明携带活动集合（含
 * 任务规则时长）与并行轨道集合，本组件只负责拖放编排、结构与采集，
 * 不重新设计测评、不做规则解释。
 * 可选 TimelinePaletteGroup 将一组素材放在多个方案上方：素材所属实例
 * 记录真实开始，结束仍使用既有 target_instance_id 记录目标方案；
 * 目标方案自己发布快照，不新增采集字段，不支持已放置条跨方案直移。
 *
 * 采集（hci-common-l2-contract v1.1.0 拖拽边界）：
 * - 每次拖拽尝试 DRAG_START + DRAG_END 成对（drag_id 配对，实例内递增）；
 * - complete：落入本方案轨道（新增放置/位置调整）或已放置条被明确移回
 *   调色板（方案状态发生改变，target_instance_id = 本方案实例）；
 * - cancel：调色板条拿起后放回调色板（未放置，答案不变，尝试保留）；
 * - outside_target：释放在全部有效区域之外（drop_zone_id 记录落点区域，
 *   答案不变，尝试保留）；
 * - 禁止逐帧 pointer/mousemove 记录；不把取消解释为放弃或错误；
 * - 拖拽进行中发生提交收尾（flush）或组件卸载时，以 cancel 补齐 DRAG_END，
 *   保证同一提交内起止配对完整。边界说明：该保证覆盖本组件自身注册的
 *   flush 与卸载清理（同步执行）；任意调用方若在卸载前自行读取/复制
 *   操作列表，仍可能只见到未闭合的 DRAG_START（消费方读取时机归其自身
 *   责任），本组件不对任意调用方的预提交快照时序作保证。
 * - 多指针（修复轮 F1）：单活动尝试语义——已有未闭合尝试时，后续指针的
 *   按下被明确忽略（不替换、不新开尝试、不产生事件）；move/up/cancel/
 *   lostpointercapture 仅归属指针有效，异指针不能驱动或闭合活动尝试。
 * - 板边界（修复轮 F2/R2a/R3）：落点判定以板面二维边界先行，且消费板面
 *   **实际渲染尺寸**并统一到 padding-box 坐标系（clientWidth/Height +
 *   clientLeft/Top 原点归一；jsdom 零尺寸回退 rect/逻辑几何）——指针
 *   越出板面（左右/上下）一律 outside_target(zone_outside_board)，先于
 *   轨道/调色板命中，杜绝"y 命中但 x 越界"的画面外不可见放置，也杜绝
 *   宽板误拒板内点/窄板误收板外点与 border-box/CSS 坐标混用的边框偏移。
 * - 吸附后可见性（修复轮 R2b）：轨道命中后校验吸附位置——块左缘必须
 *   小于板宽（至少部分可见）；指针在板内但抓取偏移极小、取整把整块
 *   推出右缘时，按 outside_target(zone_track_beyond_edge) 拒绝，
 *   部分出界的合法放置（左缘可见）不受影响。
 * - disabled（修复轮 F3）：提交等待窗口等场景显式锁定——不开始新拖拽、
 *   不重置（零学生事件），画面只读；由页面在提交边界控制。
 *
 * 单一状态源（AC03）：放置状态以 ref 为源（批处理安全），state 仅作渲染
 * 镜像；每次变更把结构化快照 {placements, relationships} 发布到
 * AssemblyPageProvider——最终结构化答案与画面来自同一快照。
 *
 * 键盘可达性：调色板与已放置条均为可聚焦控件；键盘替代路径（放置/调整）
 * 归任务侧扩展，本组件不引入新交互规则。
 */

/** 每分钟像素（沿用 g4 时间线比例：1 分钟 = 40px） */
export const TIMELINE_PX_PER_MINUTE = 40;
/** 分钟 0 的 x 起点（沿用 g4 左缘 x=40） */
export const TIMELINE_X_ORIGIN = 40;
/** 活动条高度 */
export const TIMELINE_BLOCK_HEIGHT = 48;
/** 调色板条带高度（y ∈ [0, 80)，活动条绘制于 y=16） */
export const TIMELINE_PALETTE_HEIGHT = 80;
/** 调色板活动条间距 */
export const TIMELINE_PALETTE_GAP = 12;
/** 轨道带顶 y 起点（第 i 条轨道带 y ∈ [120 + 80i, 120 + 80i + 80)） */
export const TIMELINE_TRACK_Y_START = 120;
/** 轨道带高度 */
export const TIMELINE_TRACK_BAND_HEIGHT = 80;
/** 放置条在轨道带内的 y 内缩 */
export const TIMELINE_TRACK_BLOCK_INSET = 16;

const PALETTE_DROP_ZONE_ID = 'zone_palette';

interface TimelinePlacement {
  placementId: string;
  itemId: string;
  trackId: string;
  startMinute: number;
  durationMinutes: number;
}

export type { TimelinePlacement };

export interface TimelinePlacementRelationship {
  aPlacementId: string;
  bPlacementId: string;
  kind: 'serial' | 'parallel' | 'overlapping' | 'disjoint';
}

export interface TimelinePlanSnapshot {
  placements: TimelinePlacement[];
  relationships: TimelinePlacementRelationship[];
}

const rangesOverlap = (a: TimelinePlacement, b: TimelinePlacement): boolean =>
  a.startMinute < b.startMinute + b.durationMinutes &&
  b.startMinute < a.startMinute + a.durationMinutes;

/**
 * 从放置状态派生串行/并行事实（只报告结构事实，不做规则解释）：
 * - 同轨道不重叠 → serial（按开始时间先后成立）；
 * - 同轨道重叠 → overlapping（事实呈现，不推断为错误）；
 * - 跨轨道时间重叠 → parallel；
 * - 其余 → disjoint。
 */
export function deriveTimelineRelationships(
  placements: TimelinePlacement[]
): TimelinePlacementRelationship[] {
  const relationships: TimelinePlacementRelationship[] = [];
  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      const a = placements[i];
      const b = placements[j];
      let kind: TimelinePlacementRelationship['kind'];
      if (a.trackId === b.trackId) {
        kind = rangesOverlap(a, b) ? 'overlapping' : 'serial';
      } else {
        kind = rangesOverlap(a, b) ? 'parallel' : 'disjoint';
      }
      relationships.push({ aPlacementId: a.placementId, bPlacementId: b.placementId, kind });
    }
  }
  return relationships;
}

export function buildTimelinePlanSnapshot(placements: TimelinePlacement[]): TimelinePlanSnapshot {
  return {
    placements: placements.map(placement => ({ ...placement })),
    relationships: deriveTimelineRelationships(placements),
  };
}

interface ActiveDrag {
  dragId: string;
  itemId: string;
  /** 归属指针 ID（F1：多指针重叠时按指针归属校验 move/up/cancel） */
  pointerId: number;
  /** 拖拽来源：调色板条（未放置）或已放置条（调整/移除） */
  source: 'palette' | 'placed';
  /** source === 'placed' 时对应的放置 ID */
  placementId: string | null;
  /** 抓取偏移（板坐标，块左上角相对指针） */
  grabOffsetX: number;
  grabOffsetY: number;
  /** 指针当前板坐标 */
  pointerX: number;
  pointerY: number;
  /** 拖拽开始时的方案快照（value_before 源） */
  valueBefore: TimelinePlanSnapshot;
  item: TimelineItemDeclaration;
}

interface BoardGeometry {
  /** 调色板活动条布局（板坐标，唯一布局来源；测试据此驱动） */
  paletteItemX: Record<string, number>;
  boardWidth: number;
  boardHeight: number;
}

const buildGeometry = (
  instance: InstanceDeclaration,
  trackStartY = TIMELINE_TRACK_Y_START,
  trackBandHeight = TIMELINE_TRACK_BAND_HEIGHT
): BoardGeometry => {
  const timeline = instance.timeline!;
  const paletteItemX: Record<string, number> = {};
  let x = TIMELINE_X_ORIGIN;
  const sortedItems = [...timeline.items].sort((a, b) => a.orderIndex - b.orderIndex);
  sortedItems.forEach(item => {
    paletteItemX[item.itemId] = x;
    x += item.durationMinutes * TIMELINE_PX_PER_MINUTE + TIMELINE_PALETTE_GAP;
  });
  const boardWidth = Math.max(x + TIMELINE_PALETTE_GAP, 1000);
  const boardHeight = trackStartY + timeline.tracks.length * trackBandHeight;
  return { paletteItemX, boardWidth, boardHeight };
};

export interface TimelinePlanPresentation {
  classNames?: MechanismClassNames;
  compact?: boolean;
  axis?: React.ReactNode;
  renderItem?: (_item: TimelineItemDeclaration) => React.ReactNode;
  itemStyle?: (_item: TimelineItemDeclaration) => React.CSSProperties;
  /** Optional visual geometry; durations, minute snapping and trace identities stay unchanged. */
  geometry?: {
    blockHeight: number;
    paletteHeight: number;
    trackStartY: number;
    trackBandHeight: number;
    blockInset: number;
  };
  hideTrackLabels?: boolean;
  hidePaletteLabel?: boolean;
  showSnapPreview?: boolean;
  scrollable?: boolean;
}
export interface DeclarativeTimelinePlanBoardProps {
  presentation?: TimelinePlanPresentation;
  instance: InstanceDeclaration;
  /**
   * 提交等待窗口等场景的显式锁定（HCI-CP-03 F3）。
   */
  disabled?: boolean;
  /**
   * 恢复场景的初始放置（HCI-CP-09，呈现层可选 props——CP-08
   * DeclarativeRouteMap initialMileages 先例）：
   * - 仅在 scope 首渲染时种子化 placementsRef（含 placementId 序号接续，
   *   后续新放置的 p 序号不与已恢复放置冲突）并发布等值快照；
   * - 不产生任何学生事件（恢复不是学生操作）；keyed 重挂即新作用域；
   * - 默认 undefined 时行为与本 props 引入前逐字节一致（对既有模块
   *   身份零影响）。
   */
  initialPlacements?: TimelinePlacement[];
  /**
   * 拖拽尝试序号接续种子（HCI-CP-09 修复轮 F1，呈现层可选 props）：
   * - 条件分支重入/页面重挂重建 scope 时，drag_id 序号从本种子接续
   *   （种子=同页操作流内本实例已用最大序号），保证同一提交的
   *   operationList 内 drag_id 全程唯一（历史尝试事件不删除——
   *   未完成尝试也要追踪是任务语义）；
   * - 仅 scope 首渲染捕获一次，此后不因 props 变化改写（keyed 重挂
   *   即新作用域）；不产生任何事件（种子化不是学生操作）；
   * - 默认 undefined → 0，行为与本 props 引入前一致（对既有模块零影响）。
   */
  initialDragSeq?: number;
}

/**
 * 声明式共享时间线编排板外壳：按「页面+实例+组件版本」身份 keyed 重挂
 * 内部作用域组件（沿用 CP-02 R2a 先例：keyed 重挂是唯一状态重建机制，
 * 不使用渲染期 ref 改写）。身份变化 = 全新方案会话。
 */
export default function DeclarativeTimelinePlanBoard({
  instance,
  disabled = false,
  initialPlacements,
  initialDragSeq,
  presentation,
}: DeclarativeTimelinePlanBoardProps) {
  const { pageDeclaration } = useAssemblyPage();
  const scopeKey = `${pageDeclaration.pageId}::${instance.instanceId}::hci.timeline.plan_board@1.0.0`;
  return (
    <TimelinePlanBoardScope
      key={scopeKey}
      instance={instance}
      disabled={disabled}
      initialPlacements={initialPlacements}
      initialDragSeq={initialDragSeq}
      presentation={presentation}
    />
  );
}

function TimelinePlanBoardScope({
  instance,
  disabled,
  initialPlacements,
  initialDragSeq,
  presentation,
}: {
  instance: InstanceDeclaration;
  disabled: boolean;
  initialPlacements?: TimelinePlacement[];
  initialDragSeq?: number;
  presentation?: TimelinePlanPresentation;
}) {
  const paletteGroup = useTimelinePaletteGroup();
  const classNames = presentation?.classNames ?? {};
  const trackStartY = paletteGroup
    ? 8
    : (presentation?.geometry?.trackStartY ??
      (presentation?.compact ? 100 : TIMELINE_TRACK_Y_START));
  const trackBandHeight =
    presentation?.geometry?.trackBandHeight ??
    (presentation?.compact ? 60 : TIMELINE_TRACK_BAND_HEIGHT);
  const blockInset =
    presentation?.geometry?.blockInset ?? (presentation?.compact ? 8 : TIMELINE_TRACK_BLOCK_INSET);
  const blockHeight = presentation?.geometry?.blockHeight ?? TIMELINE_BLOCK_HEIGHT;
  const paletteHeight = paletteGroup
    ? 0
    : (presentation?.geometry?.paletteHeight ?? TIMELINE_PALETTE_HEIGHT);
  const paletteItemY = presentation?.geometry
    ? (paletteHeight - blockHeight) / 2
    : TIMELINE_PALETTE_HEIGHT - TIMELINE_BLOCK_HEIGHT - TIMELINE_PALETTE_GAP;
  const { traceLogger, updateInstanceValue, registerFlush } = useAssemblyPage();
  const instanceId = instance.instanceId;
  const timeline = instance.timeline!;
  const geometry = useMemo(
    () => buildGeometry(instance, trackStartY, trackBandHeight),
    [instance, trackStartY, trackBandHeight]
  );
  const itemById = useMemo(() => {
    const map = new Map<string, TimelineItemDeclaration>();
    timeline.items.forEach(item => map.set(item.itemId, item));
    return map;
  }, [timeline]);

  const trackBandY = useCallback(
    (trackId: string) => {
      const index = timeline.tracks.findIndex(track => track.trackId === trackId);
      return trackStartY + index * trackBandHeight;
    },
    [timeline, trackStartY, trackBandHeight]
  );

  const boardRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  /**
   * 批处理安全的当前值源（沿用 CP-02 F1/F2 教训）：放置状态与拖拽计数
   * 以 ref 为源，state 仅作渲染镜像；采集与快照发布不进入 state 更新器。
   *
   * initialPlacements（HCI-CP-09 恢复路径）：仅 scope 首渲染捕获一次
   * 种子（含 placementId 序号接续——恢复后新放置的 p 序号不与已恢复
   * 放置冲突）；此后不因 props 引用变化改写（keyed 重挂即新作用域）。
   */
  const seededPlacementsRef = useRef<TimelinePlacement[] | null>(null);
  if (seededPlacementsRef.current === null) {
    seededPlacementsRef.current = initialPlacements
      ? initialPlacements.map(placement => ({ ...placement }))
      : [];
  }
  const placementsRef = useRef<TimelinePlacement[]>(seededPlacementsRef.current);
  /**
   * 拖拽尝试序号（F1 接续）：scope 首渲染从 initialDragSeq 种子化——
   * 条件分支重入/页面重挂后新尝试的 drag_id 序号接续已用最大值，
   * 同一提交的 operationList 内 drag_id 全程唯一（历史尝试事件保留）。
   */
  const dragSeqRef = useRef(
    typeof initialDragSeq === 'number' && Number.isFinite(initialDragSeq) && initialDragSeq > 0
      ? Math.floor(initialDragSeq)
      : 0
  );
  const placementSeqRef = useRef(
    // 恢复放置的 p 序号接续（如 …_p3 → 后续从 p4 起），保证提交内
    // placementId 全程唯一可追溯
    seededPlacementsRef.current.reduce((max, placement) => {
      const match = /_p(\d+)$/.exec(placement.placementId);
      const seq = match ? Number.parseInt(match[1], 10) : 0;
      return Number.isFinite(seq) && seq > max ? seq : max;
    }, 0)
  );
  const activeDragRef = useRef<ActiveDrag | null>(null);

  const [placements, setPlacements] = useState<TimelinePlacement[]>(seededPlacementsRef.current);
  const [ghost, setGhost] = useState<{
    itemId: string;
    x: number;
    y: number;
    width: number;
  } | null>(null);
  const [groupPreview, setGroupPreview] = useState<{
    trackId: string;
    startMinute: number;
    width: number;
  } | null>(null);

  const publishSnapshot = useCallback(
    (next: TimelinePlacement[]) => {
      updateInstanceValue(instanceId, buildTimelinePlanSnapshot(next));
    },
    [instanceId, updateInstanceValue]
  );

  /** 挂载即种子化初始快照（系统呈现不产生学生事件；keyed 重挂后自动重置） */
  useEffect(() => {
    publishSnapshot(placementsRef.current);
    // 仅挂载一次（keyed 重挂即新作用域）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeOpenDrag = useCallback(() => {
    const active = activeDragRef.current;
    if (!active) {
      return;
    }
    activeDragRef.current = null;
    setGhost(null);
    paletteGroup?.clearPreview();
    // 拖拽被外力收尾（提交/卸载/指针捕获丢失）：尝试事实保留，答案不变
    traceLogger?.dragEnd({
      dragId: active.dragId,
      itemId: active.itemId,
      outcome: 'cancel',
      valueBefore: active.valueBefore,
      metadata: { source_instance_id: instanceId, close_reason: 'session_close' },
    });
  }, [instanceId, traceLogger, paletteGroup]);

  /**
   * 拖拽进行中页面提交/组件卸载时补齐 DRAG_END（cancel），
   * 保证同一提交的 operationList 内起止配对完整（合同 pairing_required）。
   */
  useEffect(() => {
    const unregister = registerFlush(closeOpenDrag);
    return () => {
      unregister();
      closeOpenDrag();
    };
  }, [closeOpenDrag, registerFlush]);

  /**
   * R3：指针坐标归一到 **padding-box 原点**（rect 原点 + clientLeft/Top
   * 边框宽）——与绝对定位子元素的 CSS left/top 及 overflow 裁剪边界同系，
   * 消除 border-box 与 CSS 定位坐标混用（1px 边框双重偏移）。
   */
  const toBoardPoint = useCallback((clientX: number, clientY: number) => {
    const board = boardRef.current;
    const rect = board?.getBoundingClientRect();
    const left = (rect?.left ?? 0) + (board?.clientLeft ?? 0);
    const top = (rect?.top ?? 0) + (board?.clientTop ?? 0);
    return { x: clientX - left, y: clientY - top };
  }, []);

  const beginDrag = useCallback(
    (
      event: React.PointerEvent,
      item: TimelineItemDeclaration,
      source: 'palette' | 'placed',
      originX: number,
      originY: number,
      placementId: string | null
    ) => {
      if (disabled) {
        return;
      }
      if (event.button !== 0 && event.button !== undefined) {
        return;
      }
      // F1 单活动尝试语义：已有未闭合尝试时明确忽略后续指针的按下
      // （不替换、不新开尝试）——防止前一尝试的 DRAG_START 悬空导致
      // 同一提交配对失败。被忽略的指针按下不产生任何事件。
      if (activeDragRef.current) {
        return;
      }
      const point = toBoardPoint(event.clientX, event.clientY);
      dragSeqRef.current += 1;
      const active: ActiveDrag = {
        dragId: `${instanceId}_drag_${dragSeqRef.current}`,
        itemId: item.itemId,
        pointerId: event.pointerId,
        source,
        placementId,
        grabOffsetX: point.x - originX,
        grabOffsetY: point.y - originY,
        pointerX: point.x,
        pointerY: point.y,
        valueBefore: buildTimelinePlanSnapshot(placementsRef.current),
        item,
      };
      activeDragRef.current = active;
      setGhost({
        itemId: item.itemId,
        x: originX,
        y: originY,
        width: item.durationMinutes * TIMELINE_PX_PER_MINUTE,
      });
      traceLogger?.dragStart({
        dragId: active.dragId,
        itemId: item.itemId,
        sourceInstanceId: instanceId,
        valueBefore: active.valueBefore,
      });
      try {
        (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
      } catch {
        // jsdom / 无指针捕获环境：事件冒泡路径仍驱动拖拽
      }
    },
    [disabled, instanceId, toBoardPoint, traceLogger]
  );

  const handlePalettePointerDown = useCallback(
    (event: React.PointerEvent, item: TimelineItemDeclaration) => {
      const rect = paletteGroup ? event.currentTarget.getBoundingClientRect() : null;
      const origin = rect
        ? toBoardPoint(rect.left, rect.top)
        : { x: geometry.paletteItemX[item.itemId], y: paletteItemY };
      beginDrag(event, item, 'palette', origin.x, origin.y, null);
    },
    [beginDrag, geometry, paletteItemY, paletteGroup, toBoardPoint]
  );

  const handlePlacedPointerDown = useCallback(
    (event: React.PointerEvent, placement: TimelinePlacement) => {
      const item = itemById.get(placement.itemId);
      if (!item) {
        return;
      }
      beginDrag(
        event,
        item,
        'placed',
        TIMELINE_X_ORIGIN + placement.startMinute * TIMELINE_PX_PER_MINUTE,
        trackBandY(placement.trackId) + blockInset,
        placement.placementId
      );
    },
    [beginDrag, itemById, trackBandY, blockInset]
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent) => {
      const active = activeDragRef.current;
      // F1：仅归属指针驱动活动尝试
      if (!active || event.pointerId !== active.pointerId) {
        return;
      }
      // Optional scrolling is purely visual; no move/scroll events enter the trace.
      const viewport = presentation?.scrollable ? viewportRef.current : null;
      if (viewport) {
        const rect = viewport.getBoundingClientRect();
        if (event.clientY >= rect.top && event.clientY <= rect.bottom) {
          if (event.clientX > rect.right - 32 && event.clientX < rect.right)
            viewport.scrollLeft += 24;
          else if (event.clientX < rect.left + 32 && event.clientX > rect.left)
            viewport.scrollLeft -= 24;
        }
      }
      const point = toBoardPoint(event.clientX, event.clientY);
      active.pointerX = point.x;
      active.pointerY = point.y;
      if (paletteGroup && active.source === 'palette') {
        paletteGroup.clearPreview();
        const hit = paletteGroup.locate(event.clientX, event.clientY, active.grabOffsetX);
        hit?.target.preview({
          trackId: hit.trackId,
          startMinute: hit.startMinute,
          width: active.item.durationMinutes * TIMELINE_PX_PER_MINUTE,
        });
      }
      setGhost(prev =>
        prev
          ? {
              ...prev,
              x: point.x - active.grabOffsetX,
              y: point.y - active.grabOffsetY,
            }
          : prev
      );
    },
    [toBoardPoint, presentation?.scrollable, paletteGroup]
  );

  /** 命中轨道带：返回 trackId（带内含内缩容差）；未命中返回 null */
  const hitTrack = useCallback(
    (y: number): string | null => {
      for (let i = 0; i < timeline.tracks.length; i += 1) {
        const bandTop = trackStartY + i * trackBandHeight;
        if (y >= bandTop && y < bandTop + trackBandHeight) {
          return timeline.tracks[i].trackId;
        }
      }
      return null;
    },
    [timeline, trackStartY, trackBandHeight]
  );

  const hitPalette = useCallback(
    (point: { x: number; y: number }) => point.y >= 0 && point.y < paletteHeight,
    [paletteHeight]
  );

  /**
   * R2a/R3：命中与可见性判定消费板面的**实际 DOM 尺寸**，且统一到
   * padding-box 坐标系——clientWidth/clientHeight（不含边框）既是
   * 绝对定位子元素的坐标上界，也是 overflow:hidden 的裁剪边界；
   * rect.width（border-box）与 CSS left 直接比较会把 1px 边框双重计入
   * （Chrome 实测：1001/1002px 板吸附 left=1000 实际可见 0px 仍被误收）。
   * 回退链：client*（真实布局）→ rect（jsdom 实例级 rect 覆盖）→ 逻辑几何。
   */
  const getBoardBounds = useCallback(() => {
    const board = boardRef.current;
    const rect = board?.getBoundingClientRect();
    const fromClient =
      board && board.clientWidth > 0
        ? { width: board.clientWidth, height: board.clientHeight || geometry.boardHeight }
        : null;
    const fromRect = rect && rect.width > 0 ? { width: rect.width, height: rect.height } : null;
    return fromClient ?? fromRect ?? { width: geometry.boardWidth, height: geometry.boardHeight };
  }, [geometry.boardHeight, geometry.boardWidth]);

  useEffect(() => {
    if (!paletteGroup) return;
    return paletteGroup.register({
      instanceId,
      hit: (x, y, grabX) => {
        if (disabled) return null;
        const viewport = viewportRef.current?.getBoundingClientRect();
        if (
          viewport &&
          viewport.width > 0 &&
          (x < viewport.left || x > viewport.right || y < viewport.top || y > viewport.bottom)
        )
          return null;
        const point = toBoardPoint(x, y),
          bounds = getBoardBounds();
        const trackId = hitTrack(point.y);
        const startMinute = Math.max(
          0,
          Math.round((point.x - grabX - TIMELINE_X_ORIGIN) / TIMELINE_PX_PER_MINUTE)
        );
        return trackId &&
          point.x >= 0 &&
          point.x <= bounds.width &&
          TIMELINE_X_ORIGIN + startMinute * TIMELINE_PX_PER_MINUTE < bounds.width
          ? { trackId, startMinute }
          : null;
      },
      preview: setGroupPreview,
      place: (item, trackId, startMinute) => {
        placementSeqRef.current += 1;
        const next = [
          ...placementsRef.current,
          {
            placementId: `${instanceId}_p${placementSeqRef.current}`,
            itemId: item.itemId,
            trackId,
            startMinute,
            durationMinutes: item.durationMinutes,
          },
        ];
        placementsRef.current = next;
        setPlacements(next);
        publishSnapshot(next);
        return buildTimelinePlanSnapshot(next);
      },
    });
  }, [paletteGroup, instanceId, disabled, toBoardPoint, getBoardBounds, hitTrack, publishSnapshot]);

  const handlePointerUp = useCallback(
    (event: React.PointerEvent) => {
      const active = activeDragRef.current;
      // F1：仅归属指针能结束活动尝试
      if (!active || event.pointerId !== active.pointerId) {
        return;
      }
      activeDragRef.current = null;
      setGhost(null);
      paletteGroup?.clearPreview();
      try {
        (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
      } catch {
        // 忽略：无捕获可释放
      }

      const point = toBoardPoint(event.clientX, event.clientY);

      if (paletteGroup && active.source === 'palette') {
        const hit = paletteGroup.locate(event.clientX, event.clientY, active.grabOffsetX);
        if (hit && hit.target.instanceId !== instanceId) {
          const after = hit.target.place(active.item, hit.trackId, hit.startMinute);
          traceLogger?.dragEnd({
            dragId: active.dragId,
            itemId: active.itemId,
            outcome: 'complete',
            targetInstanceId: hit.target.instanceId,
            valueBefore: active.valueBefore,
            valueAfter: after,
            metadata: { source_instance_id: instanceId, drop_zone_id: `zone_track_${hit.trackId}` },
          });
          return;
        }
      }
      const commonPalette = paletteGroup?.host?.getBoundingClientRect();
      const insideCommonPalette =
        !!commonPalette &&
        commonPalette.width > 0 &&
        event.clientX >= commonPalette.left &&
        event.clientX <= commonPalette.right &&
        event.clientY >= commonPalette.top &&
        event.clientY < commonPalette.bottom;

      // F2/R2a：板边界（二维）先行且以实际渲染尺寸为准——指针越出
      // 板面（左右或上下）一律 outside_target(zone_outside_board)，
      // 先于任何区域命中判断，防止"y 命中轨道带但 x 已越界"产生
      // 画面外不可见放置（宽板误拒/窄板误收均消除）。
      const bounds = getBoardBounds();
      const viewport = presentation?.scrollable
        ? viewportRef.current?.getBoundingClientRect()
        : null;
      const insideViewport =
        !viewport ||
        viewport.width === 0 ||
        (event.clientX >= viewport.left &&
          event.clientX <= viewport.right &&
          event.clientY >= viewport.top &&
          event.clientY <= viewport.bottom);
      const insideBoard =
        insideViewport &&
        point.x >= 0 &&
        point.x <= bounds.width &&
        point.y >= 0 &&
        point.y <= bounds.height;
      if (!insideBoard && !insideCommonPalette) {
        traceLogger?.dragEnd({
          dragId: active.dragId,
          itemId: active.itemId,
          outcome: 'outside_target',
          dropZoneId: 'zone_outside_board',
          valueBefore: active.valueBefore,
          metadata: { source_instance_id: instanceId },
        });
        return;
      }

      const blockLeft = point.x - active.grabOffsetX;
      const trackId = insideCommonPalette ? null : hitTrack(point.y);

      if (trackId !== null) {
        // complete：落入本方案轨道（新增放置或调整）
        const startMinute = Math.max(
          0,
          Math.round((blockLeft - TIMELINE_X_ORIGIN) / TIMELINE_PX_PER_MINUTE)
        );
        // R2b：吸附后位置校验——块左缘必须小于板宽（至少部分可见）。
        // 指针在板内但抓取偏移极小时，吸附取整可能把整块推到右缘之外
        // （overflow:hidden 裁掉、画面不可见却进答案）；部分出界的合法
        // 放置（左缘可见）不拒绝。
        const blockLeftAfterSnap = TIMELINE_X_ORIGIN + startMinute * TIMELINE_PX_PER_MINUTE;
        if (blockLeftAfterSnap >= bounds.width) {
          traceLogger?.dragEnd({
            dragId: active.dragId,
            itemId: active.itemId,
            outcome: 'outside_target',
            dropZoneId: 'zone_track_beyond_edge',
            valueBefore: active.valueBefore,
            metadata: { source_instance_id: instanceId },
          });
          return;
        }
        let nextPlacements: TimelinePlacement[];
        if (active.source === 'placed' && active.placementId) {
          nextPlacements = placementsRef.current.map(placement =>
            placement.placementId === active.placementId
              ? { ...placement, trackId, startMinute }
              : placement
          );
        } else {
          placementSeqRef.current += 1;
          const placement: TimelinePlacement = {
            placementId: `${instanceId}_p${placementSeqRef.current}`,
            itemId: active.itemId,
            trackId,
            startMinute,
            durationMinutes: active.item.durationMinutes,
          };
          nextPlacements = [...placementsRef.current, placement];
        }
        placementsRef.current = nextPlacements;
        setPlacements(nextPlacements);
        publishSnapshot(nextPlacements);
        traceLogger?.dragEnd({
          dragId: active.dragId,
          itemId: active.itemId,
          outcome: 'complete',
          targetInstanceId: instanceId,
          valueBefore: active.valueBefore,
          valueAfter: buildTimelinePlanSnapshot(nextPlacements),
          metadata: { source_instance_id: instanceId, drop_zone_id: `zone_track_${trackId}` },
        });
        return;
      }

      if (hitPalette(point) || insideCommonPalette) {
        if (active.source === 'placed' && active.placementId) {
          // complete：明确移回调色板（方案状态改变：移除该放置）
          const nextPlacements = placementsRef.current.filter(
            placement => placement.placementId !== active.placementId
          );
          placementsRef.current = nextPlacements;
          setPlacements(nextPlacements);
          publishSnapshot(nextPlacements);
          traceLogger?.dragEnd({
            dragId: active.dragId,
            itemId: active.itemId,
            outcome: 'complete',
            targetInstanceId: instanceId,
            valueBefore: active.valueBefore,
            valueAfter: buildTimelinePlanSnapshot(nextPlacements),
            metadata: { source_instance_id: instanceId, drop_zone_id: PALETTE_DROP_ZONE_ID },
          });
          return;
        }
        // cancel：调色板条拿起后放回，未放置（答案不变，尝试保留）
        traceLogger?.dragEnd({
          dragId: active.dragId,
          itemId: active.itemId,
          outcome: 'cancel',
          valueBefore: active.valueBefore,
          metadata: { source_instance_id: instanceId, drop_zone_id: PALETTE_DROP_ZONE_ID },
        });
        return;
      }

      // outside_target：板内但未命中任何有效区域（答案不变，尝试与落点保留）
      traceLogger?.dragEnd({
        dragId: active.dragId,
        itemId: active.itemId,
        outcome: 'outside_target',
        dropZoneId: 'zone_board_void',
        valueBefore: active.valueBefore,
        metadata: { source_instance_id: instanceId },
      });
    },
    [
      getBoardBounds,
      hitPalette,
      hitTrack,
      instanceId,
      publishSnapshot,
      toBoardPoint,
      traceLogger,
      presentation?.scrollable,
      paletteGroup,
    ]
  );

  const handlePointerCancel = useCallback(
    (event: React.PointerEvent) => {
      const active = activeDragRef.current;
      // F1：仅归属指针的取消才收尾活动尝试
      if (!active || event.pointerId !== active.pointerId) {
        return;
      }
      activeDragRef.current = null;
      setGhost(null);
      paletteGroup?.clearPreview();
      try {
        (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
      } catch {
        // 忽略：无捕获可释放
      }
      // 系统中断（pointercancel）：不推断为放弃/错误，尝试事实保留
      traceLogger?.dragEnd({
        dragId: active.dragId,
        itemId: active.itemId,
        outcome: 'cancel',
        valueBefore: active.valueBefore,
        metadata: { source_instance_id: instanceId, close_reason: 'pointercancel' },
      });
    },
    [instanceId, traceLogger, paletteGroup]
  );

  /**
   * F1：归属指针的指针捕获丢失（浏览器中断拖拽的另一形态）——按 cancel
   * 收尾活动尝试；异指针的捕获丢失不影响。挂载在板根（lostpointercapture
   * 自捕获元素冒泡）。
   */
  const handleLostPointerCapture = useCallback(
    (event: React.PointerEvent) => {
      const active = activeDragRef.current;
      if (!active || event.pointerId !== active.pointerId) {
        return;
      }
      activeDragRef.current = null;
      setGhost(null);
      paletteGroup?.clearPreview();
      traceLogger?.dragEnd({
        dragId: active.dragId,
        itemId: active.itemId,
        outcome: 'cancel',
        valueBefore: active.valueBefore,
        metadata: { source_instance_id: instanceId, close_reason: 'lostpointercapture' },
      });
    },
    [instanceId, traceLogger, paletteGroup]
  );

  const handleReset = useCallback(() => {
    if (disabled) {
      return;
    }
    // 重置只作用于本方案实例（AC03：方案间互不串用）；
    // 合同未定义计划重置 L2 事件——重置效果通过结构化答案与后续拖拽
    // 的 value_before/value_after 链条体现，不伪造学生事件。
    closeOpenDrag();
    placementsRef.current = [];
    setPlacements([]);
    publishSnapshot([]);
  }, [closeOpenDrag, disabled, publishSnapshot]);

  const sortedPaletteItems = useMemo(
    () => [...timeline.items].sort((a, b) => a.orderIndex - b.orderIndex),
    [timeline]
  );

  const contentWidth = Math.max(
    geometry.boardWidth,
    ...placements.map(
      p => TIMELINE_X_ORIGIN + (p.startMinute + p.durationMinutes) * TIMELINE_PX_PER_MINUTE + 24
    )
  );
  const active = activeDragRef.current;
  const previewTrack =
    groupPreview?.trackId ??
    (ghost && active && presentation?.showSnapPreview ? hitTrack(active.pointerY) : null);
  const previewLeft = groupPreview
    ? TIMELINE_X_ORIGIN + groupPreview.startMinute * TIMELINE_PX_PER_MINUTE
    : ghost
      ? TIMELINE_X_ORIGIN +
        Math.max(0, Math.round((ghost.x - TIMELINE_X_ORIGIN) / TIMELINE_PX_PER_MINUTE)) *
          TIMELINE_PX_PER_MINUTE
      : 0;
  const bounds = getBoardBounds();
  const canPreview =
    groupPreview ||
    (previewTrack !== null &&
      active &&
      active.pointerX >= 0 &&
      active.pointerX <= bounds.width &&
      active.pointerY <= bounds.height &&
      previewLeft < bounds.width);
  const previewWidth = groupPreview?.width ?? ghost?.width;
  const overlayOrigin = boardRef.current?.getBoundingClientRect();
  const overlay = (node: React.ReactNode) =>
    paletteGroup ? createPortal(node, document.body) : node;

  return (
    <section
      className={classNames.declarativeBlock ?? styles.declarativeBlock}
      data-declarative-instance={instanceId}
      aria-label={instance.questionText || '时间线方案'}
    >
      <legend className={classNames.fieldLabel ?? styles.fieldLabel}>
        {instance.questionText || '时间线方案'}
      </legend>
      <div
        ref={viewportRef}
        className={classNames.timelineViewport}
        style={presentation?.scrollable ? { overflowX: 'auto', overflowY: 'hidden' } : undefined}
      >
        <div
          ref={boardRef}
          className={`${classNames.timelineBoard ?? styles.timelineBoard}${disabled ? ` ${classNames.timelineBoardLocked ?? styles.timelineBoardLocked}` : ''}`}
          data-timeline-board={instanceId}
          data-timeline-locked={disabled ? 'true' : undefined}
          aria-disabled={disabled || undefined}
          style={{
            height: geometry.boardHeight,
            ...(presentation?.scrollable ? { minWidth: contentWidth } : {}),
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handleLostPointerCapture}
        >
          <TimelinePaletteOutlet instanceId={instanceId}>
            <div
              className={classNames.timelinePalette ?? styles.timelinePalette}
              data-timeline-palette={instanceId}
            >
              <span
                hidden={presentation?.hidePaletteLabel}
                className={classNames.timelinePaletteLabel ?? styles.timelinePaletteLabel}
              >
                活动条（拖入下方方案时间线）
              </span>
              {sortedPaletteItems.map(item => (
                <div
                  key={item.itemId}
                  role="button"
                  tabIndex={0}
                  className={classNames.timelineItem ?? styles.timelineItem}
                  data-timeline-item={item.itemId}
                  aria-label={`活动 ${item.itemId} ${item.label} ${item.durationMinutes}分钟`}
                  style={{
                    ...presentation?.itemStyle?.(item),
                    left: geometry.paletteItemX[item.itemId],
                    width: item.durationMinutes * TIMELINE_PX_PER_MINUTE,
                    ...(presentation?.geometry
                      ? { top: paletteGroup ? 6 : paletteItemY, height: blockHeight }
                      : {}),
                  }}
                  onPointerDown={event => handlePalettePointerDown(event, item)}
                >
                  {presentation?.renderItem ? (
                    presentation.renderItem(item)
                  ) : (
                    <>
                      {item.label}（{item.durationMinutes}分钟）
                    </>
                  )}
                </div>
              ))}
            </div>
          </TimelinePaletteOutlet>
          {presentation?.axis}
          {timeline.tracks.map(track => (
            <div
              key={track.trackId}
              className={classNames.timelineTrack ?? styles.timelineTrack}
              data-timeline-track={track.trackId}
              data-snap-active={canPreview && previewTrack === track.trackId ? 'true' : undefined}
              style={{
                top: trackBandY(track.trackId),
                ...(presentation?.compact || presentation?.geometry
                  ? { height: trackBandHeight }
                  : {}),
              }}
            >
              <span
                hidden={presentation?.hideTrackLabels}
                className={classNames.timelineTrackLabel ?? styles.timelineTrackLabel}
              >
                {track.label}
              </span>
            </div>
          ))}
          {canPreview && previewWidth && (
            <div
              aria-hidden="true"
              data-timeline-preview
              className={classNames.timelinePreview}
              style={{
                position: 'absolute',
                pointerEvents: 'none',
                left: previewLeft,
                top: trackBandY(previewTrack!) + blockInset,
                width: previewWidth,
                height: blockHeight,
              }}
            />
          )}
          {placements.map(placement => {
            const item = itemById.get(placement.itemId);
            return (
              <div
                key={placement.placementId}
                role="button"
                tabIndex={0}
                className={classNames.timelinePlacedItem ?? styles.timelinePlacedItem}
                data-timeline-placement={placement.placementId}
                data-item-id={placement.itemId}
                aria-label={`已放置 ${placement.itemId} ${item?.label ?? ''} 第${placement.startMinute}分钟起 ${placement.durationMinutes}分钟`}
                style={{
                  ...(item ? presentation?.itemStyle?.(item) : {}),
                  left: TIMELINE_X_ORIGIN + placement.startMinute * TIMELINE_PX_PER_MINUTE,
                  top: trackBandY(placement.trackId) + blockInset,
                  width: placement.durationMinutes * TIMELINE_PX_PER_MINUTE,
                  ...(presentation?.geometry ? { height: blockHeight } : {}),
                  ...(ghost &&
                  active?.placementId === placement.placementId &&
                  presentation?.showSnapPreview
                    ? { opacity: 0.25 }
                    : {}),
                }}
                onPointerDown={event => handlePlacedPointerDown(event, placement)}
              >
                {item && presentation?.renderItem ? (
                  presentation.renderItem(item)
                ) : (
                  <>
                    {item?.label ?? placement.itemId}（{placement.durationMinutes}分钟）
                  </>
                )}
              </div>
            );
          })}
          {ghost &&
            overlay(
              <div
                className={classNames.timelineGhost ?? styles.timelineGhost}
                data-timeline-ghost
                data-item-id={activeDragRef.current?.itemId}
                aria-hidden="true"
                style={{
                  ...(activeDragRef.current
                    ? presentation?.itemStyle?.(activeDragRef.current.item)
                    : {}),
                  ...(paletteGroup ? { position: 'fixed', zIndex: 2100 } : {}),
                  left: ghost.x + (paletteGroup ? (overlayOrigin?.left ?? 0) : 0),
                  top: ghost.y + (paletteGroup ? (overlayOrigin?.top ?? 0) : 0),
                  width: ghost.width,
                  ...(presentation?.geometry ? { height: blockHeight } : {}),
                }}
              >
                {activeDragRef.current && presentation?.renderItem
                  ? presentation.renderItem(activeDragRef.current.item)
                  : (activeDragRef.current?.item.label ?? '')}
              </div>
            )}
          {ghost &&
            presentation?.showSnapPreview &&
            overlay(
              <div
                aria-hidden="true"
                className={classNames.timelineDragLabel}
                style={{
                  position: paletteGroup ? 'fixed' : 'absolute',
                  zIndex: 2101,
                  pointerEvents: 'none',
                  left: Math.max(
                    0,
                    Math.min(
                      ghost.x + (paletteGroup ? (overlayOrigin?.left ?? 0) : 0),
                      paletteGroup ? window.innerWidth - 250 : bounds.width - 250
                    )
                  ),
                  top: Math.max(0, ghost.y + (paletteGroup ? (overlayOrigin?.top ?? 0) : 0) - 36),
                }}
              >
                {active?.item.label}
              </div>
            )}
        </div>
      </div>
      <div className={classNames.timelineToolbar ?? styles.timelineToolbar}>
        <button type="button" onClick={handleReset} aria-label={`重置方案 ${instanceId}`}>
          重置本方案
        </button>
      </div>
    </section>
  );
}
