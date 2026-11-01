import '@testing-library/jest-dom';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BananaBrowning3DResult from '../BananaBrowning3DResult';
import { __resetBanana3DForTests } from '../BananaBrowning3DResult';
import * as geometry from '../banana3d/banana3dGeometry';

/**
 * 真实提升版 Canvas 的失败链路（jsdom 注入 WebGL 探测 + mock
 * three 生态；默认动态 loader 走 BananaBrowning3DChunk）：
 * - Canvas 创建即抛（WebGL 兜底失败）→ 回退 SVG；
 * - useGLTF 抛错（GLB 加载失败）→ 回退 SVG；
 * - GLB 场景缺必需资产（渲染期校验抛错）→ 回退 SVG。
 * 三者都必须置会话失败标记：同会话内重挂载固定 SVG，不再重复加载。
 */

const dreiState = vi.hoisted(() => ({ scene: null, glbError: null }));

vi.mock('@react-three/fiber', () => ({
  Canvas: () => {
    throw new Error('WebGL context unavailable');
  },
  useFrame: vi.fn(),
  useThree: vi.fn(),
}));

vi.mock('@react-three/drei', () => {
  const useGLTF = () => {
    if (dreiState.glbError) {
      throw dreiState.glbError;
    }
    return { scene: dreiState.scene };
  };
  useGLTF.preload = vi.fn();
  return {
    ContactShadows: () => null,
    Html: () => null,
    OrbitControls: () => null,
    OrthographicCamera: () => null,
    useGLTF,
  };
});

const stubWebGLAvailable = () => {
  vi.stubGlobal('WebGL2RenderingContext', class WebGL2RenderingContextStub {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({}));
};

const snapshotFor = day => ({
  day,
  results: geometry.createRunSnapshot(day).results.map(item => ({
    origin: item.origin,
    temperature: item.temperature,
    browning: item.browning,
  })),
});

// 预取真实 chunk：把模块图（含 mock 后的 three 生态）在断言前求值完毕，
// 组件内的动态 import 命中同一已缓存模块（仅测试排水，不改断言）。
const chunkWarmed = import('../banana3d/BananaBrowning3DChunk');

// 真实 chunk 动态 import 的解析链含多个异步跳：先等预取落定，再以
// 数个宏任务边界确保组件内 then 链全部执行。
const flushLoader = async () => {
  await act(async () => {
    await chunkWarmed;
    for (let turn = 0; turn < 3; turn += 1) {
      await new Promise(resolve => {
        setTimeout(resolve, 0);
      });
    }
  });
};

describe('BananaBrowning3DResult — 真实 Canvas 失败链路回退 SVG', () => {
  beforeEach(() => {
    __resetBanana3DForTests();
    dreiState.scene = null;
    dreiState.glbError = null;
    stubWebGLAvailable();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    __resetBanana3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const renderWithRealChunk = async () => {
    const view = render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await flushLoader();
    return view;
  };

  it('Canvas 创建即抛：回退 SVG 且重挂载不再加载 chunk', async () => {
    const first = await renderWithRealChunk();
    expect(first.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();

    first.unmount();
    await renderWithRealChunk();
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();
  });

  it('useGLTF 抛错（GLB 加载失败）：回退 SVG', async () => {
    dreiState.glbError = new Error('GLB fetch failed');
    const view = await renderWithRealChunk();
    expect(view.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();
  });

  it('GLB 场景缺必需资产：渲染期校验抛错并回退 SVG', async () => {
    dreiState.scene = { getObjectByName: () => null };
    const view = await renderWithRealChunk();
    expect(view.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();
  });
});
