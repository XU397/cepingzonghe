import React from 'react';

/**
 * 测试专用假 3D chunk：default 为只把收到的 props 投影到 DOM 的假
 * Canvas，通过 HoneyViscosity3DResult 的 __setHoney3DLoaderForTests
 * 注入，使 jsdom 测试无需 WebGL/three 依赖即可观察 3D 呈现路径
 * （时间轴/读数/回退语义仍走真实实现）。
 */
export function createFakeHoney3DChunk() {
  const calls = [];
  const FakeCanvas = React.forwardRef(function FakeHoneyViscosity3DCanvas(props, _ref) {
    calls.push(props);
    if (props.throwOnRender) {
      throw new Error('fake canvas render failure');
    }
    return (
      <div
        data-testid="fake-honey-3d-canvas"
        data-run-key={props.animation?.key ?? 'idle'}
        data-animation-started-at={props.animation?.startedAt ?? ''}
        data-running={props.running ? 'true' : 'false'}
        data-reduced-motion={props.reducedMotion ? 'true' : 'false'}
        data-readout-revealed={props.readout ? 'true' : 'false'}
        data-temperature-setting={props.temperature}
        data-elevation={props.elevation}
        data-honey-view-control
        data-fallback-armed={typeof props.onFallback === 'function' ? 'true' : 'false'}
      />
    );
  });
  return { FakeCanvas, calls };
}
