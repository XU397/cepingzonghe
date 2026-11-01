import React from 'react';

/**
 * 测试专用假 3D chunk：default 为只把收到的 props 投影到 DOM 的假
 * Canvas，通过 BunFermentation3DResult 的 __setBun3DLoaderForTests
 * 注入，使 jsdom 测试无需 WebGL/three 依赖即可观察 3D 呈现路径
 * （连续膨胀/读数/回退语义仍走真实实现）。
 */
export function createFakeBun3DChunk() {
  const calls = [];
  const FakeCanvas = React.forwardRef(function FakeBunFermentation3DCanvas(props, _ref) {
    calls.push(props);
    if (props.throwOnRender) {
      throw new Error('fake canvas render failure');
    }
    return (
      <div
        data-testid="fake-bun-3d-canvas"
        data-run-key={props.animation?.key ?? 'idle'}
        data-animation-started-at={props.animation?.startedAt ?? ''}
        data-running={props.running ? 'true' : 'false'}
        data-reduced-motion={props.reducedMotion ? 'true' : 'false'}
        data-from-volume-25={props.animation?.from?.['25']}
        data-to-volume-25={props.animation?.to?.['25']}
        data-readout-volume-25={props.readout?.volumes?.['25']}
        data-elevation={props.elevation}
        data-bun-view-control
        data-fallback-armed={typeof props.onFallback === 'function' ? 'true' : 'false'}
      />
    );
  });
  return { FakeCanvas, calls };
}
