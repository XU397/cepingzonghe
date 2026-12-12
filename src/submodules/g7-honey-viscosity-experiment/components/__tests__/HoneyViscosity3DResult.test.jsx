import '@testing-library/jest-dom';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HoneyViscosity3DResult from '../HoneyViscosity3DResult';
import {
  __resetHoney3DForTests,
  __setHoney3DLoaderForTests,
} from '../HoneyViscosity3DResult';
import { fallProgress, jawTravel, ballY, ballRadius } from '../honey3d/drop';
import { calculateFallTime } from '../physicsModel';
import { createRunSnapshot } from '../honey3d/honey3dGeometry';
import { createFakeHoney3DChunk } from './fakeHoney3DChunk';

/**
 * honey 3D 正式结果区（HoneyViscosity3DResult）行为契约：
 * - 无 WebGL：直接原 DOM 结果（四量筒+时间条），绝不调用 chunk loader；
 * - chunk 加载中：原 DOM 结果占位；成功后切 3D 并卸载原 DOM；
 * - chunk reject / Canvas 渲染异常 / onFallback（context lost）：统一回退
 *   原 DOM 结果，并置模块级会话失败标记（同会话后续挂载固定 DOM 回退、
 *   不再加载，无重试、不写 storage）；
 * - 时间轴由 current.expRunId 驱动、beakers（该次运行快照）创建动画：
 *   读数只在最长下落时间后统一显示（原 hasCompleted 语义）；连续 run
 *   自然重启；current=null（重置）回零并取消时钟；
 * - 失败后 SVG 接续同一时钟，结束或重置后清理时钟；
 * - reduced-motion 直出终态（小球到底+读数就位）；
 * - 正式实验初始 0° 正面视角，不渲染视角按钮栏，画布支持拖拽。
 */

const stubWebGLAvailable = () => {
  vi.stubGlobal('WebGL2RenderingContext', class WebGL2RenderingContextStub {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function mockedContext() {
    return {};
  });
};

const beakersFor = temperature => {
  const snapshot = createRunSnapshot(temperature);
  return Object.entries(snapshot.fallTimes).map(([waterContent, fallTime]) => ({
    waterContent: Number(waterContent),
    fallTime,
  }));
};

const runRecord = (expRunId, temperature) => ({
  runIndex: Number(expRunId.match(/(\d+)$/)?.[1] ?? 1),
  expRunId,
  params: { 温度: temperature },
  result: {
    water_content_options: [15, 17, 19, 21],
    temperature,
    fall_times: beakersFor(temperature).map(item => item.fallTime),
  },
});

const readingValues = () =>
  Array.from(
    screen
      .getByTestId('honey-3d-accessible-times')
      .querySelectorAll('[data-accessible-time]')
  ).map(node => node.textContent);

const flushLoader = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

describe('HoneyViscosity3DResult — WebGL 探测与回退矩阵', () => {
  beforeEach(() => {
    __resetHoney3DForTests();
  });

  afterEach(() => {
    __resetHoney3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('无 WebGL：直接原 DOM 结果且不调用 chunk loader', async () => {
    const loader = vi.fn(() => Promise.reject(new Error('must not load without WebGL')));
    __setHoney3DLoaderForTests(loader);
    render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    await flushLoader();

    const root = screen.getByTestId('honey-viscosity-3d-result');
    expect(root).toHaveAttribute('data-honey-3d-state', 'svg');
    expect(screen.getByTestId('honey-viscosity-result')).toBeInTheDocument();
    expect(screen.getByTestId('honey-beaker-time-15').textContent).toBe('0.0');
    expect(screen.queryByTestId('fake-honey-3d-canvas')).not.toBeInTheDocument();
    expect(loader).not.toHaveBeenCalled();
  });

  it('chunk reject：回退原 DOM 并置会话失败标记，重挂载不再加载', async () => {
    stubWebGLAvailable();
    const loader = vi.fn(() => Promise.reject(new Error('chunk fetch failed')));
    __setHoney3DLoaderForTests(loader);

    const first = render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    await flushLoader();
    expect(first.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'svg');
    expect(screen.getByTestId('honey-viscosity-result')).toBeInTheDocument();

    first.unmount();
    render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    await flushLoader();
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'svg');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('Canvas 渲染异常：错误边界统一回退且会话内不再重试', async () => {
    stubWebGLAvailable();
    const { FakeCanvas } = createFakeHoney3DChunk();
    __setHoney3DLoaderForTests(() => Promise.resolve({ default: () => <FakeCanvas throwOnRender /> }));

    const first = render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    await flushLoader();
    expect(first.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'svg');
    expect(screen.queryByTestId('fake-honey-3d-canvas')).not.toBeInTheDocument();

    first.unmount();
    render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    await flushLoader();
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'svg');
  });

  it('Canvas 上报 onFallback（如 context lost）：回退原 DOM 并保留会话标记', async () => {
    stubWebGLAvailable();
    let capturedOnFallback = null;
    const FallbackReporter = props => {
      capturedOnFallback = props.onFallback;
      return <div data-testid="fake-honey-3d-canvas" />;
    };
    __setHoney3DLoaderForTests(() => Promise.resolve({ default: FallbackReporter }));

    render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    await flushLoader();
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', '3d');

    await act(async () => {
      capturedOnFallback(new Error('webglcontextlost'));
    });
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'svg');
    expect(screen.getByTestId('honey-viscosity-result')).toBeInTheDocument();
  });
});

describe('HoneyViscosity3DResult — 3D 装载与固定正面视角', () => {
  beforeEach(() => {
    __resetHoney3DForTests();
    stubWebGLAvailable();
  });

  afterEach(() => {
    __resetHoney3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('加载期间原 DOM 占位，chunk 就绪后切 3D 并卸载原 DOM，无视角控件', async () => {
    vi.useFakeTimers();
    const { FakeCanvas } = createFakeHoney3DChunk();
    let resolveLoader;
    __setHoney3DLoaderForTests(
      () => new Promise(resolve => { resolveLoader = resolve; })
    );

    render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'loading');
    expect(screen.getByTestId('honey-beaker-ball-15')).toBeInTheDocument();
    // 冷加载契约：加载期间原 DOM 占位可见（不 aria-hidden）且不被遮挡，
    // loading 为非遮挡小徽标
    expect(document.querySelector('[data-honey-dom-fallback]')).not.toHaveAttribute('aria-hidden');
    expect(screen.getByRole('status')).toHaveTextContent('正在准备落球实验室');

    await act(async () => {
      resolveLoader({ default: FakeCanvas });
      await Promise.resolve();
    });
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', '3d');
    // 3D 就绪后卸载原 DOM 结果，避免重复读数
    expect(document.querySelector('[data-honey-dom-fallback]')).not.toBeInTheDocument();
    expect(screen.queryByTestId('honey-viscosity-result')).not.toBeInTheDocument();
    expect(screen.queryByTestId('honey-beaker-time-15')).not.toBeInTheDocument();
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(canvas).toHaveAttribute('data-fallback-armed', 'true');
    expect(canvas).toHaveAttribute('data-elevation', '0');
    expect(canvas).toHaveAttribute('data-honey-view-control');
    expect(screen.queryByRole('group', { name: '实验装置视角控制' })).not.toBeInTheDocument();
    expect(screen.queryByRole('slider', { name: '调整实验装置俯视角度' })).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe('HoneyViscosity3DResult — current.expRunId 驱动的落球时间轴', () => {
  beforeEach(() => {
    __resetHoney3DForTests();
    stubWebGLAvailable();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    __resetHoney3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const mount3D = async props => {
    const { FakeCanvas } = createFakeHoney3DChunk();
    __setHoney3DLoaderForTests(() => Promise.resolve({ default: FakeCanvas }));
    const view = render(
      <HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} {...props} />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    return view;
  };

  it('未运行保持零态；挂载后即可进入 3D 呈现', async () => {
    await mount3D();
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'idle');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas).toHaveAttribute('data-temperature-setting', '25');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);
  });

  it('current 驱动：运行推进→读数在最长下落时间统一显示→连续 run 重启→reset 回零', async () => {
    const view = await mount3D();

    // 第 1 次 run：45℃（落球 [1.6, 0.7, 0.4, 0.3]，最长 1.6s）
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_1', 45)} beakers={beakersFor(45)} temperature={45} />
      );
    });
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'honey_viscosity_exp_run_1');
    expect(canvas).toHaveAttribute('data-running', 'true');
    expect(canvas).toHaveAttribute('data-readout-revealed', 'false');
    expect(canvas).toHaveAttribute('data-temperature-setting', '45');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1599);
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-readout-revealed', 'false');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-running', 'false');
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-readout-revealed', 'true');
    // 四个时间值一起显示（统一 reveal，不做逐球提前显示）
    expect(readingValues()).toEqual(['1.6 s', '0.7 s', '0.4 s', '0.3 s']);

    // 连续第 2 次 run（40℃，新 expRunId）：自然打断并重新计时
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_2', 40)} beakers={beakersFor(40)} temperature={40} />
      );
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-run-key', 'honey_viscosity_exp_run_2');
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-running', 'true');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2700);
    });
    expect(readingValues()).toEqual(['2.7 s', '1.1 s', '0.6 s', '0.4 s']);

    // 重置：current=null 回零
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />
      );
    });
    const resetCanvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(resetCanvas).toHaveAttribute('data-run-key', 'idle');
    expect(resetCanvas).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);

    // 陈旧定时器不得再推进（reset 已取消 reveal 时钟）
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20000);
    });
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);
  });

  it('3D 失败时 SVG 接续同一时钟，再次运行及结束均不残留后台时钟', async () => {
    let reportFallback;
    const FallbackCanvas = props => {
      reportFallback = props.onFallback;
      return <div data-testid="fake-honey-3d-canvas" />;
    };
    __setHoney3DLoaderForTests(() => Promise.resolve({ default: FallbackCanvas }));
    const view = render(<HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_1', 25)} beakers={beakersFor(25)} temperature={25} />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    const activeTimers = vi.getTimerCount();
    expect(activeTimers).toBeGreaterThan(0);

    await act(async () => {
      reportFallback(new Error('webglcontextlost'));
    });
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'svg');
    expect(vi.getTimerCount()).toBe(activeTimers);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15500);
    });
    expect(screen.getByTestId('honey-beaker-time-15')).toBeVisible();
    expect(vi.getTimerCount()).toBe(0);
    expect(document.querySelector('[data-honey-dom-fallback]')).not.toHaveAttribute('aria-hidden');

    // 回退后的新运行由可见 SVG 驱动
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_2', 30)} beakers={beakersFor(30)} temperature={30} />
      );
    });
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', 'svg');
    expect(screen.getByTestId('honey-beaker-ball-15').className).toContain('ballFalling');
    expect(vi.getTimerCount()).toBe(activeTimers);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8600);
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reduced-motion：直出终态（小球到底+读数就位），不启动时钟', async () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const view = await mount3D();
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_1', 30)} beakers={beakersFor(30)} temperature={30} />
      );
    });
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(canvas).toHaveAttribute('data-reduced-motion', 'true');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas).toHaveAttribute('data-readout-revealed', 'true');
    expect(readingValues()).toEqual(['8.6 s', '3.1 s', '1.6 s', '1.1 s']);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('HoneyViscosity3DResult — 冷加载接续（运行先于 chunk 就绪）', () => {
  beforeEach(() => {
    __resetHoney3DForTests();
    stubWebGLAvailable();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    __resetHoney3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const mountDeferred = () => {
    const { FakeCanvas } = createFakeHoney3DChunk();
    let resolveLoader;
    __setHoney3DLoaderForTests(
      () => new Promise(resolve => { resolveLoader = resolve; })
    );
    const view = render(
      <HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />
    );
    const resolve = async () => {
      await act(async () => {
        resolveLoader({ default: FakeCanvas });
        await Promise.resolve();
      });
    };
    return { view, resolve };
  };

  it('部分接续：chunk 晚到按剩余时间接续，读数仍在原最长下落时刻统一显示', async () => {
    const { view, resolve } = mountDeferred();

    // 运行先发生（45℃，最长 1.6s）：加载期间原 DOM 可见并继续 CSS 动画
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_1', 45)} beakers={beakersFor(45)} temperature={45} />
      );
    });
    expect(screen.getByTestId('honey-beaker-ball-15').className).toContain('ballFalling');
    expect(document.querySelector('[data-honey-dom-fallback]')).not.toHaveAttribute('aria-hidden');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    await resolve();
    expect(screen.getByTestId('honey-viscosity-3d-result')).toHaveAttribute('data-honey-3d-state', '3d');

    // 时间锚=运行身份到达时刻（而非 chunk 就绪时刻）：已耗 ≥800ms
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    const startedAt = Number(canvas.getAttribute('data-animation-started-at'));
    expect(Number.isFinite(startedAt)).toBe(true);
    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(799);
    expect(canvas).toHaveAttribute('data-running', 'true');
    expect(canvas).toHaveAttribute('data-readout-revealed', 'false');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);

    // 剩余 800ms：reveal 落在运行开始后整 1600ms（不推迟 D）
    await act(async () => {
      await vi.advanceTimersByTimeAsync(799);
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-readout-revealed', 'false');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-readout-revealed', 'true');
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['1.6 s', '0.7 s', '0.4 s', '0.3 s']);
  });

  it('加载超过总时长：chunk 就绪即直达终态（读数就位），不启动时钟', async () => {
    const { view, resolve } = mountDeferred();
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_1', 45)} beakers={beakersFor(45)} temperature={45} />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    await resolve();
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas).toHaveAttribute('data-readout-revealed', 'true');
    expect(readingValues()).toEqual(['1.6 s', '0.7 s', '0.4 s', '0.3 s']);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('连续运行不串 key：新 expRunId 接管时间轴，旧运行不残留', async () => {
    const { view, resolve } = mountDeferred();
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_1', 45)} beakers={beakersFor(45)} temperature={45} />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    await resolve();
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-run-key', 'honey_viscosity_exp_run_1');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400); // t=500：run1 未完成
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-running', 'true');

    // 第 2 次 run（40℃，2.7s）：新身份立即接管并从自身锚点重新计时
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_2', 40)} beakers={beakersFor(40)} temperature={40} />
      );
    });
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'honey_viscosity_exp_run_2');
    expect(canvas).toHaveAttribute('data-running', 'true');
    expect(canvas).toHaveAttribute('data-readout-revealed', 'false');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2699);
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-run-key', 'honey_viscosity_exp_run_2');
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-readout-revealed', 'false');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-run-key', 'honey_viscosity_exp_run_2');
    expect(readingValues()).toEqual(['2.7 s', '1.1 s', '0.6 s', '0.4 s']);
  });

  it('加载期间重置：chunk 就绪后直接零态，无残留时钟', async () => {
    const { view, resolve } = mountDeferred();
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={runRecord('honey_viscosity_exp_run_1', 45)} beakers={beakersFor(45)} temperature={45} />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    await act(async () => {
      view.rerender(
        <HoneyViscosity3DResult current={null} beakers={beakersFor(25)} temperature={25} />
      );
    });
    // 重置后加载中的 DOM 回零态（小球回顶部夹持）
    expect(screen.getByTestId('honey-beaker-ball-15').className).toContain('ballIdle');

    await resolve();
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'idle');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas.getAttribute('data-animation-started-at')).toBe('');
    expect(readingValues()).toEqual(['0.0 s', '0.0 s', '0.0 s', '0.0 s']);
    expect(vi.getTimerCount()).toBe(0);
  });
});

it('四组夹具同时松开，钢球同步入液，按各组原有总时长到达筒底', () => {
  expect(jawTravel(0)).toBe(0);
  for (const temperature of [25, 30, 35, 40, 45]) {
    for (const waterContent of [15, 17, 19, 21]) {
      const duration = calculateFallTime(waterContent, temperature);
      expect(fallProgress(0, duration)).toBe(0);
      const release = fallProgress(0.05, duration);
      const contact = fallProgress(0.1, duration);
      expect(release).toBeCloseTo(contact / 4);
      expect(jawTravel(release)).toBeGreaterThan(0);
      expect(jawTravel(release)).toBeLessThan(jawTravel(contact));
      expect(ballY(contact) + ballRadius).toBeCloseTo(106);
      expect(jawTravel(contact)).toBe(jawTravel(1));
      expect(fallProgress(duration - 0.01, duration)).toBeLessThan(1);
      expect(fallProgress(duration, duration)).toBe(1);
      expect(fallProgress(duration + 1, duration)).toBe(1);
    }
  }
});
