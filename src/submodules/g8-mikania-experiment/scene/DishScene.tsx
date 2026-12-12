import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import type { WebGLSceneProps } from '@shared/shortInquiry/types';
import { buildLab, disposeLab } from './lab';

export default function DishScene(props: WebGLSceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const paint = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    latest.current = props;
  }, [props]);
  useLayoutEffect(() => {
    paint.current?.();
  }, [props.running, props.progress, props.reducedMotion, props.result?.sproutedCount]);

  useLayoutEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    let stopped = false;
    let ready = false;
    let frame = 0;
    let renderer: THREE.WebGLRenderer | undefined;
    let resize: ResizeObserver | undefined;
    const scene = new THREE.Scene();
    const fail = (error: unknown) => {
      if (stopped) return;
      stopped = true;
      latest.current.onFallback(error);
    };
    const lost = (event: Event) => {
      event.preventDefault();
      fail(new Error('培养皿画布上下文已丢失'));
    };
    surface.addEventListener('webglcontextlost', lost);
    const schedule = () => {
      if (stopped || frame || document.hidden) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!stopped && !document.hidden) paint.current?.();
      });
    };
    try {
      const context = surface.getContext('webgl2', {
        antialias: true,
        alpha: false,
        powerPreference: 'low-power',
      });
      if (!context) throw new Error('无法创建 WebGL2 画布');
      renderer = new THREE.WebGLRenderer({ canvas: surface, context, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.debug.onShaderError = () => fail(new Error('培养皿材质编译失败'));
      const lab = buildLab(scene);
      let width = 0,
        height = 0;
      paint.current = () => {
        if (!renderer || stopped || document.hidden) return;
        try {
          const w = surface.clientWidth,
            h = surface.clientHeight;
          if (!w || !h) return;
          if (w !== width || h !== height) {
            renderer.setSize(w, h, false);
            lab.resize(w / h);
            width = w;
            height = h;
          }
          lab.apply(latest.current);
          renderer.render(scene, lab.camera);
          if (context.isContextLost()) return fail(new Error('培养皿画布已失效'));
          if (!ready && !stopped) {
            ready = true;
            latest.current.onReady();
          }
        } catch (error) {
          fail(error);
        }
      };
      resize = new ResizeObserver(schedule);
      resize.observe(surface);
      document.addEventListener('visibilitychange', schedule);
      schedule();
    } catch (error) {
      fail(error);
    }

    return () => {
      stopped = true;
      paint.current = null;
      cancelAnimationFrame(frame);
      resize?.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      surface.removeEventListener('webglcontextlost', lost);
      disposeLab(scene);
      renderer?.dispose();
      renderer?.forceContextLoss();
    };
  }, []);
  return (
    <canvas
      ref={canvas}
      style={{ display: 'block', width: '100%', height: '100%' }}
      aria-label="实验台上的滴管和培养皿，皿内有100颗薇甘菊种子"
    />
  );
}
