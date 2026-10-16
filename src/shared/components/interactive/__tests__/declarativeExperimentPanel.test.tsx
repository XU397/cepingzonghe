import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import DeclarativeExperimentPanel from '@shared/components/interactive/DeclarativeExperimentPanel';
import type { ExperimentModel } from '@shared/experiment/types';
import type { PageDeclaration } from '@shared/assembly/types';
import type { TraceOperationDraft } from '@shared/services/submission/trace/types';

/**
 * HCI-CP-02 S4：共享实验流程（DeclarativeExperimentPanel）行为测试。
 *
 * 边界：任务模型（参数定义/计算/结果渲染）通过 props 注入，
 * 面板只编排操作与采集；两个不同模型复用同一组件（AC01），
 * 修改/运行/重置记录与实际计算一一对应（AC02），
 * 同页双实例与重复运行互不覆盖（AC03），防双击抑制保留（AC04）。
 */

const pageDeclaration: PageDeclaration = {
  pageId: 'experiment_panel_test_page',
  pageType: 'HCI_EXPERIMENT_PANEL_TEST',
  order: 1,
  title: '实验组件测试页',
  instances: [],
  facts: [],
};

let operations: Array<Record<string, any>> = [];

const buildTraceLoggerStub = () => {
  const emit = vi.fn(
    (
      eventType: string,
      patch: Partial<TraceOperationDraft['value']>,
      emitOptions: { targetId: string; targetType: string; metadata?: Record<string, unknown> }
    ) => {
      const operation = {
        targetElement: `P1.01_${emitOptions.targetId}`,
        eventType,
        value: {
          trace_id: `trace_${operations.length + 1}`,
          page_id: 'experiment_panel_test_page',
          page_type: 'HCI_EXPERIMENT_PANEL_TEST',
          target_id: emitOptions.targetId,
          target_type: emitOptions.targetType,
          ...patch,
          metadata: { ...(emitOptions.metadata || {}) },
        },
        time: '2026-10-10T10:00:00.000+08:00',
      };
      operations.push(operation);
      return operation;
    }
  );
  return {
    emit,
    setExpParam: vi.fn(
      (
        paramId: string,
        paramName: string,
        valueBefore: unknown,
        valueAfter: unknown,
        metadata: Record<string, unknown> = {}
      ) =>
        emit(
          'SET_EXP_PARAM',
          {
            param_id: paramId,
            param_name: paramName,
            value_before: valueBefore,
            value_after: valueAfter,
          },
          { targetId: paramId, targetType: 'experiment', metadata }
        )
    ),
    executeExp: vi.fn((expRunId: string, metadata: Record<string, unknown> = {}) =>
      emit(
        'EXECUTE_EXP',
        { exp_run_id: expRunId },
        { targetId: 'execute_exp', targetType: 'experiment', metadata }
      )
    ),
    resetExp: vi.fn((metadata: Record<string, unknown> = {}) =>
      emit('RESET_EXP', {}, { targetId: 'reset_exp', targetType: 'experiment', metadata })
    ),
  };
};

type TraceLoggerStub = ReturnType<typeof buildTraceLoggerStub>;

const buildKettleModel = (): ExperimentModel => ({
  modelId: 'model.kettle-heating',
  modelVersion: '1.0.0',
  displayName: '电热水壶加热',
  params: [
    {
      paramId: 'exp_param_power',
      paramName: 'power',
      label: '加热档位',
      domain: {
        kind: 'discrete',
        options: [
          { value: '800', label: '800W 低档' },
          { value: '1500', label: '1500W 高档' },
        ],
      },
      initialValue: '800',
    },
    {
      paramId: 'exp_param_volume',
      paramName: 'volume',
      label: '水量',
      domain: { kind: 'range', min: 200, max: 1000, step: 200, unit: 'ml' },
      initialValue: 400,
    },
  ],
  compute: values => ({
    time_to_boil_seconds: Math.round((Number(values.volume) * 4.2 * 80) / Number(values.power)),
    // 独立算例：400ml×4.2J/(g·℃)×80℃=134400J ≈ 37.33Wh（保留两位）
    energy_wh: Math.round(((Number(values.volume) * 4.2 * 80) / 3600) * 100) / 100,
  }),
  renderResult: context => (
    <div data-testid="kettle-result">
      <span data-testid="kettle-current">
        {context.current
          ? `第${context.current.runIndex}次 ${context.current.result.time_to_boil_seconds}s`
          : '尚未运行'}
      </span>
      <span data-testid="kettle-previous">
        {context.previous ? `上次 ${context.previous.result.time_to_boil_seconds}s` : '无对比'}
      </span>
    </div>
  ),
});

const buildRampModel = (): ExperimentModel => ({
  modelId: 'model.ramp-slide',
  modelVersion: '1.0.0',
  displayName: '斜面小车下滑',
  params: [
    {
      paramId: 'exp_param_angle',
      paramName: 'angle',
      label: '斜面角度',
      domain: { kind: 'range', min: 10, max: 40, step: 10, unit: '°' },
      initialValue: 20,
    },
  ],
  compute: values => ({ distance_cm: Math.round(Number(values.angle) * 6.5) }),
  renderResult: context => (
    <div data-testid="ramp-result">
      <span data-testid="ramp-current">
        {context.current
          ? `第${context.current.runIndex}次 ${context.current.result.distance_cm}cm`
          : '尚未运行'}
      </span>
    </div>
  ),
});

const Harness = ({
  traceLogger,
  children,
  page,
}: {
  traceLogger: TraceLoggerStub | null;
  children: React.ReactNode;
  page?: PageDeclaration;
}) => (
  <AssemblyPageProvider
    pageDeclaration={page || pageDeclaration}
    pageNumber="1.01"
    traceLogger={traceLogger as unknown as never}
  >
    {children}
  </AssemblyPageProvider>
);

const kettleInstance = {
  instanceId: 'inst_exp_kettle',
  componentId: 'hci.experiment.simulation',
  fieldId: 'field_exp_kettle',
  experimentModel: { modelId: 'model.kettle-heating', modelVersion: '1.0.0' },
};

const rampInstance = {
  instanceId: 'inst_exp_ramp',
  componentId: 'hci.experiment.simulation',
  fieldId: 'field_exp_ramp',
  experimentModel: { modelId: 'model.ramp-slide', modelVersion: '1.0.0' },
};

beforeEach(() => {
  operations = [];
});

afterEach(() => {
  vi.useRealTimers();
});

const experimentEvents = (eventType: string) => operations.filter(op => op.eventType === eventType);

describe('DeclarativeExperimentPanel (HCI-CP-02 shared experiment flow)', () => {
  it('emits no experiment events on mount (system initial display is not student evidence)', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );
    expect(operations).toHaveLength(0);
    expect(screen.getByTestId('kettle-current').textContent).toBe('尚未运行');
  });

  it('records SET_EXP_PARAM with before/after values and skips no-op reselection', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    let sets = experimentEvents('SET_EXP_PARAM');
    expect(sets).toHaveLength(1);
    expect(sets[0].value.param_id).toBe('exp_param_power');
    expect(sets[0].value.param_name).toBe('power');
    expect(sets[0].value.value_before).toBe('800');
    expect(sets[0].value.value_after).toBe('1500');
    expect(sets[0].value.metadata.actor).toBe('student');
    expect(sets[0].value.metadata.source_instance_id).toBe('inst_exp_kettle');

    // 同值重复选择不是参数变化，不产生事件
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    expect(experimentEvents('SET_EXP_PARAM')).toHaveLength(1);
  });

  it('clamps range params at domain bounds and disables out-of-range buttons', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    const increase = screen.getByRole('button', { name: /增加水量/ });
    const decrease = screen.getByRole('button', { name: /减少水量/ });
    expect((decrease as HTMLButtonElement).disabled).toBe(false);
    expect((increase as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(increase);
    fireEvent.click(increase);
    fireEvent.click(increase);
    // 400 → 1000（步进 200），再增被钳制且按钮禁用
    expect((increase as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('1000 ml')).toBeDefined();
    const sets = experimentEvents('SET_EXP_PARAM').filter(op => op.value.param_name === 'volume');
    expect(sets.map(op => op.value.value_after)).toEqual([600, 800, 1000]);
  });

  it('associates EXECUTE_EXP with actual params, result and runIndex from the collector identity', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));

    const executes = experimentEvents('EXECUTE_EXP');
    expect(executes).toHaveLength(1);
    expect(executes[0].value.exp_run_id).toBe('inst_exp_kettle_exp_run_1');
    expect(executes[0].value.metadata.run_seq).toBe(1);
    expect(executes[0].value.metadata.param_snapshot).toEqual({ power: '1500', volume: 400 });
    // 记录与实际计算一一对应：UI 呈现的运行编号与结果来自同一身份
    expect(screen.getByTestId('kettle-current').textContent).toBe('第1次 90s');
    expect(screen.getByTestId('kettle-previous').textContent).toBe('无对比');
    // 实际计算 = 任务 compute 输出
    expect(executes[0].value.metadata.result_snapshot).toEqual({
      time_to_boil_seconds: 90,
      energy_wh: 37.33,
    });
  });

  it('suppresses duplicate runs with identical params inside the debounce window (confirmed guard)', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    expect(experimentEvents('EXECUTE_EXP')).toHaveLength(1);
    expect(screen.getByTestId('kettle-current').textContent).toBe('第1次 168s');
  });

  it('keeps previous run for comparison on repeated runs with changed params', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));

    const executes = experimentEvents('EXECUTE_EXP');
    expect(executes).toHaveLength(2);
    expect(executes[1].value.metadata.run_seq).toBe(2);
    expect(executes[1].value.metadata.param_snapshot).toEqual({ power: '1500', volume: 400 });
    expect(screen.getByTestId('kettle-current').textContent).toBe('第2次 90s');
    expect(screen.getByTestId('kettle-previous').textContent).toBe('上次 168s');
  });

  it('allows an identical-param re-run after the debounce window elapses', () => {
    vi.useFakeTimers();
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    });
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    });
    expect(experimentEvents('EXECUTE_EXP')).toHaveLength(2);
    expect(screen.getByTestId('kettle-current').textContent).toBe('第2次 168s');
    expect(screen.getByTestId('kettle-previous').textContent).toBe('上次 168s');
  });

  it('preserves pre-reset state in RESET_EXP and restores initial display without student-fabricated events', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    fireEvent.click(screen.getByRole('button', { name: /重置/ }));

    const resets = experimentEvents('RESET_EXP');
    expect(resets).toHaveLength(1);
    expect(resets[0].value.metadata.reset_count).toBe(1);
    expect(resets[0].value.metadata.param_snapshot_before_reset).toEqual({
      power: '1500',
      volume: 400,
    });
    expect(resets[0].value.metadata.actor).toBe('student');

    // 重置后恢复初始呈现；不产生任何新的 EXECUTE_EXP
    expect(screen.getByTestId('kettle-current').textContent).toBe('尚未运行');
    expect(experimentEvents('EXECUTE_EXP')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /800W 低档/ }).getAttribute('aria-pressed')).toBe(
      'true'
    );
  });

  it('keeps dual instances with two different models isolated on the same page (AC01+AC03)', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
        <DeclarativeExperimentPanel instance={rampInstance} experiment={buildRampModel()} />
      </Harness>
    );

    // 各自独立运行：runIndex/expRunId 不串
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[1]);
    // ramp 第二次运行前先改参数（相同参数会被已确认的抑制窗口拦截）
    fireEvent.click(screen.getByRole('button', { name: /增加斜面角度/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[1]);

    const executes = experimentEvents('EXECUTE_EXP');
    expect(executes.map(op => op.value.exp_run_id)).toEqual([
      'inst_exp_kettle_exp_run_1',
      'inst_exp_ramp_exp_run_1',
      'inst_exp_ramp_exp_run_2',
    ]);
    expect(screen.getByTestId('kettle-current').textContent).toBe('第1次 168s');
    expect(screen.getByTestId('ramp-current').textContent).toBe('第2次 195cm');

    // ramp 第二次运行使用了改后的参数
    expect(executes[2].value.metadata.param_snapshot).toEqual({ angle: 30 });

    // kettle 的参数修改不影响 ramp 的参数状态（事件归属按实例隔离）
    const rampSetCountBefore = experimentEvents('SET_EXP_PARAM').filter(
      op => op.value.metadata.source_instance_id === 'inst_exp_ramp'
    ).length;
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    const kettleSet = experimentEvents('SET_EXP_PARAM').filter(
      op => op.value.metadata.source_instance_id === 'inst_exp_kettle'
    );
    expect(kettleSet).toHaveLength(1);
    expect(
      experimentEvents('SET_EXP_PARAM').filter(
        op => op.value.metadata.source_instance_id === 'inst_exp_ramp'
      )
    ).toHaveLength(rampSetCountBefore);
  });

  it('applies consecutive range steps from the live value inside one React batch (F1)', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
      fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
      fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    });

    const sets = experimentEvents('SET_EXP_PARAM').filter(op => op.value.param_name === 'volume');
    expect(sets.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [400, 600],
      [600, 800],
    ]);
    const execute = experimentEvents('EXECUTE_EXP')[0];
    expect(execute.value.metadata.param_snapshot).toEqual({ power: '800', volume: 800 });
  });

  it('steps from the reset value when reset and increase share one batch (F1)', () => {
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
    });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /重置/ }));
      fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
      fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    });

    const sets = experimentEvents('SET_EXP_PARAM').filter(op => op.value.param_name === 'volume');
    expect(sets.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [400, 600],
      [400, 600],
    ]);
    const execute = experimentEvents('EXECUTE_EXP')[0];
    expect(execute.value.metadata.param_snapshot).toEqual({ power: '800', volume: 600 });
  });

  it('does not leak param/run history across pages for the same instance id (F2)', () => {
    const logger = buildTraceLoggerStub();
    const pageB: PageDeclaration = {
      ...pageDeclaration,
      pageId: 'experiment_panel_test_page_b',
    };
    const { rerender } = render(
      <Harness traceLogger={logger}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    // 页面 A：改参数并运行，留下历史
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    expect(screen.getByTestId('kettle-current').textContent).toBe('第1次 90s');

    // 同一实例组件换页（复用组件实例，不 remount）
    rerender(
      <Harness traceLogger={logger} page={pageB}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    // 页面 B：状态作用域重建——参数回到初始、运行历史清空、previous 为空
    expect(screen.getByTestId('kettle-current').textContent).toBe('尚未运行');
    expect(screen.getByTestId('kettle-previous').textContent).toBe('无对比');
    expect(
      (screen.getByRole('button', { name: /800W 低档/ }) as HTMLButtonElement).getAttribute(
        'aria-pressed'
      )
    ).toBe('true');
    // 作用域切换不是学生操作：不产生 RESET_EXP
    expect(experimentEvents('RESET_EXP')).toHaveLength(0);

    // 页面 B 的运行从 run_seq=1 重新计数，参数快照来自初始值
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    const executes = experimentEvents('EXECUTE_EXP');
    expect(executes.map(op => op.value.metadata.run_seq)).toEqual([1, 1]);
    expect(executes[1].value.metadata.param_snapshot).toEqual({ power: '800', volume: 400 });
    expect(screen.getByTestId('kettle-previous').textContent).toBe('无对比');
  });

  it('rebuilds scope cleanly under StrictMode double render (R2a)', () => {
    const logger = buildTraceLoggerStub();
    const pageB: PageDeclaration = {
      ...pageDeclaration,
      pageId: 'experiment_panel_test_page_b',
    };
    const { rerender } = render(
      <React.StrictMode>
        <Harness traceLogger={logger}>
          <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
        </Harness>
      </React.StrictMode>
    );

    // 页面 A：改参数 + 两次运行
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    expect(screen.getByTestId('kettle-current').textContent).toBe('第2次 134s');

    // StrictMode 下换页：显示与记录必须同源重建（不得显示旧值而记录新作用域）
    rerender(
      <React.StrictMode>
        <Harness traceLogger={logger} page={pageB}>
          <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
        </Harness>
      </React.StrictMode>
    );

    expect(screen.getByTestId('kettle-current').textContent).toBe('尚未运行');
    expect(screen.getByTestId('kettle-previous').textContent).toBe('无对比');
    expect(
      (screen.getByRole('button', { name: /800W 低档/ }) as HTMLButtonElement).getAttribute(
        'aria-pressed'
      )
    ).toBe('true');
    expect(screen.getByText('400 ml')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    const executes = experimentEvents('EXECUTE_EXP');
    expect(executes.map(op => op.value.metadata.run_seq)).toEqual([1, 2, 1]);
    expect(executes[2].value.metadata.param_snapshot).toEqual({ power: '800', volume: 400 });
    expect(screen.getByTestId('kettle-current').textContent).toBe('第1次 168s');
  });

  it('attributes pending-window interactions to the visible page across a suspended transition (R2a)', async () => {
    const logger = buildTraceLoggerStub();
    const pageB: PageDeclaration = {
      ...pageDeclaration,
      pageId: 'experiment_panel_test_page_b',
    };
    let resolveGate: ((mod: { default: React.ComponentType }) => void) | null = null;
    const LazyGate = React.lazy(
      () =>
        new Promise<{ default: React.ComponentType }>(resolve => {
          resolveGate = resolve;
        })
    );
    /** 同位置的挂起闸门：suspend=true 时抛出未决 Promise（保持 B 子树挂起），否则渲染 null */
    const Gate = ({ suspend }: { suspend: boolean }) => (suspend ? <LazyGate /> : null);
    const Panel = () => (
      <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
    );

    const { rerender } = render(
      <React.Suspense fallback={<div>加载中</div>}>
        <Harness traceLogger={logger}>
          <Gate suspend={false} />
          <Panel />
        </Harness>
      </React.Suspense>
    );

    // 页面 A：水量两次增加到 800
    fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
    fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
    expect(screen.getByText('800 ml')).toBeDefined();

    // 挂起切页：B 子树因 Gate 未决保持挂起，A 仍是可见且可交互的提交树
    act(() => {
      React.startTransition(() => {
        rerender(
          <React.Suspense fallback={<div>加载中</div>}>
            <Harness traceLogger={logger} page={pageB}>
              <Gate suspend />
              <Panel />
            </Harness>
          </React.Suspense>
        );
      });
    });
    expect(screen.queryByText('加载中')).toBeNull();
    expect(screen.getByText('800 ml')).toBeDefined();

    // 挂起窗口内的交互归属可见页 A（记录 A 作用域现值 800→1000）
    fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
    const volumeSets = experimentEvents('SET_EXP_PARAM').filter(
      op => op.value.param_name === 'volume'
    );
    expect(volumeSets.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [400, 600],
      [600, 800],
      [800, 1000],
    ]);

    // 解除挂起 → B 提交：全新作用域（初始参数、零运行、previous 空）
    await act(async () => {
      resolveGate!({ default: () => null });
    });
    expect(screen.getByText('400 ml')).toBeDefined();
    expect(screen.getByTestId('kettle-current').textContent).toBe('尚未运行');
    expect(screen.getByTestId('kettle-previous').textContent).toBe('无对比');

    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    const executes = experimentEvents('EXECUTE_EXP');
    expect(executes.map(op => op.value.metadata.run_seq)).toEqual([1]);
    expect(executes[0].value.metadata.param_snapshot).toEqual({ power: '800', volume: 400 });
  });

  it('seeds the page-scoped value snapshot on mount and drops old-page history on page switch (R2b)', () => {
    const logger = buildTraceLoggerStub();
    const pageB: PageDeclaration = {
      ...pageDeclaration,
      pageId: 'experiment_panel_test_page_b',
    };
    let snapshot: Record<string, unknown> = {};
    const SnapshotProbe = () => {
      const page = useAssemblyPage();
      snapshot = page.getValuesSnapshot();
      return null;
    };

    const { rerender } = render(
      <Harness traceLogger={logger}>
        <SnapshotProbe />
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    // 页面 A：挂载即种子化初始快照（无学生事件）
    expect(experimentEvents('SET_EXP_PARAM')).toHaveLength(0);
    expect(snapshot.inst_exp_kettle).toEqual({
      paramValues: { power: '800', volume: 400 },
      runs: [],
      resetCount: 0,
    });

    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    fireEvent.click(
      screen.getByRole('button', { name: /开始实验/ }) ??
        screen.getAllByRole('button', { name: /开始实验/ })[0]
    );
    expect((snapshot.inst_exp_kettle as { runs: unknown[] }).runs.length).toBeGreaterThanOrEqual(1);

    // 换页：B 快照 = 初始值、零运行史（不携带 A 的 1500W/运行记录）
    rerender(
      <Harness traceLogger={logger} page={pageB}>
        <SnapshotProbe />
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );
    expect(snapshot.inst_exp_kettle).toEqual({
      paramValues: { power: '800', volume: 400 },
      runs: [],
      resetCount: 0,
    });
  });

  it('records the full evidence chain when interactions arrive inside one React batch (fixture regression)', () => {
    // 回归：React 18 同一 act 批内的连续交互（参数修改/运行/重置）不得丢事件
    render(
      <Harness traceLogger={buildTraceLoggerStub()}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
      fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
      fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
      fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
      fireEvent.click(screen.getByRole('button', { name: /重置/ }));
      fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    });

    const sets = experimentEvents('SET_EXP_PARAM');
    expect(
      sets.map(op => [op.value.param_name, op.value.value_before, op.value.value_after])
    ).toEqual([
      ['power', '800', '1500'],
      ['volume', 400, 600],
      ['power', '800', '1500'],
    ]);
    const executes = experimentEvents('EXECUTE_EXP');
    expect(executes.map(op => op.value.metadata.run_seq)).toEqual([1, 2]);
    expect(executes[1].value.metadata.param_snapshot).toEqual({ power: '1500', volume: 600 });
    const resets = experimentEvents('RESET_EXP');
    expect(resets).toHaveLength(1);
    expect(resets[0].value.metadata.param_snapshot_before_reset).toEqual({
      power: '1500',
      volume: 600,
    });
    expect(screen.getByTestId('kettle-current').textContent).toBe('尚未运行');
  });

  it('works without a trace logger (preview mode: state changes, no events)', () => {
    render(
      <Harness traceLogger={null}>
        <DeclarativeExperimentPanel instance={kettleInstance} experiment={buildKettleModel()} />
      </Harness>
    );

    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /开始实验/ }));
    expect(operations).toHaveLength(0);
    expect(screen.getByTestId('kettle-current').textContent).toBe('第1次 90s');
  });

  it('preserves run/reset snapshots when controls are reskinned, reordered and temporarily locked', () => {
    const logger = buildTraceLoggerStub();
    const model = buildKettleModel();
    const panel = (busy: boolean) => (
      <Harness traceLogger={logger}>
        <DeclarativeExperimentPanel
          instance={kettleInstance}
          experiment={model}
          classNames={{ root: 'task-experiment', runButton: 'task-start' }}
          controlsPosition="after-result"
          renderControls={({ parameters, runButton, resetButton }) => (
            <>
              {resetButton}
              {parameters}
              {runButton}
            </>
          )}
          busy={busy}
        />
      </Harness>
    );
    const { rerender } = render(panel(false));
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    expect(experimentEvents('EXECUTE_EXP')).toHaveLength(1);
    rerender(panel(true));
    expect(screen.getByRole('button', { name: '开始实验' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /1500W 高档/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: '重置' })).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    expect(experimentEvents('EXECUTE_EXP')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    expect(experimentEvents('RESET_EXP')).toHaveLength(1);
    expect(experimentEvents('RESET_EXP')[0].value.metadata.param_snapshot_before_reset).toEqual({
      power: '1500',
      volume: 400,
    });
    expect(screen.getByTestId('kettle-current').textContent).toBe('尚未运行');
  });
});
