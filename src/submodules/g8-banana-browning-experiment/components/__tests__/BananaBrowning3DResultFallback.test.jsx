import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BananaBrowning3DResult from '../BananaBrowning3DResult';
import { __resetBanana3DForTests } from '../BananaBrowning3DResult';
import * as geometry from '../banana3d/banana3dGeometry';

// 通过真实的动态入口和建模代码，只替换 jsdom 没有的 WebGL 绘制设备。
const fault = vi.hoisted(() => ({
  stage: '',
  reached: vi.fn(),
  dispose: vi.fn(),
  failAt(stage) {
    if (stage !== fault.stage) return;
    fault.reached(stage);
    throw new Error(stage);
  },
}));

vi.mock('three', async importOriginal => {
  const three = await importOriginal();
  return {
    ...three,
    BufferGeometry: class extends three.BufferGeometry {
      constructor() {
        super();
        fault.failAt('geometry');
      }
    },
    WebGLRenderer: class {
      constructor() {
        fault.failAt('renderer');
      }
      setClearColor() {}
      setPixelRatio() {}
      setSize() {}
      setScissorTest() {}
      setScissor() {}
      setViewport() {}
      clear() {}
      render() {
        fault.failAt('render');
      }
      dispose() {
        fault.dispose();
      }
      forceContextLoss() {}
    },
  };
});

const snapshotFor = day => ({
  day,
  results: geometry.createRunSnapshot(day).results.map(item => ({
    origin: item.origin,
    temperature: item.temperature,
    browning: item.browning,
  })),
});

describe('BananaBrowning3DResult — 真实 Canvas 失败链路回退 SVG', () => {
  beforeEach(() => {
    __resetBanana3DForTests();
    fault.reached.mockClear();
    fault.dispose.mockClear();
    vi.stubGlobal('WebGL2RenderingContext', class {});
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      bottom: 200,
      width: 300,
      height: 200,
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(kind =>
      kind === '2d'
        ? {
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
            putImageData: vi.fn(),
          }
        : { isContextLost: () => false }
    );
  });

  afterEach(() => {
    __resetBanana3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ['renderer', '创建渲染器'],
    ['geometry', '构建果皮网格'],
    ['render', '绘制样品'],
  ])('%s 在%s时出错，释放资源且重挂载保持 SVG', async stage => {
    fault.stage = stage;
    const mount = () => render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    const checkFallback = () => {
      expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute(
        'data-banana-3d-state',
        'svg'
      );
      expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();
    };
    const first = mount();
    await waitFor(checkFallback);
    expect(fault.reached).toHaveBeenCalledWith(stage);
    expect(fault.dispose).toHaveBeenCalledTimes(stage === 'renderer' ? 0 : 1);
    first.unmount();
    mount();
    checkFallback();
    expect(fault.reached).toHaveBeenCalledTimes(1);
  });
});
