import React from 'react';

/**
 * 测试专用假 3D chunk：default 为只把收到的 props 投影到 DOM 的假
 * Canvas，命名导出为真实 banana3dGeometry（时间轴数学必须走真实实现）。
 * 通过 BananaBrowning3DResult 的 __setBanana3DLoaderForTests 注入，
 * 使 jsdom 测试无需 WebGL/ three 依赖即可观察 3D 呈现路径。
 */
export function createFakeBanana3DChunk() {
  const calls = [];
  const FakeCanvas = React.forwardRef(function FakeBanana3DCanvas(props, _ref) {
    calls.push(props);
    const snapshot = props.displayedSnapshot;
    if (props.throwOnRender) {
      throw new Error('fake canvas render failure');
    }
    return (
      <div
        data-testid="fake-banana-3d-canvas"
        data-scene-day={snapshot?.day}
        data-running={props.running ? 'true' : 'false'}
        data-reduced-motion={props.reducedMotion ? 'true' : 'false'}
        data-animation-key={props.animation?.key ?? ''}
        data-animation-duration={props.animation?.duration ?? ''}
        data-elevation={props.elevation}
        data-banana-view-control
        data-fallback-armed={typeof props.onFallback === 'function' ? 'true' : 'false'}
      />
    );
  });
  return { FakeCanvas, calls };
}
