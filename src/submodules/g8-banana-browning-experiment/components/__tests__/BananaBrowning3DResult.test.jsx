import '@testing-library/jest-dom';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BananaBrowning3DResult from '../BananaBrowning3DResult';
import {
  __resetBanana3DForTests,
  __setBanana3DLoaderForTests,
} from '../BananaBrowning3DResult';
import * as geometry from '../banana3d/banana3dGeometry';
import { createFakeBanana3DChunk } from './fakeBanana3DChunk';

/**
 * banana 3D 正式结果区（BananaBrowning3DResult）行为契约：
 * - 无 WebGL：直接 SVG 卡片，绝不调用 chunk loader；
 * - chunk 加载中：显示 SVG 占位；成功后切 3D（fake Canvas 投影 props）；
 * - chunk reject / Canvas 渲染异常：统一回退 SVG，并置模块级会话失败
 *   标记（同会话后续挂载固定 SVG、不再加载，无重试按钮、不写 storage）；
 * - 时间轴由 current.expRunId 驱动、current.result.day 创建帧：
 *   连续 run 自然重启、current=null 回零、数字读数只在三天观察点更新
 *   （snapshotAtElapsed）、reduced-motion 直出终态；
 * - 正式实验初始为 0° 正面视角，不渲染视角按钮栏，画布支持拖拽。
 */

const stubWebGLAvailable = () => {
  vi.stubGlobal('WebGL2RenderingContext', class WebGL2RenderingContextStub {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function mockedContext() {
    return {};
  });
};

const runRecord = (expRunId, day) => ({
  runIndex: Number(expRunId.match(/(\d+)$/)?.[1] ?? 1),
  expRunId,
  params: { days: day },
  result: { day, results: geometry.createRunSnapshot(day).results },
});

const snapshotFor = day => ({
  day,
  results: geometry.createRunSnapshot(day).results.map(item => ({
    origin: item.origin,
    temperature: item.temperature,
    browning: item.browning,
  })),
});

const readingValues = () =>
  Array.from(
    screen
      .getByTestId('banana-3d-accessible-results')
      .querySelectorAll('[data-accessible-browning]')
  ).map(node => node.textContent);

const flushLoader = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

describe('BananaBrowning3DResult — WebGL 探测与回退', () => {
  beforeEach(() => {
    __resetBanana3DForTests();
  });

  afterEach(() => {
    __resetBanana3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('无 WebGL：直接 SVG 卡片且不调用 chunk loader', async () => {
    const loader = vi.fn(() => Promise.reject(new Error('must not load without WebGL')));
    __setBanana3DLoaderForTests(loader);
    render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await flushLoader();

    const root = screen.getByTestId('banana-browning-3d-result');
    expect(root).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();
    expect(screen.queryByTestId('fake-banana-3d-canvas')).not.toBeInTheDocument();
    expect(loader).not.toHaveBeenCalled();
  });

  it('chunk reject：回退 SVG 并置会话失败标记，重挂载不再加载', async () => {
    stubWebGLAvailable();
    const loader = vi.fn(() => Promise.reject(new Error('chunk fetch failed')));
    __setBanana3DLoaderForTests(loader);

    const first = render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await flushLoader();
    expect(first.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();

    first.unmount();
    render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await flushLoader();
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('Canvas 渲染异常：错误边界统一回退 SVG 且会话内不再重试', async () => {
    stubWebGLAvailable();
    const { FakeCanvas } = createFakeBanana3DChunk();
    __setBanana3DLoaderForTests(() =>
      Promise.resolve({ default: () => <FakeCanvas throwOnRender />, ...geometry })
    );

    const first = render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await flushLoader();
    expect(first.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.queryByTestId('fake-banana-3d-canvas')).not.toBeInTheDocument();

    first.unmount();
    render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await flushLoader();
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
  });

  it('Canvas 上报 onFallback（如 context lost）：回退 SVG 并保留会话标记', async () => {
    stubWebGLAvailable();
    let capturedOnFallback = null;
    const FallbackReporter = props => {
      capturedOnFallback = props.onFallback;
      return <div data-testid="fake-banana-3d-canvas" data-scene-day={props.displayedSnapshot?.day} />;
    };
    __setBanana3DLoaderForTests(() => Promise.resolve({ default: FallbackReporter, ...geometry }));

    render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await flushLoader();
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', '3d');

    await act(async () => {
      capturedOnFallback(new Error('webglcontextlost'));
    });
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();
  });
});

describe('BananaBrowning3DResult — 3D 装载与固定正面视角', () => {
  beforeEach(() => {
    __resetBanana3DForTests();
    stubWebGLAvailable();
  });

  afterEach(() => {
    __resetBanana3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('加载期间显示 SVG 占位，chunk 就绪后切固定正面 3D 且无视角控件', async () => {
    const { FakeCanvas } = createFakeBanana3DChunk();
    let resolveLoader;
    __setBanana3DLoaderForTests(
      () => new Promise(resolve => { resolveLoader = resolve; })
    );

    render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'loading');
    expect(screen.getByLabelText('海南2℃香蕉黑变比例0%')).toBeInTheDocument();

    await act(async () => {
      resolveLoader({ default: FakeCanvas, ...geometry });
      await Promise.resolve();
    });
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', '3d');
    expect(document.querySelector('[data-banana-svg-fallback]')).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: '海南2℃香蕉黑变比例0%' })).not.toBeInTheDocument();
    const canvas = screen.getByTestId('fake-banana-3d-canvas');
    expect(canvas).toHaveAttribute('data-fallback-armed', 'true');
    expect(canvas).toHaveAttribute('data-elevation', '0');
    expect(canvas).toHaveAttribute('data-banana-view-control');
    expect(screen.queryByRole('group', { name: '实验装置视角控制' })).not.toBeInTheDocument();
    expect(screen.queryByRole('slider', { name: '调整实验装置俯视角度' })).not.toBeInTheDocument();
  });
});

describe('BananaBrowning3DResult — current.expRunId 驱动的时间轴', () => {
  beforeEach(() => {
    __resetBanana3DForTests();
    stubWebGLAvailable();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    __resetBanana3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const render3D = props => {
    const { FakeCanvas } = createFakeBanana3DChunk();
    __setBanana3DLoaderForTests(() => Promise.resolve({ default: FakeCanvas, ...geometry }));
    const view = render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} {...props} />);
    return view;
  };

  const mount3D = async props => {
    const view = render3D(props);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    return view;
  };

  it('未运行保持零态；挂载后即可进入 3D 呈现', async () => {
    await mount3D();
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '0');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['0%', '0%', '0%', '0%', '0%', '0%']);
  });

  it('current 变化驱动：运行推进→连续 run 重启→reset 回零', async () => {
    const view = await mount3D();

    // 第 1 次 run：day 6
    await act(async () => {
      view.rerender(<BananaBrowning3DResult current={runRecord('banana_browning_exp_run_1', 6)} snapshot={snapshotFor(6)} />);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-animation-key', 'banana_browning_exp_run_1');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-animation-duration', '6000');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-running', 'true');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '0');
    expect(readingValues()).toEqual(['0%', '0%', '0%', '0%', '0%', '0%']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2999);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '0');
    expect(readingValues()).toEqual(['0%', '0%', '0%', '0%', '0%', '0%']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '3');
    expect(readingValues()).toEqual(['5%', '3%', '4%', '3%', '2%', '3%']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '6');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['35%', '4%', '6%', '65%', '3%', '5%']);

    // 连续第 2 次 run（新 expRunId）：自然打断并从 0 重启
    await act(async () => {
      view.rerender(<BananaBrowning3DResult current={runRecord('banana_browning_exp_run_2', 9)} snapshot={snapshotFor(9)} />);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-animation-key', 'banana_browning_exp_run_2');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-running', 'true');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '0');
    expect(readingValues()).toEqual(['0%', '0%', '0%', '0%', '0%', '0%']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9 * geometry.MS_PER_DAY);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '9');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['80%', '5%', '8%', '90%', '4%', '7%']);

    // 重置：current=null 回零
    await act(async () => {
      view.rerender(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '0');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['0%', '0%', '0%', '0%', '0%', '0%']);

    // 陈旧定时器不得再推进（reset 已取消动画时钟）
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15 * geometry.MS_PER_DAY);
    });
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '0');
  });

  it('恒温箱外时钟与昼夜跟当前时间轴同步', async () => {
    const view = await mount3D();
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 0.0 天');
    expect(screen.getByTestId('elapsed-day-value')).toHaveAttribute('aria-live', 'off');
    expect(document.querySelector('[data-clock-time]').textContent).toBe('06:00');

    await act(async () => {
      view.rerender(<BananaBrowning3DResult current={runRecord('banana_browning_exp_run_1', 6)} snapshot={snapshotFor(6)} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(750);
    });
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 0.8 天');
    expect(document.querySelector('[data-clock-time]').textContent).toBe('00:00');
    expect(document.querySelector('[data-time-lapse]')).toHaveAttribute('data-phase', 'night');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2250);
    });
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 3.0 天');
    expect(document.querySelector('[data-time-lapse]')).toHaveAttribute('data-phase', 'day');
  });

  it('3D 失败时 SVG 接续同一时钟，再次运行及结束均不残留后台时钟', async () => {
    let reportFallback;
    const FallbackCanvas = props => {
      reportFallback = props.onFallback;
      return <div data-testid="fake-banana-3d-canvas" />;
    };
    __setBanana3DLoaderForTests(() => Promise.resolve({ default: FallbackCanvas, ...geometry }));
    const view = render(<BananaBrowning3DResult current={null} snapshot={snapshotFor(0)} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      view.rerender(<BananaBrowning3DResult current={runRecord('banana_browning_exp_run_1', 15)} snapshot={snapshotFor(15)} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    const activeTimers = vi.getTimerCount();
    expect(activeTimers).toBeGreaterThan(0);

    await act(async () => {
      reportFallback(new Error('webglcontextlost'));
    });
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(vi.getTimerCount()).toBe(activeTimers);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(14000);
    });
    expect(screen.getByLabelText('海南2℃香蕉黑变比例100%')).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
    expect(document.querySelector('[data-banana-svg-fallback]')).not.toHaveAttribute('aria-hidden');

    await act(async () => {
      view.rerender(<BananaBrowning3DResult current={runRecord('banana_browning_exp_run_2', 15)} snapshot={snapshotFor(15)} />);
    });
    expect(screen.getByTestId('banana-browning-3d-result')).toHaveAttribute('data-banana-3d-state', 'svg');
    expect(vi.getTimerCount()).toBe(activeTimers);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reduced-motion：直出终态不播放时间流逝', async () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const view = await mount3D();
    await act(async () => {
      view.rerender(<BananaBrowning3DResult current={runRecord('banana_browning_exp_run_1', 12)} snapshot={snapshotFor(12)} />);
    });
    const canvas = screen.getByTestId('fake-banana-3d-canvas');
    expect(canvas).toHaveAttribute('data-reduced-motion', 'true');
    expect(canvas).toHaveAttribute('data-scene-day', '12');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['100%', '23%', '40%', '100%', '10%', '20%']);
  });
});
