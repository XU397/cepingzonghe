import '@testing-library/jest-dom';
import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import G8BananaBrowningExperiment from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';
import type { MarkObject } from '@shared/services/submission/schema.ts';

// HCI-CP-13：fixture 校验切换为香蕉任务自身 registry（对齐 honey/bun/g4
// 形态；此前借用共享 legacy v2.2 校验器——BE-08 发现 2，且页型改名后
// legacy 页型白名单不再匹配）。
const bananaTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});

/**
 * HCI-CP-05 S5：真实组件操作 fixture 导出与防漂移（AC07）。
 *
 * fixture 来自真实组件交互（fireEvent 驱动真实 Page10 页面：共享实验
 * 面板 + 共享单选组 + banana 适配层），经 Component 的真实提交管线
 * （validatePage → START_PAGE/SUBMIT_ATTEMPT 合并 → markOverride）捕获：
 * - operation fixture：实验探索（参数修改/运行/重置/再运行）+ 单选
 *   作答 + 提交收尾的完整 mark；
 * - boundary fixture：未实验未作答直接提交（blocked 留痕）→ 补齐
 *   实验+作答后成功提交的两段尝试。
 *
 * 两个 mark 均通过 banana 任务级校验器（HCI-CP-13 起=香蕉自身 registry，
 * 此前为共享 legacy validateTraceMark——迁移语义等价的直接证据）。再生成：
 * `HCI_UPDATE_FIXTURES=1 npx vitest run <本文件>`（单一成功路径：
 * 全部内存生成并过校验器后才写盘并统一刷新 manifest）。
 */

vi.mock('@shared/ui/PageFrame', async () => {
  const ReactModule = await import('react');
  const { useG8BananaBrowningContext } = await import('../context/G8BananaBrowningContext');

  const AssessmentPageFrame = ({ children, footerSlot, onNext }: any) => {
    const { currentPageId, operations, validationError } = useG8BananaBrowningContext();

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

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
/**
 * mark 的 beginTime/endTime 来自真实系统时钟（buildSubmissionMark 的
 * formatTimestamp(new Date())，非 trace 时钟，无注入缝隙）；比对与
 * manifest hash 使用掩码归一后的文本（结构保留，值掩蔽）。
 */
const maskVolatileTimestamps = (text: string) =>
  text
    .replace(/"beginTime": "[^"]*"/g, '"beginTime": "<MASKED_REAL_CLOCK>"')
    .replace(/"endTime": "[^"]*"/g, '"endTime": "<MASKED_REAL_CLOCK>"');
const FIXTURES_DIR = path.join(
  process.cwd(),
  'src/submodules/g8-banana-browning-experiment/fixtures'
);
const OPERATION_FIXTURE_FILE = 'banana-migration-operation-fixture.json';
const BOUNDARY_FIXTURE_FILE = 'banana-migration-boundary-fixture.json';
const MANIFEST_FILE = 'fixtures-manifest.json';
const UPDATE_MODE = process.env.HCI_UPDATE_FIXTURES === '1';

interface CapturedSubmission {
  marks: Array<Record<string, any>>;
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

const renderCaptureModule = (captured: CapturedSubmission, initialPageId: string) => {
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
    bananaTaskTraceValidator(mark);
    submitMarks.push(mark);
    return true;
  };

  render(
    <G8BananaBrowningExperiment
      userContext={{ batchCode: 'BANANA_MIG_BATCH', examNo: 'BANANA_MIG_001' }}
      initialPageId={initialPageId}
      traceCaptureHarness={harness}
    />
  );

  return {
    submitMarks,
  };
};

/** 完整学生旅程：实验探索（含重置）→ 单选作答 → 提交 */
const driveOperationJourney = async (initialPageId: string) => {
  const captured: CapturedSubmission = { marks: [] };
  const { submitMarks } = renderCaptureModule(captured, initialPageId);

  await screen.findByRole('button', { name: '增加储存天数' }, { timeout: 5000 });
  await act(async () => {
    // 天数 0→3→6（SET_EXP_PARAM 前后值链）
    fireEvent.click(screen.getByRole('button', { name: '增加储存天数' }));
    fireEvent.click(screen.getByRole('button', { name: '增加储存天数' }));
    // 运行（day=6：2℃ 海南 0.35 的关键探索点）
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    // 重置后重新探索（RESET_EXP 保留重置前状态）
    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    fireEvent.click(screen.getByRole('button', { name: '增加储存天数' }));
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    // 作答 Q5：12 天（option_d）
    fireEvent.click(screen.getByLabelText('D. 12天'));
  });
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  await waitFor(() => expect(submitMarks).toHaveLength(1), { timeout: 5000 });

  return submitMarks[0];
};

/** 边界旅程：未实验未作答直接提交（blocked）→ 补齐后成功 */
const driveBoundaryJourney = async () => {
  const captured: CapturedSubmission = { marks: [] };
  const { submitMarks } = renderCaptureModule(captured, 'simulation_question_1');

  await screen.findByTestId('frame-next-button', {}, { timeout: 5000 });
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  // blocked 尝试不发起请求（submitImpl 0 次），但 SUBMIT_ATTEMPT(blocked) 留痕
  await waitFor(
    () => {
      const state = JSON.parse(screen.getByTestId('frame-state').textContent || '{}');
      expect(state.operations.some((op: any) => op.eventType === 'SUBMIT_ATTEMPT')).toBe(true);
    },
    { timeout: 5000 }
  );

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '增加储存天数' }));
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    fireEvent.click(screen.getByLabelText('B. 6天'));
  });
  await act(async () => {
    fireEvent.click(screen.getByTestId('frame-next-button'));
  });
  await waitFor(() => expect(submitMarks).toHaveLength(1), { timeout: 5000 });

  return submitMarks[0];
};

const buildOperationFixture = (mark: Record<string, any>) => ({
  fixture_id: 'banana-migration-operation-fixture-1',
  description:
    'HCI-CP-05 迁移后 Page10（page_09_experiment_question_1）：共享实验流程参数修改（0→3→6）/运行/重置/再运行 + 共享单选作答（option_d）+ 统一提交链捕获的完整 mark；事件族与注册字段与迁移前语义等价（HCI-CP-13 前经 legacy validateTraceMark、后经任务级校验器通过）',
  capture: {
    batchCode: 'BANANA_MIG_BATCH',
    examNo: 'BANANA_MIG_001',
    mark,
  },
});

const buildBoundaryFixture = (mark: Record<string, any>) => ({
  fixture_id: 'banana-migration-boundary-fixture-1',
  description:
    'HCI-CP-05 迁移后 Page10 边界路径：未实验未作答直接提交（SUBMIT_ATTEMPT blocked，missing_fields=question_1_answer 留痕不发起请求）→ 补齐实验+作答后成功提交；成功 mark 经任务级校验器',
  capture: {
    batchCode: 'BANANA_MIG_BATCH',
    examNo: 'BANANA_MIG_001',
    mark,
  },
});

describe('banana migration operation fixtures (declarative assembly, HCI-CP-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('locks the full journey mark and the boundary mark byte-for-byte (single success path)', async () => {
    const operationMark = await driveOperationJourney('simulation_question_1');
    cleanup();
    const boundaryMark = await driveBoundaryJourney();

    // 语义不变量：事件族与提交结构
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
    expect(operationMark.answerList).toEqual([
      {
        code: 12,
        targetElement: '在模拟实验中，2℃条件下储存的海南香蕉，从开始到完全变黑需要多长时间？',
        value: 'D. 12天',
      },
    ]);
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
        moduleId: 'g8-banana-browning-experiment',
        declarationVersion: runtimeArtifacts.declarationVersion,
      },
      files: {
        [OPERATION_FIXTURE_FILE]: sha256(operationText),
        [BOUNDARY_FIXTURE_FILE]: sha256(boundaryText),
      },
      regeneration: 'HCI_UPDATE_FIXTURES=1 npx vitest run src/submodules/g8-banana-browning-experiment/__tests__/operationFixtures.test.tsx',
      hash_definition:
        '生成器写出的 LF 字节 sha256（beginTime/endTime 为真实系统时钟，无注入缝隙，已掩码为 <MASKED_REAL_CLOCK>）',
      scope_note:
        'fixture 覆盖迁移后 Page10 的共享实验流程+共享单选+提交链旅程（真实组件操作）；其余 13 页的页面级行为由模块内既有测试（trace-page-events/SimulationQuestionPages/submission-format 等 121 例）覆盖',
    };
    const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;

    if (UPDATE_MODE) {
      await mkdir(FIXTURES_DIR, { recursive: true });
      await writeFile(path.join(FIXTURES_DIR, OPERATION_FIXTURE_FILE), operationText, 'utf8');
      await writeFile(path.join(FIXTURES_DIR, BOUNDARY_FIXTURE_FILE), boundaryText, 'utf8');
      await writeFile(path.join(FIXTURES_DIR, MANIFEST_FILE), manifestText, 'utf8');
      return;
    }

    const committedOperation = await readFile(
      path.join(FIXTURES_DIR, OPERATION_FIXTURE_FILE),
      'utf8'
    );
    const committedBoundary = await readFile(
      path.join(FIXTURES_DIR, BOUNDARY_FIXTURE_FILE),
      'utf8'
    );
    const committedManifest = await readFile(path.join(FIXTURES_DIR, MANIFEST_FILE), 'utf8');

    expect(committedOperation).toBe(operationText);
    expect(committedBoundary).toBe(boundaryText);
    expect(committedManifest).toBe(manifestText);
  }, 30000);
});
