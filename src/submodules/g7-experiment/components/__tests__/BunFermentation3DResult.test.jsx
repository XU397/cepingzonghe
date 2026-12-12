import '@testing-library/jest-dom';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BunFermentation3DResult from '../BunFermentation3DResult';
import {
  __resetBun3DForTests,
  __setBun3DLoaderForTests,
} from '../BunFermentation3DResult';
import { createRunSnapshot } from '../bun3d/bun3dGeometry';
import { createFakeBun3DChunk } from './fakeBun3DChunk';

/**
 * bun 3D 正式结果区（BunFermentation3DResult）行为契约：
 * - 无 WebGL：直接原 DOM 结果（五量筒），绝不调用 chunk loader；
 * - chunk 加载中：原 DOM 结果占位；成功后切 3D 并卸载原 DOM；
 * - chunk reject / Canvas 渲染异常 / onFallback（context lost）：统一回退
 *   原 DOM 结果，并置模块级会话失败标记（同会话后续挂载固定 DOM 回退、
 *   不再加载，无重试、不写 storage）；
 * - 时间轴由 current.expRunId 驱动：从上一运行（无上一=初始 70ml）高度
 *   连续膨胀到本次运行目标体积（1500ms）；体积读数即时显示目标值；
 *   连续 run 自然重启；current=null（重置）回零并取消时钟；
 * - 失败/重置后不残留不可见 timer（回退后再运行 timer=0）；
 * - reduced-motion 直出终态高度；
 * - 正式实验初始 0° 正面视角，不渲染视角按钮栏，画布支持拖拽。
 */

const stubWebGLAvailable = () => {
  vi.stubGlobal('WebGL2RenderingContext', class WebGL2RenderingContextStub {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function mockedContext() {
    return {};
  });
};

const INITIAL_VOLUME = 70;
const MAX_VOLUME = 250;
const RUN_MS = 1500;

const cylindersFor = hours => {
  const { volumes } = createRunSnapshot(hours);
  return [20, 25, 30, 35, 40].map(temperature => ({
    temperature,
    volume: volumes[String(temperature)],
  }));
};

const startVolumesFor = hours => {
  const { volumes } = createRunSnapshot(hours);
  return Object.fromEntries([20, 25, 30, 35, 40].map(t => [String(t), volumes[String(t)]]));
};

const runRecord = (expRunId, hours) => ({
  runIndex: Number(expRunId.match(/(\d+)$/)?.[1] ?? 1),
  expRunId,
  params: { 发酵时长: hours },
  result: {
    fermentation_time: hours,
    temperatures: [20, 25, 30, 35, 40],
    volumes: startVolumesFor(hours),
  },
});

const baseProps = props => ({
  runDurationMs: RUN_MS,
  maxVolumeMl: MAX_VOLUME,
  initialVolumeMl: INITIAL_VOLUME,
  ...props,
});

const readingValues = () =>
  Array.from(
    screen
      .getByTestId('bun-3d-accessible-volumes')
      .querySelectorAll('[data-accessible-volume]')
  ).map(node => node.textContent);

const flushLoader = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

describe('BunFermentation3DResult — WebGL 探测与回退矩阵', () => {
  it('只有 WebGL1 且媒体查询仅有旧版监听接口时，直接呈现真实 SVG 并可放大', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {});
    const legacy = { matches: false, addListener: vi.fn(), removeListener: vi.fn() };
    vi.stubGlobal('matchMedia', () => legacy);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(type => type === 'webgl' ? {} : null);
    const loader = vi.fn();
    __setBun3DLoaderForTests(loader);
    const { unmount } = render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    expect(loader).not.toHaveBeenCalled();
    expect(document.querySelectorAll('svg [data-outline]')).toHaveLength(5);
    expect(document.querySelector('svg [data-guide]')).toHaveAttribute('transform','translate(0 214)');
    const toggle = screen.getByRole('switch');
    act(() => toggle.click());
    expect(toggle).toHaveAttribute('aria-checked','true');
    act(() => screen.getByRole('button', { name: '放大观察 25 摄氏度量筒' }).click());
    expect(screen.getByTestId('bun-cylinder-volume-25')).toHaveTextContent('70.0 ml');
    act(() => screen.getByRole('button', { name: '下一个温度' }).click());
    expect(screen.getByTestId('bun-cylinder-volume-30')).toBeInTheDocument();
    act(() => screen.getByRole('button', { name: '查看全部' }).click());
    expect(document.querySelectorAll('[data-accessible-volume]')).toHaveLength(5);
    unmount();
    expect(legacy.removeListener).toHaveBeenCalledWith(legacy.addListener.mock.calls[0][0]);
  });
  beforeEach(() => {
    __resetBun3DForTests();
  });

  afterEach(() => {
    __resetBun3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('无 WebGL：直接原 DOM 结果且不调用 chunk loader', async () => {
    const loader = vi.fn(() => Promise.reject(new Error('must not load without WebGL')));
    __setBun3DLoaderForTests(loader);
    render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    await flushLoader();

    const root = screen.getByTestId('bun-fermentation-3d-result');
    expect(root).toHaveAttribute('data-bun-3d-state', 'svg');
    expect(screen.getByTestId('bun-fermentation-result')).toBeInTheDocument();
    expect(screen.getByTestId('bun-cylinder-volume-25').textContent).toBe('70.0 ml');
    expect(screen.queryByTestId('fake-bun-3d-canvas')).not.toBeInTheDocument();
    expect(loader).not.toHaveBeenCalled();
  });

  it('chunk reject：回退原 DOM 并置会话失败标记，重挂载不再加载', async () => {
    stubWebGLAvailable();
    const loader = vi.fn(() => Promise.reject(new Error('chunk fetch failed')));
    __setBun3DLoaderForTests(loader);

    const first = render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    await flushLoader();
    expect(first.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'svg');
    expect(screen.getByTestId('bun-fermentation-result')).toBeInTheDocument();

    first.unmount();
    render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    await flushLoader();
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'svg');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('Canvas 渲染异常：错误边界统一回退且会话内不再重试', async () => {
    stubWebGLAvailable();
    const { FakeCanvas } = createFakeBun3DChunk();
    __setBun3DLoaderForTests(() => Promise.resolve({ default: () => <FakeCanvas throwOnRender /> }));

    const first = render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    await flushLoader();
    expect(first.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'svg');
    expect(screen.queryByTestId('fake-bun-3d-canvas')).not.toBeInTheDocument();

    first.unmount();
    render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    await flushLoader();
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'svg');
  });

  it('Canvas 上报 onFallback（如 context lost）：回退原 DOM 并保留会话标记', async () => {
    stubWebGLAvailable();
    let capturedOnFallback = null;
    const FallbackReporter = props => {
      capturedOnFallback = props.onFallback;
      return <div data-testid="fake-bun-3d-canvas" />;
    };
    __setBun3DLoaderForTests(() => Promise.resolve({ default: FallbackReporter }));

    render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    await flushLoader();
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', '3d');

    await act(async () => {
      capturedOnFallback(new Error('webglcontextlost'));
    });
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'svg');
    expect(screen.getByTestId('bun-fermentation-result')).toBeInTheDocument();
  });
});

describe('BunFermentation3DResult — 3D 装载与固定正面视角', () => {
  beforeEach(() => {
    __resetBun3DForTests();
    stubWebGLAvailable();
  });

  afterEach(() => {
    __resetBun3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('加载期间原 DOM 占位，chunk 就绪后切 3D 并卸载原 DOM，无视角控件', async () => {
    vi.useFakeTimers();
    const { FakeCanvas } = createFakeBun3DChunk();
    let resolveLoader;
    __setBun3DLoaderForTests(
      () => new Promise(resolve => { resolveLoader = resolve; })
    );

    render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'loading');
    expect(screen.getByTestId('bun-cylinder-dough-25')).toBeInTheDocument();
    // 冷加载契约：加载期间原 DOM 占位可见（不 aria-hidden）且不被遮挡，
    // loading 为非遮挡小徽标
    expect(document.querySelector('[data-bun-dom-fallback]')).not.toHaveAttribute('aria-hidden');
    expect(screen.getByRole('status')).toHaveTextContent('正在准备恒温实验室');

    await act(async () => {
      resolveLoader({ default: FakeCanvas });
      await Promise.resolve();
    });
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', '3d');
    // 3D 就绪后卸载原 DOM 结果，避免重复读数
    expect(document.querySelector('[data-bun-dom-fallback]')).not.toBeInTheDocument();
    expect(screen.queryByTestId('bun-fermentation-result')).not.toBeInTheDocument();
    expect(screen.queryByTestId('bun-cylinder-volume-25')).not.toBeInTheDocument();
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-fallback-armed', 'true');
    expect(canvas).toHaveAttribute('data-elevation', '0');
    expect(canvas).toHaveAttribute('data-bun-view-control');
    expect(screen.queryByRole('group', { name: '实验台视角控制' })).not.toBeInTheDocument();
    expect(screen.queryByRole('slider', { name: '调整实验台俯视角度' })).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe('BunFermentation3DResult — current/previous 驱动的连续膨胀', () => {
  beforeEach(() => {
    __resetBun3DForTests();
    stubWebGLAvailable();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    __resetBun3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const mount3D = async props => {
    const { FakeCanvas } = createFakeBun3DChunk();
    __setBun3DLoaderForTests(() => Promise.resolve({ default: FakeCanvas }));
    const view = render(
      <BunFermentation3DResult
        {...baseProps({
          current: null,
          cylinders: cylindersFor(1),
          startVolumes: startVolumesFor(1),
          ...props,
        })}
      />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    return view;
  };

  it('未运行保持零态；挂载后即可进入 3D 呈现', async () => {
    await mount3D();
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'idle');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas).toHaveAttribute('data-from-volume-25', '70');
    expect(canvas).toHaveAttribute('data-to-volume-25', '70');
    expect(readingValues()).toEqual(['70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml']);
  });

  it('current/previous 驱动：上一运行高度→目标高度连续膨胀，读数即时显示目标值', async () => {
    // 第 1 次 run：3 小时（25°C 105ml）；无上一运行 → 从初始 70ml 起膨胀
    const view = await mount3D();
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({
            current: runRecord('bun_fermentation_exp_run_1', 3),
            cylinders: cylindersFor(3),
            startVolumes: startVolumesFor(1),
          })}
        />
      );
    });
    let canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'bun_fermentation_exp_run_1');
    expect(canvas).toHaveAttribute('data-running', 'true');
    expect(canvas).toHaveAttribute('data-from-volume-25', '70');
    expect(canvas).toHaveAttribute('data-to-volume-25', '105');
    // 体积读数即时显示目标值（原面板语义）
    expect(canvas).toHaveAttribute('data-readout-volume-25', '105');
    expect(readingValues()).toEqual(['75.0 ml', '105.0 ml', '98.0 ml', '95.0 ml', '70.0 ml']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1499);
    });
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-running', 'true');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-running', 'false');

    // 第 2 次 run：5 小时（25°C 115ml）；起始高度=上一运行 105ml（连续）
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({
            current: runRecord('bun_fermentation_exp_run_2', 5),
            cylinders: cylindersFor(5),
            startVolumes: startVolumesFor(3),
          })}
        />
      );
    });
    canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'bun_fermentation_exp_run_2');
    expect(canvas).toHaveAttribute('data-running', 'true');
    expect(canvas).toHaveAttribute('data-from-volume-25', '105');
    expect(canvas).toHaveAttribute('data-to-volume-25', '115');
    expect(readingValues()).toEqual(['92.0 ml', '115.0 ml', '118.0 ml', '112.0 ml', '74.0 ml']);

    // 重置：current=null 回零（初始 70ml）
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({
            current: null,
            cylinders: cylindersFor(1),
            startVolumes: startVolumesFor(1),
          })}
        />
      );
    });
    canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'idle');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(readingValues()).toEqual(['70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml']);

    // 陈旧定时器不得再推进（reset 已取消膨胀时钟）
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(readingValues()).toEqual(['70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml']);
  });

  it('回退时清理膨胀时钟；回退后再运行不得启动不可见 timer', async () => {
    let reportFallback;
    const FallbackCanvas = props => {
      reportFallback = props.onFallback;
      return <div data-testid="fake-bun-3d-canvas" />;
    };
    __setBun3DLoaderForTests(() => Promise.resolve({ default: FallbackCanvas }));
    const view = render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({
            current: runRecord('bun_fermentation_exp_run_1', 3),
            cylinders: cylindersFor(3),
            startVolumes: startVolumesFor(1),
          })}
        />
      );
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    await act(async () => {
      reportFallback(new Error('webglcontextlost'));
    });
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'svg');
    expect(document.querySelector('[data-bun-dom-fallback]')).not.toHaveAttribute('aria-hidden');
    // 回退当刻：3D 膨胀时钟已被清理；剩余的是 DOM 回退按原 C7R8 契约
    // 重挂时的一次性 rAF（五个量筒各一个，用于起始高度→目标高度的
    // CSS 过渡起始态）。推进一帧后全部自清——不残留任何周期性 timer。
    await act(async () => {
      await vi.advanceTimersByTimeAsync(32);
    });
    expect(vi.getTimerCount()).toBe(0);

    // 回退后的新运行：固定 DOM 呈现（CSS 过渡），除自身一次性 rAF 外
    // 不再启动任何 3D 层 timer
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({
            current: runRecord('bun_fermentation_exp_run_2', 4),
            cylinders: cylindersFor(4),
            startVolumes: startVolumesFor(3),
          })}
        />
      );
    });
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', 'svg');
    expect(screen.getByTestId('bun-cylinder-dough-25')).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(32);
    });
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reduced-motion：直出终态高度，不启动时钟', async () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const view = await mount3D();
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({
            current: runRecord('bun_fermentation_exp_run_1', 3),
            cylinders: cylindersFor(3),
            startVolumes: startVolumesFor(1),
          })}
        />
      );
    });
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-reduced-motion', 'true');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas).toHaveAttribute('data-to-volume-25', '105');
    expect(readingValues()).toEqual(['75.0 ml', '105.0 ml', '98.0 ml', '95.0 ml', '70.0 ml']);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('BunFermentation3DResult — 冷加载接续（运行先于 chunk 就绪）', () => {
  beforeEach(() => {
    __resetBun3DForTests();
    stubWebGLAvailable();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    __resetBun3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const mountDeferred = () => {
    const { FakeCanvas } = createFakeBun3DChunk();
    let resolveLoader;
    __setBun3DLoaderForTests(
      () => new Promise(resolve => { resolveLoader = resolve; })
    );
    const view = render(
      <BunFermentation3DResult
        {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
      />
    );
    const resolve = async () => {
      await act(async () => {
        resolveLoader({ default: FakeCanvas });
        await Promise.resolve();
      });
    };
    return { view, resolve };
  };

  it('部分接续：chunk 晚到按剩余时间接续，settle 仍在原 1500ms 契约时刻', async () => {
    const { view, resolve } = mountDeferred();

    // 运行先发生（3 小时档）：加载期间原 DOM 可见并继续 CSS 过渡
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({ current: runRecord('bun_fermentation_exp_run_1', 3), cylinders: cylindersFor(3), startVolumes: startVolumesFor(1) })}
        />
      );
    });
    expect(screen.getByTestId('bun-cylinder-dough-25')).toBeInTheDocument();
    expect(document.querySelector('[data-bun-dom-fallback]')).not.toHaveAttribute('aria-hidden');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    await resolve();
    expect(screen.getByTestId('bun-fermentation-3d-result')).toHaveAttribute('data-bun-3d-state', '3d');

    // 时间锚=运行身份到达时刻（而非 chunk 就绪时刻）：已耗 ≥700ms
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
    const startedAt = Number(canvas.getAttribute('data-animation-started-at'));
    expect(Number.isFinite(startedAt)).toBe(true);
    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(699);
    expect(canvas).toHaveAttribute('data-running', 'true');
    expect(canvas).toHaveAttribute('data-from-volume-25', '70');
    expect(canvas).toHaveAttribute('data-to-volume-25', '105');
    expect(canvas).toHaveAttribute('data-readout-volume-25', '105');

    // 剩余 800ms：settle 落在运行开始后整 1500ms（不推迟 D）
    await act(async () => {
      await vi.advanceTimersByTimeAsync(799);
    });
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-running', 'true');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-running', 'false');
  });

  it('加载超过总时长：chunk 就绪即直达终态高度，不启动时钟', async () => {
    const { view, resolve } = mountDeferred();
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({ current: runRecord('bun_fermentation_exp_run_1', 3), cylinders: cylindersFor(3), startVolumes: startVolumesFor(1) })}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    await resolve();
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas).toHaveAttribute('data-to-volume-25', '105');
    expect(readingValues()).toEqual(['75.0 ml', '105.0 ml', '98.0 ml', '95.0 ml', '70.0 ml']);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('连续运行不串 key：新 expRunId 接管时间轴，旧运行不残留', async () => {
    const { view, resolve } = mountDeferred();
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({ current: runRecord('bun_fermentation_exp_run_1', 3), cylinders: cylindersFor(3), startVolumes: startVolumesFor(1) })}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    await resolve();
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-run-key', 'bun_fermentation_exp_run_1');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400); // t=500：run1 膨胀中
    });
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-running', 'true');

    // 第 2 次 run（5 小时档，起始=run1 的 105ml）：新身份立即接管并从
    // 自身锚点重新计时
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({ current: runRecord('bun_fermentation_exp_run_2', 5), cylinders: cylindersFor(5), startVolumes: startVolumesFor(3) })}
        />
      );
    });
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'bun_fermentation_exp_run_2');
    expect(canvas).toHaveAttribute('data-running', 'true');
    expect(canvas).toHaveAttribute('data-from-volume-25', '105');
    expect(canvas).toHaveAttribute('data-to-volume-25', '115');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1499);
    });
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-run-key', 'bun_fermentation_exp_run_2');
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-running', 'true');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-run-key', 'bun_fermentation_exp_run_2');
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-running', 'false');
  });

  it('加载期间重置：chunk 就绪后直接零态，无残留时钟', async () => {
    const { view, resolve } = mountDeferred();
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({ current: runRecord('bun_fermentation_exp_run_1', 3), cylinders: cylindersFor(3), startVolumes: startVolumesFor(1) })}
        />
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    await act(async () => {
      view.rerender(
        <BunFermentation3DResult
          {...baseProps({ current: null, cylinders: cylindersFor(1), startVolumes: startVolumesFor(1) })}
        />
      );
    });
    // 重置后加载中的 DOM 回零态（初始 70ml）
    expect(screen.getByTestId('bun-cylinder-volume-25').textContent).toBe('70.0 ml');

    await resolve();
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
    expect(canvas).toHaveAttribute('data-run-key', 'idle');
    expect(canvas).toHaveAttribute('data-running', 'false');
    expect(canvas.getAttribute('data-animation-started-at')).toBe('');
    expect(readingValues()).toEqual(['70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml', '70.0 ml']);
    expect(vi.getTimerCount()).toBe(0);
  });
});
