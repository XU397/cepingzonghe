import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  G7HoneyViscosityProvider,
  useG7HoneyViscosityContext,
} from '../context/G7HoneyViscosityContext';
import Page09HoneySimulationExplore from '../pages/Page09HoneySimulationExplore';
import {
  __resetHoney3DForTests,
  __setHoney3DLoaderForTests,
} from '../components/HoneyViscosity3DResult';
import { createFakeHoney3DChunk } from '../components/__tests__/fakeHoney3DChunk';

/**
 * 蜂蜜正式 3D 的落球锁回归（形态承接 banana 3D 集成票）：
 * - 锁窗时长=该次运行最长下落时间（不延长）；重置不豁免（蜂蜜原语义）；
 * - 初始为正面视角，画布拖拽和视图切换不采集；
 * - 锁窗内实验控件（温度/计时/重置）依旧被拦截，动画结束恢复操作。
 */

const stubWebGLAvailable = () => {
  vi.stubGlobal('WebGL2RenderingContext', class WebGL2RenderingContextStub {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() =>
    // jsdom 无 WebGL：仅探测真值（同步预检只看返回是否为真）
    ({}) as unknown as CanvasRenderingContext2D
  );
};

const CaptureOperations: React.FC<{
  onOperation: (_op: unknown) => void;
  children: React.ReactNode;
}> = ({ onOperation, children }) => {
  const { registerTraceOperationObserver } = useG7HoneyViscosityContext();
  React.useEffect(
    () => registerTraceOperationObserver(op => onOperation(op)),
    [registerTraceOperationObserver, onOperation]
  );
  return <>{children}</>;
};

describe('experiment fall lock：正面起始的 3D 回归', () => {
  beforeEach(() => {
    __resetHoney3DForTests();
    stubWebGLAvailable();
    const { FakeCanvas } = createFakeHoney3DChunk();
    const fakeLoader = (() =>
      Promise.resolve({ default: FakeCanvas })) as unknown as Parameters<
      typeof __setHoney3DLoaderForTests
    >[0];
    __setHoney3DLoaderForTests(fakeLoader);
  });

  afterEach(() => {
    __resetHoney3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('3D 初始正面，无俯视滑杆；锁窗内画布可拖拽且不采集，实验控件仍被拦，动画结束恢复', async () => {
    vi.useFakeTimers();
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G7HoneyViscosityProvider
        initialPageId="honey_simulation_explore"
        initialFlowContext={{ flowId: 'flow_view_lock', submoduleId: 'g7-honey-viscosity-experiment', stepIndex: 0 }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page09HoneySimulationExplore />
        </CaptureOperations>
      </G7HoneyViscosityProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    const increase = screen.getByRole('button', { name: '增加温度' });
    const run = screen.getByRole('button', { name: '计时开始' });
    expect(screen.queryByRole('group', { name: '实验装置视角控制' })).not.toBeInTheDocument();
    expect(screen.queryByRole('slider', { name: '调整实验装置俯视角度' })).not.toBeInTheDocument();
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute('data-elevation', '0');

    act(() => {
      fireEvent.click(increase); // SET 25→30
    });
    act(() => {
      fireEvent.click(run); // EXECUTE 30℃ → 锁窗=最长 8.6s
    });
    expect(readOperations.filter(op => op.eventType === 'EXECUTE_EXP')).toHaveLength(1);

    // 锁窗内画布拖拽事件到达 3D 控件，且不产生任何采集事件
    const canvas = screen.getByTestId('fake-honey-3d-canvas');
    const viewEvents: Array<{ defaultPrevented: boolean }> = [];
    canvas.addEventListener('pointerdown', event => {
      viewEvents.push({ defaultPrevented: event.defaultPrevented });
    });
    const operationCount = readOperations.length;
    act(() => {
      fireEvent.pointerDown(canvas);
    });
    expect(viewEvents).toEqual([{ defaultPrevented: false }]);
    expect(readOperations).toHaveLength(operationCount);

    // 锁窗内实验控件事件仍被捕获拦截（未到达控件本身）
    const runEvents: Array<{ defaultPrevented: boolean }> = [];
    run.addEventListener('pointerdown', event => {
      runEvents.push({ defaultPrevented: event.defaultPrevented });
    });
    act(() => {
      fireEvent.pointerDown(run);
    });
    expect(runEvents).toHaveLength(0);

    // 锁窗内重置同样被拦（蜂蜜原面板无重置豁免）
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    expect(readOperations.filter(op => op.eventType === 'RESET_EXP')).toHaveLength(0);

    // 动画结束（8.6s 后）恢复操作
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8700);
    });
    expect(document.querySelector('[data-honey-experiment-runlock="open"]')).not.toBeNull();
    act(() => {
      fireEvent.click(increase); // SET 30→35
    });
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(2);
  });

  it('SVG 路径（无 WebGL）不渲染视角控件，锁窗行为与既有契约一致', async () => {
    vi.useFakeTimers();
    __resetHoney3DForTests();
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G7HoneyViscosityProvider
        initialPageId="honey_simulation_explore"
        initialFlowContext={{ flowId: 'flow_svg_lock', submoduleId: 'g7-honey-viscosity-experiment', stepIndex: 0 }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page09HoneySimulationExplore />
        </CaptureOperations>
      </G7HoneyViscosityProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.queryByRole('group', { name: '实验装置视角控制' })).not.toBeInTheDocument();
    expect(screen.getByTestId('honey-viscosity-result')).toBeInTheDocument();
    expect(screen.getByTestId('honey-beaker-time-15').textContent).toBe('0.0');

    const increase = screen.getByRole('button', { name: '增加温度' });
    const run = screen.getByRole('button', { name: '计时开始' });
    act(() => {
      fireEvent.click(increase);
    });
    act(() => {
      fireEvent.click(run);
    });
    act(() => {
      fireEvent.click(run); // 锁窗内被拦
    });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '重置' })); // 锁窗内被拦
    });
    expect(readOperations.filter(op => op.eventType === 'EXECUTE_EXP')).toHaveLength(1);
    expect(readOperations.filter(op => op.eventType === 'RESET_EXP')).toHaveLength(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8700);
    });
    act(() => {
      fireEvent.click(increase);
    });
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(2);
  });

  it('切换视图、回到正面和慢放不产生额外轨迹，保留本次实验快照', async () => {
    vi.useFakeTimers();
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G7HoneyViscosityProvider
        initialPageId="honey_simulation_explore"
        initialFlowContext={{
          flowId: 'flow_view_lock',
          submoduleId: 'g7-honey-viscosity-experiment',
          stepIndex: 0,
        }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page09HoneySimulationExplore />
        </CaptureOperations>
      </G7HoneyViscosityProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    click('增加温度');
    click('计时开始');
    const before = readOperations.length;
    const region = document.querySelector('[data-rotate="true"]')!;
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    click('回到正面');
    click('2D 平面');
    expect(document.querySelectorAll('[data-sample] svg')).toHaveLength(4);
    fireEvent.click(document.querySelector('[data-sample]')!);
    expect(document.querySelectorAll('[data-sample]')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: '查看全部' })).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8600);
    });
    click('3D 立体');
    click('慢放回看');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    click('结束回看');
    expect(screen.getByTestId('fake-honey-3d-canvas')).toHaveAttribute(
      'data-readout-revealed',
      'true'
    );
    expect(readOperations).toHaveLength(before);
    const runs = readOperations.filter(op => op.eventType === 'EXECUTE_EXP');
    expect(runs).toHaveLength(1);
    expect(runs[0].value).toMatchObject({
      exp_run_id: 'honey_viscosity_exp_run_1',
      metadata: {
        actor: 'student',
        source_instance_id: 'honey_viscosity',
        run_seq: 1,
        param_snapshot: { 温度: 30 },
        result_snapshot: { temperature: 30, fall_times: [8.6, 3.1, 1.6, 1.1] },
      },
    });
    click('重置');
    expect(readOperations.filter(op => op.eventType === 'RESET_EXP')).toHaveLength(1);
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(1);
  });
});
