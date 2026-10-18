import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createTextEventCollector } from '@shared/services/submission/trace/collectors/text';
import {
  TEXT_DEBOUNCE_MS,
  TEXT_THROTTLE_CHAR_DELTA,
} from '@shared/services/submission/trace/contracts';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import {
  routeMileageFieldId,
  type InstanceDeclaration,
  type RouteMapRouteDeclaration,
  type RouteMapStationDeclaration,
} from '@shared/assembly/types';
import styles from './declarative.module.css';
import type { MechanismClassNames } from './presentation';

/**
 * 声明式地图路线选择（hci.map.route，HCI-CP-04）。
 *
 * 机制语义沿用 g4 火车购票 Page05/TrainRouteMap：
 * - 站点位置、路线途经、分段里程与全程里程均为任务配置材料；
 * - 路线按钮切换当前查看的路线（地图高亮并展示该路线分段里程标签，
 *   未选中路线不展示分段标签）；初始选中第一条路线（g4 ROUTES[0] 语义）；
 * - mileageEditable 的路线在表格内以输入框填写里程，其余展示 totalDistance。
 *   里程输入复用既有 createTextEventCollector（composition 跳过、合并粒度、
 *   blur/submit/dispose 收尾），field_id 使用派生里程字段。
 *
 * 采集（hci-common-l2-contract v1.1.0，零新事件族）：
 * - 路线选择 SELECT_ANSWER（question_id=fieldId，option_id=routeId，
 *   value_before/value_after 保留改选链）；重复点击同一路线也如实记录
 *   （value_before=value_after），不吞并学生重复查看的事实；
 * - 里程输入 TEXT_FOCUS/TEXT_CHANGE/TEXT_BLUR（合并粒度，不逐字上报）。
 *
 * 单一状态源（AC03）：选中路线与里程以 ref 为源（批处理安全），state 仅
 * 渲染镜像；每次变更把结构化快照 { selectedRouteId, mileages } 发布到
 * AssemblyPageProvider——最终结构化答案与画面来自同一快照。
 *
 * disabled（提交锁定，CP-03 F3 模式）：禁用期间路线选择与里程输入只读、
 * 零学生事件。
 *
 * 呈现说明：火车图标按选中路线起点静态展示（原 g4 的行进动画是纯视觉
 * 效果，不属于选择关系/里程展示/采集语义，共享组件不携带定时器动画）。
 */

export interface RouteMapPresentation {
  classNames?: MechanismClassNames;
  stationPositions?: Record<string, { x: number; y: number }>;
  /** Visual canvas only. Selection, inputs, snapshots and trace remain owned here. */
  renderCanvas?: (_props: RouteMapCanvasProps) => React.ReactNode;
  renderVehicle?: (_props: {
    route: RouteMapRouteDeclaration;
    stations: RouteMapStationDeclaration[];
    replayKey: number;
  }) => React.ReactNode;
}
export interface RouteMapCanvasProps {
  routes: RouteMapRouteDeclaration[];
  stations: RouteMapStationDeclaration[];
  baseLines: Array<{ from: string; to: string }>;
  activeRoute: RouteMapRouteDeclaration | undefined;
  replayKey: number;
  disabled: boolean;
}
export interface RouteMapSnapshot {
  selectedRouteId: string | null;
  mileages: Record<string, string>;
}

/** 底图连接线：全部路线相邻站段的并集（去重，无序对） */
export function deriveRouteMapBaseLines(
  routes: RouteMapRouteDeclaration[]
): Array<{ from: string; to: string }> {
  const seen = new Set<string>();
  const lines: Array<{ from: string; to: string }> = [];
  routes.forEach(route => {
    for (let i = 0; i < route.path.length - 1; i += 1) {
      const [a, b] = [route.path[i], route.path[i + 1]];
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (!seen.has(key)) {
        seen.add(key);
        lines.push({ from: a, to: b });
      }
    }
  });
  return lines;
}

export default function DeclarativeRouteMap({
  instance,
  disabled = false,
  initialMileages,
  presentation,
}: {
  instance: InstanceDeclaration;
  disabled?: boolean;
  presentation?: RouteMapPresentation;
  /**
   * 呈现层恢复 props（HCI-CP-08）：里程输入的首渲染初始值（恢复场景）。
   * 与 multiline/maxLength/runLabel 同款边界：只影响首渲染形态，不改变
   * 采集语义、值结构或组件声明（configKeys/版本不变，任务包身份不受
   * 影响）；调用方按任务原有恢复规则提供（g4 离页回页恢复已填里程）。
   * 默认 undefined = 现行行为字节不变（空初始里程）。
   */
  initialMileages?: Record<string, string>;
}) {
  const { pageDeclaration } = useAssemblyPage();
  const scopeKey = `${pageDeclaration.pageId}::${instance.instanceId}::hci.map.route@1.0.0`;
  return (
    <RouteMapScope
      key={scopeKey}
      instance={instance}
      disabled={disabled}
      initialMileages={initialMileages}
      presentation={presentation}
    />
  );
}

function RouteMapScope({
  instance,
  disabled,
  initialMileages,
  presentation,
}: {
  instance: InstanceDeclaration;
  disabled: boolean;
  presentation?: RouteMapPresentation;
  initialMileages?: Record<string, string>;
}) {
  const { traceLogger, updateInstanceValue, registerFlush } = useAssemblyPage();
  const classNames = presentation?.classNames ?? {};
  const [vehicleReplay, setVehicleReplay] = useState(0);
  const instanceId = instance.instanceId;
  const routeMap = instance.routeMap!;
  const { stations: originalStations, routes } = routeMap;
  const positions = presentation?.stationPositions;
  const stations = useMemo(
    () =>
      positions
        ? originalStations.map(station => ({ ...station, ...positions[station.stationId] }))
        : originalStations,
    [originalStations, positions]
  );

  const stationById = useMemo(() => {
    const map = new Map<string, (typeof stations)[number]>();
    stations.forEach(station => map.set(station.stationId, station));
    return map;
  }, [stations]);
  const baseLines = useMemo(() => deriveRouteMapBaseLines(routes), [routes]);

  const initialRouteId = routes[0]?.routeId ?? null;
  const initialMileageSnapshot = useMemo(
    () => ({ ...(initialMileages || {}) }),
    // 仅首渲染消费（keyed 重挂即新作用域）
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const selectedRouteIdRef = useRef<string | null>(initialRouteId);
  const mileagesRef = useRef<Record<string, string>>(initialMileageSnapshot);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(initialRouteId);
  const [mileages, setMileages] = useState<Record<string, string>>(initialMileageSnapshot);

  const editableRoutes = useMemo(() => routes.filter(route => route.mileageEditable), [routes]);

  const collectorsRef = useRef(new Map<string, ReturnType<typeof createTextEventCollector>>());

  const getMileageCollector = useCallback(
    (routeId: string) => {
      if (!traceLogger) {
        return null;
      }
      let collector = collectorsRef.current.get(routeId);
      if (!collector) {
        collector = createTextEventCollector({
          fieldId: routeMileageFieldId(instance.fieldId, routeId),
          logger: {
            textFocus: (fieldId, valueBefore) =>
              traceLogger.textFocus(fieldId, valueBefore, { actor: 'student' }),
            textChange: (fieldId, valueBefore, valueAfter, metadata) =>
              traceLogger.textChange(fieldId, valueBefore, valueAfter, {
                actor: 'student',
                ...(metadata || {}),
              }),
            textBlur: (fieldId, valueBefore, valueAfter, metadata) =>
              traceLogger.textBlur(fieldId, valueBefore, valueAfter, {
                actor: 'student',
                ...(metadata || {}),
              }),
          },
          debounceMs: TEXT_DEBOUNCE_MS,
          throttleCharDelta: TEXT_THROTTLE_CHAR_DELTA,
        });
        collectorsRef.current.set(routeId, collector);
      }
      return collector;
    },
    [instance.fieldId, traceLogger]
  );

  const publishSnapshot = useCallback(
    (nextSelected: string | null, nextMileages: Record<string, string>) => {
      const snapshot: RouteMapSnapshot = {
        selectedRouteId: nextSelected,
        mileages: { ...nextMileages },
      };
      updateInstanceValue(instanceId, snapshot);
    },
    [instanceId, updateInstanceValue]
  );

  /** 挂载即种子化初始快照（系统呈现不产生学生事件；keyed 重挂后自动重置） */
  useEffect(() => {
    publishSnapshot(selectedRouteIdRef.current, mileagesRef.current);
    // 仅挂载一次（keyed 重挂即新作用域）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 提交收尾/卸载：未闭合的里程输入补齐 TEXT_CHANGE/TEXT_BLUR */
  useEffect(() => {
    const flushMileages = () => {
      collectorsRef.current.forEach(collector => collector.flush('submit'));
    };
    const unregister = registerFlush(flushMileages);
    return () => {
      unregister();
      collectorsRef.current.forEach(collector => collector.dispose());
      collectorsRef.current.clear();
    };
  }, [registerFlush]);

  const activeRoute = useMemo(
    () => routes.find(route => route.routeId === selectedRouteId) ?? routes[0],
    [routes, selectedRouteId]
  );

  const handleRouteSelect = useCallback(
    (route: RouteMapRouteDeclaration) => {
      if (disabled) {
        return;
      }
      if (presentation?.renderVehicle || presentation?.renderCanvas) {
        setVehicleReplay(value => value + 1);
      }
      const valueBefore = selectedRouteIdRef.current;
      traceLogger?.selectAnswer({
        questionId: instance.fieldId,
        optionId: route.routeId,
        optionText: route.name,
        valueBefore: valueBefore ?? null,
        targetId: `${instanceId}_route_${route.routeId}`,
        metadata: { actor: 'student', source_instance_id: instanceId },
      });
      selectedRouteIdRef.current = route.routeId;
      setSelectedRouteId(route.routeId);
      publishSnapshot(route.routeId, mileagesRef.current);
    },
    [
      disabled,
      instance.fieldId,
      instanceId,
      publishSnapshot,
      traceLogger,
      presentation?.renderVehicle,
      presentation?.renderCanvas,
    ]
  );

  const handleMileageFocus = useCallback(
    (routeId: string) => {
      if (disabled) {
        return;
      }
      getMileageCollector(routeId)?.onFocus(mileagesRef.current[routeId] ?? '');
    },
    [disabled, getMileageCollector]
  );

  const handleMileageChange = useCallback(
    (routeId: string, event: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) {
        return;
      }
      const nextValue = event.target.value;
      getMileageCollector(routeId)?.onChange(nextValue, {
        isComposing: Boolean((event.nativeEvent as InputEvent).isComposing),
        metadata: { source_instance_id: instanceId },
      });
      mileagesRef.current = { ...mileagesRef.current, [routeId]: nextValue };
      setMileages(mileagesRef.current);
      publishSnapshot(selectedRouteIdRef.current, mileagesRef.current);
    },
    [disabled, getMileageCollector, instanceId, publishSnapshot]
  );

  const handleMileageBlur = useCallback(
    (routeId: string) => {
      if (disabled) {
        return;
      }
      getMileageCollector(routeId)?.onBlur(mileagesRef.current[routeId] ?? '', {
        source_instance_id: instanceId,
      });
    },
    [disabled, getMileageCollector, instanceId]
  );

  /** 选中路线的分段里程标签（相邻站段中点） */
  const activeDistanceLabels = useMemo(() => {
    if (!activeRoute) {
      return [];
    }
    return activeRoute.path.slice(0, -1).map((stationId, index) => {
      const start = stationById.get(stationId);
      const end = stationById.get(activeRoute.path[index + 1]);
      return {
        id: `dist-${activeRoute.routeId}-${index}`,
        x: ((start?.x ?? 0) + (end?.x ?? 0)) / 2,
        y: ((start?.y ?? 0) + (end?.y ?? 0)) / 2,
        distance: activeRoute.segments[index],
      };
    });
  }, [activeRoute, stationById]);

  const activeColor = activeRoute?.color || '#3B82F6';
  const isActiveSegment = useCallback(
    (from: string, to: string) => {
      if (!activeRoute?.path) {
        return false;
      }
      const path = activeRoute.path;
      for (let i = 0; i < path.length - 1; i += 1) {
        if ((path[i] === from && path[i + 1] === to) || (path[i] === to && path[i + 1] === from)) {
          return true;
        }
      }
      return false;
    },
    [activeRoute]
  );

  const trainStartStation = activeRoute ? stationById.get(activeRoute.path[0]) : undefined;

  return (
    <section
      className={classNames.declarativeBlock ?? styles.declarativeBlock}
      data-declarative-instance={instanceId}
      aria-label={instance.questionText || '地图路线'}
    >
      <legend className={classNames.fieldLabel ?? styles.fieldLabel}>
        {instance.questionText || '地图路线'}
        {instance.required && (
          <span className={classNames.requiredMark ?? styles.requiredMark}>*</span>
        )}
      </legend>

      <div className={classNames.routeMapLayout ?? styles.routeMapLayout}>
        <div className={classNames.routeMapArea ?? styles.routeMapArea} data-route-map={instanceId}>
          <div
            className={classNames.routeButtons ?? styles.routeButtons}
            data-route-locked={disabled ? 'true' : undefined}
          >
            {routes.map(route => {
              const isActive = activeRoute?.routeId === route.routeId;
              return (
                <button
                  key={route.routeId}
                  type="button"
                  className={`${classNames.routeButton ?? styles.routeButton}${isActive ? ` ${classNames.routeButtonActive ?? styles.routeButtonActive}` : ''}`}
                  style={
                    presentation?.classNames?.routeButtonActive
                      ? ({ '--route-color': route.color || '#3B82F6' } as React.CSSProperties)
                      : isActive
                        ? { backgroundColor: route.color || '#3B82F6' }
                        : undefined
                  }
                  onClick={() => handleRouteSelect(route)}
                  aria-pressed={isActive}
                  aria-label={`选择路线 ${route.routeId}`}
                  data-route-button={route.routeId}
                  disabled={disabled}
                >
                  <span className={classNames.routeNumber ?? styles.routeNumber}>
                    {route.routeId.replace(/^route_/, '')}
                  </span>
                  <span className={classNames.routeName ?? styles.routeName}>路线</span>
                </button>
              );
            })}
          </div>

          <div className={classNames.routeMapCanvas ?? styles.routeMapCanvas}>
            {presentation?.renderCanvas ? (
              presentation.renderCanvas({
                routes,
                stations,
                baseLines,
                activeRoute,
                replayKey: vehicleReplay,
                disabled,
              })
            ) : (
              <>
                <svg
                  className={classNames.routeMapSvg ?? styles.routeMapSvg}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-label="路线地图"
                >
                  <title>路线地图</title>
                  {baseLines.map((line, index) => {
                    const s = stationById.get(line.from);
                    const e = stationById.get(line.to);
                    const active = isActiveSegment(line.from, line.to);
                    return (
                      <line
                        key={`${line.from}-${line.to}-${index}`}
                        x1={`${s?.x ?? 0}%`}
                        y1={`${s?.y ?? 0}%`}
                        x2={`${e?.x ?? 0}%`}
                        y2={`${e?.y ?? 0}%`}
                        stroke={active ? activeColor : '#E2E8F0'}
                        strokeWidth={active ? 1.2 : 1}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>

                {activeDistanceLabels.map(label => (
                  <span
                    key={label.id}
                    className={classNames.distanceLabel ?? styles.distanceLabel}
                    style={{
                      left: `${label.x}%`,
                      top: `${label.y}%`,
                      color: activeColor,
                      borderColor: activeColor,
                    }}
                    data-segment-distance={label.id}
                  >
                    {label.distance}km
                  </span>
                ))}

                {stations.map(station => {
                  const inActiveRoute = activeRoute?.path?.includes(station.stationId);
                  return (
                    <div
                      key={station.stationId}
                      className={`${classNames.stationDot ?? styles.stationDot}${inActiveRoute ? ` ${classNames.stationDotActive ?? styles.stationDotActive}` : ''}`}
                      style={{
                        left: `${station.x}%`,
                        top: `${station.y}%`,
                        borderColor: inActiveRoute ? activeColor : '#CBD5E1',
                      }}
                      data-station={station.stationId}
                    />
                  );
                })}
                {stations
                  .filter(station => station.isCore)
                  .map(station => (
                    <span
                      key={`label-${station.stationId}`}
                      className={classNames.stationLabel ?? styles.stationLabel}
                      style={{ left: `${station.x}%`, top: `${station.y}%` }}
                      data-station-label={station.stationId}
                    >
                      {station.name}
                    </span>
                  ))}

                {activeRoute && presentation?.renderVehicle
                  ? presentation.renderVehicle({
                      route: activeRoute,
                      stations,
                      replayKey: vehicleReplay,
                    })
                  : trainStartStation && (
                      <span
                        className={classNames.trainMarker ?? styles.trainMarker}
                        style={{ left: `${trainStartStation.x}%`, top: `${trainStartStation.y}%` }}
                        aria-hidden="true"
                        data-testid="route-map-train"
                      >
                        车
                      </span>
                    )}
              </>
            )}
          </div>
        </div>

        <div
          className={classNames.routeTableWrap ?? styles.routeTableWrap}
          data-route-table={instanceId}
        >
          <table className={classNames.routeTable ?? styles.routeTable}>
            <thead>
              <tr>
                <th>路线</th>
                <th>路程(km)</th>
              </tr>
            </thead>
            <tbody>
              {routes.map(route => {
                const isActive = activeRoute?.routeId === route.routeId;
                const mileageValue = mileages[route.routeId] ?? '';
                return (
                  <tr
                    key={route.routeId}
                    className={
                      isActive
                        ? (classNames.routeTableRowActive ?? styles.routeTableRowActive)
                        : undefined
                    }
                    data-route-row={route.routeId}
                  >
                    <td>{route.name}</td>
                    <td>
                      {route.mileageEditable ? (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className={classNames.mileageInput ?? styles.mileageInput}
                          value={mileageValue}
                          placeholder="请输入"
                          aria-label={`填写路线 ${route.routeId} 的路程`}
                          data-mileage-input={route.routeId}
                          onFocus={() => handleMileageFocus(route.routeId)}
                          onChange={event => handleMileageChange(route.routeId, event)}
                          onBlur={() => handleMileageBlur(route.routeId)}
                          disabled={disabled}
                        />
                      ) : (
                        <span className={classNames.routeDistance ?? styles.routeDistance}>
                          {route.totalDistance}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {editableRoutes.length > 0 && (
            <div className={classNames.routeTableTip ?? styles.routeTableTip}>
              {editableRoutes.map(route => route.name).join('、')}需填写
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
