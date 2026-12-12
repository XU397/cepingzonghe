import React, { useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import type { useObservation } from './useObservation';
import styles from './Observation.module.css';

type View = ReturnType<typeof useObservation>;
class Boundary extends React.Component<
  { onError: () => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function ViewTools({ view }: { view: View }) {
  return (
    <div className={styles.tools}>
      {view.phase === '3d' && view.angle.some(Math.abs) && (
        <button type="button" onClick={view.front} className={styles.front}>
          <RotateCcw size={16} />
          回到正面
        </button>
      )}
      {view.available && (
        <div className={styles.modes} aria-label="观察方式">
          {[2, 3].map(n => (
            <button
              type="button"
              key={n}
              aria-label={n === 2 ? '2D 平面' : '3D 立体'}
              aria-pressed={n === 2 ? view.phase === 'svg' : view.phase !== 'svg'}
              onClick={() => view.select(n)}
            >
              {n}D
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Gallery({
  view,
  children,
  values,
  sceneProps,
  layout,
  description,
  ...props
}: {
  view: View;
  children: React.ReactNode;
  values: number[];
  sceneProps: Record<string, unknown>;
  layout: string;
  description: string;
}) {
  const drag = useRef<{ x: number; y: number; angle: [number, number] } | null>(null);
  const { Canvas, angle, rotate } = view;
  const tilt = (y: number) => Math.max(-0.22, Math.min(0.92, y));
  const interactive = !!Canvas;
  return (
    <div
      {...props}
      className={styles.gallery + ' ' + layout}
      data-rotate={interactive}
      aria-label={description + (interactive ? '，拖动或用方向键旋转' : '')}
      role="group"
      tabIndex={interactive ? 0 : undefined}
      onPointerDown={e => {
        if (!interactive || e.button !== 0) return;
        drag.current = { x: e.clientX, y: e.clientY, angle };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
      onPointerMove={e => {
        const d = drag.current;
        if (!d || !interactive || !e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
        rotate([
          d.angle[0] + (e.clientX - d.x) * 0.012,
          tilt(d.angle[1] + (e.clientY - d.y) * 0.009),
        ]);
      }}
      onKeyDown={e => {
        if (!interactive) return;
        if (e.key === 'Escape') {
          view.front();
          return;
        }
        const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
        const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
        if (dx || dy) {
          e.preventDefault();
          rotate([angle[0] + dx * 0.18, tilt(angle[1] + dy * 0.12)]);
        }
      }}
    >
      {children}
      {Canvas && (
        <Boundary onError={view.fallback}>
          <Canvas
            {...sceneProps}
            values={values}
            angle={angle}
            elevation={angle[1]}
            onFallback={view.fallback}
          />
        </Boundary>
      )}
    </div>
  );
}
