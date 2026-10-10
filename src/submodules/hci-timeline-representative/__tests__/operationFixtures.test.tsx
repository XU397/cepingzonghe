import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import HCITimelineRepresentativePage from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

/**
 * HCI-CP-03 S6：真实操作 fixture 导出与防漂移（AC05）。
 *
 * fixture 来自真实组件交互（pointer 事件驱动真实页面与共享时间线编排板），
 * 通过页面捕获缝隙注入固定时钟/ID 工厂后字节可复现：
 * - operation fixture：两套方案上的完整学生旅程——完成（放置/调整/移回）、
 *   取消、区域外结束、重置与多实例操作，经统一提交链（l2-trace + 任务级
 *   校验器）捕获的真实 mark。
 *
 * 再生成：HCI_UPDATE_FIXTURES=1 npx vitest run <本文件>
 * 默认运行做字节级漂移守卫 + manifest hash 与文件实算一致性校验。
 *
 * 严格全成功门控（承接 CP-02 遗留 P3 的加强版）：UPDATE 模式先在内存完成
 * 全部生成与校验，任一步失败即抛错且**零写入**；只有生成+校验全部成功才
 * 写出 fixture 并刷新 manifest sha256——不存在"部分生成后刷新 manifest"路径。
 */

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
const normalizeEol = (text: string) => text.replace(/\r\n/g, '\n');

const FIXTURES_DIR = path.join(
  process.cwd(),
  'src/submodules/hci-timeline-representative/fixtures'
);
const OPERATION_FIXTURE_FILE = 'timeline-page-operation-fixture.json';
const POINTERCANCEL_FIXTURE_FILE = 'timeline-page-pointercancel-fixture.json';
const MANIFEST_FILE = 'fixtures-manifest.json';
const ALL_FIXTURE_FILES = [OPERATION_FIXTURE_FILE, POINTERCANCEL_FIXTURE_FILE];
const UPDATE_MODE = process.env.HCI_UPDATE_FIXTURES === '1';

interface CapturedSubmission {
  mark: Record<string, any>;
}

/** 固定步进时钟：每次调用前进 1s（事件时间单调、字节可复现） */
const createSteppingClock = () => {
  let ticks = 0;
  return () => new Date(Date.parse('2026-10-10T10:00:00+08:00') + ticks++ * 1000);
};

/** 确定性 trace/submit ID 工厂 */
const createDeterministicIdFactories = () => {
  let traceCounter = 0;
  let submitCounter = 0;
  return {
    traceIdFactory: {
      traceId: () => `trace_fixture_${String(++traceCounter).padStart(3, '0')}`,
    },
    submitAttemptIdFactory: () => `submit_fixture_${String(++submitCounter).padStart(3, '0')}`,
  };
};

const boardOf = (instanceId: string) =>
  screen
    .getAllByRole('region')
    .find(el => el.dataset.declarativeInstance === instanceId)!;

const paletteItemIn = (instanceId: string, itemId: string) =>
  boardOf(instanceId).querySelector(`[data-timeline-item="${itemId}"]`) as HTMLElement;

const placedItemsIn = (instanceId: string) =>
  Array.from(boardOf(instanceId).querySelectorAll('[data-timeline-placement]'));

const dragTo = (
  instanceId: string,
  itemId: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  startElOverride?: HTMLElement
) => {
  const el = startElOverride ?? paletteItemIn(instanceId, itemId);
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 7, clientX: from.x, clientY: from.y });
    fireEvent.pointerMove(el, { pointerId: 7, clientX: to.x - 10, clientY: to.y });
    fireEvent.pointerUp(el, { pointerId: 7, clientX: to.x, clientY: to.y });
  });
};

/**
 * 两套方案完整学生旅程：
 * - 方案一：放置洗水壶（complete）→ 放置烧热水（complete，与洗水壶并行）
 *   → 拿起吃早饭放回调色板（cancel）→ 拿起整理背包释放在空白带
 *   （outside_target）→ 重置本方案（重置隔离，无 L2 事件）；
 * - 方案二：放置灌水（complete）→ 调整到并行线（complete）→ 移回调色板
 *   （complete，移除）→ 放置洗水壶（complete）；
 * - 提交（success，actor=student）。
 */
const driveOperationScript = async (captured: CapturedSubmission) => {
  const submitImpl = vi.fn(async (payload: { mark: unknown }) => {
    captured.mark = payload.mark as Record<string, any>;
    return { code: 200, msg: 'ok' };
  });
  const clock = createSteppingClock();
  const ids = createDeterministicIdFactories();
  render(
    <HCITimelineRepresentativePage
      userContext={{ batchCode: 'HCI_TL_BATCH', examNo: 'HCI_TL_001' }}
      submitImpl={submitImpl}
      traceClock={clock}
      traceIdFactory={ids.traceIdFactory}
      submitAttemptIdFactory={ids.submitAttemptIdFactory}
    />
  );

  // 方案一
  dragTo('inst_plan_one', 'task_wash_kettle', { x: 60, y: 40 }, { x: 260, y: 160 });
  dragTo('inst_plan_one', 'task_boil_water', { x: 120, y: 40 }, { x: 68, y: 240 });
  dragTo('inst_plan_one', 'task_breakfast', { x: 720, y: 40 }, { x: 700, y: 40 });
  dragTo('inst_plan_one', 'task_pack_bag', { x: 620, y: 40 }, { x: 300, y: 95 });
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: '重置方案 inst_plan_one' }));
  });
  // 方案二
  dragTo('inst_plan_two', 'task_fill_thermos', { x: 540, y: 40 }, { x: 220, y: 160 });
  const placedFill = placedItemsIn('inst_plan_two')[0];
  dragTo('inst_plan_two', 'task_fill_thermos', { x: 220, y: 160 }, { x: 420, y: 240 }, placedFill);
  const placedFillAfter = placedItemsIn('inst_plan_two')[0];
  dragTo('inst_plan_two', 'task_fill_thermos', { x: 420, y: 240 }, { x: 700, y: 40 }, placedFillAfter);
  dragTo('inst_plan_two', 'task_wash_kettle', { x: 60, y: 40 }, { x: 260, y: 160 });

  // 画面终态：方案一空（重置），方案二 1 项（洗水壶主线 minute 5）
  expect(placedItemsIn('inst_plan_one')).toHaveLength(0);
  expect(placedItemsIn('inst_plan_two')).toHaveLength(1);

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
  });
  await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
  return captured.mark;
};

/**
 * pointercancel 旅程（修复轮 F4）：放置一次（complete）后开始第二次拖拽并
 * 被系统中断（pointercancel→cancel，close_reason=pointercancel）→ 提交。
 * 覆盖"系统中断不推断为放弃/错误，尝试事实保留"的独立证据。
 */
const drivePointercancelScript = async (captured: CapturedSubmission) => {
  const submitImpl = vi.fn(async (payload: { mark: unknown }) => {
    captured.mark = payload.mark as Record<string, any>;
    return { code: 200, msg: 'ok' };
  });
  const clock = createSteppingClock();
  const ids = createDeterministicIdFactories();
  render(
    <HCITimelineRepresentativePage
      userContext={{ batchCode: 'HCI_TL_BATCH', examNo: 'HCI_TL_004' }}
      submitImpl={submitImpl}
      traceClock={clock}
      traceIdFactory={ids.traceIdFactory}
      submitAttemptIdFactory={ids.submitAttemptIdFactory}
    />
  );

  // 完成一次放置：洗水壶 → 主线 minute 5
  const wash = boardOf('inst_plan_one').querySelector(
    '[data-timeline-item="task_wash_kettle"]'
  ) as HTMLElement;
  const boardSurface = boardOf('inst_plan_one').querySelector(
    '[data-timeline-board]'
  ) as HTMLElement;
  act(() => {
    fireEvent.pointerDown(wash, { pointerId: 7, clientX: 60, clientY: 40 });
    fireEvent.pointerMove(boardSurface, { pointerId: 7, clientX: 250, clientY: 150 });
    fireEvent.pointerUp(boardSurface, { pointerId: 7, clientX: 260, clientY: 160 });
  });
  // 第二次拖拽被系统中断：烧热点拿起后触发 pointercancel
  const boil = boardOf('inst_plan_one').querySelector(
    '[data-timeline-item="task_boil_water"]'
  ) as HTMLElement;
  act(() => {
    fireEvent.pointerDown(boil, { pointerId: 8, clientX: 120, clientY: 40 });
    fireEvent.pointerMove(boardSurface, { pointerId: 8, clientX: 300, clientY: 200 });
    fireEvent.pointerCancel(boardSurface, { pointerId: 8, clientX: 300, clientY: 200 });
  });

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
  });
  await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
  return captured.mark;
};

const buildPointercancelFixture = (mark: Record<string, any>) => ({
  fixture_id: 'hci-timeline-page-pointercancel-fixture-1',
  description:
    '时间线方案代表页：放置（complete）后开始第二次拖拽即被系统中断（pointercancel → cancel，close_reason=pointercancel），经统一提交链捕获的真实 mark——覆盖拖拽被系统中断时尝试事实保留的独立证据',
  capture: {
    batchCode: 'HCI_TL_BATCH',
    examNo: 'HCI_TL_004',
    mark,
  },
});

const buildOperationFixture = (mark: Record<string, any>) => ({
  fixture_id: 'hci-timeline-page-operation-fixture-1',
  description:
    '时间线方案代表页：两套独立方案上的完整学生操作（完成放置/调整/移回调色板、取消、区域外结束、重置与多实例隔离），经统一提交链（l2-trace + 任务级校验器）捕获的真实 mark',
  capture: {
    batchCode: 'HCI_TL_BATCH',
    examNo: 'HCI_TL_001',
    mark,
  },
});

const serializeFixture = (fixture: unknown) => `${JSON.stringify(fixture, null, 2)}\n`;

const buildValidator = () =>
  createTaskTraceValidator({
    fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
    contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
    schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
  });

/** 本轮 UPDATE 模式实际再生成的文件（严格全成功门控的白名单） */
const regeneratedFiles = new Set<string>();

const writeIfUpdateMode = async (fileName: string, text: string) => {
  if (!UPDATE_MODE) {
    return;
  }
  await mkdir(FIXTURES_DIR, { recursive: true });
  await writeFile(path.join(FIXTURES_DIR, fileName), text, 'utf8');
  regeneratedFiles.add(fileName);
};

/**
 * 严格全成功门控（修复轮 F4 固化）：仅当本轮真实再生成文件覆盖 manifest
 * 全部 fixture 条目时才刷新 sha256；缺失即抛错且 manifest 零写入。
 */
const refreshManifestHashesInUpdateMode = async () => {
  if (!UPDATE_MODE || regeneratedFiles.size === 0) {
    return;
  }
  const manifestPath = path.join(FIXTURES_DIR, MANIFEST_FILE);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const missing = manifest.fixtures
    .map((fixture: { file: string }) => fixture.file)
    .filter((file: string) => !regeneratedFiles.has(file));
  if (missing.length > 0) {
    throw new Error(
      `[fixtures] UPDATE 模式刷新要求全部 fixture 再生成成功；本轮缺失：${missing.join(', ')}（manifest 未被刷新）`
    );
  }
  for (const fixture of manifest.fixtures) {
    const raw = normalizeEol(await readFile(path.join(FIXTURES_DIR, fixture.file), 'utf8'));
    fixture.sha256 = sha256(raw);
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}
`, 'utf8');
};

describe('operation fixtures: regenerate + drift guard (HCI-CP-03 AC05)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('both fixtures regenerate through a single success path and stay byte-identical (R2c)', async () => {
    // 生成阶段（零写入）：两个旅程全部在内存生成并通过任务校验器——
    // 任一生成/校验失败即抛错，不写任何文件（R2c：不存在"第一份已落盘、
    // 第二份失败"的部分发布路径）
    const capturedOperation: CapturedSubmission = { mark: {} };
    const operationMark = await driveOperationScript(capturedOperation);
    expect(() => buildValidator()(operationMark)).not.toThrow();
    const operationText = serializeFixture(buildOperationFixture(operationMark));

    cleanup(); // 两个真实页面渲染互不串扰（卸载首个页面再渲染第二个）

    const capturedPointercancel: CapturedSubmission = { mark: {} };
    const pointercancelMark = await drivePointercancelScript(capturedPointercancel);
    expect(() => buildValidator()(pointercancelMark)).not.toThrow();
    const pointercancelText = serializeFixture(buildPointercancelFixture(pointercancelMark));

    if (UPDATE_MODE) {
      // 全部生成+校验成功后才写任何文件，随后统一刷新 manifest
      // （严格全成功门控：再生成集合必须覆盖 manifest 全部条目）
      await writeIfUpdateMode(OPERATION_FIXTURE_FILE, operationText);
      await writeIfUpdateMode(POINTERCANCEL_FIXTURE_FILE, pointercancelText);
      await refreshManifestHashesInUpdateMode();
    }

    const committedOperation = await readFile(
      path.join(FIXTURES_DIR, OPERATION_FIXTURE_FILE),
      'utf8'
    );
    expect(normalizeEol(committedOperation)).toBe(operationText);
    const committedPointercancel = await readFile(
      path.join(FIXTURES_DIR, POINTERCANCEL_FIXTURE_FILE),
      'utf8'
    );
    expect(normalizeEol(committedPointercancel)).toBe(pointercancelText);
  });
});

describe('committed fixtures: rule-test ready validation (HCI-CP-03 AC05)', () => {
  const readFixtureMark = async (fileName: string) => {
    const raw = await readFile(path.join(FIXTURES_DIR, fileName), 'utf8');
    return (JSON.parse(normalizeEol(raw)) as { capture: { mark: unknown } }).capture.mark;
  };

  it('operation fixture passes the task-level L2 trace validator', async () => {
    const mark = await readFixtureMark(OPERATION_FIXTURE_FILE);
    expect(() => buildValidator()(mark)).not.toThrow();
  });

  it('pointercancel fixture passes the validator and carries the interruption evidence', async () => {
    const mark = (await readFixtureMark(POINTERCANCEL_FIXTURE_FILE)) as Record<string, any>;
    expect(() => buildValidator()(mark)).not.toThrow();
    const operationList = mark.operationList as Array<Record<string, any>>;
    const ends = operationList.filter(op => op.eventType === 'DRAG_END');
    expect(ends.map(op => op.value.drag_outcome)).toEqual(['complete', 'cancel']);
    const interrupted = ends[1];
    expect(interrupted.value.metadata.close_reason).toBe('pointercancel');
    expect('value_after' in interrupted.value).toBe(false);
    // 中断尝试不改变答案：最终方案仅含第一次放置
    const planOne = JSON.parse(
      (mark.answerList as Array<{ targetElement: string; value: string }>).find(a =>
        a.targetElement.includes('方案一')
      )!.value
    );
    expect(planOne.placements).toHaveLength(1);
  });

  it('operation fixture carries all four outcomes, pairing and multi-instance evidence', async () => {
    const mark = (await readFixtureMark(OPERATION_FIXTURE_FILE)) as Record<string, any>;
    const operationList = mark.operationList as Array<Record<string, any>>;

    expect(operationList.filter(op => op.eventType === 'START_PAGE')).toHaveLength(1);
    expect(operationList.filter(op => op.eventType === 'CONTENT_EXPOSE')).toHaveLength(1);

    const starts = operationList.filter(op => op.eventType === 'DRAG_START');
    const ends = operationList.filter(op => op.eventType === 'DRAG_END');
    // 8 次尝试：方案一 4 + 方案二 4，全部成对
    expect(starts).toHaveLength(8);
    expect(ends).toHaveLength(8);
    expect(ends.map(op => op.value.drag_outcome).sort()).toEqual([
      'cancel',
      'complete',
      'complete',
      'complete',
      'complete',
      'complete',
      'outside_target',
      'complete',
    ].sort());
    // 按实例前缀隔离的 drag_id 配对
    const startIds = starts.map(op => op.value.drag_id);
    const endIds = ends.map(op => op.value.drag_id);
    expect(startIds.sort()).toEqual(endIds.sort());
    expect(startIds.filter(id => id.startsWith('inst_plan_one_'))).toHaveLength(4);
    expect(startIds.filter(id => id.startsWith('inst_plan_two_'))).toHaveLength(4);
    // actor 与实例归属
    ends.forEach(op => {
      expect(op.value.metadata.actor).toBe('student');
    });
    starts.forEach(op => {
      expect(op.value.metadata.source_instance_id).toMatch(/^inst_plan_(one|two)$/);
    });
    // complete 的 target_instance_id 均为已注册方案实例
    ends
      .filter(op => op.value.drag_outcome === 'complete')
      .forEach(op => {
        expect(op.value.target_instance_id).toMatch(/^inst_plan_(one|two)$/);
        expect(op.value.value_after).toBeDefined();
      });
    // outside_target 保留落点区域与前置状态
    const outside = ends.find(op => op.value.drag_outcome === 'outside_target')!;
    expect(outside.value.drop_zone_id).toBe('zone_board_void');
    expect(outside.value.value_before).toBeDefined();
    // cancel 不带 value_after（答案未变）
    const cancel = ends.find(op => op.value.drag_outcome === 'cancel')!;
    expect('value_after' in cancel.value).toBe(false);
    // 提交收尾
    const attempts = operationList.filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(attempts).toHaveLength(1);
    expect(attempts[0].value.validation_status).toBe('success');
    expect(attempts[0].value.metadata.actor).toBe('student');
  });

  it('operation fixture final answers match the screen state and derive serial/parallel facts', async () => {
    const mark = (await readFixtureMark(OPERATION_FIXTURE_FILE)) as Record<string, any>;
    const answerList = mark.answerList as Array<{ targetElement: string; value: string }>;
    expect(answerList).toHaveLength(2);
    const planOne = JSON.parse(
      answerList.find(a => a.targetElement.includes('方案一'))!.value
    );
    const planTwo = JSON.parse(
      answerList.find(a => a.targetElement.includes('方案二'))!.value
    );
    // 方案一被重置 → 空；方案二终态仅洗水壶（灌水被调整后移回）
    expect(planOne).toEqual({ placements: [], relationships: [] });
    expect(planTwo.placements).toEqual([
      {
        placementId: 'inst_plan_two_p2',
        itemId: 'task_wash_kettle',
        trackId: 'track_main',
        startMinute: 5,
        durationMinutes: 1,
      },
    ]);
    expect(planTwo.relationships).toEqual([]);
    // 调整链证据：方案二灌水的 complete END 序列（放置→调整→移回）前后状态齐全
    const fillEnds = (mark.operationList as Array<Record<string, any>>).filter(
      op =>
        op.eventType === 'DRAG_END' &&
        op.value.item_id === 'task_fill_thermos'
    );
    expect(fillEnds.map(op => op.value.value_after.placements.length)).toEqual([1, 1, 0]);
  });

  it('fixtures manifest records identities and component test provenance', async () => {
    const raw = await readFile(path.join(FIXTURES_DIR, MANIFEST_FILE), 'utf8');
    const manifest = JSON.parse(normalizeEol(raw));
    expect(manifest.module_id).toBe('hci-timeline-representative');
    expect(manifest.declaration_version).toBe(runtimeArtifacts.declarationVersion);
    expect(manifest.bundle_hash).toBe(runtimeArtifacts.bundleHash);
    expect(manifest.contract).toEqual({
      file: 'hci_common_l2_contract.v1.1.0.json',
      sha256: 'e70b13bb7bb49ca7ebba6ad537b141f76118eb2619c85a6b3aa7b78d15b5ff75',
    });
    expect(manifest.fixtures.map(fixture => fixture.file)).toEqual(ALL_FIXTURE_FILES);
    for (const fixture of manifest.fixtures) {
      const fixtureRaw = normalizeEol(
        await readFile(path.join(FIXTURES_DIR, fixture.file), 'utf8')
      );
      expect(fixture.sha256).toBe(sha256(fixtureRaw));
      const sources: string[] = Array.isArray(fixture.component_test_source)
        ? fixture.component_test_source
        : [fixture.component_test_source];
      expect(
        sources.some(source =>
          source.includes(
            'src/submodules/hci-timeline-representative/__tests__/operationFixtures.test.tsx'
          )
        )
      ).toBe(true);
    }
  });
});
