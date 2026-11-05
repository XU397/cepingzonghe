import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CampusMap3DCanvas from './CampusMap3DCanvas';
import { CAMPUS_VIEW } from './campusData';
import {
  NODE_BY_ID,
  availableNodeIds,
  campusEdge,
  createTraversal,
  lastTravelledEdge,
  revealEdge,
  visitNode,
} from './campus3dGeometry';
import styles from './CampusMap3D.module.css';

const motionQuery = () =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export default function CampusMap3DHarness() {
  const [traversal, setTraversal] = useState(createTraversal);
  const [movement, setMovement] = useState(null);
  const [rotationRequest, setRotationRequest] = useState({ direction: 0, key: 0 });
  const [elevation, setElevation] = useState(CAMPUS_VIEW.default);
  const [reducedMotion, setReducedMotion] = useState(() => motionQuery()?.matches ?? false);
  const lockRef = useRef(false);
  const timerRef = useRef(null);
  const moving = movement?.active === true;
  const currentNode = NODE_BY_ID[traversal.currentId];
  const available = useMemo(() => availableNodeIds(traversal.currentId), [traversal.currentId]);
  const lastEdge = lastTravelledEdge(traversal);

  useEffect(() => {
    const query = motionQuery();
    const update = () => setReducedMotion(query?.matches ?? false);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
  }, []);

  const requestRotation = useCallback(direction => {
    setRotationRequest(current => ({ direction, key: current.key + 1 }));
    if (direction === 0) setElevation(CAMPUS_VIEW.default);
  }, []);

  const visit = useCallback(targetId => {
    if (lockRef.current) return;
    const fromId = traversal.currentId;
    const edge = campusEdge(fromId, targetId);
    if (!edge) return;
    if (reducedMotion) {
      setTraversal(current => visitNode(current, targetId));
      return;
    }

    lockRef.current = true;
    const durationMs = 500 + edge.distance * 6;
    setMovement(current => ({
      key: (current?.key ?? 0) + 1,
      active: true,
      from: fromId,
      to: targetId,
      distance: edge.distance,
      durationMs,
    }));
    setTraversal(current => revealEdge(current, fromId, targetId));
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      lockRef.current = false;
      setTraversal(current => visitNode(current, targetId));
      setMovement(current => current ? { ...current, active: false } : current);
    }, durationMs);
  }, [reducedMotion, traversal.currentId]);

  const reset = useCallback(() => {
    if (lockRef.current) return;
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
    setTraversal(createTraversal());
    setMovement(null);
  }, []);

  return (
    <div className={styles.page}>
      <main
        className={styles.shell}
        data-campus-3d
        data-current-node={traversal.currentId}
        data-highlight-count={traversal.edgeKeys.length}
        data-campus-journey={moving ? 'running' : 'idle'}
      >
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>
              <span>G4 · 3D 校园小样</span>
              <span className={styles.devBadge}>DEV ONLY</span>
            </div>
            <h1>校园寻踪：快乐探索地图</h1>
            <p>从校门口出发，选择相邻地点，让三人小队沿亮起的道路跑过去！</p>
          </div>
          <div className={styles.techNotes} aria-label="小样技术信息">
            <span>Blender 5.2 · glTF 2.0</span>
            <span>精细卡通校园 · 比例道路</span>
          </div>
        </header>

        <section className={styles.workspace} aria-label="卡通三维校园地图小样">
          <aside className={styles.guidePanel}>
            <span className={styles.panelKicker}>探索任务</span>
            <h2>跟着小队认识校园</h2>
            <ol className={styles.steps}>
              <li><span>1</span>从校门口出发，先选择教学楼或体育馆。</li>
              <li><span>2</span>点击发亮的相邻地点，三人小队会沿道路跑过去。</li>
              <li><span>3</span>道路长度按米数比例绘制，到达后再选择下一站。</li>
            </ol>
            <div className={styles.legend} aria-label="地图标记说明">
              <div><span className={styles.flagIcon} aria-hidden="true">🚩</span><span><strong>红旗</strong>教学楼的位置</span></div>
              <div><span className={styles.starIcon} aria-hidden="true">★</span><span><strong>星号</strong>校园打卡点</span></div>
              <div><span className={styles.roadIcon} aria-hidden="true" /><span><strong>亮路</strong>走过才显示米数</span></div>
            </div>
            <p className={styles.guideNote}>灰色地点暂时不能直接前往，需要先走到与它相邻的位置。</p>
          </aside>

          <div className={styles.mapPanel}>
            <div className={styles.scene}>
              <CampusMap3DCanvas
                traversal={traversal}
                movement={movement}
                rotationRequest={rotationRequest}
                elevation={elevation}
                onElevationChange={setElevation}
                onVisit={visit}
              />
              <div className={styles.sceneBadge}><span aria-hidden="true" />精细卡通校园</div>
              <div className={styles.exploreBadge} data-explored-segments={traversal.edgeKeys.length}>
                已点亮 {traversal.edgeKeys.length} 段道路
              </div>
            </div>

            <div className={styles.controlDeck}>
              <div className={styles.locationCard}>
                <span className={styles.locationPin} aria-hidden="true">📍</span>
                <div>
                  <span className={styles.locationLabel}>当前位置</span>
                  <strong data-current-location>{currentNode.name}</strong>
                </div>
                <p data-next-options>
                  {moving
                    ? `小队正在前往：${NODE_BY_ID[movement.to].name}`
                    : `下一步可前往：${available.map(id => NODE_BY_ID[id].name).join('、')}`}
                </p>
                <button type="button" className={styles.resetButton} onClick={reset} disabled={moving} data-campus-reset>
                  重新出发
                </button>
              </div>
              <p className={styles.status} role="status" aria-live="polite">
                {moving
                  ? `三人小队正在从${NODE_BY_ID[movement.from].name}跑向${NODE_BY_ID[movement.to].name}，这段道路是 ${movement.distance} 米。`
                  : lastEdge
                    ? `小队已到达${currentNode.name}，这段道路是 ${lastEdge.distance} 米。继续选择下一个相邻地点吧！`
                    : '你在校门口。现在可以点击教学楼或体育馆。'}
              </p>
              <div className={styles.viewControls} role="group" aria-label="校园沙盘视角控制">
                <span className={styles.dragHint}>鼠标拖动旋转 / 俯仰</span>
                <button type="button" onClick={() => requestRotation(-1)} data-view-left>↶ 左转</button>
                <button type="button" onClick={() => requestRotation(0)} data-view-reset>复位</button>
                <button type="button" onClick={() => requestRotation(1)} data-view-right>右转 ↷</button>
                <label className={styles.elevationControl}>
                  <span>俯仰</span>
                  <input
                    type="range"
                    min={CAMPUS_VIEW.min}
                    max={CAMPUS_VIEW.max}
                    value={elevation}
                    aria-label="调整校园沙盘俯视角度"
                    onChange={event => setElevation(Number(event.target.value))}
                    data-view-elevation
                  />
                  <output>{elevation}°</output>
                </label>
              </div>
            </div>
          </div>
        </section>

        <div className={styles.accessibleData} data-testid="campus-path-accessible">
          <h2>当前探索路径</h2>
          <ol>
            {traversal.path.map((id, index) => <li key={`${index}-${id}`}>{NODE_BY_ID[id].name}</li>)}
          </ol>
        </div>

        <footer className={styles.footer}>
          <span><strong>独立预览</strong> · 不写入答案、不记录正式轨迹、不发送提交</span>
          <code>/g4-campus-3d.html</code>
        </footer>
      </main>
    </div>
  );
}
