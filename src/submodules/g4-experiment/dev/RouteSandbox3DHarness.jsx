import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BASE_LINES, ROUTES, STATIONS } from '../constants/routeData';
import { VIEW_ELEVATION } from './route3dGeometry';
import RouteSandbox3DCanvas from './RouteSandbox3DCanvas';
import styles from './RouteSandbox3D.module.css';

const motionQuery = () =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export default function RouteSandbox3DHarness() {
  const [activeId, setActiveId] = useState(1);
  const [replayKey, setReplayKey] = useState(0);
  const [mileages, setMileages] = useState({});
  const [rotationRequest, setRotationRequest] = useState({ direction: 0, key: 0 });
  const [elevation, setElevation] = useState(VIEW_ELEVATION.default);
  const [playing, setPlaying] = useState(() => !motionQuery()?.matches);
  const activeRoute = ROUTES.find(route => route.id === activeId) ?? ROUTES[0];
  const stations = useMemo(
    () => STATIONS.map(station => ({ ...station, stationId: station.id })),
    []
  );

  useEffect(() => {
    const query = motionQuery();
    const update = () => setPlaying(!query.matches);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);

  const selectRoute = useCallback(id => {
    setActiveId(id);
    setReplayKey(value => value + 1);
  }, []);
  const requestRotation = useCallback(direction => {
    setRotationRequest(current => ({ direction, key: current.key + 1 }));
    if (direction === 0) setElevation(VIEW_ELEVATION.default);
  }, []);

  return (
    <div className={styles.page}>
      <main className={styles.shell}>
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>
              <span>G4 · 3D 概念小样</span>
              <span className={styles.devBadge}>DEV ONLY</span>
            </div>
            <h1>南充路线沙盘</h1>
            <p>将现有路线地图重建为可交互的微缩 3D 场景。</p>
          </div>
          <div className={styles.techNotes} aria-label="小样技术信息">
            <span>Blender 5.2 · glTF 2.0</span>
            <span>固定正交视角 · 实时渲染</span>
          </div>
        </header>

        <section className={styles.workspace} aria-label="三维路线选择小样">
          <aside className={styles.routePanel}>
            <div className={styles.routePanelLabel}>选择路线</div>
            <div className={styles.routeChoices}>
              {ROUTES.map(route => {
                const active = route.id === activeId;
                return (
                  <button
                    key={route.id}
                    type="button"
                    className={`${styles.routeButton} ${active ? styles.routeButtonActive : ''}`}
                    style={{ '--route-color': route.color }}
                    aria-pressed={active}
                    aria-label={`选择路线 ${route.id}`}
                    data-route-button={route.id}
                    onClick={() => selectRoute(route.id)}
                  >
                    <span className={styles.routeDot} aria-hidden="true" />
                    <span className={styles.routeNumber}>{route.id}</span>
                    <span className={styles.routeName}>路线</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className={styles.playButton}
              onClick={() => setPlaying(value => !value)}
              aria-label={playing ? '暂停车辆演示' : '播放车辆演示'}
              aria-pressed={!playing}
            >
              <span className={playing ? styles.pauseIcon : styles.playIcon} aria-hidden="true" />
              {playing ? '暂停演示' : '播放演示'}
            </button>
          </aside>

          <div className={styles.scene}>
            <RouteSandbox3DCanvas
              routes={ROUTES}
              stations={stations}
              baseLines={BASE_LINES}
              activeRoute={activeRoute}
              replayKey={replayKey}
              playing={playing}
              rotationRequest={rotationRequest}
              elevation={elevation}
              onElevationChange={setElevation}
            />
            <div className={styles.sceneBadge}>
              <span aria-hidden="true" /> 3D 实时场景
            </div>
            <div className={styles.routeTableCard} data-route-table>
              <div className={styles.tableTitle}>路线里程</div>
              <table className={styles.routeTable}>
                <thead>
                  <tr><th>路线</th><th>路程（km）</th></tr>
                </thead>
                <tbody>
                  {ROUTES.map(route => (
                    <tr
                      key={route.id}
                      className={route.id === activeId ? styles.routeRowActive : undefined}
                      data-route-row={route.id}
                    >
                      <td>
                        <span className={styles.routeNameCell}>
                          <span className={styles.tableRouteDot} style={{ '--route-color': route.color }} />
                          {route.name}
                        </span>
                      </td>
                      <td>
                        {route.isEditable ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={mileages[route.id] ?? ''}
                            placeholder="请输入"
                            aria-label={`填写路线 ${route.id} 的路程`}
                            data-mileage-input={route.id}
                            onChange={event => setMileages(current => ({
                              ...current,
                              [route.id]: event.target.value,
                            }))}
                          />
                        ) : route.totalDistance}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>路线 1、5 需填写</p>
            </div>
            <div
              className={styles.activeRouteCaption}
              style={{ '--route-color': activeRoute.color }}
              data-active-route-caption
            >
              <span className={styles.captionLine} aria-hidden="true" />
              <div>
                <strong>{activeRoute.name} · {activeRoute.station} → 小明家</strong>
                <span>观察路线与各段里程，计算总路程</span>
              </div>
            </div>
            <div className={styles.tiltControls} role="group" aria-label="沙盘俯仰控制">
              <button
                type="button"
                aria-label="切换平视视角"
                data-tilt-level
                onClick={() => setElevation(VIEW_ELEVATION.min)}
              >
                平视
              </button>
              <div className={styles.tiltSlider}>
                <input
                  type="range"
                  min={VIEW_ELEVATION.min}
                  max={VIEW_ELEVATION.max}
                  step="1"
                  value={elevation}
                  aria-label="调整沙盘俯视角度"
                  data-tilt-slider
                  onChange={event => setElevation(Number(event.target.value))}
                />
                <output aria-live="polite">{elevation}°</output>
              </div>
              <button
                type="button"
                aria-label="切换俯视视角"
                data-tilt-top
                onClick={() => setElevation(VIEW_ELEVATION.max)}
              >
                俯视
              </button>
            </div>
            <div className={styles.viewControls} role="group" aria-label="沙盘视角控制">
              <span className={styles.dragHint}>拖动旋转 / 俯仰</span>
              <button
                type="button"
                aria-label="向左旋转沙盘"
                title="向左旋转 30°"
                data-rotate-left
                onClick={() => requestRotation(-1)}
              >
                <span aria-hidden="true">↶</span>左转
              </button>
              <button
                type="button"
                aria-label="复位沙盘视角"
                data-rotate-reset
                onClick={() => requestRotation(0)}
              >
                复位
              </button>
              <button
                type="button"
                aria-label="向右旋转沙盘"
                title="向右旋转 30°"
                data-rotate-right
                onClick={() => requestRotation(1)}
              >
                <span aria-hidden="true">↷</span>右转
              </button>
            </div>
          </div>
        </section>

        <footer className={styles.footer}>
          <span><strong>独立预览</strong> · 不写入答案、不记录正式轨迹、不发送提交</span>
          <code>/g4-route-3d.html</code>
        </footer>
      </main>
    </div>
  );
}
