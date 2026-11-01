import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  TEMPERATURE_OPTIONS,
  WATER_CONTENT_OPTIONS,
} from '../models/honeyViscosityModel';
import HoneyViscosity3DCanvas from '../components/honey3d/HoneyViscosity3DCanvas';
import {
  HONEY_VIEW,
  clampTemperature,
  createRunSnapshot,
} from '../components/honey3d/honey3dGeometry';
import styles from './HoneyViscosity3D.module.css';

const MIN_TEMPERATURE = TEMPERATURE_OPTIONS[0];
const MAX_TEMPERATURE = TEMPERATURE_OPTIONS[TEMPERATURE_OPTIONS.length - 1];
const motionQuery = () =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

const readingFor = (readout, waterContent) => {
  const value = readout?.fallTimes?.[String(waterContent)];
  return Number.isFinite(value) ? value.toFixed(1) : '0.0';
};

export default function HoneyViscosity3DHarness() {
  const [temperature, setTemperature] = useState(MIN_TEMPERATURE);
  const [readout, setReadout] = useState(null);
  const [animation, setAnimation] = useState({ key: 0, snapshot: null });
  const [locked, setLocked] = useState(false);
  const [runCount, setRunCount] = useState(0);
  const [rotationRequest, setRotationRequest] = useState({ direction: 0, key: 0 });
  const [elevation, setElevation] = useState(HONEY_VIEW.default);
  const [reducedMotion, setReducedMotion] = useState(() => motionQuery()?.matches ?? false);
  const lockRef = useRef(false);
  const timerRef = useRef(null);
  const revealTimersRef = useRef([]);

  useEffect(() => {
    const query = motionQuery();
    const update = () => setReducedMotion(query?.matches ?? false);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    revealTimersRef.current.forEach(timer => clearTimeout(timer));
  }, []);

  const adjustTemperature = useCallback(delta => {
    if (lockRef.current) return;
    setTemperature(current => clampTemperature(current + delta * 5));
  }, []);

  const runExperiment = useCallback(() => {
    if (lockRef.current) return;
    lockRef.current = true;
    const target = createRunSnapshot(temperature);
    setAnimation(current => ({ key: current.key + 1, snapshot: target }));
    setReadout(null);
    setLocked(true);
    setRunCount(current => current + 1);
    revealTimersRef.current.forEach(timer => clearTimeout(timer));
    revealTimersRef.current = WATER_CONTENT_OPTIONS.map(waterContent => {
      const key = String(waterContent);
      return setTimeout(() => {
        setReadout(current => ({
          ...target,
          fallTimes: {
            ...(current?.fallTimes ?? {}),
            [key]: target.fallTimes[key],
          },
        }));
      }, Math.round(target.fallTimes[key] * 1000));
    });
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      revealTimersRef.current = [];
      lockRef.current = false;
      setReadout(target);
      setLocked(false);
    }, target.durationMs);
  }, [temperature]);

  const resetExperiment = useCallback(() => {
    if (lockRef.current) return;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    revealTimersRef.current.forEach(timer => clearTimeout(timer));
    revealTimersRef.current = [];
    setReadout(null);
    setAnimation(current => ({ key: current.key + 1, snapshot: null }));
    setRunCount(0);
  }, []);

  const requestRotation = useCallback(direction => {
    setRotationRequest(current => ({ direction, key: current.key + 1 }));
    if (direction === 0) setElevation(HONEY_VIEW.default);
  }, []);

  const snapshotBadge = locked
    ? `正在计时 · ${animation.snapshot.temperature}°C`
    : readout
      ? `本次结果 · ${readout.temperature}°C`
      : '初始状态';

  return (
    <div className={styles.page}>
      <main className={styles.shell} data-honey-3d data-run-state={locked ? 'running' : 'idle'}>
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>
              <span>G7 · 3D 概念小样</span>
              <span className={styles.devBadge}>DEV ONLY</span>
            </div>
            <h1>蜂蜜变稀：落球黏度实验室</h1>
            <p>比较四种含水量的蜂蜜，在同一温度下让小钢球下落并记录总用时。</p>
          </div>
          <div className={styles.techNotes} aria-label="小样技术信息">
            <span>Blender 5.2 · glTF 2.0</span>
            <span>真实落球数据 · 本地演示</span>
          </div>
        </header>

        <section className={styles.workspace} aria-label="三维蜂蜜黏度实验小样">
          <aside className={styles.guidePanel}>
            <span className={styles.panelKicker}>实验任务</span>
            <h2>温度会怎样影响蜂蜜黏度？</h2>
            <ol className={styles.steps}>
              <li><span>1</span>取含水量为 15%、17%、19%、21% 的蜂蜜各 200 ml，分别放入四个量筒。</li>
              <li><span>2</span>将量筒置于同一温度下，设置 25–45°C 后单击“计时开始”。</li>
              <li><span>3</span>同时释放四个小钢球，观察并记录它们下落至量筒底部的总用时。</li>
            </ol>
            <div className={styles.factCard}>
              <span className={styles.factIcon} aria-hidden="true">◎</span>
              <div><strong>只改变温度</strong><span>蜂蜜含水量与体积保持不变，便于对照观察。</span></div>
            </div>
            <p className={styles.guideNote}>旋转装置可从不同角度观察；精确数值以时间读数为准。</p>
          </aside>

          <div className={styles.experimentPanel}>
            <div className={styles.scene}>
              <HoneyViscosity3DCanvas
                animation={animation}
                readout={readout}
                running={locked}
                reducedMotion={reducedMotion}
                rotationRequest={rotationRequest}
                elevation={elevation}
                temperature={temperature}
                onElevationChange={setElevation}
              />
              <div className={styles.sceneBadge}><span aria-hidden="true" />3D 实时场景</div>
              <div className={styles.snapshotBadge}>{snapshotBadge}</div>
            </div>

            <div className={styles.controlDeck}>
              <div className={styles.experimentControls} aria-label="蜂蜜落球实验控制">
                <button
                  type="button"
                  className={styles.resetButton}
                  onClick={resetExperiment}
                  disabled={locked}
                  data-honey-reset
                >重置</button>
                <div className={styles.temperatureControl}>
                  <span className={styles.controlLabel}>温度</span>
                  <div className={styles.stepper}>
                    <button
                      type="button"
                      aria-label="降低温度"
                      onClick={() => adjustTemperature(-1)}
                      disabled={locked || temperature <= MIN_TEMPERATURE}
                      data-temperature-minus
                    >−</button>
                    <output aria-live="polite" data-testid="temperature-value" data-temperature-value>
                      {temperature}<span>°C</span>
                    </output>
                    <button
                      type="button"
                      aria-label="升高温度"
                      onClick={() => adjustTemperature(1)}
                      disabled={locked || temperature >= MAX_TEMPERATURE}
                      data-temperature-plus
                    >+</button>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.runButton}
                  onClick={runExperiment}
                  disabled={locked}
                  data-honey-run
                >{locked ? '落球计时中' : '计时开始'}</button>
              </div>
              <p className={styles.status} role="status" aria-live="polite">
                {locked
                  ? '小钢球正在下落；每个量筒会在对应小球到底后立即显示时间。'
                  : runCount > 0
                    ? '计时完成。可调整温度继续实验，或重置小球并保留当前温度。'
                    : '设置温度，然后单击“计时开始”同时释放四个小钢球。'}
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
                    min={HONEY_VIEW.min}
                    max={HONEY_VIEW.max}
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

        <div className={styles.accessibleData} data-testid="honey-3d-accessible-times">
          <h2>当前落球时间读数</h2>
          <dl>
            {WATER_CONTENT_OPTIONS.map(waterContent => (
              <div key={waterContent}>
                <dt>含水量 {waterContent}%</dt>
                <dd data-accessible-time={waterContent}>{readingFor(readout, waterContent)} s</dd>
              </div>
            ))}
          </dl>
        </div>

        <footer className={styles.footer}>
          <span><strong>独立预览</strong> · 不写入答案、不记录正式轨迹、不发送提交</span>
          <code>/g7-honey-viscosity-3d.html</code>
        </footer>
      </main>
    </div>
  );
}
