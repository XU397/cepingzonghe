import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { G7BunProvider, useG7BunContext } from '../context/G7BunContext';
import Page09SimulationExplore from '../pages/Page09SimulationExplore';
import {
  __resetBun3DForTests,
  __setBun3DLoaderForTests,
} from '../components/BunFermentation3DResult';
import { createFakeBun3DChunk } from '../components/__tests__/fakeBun3DChunk';

/**
 * 蒸馒头正式 3D 的运行锁回归（形态承接 banana/honey 3D 集成票）：
 * - 1500ms 动画锁窗机制不变（时长不延长）；重置不豁免（原 isTiming 语义）；
 * - 正式结果区无视角按钮栏，初始为正面视角，画布拖拽不采集；
 * - 锁窗内实验控件（时长/计时/重置）依旧被拦截，动画结束恢复操作。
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
  const { registerTraceOperationObserver } = useG7BunContext();
  React.useEffect(
    () => registerTraceOperationObserver(op => onOperation(op)),
    [registerTraceOperationObserver, onOperation]
  );
  return <>{children}</>;
};

describe('experiment run lock：固定正面 3D 回归', () => {
  beforeEach(() => {
    __resetBun3DForTests();
    stubWebGLAvailable();
    const { FakeCanvas } = createFakeBun3DChunk();
    const fakeLoader = (() =>
      Promise.resolve({ default: FakeCanvas })) as unknown as Parameters<
      typeof __setBun3DLoaderForTests
    >[0];
    __setBun3DLoaderForTests(fakeLoader);
  });

  afterEach(() => {
    __resetBun3DForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('正式 3D 无视角控件；锁窗内画布可拖拽且不采集，实验控件仍被拦，动画结束恢复', async () => {
    vi.useFakeTimers();
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G7BunProvider
        initialPageId="Page_09_Simulation_Explore"
        initialFlowContext={{ flowId: 'flow_view_lock', submoduleId: 'g7-experiment', stepIndex: 0 }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page09SimulationExplore />
        </CaptureOperations>
      </G7BunProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    const increase = screen.getByRole('button', { name: '增加发酵时长' });
    const run = screen.getByRole('button', { name: '计时开始' });
    expect(screen.queryByRole('group', { name: '实验台视角控制' })).not.toBeInTheDocument();
    expect(screen.queryByRole('slider', { name: '调整实验台俯视角度' })).not.toBeInTheDocument();
    expect(screen.getByTestId('fake-bun-3d-canvas')).toHaveAttribute('data-elevation', '0');

    act(() => {
      fireEvent.click(increase); // SET 1→2 小时
    });
    act(() => {
      fireEvent.click(run); // EXECUTE → 1500ms 锁窗开启
    });
    expect(readOperations.filter(op => op.eventType === 'EXECUTE_EXP')).toHaveLength(1);

    // 锁窗内画布拖拽事件到达 3D 控件，且不产生任何采集事件
    const canvas = screen.getByTestId('fake-bun-3d-canvas');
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

    // 锁窗内重置同样被拦（蒸馒头原面板无重置豁免）
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    expect(readOperations.filter(op => op.eventType === 'RESET_EXP')).toHaveLength(0);

    // 动画结束（1500ms 后）恢复操作
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(document.querySelector('[data-bun-experiment-runlock="open"]')).not.toBeNull();
    act(() => {
      fireEvent.click(increase); // SET 2→3 小时
    });
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(2);
  });

  it('SVG 路径（无 WebGL）不渲染视角控件，锁窗行为与既有契约一致', async () => {
    vi.useFakeTimers();
    __resetBun3DForTests();
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const readOperations: Array<Record<string, unknown>> = [];
    render(
      <G7BunProvider
        initialPageId="Page_09_Simulation_Explore"
        initialFlowContext={{ flowId: 'flow_svg_lock', submoduleId: 'g7-experiment', stepIndex: 0 }}
      >
        <CaptureOperations onOperation={op => readOperations.push(op as never)}>
          <Page09SimulationExplore />
        </CaptureOperations>
      </G7BunProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.queryByRole('group', { name: '实验台视角控制' })).not.toBeInTheDocument();
    expect(screen.getByTestId('bun-fermentation-result')).toBeInTheDocument();
    expect(screen.getByTestId('bun-cylinder-volume-25').textContent).toBe('70.0 ml');

    const increase = screen.getByRole('button', { name: '增加发酵时长' });
    const run = screen.getByRole('button', { name: '计时开始' });
    const guide = screen.getByLabelText('实验操作说明');
    const examples = Array.from(guide.querySelectorAll('[data-guide-control]'));
    expect(examples.map(el => el.textContent)).toEqual(['−', '+', '计时开始', '— mL', '重置']);
    expect(examples[1].className).toBe(increase.className);
    expect(examples[2].className).toBe(run.className);
    expect(examples[4].className).toBe(screen.getByRole('button', { name: '重置' }).className);
    expect(guide.querySelector('button')).toBeNull();
    const beforeView = readOperations.length;
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: '放大观察 25 摄氏度量筒' }));
    fireEvent.click(screen.getByRole('button', { name: '查看全部' }));
    expect(readOperations).toHaveLength(beforeView);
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
      await vi.advanceTimersByTimeAsync(1600);
    });
    act(() => {
      fireEvent.click(increase);
    });
    expect(screen.getByText('发酵 2 小时后')).toBeInTheDocument();
    expect(screen.getByTestId('bun-cylinder-volume-25')).toHaveTextContent('82.0 ml');
    expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(2);
  });
});
