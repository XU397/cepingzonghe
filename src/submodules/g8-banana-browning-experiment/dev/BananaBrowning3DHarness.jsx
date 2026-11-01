import React, { useCallback, useEffect, useRef, useState } from 'react';
/**
 * 独立小样 Harness（DEV ONLY）：只保留 dev 专属的页面壳、时钟昼夜
 * 面板与 day/run/reset 演示状态机；3D Canvas、几何/时间轴工具与
 * 舞台样式一律复用提升后的正式实现（components/banana3d/），
 * 生产与 dev 不再各有一份 3D 实现。
 */
import BananaBrowning3DCanvas from '../components/banana3d/BananaBrowning3DCanvas';
import {
  BANANA_VIEW,
  CONDITIONS,
  DAY_MAX,
  DAY_MIN,
  DAY_STEP,
  clampDay,
  createRunSnapshot,
  createTimeLapseFrames,
  durationForDay,
  formatClock,
  formatPercent,
  snapshotAtElapsed,
  timeLapseState,
} from '../components/banana3d/banana3dGeometry';
import styles from './BananaBrowning3DHarness.module.css';

const INITIAL_SNAPSHOT = createRunSnapshot(DAY_MIN);
const INITIAL_ANIMATION = {
  key: 0,
  from: INITIAL_SNAPSHOT,
  to: INITIAL_SNAPSHOT,
  frames: [INITIAL_SNAPSHOT],
  startedAt: 0,
  duration: 0,
};
const motionQuery = () =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

function skyColor(daylight) {
  const night = [22, 34, 60];
  const day = [139, 199, 222];
  const channels = night.map((value, index) => Math.round(value + (day[index] - value) * daylight));
  return `rgb(${channels.join(',')})`;
}

export default function BananaBrowning3DHarness() {
  const [day, setDay] = useState(DAY_MIN);
  const [animation, setAnimation] = useState(INITIAL_ANIMATION);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [locked, setLocked] = useState(false);
  const [runCount, setRunCount] = useState(0);
  const [rotationRequest, setRotationRequest] = useState({ direction: 0, key: 0 });
  const [elevation, setElevation] = useState(BANANA_VIEW.default);
  const [reducedMotion, setReducedMotion] = useState(() => motionQuery()?.matches ?? false);
  const lockRef = useRef(false);
  const timerRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    const query = motionQuery();
    const update = () => setReducedMotion(query?.matches ?? false);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    if (intervalRef.current !== null) clearInterval(intervalRef.current);
  }, []);

  const adjustDay = useCallback(direction => {
    if (lockRef.current) return;
    setDay(current => clampDay(current + direction * DAY_STEP));
  }, []);

  const runExperiment = useCallback(() => {
    if (lockRef.current) return;
    const frames = createTimeLapseFrames(day);
    const duration = durationForDay(day);
    const startedAt = performance.now();
    setAnimation(current => ({
      key: current.key + 1,
      from: frames[0],
      to: frames[frames.length - 1],
      frames,
      startedAt,
      duration,
    }));
    setElapsedMs(0);
    setRunCount(current => current + 1);
    if (duration === 0) return;

    lockRef.current = true;
    setLocked(true);
    intervalRef.current = setInterval(() => {
      setElapsedMs(Math.min(duration, performance.now() - startedAt));
    }, 50);
    timerRef.current = setTimeout(() => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      timerRef.current = null;
      setElapsedMs(duration);
      lockRef.current = false;
      setLocked(false);
    }, duration);
  }, [day]);

  const resetExperiment = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    lockRef.current = false;
    setDay(DAY_MIN);
    setAnimation(current => ({ ...INITIAL_ANIMATION, key: current.key + 1 }));
    setElapsedMs(0);
    setLocked(false);
    setRunCount(0);
  }, []);

  const requestRotation = useCallback(direction => {
    setRotationRequest(current => ({ direction, key: current.key + 1 }));
    if (direction === 0) setElevation(BANANA_VIEW.default);
  }, []);

  const timeState = timeLapseState(animation, elapsedMs);
  const displayedSnapshot = snapshotAtElapsed(animation.frames, elapsedMs);
  const snapshotBadge = locked
    ? `时间流逝 · ${timeState.elapsedDay.toFixed(1)} 天`
    : runCount > 0
      ? `本次结果 · 第 ${displayedSnapshot.day} 天`
      : '初始状态';

  return (
    <div className={styles.page}>
      <main className={styles.shell} data-banana-3d data-run-state={locked ? 'running' : 'idle'}>
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>
              <span>G8 · 3D 概念小样</span>
              <span className={styles.devBadge}>DEV ONLY</span>
            </div>
            <h1>香蕉变黑：恒温观察实验室</h1>
            <p>比较两个产地、三种储存温度下的香蕉黑变过程，让每一次观察都有真实的空间感。</p>
          </div>
          <div className={styles.techNotes} aria-label="小样技术信息">
            <span>Blender 5.2 · glTF 2.0</span>
            <span>1 秒模拟 1 天 · 本地演示</span>
          </div>
        </header>

        <section className={styles.workspace} aria-label="三维香蕉变黑实验小样">
          <aside className={styles.guidePanel}>
            <span className={styles.panelKicker}>实验任务</span>
            <h2>模拟实验步骤如下：</h2>
            <ol className={styles.steps}>
              <li><span>1</span><div>准备产自菲律宾和海南的香蕉各3根，确保<strong>成熟度相近、表皮完好</strong>，分别放入6个恒温箱中。</div></li>
              <li><span>2</span><div>将恒温箱分为三组，温度分别设为2℃、10℃、18℃，每组各放一根菲律宾香蕉和一根海南香蕉。</div></li>
              <li><span>3</span><div><strong>每隔三天</strong>为香蕉拍照，用软件计算并记录<strong>黑变比例</strong>。</div></li>
            </ol>
            <div className={styles.factCard}>
              <span className={styles.factIcon} aria-hidden="true">◎</span>
              <div><strong>六箱同步观察</strong><span>时钟、昼夜和果皮黑变共用一条时间轴；旋转视角不改变实验结果。</span></div>
            </div>
            <p className={styles.guideNote}>单击 +/− 调整储存天数，设好后单击开始实验。1 秒模拟 1 天，精确读数在每三天观察点更新。</p>
          </aside>

          <div className={styles.experimentPanel}>
            <section
              className={styles.timeLapseDeck}
              aria-label="恒温箱外的时间流逝显示"
              data-time-lapse
              data-elapsed-day={timeState.elapsedDay.toFixed(2)}
              data-phase={timeState.isDay ? 'day' : 'night'}
            >
              <div className={styles.clockCluster}>
                <div className={styles.clockFace} aria-hidden="true">
                  <span className={styles.clockMarker}>24</span>
                  <span
                    className={styles.clockHand}
                    style={{ transform: `translateX(-50%) rotate(${timeState.hour * 15}deg)` }}
                  />
                  <span className={styles.clockPin} />
                </div>
                <div className={styles.clockReadout}>
                  <span className={styles.timeKicker}>储存时间</span>
                  <output data-testid="elapsed-day-value" aria-live="off">第 {timeState.elapsedDay.toFixed(1)} 天</output>
                  <span>目标第 {animation.to.day} 天</span>
                </div>
              </div>
              <div className={styles.dayNightWindow} style={{ backgroundColor: skyColor(timeState.daylight) }}>
                <span className={styles.celestialIcon} aria-hidden="true">{timeState.isDay ? '☀' : '☾'}</span>
                <div className={styles.dayNightReadout}>
                  <strong>{timeState.isDay ? '白昼' : '夜晚'} · <span data-clock-time>{formatClock(timeState.hour)}</span></strong>
                  <span>实验室昼夜同步</span>
                </div>
                <span className={styles.timeRate}>1 秒 = 1 天</span>
                <div className={styles.timeTrack} aria-hidden="true">
                  <span style={{ width: `${timeState.progress * 100}%` }} />
                </div>
              </div>
            </section>

            <div className={styles.scene}>
              <BananaBrowning3DCanvas
                animation={animation}
                displayedSnapshot={displayedSnapshot}
                running={locked}
                reducedMotion={reducedMotion}
                rotationRequest={rotationRequest}
                elevation={elevation}
                onElevationChange={setElevation}
              />
              <div className={styles.sceneBadge}><span aria-hidden="true" />3D 实时场景</div>
              <div className={styles.snapshotBadge}>{snapshotBadge}</div>
            </div>

            <div className={styles.controlDeck}>
              <div className={styles.experimentControls} aria-label="香蕉变黑实验控制">
                <button
                  type="button"
                  className={styles.resetButton}
                  onClick={resetExperiment}
                  data-banana-reset
                >重置</button>
                <div className={styles.dayControl}>
                  <span className={styles.controlLabel}>储存天数</span>
                  <div className={styles.stepper} role="group" aria-label="储存天数">
                    <button
                      type="button"
                      aria-label="减少储存天数"
                      onClick={() => adjustDay(-1)}
                      disabled={locked || day <= DAY_MIN}
                      data-day-minus
                    >−</button>
                    <output aria-live="polite" data-testid="day-value" data-day-value>
                      {day}<span>天</span>
                    </output>
                    <button
                      type="button"
                      aria-label="增加储存天数"
                      onClick={() => adjustDay(1)}
                      disabled={locked || day >= DAY_MAX}
                      data-day-plus
                    >+</button>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.runButton}
                  onClick={runExperiment}
                  disabled={locked}
                  data-banana-run
                >{locked ? '时间流逝中' : '开始实验'}</button>
              </div>
              <p className={styles.status} role="status" aria-live="polite">
                {locked
                  ? `正在以 1 秒/天模拟第 ${animation.to.day} 天储存过程；可单击重置中断。`
                  : runCount > 0
                    ? `已显示第 ${displayedSnapshot.day} 天的本次结果。调整天数后需再次开始实验。`
                    : '设置储存天数，然后单击“开始实验”同步观察六个恒温箱。'}
              </p>
              <div className={styles.viewControls} role="group" aria-label="实验装置视角控制">
                <span className={styles.dragHint}>拖动旋转 / 俯仰</span>
                <button type="button" onClick={() => requestRotation(-1)} data-view-left>↶ 左转</button>
                <button type="button" onClick={() => requestRotation(0)} data-view-reset>复位</button>
                <button type="button" onClick={() => requestRotation(1)} data-view-right>右转 ↷</button>
                <label className={styles.elevationControl}>
                  <span>俯仰</span>
                  <input
                    type="range"
                    min={BANANA_VIEW.min}
                    max={BANANA_VIEW.max}
                    value={elevation}
                    aria-label="调整实验装置俯视角度"
                    onChange={event => setElevation(Number(event.target.value))}
                    data-view-elevation
                  />
                  <output>{elevation}°</output>
                </label>
              </div>
            </div>
          </div>
        </section>

        <div className={styles.accessibleData} data-testid="banana-3d-accessible-results">
          <h2>当前香蕉黑变比例读数</h2>
          <dl>
            {CONDITIONS.map((condition, index) => (
              <div key={condition.id}>
                <dt>{condition.origin}香蕉，恒温箱温度 {condition.temperature}</dt>
                <dd data-accessible-browning={condition.id}>
                  {formatPercent(displayedSnapshot.results[index]?.browning)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <footer className={styles.footer}>
          <span><strong>独立预览</strong> · 不写入答案、不记录正式轨迹、不发送提交</span>
          <code>/g8-banana-browning-3d.html</code>
        </footer>
      </main>
    </div>
  );
}
