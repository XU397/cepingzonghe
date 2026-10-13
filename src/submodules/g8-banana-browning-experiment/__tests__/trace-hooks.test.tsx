import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

// HCI-CP-13：香蕉 mark 校验=任务自身 registry（generated/ 同源导出），
// 对齐 honey 形态；legacy validateTraceMark 的页型白名单与香蕉新页型
// （BANANA_<拓扑语义>）不再匹配。
const bananaTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});
import { G8BananaBrowningProvider, useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import { optionIdFromOptionLabel } from '../trace/fieldBindings';
import { useTracePageStart } from '../trace/useTracePageStart';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';
import type { OperationLog } from '../types';

const FLOW_CONTEXT = {
  flowId: 'flow-banana',
  submoduleId: 'g8-banana-browning-experiment',
  stepIndex: 0,
  moduleName: '8年级香蕉变黑科学探究',
  pageId: 'simulation_question_1',
};

const TRACE_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}(Z|[+-]\d{2}:\d{2})$/;

interface TraceHarnessProps {
  flowContext?: typeof FLOW_CONTEXT;
  metadata?: Record<string, unknown>;
}

function TraceHarness({ flowContext = FLOW_CONTEXT, metadata }: TraceHarnessProps) {
  const { operations } = useG8BananaBrowningContext();

  useTracePageStart({
    pageId: 'simulation_question_1',
    pageNumber: '1.10',
    flowContext,
    metadata,
  });

  return <pre data-testid="operations">{JSON.stringify(operations)}</pre>;
}

const renderTraceHarness = (props: TraceHarnessProps = {}) =>
  render(
    <G8BananaBrowningProvider initialPageId="simulation_question_1">
      <TraceHarness {...props} />
    </G8BananaBrowningProvider>
  );

const readOperations = (): OperationLog[] =>
  JSON.parse(screen.getByTestId('operations').textContent || '[]') as OperationLog[];

const readStartPageOperations = () =>
  readOperations().filter(operation => operation.eventType === 'START_PAGE');

const buildTraceMark = (operationList: OperationLog[]) => ({
  pageNumber: '1.10',
  pageDesc: '模拟实验 + 问题1',
  beginTime: '2026-06-03T10:10:00.000+08:00',
  endTime: '2026-06-03T10:10:01.000+08:00',
  imgList: [],
  answerList: [],
  operationList,
});

describe('g8 banana trace hooks', () => {
  it('preserves L2 timestamp format and value objects through the banana context logger', async () => {
    renderTraceHarness({ metadata: { entry_reason: 'test' } });

    await waitFor(() => {
      expect(readStartPageOperations()).toHaveLength(1);
    });

    const [startPage] = readStartPageOperations();

    expect(startPage.time).toMatch(TRACE_TIMESTAMP_PATTERN);
    expect(typeof startPage.value).toBe('object');
    expect(startPage.value).toMatchObject({
      trace_id: expect.any(String),
      page_id: 'page_09_experiment_question_1',
      page_type: 'BANANA_SIMULATION_QUESTION',
      target_id: 'page',
      target_type: 'page',
    });
    expect(() => bananaTaskTraceValidator(buildTraceMark([startPage]))).not.toThrow();
  });

  it('emits START_PAGE only once when equivalent metadata and flow context get new identities', async () => {
    const { rerender } = renderTraceHarness({
      flowContext: { ...FLOW_CONTEXT },
      metadata: { source: 'inline' },
    });

    await waitFor(() => {
      expect(readStartPageOperations()).toHaveLength(1);
    });

    rerender(
      <G8BananaBrowningProvider initialPageId="simulation_question_1">
        <TraceHarness flowContext={{ ...FLOW_CONTEXT }} metadata={{ source: 'inline' }} />
      </G8BananaBrowningProvider>
    );

    await act(async () => {
      await Promise.resolve();
    });

    rerender(
      <G8BananaBrowningProvider initialPageId="simulation_question_1">
        <TraceHarness flowContext={{ ...FLOW_CONTEXT }} metadata={{ source: 'inline' }} />
      </G8BananaBrowningProvider>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(readStartPageOperations()).toHaveLength(1);
  });

  it('maps option labels A-E and falls back to the normalized label', () => {
    expect(['A. 3天', 'B. 6天', 'C. 9天', 'D. 12天', 'E. 15天'].map(optionIdFromOptionLabel)).toEqual([
      'option_a',
      'option_b',
      'option_c',
      'option_d',
      'option_e',
    ]);
    expect(optionIdFromOptionLabel('  custom_option  ')).toBe('custom_option');
  });

  it('banana events carry the banana package registry identity (registryMetadata wiring, HCI-CP-13)', async () => {
    // BE-08 cross-repo-findings 发现 2：useBananaTraceLogger 此前未传
    // registryMetadata，13 个 HCI 页真实 mark 声明共享 legacy v2.2 registry
    // 身份（science-inquiry-field-registry-v2.2@74dd8696…），既不等于 BE 已知
    // legacy 合同也不等于 banana 包身份 → Stage1 FIELD/CONTENT_REGISTRY_VERSION_
    // MISMATCH、保全 HCI_SAMPLE_NON_HCI_INPUT 拒绝。本用例锁 banana 事件必须
    // 声明 generated/ 同源导出的 banana 包身份（对齐 honey/bun/g4 形态）。
    renderTraceHarness({ metadata: { entry_reason: 'test' } });

    await waitFor(() => {
      expect(readStartPageOperations()).toHaveLength(1);
    });

    const [startPage] = readStartPageOperations();
    expect(startPage.value.metadata).toMatchObject({
      schema_version: runtimeArtifacts.schemaVersionLiteral,
      field_registry_version: runtimeArtifacts.fieldRegistryVersion,
      field_registry_hash: runtimeArtifacts.fieldRegistryHash,
      content_registry_version: runtimeArtifacts.contentRegistryVersion,
      content_registry_hash: runtimeArtifacts.contentRegistryHash,
    });
    // 身份必须是 banana 包域，不再是共享 legacy v2.2 域（负断言防回退）。
    expect(String(startPage.value.metadata.field_registry_version)).toMatch(
      /^g8-banana-browning-experiment-field-registry-/
    );
    expect(String(startPage.value.metadata.content_registry_version)).toMatch(
      /^g8-banana-browning-experiment-content-registry-/
    );
  });
});
