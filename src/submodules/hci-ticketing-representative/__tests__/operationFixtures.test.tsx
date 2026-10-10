import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import HCITicketingRepresentativePage from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

/**
 * HCI-CP-04 S5：真实操作 fixture 导出与防漂移（AC05）。
 *
 * fixture 来自真实组件交互（点击/输入驱动三个共享机制），通过页面捕获
 * 缝隙注入固定时钟/ID 工厂后字节可复现：
 * - operation fixture：完整学生旅程——路线查看与改选、里程填写、筛选
 *   点亮/取消/多选、推荐车次、键盘计价与总价，经统一提交链
 *   （l2-trace + 任务级校验器）捕获的真实 mark；
 * - boundary fixture：边界路径——必答不满足的 blocked 提交留痕 →
 *   补齐最小有效操作 → success 提交（两次 SUBMIT_ATTEMPT 均留痕）。
 *
 * 再生成：HCI_UPDATE_FIXTURES=1 npx vitest run <本文件>
 * 默认运行做字节级漂移守卫 + manifest hash 与文件实算一致性校验。
 *
 * 严格全成功门控（CP-03 固化模式）：UPDATE 模式先在内存完成全部生成与
 * 校验，任一步失败即抛错且**零写入**；全部成功后才写出 fixture 并刷新
 * manifest sha256（再生成集合必须覆盖 manifest 全部条目）。
 */

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
const normalizeEol = (text: string) => text.replace(/\r\n/g, '\n');

const FIXTURES_DIR = path.join(
  process.cwd(),
  'src/submodules/hci-ticketing-representative/fixtures'
);
const OPERATION_FIXTURE_FILE = 'ticketing-page-operation-fixture.json';
const BOUNDARY_FIXTURE_FILE = 'ticketing-page-boundary-fixture.json';
const MANIFEST_FILE = 'fixtures-manifest.json';
const ALL_FIXTURE_FILES = [OPERATION_FIXTURE_FILE, BOUNDARY_FIXTURE_FILE];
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

const blockOf = (instanceId: string) =>
  screen
    .getAllByRole('region')
    .find(el => el.dataset.declarativeInstance === instanceId)!;

const routeButtonIn = (instanceId: string, routeId: string) =>
  blockOf(instanceId).querySelector(`[data-route-button="${routeId}"]`) as HTMLElement;

const mileageInputIn = (instanceId: string, routeId: string) =>
  blockOf(instanceId).querySelector(`[data-mileage-input="${routeId}"]`) as HTMLInputElement;

const starIn = (instanceId: string, itemId: string) =>
  blockOf(instanceId).querySelector(`[data-filter-item="${itemId}"]`) as HTMLElement;

const keyIn = (instanceId: string, key: string) =>
  blockOf(instanceId).querySelector(`[data-pricing-key="${key}"]`) as HTMLElement;

const totalInputIn = (instanceId: string) =>
  blockOf(instanceId).querySelector('[data-total-price-input]') as HTMLInputElement;

const renderPage = (captured: CapturedSubmission, examNo: string) => {
  const submitImpl = vi.fn(async (payload: { mark: unknown }) => {
    captured.mark = payload.mark as Record<string, any>;
    return { code: 200, msg: 'ok' };
  });
  const clock = createSteppingClock();
  const ids = createDeterministicIdFactories();
  render(
    <HCITicketingRepresentativePage
      userContext={{ batchCode: 'HCI_TK_BATCH', examNo }}
      submitImpl={submitImpl}
      traceClock={clock}
      traceIdFactory={{
        traceId: ids.traceIdFactory.traceId,
        // blocked 提交走 logger.submitAttempt 的 idFactory：注入同一工厂，
        // 与 success 路径共享同一单调序列（字节可复现）
        submitAttemptId: ids.submitAttemptIdFactory,
      }}
      submitAttemptIdFactory={ids.submitAttemptIdFactory}
    />
  );
  return { submitImpl };
};

const clickNext = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
  });

/**
 * 完整学生旅程（operation fixture）：
 * - 地图：查看路线 2 → 改选路线 5 → 回到路线 1（改选链 + 重复查看留痕），
 *   填写路线 1 里程（窗内先填 79 再修正为 7.9——按合同合并粒度上报）、
 *   路线 5 里程 7.88；
 * - 筛选（全部车次）：点亮 D175 → 点亮 C751 → 取消 C751（取消路径）→ 点亮 D163；
 * - 推荐车次：点亮 D175；
 * - 计价：键盘输入 148×2+56、回车换行另列 112÷2，总价填 352 后修正为 353
 *   （窗内修正按合并粒度上报）；
 * - 提交（success，actor=student）。
 */
const driveOperationScript = async (captured: CapturedSubmission) => {
  const { submitImpl } = renderPage(captured, 'HCI_TK_001');

  // 地图路线查看与改选
  act(() => {
    fireEvent.click(routeButtonIn('inst_route_map', 'route_2'));
    fireEvent.click(routeButtonIn('inst_route_map', 'route_5'));
    fireEvent.click(routeButtonIn('inst_route_map', 'route_1'));
  });
  // 里程：路线 1 先填 79 再修正为 7.9（输入框内修正）；路线 5 填 7.88
  const route1 = mileageInputIn('inst_route_map', 'route_1');
  const route5 = mileageInputIn('inst_route_map', 'route_5');
  act(() => {
    fireEvent.focus(route1);
    fireEvent.change(route1, { target: { value: '79' } });
    fireEvent.change(route1, { target: { value: '7.9' } });
    fireEvent.blur(route1);
    fireEvent.focus(route5);
    fireEvent.change(route5, { target: { value: '7.88' } });
    fireEvent.blur(route5);
  });
  // 筛选（inst_filter_all）：点亮 → 取消 → 再点亮（多选 + 取消路径）
  act(() => {
    fireEvent.click(starIn('inst_filter_all', 'train_d175'));
    fireEvent.click(starIn('inst_filter_all', 'train_c751'));
    fireEvent.click(starIn('inst_filter_all', 'train_c751'));
    fireEvent.click(starIn('inst_filter_all', 'train_d163'));
  });
  // 推荐车次（inst_filter_final）
  act(() => {
    fireEvent.click(starIn('inst_filter_final', 'train_d175'));
  });
  // 计价键盘：148×2+56 回车后另列 112÷2；总价 352 修正为 353
  ['1', '4', '8', '×', '2', '+', '5', '6'].forEach(key => {
    act(() => {
      fireEvent.click(keyIn('inst_pricing', key));
    });
  });
  act(() => {
    fireEvent.click(keyIn('inst_pricing', '↵'));
  });
  ['1', '1', '2', '÷', '2'].forEach(key => {
    act(() => {
      fireEvent.click(keyIn('inst_pricing', key));
    });
  });
  const total = totalInputIn('inst_pricing');
  act(() => {
    fireEvent.focus(total);
    fireEvent.change(total, { target: { value: '352' } });
    fireEvent.change(total, { target: { value: '353' } });
    fireEvent.blur(total);
  });

  await clickNext();
  await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
  return captured.mark;
};

/**
 * 边界路径旅程（boundary fixture）：
 * - 空白状态提交 → SUBMIT_ATTEMPT(blocked, actor=student, 四个缺失字段)；
 * - 补齐最小有效操作（改选路线、两条里程、两个筛选实例各点亮一条、
 *   键盘最小算式与总价）→ SUBMIT_ATTEMPT(success)；
 * - 两次尝试均留痕且经任务校验器。
 */
const driveBoundaryScript = async (captured: CapturedSubmission) => {
  const { submitImpl } = renderPage(captured, 'HCI_TK_002');

  // 空白提交：blocked 留痕，不发起请求
  await clickNext();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(submitImpl).not.toHaveBeenCalled();

  // 补齐最小有效操作
  act(() => {
    fireEvent.click(routeButtonIn('inst_route_map', 'route_3'));
    fireEvent.click(routeButtonIn('inst_route_map', 'route_1'));
  });
  const route1 = mileageInputIn('inst_route_map', 'route_1');
  const route5 = mileageInputIn('inst_route_map', 'route_5');
  act(() => {
    fireEvent.focus(route1);
    fireEvent.change(route1, { target: { value: '7.9' } });
    fireEvent.blur(route1);
    fireEvent.focus(route5);
    fireEvent.change(route5, { target: { value: '7.88' } });
    fireEvent.blur(route5);
  });
  act(() => {
    fireEvent.click(starIn('inst_filter_all', 'train_d175'));
    fireEvent.click(starIn('inst_filter_final', 'train_c751'));
  });
  ['3', '5', '2'].forEach(key => {
    act(() => {
      fireEvent.click(keyIn('inst_pricing', key));
    });
  });
  const total = totalInputIn('inst_pricing');
  act(() => {
    fireEvent.focus(total);
    fireEvent.change(total, { target: { value: '352' } });
    fireEvent.blur(total);
  });

  await clickNext();
  await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
  return captured.mark;
};

const buildOperationFixture = (mark: Record<string, any>) => ({
  fixture_id: 'hci-ticketing-page-operation-fixture-1',
  description:
    '购票代表页：三个机制的完整学生旅程（路线查看/改选/重复查看、里程填写与修正、筛选点亮/取消/多选、推荐车次、键盘计价与总价修正），经统一提交链（l2-trace + 任务级校验器）捕获的真实 mark',
  capture: {
    batchCode: 'HCI_TK_BATCH',
    examNo: 'HCI_TK_001',
    mark,
  },
});

const buildBoundaryFixture = (mark: Record<string, any>) => ({
  fixture_id: 'hci-ticketing-page-boundary-fixture-1',
  description:
    '购票代表页：必答不满足的 blocked 提交留痕（actor=student、四个缺失字段）→ 补齐最小有效操作 → success 提交的边界路径，经统一提交链捕获的真实 mark',
  capture: {
    batchCode: 'HCI_TK_BATCH',
    examNo: 'HCI_TK_002',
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
 * 严格全成功门控（CP-03 固化模式）：仅当本轮真实再生成文件覆盖 manifest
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
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
};

describe('operation fixtures: regenerate + drift guard (HCI-CP-04 AC05)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('both fixtures regenerate through a single success path and stay byte-identical', async () => {
    // 生成阶段（零写入）：两个旅程全部在内存生成并通过任务校验器——
    // 任一生成/校验失败即抛错，不写任何文件（不存在部分发布路径）
    const capturedOperation: CapturedSubmission = { mark: {} };
    const operationMark = await driveOperationScript(capturedOperation);
    expect(() => buildValidator()(operationMark)).not.toThrow();
    const operationText = serializeFixture(buildOperationFixture(operationMark));

    cleanup(); // 两个真实页面渲染互不串扰（卸载首个页面再渲染第二个）

    const capturedBoundary: CapturedSubmission = { mark: {} };
    const boundaryMark = await driveBoundaryScript(capturedBoundary);
    expect(() => buildValidator()(boundaryMark)).not.toThrow();
    const boundaryText = serializeFixture(buildBoundaryFixture(boundaryMark));

    if (UPDATE_MODE) {
      // 全部生成+校验成功后才写任何文件，随后统一刷新 manifest
      // （严格全成功门控：再生成集合必须覆盖 manifest 全部条目）
      await writeIfUpdateMode(OPERATION_FIXTURE_FILE, operationText);
      await writeIfUpdateMode(BOUNDARY_FIXTURE_FILE, boundaryText);
      await refreshManifestHashesInUpdateMode();
    }

    const committedOperation = await readFile(
      path.join(FIXTURES_DIR, OPERATION_FIXTURE_FILE),
      'utf8'
    );
    expect(normalizeEol(committedOperation)).toBe(operationText);
    const committedBoundary = await readFile(
      path.join(FIXTURES_DIR, BOUNDARY_FIXTURE_FILE),
      'utf8'
    );
    expect(normalizeEol(committedBoundary)).toBe(boundaryText);
  });
});

describe('committed fixtures: rule-test ready validation (HCI-CP-04 AC05)', () => {
  const readFixtureMark = async (fileName: string) => {
    const raw = await readFile(path.join(FIXTURES_DIR, fileName), 'utf8');
    return (JSON.parse(normalizeEol(raw)) as { capture: { mark: unknown } }).capture.mark;
  };

  it('operation fixture passes the task-level L2 trace validator', async () => {
    const mark = await readFixtureMark(OPERATION_FIXTURE_FILE);
    expect(() => buildValidator()(mark)).not.toThrow();
  });

  it('operation fixture carries per-mechanism process and final-value evidence', async () => {
    const mark = (await readFixtureMark(OPERATION_FIXTURE_FILE)) as Record<string, any>;
    const operationList = mark.operationList as Array<Record<string, any>>;

    expect(operationList.filter(op => op.eventType === 'START_PAGE')).toHaveLength(1);
    expect(operationList.filter(op => op.eventType === 'CONTENT_EXPOSE')).toHaveLength(1);

    // 路线改选链（route_2 → route_5 → route_1；F1 后推荐车次单选也走 SELECT_ANSWER）
    const selects = operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects.map(op => op.value.option_id)).toEqual([
      'route_2',
      'route_5',
      'route_1',
      'train_d175',
    ]);
    expect(selects[2].value).toMatchObject({ value_before: 'route_5', value_after: 'route_1' });
    selects.slice(0, 2).forEach(op => {
      expect(op.value.metadata).toMatchObject({
        actor: 'student',
        source_instance_id: 'inst_route_map',
      });
    });
    expect(selects[3].value.metadata).toMatchObject({
      actor: 'student',
      source_instance_id: 'inst_filter_final',
    });

    // 筛选勾选/取消与实例归属（多选实例；推荐车次实例为单选 SELECT_ANSWER）
    const toggles = operationList.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles.map(op => [op.value.option_id, op.value.metadata.checked])).toEqual([
      ['train_d175', true],
      ['train_c751', true],
      ['train_c751', false],
      ['train_d163', true],
    ]);

    // 文本链：合并粒度采集（合同语义：合并窗口内的中间值不逐字上报）——
    // 里程 79→7.9 修正落在同一合并窗口，上报为一条 '' → '7.9'；
    // 计算过程（提交收尾）与总价 352→353 修正同理
    const textChanges = operationList.filter(op => op.eventType === 'TEXT_CHANGE');
    const mileageChanges = textChanges.filter(op =>
      String(op.value.field_id).startsWith('field_route_map__mileage')
    );
    expect(mileageChanges.map(op => [op.value.field_id, op.value.value_before])).toEqual([
      ['field_route_map__mileage_route_1', ''],
      ['field_route_map__mileage_route_5', ''],
    ]);
    const totalChanges = textChanges.filter(op =>
      String(op.value.field_id).endsWith('__total_price')
    );
    expect(totalChanges.map(op => op.value.value_before)).toEqual(['']);

    // 最终答案与画面同源
    const answerList = mark.answerList as Array<{ targetElement: string; value: string }>;
    expect(answerList).toHaveLength(4);
    const routeAnswer = JSON.parse(
      answerList.find(a => a.targetElement.includes('路线'))!.value
    );
    expect(routeAnswer).toEqual({
      selectedRouteId: 'route_1',
      mileages: { route_1: '7.9', route_5: '7.88' },
    });
    const filterAllAnswer = JSON.parse(
      answerList.find(a => a.targetElement.includes('符合小明和妈妈要求'))!.value
    );
    expect(filterAllAnswer).toEqual({
      selectedItemIds: ['train_d175', 'train_d163'],
    });
    const pricingAnswer = JSON.parse(
      answerList.find(a => a.targetElement.includes('计算过程'))!.value
    );
    expect(pricingAnswer).toEqual({
      calculationProcess: '148×2+56\n112÷2',
      totalPrice: '353',
    });

    // 提交收尾
    const attempts = operationList.filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(attempts).toHaveLength(1);
    expect(attempts[0].value.validation_status).toBe('success');
    expect(attempts[0].value.metadata.actor).toBe('student');
  });

  it('boundary fixture records blocked then success attempts with g4 rule evidence', async () => {
    const mark = (await readFixtureMark(BOUNDARY_FIXTURE_FILE)) as Record<string, any>;
    expect(() => buildValidator()(mark)).not.toThrow();

    const operationList = mark.operationList as Array<Record<string, any>>;
    const attempts = operationList.filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(attempts.map(op => op.value.validation_status)).toEqual(['blocked', 'success']);
    expect(attempts[0].value.metadata).toMatchObject({ actor: 'student' });
    expect(
      (attempts[0].value.metadata.missing_fields as string[]).slice().sort()
    ).toEqual([
      'field_filter_all',
      'field_filter_final',
      'field_pricing',
      'field_route_map',
    ]);
    // blocked 之后的有效操作全部保留在同一提交记录中
    // F1：路线改选×2 + 推荐车次单选×1 = SELECT_ANSWER×3；筛选多选×1
    expect(operationList.filter(op => op.eventType === 'SELECT_ANSWER')).toHaveLength(3);
    expect(operationList.filter(op => op.eventType === 'CHECKBOX_TOGGLE')).toHaveLength(1);
    const answerList = mark.answerList as Array<{ targetElement: string; value: string }>;
    expect(answerList).toHaveLength(4);
  });

  it('fixtures manifest records identities and component test provenance', async () => {
    const raw = await readFile(path.join(FIXTURES_DIR, MANIFEST_FILE), 'utf8');
    const manifest = JSON.parse(normalizeEol(raw));
    expect(manifest.module_id).toBe('hci-ticketing-representative');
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
            'src/submodules/hci-ticketing-representative/__tests__/operationFixtures.test.tsx'
          )
        )
      ).toBe(true);
    }
  });
});
