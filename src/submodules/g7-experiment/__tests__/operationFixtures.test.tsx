import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import type { MarkObject } from '@shared/services/submission/schema.ts';
import G7BunExperiment from '../Component';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

/**
 * HCI-CP-07 真实组件操作 fixtures（形态承接 CP-05/CP-06）。
 *
 * 固定时钟+确定性 ID 工厂注入捕获缝隙后，页面事件字节可复现；
 * mark 经蒸馒头任务级校验器（真实提交链捕获）。再生成：
 * HCI_UPDATE_FIXTURES=1 npx vitest run src/submodules/g7-experiment/__tests__/operationFixtures.test.tsx
 */

vi.mock('@shared/ui/PageFrame', async () => {
  const ReactModule = await import('react');
  const { useG7BunContext } = await import('../context/G7BunContext');

  const AssessmentPageFrame = ({ children, footerSlot, onNext }: any) => {
    const { currentPageId, operations, validationError } = useG7BunContext();

    return ReactModule.createElement(
      'div',
      {},
      ReactModule.createElement(
        'pre',
        { 'data-testid': 'frame-state' },
        JSON.stringify({ currentPageId, operations, validationError })
      ),
      children,
      footerSlot,
      ReactModule.createElement(
        'button',
        {
          'data-testid': 'frame-next-button',
          onClick: async () => {
            await onNext({
              defaultSubmit: async () => true,
              submit: __fixtureSubmit,
            });
          },
        },
        '下一步'
      )
    );
  };

  return { AssessmentPageFrame };
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let __fixtureSubmit: (options?: { markOverride?: MarkObject }) => Promise<boolean> = async () => true;

const bunTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

/**
 * mark 的 beginTime/endTime 来自真实系统时钟（无注入缝隙）；比对与
 * manifest hash 使用掩码归一后的文本。读取已提交文件按 LF 归一
 * （CRLF 检出形态不参与内容身份，CP-02 §5.2 纪律）。
 */
const maskVolatileTimestamps = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .replace(/"beginTime": "[^"]*"/g, '"beginTime": "<MASKED_REAL_CLOCK>"')
    .replace(/"endTime": "[^"]*"/g, '"endTime": "<MASKED_REAL_CLOCK>"');

const FIXTURES_DIR = path.join(process.cwd(), 'src/submodules/g7-experiment/fixtures');
const OPERATION_FIXTURE_FILE = 'bun-migration-operation-fixture.json';
const BOUNDARY_FIXTURE_FILE = 'bun-migration-boundary-fixture.json';
const MANIFEST_FILE = 'fixtures-manifest.json';
const UPDATE_MODE = process.env.HCI_UPDATE_FIXTURES === '1';

/** 固定步进时钟：每次调用前进 1s（事件时间单调、字节可复现） */
const createSteppingClock = () => {
  let ticks = 0;
  return () => new Date(Date.parse('2026-10-11T10:00:00+08:00') + ticks++ * 1000);
};

const createDeterministicIdFactories = () => {
  let traceCounter = 0;
  let submitCounter = 0;
  return {
    traceId: () => `bun_trace_fixture_${String(++traceCounter).padStart(3, '0')}`,
    submitAttemptId: () => `bun_submit_fixture_${String(++submitCounter).padStart(3, '0')}`,
  };
};

const renderCaptureModule = (initialPageId: string) => {
  const ids = createDeterministicIdFactories();
  const harness = {
    now: createSteppingClock(),
    idFactory: {
      traceId: ids.traceId,
      submitAttemptId: ids.submitAttemptId,
    },
  };

  const submitMarks: Array<Record<string, any>> = [];
  __fixtureSubmit = async (options?: { markOverride?: MarkObject }) => {
    const mark = (options?.markOverride ?? {}) as Record<string, any>;
    bunTaskTraceValidator(mark);
    submitMarks.push(mark);
    return true;
  };

  render(
    <G7BunExperiment
      userContext={{ batchCode: 'BUN_MIG_BATCH', examNo: 'BUN_MIG_001' }}
      initialPageId={initialPageId}
      traceCaptureHarness={harness}
    />
  );

  return { submitMarks };
};

/** 挂载 START_PAGE 入账等待（顺序竞态根治先例——旅程前确定事件序） */
const waitForStartPageLogged = async () => {
  await waitFor(
    () => {
      const state = JSON.parse(screen.getByTestId('frame-state').textContent || '{}');
      expect(
        (state.operations || []).some((op: any) => op.eventType === 'START_PAGE')
      ).toBe(true);
    },
    { timeout: 5000 }
  );
};

/**
 * 完整学生旅程（Page_15 / page_09_experiment_question_1）：
 * 发酵时长 1→3 → 运行（3h：25°C=105ml 为 Q1 体积最大依据）→
 * 重置（时长回初始 1=蒸馒头原重置语义）→ 1→2 → 运行（2h）→
 * 选择 25°C（option_25）→ 提交。
 */
const driveOperationJourney = async () => {
  const { submitMarks } = renderCaptureModule('Page_15_Simulation_Question_1');

  await screen.findByRole('button', { name: '增加发酵时长' }, { timeout: 5000 });
  await waitForStartPageLogged();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '增加发酵时长' }));
    fireEvent.click(screen.getByRole('button', { name: '增加发酵时长' }));
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    fireEvent.click(screen.getByRole('button', { name: '增加发酵时长' }));
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    fireEvent.click(screen.getByRole('radio', { name: /25°C/ }));
  });
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  await waitFor(() => expect(submitMarks).toHaveLength(1), { timeout: 5000 });

  return submitMarks[0];
};

/** 边界旅程：未作答直接提交（blocked）→ 补作答后成功 */
const driveBoundaryJourney = async () => {
  const { submitMarks } = renderCaptureModule('Page_15_Simulation_Question_1');

  await screen.findByTestId('frame-next-button', {}, { timeout: 5000 });
  await waitForStartPageLogged();
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  await waitFor(
    () => {
      const state = JSON.parse(screen.getByTestId('frame-state').textContent || '{}');
      expect(state.operations.some((op: any) => op.eventType === 'SUBMIT_ATTEMPT')).toBe(true);
    },
    { timeout: 5000 }
  );

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    fireEvent.click(screen.getByRole('radio', { name: /25°C/ }));
  });
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  await waitFor(() => expect(submitMarks).toHaveLength(1), { timeout: 5000 });

  return submitMarks[0];
};

const buildOperationFixture = (mark: Record<string, any>) => ({
  fixture_id: 'bun-migration-operation-fixture-1',
  description:
    'HCI-CP-07 迁移后 Page_15（page_09_experiment_question_1）：共享实验流程发酵时长调节（1→3）/运行（3h 五量筒体积，25°C=105ml 为 Q1 依据）/重置（时长回初始 1=蒸馒头原重置语义）/调节（1→2）/再运行 + 共享单选作答（option_25=25°C）+ 统一提交链捕获的完整 mark；EXECUTE_EXP 的 result_snapshot=五恒温箱量筒体积表，通过蒸馒头任务级校验器',
  capture: {
    batchCode: 'BUN_MIG_BATCH',
    examNo: 'BUN_MIG_001',
    mark,
  },
});

const buildBoundaryFixture = (mark: Record<string, any>) => ({
  fixture_id: 'bun-migration-boundary-fixture-1',
  description:
    'HCI-CP-07 迁移后 Page_15 边界路径：未作答直接提交（SUBMIT_ATTEMPT blocked，missing_fields=question_1 留痕不发起请求）→ 补实验+作答后成功提交；成功 mark 经蒸馒头任务级校验器（保留 blocked 操作链）',
  capture: {
    batchCode: 'BUN_MIG_BATCH',
    examNo: 'BUN_MIG_001',
    mark,
  },
});

describe('bun migration operation fixtures (declarative assembly, HCI-CP-07)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('locks the full journey mark and the boundary mark byte-for-byte (single success path)', async () => {
    const operationMark = await driveOperationJourney();
    cleanup();
    const boundaryMark = await driveBoundaryJourney();

    const eventTypes = (mark: Record<string, any>) =>
      (mark.operationList as Array<{ eventType: string }>).map(op => op.eventType);
    expect(eventTypes(operationMark)).toEqual([
      'START_PAGE',
      'SET_EXP_PARAM',
      'SET_EXP_PARAM',
      'EXECUTE_EXP',
      'RESET_EXP',
      'SET_EXP_PARAM',
      'EXECUTE_EXP',
      'SELECT_ANSWER',
      'SUBMIT_ATTEMPT',
    ]);
    // SET 链 (before,after)：1→2→3，重置（回初始 1）后 1→2
    const setParams = (operationMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).filter(op => op.eventType === 'SET_EXP_PARAM');
    expect(setParams.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [1, 2],
      [2, 3],
      [1, 2],
    ]);
    const resetOp = (operationMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).find(op => op.eventType === 'RESET_EXP')!;
    expect(resetOp.value.metadata.param_snapshot_before_reset).toEqual({ 发酵时长: 3 });
    // answerList 语义等价：Q1 温度（code 20）+最后运行时长（code 21）
    expect(operationMark.answerList).toEqual([
      { code: 20, targetElement: '问题1：发酵3小时后体积最大对应的温度', value: '25°C' },
      { code: 21, targetElement: '问题1：提交时的发酵时长选择', value: '2小时' },
    ]);
    // EXECUTE_EXP 快照：蒸馒头专属五量筒体积表（AC02 不串用其他模型）
    const executes = (operationMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).filter(op => op.eventType === 'EXECUTE_EXP');
    expect(executes[0].value.metadata.result_snapshot).toEqual({
      fermentation_time: 3,
      temperatures: [20, 25, 30, 35, 40],
      volumes: { '20': 75, '25': 105, '30': 98, '35': 95, '40': 70 },
    });
    expect(executes[0].value.exp_run_id).toBe('bun_fermentation_q1_exp_run_1');
    expect(executes[1].value.metadata.result_snapshot).toEqual({
      fermentation_time: 2,
      temperatures: [20, 25, 30, 35, 40],
      volumes: { '20': 70, '25': 82, '30': 80, '35': 75, '40': 70 },
    });
    expect(executes[1].value.metadata.param_snapshot).toEqual({ 发酵时长: 2 });

    // 边界旅程：成功提交的 mark 保留此前 blocked 尝试的完整操作链
    expect(eventTypes(boundaryMark)).toEqual([
      'START_PAGE',
      'SUBMIT_ATTEMPT',
      'EXECUTE_EXP',
      'SELECT_ANSWER',
      'SUBMIT_ATTEMPT',
    ]);
    const boundarySubmits = (boundaryMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(boundarySubmits[0].value.validation_status).toBe('blocked');
    expect(boundarySubmits[0].value.metadata.missing_fields).toEqual(['question_1']);
    expect(boundarySubmits[1].value.validation_status).toBe('success');

    const operationFixture = buildOperationFixture(operationMark);
    const boundaryFixture = buildBoundaryFixture(boundaryMark);
    const operationText = maskVolatileTimestamps(`${JSON.stringify(operationFixture, null, 2)}\n`);
    const boundaryText = maskVolatileTimestamps(`${JSON.stringify(boundaryFixture, null, 2)}\n`);

    const manifest = {
      fixture_ids: [operationFixture.fixture_id, boundaryFixture.fixture_id],
      declaration: {
        moduleId: 'g7-experiment',
        declarationVersion: runtimeArtifacts.declarationVersion,
      },
      files: {
        [OPERATION_FIXTURE_FILE]: sha256(operationText),
        [BOUNDARY_FIXTURE_FILE]: sha256(boundaryText),
      },
      regeneration:
        'HCI_UPDATE_FIXTURES=1 npx vitest run src/submodules/g7-experiment/__tests__/operationFixtures.test.tsx',
      hash_definition:
        '生成器写出的 LF 字节 sha256（beginTime/endTime 为真实系统时钟，无注入缝隙，已掩码为 <MASKED_REAL_CLOCK>；读取按 LF 归一防 CRLF 检出误报）',
      scope_note:
        'fixture 覆盖迁移后 Page_15 的共享实验流程（蒸馒头模型）+共享单选+提交链旅程（真实组件操作）；其余 12 页的页面级行为由模块内测试（bunMigration 18 例+bunFrameIntegration+bunRuntimeConsumption+mapping/declaration/adapters）覆盖',
    };
    const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;

    if (UPDATE_MODE) {
      await mkdir(FIXTURES_DIR, { recursive: true });
      await writeFile(path.join(FIXTURES_DIR, OPERATION_FIXTURE_FILE), operationText, 'utf8');
      await writeFile(path.join(FIXTURES_DIR, BOUNDARY_FIXTURE_FILE), boundaryText, 'utf8');
      await writeFile(path.join(FIXTURES_DIR, MANIFEST_FILE), manifestText, 'utf8');
      return;
    }

    const committedOperation = maskVolatileTimestamps(
      await readFile(path.join(FIXTURES_DIR, OPERATION_FIXTURE_FILE), 'utf8')
    );
    const committedBoundary = maskVolatileTimestamps(
      await readFile(path.join(FIXTURES_DIR, BOUNDARY_FIXTURE_FILE), 'utf8')
    );
    const committedManifest = (await readFile(path.join(FIXTURES_DIR, MANIFEST_FILE), 'utf8'))
      .replace(/\r\n/g, '\n');

    expect(committedOperation).toBe(operationText);
    expect(committedBoundary).toBe(boundaryText);
    expect(committedManifest).toBe(manifestText);
  }, 30000);
});
