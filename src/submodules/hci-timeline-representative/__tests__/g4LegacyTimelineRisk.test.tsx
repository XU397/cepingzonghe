import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { G4Provider, useG4Context } from '@submodules/g4-experiment/context/G4Context';
import Page08SolutionDesign from '@submodules/g4-experiment/pages/Page08_SolutionDesign';
import Page09PlanOptimize from '@submodules/g4-experiment/pages/Page09_PlanOptimize';

/**
 * HCI-CP-03 AC06：旧 g4 时间线（Page08/09 + useTimelineDragDrop）状态
 * 覆盖/答案失联风险的**实际复现证据**（只读操作旧页面源码，零改动）。
 *
 * harness 说明：jsdom 缺少 createSVGPoint / getScreenCTM /
 * setPointerCapture（实测 undefined），本文件在原型上补最小 polyfill——
 * 恒等 CTM（client 坐标 = SVG 用户坐标）与空指针捕获。这是测试 harness
 * 的几何替身（真实浏览器中 CTM 由布局给出），不影响被验证的状态流转
 * （updater 副作用、setTimeout 延迟回调、答案收集链）。
 *
 * g4 几何（来自源码常量）：调色板块自 x=40 间距 20 排布于 y=25；
 * Page08 solution1 mainY=145/subY=215，solution2 mainY=375/subY=445；
 * Page09 improved mainY=145/subY=215；吸附阈值 25px。
 */

const identityMatrix = { inverse: () => identityMatrix };
const svgPoint = () => {
  const point = {
    x: 0,
    y: 0,
    matrixTransform: (_matrix: unknown) => ({ x: point.x, y: point.y }),
  };
  return point;
};

let polyfillsInstalled = false;
const installLegacySvgPolyfills = () => {
  if (polyfillsInstalled) {
    return;
  }
  polyfillsInstalled = true;
  const svgCtor = Object.getPrototypeOf(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  // @ts-expect-error 测试 polyfill：jsdom 未实现 SVG 几何 API
  svgCtor.createSVGPoint = function createSVGPoint() {
    return svgPoint();
  };
  // @ts-expect-error 测试 polyfill：恒等 CTM（client = 用户坐标）
  svgCtor.getScreenCTM = function getScreenCTM() {
    return identityMatrix;
  };
  // 指针捕获 polyfill 挂到 Element.prototype（HTML 与 SVG 元素的共同祖先：
  // 旧 hook 会在 SVG <g>（块）上调用 setPointerCapture）
  // @ts-expect-error 测试 polyfill：jsdom 未实现指针捕获
  Element.prototype.setPointerCapture = function setPointerCapture() {};
  // @ts-expect-error 测试 polyfill
  Element.prototype.releasePointerCapture = function releasePointerCapture() {};
};

interface G4StateProbe {
  operations: Array<Record<string, any>>;
  answers: Array<Record<string, any>>;
}

/** 订阅 G4Context 状态（真实 reducer 通路），把 operations/answers 暴露给断言 */
const G4StateProbe = ({ sink }: { sink: React.RefObject<G4StateProbe> }) => {
  const { state } = useG4Context();
  sink.current = {
    operations: state.operations,
    answers: state.answers,
  };
  return null;
};

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * g4 调色板源码几何：块自 x=40 起、间距 20、y=25（洗水壶40/烧热水100/
 * 灌水520/整理背包620/吃早饭720）；块面文本为序号符号（Page08/09 的
 * ORDER_LABELS 覆写 label），故按符号定位调色板块。
 */
const LEGACY_PALETTE_X: Record<string, number> = {
  '①': 40,
  '②': 100,
  '③': 520,
  '④': 620,
  '⑤': 720,
};

/**
 * 在旧页面真实 SVG 画布上驱动一次拖拽（pointerdown 在活动条，move/up 在 svg）。
 * preferPlaced=true 时取同符号的最后一个 <g>（已放置克隆块渲染在调色板之后）。
 */
const legacyDrag = async (
  boardLabel: string,
  blockSymbol: string,
  to: { x: number; y: number },
  options: { preferPlaced?: boolean; from?: { x: number; y: number } } = {}
) => {
  const svg = screen.getByLabelText(boardLabel);
  const groups = Array.from(svg.querySelectorAll('g')).filter(g =>
    g.textContent?.includes(blockSymbol)
  );
  expect(groups.length).toBeGreaterThan(0);
  const target = options.preferPlaced ? groups[groups.length - 1] : groups[0];
  const fromX = LEGACY_PALETTE_X[blockSymbol];
  expect(fromX).toBeDefined();
  // 旧 hook 以 state 闭包（draggingBlock/offset）驱动，事件间需独立 act
  // 边界让 React 刷新渲染（真实浏览器中各事件是独立宏任务，天然刷新）
  const from = options.from ?? { x: fromX + 20, y: 25 + 24 };
  await act(async () => {
    fireEvent.pointerDown(target!, {
      pointerId: 7,
      button: 0,
      clientX: from.x,
      clientY: from.y,
    });
  });
  await act(async () => {
    fireEvent.pointerMove(svg, { pointerId: 7, clientX: to.x, clientY: to.y });
  });
  await act(async () => {
    fireEvent.pointerUp(svg, { pointerId: 7, clientX: to.x, clientY: to.y });
  });
  await act(async () => {
    await sleep(10); // 旧实现 onTaskPlaced 走 setTimeout(0)
  });
};

beforeEach(() => {
  installLegacySvgPolyfills();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('legacy g4 Page08 answer-disconnect evidence (HCI-CP-03 AC06)', () => {
  it('E1 (reproduced): placed tasks never reach the collected 方案 answers — screen and submitted answer diverge', async () => {
    const sink: React.RefObject<G4StateProbe> = { current: { operations: [], answers: [] } };
    render(
      <G4Provider>
        <Page08SolutionDesign />
        <G4StateProbe sink={sink} />
      </G4Provider>
    );

    // 实际拖动：洗水壶 → solution1 主线（mainY=145；块高 48，指针 y=169 使块贴合主行）
    await legacyDrag('任务条拖放区域', '①', { x: 260, y: 169 });

    // 拖放已被旧页面记录（task_drop 事件 + 画面上 solution1 出现已放置块）
    const svg = screen.getByLabelText('任务条拖放区域');
    const symbolGroups = Array.from(svg.querySelectorAll('g')).filter(g =>
      g.textContent?.includes('①')
    );
    // 画面回归：调色板块之外出现已放置克隆块（初始 1 个 ① → 2 个）
    expect(symbolGroups.length).toBe(2);
    const dropOps = sink.current.operations.filter(op => op.eventType === 'drag_start' || op.eventType === 'task_drop');
    expect(dropOps.map(op => op.eventType)).toEqual(['drag_start', 'task_drop']);
    const dropValue = JSON.parse(
      sink.current.operations.find(op => op.eventType === 'task_drop')!.value
    );
    expect(dropValue).toMatchObject({ taskId: 'task-1' });

    // 失联证据：方案一收集到的答案 tasks 永远为空（页面从未把放置写入 solutions）
    const planAnswers = sink.current.answers.filter(a => a.targetElement === '方案一');
    expect(planAnswers.length).toBeGreaterThan(0);
    planAnswers.forEach(answer => {
      expect(JSON.parse(answer.value).tasks).toEqual([]);
    });
  });

  it('E2 (reproduced): unfinished attempts leave only drag_start — no end fact, no outcome evidence', async () => {
    const sink: React.RefObject<G4StateProbe> = { current: { operations: [], answers: [] } };
    render(
      <G4Provider>
        <Page08SolutionDesign />
        <G4StateProbe sink={sink} />
      </G4Provider>
    );

    // 拿起烧热点后释放在调色板与方案一之间的空白带（y=100，无任何结局记录）
    await legacyDrag('任务条拖放区域', '②', { x: 300, y: 100 });

    const types = sink.current.operations.map(op => op.eventType);
    expect(types).toContain('drag_start');
    expect(types).not.toContain('task_drop');
    expect(types).not.toContain('drag_end');
    expect(types).not.toContain('task_remove');
  });

  it('E3 (not reproduced): StrictMode double rendering does not corrupt placements or duplicate drops on the old pages', async () => {
    const sink: React.RefObject<G4StateProbe> = { current: { operations: [], answers: [] } };
    render(
      <React.StrictMode>
        <G4Provider>
          <Page08SolutionDesign />
          <G4StateProbe sink={sink} />
        </G4Provider>
      </React.StrictMode>
    );

    // 两次完整放置 + 一次把已放置块拖到区域外（触发旧 hook 的移除分支：
    // onTaskRemoved 在 setPlacedBlocks updater 内被调用——Page08 传 null）
    await legacyDrag('任务条拖放区域', '①', { x: 260, y: 169 });
    const svgE3 = screen.getByLabelText('任务条拖放区域');
    const countOne = () =>
      Array.from(svgE3.querySelectorAll('g')).filter(g => g.textContent?.includes('①')).length;
    // 画面链完整断言（R2e）：放置后调色板+克隆共 2 个 ①
    expect(countOne()).toBe(2);
    await legacyDrag('任务条拖放区域', '①', { x: 300, y: 100 }, { preferPlaced: true, from: { x: 260, y: 169 } });

    const drops = sink.current.operations.filter(op => op.eventType === 'task_drop');
    expect(drops).toHaveLength(1); // StrictMode 未造成 TASK_DROP 重复
    // 画面链完整断言（R2e）：拖到区域外触发旧 hook 移除分支后回到 1 个
    // （2→1 全链：StrictMode 双渲染下放置与移除的画面状态均未被破坏）
    expect(countOne()).toBe(1);
    // 答案侧依旧不含放置（与 E1 一致），但状态未被双渲染破坏
    sink.current.answers
      .filter(a => a.targetElement === '方案一')
      .forEach(answer => {
        expect(JSON.parse(answer.value).tasks).toEqual([]);
      });
  });
});

describe('legacy g4 Page09 evidence (HCI-CP-03 AC06)', () => {
  const renderPage09WithImproved = async (strict = false) => {
    const sink: React.RefObject<G4StateProbe> = { current: { operations: [], answers: [] } };
    const tree = strict ? (
      <React.StrictMode>
        <G4Provider>
          <Page09PlanOptimize />
          <G4StateProbe sink={sink} />
        </G4Provider>
      </React.StrictMode>
    ) : (
      <G4Provider>
        <Page09PlanOptimize />
        <G4StateProbe sink={sink} />
      </G4Provider>
    );
    render(tree);
    // 选择"否"后改进方案画布出现
    await act(async () => {
      fireEvent.click(screen.getAllByRole('radio')[1]); // 否
    });
    return sink;
  };

  it('E4 (page09 captures placed tasks, appending one answer entry per drag — history noise, not loss)', async () => {
    const sink = await renderPage09WithImproved();

    await legacyDrag('改进方案拖放区域', '①', { x: 260, y: 169 });
    const afterFirst = sink.current.answers.filter(a => a.targetElement === '改进方案');
    expect(afterFirst).toHaveLength(1);
    expect(JSON.parse(afterFirst[0].value).tasks).toHaveLength(1);

    await legacyDrag('改进方案拖放区域', '②', { x: 300, y: 169 });
    const afterSecond = sink.current.answers.filter(a => a.targetElement === '改进方案');
    // 逐拖追加（历史条目），最新条目与画面一致——无覆盖丢失
    expect(afterSecond).toHaveLength(2);
    expect(JSON.parse(afterSecond[1].value).tasks).toHaveLength(2);
    expect(JSON.parse(afterSecond[0].value).tasks).toHaveLength(1);
  });

  it('E5 (not reproduced): StrictMode does not duplicate Page09 answer entries per drag', async () => {
    const sink = await renderPage09WithImproved(true);

    await legacyDrag('改进方案拖放区域', '①', { x: 260, y: 169 });
    const entries = sink.current.answers.filter(a => a.targetElement === '改进方案');
    expect(entries).toHaveLength(1);
    expect(JSON.parse(entries[0].value).tasks).toHaveLength(1);
  });
});
