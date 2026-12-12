import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AssemblyPageProvider } from '@shared/assembly/runtime/AssemblyPageProvider';
import { createPageTraceLogger, type TraceOperationDraft } from '@shared/services/submission/trace';
import ShortExperimentPanel from './ShortExperimentPanel';
import ExperimentInstructions from './ExperimentInstructions';
import type { ExperimentSnapshot, ShortExperiment, WebGLSceneProps } from './types';

const instance = {
  instanceId: 'lab',
  componentId: 'hci.experiment.simulation',
  fieldId: 'captures',
};

function experiment(overrides: Partial<ShortExperiment> = {}): ShortExperiment {
  return {
    modelId: 'drone',
    modelVersion: '1.0.0',
    durationMs: 0,
    runLabel: '拍照',
    parameters: [
      {
        id: 'height',
        label: '高度',
        unit: '米',
        values: [100, 200, 300],
        initial: 0,
        control: 'buttons',
      },
      {
        id: 'focus',
        label: '焦距',
        unit: '毫米',
        values: [8, 24, 50],
        initial: 24,
        control: 'buttons',
      },
    ],
    compute: ({ height }) => ({ gsd: height / 100 }),
    canRun: ({ height }) => height > 0,
    allowResetWhileRunning: false,
    carryObservation: true,
    Svg: ({ running, progress }) => (
      <svg data-testid="flat" data-running={running} data-progress={progress} />
    ),
    loadScene: vi.fn(async () => ({ default: () => <canvas /> })),
    renderReading: ({ result }) => (result ? result.gsd.toFixed(2) : '未测量'),
    history: () => null,
    ...overrides,
  };
}

it('操作说明按步骤展示控件样例，航拍照片中的动词不重复渲染，阅读不产生操作', () => {
  const { container } = render(
    <ExperimentInstructions
      model={experiment()}
      tutorial
      text="请进行模拟实验。选择100米，调整镜头焦距，单击“拍照”拍摄航拍照片。单击“重置”可重新开始。"
    />
  );
  expect(container.querySelectorAll('li')).toHaveLength(3);
  expect(container.querySelectorAll('[data-example=run]')).toHaveLength(1);
  expect(container.querySelectorAll('button, [role=button], [tabindex]')).toHaveLength(0);
  expect(Array.from(container.querySelectorAll('[data-example]'), el => el.textContent))
    .toEqual(['100 米', '拍照', '重置']);
  expect(container.textContent).toContain('拍摄航拍照片');
  cleanup();
});

function mount(model: ShortExperiment, initial?: ExperimentSnapshot) {
  const operations: TraceOperationDraft[] = [];
  const snapshots: ExperimentSnapshot[] = [];
  const values: unknown[] = [];
  function page(pageId: string, seed?: ExperimentSnapshot) {
    const traceLogger = createPageTraceLogger({
      pageNumber: '1.04',
      page: {
        standardPageId: pageId,
        legacyPageId: pageId,
        pageIndex: 4,
        pageType: 'D1_SIMULATION_ONLY',
        lifecycleMode: 'l2-trace',
        requiredFields: [],
      },
      logOperation: operation => operations.push(operation),
    });
    return (
      <AssemblyPageProvider
        traceLogger={traceLogger}
        pageNumber="1.04"
        pageDeclaration={{
          pageId,
          pageType: 'D1_SIMULATION_ONLY',
          order: 4,
          title: '实验',
          instances: [instance],
          facts: [],
        }}
        onValueChange={(_, value) => values.push(value)}
      >
        <ShortExperimentPanel
          instance={instance}
          model={model}
          initial={seed}
          onSnapshot={snapshot => snapshots.push(snapshot)}
        />
      </AssemblyPageProvider>
    );
  }
  const view = render(page('first', initial), { wrapper: React.StrictMode });
  return {
    operations,
    values,
    latest: () => snapshots.at(-1)!,
    move: (seed?: ExperimentSnapshot) => view.rerender(page('second', seed)),
    unmount: view.unmount,
  };
}

const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.history.replaceState(null, '', '/');
});

it('地面可调焦但不能拍照，重复操作不多记，重置保留有效次数及完整的采集快照', async () => {
  const { latest, operations, values } = mount(experiment());
  await settle();
  expect(operations).toEqual([]);
  expect(button('拍照')).toBeDisabled();
  click('8 毫米');
  click('24 毫米');
  click('100 米');
  click('100 米');
  click('拍照');
  click('拍照');
  expect(screen.getByText('1.00')).toBeInTheDocument();
  expect(latest().busy).toBe(false);
  expect(latest().runs).toHaveLength(1);
  expect(values.at(-1)).toEqual(latest());
  expect(operations.map(op => op.eventType)).toEqual([
    'SET_EXP_PARAM',
    'SET_EXP_PARAM',
    'SET_EXP_PARAM',
    'EXECUTE_EXP',
  ]);
  expect(operations[2].value).toMatchObject({
    param_id: 'height',
    value_before: 0,
    value_after: 100,
  });
  expect(operations[3].value).toMatchObject({
    exp_run_id: latest().current?.expRunId,
    metadata: {
      source_instance_id: 'lab',
      actor: 'student',
      run_seq: 1,
      param_snapshot: { height: 100, focus: 24 },
      result_snapshot: { gsd: 1 },
    },
  });
  click('200 米');
  expect(screen.getByText('未测量')).toBeInTheDocument();
  click('重置');
  expect(latest()).toMatchObject({
    params: { height: 0, focus: 24 },
    current: null,
    resetCount: 1,
  });
  expect(latest().runs).toHaveLength(1);
  expect(operations.at(-1)?.value.metadata).toMatchObject({
    param_snapshot_before_reset: { height: 200, focus: 24 },
    reset_count: 1,
  });
});
it('忙碌中的草稿恢复后不自行完成或重新拍照，只继承本页次数；切到下一页只显示承接的结果', async () => {
  const params = { height: 100, focus: 24 };
  const run = {
    params,
    result: { gsd: 1 },
    runIndex: 1,
    expRunId: 'lab_exp_run_1',
    timestamp: '2026-12-12 12:02:02',
  };
  const { operations, latest, move } = mount(experiment(), {
    params,
    runs: [run],
    current: run,
    resetCount: 2,
    busy: true,
  });
  await settle();
  advance(5000);
  expect(operations).toEqual([]);
  expect(latest().busy).toBe(false);
  expect(screen.getByTestId('flat')).toHaveAttribute('data-running', 'false');
  click('拍照');
  expect(latest().current?.runIndex).toBe(2);
  expect(operations[0].value).toMatchObject({
    exp_run_id: 'lab_exp_run_2',
    metadata: { run_seq: 2 },
  });
  click('重置');
  expect(operations[1].value.metadata).toMatchObject({ reset_count: 3 });
  move({ params, runs: [], current: run, resetCount: 0, busy: false });
  await settle();
  expect(latest().runs).toHaveLength(0);
  expect(screen.getByText('1.00')).toBeInTheDocument();
  expect(screen.getByText('上次实验读数')).toBeInTheDocument();
  click('拍照');
  expect(screen.queryByText('上次实验读数')).toBeNull();
  expect(operations[2].value.metadata).toMatchObject({ run_seq: 1 });
  expect(operations[2].value.page_id).toBe('second');
});
it('运行 3.5 秒才记录并公布结果，期间禁止重置和调参，真实零读数能显示，换页取消旧任务', async () => {
  const model = experiment({ durationMs: 3500, compute: vi.fn(() => ({ gsd: 0 })) });
  const { latest, operations, move } = mount(model);
  await settle();
  click('100 米');
  click('拍照');
  expect(latest().busy).toBe(true);
  expect(button('重置')).toBeDisabled();
  expect(button('200 米')).toBeDisabled();
  expect(button('拍照')).toBeDisabled();
  advance(1500);
  expect(Number(screen.getByTestId('flat').dataset.progress)).toBeCloseTo(0.43, 1);
  advance(1999);
  expect(model.compute).not.toHaveBeenCalled();
  expect(screen.getByText('未测量')).toBeInTheDocument();
  advance(1);
  expect(screen.getByText('0.00')).toBeInTheDocument();
  expect(latest().runs).toHaveLength(1);
  expect(latest().busy).toBe(false);
  click('拍照');
  move();
  await settle();
  advance(4000);
  expect(latest().runs).toHaveLength(0);
  expect(model.compute).toHaveBeenCalledTimes(1);
  expect(operations.map(op => op.eventType)).toEqual(['SET_EXP_PARAM', 'EXECUTE_EXP']);
});

it('步进经过有效档位，起点不可跑，采样中可重置取消，旧结果不会覆盖新测量', async () => {
  const model = experiment({
    durationMs: 2000,
    allowResetWhileRunning: true,
    parameters: [
      {
        id: 'height',
        label: '高度',
        unit: '厘米',
        initial: 0,
        values: [20, 50, 100],
        control: 'stepper',
      },
    ],
  });
  const { operations, latest } = mount(model);
  await settle();
  expect(button('拍照')).toBeDisabled();
  expect(button('减少高度')).toBeDisabled();
  click('增加高度');
  expect(latest().params.height).toBe(20);
  click('增加高度');
  expect(latest().params.height).toBe(50);
  click('拍照');
  advance(1500);
  expect(button('增加高度')).toBeDisabled();
  click('重置');
  expect(latest()).toMatchObject({ busy: false, params: { height: 0 }, runs: [] });
  click('增加高度');
  click('拍照');
  advance(500);
  expect(latest()).toMatchObject({ busy: true, current: null });
  advance(1500);
  expect(latest().current?.params).toEqual({ height: 20 });
  expect(operations.filter(op => op.eventType === 'EXECUTE_EXP')).toHaveLength(1);
  click('增加高度');
  click('增加高度');
  expect(button('增加高度')).toBeDisabled();
  click('减少高度');
  expect(latest().params.height).toBe(50);
});

it('拍照立即出读数，只触发一次短暂取景效果', async () => {
  const { latest } = mount(experiment());
  await settle();
  click('100 米');
  click('拍照');
  expect(latest().busy).toBe(false);
  expect(screen.getByTestId('flat')).toHaveAttribute('data-running', 'true');
  advance(400);
  click('拍照');
  advance(110);
  expect(screen.getByTestId('flat')).toHaveAttribute('data-running', 'false');
  expect(latest().runs).toHaveLength(1);
});
function webgl2() {
  const loseContext = vi.fn();
  const context = { isContextLost: () => false, getExtension: () => ({ loseContext }) };
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(id =>
    id === 'webgl2' ? (context as unknown as WebGL2RenderingContext) : null
  );
  return loseContext;
}

const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

it('只预检 WebGL2，创建失败时直接保留可操作 SVG，不请求三维资源', async () => {
  const model = experiment();
  mount(model);
  await settle();
  expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledWith('webgl2');
  expect(model.loadScene).not.toHaveBeenCalled();
  expect(screen.getByTestId('flat')).toBeVisible();
  click('100 米');
  click('拍照');
  expect(screen.getByText('1.00')).toBeVisible();
});

it('等待首帧，拍照后丢失上下文可保留焦点、读数及次数，同模块换页不重试', async () => {
  const release = webgl2();
  let ready!: () => void;
  const model = experiment({
    loadScene: vi.fn(async () => ({
      default: ({ onReady }: WebGLSceneProps) => {
        ready = onReady;
        return <canvas data-testid="scene" />;
      },
    })),
  });
  const { latest, operations, move } = mount(model);
  await settle();
  expect(release).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('flat')).toBeVisible();
  expect(screen.getByTestId('scene')).not.toBeVisible();
  act(() => ready());
  expect(screen.getByTestId('scene')).toBeVisible();
  expect(screen.queryByTestId('flat')).toBeNull();
  click('100 米');
  button('拍照').focus();
  click('拍照');
  fireEvent(screen.getByTestId('scene'), new Event('webglcontextlost'));
  expect(button('拍照')).toHaveFocus();
  expect(screen.queryByTestId('scene')).toBeNull();
  expect(screen.getByTestId('flat')).toBeVisible();
  expect(screen.getByText('1.00')).toBeVisible();
  expect(latest().runs).toHaveLength(1);
  expect(operations.map(op => op.eventType)).toEqual(['SET_EXP_PARAM', 'EXECUTE_EXP']);
  move();
  await settle();
  expect(model.loadScene).toHaveBeenCalledTimes(1);
});

it('学生已开始时等待本次结束才升级，下一次实验中途降级不重启时钟', async () => {
  webgl2();
  let ready!: () => void;
  let fail!: () => void;
  const model = experiment({
    durationMs: 3500,
    loadScene: async () => ({
      default: ({ onReady, onFallback }) => {
        ready = onReady;
        fail = onFallback;
        return <canvas data-testid="scene" />;
      },
    }),
  });
  const { operations, latest } = mount(model);
  await settle();
  click('100 米');
  click('拍照');
  await settle();
  act(() => ready());
  advance(3499);
  expect(screen.getByTestId('flat')).toBeVisible();
  advance(1);
  expect(screen.getByTestId('scene')).toBeVisible();
  click('拍照');
  advance(1500);
  act(() => fail());
  expect(Number(screen.getByTestId('flat').dataset.progress)).toBeCloseTo(0.43, 1);
  advance(1999);
  expect(latest().busy).toBe(true);
  advance(1);
  expect(latest().busy).toBe(false);
  expect(operations.filter(o => o.eventType === 'EXECUTE_EXP')).toHaveLength(2);
});
it('DEV 强制平面时不探测、不下载，低动态效果下立即显示读数', async () => {
  webgl2();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  window.history.replaceState(null, '', '?short3d=off');
  const model = experiment();
  mount(model);
  await settle();
  expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
  expect(model.loadScene).not.toHaveBeenCalled();
  click('100 米');
  click('拍照');
  expect(screen.getByTestId('flat')).toHaveAttribute('data-running', 'false');
  expect(screen.getByText('1.00')).toBeVisible();
});

it.each(['加载拒绝', '预检抛错', '首帧超时', '下载超时', '场景抛错'])(
  '%s 只影响本模块，不会让迟到回调切回 3D',
  async reason => {
    webgl2();
    let late = () => {};
    if (reason === '预检抛错') {
      vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementationOnce(() => {
        throw Error('context');
      });
    }
    const preventKnownError = (event: ErrorEvent) => {
      if (event.error?.message === 'render') event.preventDefault();
    };
    if (reason === '场景抛错') {
      window.addEventListener('error', preventKnownError);
      vi.spyOn(console, 'error').mockImplementation(() => {});
    }
    const model = experiment({
      loadScene: async () => {
        if (reason === '加载拒绝') throw Error('offline');
        if (reason === '下载超时')
          await new Promise<void>(resolve => {
            late = resolve;
          });
        return {
          default: ({ onReady }) => {
            if (reason === '场景抛错') throw Error('render');
            late = onReady;
            return <canvas data-testid="scene" />;
          },
        };
      },
    });
    const { unmount, operations } = mount(model);
    await settle();
    window.removeEventListener('error', preventKnownError);
    advance(9000);
    act(() => late());
    await settle();
    expect(screen.getByTestId('flat')).toBeVisible();
    expect(screen.queryByTestId('scene')).toBeNull();
    expect(operations).toEqual([]);
    unmount();
    mount(experiment());
    await settle();
    expect(document.querySelector('canvas')).toBeInTheDocument();
  }
);

it('旧页回调失效，不触发新页降级；卸载后所有实例计时器停止', async () => {
  webgl2();
  const callbacks: Array<() => void> = [];
  const model = experiment({
    durationMs: 3500,
    loadScene: async () => ({
      default: ({ onFallback }) => {
        callbacks.push(onFallback);
        return <canvas data-testid="scene" />;
      },
    }),
  });
  const { move, unmount } = mount(model);
  await settle();
  const failFirst = callbacks[0];
  move();
  await settle();
  act(() => failFirst());
  expect(screen.getByTestId('scene')).toBeInTheDocument();
  click('100 米');
  click('拍照');
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it('连续步进只使用已有档位，后台暂停动画但按时完成计时', async () => {
  const model = experiment({
    durationMs: 2000,
    parameters: [
      {
        id: 'height',
        label: '观测高度',
        unit: '厘米',
        values: [20, 50, 100],
        initial: 0,
        control: 'stepper',
      },
    ],
  });
  const { operations, latest } = mount(model);
  await settle();
  expect(screen.getByText(/请先设置观测高度/)).toBeInTheDocument();
  const up = button('增加观测高度');
  act(() => {
    up.click();
    up.click();
  });
  expect(latest().params).toEqual({ height: 50 });
  expect(operations.at(-1)?.value).toMatchObject({ value_before: 20, value_after: 50 });
  click('拍照');
  advance(400);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  fireEvent(document, new Event('visibilitychange'));
  const before = screen.getByTestId('flat').dataset.progress;
  advance(1200);
  expect(screen.getByTestId('flat').dataset.progress).toBe(before);
  hidden.mockReturnValue(false);
  fireEvent(document, new Event('visibilitychange'));
  expect(Number(screen.getByTestId('flat').dataset.progress)).toBeCloseTo(0.8, 1);
  advance(400);
  expect(latest().runs).toHaveLength(1);
  expect(screen.getByText('1')).toBeVisible();
});

it('部署关闭三维时跳过上下文探测和场景加载', async () => {
  vi.stubEnv('VITE_SHORT_INQUIRY_3D', 'off');
  const model = experiment();
  mount(model);
  await settle();
  expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
  expect(model.loadScene).not.toHaveBeenCalled();
});
