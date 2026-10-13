import '@testing-library/jest-dom';
import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import G7HoneyViscosityExperiment from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';
import type { MarkObject } from '@shared/services/submission/schema.ts';

/**
 * HCI-CP-06 S6：真实组件操作 fixture 导出与防漂移（AC07）。
 *
 * fixture 来自真实组件交互（fireEvent 驱动真实 Page10 分析页：共享
 * 实验面板（蜂蜜模型）+ 共享单选组），经 Component 的真实提交管线
 * （validatePage → START_PAGE/SUBMIT_ATTEMPT 合并 → markOverride）捕获：
 * - operation fixture：实验探索（调温 25→40/运行/重置/再调温/再运行）
 *   + 单选作答 + 提交收尾的完整 mark；
 * - boundary fixture：未作答直接提交（blocked 留痕）→ 补齐实验+作答
 *   后成功提交的两段尝试。
 *
 * 两个 mark 均通过蜂蜜任务级校验器（蜂蜜自身 registry 的注册语义——
 * AC04 不串用香蕉定义的直接证据）。再生成：
 * `HCI_UPDATE_FIXTURES=1 npx vitest run <本文件>`（单一成功路径：
 * 全部内存生成并过校验器后才写盘并统一刷新 manifest）。
 */

vi.mock('@shared/ui/PageFrame', async () => {
  const ReactModule = await import('react');
  const { useG7HoneyViscosityContext } = await import('../context/G7HoneyViscosityContext');

  const AssessmentPageFrame = ({ children, footerSlot, onNext }: any) => {
    const { currentPageId, operations, validationError } = useG7HoneyViscosityContext();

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

/** mock PageFrame 的提交通道：测试注入真实 submit 捕获 markOverride */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let __fixtureSubmit: (options?: { markOverride?: MarkObject }) => Promise<boolean> = async () => true;

const honeyTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
/**
 * mark 的 beginTime/endTime 来自真实系统时钟（buildSubmissionMark 的
 * formatTimestamp(new Date())，非 trace 时钟，无注入缝隙）；比对与
 * manifest hash 使用掩码归一后的文本（结构保留，值掩蔽）。
 * 读取已提交文件时按 LF 归一（CRLF 检出形态不参与内容身份，
 * CP-02 §5.2 纪律——banana 的原始字节比对在新 CRLF worktree 会误报）。
 */
const maskVolatileTimestamps = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .replace(/"beginTime": "[^"]*"/g, '"beginTime": "<MASKED_REAL_CLOCK>"')
    .replace(/"endTime": "[^"]*"/g, '"endTime": "<MASKED_REAL_CLOCK>"');
const FIXTURES_DIR = path.join(
  process.cwd(),
  'src/submodules/g7-honey-viscosity-experiment/fixtures'
);
const OPERATION_FIXTURE_FILE = 'honey-migration-operation-fixture.json';
const BOUNDARY_FIXTURE_FILE = 'honey-migration-boundary-fixture.json';
const MANIFEST_FILE = 'fixtures-manifest.json';
const UPDATE_MODE = process.env.HCI_UPDATE_FIXTURES === '1';

/** 固定步进时钟：每次调用前进 1s（事件时间单调、字节可复现） */
const createSteppingClock = () => {
  let ticks = 0;
  return () => new Date(Date.parse('2026-10-11T10:00:00+08:00') + ticks++ * 1000);
};

/** 确定性 trace/submit ID 工厂 */
const createDeterministicIdFactories = () => {
  let traceCounter = 0;
  let submitCounter = 0;
  return {
    traceIdFactory: {
      traceId: () => `honey_trace_fixture_${String(++traceCounter).padStart(3, '0')}`,
    },
    submitAttemptIdFactory: () => `honey_submit_fixture_${String(++submitCounter).padStart(3, '0')}`,
  };
};

const renderCaptureModule = (initialPageId: string) => {
  const ids = createDeterministicIdFactories();
  const harness = {
    now: createSteppingClock(),
    idFactory: {
      traceId: ids.traceIdFactory.traceId,
      submitAttemptId: ids.submitAttemptIdFactory,
    },
  };

  const submitMarks: Array<Record<string, any>> = [];
  __fixtureSubmit = async (options?: { markOverride?: MarkObject }) => {
    const mark = (options?.markOverride ?? {}) as Record<string, any>;
    honeyTaskTraceValidator(mark);
    submitMarks.push(mark);
    return true;
  };

  render(
    <G7HoneyViscosityExperiment
      userContext={{ batchCode: 'HONEY_MIG_BATCH', examNo: 'HONEY_MIG_001' }}
      initialPageId={initialPageId}
      traceCaptureHarness={harness}
    />
  );

  return {
    submitMarks,
  };
};

/** 完整学生旅程：实验探索（含重置）→ 单选作答 → 提交（Q5=40℃ 含水量最长） */
const waitForStartPageLogged = async () => {
  // 挂载 START_PAGE 是 passive effect：并行满载下可能晚于首批点击落账
  // （顺序竞态=banana 已知 flake 同源机制）；旅程开始前等待其入账，
  // 使事件序确定（蜂蜜侧根治，不依赖运行时机）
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

const driveOperationJourney = async () => {
  const { submitMarks } = renderCaptureModule('honey_analysis_1');

  await screen.findByRole('button', { name: '增加温度' }, { timeout: 5000 });
  await waitForStartPageLogged();
  await act(async () => {
    // 温度 25→40（SET_EXP_PARAM 前后值链，Q5 的关键探索点）
    fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    // 运行（40℃：四量筒落球 [2.7, 1.1, 0.6, 0.4]，15% 最长=Q5 依据）
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    // 重置后重新探索（C6R2：重置保留已选温度=蜂蜜原语义——重置后
    // 增温自 40→45，若重置回初始 25 则此处应为 25→30）。批内连点时
    // 减温按钮在初始渲染处于下界 disabled（渲染态滞后），故用增温。
    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    // 作答 Q5：15%（option_a）
    fireEvent.click(screen.getByLabelText('A. 15%'));
  });
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  try {
    await waitFor(() => expect(submitMarks).toHaveLength(1), { timeout: 5000 });
  } catch (error) {
    const state = JSON.parse(screen.getByTestId('frame-state').textContent || '{}');
    process.stdout.write(`JOURNEY-DBG eventTypes=${JSON.stringify((state.operations||[]).map((o:any)=>o.eventType))} validationError=${state.validationError} submitMarks=${submitMarks.length}
`);
    throw error;
  }

  return submitMarks[0];
};

/** 边界旅程：未作答直接提交（blocked）→ 补齐实验+作答后成功 */
const driveBoundaryJourney = async () => {
  const { submitMarks } = renderCaptureModule('honey_analysis_1');

  await screen.findByTestId('frame-next-button', {}, { timeout: 5000 });
  await waitForStartPageLogged();
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  // blocked 尝试不发起请求（submit 0 次），但 SUBMIT_ATTEMPT(blocked) 留痕
  await waitFor(
    () => {
      const state = JSON.parse(screen.getByTestId('frame-state').textContent || '{}');
      expect(state.operations.some((op: any) => op.eventType === 'SUBMIT_ATTEMPT')).toBe(true);
    },
    { timeout: 5000 }
  );

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    fireEvent.click(screen.getByLabelText('C. 19%'));
  });
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  await waitFor(() => expect(submitMarks).toHaveLength(1), { timeout: 5000 });

  return submitMarks[0];
};

const buildOperationFixture = (mark: Record<string, any>) => ({
  fixture_id: 'honey-migration-operation-fixture-1',
  description:
    'HCI-CP-06 迁移后 Page10（page_09_experiment_question_1）：共享实验流程温度调节（25→40）/运行/重置（保留温度，C6R2）/增温（40→45）/再运行 + 共享单选作答（option_a=15%）+ 统一提交链捕获的完整 mark；EXECUTE_EXP 的 result_snapshot=四量筒落球时间（[2.7,1.1,0.6,0.4]/[1.6,0.7,0.4,0.3]），通过蜂蜜任务级校验器',
  capture: {
    batchCode: 'HONEY_MIG_BATCH',
    examNo: 'HONEY_MIG_001',
    mark,
  },
});

const buildBoundaryFixture = (mark: Record<string, any>) => ({
  fixture_id: 'honey-migration-boundary-fixture-1',
  description:
    'HCI-CP-06 迁移后 Page10 边界路径：未作答直接提交（SUBMIT_ATTEMPT blocked，missing_fields=question_1_answer 留痕不发起请求）→ 补齐实验+作答后成功提交；成功 mark 经蜂蜜任务级校验器（保留 blocked 操作链）',
  capture: {
    batchCode: 'HONEY_MIG_BATCH',
    examNo: 'HONEY_MIG_001',
    mark,
  },
});

describe('honey migration operation fixtures (declarative assembly, HCI-CP-06)', () => {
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

    // 语义不变量：事件族与提交结构
    const eventTypes = (mark: Record<string, any>) =>
      (mark.operationList as Array<{ eventType: string }>).map(op => op.eventType);
    expect(eventTypes(operationMark)).toEqual([
      'START_PAGE',
      'SET_EXP_PARAM',
      'SET_EXP_PARAM',
      'SET_EXP_PARAM',
      'EXECUTE_EXP',
      'RESET_EXP',
      'SET_EXP_PARAM',
      'EXECUTE_EXP',
      'SELECT_ANSWER',
      'SUBMIT_ATTEMPT',
    ]);
    // C6R2/C6R7 回归：重置保留温度且 UI/事件源两层一致——SET 链的
    // (before,after) 对：25→30→35→40，重置（保留 40）后 40→45
    //（分叉缺陷形态：最后一条 before=25）
    const setParams = (operationMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).filter(op => op.eventType === 'SET_EXP_PARAM');
    expect(setParams.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [25, 30],
      [30, 35],
      [35, 40],
      [40, 45],
    ]);
    const resetOp = (operationMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).find(op => op.eventType === 'RESET_EXP')!;
    expect(resetOp.value.metadata.param_snapshot_before_reset).toEqual({ 温度: 40 });
    // answerList 语义等价：旧形态字母码经 formatAnswerValue → "A. 15%"
    expect(operationMark.answerList).toEqual([
      {
        code: 12,
        targetElement: '在40℃条件下，含水量为多少时下落时间最长？',
        value: 'A. 15%',
      },
    ]);
    // EXECUTE_EXP 快照：蜂蜜专属四量筒落球时间（AC04 不串用香蕉结果）
    const executes = (operationMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).filter(op => op.eventType === 'EXECUTE_EXP');
    expect(executes[0].value.metadata.result_snapshot).toEqual({
      water_content_options: [15, 17, 19, 21],
      temperature: 40,
      fall_times: [2.7, 1.1, 0.6, 0.4],
    });
    expect(executes[0].value.exp_run_id).toBe('honey_viscosity_exp_run_1');
    expect(executes[1].value.metadata.result_snapshot).toEqual({
      water_content_options: [15, 17, 19, 21],
      temperature: 45,
      fall_times: [1.6, 0.7, 0.4, 0.3],
    });
    expect(executes[1].value.metadata.param_snapshot).toEqual({ 温度: 45 });

    // 边界旅程：成功提交的 mark 保留此前 blocked 尝试的完整操作链
    expect(eventTypes(boundaryMark)).toEqual([
      'START_PAGE',
      'SUBMIT_ATTEMPT',
      'SET_EXP_PARAM',
      'EXECUTE_EXP',
      'SELECT_ANSWER',
      'SUBMIT_ATTEMPT',
    ]);
    const boundarySubmits = (boundaryMark.operationList as Array<{
      eventType: string;
      value: Record<string, any>;
    }>).filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(boundarySubmits[0].value.validation_status).toBe('blocked');
    expect(boundarySubmits[0].value.metadata.missing_fields).toEqual(['question_1_answer']);
    expect(boundarySubmits[1].value.validation_status).toBe('success');

    const operationFixture = buildOperationFixture(operationMark);
    const boundaryFixture = buildBoundaryFixture(boundaryMark);
    const operationText = maskVolatileTimestamps(`${JSON.stringify(operationFixture, null, 2)}\n`);
    const boundaryText = maskVolatileTimestamps(`${JSON.stringify(boundaryFixture, null, 2)}\n`);

    const manifest = {
      fixture_ids: [operationFixture.fixture_id, boundaryFixture.fixture_id],
      declaration: {
        moduleId: 'g7-honey-viscosity-experiment',
        declarationVersion: runtimeArtifacts.declarationVersion,
      },
      files: {
        [OPERATION_FIXTURE_FILE]: sha256(operationText),
        [BOUNDARY_FIXTURE_FILE]: sha256(boundaryText),
      },
      regeneration:
        'HCI_UPDATE_FIXTURES=1 npx vitest run src/submodules/g7-honey-viscosity-experiment/__tests__/operationFixtures.test.tsx',
      hash_definition:
        '生成器写出的 LF 字节 sha256（beginTime/endTime 为真实系统时钟，无注入缝隙，已掩码为 <MASKED_REAL_CLOCK>；读取按 LF 归一防 CRLF 检出误报）',
      scope_note:
        'fixture 覆盖迁移后 Page10 的共享实验流程（蜂蜜模型）+共享单选+提交链旅程（真实组件操作）；其余 13 页的页面级行为由模块内测试（honeyMigration 16 例+honeyPage08MustRun+honeyRuntimeConsumption+trace-page-events+submission-format 等）覆盖',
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
