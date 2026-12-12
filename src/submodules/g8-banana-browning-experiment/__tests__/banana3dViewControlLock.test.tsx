import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  G8BananaBrowningProvider,
  useG8BananaBrowningContext,
} from '../context/G8BananaBrowningContext';
import Page10SimulationQuestion1 from '../pages/Page10SimulationQuestion1';
import {
  __resetBanana3DForTests,
  __setBanana3DLoaderForTests,
} from '../components/BananaBrowning3DResult';
import * as geometry from '../components/banana3d/banana3dGeometry';
import { createFakeBanana3DChunk } from '../components/__tests__/fakeBanana3DChunk';

/**
 * C2R1-F5 正式 3D 的运行锁回归：
 * - 1200ms 运行锁机制不变（时长不延长；重置豁免保留）；
 * - 初始为正面视角，画布拖拽和视图切换不采集；
 * - 锁窗内实验控件（参数/运行）依旧被拦截，解锁后参数交互恢复。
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
  const { registerTraceOperationObserver } = useG8BananaBrowningContext();
  React.useEffect(
    () => registerTraceOperationObserver(op => onOperation(op)),
    [registerTraceOperationObserver, onOperation]
  );
  return <>{children}</>;
};

describe('experiment run lock：正面起始的 3D 回归', () => {
  beforeEach(() => {
    __resetBanana3DForTests();
    stubWebGLAvailable();
    const { FakeCanvas } = createFakeBanana3DChunk();
    const fakeLoader = (() =>
      Promise.resolve({ default: FakeCanvas, ...geometry })) as unknown as Parameters<
      typeof __setBanana3DLoaderForTests
    >[0];
    __setBanana3DLoaderForTests(fakeLoader);
  });

  afterEach(() => {
    __resetBanana3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('3D 初始正面，无俯视滑杆；锁窗内再次运行被拦截，解锁后参数恢复', async () => {
    vi.useFakeTimers();
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G8BananaBrowningProvider
        initialPageId="simulation_question_1"
        initialFlowContext={{ flowId: 'flow_view_lock', submoduleId: 'g8-banana-browning-experiment', stepIndex: 0 }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page10SimulationQuestion1 />
        </CaptureOperations>
      </G8BananaBrowningProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    const increment = screen.getByRole('button', { name: '增加储存天数' });
    const run = screen.getByRole('button', { name: '开始实验' });
    expect(screen.queryByRole('group', { name: '实验装置视角控制' })).not.toBeInTheDocument();
    expect(screen.queryByRole('slider', { name: '调整实验装置俯视角度' })).not.toBeInTheDocument();
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-elevation', '0');

    act(() => {
      fireEvent.click(increment); // SET 0→3
    });
    act(() => {
      fireEvent.click(run); // EXECUTE day3 → 1200ms 锁窗开启
    });
    expect(readOperations.filter(op => op.eventType === 'EXECUTE_EXP')).toHaveLength(1);

    // 锁窗内画布拖拽事件到达 3D 控件，且不产生任何采集事件。
    const canvas = screen.getByTestId('fake-banana-3d-canvas');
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

    act(() => {
      fireEvent.click(run);
    });
    expect(readOperations.filter(op => op.eventType === 'EXECUTE_EXP')).toHaveLength(1);

    // 解锁后参数交互恢复
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1300);
    });
    act(() => {
      fireEvent.click(increment); // SET 3→6
    });
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(2);
  });

  it('SVG 路径（无 WebGL）不渲染视角控件，锁窗行为与既有契约一致', async () => {
    vi.useFakeTimers();
    __resetBanana3DForTests();
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G8BananaBrowningProvider
        initialPageId="simulation_question_1"
        initialFlowContext={{ flowId: 'flow_svg_lock', submoduleId: 'g8-banana-browning-experiment', stepIndex: 0 }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page10SimulationQuestion1 />
        </CaptureOperations>
      </G8BananaBrowningProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.queryByRole('group', { name: '实验装置视角控制' })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: '海南2℃香蕉黑变比例0%' })).toBeInTheDocument();

    const increment = screen.getByRole('button', { name: '增加储存天数' });
    const run = screen.getByRole('button', { name: '开始实验' });
    act(() => {
      fireEvent.click(increment);
    });
    act(() => {
      fireEvent.click(run);
    });
    act(() => {
      fireEvent.click(run); // 锁窗内被拦截
    });
    expect(readOperations.filter(op => op.eventType === 'EXECUTE_EXP')).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1300);
    });
    act(() => {
      fireEvent.click(increment);
    });
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(2);
  });

  it('切换视图、回到正面和回看照片不产生额外轨迹，保留本次实验快照', async () => {
    vi.useFakeTimers();
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G8BananaBrowningProvider
        initialPageId="simulation_question_1"
        initialFlowContext={{
          flowId: 'flow_view_lock',
          submoduleId: 'g8-banana-browning-experiment',
          stepIndex: 0,
        }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page10SimulationQuestion1 />
        </CaptureOperations>
      </G8BananaBrowningProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    click('增加储存天数');
    click('开始实验');
    const before = readOperations.length;
    const region = document.querySelector('[data-rotate="true"]')!;
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    click('回到正面');
    click('2D 平面');
    expect(document.querySelectorAll('[data-sample] svg')).toHaveLength(6);
    fireEvent.click(document.querySelector('[data-sample]')!);
    expect(document.querySelectorAll('[data-sample]')).toHaveLength(6);
    expect(screen.queryByRole('button', { name: '查看全部' })).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    click('3D 立体');
    click('回看第 0 天');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '0');
    click('回看第 3 天');
    expect(screen.getByTestId('fake-banana-3d-canvas')).toHaveAttribute('data-scene-day', '3');
    expect(readOperations).toHaveLength(before);
    const runs = readOperations.filter(op => op.eventType === 'EXECUTE_EXP');
    expect(runs).toHaveLength(1);
    expect(runs[0].value).toMatchObject({
      exp_run_id: 'banana_browning_exp_run_1',
      metadata: {
        actor: 'student',
        source_instance_id: 'banana_browning',
        run_seq: 1,
        param_snapshot: { days: 3 },
        result_snapshot: { day: 3 },
      },
    });
    click('重置');
    expect(readOperations.filter(op => op.eventType === 'RESET_EXP')).toHaveLength(1);
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(1);
  });
});
