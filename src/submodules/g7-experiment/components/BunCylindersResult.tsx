import React, { useContext, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ViewReset } from './viewReset';
import { glass, updateGlass } from './glass';
import styles from '../styles/ExperimentPanel.module.css';

export interface BunCylinderVisual {
  temperature: number;
  volume: number;
}

export interface LabView {
  indices: number[];
  temperatures: number[];
  yaw: number;
  tilt: number;
  baseline: boolean;
}

const bunHeightPercent = (volume: number, maxVolumeMl: number) =>
  Math.round(Math.min(100, (Math.max(0, volume) / maxVolumeMl) * 100));

interface StageProps {
  cylinders: BunCylinderVisual[];
  startVolumes: Record<string, number>;
  runKey: string;
  hours?: number;
  initialVolumeMl: number;
  maxVolumeMl: number;
  duration: number;
  renderCanvas?: (_view: LabView) => React.ReactNode;
}

function Glass({
  index,
  cylinder,
  start,
  max,
  initial,
  duration,
  zoom,
}: {
  index: number;
  cylinder: BunCylinderVisual;
  start: number;
  max: number;
  initial: number;
  duration: number;
  zoom: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const uid = useId();
  // 仅用本组件的数字索引和 React ID 构建静态 SVG，不拼接任何题目或作答内容。
  const markup = useMemo(() => ({ __html: glass(index, uid.replace(/:/g, '')) }), [index, uid]);
  const { temperature, volume } = cylinder;
  useLayoutEffect(() => {
    const svg = ref.current!.querySelector('svg')!;
    const outline = svg.querySelector<SVGPathElement>('[data-outline]')!;
    outline.dataset.testid = 'bun-cylinder-dough-' + temperature;
    svg
      .querySelector('[data-guide]')!
      .setAttribute('transform', 'translate(0 ' + (284 - initial) + ')');
    const setVolume = (ml: number) => {
      outline.style.height = bunHeightPercent(ml, max) + '%';
      updateGlass(svg, ml);
    };
    setVolume(duration ? start : volume);
    if (!duration || start === volume) return;
    // 先提交上一轮的轮廓，下一帧由浏览器同时过渡剪裁路径、表面和轮廓。
    svg.getBoundingClientRect();
    const raf = requestAnimationFrame(() => setVolume(volume));
    return () => cancelAnimationFrame(raf);
  }, [duration, initial, max, start, temperature, volume]);
  useLayoutEffect(() => {
    const svg = ref.current!.querySelector('svg')!;
    svg.setAttribute('viewBox', zoom ? '0 112 208 228' : '0 0 208 340');
    svg.setAttribute('preserveAspectRatio', zoom ? 'xMidYMid meet' : 'none');
  }, [zoom]);
  return <div ref={ref} className={styles.glass} dangerouslySetInnerHTML={markup} />;
}

const palette = [
  ['#1477c8', '#e8f5ff', '#a8ceee'],
  ['#008da7', '#e0f8fb', '#92d5dd'],
  ['#10875f', '#e4f8ed', '#9cd9c0'],
  ['#db7406', '#fff4da', '#efce89'],
  ['#d44b31', '#ffede7', '#ecb5a6'],
];

function Temperature({ index, temperature }: { index: number; temperature: number }) {
  const [color, background, borderColor] = palette[index];
  return (
    <span className={styles.temperature} style={{ background, borderColor }}>
      <svg
        viewBox="0 0 22 30"
        aria-hidden="true"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        fill="white"
      >
        <path d="M6 17V6a4 4 0 0 1 8 0v11a6.5 6.5 0 1 1-8 0z" />
        <path d={`M10 22V${14 - index * 2}M17.5 6h2M17.5 11h2M17.5 16h2`} />
        <circle cx="10" cy="22" r="2.4" fill={color} />
      </svg>
      {temperature}
      <small>°C</small>
    </span>
  );
}

const front = { yaw: 0, tilt: 0 };
const limit = (n: number, max: number) => Math.min(Math.max(n, 0), max);

// 两种绘制方式共享标签、读数和观察操作，切换画面不改变实验结果。
export default function BunCylindersResult({
  cylinders,
  startVolumes,
  initialVolumeMl,
  maxVolumeMl,
  duration,
  runKey,
  hours,
  renderCanvas,
}: StageProps) {
  const [focus, setFocus] = useState(-1);
  const [angles, setAngles] = useState(front);
  const [baseline, setBaseline] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; yaw: number; tilt: number } | null>(null);
  const moved = useRef(false);
  const controls = useRef<HTMLDivElement>(null);
  const reset = useContext(ViewReset);
  const solid = Boolean(renderCanvas);
  const zoom = focus >= 0;
  const turned = solid && (angles.yaw !== 0 || angles.tilt !== 0);
  const view = useMemo(
    () => ({
      indices: zoom ? [focus] : cylinders.map((_, i) => i),
      temperatures: cylinders.map(item => item.temperature),
      ...angles,
      baseline,
    }),
    [zoom, focus, cylinders, angles, baseline]
  );

  useLayoutEffect(() => {
    setFocus(-1);
    setAngles(front);
    setBaseline(false);
    drag.current = null;
  }, [reset]);

  function select(i: number) {
    const target = controls.current?.querySelectorAll('button')[i === -1 ? focus : i];
    setFocus(i);
    setAngles(front);
    target?.focus({ preventScroll: true });
  }

  function begin(e: React.PointerEvent<HTMLButtonElement>) {
    moved.current = false;
    if (!solid || e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ...angles };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!moved.current && Math.hypot(dx, dy) < 5) return;
    moved.current = true;
    setAngles({
      yaw: limit(d.yaw + dx * 0.38 + 65, 130) - 65,
      tilt: limit(d.tilt - dy * 0.23, 32),
    });
  }
  function step(delta: number) {
    setFocus(i => (i + delta + cylinders.length) % cylinders.length);
  }

  return (
    <div
      data-bun-view-control=""
      className={styles.stage}
      data-testid={solid ? 'bun-3d-accessible-volumes' : 'bun-fermentation-result'}
      data-bun-dom-fallback={!solid ? '' : undefined}
      data-zoom={zoom}
      data-line={baseline}
      data-solid={solid}
      onKeyDown={e => {
        if (!zoom) return;
        if (e.key === 'Escape') select(-1);
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
      }}
    >
      <div className={styles.toolbar}>
        <strong aria-live="polite">{hours ? '发酵 ' + hours + ' 小时后' : '发酵前'}</strong>
        {zoom && (
          <button type="button" onClick={() => select(-1)}>
            查看全部
          </button>
        )}
        {turned && (
          <button type="button" onClick={() => setAngles(front)}>
            回到正面
          </button>
        )}
        {!zoom && !turned && <span className={styles.hint}>{solid && '拖动旋转，'}点量筒放大</span>}
        <button
          type="button"
          role="switch"
          aria-checked={baseline}
          className={styles.toggle}
          onClick={() => setBaseline(!baseline)}
        >
          初始线 {initialVolumeMl} mL
          <i />
        </button>
      </div>
      <div
        className={styles.bench}
        style={{ '--duration': duration + 'ms' } as React.CSSProperties}
      >
        <div className={styles.row}>
          {view.indices.map(i => (
            <Temperature key={i} index={i} temperature={cylinders[i].temperature} />
          ))}
        </div>
        <div className={styles.scene}>
          <div className={styles.drawing} aria-hidden="true">
            {renderCanvas
              ? renderCanvas(view)
              : cylinders.map((c, i) => (
                  <div key={i} hidden={zoom && focus !== i}>
                    <Glass
                      key={runKey}
                      index={i}
                      cylinder={c}
                      start={startVolumes[c.temperature] ?? initialVolumeMl}
                      max={maxVolumeMl}
                      initial={initialVolumeMl}
                      duration={duration}
                      zoom={zoom}
                    />
                  </div>
                ))}
          </div>
          <div className={styles.hits} ref={controls}>
            {cylinders.map(({ temperature }, i) => (
              <button
                key={i}
                hidden={zoom && i !== focus}
                type="button"
                onPointerCancel={() => {
                  drag.current = null;
                }}
                aria-label={zoom ? '返回五个量筒' : '放大观察 ' + temperature + ' 摄氏度量筒'}
                onPointerDown={begin}
                onPointerMove={move}
                onLostPointerCapture={() => {
                  drag.current = null;
                }}
                onClick={e => {
                  if (e.detail === 0 || !moved.current) select(zoom ? -1 : i);
                }}
              />
            ))}
          </div>
          {zoom && (
            <>
              <button
                className={styles.prev}
                type="button"
                aria-label="上一个温度"
                onClick={() => step(-1)}
              >
                ‹
              </button>
              <button
                className={styles.next}
                type="button"
                aria-label="下一个温度"
                onClick={() => step(1)}
              >
                ›
              </button>
            </>
          )}
        </div>
        <div className={styles.row}>
          {view.indices.map(i => {
            const { temperature, volume } = cylinders[i];
            return (
              <div
                key={i}
                className={styles.reading}
                aria-label={temperature + '°C，' + volume.toFixed(1) + ' 毫升'}
                data-testid={!solid ? 'bun-cylinder-volume-' + temperature : undefined}
                data-accessible-volume={temperature}
              >
                {volume.toFixed(1)}{' '}
                <small>
                  m<span>l</span>
                </small>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
