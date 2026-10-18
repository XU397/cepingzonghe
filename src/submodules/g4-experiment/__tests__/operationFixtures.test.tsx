import { installTimelineGeometry } from './timelineGeometry';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * g4 真实组件操作 fixtures（HCI-CP-08 建，HCI-CP-09 扩展页 7 演示/页 8 方案，
 * HCI-CP-10 扩展页 10 筛选/页 11 计价）。
 *
 * 交互全部 fireEvent 驱动真实页面与共享组件；trace 时钟（步进 1s）与
 * trace_id/submit_attempt_id 经 traceCaptureHarness 注入固定工厂——事件
 * 字节可复现；beginTime/endTime 为真实系统时钟（无缝隙）→ 掩码比对。
 * 页 7 演示动画为真实时钟动画（约 3-4s），事件时间仍走 harness 时钟。
 *
 * 再生成（单一成功路径：全部 fixture 内存生成+过任务级校验器后才写盘
 * 并统一刷 manifest）：
 *   HCI_UPDATE_FIXTURES=1 npx vitest run src/submodules/g4-experiment/__tests__/operationFixtures.test.tsx
 */

vi.mock('@shared/services/apiService.js', () => ({
  submitPageMarkData: vi.fn().mockResolvedValue({ success: true }),
}));

import { submitPageMarkData } from '@shared/services/apiService.js';
import AppContext from '@/context/AppContext';
import { G4ExperimentComponent } from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import {
  g4FieldRegistry,
  g4ContentRegistry,
  G4_SCHEMA_VERSION_LITERAL,
} from '../trace/taskRegistries';
import hciContractText from '@shared/services/submission/trace/contracts/hci_common_l2_contract.v1.1.0.json';

const g4TaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: g4FieldRegistry,
  contentRegistry: g4ContentRegistry,
  schemaVersionLiteral: G4_SCHEMA_VERSION_LITERAL,
});

const FIXTURES_DIR = resolve(process.cwd(), 'src/submodules/g4-experiment/fixtures');
const OPERATION_FIXTURE = resolve(FIXTURES_DIR, 'g4-page5-operation-fixture.json');
const BOUNDARY_FIXTURE = resolve(FIXTURES_DIR, 'g4-page3-boundary-fixture.json');
const DEMO_FIXTURE = resolve(FIXTURES_DIR, 'g4-page7-demo-fixture.json');
// Preserve the original independent-palette fixture as historical evidence.
const SOLUTIONS_FIXTURE = resolve(FIXTURES_DIR, 'g4-page8-shared-palette-fixture.json');
const FILTER_FIXTURE = resolve(FIXTURES_DIR, 'g4-page10-filter-fixture.json');
const PRICING_FIXTURE = resolve(FIXTURES_DIR, 'g4-page11-pricing-fixture.json');
const MANIFEST_PATH = resolve(FIXTURES_DIR, 'fixtures-manifest.json');

const UPDATE_MODE = process.env.HCI_UPDATE_FIXTURES === '1';

/** LF 归一读取（CP-02 F4 规范：fixture 比对不受检出 EOL 影响） */
const readFixtureText = (path: string) => readFileSync(path, 'utf-8').replace(/\r\n/g, '\n');

const sha256 = (value: string) => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createHash } = require('node:crypto') as typeof import('node:crypto');
  return createHash('sha256').update(value, 'utf8').digest('hex');
};

const maskClockFields = (markText: string) =>
  markText
    .replace(/"beginTime":\s*"[^"]*"/g, '"beginTime": "<MASKED_CLOCK>"')
    .replace(/"endTime":\s*"[^"]*"/g, '"endTime": "<MASKED_CLOCK>"');

interface CapturedMark {
  operationFixtureMark: Record<string, unknown> | null;
  boundaryFixtureMark: Record<string, unknown> | null;
  demoFixtureMark: Record<string, unknown> | null;
  solutionsFixtureMark: Record<string, unknown> | null;
  filterFixtureMark: Record<string, unknown> | null;
  pricingFixtureMark: Record<string, unknown> | null;
}

const captured: CapturedMark = {
  operationFixtureMark: null,
  boundaryFixtureMark: null,
  demoFixtureMark: null,
  solutionsFixtureMark: null,
  filterFixtureMark: null,
  pricingFixtureMark: null,
};

const createSteppingClock = (startIso: string) => {
  let clock = new Date(startIso).getTime();
  return () => {
    clock += 1000;
    return new Date(clock);
  };
};

const renderModule = (initialPageId: string, harnessNow: () => Date) =>
  render(
    <AppContext.Provider value={{ shouldHideTimer: false }}>
      <G4ExperimentComponent
        userContext={{ batchCode: 'B01', examNo: 'E01' }}
        initialPageId={initialPageId}
        traceCaptureHarness={{
          now: harnessNow,
          idFactory: {
            traceId: (() => {
              let seq = 0;
              return () => `trace_g4_fixture_${(seq += 1)}`;
            })(),
            submitAttemptId: (() => {
              let seq = 0;
              return () => `submit_g4_fixture_${(seq += 1)}`;
            })(),
          },
        }}
      />
    </AppContext.Provider>
  );

const lastMark = () => {
  const calls = submitPageMarkData.mock.calls;
  const payload = calls[calls.length - 1][0];
  return payload.mark ?? payload;
};

const clickFrameNext = async (utils: ReturnType<typeof render>) => {
  const button = utils.getByTestId('frame-next-button');
  await act(async () => {
    fireEvent.click(button);
  });
  await act(async () => {});
};

// ---------- 共享编排板驱动（板坐标=client 坐标） ----------

const boardIn = (root: HTMLElement, instanceId: string) =>
  root.querySelector(`[data-timeline-board="${instanceId}"]`);

const paletteItemIn = (root: HTMLElement, instanceId: string, itemId: string) =>
  boardIn(root, instanceId)?.querySelector(`[data-timeline-item="${itemId}"]`) ??
  root.querySelector(`[data-timeline-common-palette] [data-timeline-item="${itemId}"]`);

const dragTo = (
  root: HTMLElement,
  instanceId: string,
  itemId: string,
  from: { x: number; y: number },
  to: { x: number; y: number }
) => {
  const board = boardIn(root, instanceId);
  if (!board) throw new Error('Missing board ' + instanceId);
  // Original journey targets remain the same tracks; only display geometry changed.
  const trackIndex = Math.floor((to.y - 120) / 80);
  const track =
    to.y >= 120 && to.y < 280
      ? boardIn(root, instanceId)?.querySelectorAll<HTMLElement>('[data-timeline-track]')[
          trackIndex
        ]
      : null;
  const targetY = track
    ? board.getBoundingClientRect().top +
      Number.parseFloat(track.style.top) +
      (Number.parseFloat(track.style.height) || 80) / 2
    : to.y === 95
      ? Number.parseFloat(
          boardIn(root, instanceId)?.querySelector<HTMLElement>('[data-timeline-track]')?.style
            .top || '120'
        ) -
        4 +
        board.getBoundingClientRect().top
      : to.y;
  const el = paletteItemIn(root, instanceId, itemId);
  if (!el) throw new Error('Missing palette item ' + itemId);
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 7, clientX: from.x, clientY: from.y });
    fireEvent.pointerMove(el, { pointerId: 7, clientX: to.x - 10, clientY: targetY });
    fireEvent.pointerUp(el, { pointerId: 7, clientX: to.x, clientY: targetY });
  });
};

const PALETTE_FROM: Record<string, { x: number; y: number }> = {
  'task-1': { x: 60, y: 40 },
  'task-2': { x: 120, y: 40 },
  'task-3': { x: 530, y: 40 },
  'task-4': { x: 620, y: 40 },
  'task-5': { x: 700, y: 40 },
};

describe('g4 页 5 操作 fixture（地图改选+里程 TEXT+提交，真实组件旅程）', () => {
  beforeAll(() => {
    submitPageMarkData.mockClear();
  });

  it('capture: 生成并锁定 mark（或 UPDATE 写盘）', async () => {
    let clock = new Date('2026-10-11T08:00:00+08:00').getTime();
    const harnessNow = () => {
      clock += 1000;
      return new Date(clock);
    };
    const utils = renderModule('route-analysis', harnessNow);
    await waitFor(() => {
      expect(
        utils.container.querySelector('[data-route-map="inst_route_map_analysis"]')
      ).toBeTruthy();
    });
    // 路线改选（route_1 初始 → route_2 → route_1 返回查看）
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-route-button="route_2"]')!);
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-route-button="route_1"]')!);
    });
    // 里程 route_1（窗内修正 79 → 7.9，合并粒度）+ route_5
    const route1 = utils.container.querySelector<HTMLInputElement>(
      '[data-mileage-input="route_1"]'
    )!;
    await act(async () => {
      fireEvent.focus(route1);
      fireEvent.change(route1, { target: { value: '79' } });
      fireEvent.change(route1, { target: { value: '7.9' } });
      fireEvent.blur(route1);
    });
    const route5 = utils.container.querySelector<HTMLInputElement>(
      '[data-mileage-input="route_5"]'
    )!;
    await act(async () => {
      fireEvent.focus(route5);
      fireEvent.change(route5, { target: { value: '7.88' } });
      fireEvent.blur(route5);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.05');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    captured.operationFixtureMark = mark;
  }, 15000);
});

describe('g4 页 3 边界 fixture（blocked → 补答 → success）', () => {
  it('capture: blocked 留痕后补答提交（保留完整 blocked 操作链）', async () => {
    submitPageMarkData.mockClear();
    let clock = new Date('2026-10-11T09:00:00+08:00').getTime();
    const harnessNow = () => {
      clock += 1000;
      return new Date(clock);
    };
    const utils = renderModule('problem-identification', harnessNow);
    const textarea = await waitFor(() => {
      const el = utils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el as HTMLTextAreaElement;
    });
    // 1) 空答案 blocked（不发起请求）
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() => expect(utils.getByTestId('g4-l2-validation-error')).toBeTruthy());
    // 2) 补答后提交（成功 mark 保留 blocked SUBMIT_ATTEMPT 操作链）
    await act(async () => {
      fireEvent.focus(textarea);
      fireEvent.change(textarea, { target: { value: '小明应该探究买车票时要考虑什么因素' } });
      fireEvent.blur(textarea);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    const submitAttempts = mark.operationList.filter(
      (op: { eventType: string }) => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(submitAttempts).toHaveLength(2);
    expect(
      (submitAttempts[0] as { value: { validation_status: string } }).value.validation_status
    ).toBe('blocked');
    expect(
      (submitAttempts[1] as { value: { validation_status: string } }).value.validation_status
    ).toBe('success');
    captured.boundaryFixtureMark = mark;
  }, 15000);
});

describe('g4 页 7 演示 fixture（HCI-CP-09：系统演示与学生操作区分）', () => {
  it('capture: 播放演示→完成→提交（CONTENT_ACTIVATE(student)+CONTENT_EXPOSE(system)）', async () => {
    submitPageMarkData.mockClear();
    const harnessNow = createSteppingClock('2026-10-11T10:00:00+08:00');
    const utils = renderModule('timeline-planning-tutorial', harnessNow);
    const playBtn = await waitFor(() => utils.getByRole('button', { name: /播放演示|演示中/ }));
    await act(async () => {
      fireEvent.click(playBtn);
    });
    // 演示动画为真实时钟（约 3-4s）；事件时间走 harness 步进时钟
    await waitFor(() => expect(playBtn.disabled).toBe(false), { timeout: 15000 });
    expect((utils.container.querySelector('#timeline-total-time') as HTMLInputElement).value).toBe(
      '19'
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.07');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    expect(mark.operationList.map((op: { eventType: string }) => op.eventType)).toEqual([
      'START_PAGE',
      'CONTENT_ACTIVATE',
      'CONTENT_EXPOSE',
      'SUBMIT_ATTEMPT',
    ]);
    captured.demoFixtureMark = mark;
  }, 25000);
});

describe('g4 页 8 方案 fixture（HCI-CP-09：双方案+未完成尝试结局配对）', () => {
  it('capture: 两方案放置+总用时+cancel/outside 未完成尝试 → 提交', async () => {
    submitPageMarkData.mockClear();
    const harnessNow = createSteppingClock('2026-10-11T11:00:00+08:00');
    const utils = renderModule('user-solution-design', harnessNow);
    const root = utils.container;
    await waitFor(() => expect(boardIn(root, 'inst_solution_plan_one')).toBeTruthy());

    // 方案一：洗水壶 → 主线 minute 5（complete）
    dragTo(root, 'inst_solution_plan_one', 'task-1', PALETTE_FROM['task-1'], { x: 260, y: 160 });
    // 方案一：烧热水 → 并行线 minute 0（complete，跨轨道并行事实）
    dragTo(root, 'inst_solution_plan_one', 'task-2', PALETTE_FROM['task-2'], { x: 68, y: 240 });
    // 方案一：拿起吃早饭放回调色板（cancel——未完成尝试结局留痕）
    dragTo(root, 'inst_solution_plan_one', 'task-5', PALETTE_FROM['task-5'], { x: 700, y: 40 });
    // 方案一：拿起整理背包释放在空白带（outside_target）
    dragTo(root, 'inst_solution_plan_one', 'task-4', PALETTE_FROM['task-4'], { x: 300, y: 95 });
    // 方案二：吃早饭 → 主线 minute 4（complete；两方案互不串用）
    dragTo(root, 'inst_solution_plan_two', 'task-5', PALETTE_FROM['task-5'], { x: 220, y: 160 });
    // 总用时
    await act(async () => {
      const timeOne = root.querySelector('#inst_solution_one_time')!;
      fireEvent.focus(timeOne);
      fireEvent.change(timeOne, { target: { value: '15' } });
      fireEvent.blur(timeOne);
      const timeTwo = root.querySelector('#inst_solution_two_time')!;
      fireEvent.focus(timeTwo);
      fireEvent.change(timeTwo, { target: { value: '19' } });
      fireEvent.blur(timeTwo);
    });

    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.08');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    captured.solutionsFixtureMark = mark;
  }, 15000);
});

describe('g4 页 10 筛选 fixture（HCI-CP-10：多选点亮/取消/再点亮 + blocked 边界）', () => {
  it('capture: blocked 留痕后点亮 D175/C751（含取消再点亮）→ 提交', async () => {
    submitPageMarkData.mockClear();
    const harnessNow = createSteppingClock('2026-10-11T12:00:00+08:00');
    const utils = renderModule('ticket-filter', harnessNow);
    await waitFor(() => {
      expect(
        utils.container.querySelector('[data-filter-table="inst_page10_filter"]')
      ).toBeTruthy();
    });
    // 1) 空选 blocked（不发起请求）
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() => expect(utils.getByTestId('g4-l2-validation-error')).toBeTruthy());
    // 2) 点亮 D175 → 点亮 C751 → 取消 C751 → 再点亮 C751 → 提交
    const clickItem = async (itemId: string) => {
      await act(async () => {
        fireEvent.click(utils.container.querySelector(`[data-filter-item="${itemId}"]`)!);
      });
    };
    await clickItem('D175');
    await clickItem('C751');
    await clickItem('C751');
    await clickItem('C751');
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.10');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    captured.filterFixtureMark = mark;
  }, 15000);
});

describe('g4 页 11 计价 fixture（HCI-CP-10：单选替换/重复保持 + 键盘换行 + 总价修正）', () => {
  it('capture: 推荐车次替换链 + 理由 + 键盘算式换行 + 总价修正 → 提交', async () => {
    submitPageMarkData.mockClear();
    const harnessNow = createSteppingClock('2026-10-11T13:00:00+08:00');
    const utils = renderModule('ticket-pricing', harnessNow);
    await waitFor(() => {
      expect(
        utils.container.querySelector('[data-filter-table="inst_page11_filter"]')
      ).toBeTruthy();
    });
    // 单选：D175 → 改选 C751（替换）→ 重复点击 C751（保持）
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="D175"]')!);
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]')!);
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]')!);
    });
    // 推荐理由（TEXT 链）
    const reason = utils.container.querySelector('#inst_page11_recommend_reason')!;
    await act(async () => {
      fireEvent.focus(reason);
      fireEvent.change(reason, { target: { value: 'C751 到达时间在 18 时 30 分前且学生票充足' } });
      fireEvent.blur(reason);
    });
    // 键盘：148×2+56 回车另列 112÷2
    for (const key of ['1', '4', '8', '×', '2', '+', '5', '6', '↵', '1', '1', '2', '÷', '2']) {
      await act(async () => {
        fireEvent.click(utils.container.querySelector(`[data-pricing-key="${key}"]`)!);
      });
    }
    // 总价 352 → 353 修正
    const total = utils.container.querySelector('[data-total-price-input="inst_page11_pricing"]')!;
    await act(async () => {
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: '352' } });
      fireEvent.blur(total);
    });
    await act(async () => {
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: '353' } });
      fireEvent.blur(total);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.11');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    captured.pricingFixtureMark = mark;
  }, 15000);
});

describe('fixtures 锁定与 manifest', () => {
  it('锁定全部 fixture 与 manifest（LF 字节；掩码时钟；UPDATE 单一成功路径写盘）', async () => {
    expect(captured.operationFixtureMark).toBeTruthy();
    expect(captured.boundaryFixtureMark).toBeTruthy();
    expect(captured.demoFixtureMark).toBeTruthy();
    expect(captured.solutionsFixtureMark).toBeTruthy();
    expect(captured.filterFixtureMark).toBeTruthy();
    expect(captured.pricingFixtureMark).toBeTruthy();

    // 语义不变量（旅程叙述对偶）
    const operationMark = captured.operationFixtureMark as {
      operationList: Array<{ eventType: string; value: Record<string, unknown> }>;
      answerList: Array<{ targetElement: string; value: string }>;
    };
    const selects = operationMark.operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      ['route_1', 'route_2'],
      ['route_2', 'route_1'],
    ]);
    const answerMap = Object.fromEntries(
      operationMark.answerList.map(a => [a.targetElement, a.value])
    );
    expect(answerMap['P1.05_问题3a：请填写路线1的总路程（单位：千米）。']).toBe('7.9');
    expect(answerMap['P1.05_问题3b：请填写路线5的总路程（单位：千米）。']).toBe('7.88');

    // 页 8 fixture 不变量：5 次尝试全部成对；结局构成 complete×3+cancel×1+outside×1；
    // 方案一/二答案与画面同源（task-1/task-2 进方案一、task-5 进方案二）
    const solutionsMark = captured.solutionsFixtureMark as {
      operationList: Array<{ eventType: string; value: Record<string, unknown> }>;
      answerList: Array<{ targetElement: string; value: string }>;
    };
    const dragStarts = solutionsMark.operationList.filter(op => op.eventType === 'DRAG_START');
    const dragEnds = solutionsMark.operationList.filter(op => op.eventType === 'DRAG_END');
    expect(dragStarts).toHaveLength(5);
    expect(dragEnds).toHaveLength(5);
    expect(dragEnds.map(op => op.value.drag_outcome)).toEqual([
      'complete',
      'complete',
      'cancel',
      'outside_target',
      'complete',
    ]);
    const solutionsAnswers = Object.fromEntries(
      solutionsMark.answerList.map(a => [a.targetElement, a.value])
    );
    const planOne = JSON.parse(solutionsAnswers['P1.08_问题5a：请给出方案一的任务安排及总用时。']);
    const planTwo = JSON.parse(solutionsAnswers['P1.08_问题5b：请给出方案二的任务安排及总用时。']);
    expect(planOne.tasks.map((t: { itemId: string }) => t.itemId).sort()).toEqual([
      'task-1',
      'task-2',
    ]);
    expect(planOne.userInputTime).toBe('15');
    expect(planTwo.tasks.map((t: { itemId: string }) => t.itemId)).toEqual(['task-5']);
    expect(planTwo.userInputTime).toBe('19');

    // 页 10 fixture 不变量：blocked→success 旅程-叙述对偶 + 整组快照链
    const filterMark = captured.filterFixtureMark as {
      operationList: Array<{ eventType: string; value: Record<string, unknown> }>;
      answerList: Array<{ targetElement: string; value: string }>;
    };
    const filterSubmitAttempts = filterMark.operationList.filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(filterSubmitAttempts.map(op => op.value.validation_status)).toEqual([
      'blocked',
      'success',
    ]);
    expect(filterSubmitAttempts[0].value.metadata.missing_fields).toEqual([
      'ticket_filter_selection',
    ]);
    const filterToggles = filterMark.operationList.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(filterToggles.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [[], ['D175']],
      [['D175'], ['D175', 'C751']],
      [['D175', 'C751'], ['D175']],
      [['D175'], ['D175', 'C751']],
    ]);
    const filterAnswers = Object.fromEntries(
      filterMark.answerList.map(a => [a.targetElement, a.value])
    );
    expect(filterAnswers['P1.10_问题7：请筛选并填写符合妈妈要求的车次。']).toBe('B. D175, C. C751');

    // 页 11 fixture 不变量：单选替换/重复保持链 + 键盘全文收尾 + 四项答案
    const pricingMark = captured.pricingFixtureMark as {
      operationList: Array<{ eventType: string; value: Record<string, unknown> }>;
      answerList: Array<{ targetElement: string; value: string }>;
    };
    const pricingSelects = pricingMark.operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(pricingSelects.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [null, 'D175'],
      ['D175', 'C751'],
      ['C751', 'C751'],
    ]);
    const calcBlurFinal = pricingMark.operationList
      .filter(
        op => op.eventType === 'TEXT_BLUR' && op.value.field_id === 'ticket_pricing__calc_process'
      )
      .pop();
    expect(calcBlurFinal.value.value_after).toBe('148×2+56\n112÷2');
    const pricingAnswers = Object.fromEntries(
      pricingMark.answerList.map(a => [a.targetElement, a.value])
    );
    expect(pricingAnswers['P1.11_问题8a：请推荐一个最合适的车次。']).toBe('B. C751');
    expect(pricingAnswers['P1.11_问题8c：请填写三人总票价的计算过程。']).toBe('148×2+56\n112÷2');
    expect(pricingAnswers['P1.11_问题8d：请填写三人总票价（单位：元）。']).toBe('353');

    const operationText = `${JSON.stringify(captured.operationFixtureMark, null, 2)}\n`;
    const boundaryText = `${JSON.stringify(captured.boundaryFixtureMark, null, 2)}\n`;
    const demoText = `${JSON.stringify(captured.demoFixtureMark, null, 2)}\n`;
    const solutionsText = `${JSON.stringify(captured.solutionsFixtureMark, null, 2)}\n`;
    const filterText = `${JSON.stringify(captured.filterFixtureMark, null, 2)}\n`;
    const pricingText = `${JSON.stringify(captured.pricingFixtureMark, null, 2)}\n`;

    if (process.env.HCI_UPDATE_SHARED_PALETTE_FIXTURE === '1') {
      writeFileSync(SOLUTIONS_FIXTURE, solutionsText, 'utf-8');
      const manifest = JSON.parse(readFixtureText(MANIFEST_PATH));
      const entry = manifest.fixtures.find((item: { file: string }) =>
        /^g4-page8-/.test(item.file)
      );
      entry.file = 'g4-page8-shared-palette-fixture.json';
      entry.sha256_lf = sha256(solutionsText);
      entry.journey =
        'Page08 共用顶部活动条：5次尝试均起止配对，来源为共用素材所属inst_solution_plan_one；complete目标分别为方案一/二；两个答案独立，cancel/outside保留，原合同及registry不变';
      writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf-8');
      return;
    }

    if (UPDATE_MODE) {
      writeFileSync(OPERATION_FIXTURE, operationText, 'utf-8');
      writeFileSync(BOUNDARY_FIXTURE, boundaryText, 'utf-8');
      writeFileSync(DEMO_FIXTURE, demoText, 'utf-8');
      writeFileSync(SOLUTIONS_FIXTURE, solutionsText, 'utf-8');
      writeFileSync(FILTER_FIXTURE, filterText, 'utf-8');
      writeFileSync(PRICING_FIXTURE, pricingText, 'utf-8');
      const manifest = {
        fixture_set: 'g4-experiment HCI-CP-08/09/10 (declarative skeleton, pages 2-12)',
        declaration_version: '1.2.0',
        module_id: 'g4-experiment',
        field_registry_version: g4FieldRegistry.registry_version,
        field_registry_hash: g4FieldRegistry.registry_hash,
        content_registry_version: g4ContentRegistry.registry_version,
        content_registry_hash: g4ContentRegistry.registry_hash,
        contract_sha256: sha256(JSON.stringify(hciContractText)),
        fixtures: [
          {
            file: 'g4-page5-operation-fixture.json',
            sha256_lf: sha256(operationText),
            journey:
              'Page05 出发站交互完整旅程：START_PAGE → SELECT_ANSWER 改选链（route_1→route_2→route_1 返回查看）→ 里程 route_1（窗内 79→7.9 修正，TEXT 合并）+ route_5（7.88）→ SUBMIT_ATTEMPT(success)',
          },
          {
            file: 'g4-page3-boundary-fixture.json',
            sha256_lf: sha256(boundaryText),
            journey:
              'Page03 边界两段：空答案 SUBMIT_ATTEMPT(blocked, missing_fields=[input_question_1]) 留痕不请求 → 补答 TEXT 链 → SUBMIT_ATTEMPT(success)（成功 mark 保留 blocked 操作链）',
          },
          {
            file: 'g4-page7-demo-fixture.json',
            sha256_lf: sha256(demoText),
            journey:
              'Page07 拖拽演示完整旅程（HCI-CP-09）：播放演示 CONTENT_ACTIVATE(actor=student) → 演示完成 CONTENT_EXPOSE(actor=system, demo_outcome=timeline_demo_completed, total_minutes=19) → SUBMIT_ATTEMPT(success)；零学生 DRAG 事件（系统演示与学生拖拽区分）',
          },
          {
            file: 'g4-page8-shared-palette-fixture.json',
            sha256_lf: sha256(solutionsText),
            journey:
              'Page08 双方案设计完整旅程（HCI-CP-09）：方案一 洗水壶 complete(主线 m5)+烧热水 complete(并行线 m0，跨轨道并行事实)+吃早饭 cancel(放回调色板)+整理背包 outside_target(zone_board_void)；方案二 吃早饭 complete(主线 m4)；总用时 15/19 TEXT 链 → SUBMIT_ATTEMPT(success)；5 次尝试全部成对，answerList 含各自 placements',
          },
          {
            file: 'g4-page10-filter-fixture.json',
            sha256_lf: sha256(filterText),
            journey:
              'Page10 车票筛选边界+完整旅程（HCI-CP-10）：空选 SUBMIT_ATTEMPT(blocked, missing_fields=[ticket_filter_selection]) 留痕不请求 → 点亮 D175/C751 → 取消 C751 → 再点亮 C751（CHECKBOX_TOGGLE×4 整组前后快照）→ SUBMIT_ATTEMPT(success)；answerList Q7=B. D175, C. C751（画面同源）',
          },
          {
            file: 'g4-page11-pricing-fixture.json',
            sha256_lf: sha256(pricingText),
            journey:
              'Page11 车票计价完整旅程（HCI-CP-10）：推荐车次单选 D175→替换 C751→重复点击保持（SELECT_ANSWER×3，value_before 链）+ 推荐理由 TEXT 链 + 键盘 148×2+56 回车另列 112÷2（calc 派生字段 TEXT 合并）+ 总价 352→353 修正 → SUBMIT_ATTEMPT(success)；answerList 四项旧形态（B. C751/理由/计算过程全文/353）',
          },
        ],
        hash_definition:
          '真实组件旅程捕获（traceCaptureHarness 固定时钟/ID 工厂）；beginTime/endTime 为真实系统时钟无缝隙——比对经掩码（<MASKED_CLOCK>）；文件字节为 LF（再生成与比对均 LF 归一）；页 7 演示动画为真实时钟动画（事件时间走 harness 步进时钟）',
        regenerate_command:
          'HCI_UPDATE_FIXTURES=1 npx vitest run src/submodules/g4-experiment/__tests__/operationFixtures.test.tsx',
        scope_note:
          '覆盖 g4 声明式骨架页 2-12 的代表性交互（地图/文本/blocked 边界/系统演示/双方案拖拽四结局/车票筛选多选/计价单选+键盘）；页 1 注意事项为 legacy 页（不在本集）；十二页连续矩阵见 g4FrameIntegration',
      };
      writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf-8');
    }

    expect(existsSync(OPERATION_FIXTURE)).toBe(true);
    expect(existsSync(BOUNDARY_FIXTURE)).toBe(true);
    expect(existsSync(DEMO_FIXTURE)).toBe(true);
    expect(existsSync(SOLUTIONS_FIXTURE)).toBe(true);
    expect(existsSync(FILTER_FIXTURE)).toBe(true);
    expect(existsSync(PRICING_FIXTURE)).toBe(true);
    expect(existsSync(MANIFEST_PATH)).toBe(true);

    const committedOperation = readFixtureText(OPERATION_FIXTURE);
    const committedBoundary = readFixtureText(BOUNDARY_FIXTURE);
    const committedDemo = readFixtureText(DEMO_FIXTURE);
    const committedSolutions = readFixtureText(SOLUTIONS_FIXTURE);
    const committedFilter = readFixtureText(FILTER_FIXTURE);
    const committedPricing = readFixtureText(PRICING_FIXTURE);
    const committedManifest = readFixtureText(MANIFEST_PATH);

    expect(maskClockFields(committedOperation)).toBe(maskClockFields(operationText));
    expect(maskClockFields(committedBoundary)).toBe(maskClockFields(boundaryText));
    expect(maskClockFields(committedDemo)).toBe(maskClockFields(demoText));
    expect(maskClockFields(committedSolutions)).toBe(maskClockFields(solutionsText));
    expect(maskClockFields(committedFilter)).toBe(maskClockFields(filterText));
    expect(maskClockFields(committedPricing)).toBe(maskClockFields(pricingText));

    const manifest = JSON.parse(committedManifest);
    expect(manifest.declaration_version).toBe('1.2.0');
    expect(manifest.fixtures).toHaveLength(6);
    manifest.fixtures.forEach((entry: { file: string; sha256_lf: string }) => {
      const text = readFixtureText(resolve(FIXTURES_DIR, entry.file));
      expect(sha256(text)).toBe(entry.sha256_lf);
    });
    // 身份对偶：manifest 记录的 registry hash 与运行时构建一致
    expect(manifest.field_registry_hash).toBe(g4FieldRegistry.registry_hash);
    expect(manifest.content_registry_hash).toBe(g4ContentRegistry.registry_hash);
  }, 20000);
});

beforeEach(() => installTimelineGeometry(vi));
