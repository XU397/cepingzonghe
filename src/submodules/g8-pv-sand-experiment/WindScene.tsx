import React, { useLayoutEffect, useRef } from 'react';
import { WebGLRenderer } from 'three';
import type { WebGLSceneProps } from '@shared/shortInquiry/types';
import { createField } from './windField';
import styles from './styles/Wind.module.css';

export default function WindScene(props: WebGLSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const redraw = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    latest.current = props;
    redraw.current?.();
  }, [props]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    let active = true, ready = false;
    let renderer: WebGLRenderer | undefined;
    let field: ReturnType<typeof createField> | undefined;
    let observer: ResizeObserver | undefined;
    let lastWidth = 0, lastHeight = 0;
    const fail = (error: unknown) => {
      if (!active) return;
      active = false;
      latest.current.onFallback(error);
    };
    const draw = () => {
      if (!active || !renderer || !field || document.hidden) return;
      try {
        const { clientWidth: width, clientHeight: height } = canvas;
        if (!width || !height) return;
        if (lastWidth !== width || lastHeight !== height) {
          renderer.setSize(width, height, false);
          lastWidth = width;
          lastHeight = height;
        }
        field.update(latest.current, width / height);
        renderer.render(field.scene, field.camera);
        if (renderer.getContext().isContextLost()) return fail(new Error('WebGL context lost'));
        if (active && !ready) {
          ready = true;
          latest.current.onReady();
        }
      } catch (error) {
        fail(error);
      }
    };
    try {
      canvas.addEventListener('webglcontextlost', fail);
      renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.debug.onShaderError = () => fail(new Error('WebGL shader compilation failed'));
      field = createField();
      redraw.current = draw;
      observer = new ResizeObserver(draw);
      observer.observe(canvas);
      document.addEventListener('visibilitychange', draw);
      draw();
    } catch (error) {
      fail(error);
    }
    return () => {
      active = false;
      redraw.current = null;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', draw);
      canvas.removeEventListener('webglcontextlost', fail);
      field?.dispose();
      renderer?.dispose();
    };
  }, []);

  return <div className={styles.field} role="img" aria-label="有板区与无板区的两台风速仪同步调整高度">
    <canvas className={styles.scene} ref={canvasRef} />
    <div className={styles.zones}><span>有板区</span><span>无板区</span></div>
  </div>;
}
