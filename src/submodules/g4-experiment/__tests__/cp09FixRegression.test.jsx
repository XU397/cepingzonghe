import { installTimelineGeometry } from './timelineGeometry';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, act } from '@testing-library/react';

/**
 * HCI-CP-09 修复轮回归（复审 FAIL → F1/F2/F3）。
 *
 * 收编独立审查复现探针（hci-cp09-review-49dr4am0，6 失败/1 通过留档）：
 * - F1(P1)：条件重入（否→拖→是→否→再拖）与页 8 重挂后拖拽尝试 ID 唯一
 *   ——drag_id 接续而非删除历史事件，mark 过任务级校验器（AC04/AC05）；
 * - F2(P1)：页 9 重入后显示值与 context/提交派生一致（否→14→是→否
 *   从空方案开始，UI≠context 分叉消除，AC03）；
 * - F3(P2)：Q6a 提交值从声明同源派生（声明标签变异 → DOM/事件/最终
 *   答案一致变化，双向对偶 + 基线负对照）。
 *
 * 修复前（tip 5653581）本文件 F1/F2/F3 全部失败（RED 留档随票报告
 * 附件 fix-round-red-run.md，与审查探针 final-review-probes.log 同形态）。
 */

vi.mock('@shared/services/apiService.js', () => ({
  submitPageMarkData: vi.fn().mockResolvedValue({ success: true }),
}));

import { submitPageMarkData } from '@shared/services/apiService.js';
import AppContext from '@/context/AppContext';
import { G4ExperimentComponent } from '../Component';
import { G4Provider, useG4Context } from '../context/G4Context';
import PlanOptimizePage from '../pages/PlanOptimizePage';
import SolutionDesignPage from '../pages/SolutionDesignPage';
import { G4_TASK_DECLARATION } from '../declaration';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import {
  g4FieldRegistry,
  g4ContentRegistry,
  G4_SCHEMA_VERSION_LITERAL,
} from '../trace/taskRegistries';

const validator = createTaskTraceValidator({
  fieldRegistry: g4FieldRegistry,
  contentRegistry: g4ContentRegistry,
  schemaVersionLiteral: G4_SCHEMA_VERSION_LITERAL,
});

let context;
function Probe() {
  context = useG4Context();
  return null;
}

const renderPage = (Page, pageId) =>
  render(
    <G4Provider initialPageId={pageId}>
      <Page />
      <Probe />
    </G4Provider>
  );

const renderModule = pageId =>
  render(
    <AppContext.Provider value={{ shouldHideTimer: false }}>
      <G4ExperimentComponent
        initialPageId={pageId}
        userContext={{ batchCode: 'B01', examNo: 'E01' }}
      />
    </AppContext.Provider>
  );

const board = (root, id) => root.querySelector(`[data-timeline-board="${id}"]`);

const drag = (root, id, item = 'task-1', x = 260) => {
  const el =
    board(root, id).querySelector(`[data-timeline-item="${item}"]`) ??
    root.querySelector(`[data-timeline-common-palette] [data-timeline-item="${item}"]`);
  const y =
    board(root, id).getBoundingClientRect().top +
    Number.parseFloat(board(root, id).querySelector('[data-timeline-track]').style.top) +
    30;
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 7, clientX: 60, clientY: 40 });
    fireEvent.pointerMove(el, { pointerId: 7, clientX: x, clientY: y });
    fireEvent.pointerUp(el, { pointerId: 7, clientX: x, clientY: y });
  });
};

const select = async (utils, index) => {
  await act(async () => {
    fireEvent.click(utils.getAllByRole('radio')[index]);
  });
};

const next = async utils => {
  await act(async () => {
    fireEvent.click(utils.getByTestId('frame-next-button'));
  });
};

const submitted = () => {
  const payload = submitPageMarkData.mock.calls.at(-1)[0];
  return payload.mark ?? payload;
};

const answer = (mark, fragment) =>
  mark.answerList.find(a => a.targetElement.includes(fragment))?.value;

const dragStartIds = () =>
  context.state.operations.filter(op => op.eventType === 'DRAG_START').map(op => op.value.drag_id);

beforeEach(() => submitPageMarkData.mockClear());

describe('F1 拖拽尝试 ID 跨挂载唯一（AC04/AC05）', () => {
  it('条件重入：否→拖→是→否→再拖，drag_id 接续唯一且 mark 过任务校验器', async () => {
    const utils = renderPage(PlanOptimizePage, 'plan-optimization');
    await select(utils, 1);
    drag(utils.container, 'inst_improved_plan');
    await select(utils, 0);
    await select(utils, 1);
    drag(utils.container, 'inst_improved_plan');
    // 历史尝试事件保留 + 新尝试 ID 接续（不靠删除历史事件规避）
    expect(dragStartIds()).toEqual(['inst_improved_plan_drag_1', 'inst_improved_plan_drag_2']);
    expect(() => validator({ operationList: context.state.operations })).not.toThrow();
  });

  it('条件重入后再拖可正常提交（Base 前证据：重复 drag_id 被任务校验器拒，实际提交 0 次）', async () => {
    const utils = renderModule('plan-optimization');
    await select(utils, 1);
    drag(utils.container, 'inst_improved_plan');
    await select(utils, 0);
    await select(utils, 1);
    drag(utils.container, 'inst_improved_plan');
    await next(utils);
    expect(submitPageMarkData).toHaveBeenCalledTimes(1);
    expect(() => validator(submitted())).not.toThrow();
  });

  it('页 8 重挂后继续拖：placementId 接续 + drag_id 接续（不冲突、不删历史）', async () => {
    function Remount() {
      const [key, setKey] = React.useState(0);
      return (
        <G4Provider initialPageId="user-solution-design">
          <SolutionDesignPage key={key} />
          <Probe />
          <button type="button" data-testid="remount" onClick={() => setKey(k => k + 1)}>
            remount
          </button>
        </G4Provider>
      );
    }
    const utils = render(<Remount />);
    drag(utils.container, 'inst_solution_plan_one');
    act(() => {
      fireEvent.click(utils.getByTestId('remount'));
    });
    drag(utils.container, 'inst_solution_plan_one', 'task-1', 380);
    const ids = context.state.solutions.solution1.tasks.map(t => t.placementId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(['inst_solution_plan_one_p1', 'inst_solution_plan_one_p2']);
    expect(dragStartIds()).toEqual([
      'inst_solution_plan_one_drag_1',
      'inst_solution_plan_one_drag_2',
    ]);
    expect(() => validator({ operationList: context.state.operations })).not.toThrow();
  });
});

describe('F2 页 9 条件重入显示值与 context/提交一致（AC03）', () => {
  it('否→输入14→是→否：重入从空方案开始，UI 显示与 context 持有值一致（Base 前证据 UI=14、context=null）', async () => {
    const utils = renderPage(PlanOptimizePage, 'plan-optimization');
    await select(utils, 1);
    act(() => {
      const input = utils.container.querySelector('#inst_improved_time');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: '14' } });
      fireEvent.blur(input);
    });
    await select(utils, 0);
    await select(utils, 1);
    const ui = utils.container.querySelector('#inst_improved_time').value;
    expect(ui).toBe('');
    expect(ui).toBe(String(context.state.improvedSolution?.userInputTime ?? ''));
  });

  it('否→输入14→是→否→不编辑直接提交：Q6b.userInputTime 与画面一致（Base 前证据提交 null 而画面 14）', async () => {
    const utils = renderModule('plan-optimization');
    await select(utils, 1);
    act(() => {
      const input = utils.container.querySelector('#inst_improved_time');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: '14' } });
      fireEvent.blur(input);
    });
    await select(utils, 0);
    await select(utils, 1);
    const ui = utils.container.querySelector('#inst_improved_time').value;
    await next(utils);
    expect(submitPageMarkData).toHaveBeenCalledTimes(1);
    const result = JSON.parse(answer(submitted(), '问题6b'));
    expect(String(result.userInputTime ?? '')).toBe(ui);
  });

  it('负对照：重入会话可重新作答，画面/输入/提交派生同源（重入非只读）', async () => {
    const utils = renderModule('plan-optimization');
    await select(utils, 1);
    act(() => {
      const input = utils.container.querySelector('#inst_improved_time');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: '14' } });
      fireEvent.blur(input);
    });
    await select(utils, 0);
    await select(utils, 1);
    act(() => {
      const input = utils.container.querySelector('#inst_improved_time');
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: '7' } });
      fireEvent.blur(input);
    });
    expect(utils.container.querySelector('#inst_improved_time').value).toBe('7');
    await next(utils);
    const result = JSON.parse(answer(submitted(), '问题6b'));
    expect(result.userInputTime).toBe('7');
  });
});

describe('F3 Q6a 提交值从声明同源派生（AC03）', () => {
  const optimalInstance = () =>
    G4_TASK_DECLARATION.pages
      .find(p => p.pageId === 'plan-optimization')
      .instances.find(i => i.instanceId === 'inst_plan_optimal');

  it('首项（是）标签变异：UI、SELECT_ANSWER 事件与提交答案三者一致（Base 前证据提交仍固定「是」）', async () => {
    const instance = optimalInstance();
    const original = instance.options[0].label;
    const mutated = `${original} MUTANT`;
    instance.options[0].label = mutated;
    try {
      const utils = renderModule('plan-optimization');
      expect(utils.getByLabelText(`A. ${mutated}`)).toBeTruthy();
      await select(utils, 0);
      await next(utils);
      expect(submitPageMarkData).toHaveBeenCalledTimes(1);
      const mark = submitted();
      const event = mark.operationList.find(op => op.eventType === 'SELECT_ANSWER');
      expect(event.value.value_after).toBe('option_a');
      expect(event.value.metadata.option_text).toBe(mutated);
      expect(answer(mark, '问题6a')).toBe(`A. ${mutated}`);
    } finally {
      instance.options[0].label = original;
    }
  });

  it('次项（否）标签变异对偶：选否提交 ' + "'B. 否 MUTANT'", async () => {
    const instance = optimalInstance();
    const original = instance.options[1].label;
    const mutated = `${original} MUTANT`;
    instance.options[1].label = mutated;
    try {
      const utils = renderModule('plan-optimization');
      expect(utils.getByLabelText(`B. ${mutated}`)).toBeTruthy();
      await select(utils, 1);
      await next(utils);
      expect(submitPageMarkData).toHaveBeenCalledTimes(1);
      const mark = submitted();
      const event = mark.operationList.find(op => op.eventType === 'SELECT_ANSWER');
      expect(event.value.value_after).toBe('option_b');
      expect(event.value.metadata.option_text).toBe(mutated);
      expect(answer(mark, '问题6a')).toBe(`B. ${mutated}`);
    } finally {
      instance.options[1].label = original;
    }
  });

  it('基线负对照：恢复原值后提交形态复现（' + "'A. 是'/'B. 否'）", async () => {
    const instance = optimalInstance();
    expect(instance.options.map(option => option.label)).toEqual(['是', '否']);
    const utils = renderModule('plan-optimization');
    await select(utils, 0);
    await next(utils);
    expect(answer(submitted(), '问题6a')).toBe('A. 是');
  });
});

beforeEach(() => installTimelineGeometry(vi));
