import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RUN_ANIMATION_MS,
  TEMPERATURES,
  TIME_MAX_HOURS,
  TIME_MIN_HOURS,
} from '../models/bunFermentationModel';
import BunFermentation3DCanvas from '../components/bun3d/BunFermentation3DCanvas';
import { BUN_VIEW, createRunSnapshot } from '../components/bun3d/bun3dGeometry';
import styles from './BunFermentation3D.module.css';

const INITIAL_SNAPSHOT = createRunSnapshot(TIME_MIN_HOURS);
const motionQuery = () =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export default function BunFermentation3DHarness() {
  const [hours, setHours] = useState(TIME_MIN_HOURS);
  const [readout, setReadout] = useState(INITIAL_SNAPSHOT);
  const [completed, setCompleted] = useState(INITIAL_SNAPSHOT);
  const [animation, setAnimation] = useState({
    key: 0,
    from: INITIAL_SNAPSHOT.volumes,
    to: INITIAL_SNAPSHOT.volumes,
    active: false,
  });
  const [locked, setLocked] = useState(false);
  const [runCount, setRunCount] = useState(0);
  const [rotationRequest, setRotationRequest] = useState({ direction: 0, key: 0 });
  const [elevation, setElevation] = useState(BUN_VIEW.default);
  const [reducedMotion, setReducedMotion] = useState(() => motionQuery()?.matches ?? false);
  const lockRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    const query = motionQuery();
    const update = () => setReducedMotion(query?.matches ?? false);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
  }, []);

  const adjustHours = useCallback(delta => {
    if (lockRef.current) return;
    setHours(current => Math.min(TIME_MAX_HOURS, Math.max(TIME_MIN_HOURS, current + delta)));
  }, []);

  const runExperiment = useCallback(() => {
    if (lockRef.current) return;
    lockRef.current = true;
    const target = createRunSnapshot(hours);
    setAnimation(current => ({
      key: current.key + 1,
      from: completed.volumes,
      to: target.volumes,
      active: true,
    }));
    setReadout(target);
    setLocked(true);
    setRunCount(current => current + 1);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      lockRef.current = false;
      setCompleted(target);
      setAnimation(current => ({ ...current, active: false }));
      setLocked(false);
    }, RUN_ANIMATION_MS);
  }, [completed, hours]);

  const resetExperiment = useCallback(() => {
    if (lockRef.current) return;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const initial = createRunSnapshot(TIME_MIN_HOURS);
    setHours(TIME_MIN_HOURS);
    setReadout(initial);
    setCompleted(initial);
    setAnimation(current => ({
      key: current.key + 1,
      from: initial.volumes,
      to: initial.volumes,
      active: false,
    }));
    setRunCount(0);
  }, []);

  const requestRotation = useCallback(direction => {
    setRotationRequest(current => ({ direction, key: current.key + 1 }));
    if (direction === 0) setElevation(BUN_VIEW.default);
  }, []);

  return (
    <div className={styles.page}>
      <main className={styles.shell} data-bun-3d data-run-state={locked ? 'running' : 'idle'}>
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>
              <span>G7 · 3D 概念小样</span>
              <span className={styles.devBadge}>DEV ONLY</span>
            </div>
            <h1>蒸馒头：恒温发酵实验室</h1>
            <p>观察同一批等质量面团，在五种温度与不同发酵时长下的体积变化。</p>
          </div>
          <div className={styles.techNotes} aria-label="小样技术信息">
            <span>Blender 5.2 · glTF 2.0</span>
            <span>真实实验数据 · 本地演示</span>
          </div>
        </header>

        <section className={styles.workspace} aria-label="三维蒸馒头发酵实验小样">
          <aside className={styles.guidePanel}>
            <span className={styles.panelKicker}>实验任务</span>
            <h2>温度会怎样影响发酵？</h2>
            <ol className={styles.steps}>
              <li><span>1</span>将等质量面团放入五个 150 ml 量筒，初始体积均为 70 ml。</li>
              <li><span>2</span>设置 1–8 小时发酵时长，再单击“计时开始”。</li>
              <li><span>3</span>比较 20–40°C 下，五个量筒中的面团体积。</li>
            </ol>
            <div className={styles.factCard}>
              <span className={styles.factIcon} aria-hidden="true">◎</span>
              <div><strong>只改变发酵时长</strong><span>温度工位保持不变，便于对照观察。</span></div>
            </div>
            <p className={styles.guideNote}>旋转实验台可从不同角度观察；精确数值以体积读数为准。</p>
          </aside>

          <div className={styles.experimentPanel}>
            <div className={styles.scene}>
              <BunFermentation3DCanvas
                animation={animation}
                readout={readout}
                running={locked}
                reducedMotion={reducedMotion}
                rotationRequest={rotationRequest}
                elevation={elevation}
                onElevationChange={setElevation}
              />
              <div className={styles.sceneBadge}><span aria-hidden="true" />3D 实时场景</div>
              <div className={styles.snapshotBadge} data-snapshot-hours={readout.hours}>
                {runCount === 0 ? '初始状态' : `本次结果 · ${readout.hours} 小时`}
              </div>
            </div>

            <div className={styles.controlDeck}>
              <div className={styles.experimentControls} aria-label="发酵实验控制">
                <button
                  type="button"
                  className={styles.resetButton}
                  onClick={resetExperiment}
                  disabled={locked}
                  data-bun-reset
                >重置</button>
                <div className={styles.timeControl}>
                  <span className={styles.controlLabel}>发酵时长</span>
                  <div className={styles.stepper}>
                    <button
                      type="button"
                      aria-label="减少发酵时长"
                      onClick={() => adjustHours(-1)}
                      disabled={locked || hours <= TIME_MIN_HOURS}
                      data-hours-minus
                    >−</button>
                    <output aria-live="polite" data-testid="hours-value" data-hours-value>{hours}<span>小时</span></output>
                    <button
                      type="button"
                      aria-label="增加发酵时长"
                      onClick={() => adjustHours(1)}
                      disabled={locked || hours >= TIME_MAX_HOURS}
                      data-hours-plus
                    >+</button>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.runButton}
                  onClick={runExperiment}
                  disabled={locked}
                  data-bun-run
                >{locked ? '发酵演示中' : '计时开始'}</button>
              </div>
              <p className={styles.status} role="status" aria-live="polite">
                {locked
                  ? `正在演示 ${readout.hours} 小时发酵结果，请观察五个量筒。`
                  : runCount > 0
                    ? '演示完成。可调整时长继续实验，或重置回到初始状态。'
                    : '设置发酵时长，然后单击“计时开始”。'}
              </p>
              <div className={styles.viewControls} role="group" aria-label="实验台视角控制">
                <span className={styles.dragHint}>拖动旋转 / 俯仰</span>
                <button type="button" onClick={() => requestRotation(-1)} data-view-left>↶ 左转</button>
                <button type="button" onClick={() => requestRotation(0)} data-view-reset>复位</button>
                <button type="button" onClick={() => requestRotation(1)} data-view-right>右转 ↷</button>
                <label className={styles.elevationControl}>
                  <span>俯仰</span>
                  <input
                    type="range"
                    min={BUN_VIEW.min}
                    max={BUN_VIEW.max}
                    value={elevation}
                    aria-label="调整实验台俯视角度"
                    onChange={event => setElevation(Number(event.target.value))}
                    data-view-elevation
                  />
                  <output>{elevation}°</output>
                </label>
              </div>
            </div>
          </div>
        </section>

        <div className={styles.accessibleData} data-testid="bun-3d-accessible-volumes">
          <h2>当前体积读数</h2>
          <dl>
            {TEMPERATURES.map(temperature => (
              <div key={temperature}>
                <dt>{temperature}°C</dt>
                <dd data-accessible-volume={temperature}>{readout.volumes[String(temperature)].toFixed(1)} ml</dd>
              </div>
            ))}
          </dl>
        </div>

        <footer className={styles.footer}>
          <span><strong>独立预览</strong> · 不写入答案、不记录正式轨迹、不发送提交</span>
          <code>/g7-bun-3d.html</code>
        </footer>
      </main>
    </div>
  );
}
