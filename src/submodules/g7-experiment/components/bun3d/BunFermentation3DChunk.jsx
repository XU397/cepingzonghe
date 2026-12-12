import React, { useLayoutEffect, useRef } from 'react';
import { makeLab } from './studio';

// 只有通过 WebGL2 检测后才加载 Three。闲置时不保留逐帧渲染循环。
export default function BunFermentation3DChunk({
  animation,
  running,
  onFallback,
  runDurationMs,
  initialVolumeMl,
  view,
}) {
  const mount = useRef(null);
  const lab = useRef(null);

  useLayoutEffect(() => {
    let disposed = false;
    const fail = error => {
      if (!disposed) onFallback(error);
    };
    try {
      lab.current = makeLab(mount.current, fail, initialVolumeMl);
    } catch (error) {
      fail(error);
    }
    return () => {
      disposed = true;
      lab.current?.dispose();
      lab.current = null;
    };
  }, [initialVolumeMl, onFallback]);

  useLayoutEffect(() => {
    if (!lab.current) return;
    const { indices, temperatures, yaw, tilt, baseline } = view;
    let frame;
    const draw = () => {
      cancelAnimationFrame(frame);
      const fraction = running
        ? Math.min(1, Math.max(0, (performance.now() - animation.startedAt) / runDurationMs))
        : 1;
      const t = fraction * fraction * (3 - 2 * fraction);
      const values = temperatures.map(
        temp => animation.from[temp] + (animation.to[temp] - animation.from[temp]) * t
      );
      try {
        lab.current.draw(indices, values, yaw, tilt, baseline);
        if (fraction < 1) frame = requestAnimationFrame(draw);
      } catch (error) {
        onFallback(error);
      }
    };
    draw();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : null;
    observer?.observe(mount.current);
    window.addEventListener('resize', draw);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', draw);
      cancelAnimationFrame(frame);
    };
  }, [animation, running, view, runDurationMs, onFallback]);

  return <div ref={mount} aria-hidden="true" data-bun-view-control="" />;
}
