import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import HCIExperimentRepresentativePage from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

/**
 * HCI-CP-02 S7：真实操作 fixture 导出与防漂移（AC05）。
 *
 * fixture 来自真实组件交互（fireEvent 驱动真实页面与共享实验组件），
 * 通过页面捕获缝隙注入固定时钟/ID 工厂后字节可复现：
 * - operation fixture：双实例参数修改/运行/重置/提交收尾的完整 mark；
 * - timeout fixture：计时语境下共享超时自动提交路径的 mark。
 *
 * 再生成：HCI_UPDATE_FIXTURES=1 npx vitest run <本文件>
 * 默认运行做字节级漂移守卫（timeout fixture 掩码共享层生成的
 * trace_id/time 后比对）。记录组件测试来源见 fixtures-manifest.json。
 */

vi.mock('@shared/ui/TimerDisplay/TimerContainer', async () => {
  const React = await import('react');
  return {
    default: ({ onTimeout }: { onTimeout?: () => void }) =>
      React.createElement(
        'button',
        { type: 'button', onClick: onTimeout },
        '触发超时'
      ),
  };
});

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
const normalizeEol = (text: string) => text.replace(/\r\n/g, '\n');

const FIXTURES_DIR = path.join(
  process.cwd(),
  'src/submodules/hci-experiment-representative/fixtures'
);
const OPERATION_FIXTURE_FILE = 'experiment-page-operation-fixture.json';
const TIMEOUT_FIXTURE_FILE = 'experiment-page-timeout-fixture.json';
const MANIFEST_FILE = 'fixtures-manifest.json';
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

const renderCapturePage = (
  captured: CapturedSubmission,
  options: { showTimer?: boolean } = {}
) => {
  const submitAttempts = { count: 0 };
  const submitImpl = vi.fn(async (payload: { mark: unknown }) => {
    submitAttempts.count += 1;
    captured.mark = payload.mark as Record<string, any>;
    return { code: 200, msg: 'ok' };
  });
  const clock = createSteppingClock();
  const ids = createDeterministicIdFactories();
  render(
    <HCIExperimentRepresentativePage
      userContext={{ batchCode: 'HCI_EXP_BATCH', examNo: 'HCI_EXP_001' }}
      submitImpl={submitImpl}
      traceClock={clock}
      traceIdFactory={ids.traceIdFactory}
      submitAttemptIdFactory={ids.submitAttemptIdFactory}
      showTimer={options.showTimer}
    />
  );
  return { submitImpl, submitAttempts };
};

/** 双实例完整学生操作脚本（参数修改/运行/重置/提交收尾） */
const driveOperationScript = async (captured: CapturedSubmission) => {
  const { submitImpl } = renderCapturePage(captured);

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /重置/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getByRole('button', { name: /增加斜面角度/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[1]);
    fireEvent.click(screen.getByRole('button', { name: /增加小车质量/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[1]);
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
  });
  await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
  return captured.mark;
};

/** 计时语境：部分实验操作后计时归零触发共享超时自动提交 */
const driveTimeoutScript = async (captured: CapturedSubmission) => {
  const { submitImpl } = renderCapturePage(captured, { showTimer: true });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: '触发超时' }));
  });
  await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
  return captured.mark;
};

const buildOperationFixture = (mark: Record<string, any>) => ({
  fixture_id: 'hci-experiment-page-operation-fixture-1',
  description:
    '共享实验流程代表页：同页两个不同任务模型的完整学生操作（参数修改前后值、重复运行比较、重置保留、提交收尾），经统一提交链（l2-trace + 任务级校验器）捕获的真实 mark',
  capture: {
    batchCode: 'HCI_EXP_BATCH',
    examNo: 'HCI_EXP_001',
    mark,
  },
});

const buildTimeoutFixture = (mark: Record<string, any>) => ({
  fixture_id: 'hci-experiment-page-timeout-fixture-1',
  description:
    '共享实验流程代表页计时语境：部分实验操作后计时归零，共享超时自动提交路径（appendL2TimeoutOperations 显式 actor=system）捕获的真实 mark',
  capture: {
    batchCode: 'HCI_EXP_BATCH',
    examNo: 'HCI_EXP_001',
    mark,
  },
});

const serializeFixture = (fixture: unknown) => `${JSON.stringify(fixture, null, 2)}\n`;

/** timeout 路径的 TIMER_COMPLETE/SUBMIT_ATTEMPT(timeout) 由共享提交层生成
 * trace_id/time/submit_attempt_id（不可注入）：比对前掩码为占位符，
 * 其余内容（含实例身份 exp_run_id/run_seq/参数与结果快照）仍字节敏感。 */
const maskSharedGeneratedFields = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(maskSharedGeneratedFields);
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const masked: Record<string, unknown> = {};
    Object.entries(record).forEach(([key, item]) => {
      if (key === 'trace_id' && typeof item === 'string') {
        masked[key] = '<masked:shared-layer-generated>';
      } else if (key === 'time' && typeof item === 'string') {
        masked[key] = '<masked:shared-layer-generated>';
      } else if (key === 'submit_attempt_id' && typeof item === 'string') {
        masked[key] = '<masked:shared-layer-generated>';
      } else {
        masked[key] = maskSharedGeneratedFields(item);
      }
    });
    return masked;
  }
  return value;
};

/** 本轮 UPDATE 模式实际再生成的文件白名单（R2d：刷新只覆盖真实重写的文件） */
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
 * UPDATE 模式下自动刷新 manifest 的 fixture sha256（F4：再生成流程自包含）。
 * R2d 加固：只刷新本轮实际再生成文件的白名单条目，且在全部生成成功后
 * 统一执行——单个 fixture 生成失败/跳过时不会用陈旧读取污染其他条目。
 * HCI-CP-03 严格全成功门控（承接 CP-02 验收遗留 P3）：仅当本轮真实
 * 再生成的文件覆盖 manifest 全部 fixture 条目时才刷新；任一 fixture
 * 缺失即抛错且不写 manifest（杜绝"部分生成后刷新"）。
 * hash 定义 = 生成器写出的 LF 形态字节（serializeFixture 输出即 LF）；
 * CRLF 检出下直接 sha256 文件会不同，比对以 EOL 归一化为准。
 * 注意：自动刷新只覆盖仓内 fixtures-manifest.json；结果报告与 KB 附件
 * 的 hash/副本仍须人工同步（报告 §4 已注明）。
 */
const refreshManifestHashesInUpdateMode = async () => {
  if (!UPDATE_MODE || regeneratedFiles.size === 0) {
    return;
  }
  const manifestPath = path.join(FIXTURES_DIR, MANIFEST_FILE);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const allFixtureFiles = manifest.fixtures.map(fixture => fixture.file);
  const missing = allFixtureFiles.filter(file => !regeneratedFiles.has(file));
  if (missing.length > 0) {
    throw new Error(
      `[fixtures] UPDATE 模式刷新要求全部 fixture 再生成成功；本轮缺失：${missing.join(', ')}（请重跑完整 HCI_UPDATE_FIXTURES=1 流程；manifest 未被刷新）`
    );
  }
  let touched = false;
  for (const fixture of manifest.fixtures) {
    if (!regeneratedFiles.has(fixture.file)) {
      continue;
    }
    const fixtureText = await readFile(path.join(FIXTURES_DIR, fixture.file), 'utf8');
    fixture.sha256 = sha256(normalizeEol(fixtureText));
    touched = true;
  }
  if (touched) {
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  }
};

describe('operation fixtures: regenerate + drift guard (HCI-CP-02 AC05)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('both fixtures regenerate through a single success path and stay identical (HCI-CP-03 R2c alignment)', async () => {
    // 生成阶段（零写入）：两个旅程全部在内存生成——任一失败即抛错，
    // 不写任何文件（消除"第一份已落盘、第二份失败"的部分发布路径）
    const capturedOperation: CapturedSubmission = { mark: {} };
    const operationMark = await driveOperationScript(capturedOperation);
    const operationText = serializeFixture(buildOperationFixture(operationMark));

    cleanup(); // 两个真实页面渲染互不串扰（卸载首个页面再渲染第二个）

    const capturedTimeout: CapturedSubmission = { mark: {} };
    const timeoutMark = await driveTimeoutScript(capturedTimeout);
    const timeoutText = serializeFixture(buildTimeoutFixture(timeoutMark));

    if (UPDATE_MODE) {
      // 全部生成成功后才写任何文件，随后统一刷新 manifest 身份
      // （严格全成功门控：再生成集合必须覆盖 manifest 全部条目）
      await writeIfUpdateMode(OPERATION_FIXTURE_FILE, operationText);
      await writeIfUpdateMode(TIMEOUT_FIXTURE_FILE, timeoutText);
      await refreshManifestHashesInUpdateMode();
    }

    const committedOperation = await readFile(
      path.join(FIXTURES_DIR, OPERATION_FIXTURE_FILE),
      'utf8'
    );
    expect(normalizeEol(committedOperation)).toBe(operationText);
    const committedTimeout = await readFile(
      path.join(FIXTURES_DIR, TIMEOUT_FIXTURE_FILE),
      'utf8'
    );
    expect(
      JSON.stringify(maskSharedGeneratedFields(JSON.parse(normalizeEol(committedTimeout))))
    ).toBe(JSON.stringify(maskSharedGeneratedFields(JSON.parse(timeoutText))));
  });
});

describe('committed fixtures: Stage1-ready validation (HCI-CP-02 AC05)', () => {
  const buildValidator = () =>
    createTaskTraceValidator({
      fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
      contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
      schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
    });

  const readFixtureMark = async (fileName: string) => {
    const raw = await readFile(path.join(FIXTURES_DIR, fileName), 'utf8');
    return (JSON.parse(normalizeEol(raw)) as { capture: { mark: unknown } }).capture.mark;
  };

  it('operation fixture passes the task-level L2 trace validator', async () => {
    const mark = await readFixtureMark(OPERATION_FIXTURE_FILE);
    expect(() => buildValidator()(mark)).not.toThrow();
  });

  it('timeout fixture passes the task-level L2 trace validator with actor=system', async () => {
    const mark = (await readFixtureMark(TIMEOUT_FIXTURE_FILE)) as Record<string, any>;
    expect(() => buildValidator()(mark)).not.toThrow();
    const operationList = mark.operationList as Array<Record<string, any>>;
    const timerComplete = operationList.find(op => op.eventType === 'TIMER_COMPLETE');
    const timeoutAttempt = operationList.find(
      op => op.eventType === 'SUBMIT_ATTEMPT' && op.value.validation_status === 'timeout'
    );
    expect(timerComplete.value.metadata.actor).toBe('system');
    expect(timeoutAttempt.value.metadata.actor).toBe('system');
  });

  it('operation fixture carries the full experiment evidence chain (semantic invariants)', async () => {
    const mark = (await readFixtureMark(OPERATION_FIXTURE_FILE)) as Record<string, any>;
    const operationList = mark.operationList as Array<Record<string, any>>;
    const eventTypes = operationList.map(op => op.eventType);

    // 挂载期系统事件（START_PAGE 与 CONTENT_EXPOSE 的相对顺序由 React
    // effect 执行顺序决定，不作强断言；两者必须各出现一次）
    expect(eventTypes).toContain('START_PAGE');
    expect(eventTypes.filter(type => type === 'CONTENT_EXPOSE').length).toBe(1);
    // 参数修改：每次 SET_EXP_PARAM 都保留前后值
    const sets = operationList.filter(op => op.eventType === 'SET_EXP_PARAM');
    expect(sets).toHaveLength(5);
    sets.forEach(op => {
      expect(op.value).toHaveProperty('value_before');
      expect(op.value).toHaveProperty('value_after');
    });
    // 运行：参数快照/结果快照/run_seq 与实例身份关联
    const executes = operationList.filter(op => op.eventType === 'EXECUTE_EXP');
    expect(executes.map(op => op.value.exp_run_id)).toEqual([
      'inst_exp_kettle_exp_run_1',
      'inst_exp_kettle_exp_run_2',
      'inst_exp_ramp_exp_run_1',
      'inst_exp_ramp_exp_run_2',
    ]);
    // 重置保留重置前状态
    const resets = operationList.filter(op => op.eventType === 'RESET_EXP');
    expect(resets).toHaveLength(1);
    expect(resets[0].value.metadata.param_snapshot_before_reset).toEqual({
      power: '1500',
      volume: 600,
    });
    // 提交收尾：学生 success 提交
    const attempts = operationList.filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(attempts).toHaveLength(1);
    expect(attempts[0].value.validation_status).toBe('success');
    expect(attempts[0].value.metadata.actor).toBe('student');
    // 页码与逻辑页 ID 分离
    expect(mark.pageNumber).toBe('1.01');
    expect(operationList.every(op => op.value.page_id === 'hci_exp_simulation_page')).toBe(true);
  });

  it('fixtures manifest records identities and component test provenance', async () => {
    const raw = await readFile(path.join(FIXTURES_DIR, MANIFEST_FILE), 'utf8');
    const manifest = JSON.parse(normalizeEol(raw));
    expect(manifest.module_id).toBe('hci-experiment-representative');
    expect(manifest.declaration_version).toBe(runtimeArtifacts.declarationVersion);
    expect(manifest.bundle_hash).toBe(runtimeArtifacts.bundleHash);
    expect(manifest.contract).toEqual({
      file: 'hci_common_l2_contract.v1.1.0.json',
      sha256: 'e70b13bb7bb49ca7ebba6ad537b141f76118eb2619c85a6b3aa7b78d15b5ff75',
    });

    expect(manifest.fixtures.map(fixture => fixture.file).sort()).toEqual([
      OPERATION_FIXTURE_FILE,
      TIMEOUT_FIXTURE_FILE,
    ]);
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
            'src/submodules/hci-experiment-representative/__tests__/operationFixtures.test.tsx'
          )
        )
      ).toBe(true);
    }
  });
});
