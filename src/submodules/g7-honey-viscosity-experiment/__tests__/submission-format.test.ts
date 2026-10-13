import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RULE_CONFIG_HASH, RULE_CONFIG_VERSION } from '@shared/services/submission/trace';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import type { MarkObject } from '@shared/services/submission/schema.ts';
import G7HoneyViscosityExperiment from '../Component';
import { getTracePageConfigByLegacyPageId } from '../mapping';
import type { PageId } from '../mapping';
import type { SubmoduleProps } from '../types';
import { calculateFallTime } from '../components/physicsModel';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

// HCI-CP-06：蜂蜜事件字面量来自蜂蜜任务自身 registry（generated/ 同源导出，
// sync 防漂移）；旧骨架借用 banana v2.2 registry 字面量是多模块 registry
// 抽象落地前的过渡形态（design.md Decision 2 的 D4 后续），本迁移补齐。
const CANONICAL_TRACE_METADATA = {
  schema_version: runtimeArtifacts.schemaVersionLiteral,
  field_registry_version: runtimeArtifacts.fieldRegistryVersion,
  field_registry_hash: runtimeArtifacts.fieldRegistryHash,
  content_registry_version: runtimeArtifacts.contentRegistryVersion,
  content_registry_hash: runtimeArtifacts.contentRegistryHash,
  rule_config_version: RULE_CONFIG_VERSION,
  rule_config_hash: RULE_CONFIG_HASH,
};

const honeyTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});

const submitSpy = vi.fn(async (options?: { markOverride?: MarkObject }) => {
  try {
    honeyTaskTraceValidator(options?.markOverride);
    return true;
  } catch {
    return false;
  }
});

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
              defaultSubmit: vi.fn(async () => true),
              submit: submitSpy,
            });
          },
        },
        '下一步'
      )
    );
  };

  return { AssessmentPageFrame };
});

// Stub all honey pages as plain divs — this test only verifies frame wiring + mark shape.
vi.mock('../pages/Page01Notice', () => ({
  default: () => createElement('div', { 'data-testid': 'page-intro_notice' }, 'intro_notice'),
}));
vi.mock('../pages/Page02HoneyIntro', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_intro' }, 'honey_intro'),
}));
vi.mock('../pages/Page03HoneyQuestion', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_question' }, 'honey_question'),
}));
vi.mock('../pages/Page04HoneyFactorSelection', () => ({
  default: () =>
    createElement('div', { 'data-testid': 'page-honey_factor_selection' }, 'factor_selection'),
}));
vi.mock('../pages/Page05HoneyHypothesis', () => ({
  default: () =>
    createElement('div', { 'data-testid': 'page-honey_hypothesis' }, 'honey_hypothesis'),
}));
vi.mock('../pages/Page06HoneyDesign', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_design' }, 'honey_design'),
}));
vi.mock('../pages/Page07HoneyEvaluation', () => ({
  default: () =>
    createElement('div', { 'data-testid': 'page-honey_evaluation' }, 'honey_evaluation'),
}));
vi.mock('../pages/Page08HoneyExperimentIntro', () => ({
  default: () =>
    createElement('div', { 'data-testid': 'page-honey_experiment_intro' }, 'experiment_intro'),
}));
vi.mock('../pages/Page09HoneySimulationExplore', () => ({
  default: () =>
    createElement('div', { 'data-testid': 'page-honey_simulation_explore' }, 'simulation_explore'),
}));
vi.mock('../pages/Page10HoneyAnalysis1', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_analysis_1' }, 'analysis_1'),
}));
vi.mock('../pages/Page11HoneyAnalysis2', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_analysis_2' }, 'analysis_2'),
}));
vi.mock('../pages/Page12HoneyAnalysis3', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_analysis_3' }, 'analysis_3'),
}));
vi.mock('../pages/Page13HoneySolution', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_solution' }, 'solution'),
}));
vi.mock('../pages/Page14HoneyTaskCompletion', () => ({
  default: () =>
    createElement('div', { 'data-testid': 'page-honey_task_finish' }, 'task_finish'),
}));

const RUNTIME_FLOW_CONTEXT = {
  flowId: 'flow-honey',
  submoduleId: 'g7-honey-viscosity-experiment',
  stepIndex: 0,
};

const USER_CONTEXT: SubmoduleProps['userContext'] = {
  user: {
    studentName: '测试学生',
    examNo: 'E001',
    batchCode: 'B001',
  },
  session: {
    pageNum: '1',
    moduleUrl: '/flow/test',
    isAuthenticated: true,
  },
  helpers: {
    logOperation: vi.fn(),
    collectAnswer: vi.fn(),
    navigateToPage: vi.fn(),
  },
};

const renderExperiment = (initialPageId: PageId) =>
  render(
    createElement(G7HoneyViscosityExperiment, {
      initialPageId,
      userContext: USER_CONTEXT,
      flowContext: RUNTIME_FLOW_CONTEXT,
    })
  );

type FrameState = {
  currentPageId: string;
  validationError: string;
  operations: Array<{
    eventType: string;
    targetElement: string;
    value: string | Record<string, unknown>;
  }>;
};

const readFrameState = (): FrameState =>
  JSON.parse(
    screen.getByTestId('frame-state').textContent ||
      '{"currentPageId":"","validationError":"","operations":[]}'
  ) as FrameState;

describe('g7 honey submission format', () => {
  it('calculateFallTime returns the ported honey physics model data', () => {
    // Ported from legacy src/modules/grade-7-tracking/utils/physicsModel.js.
    expect(calculateFallTime(15, 25)).toBe(16.5);
    expect(calculateFallTime(21, 45)).toBe(0.3);
    expect(calculateFallTime(17, 35)).toBe(1.8);
  });

  it('honey events carry honey task registry literals (multi-module registry, HCI-CP-06)', () => {
    // 蜂蜜任务 registry 身份形态断言（内容身份由 honeyContractPackageSync 防漂移）；
    // schema_version 为共同 L2 合同字面量，rule_config 仍指向全局 v2.2
    expect(CANONICAL_TRACE_METADATA.field_registry_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(CANONICAL_TRACE_METADATA.content_registry_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(CANONICAL_TRACE_METADATA.rule_config_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(CANONICAL_TRACE_METADATA.schema_version).toBe('hci-common-l2-contract-1.1.0');
    expect(CANONICAL_TRACE_METADATA.field_registry_version).toBe(
      `g7-honey-viscosity-experiment-field-registry-${runtimeArtifacts.declarationVersion}`
    );
    expect(CANONICAL_TRACE_METADATA.content_registry_version).toBe(
      `g7-honey-viscosity-experiment-content-registry-${runtimeArtifacts.declarationVersion}`
    );
    expect(CANONICAL_TRACE_METADATA.rule_config_version).toMatch(/rule-config-v2\.\d+/);
  });

  it('every honey trace page resolves to a banana-compatible standardPageId', () => {
    const honeyTracePageIds: PageId[] = [
      'honey_intro',
      'honey_question',
      'honey_factor_selection',
      'honey_hypothesis',
      'honey_design',
      'honey_evaluation',
      'honey_experiment_intro',
      'honey_simulation_explore',
      'honey_analysis_1',
      'honey_analysis_2',
      'honey_analysis_3',
      'honey_solution',
      'honey_task_finish',
    ];

    honeyTracePageIds.forEach(pageId => {
      const config = getTracePageConfigByLegacyPageId(pageId);
      expect(config).toBeDefined();
      expect(config?.standardPageId).toMatch(/^page_\d{2}_/);
    });
  });

  it('page_08 declares requiredExperimentCount=1 (D1 must-execute, KB v2.3 §15)', () => {
    // D1 required_experiment_count (change science-inquiry-trace-contract-v2-3-d1-required-experiment):
    // honey page_08 declares requiredExperimentCount=1 so the student must execute at least one
    // experiment before next-page submit. banana page_08 stays default 0 (allow skipping); that
    // invariant is owned by banana's own submission-format test + page08_direct_skip.json, not here.
    const page08Config = getTracePageConfigByLegacyPageId('honey_simulation_explore');
    expect(page08Config?.requiredFields).toEqual([]);
    expect(page08Config?.requiredExperimentCount).toBe(1);
    expect(page08Config?.pageType).toBe('HONEY_SIMULATION_ONLY');
  });

  it('handleFrameNext blocks page_08 when EXECUTE_EXP is missing (D1 requiredExperimentCount=1)', async () => {
    // D1 required_experiment_count (change science-inquiry-trace-contract-v2-3-d1-required-experiment):
    // honey page_08 declares requiredExperimentCount=1. With the page stubbed as a plain div (no
    // execute button), clicking next must block via the L2 blocked path — validatePage returns
    // failure (EXECUTE_EXP count 0 < 1), submitAttempt emits validation_status='blocked', and
    // submitSpy is NOT called (navigation blocked).
    renderExperiment('honey_simulation_explore');

    await waitFor(() => {
      expect(readFrameState().currentPageId).toBe('honey_simulation_explore');
    });

    fireEvent.click(screen.getByTestId('frame-next-button'));

    await waitFor(() => {
      const submitAttempt = readFrameState().operations.find(
        operation => operation.eventType === 'SUBMIT_ATTEMPT'
      );
      expect(submitAttempt).toBeDefined();
    });

    const submitAttempt = readFrameState().operations.find(
      operation => operation.eventType === 'SUBMIT_ATTEMPT'
    );
    const value = submitAttempt?.value as Record<string, any>;

    expect(value.validation_status).toBe('blocked');
    expect(value.metadata?.submit_trigger).toBe('next_button');
    // D1 page has no requiredFields/fieldIds → mapBlockedMissingFieldsForL2 returns [] (all
    // missing keys skipped because allowedFields set is empty). EXECUTE_EXP is an event, not a
    // field, so it must NOT appear in missing_fields (semantic noise guard, design Decision 8).
    expect(value.metadata?.missing_fields).toEqual([]);
    expect(submitSpy).not.toHaveBeenCalled();
    // The blocked path must surface a user-visible prompt (not a disabled button — new frame
    // shows red validationError text and stops navigation).
    expect(readFrameState().validationError).toBeTruthy();
  });

  it('page_08 D1 pageType stays D1_SIMULATION_ONLY and required L2 events are not reduced (D6)', () => {
    // D6 guard (confirmed-decisions D6): the required_experiment_count parameter only changes
    // submit-time validation; it must NOT change the D1 page_type, the required L2 event set,
    // or any A1_FLOW transition-page contract. Assert the static config side of this invariant
    // (the runtime operationList side is covered by the acceptance case page08_must_execute_exp.json).
    const page08Config = getTracePageConfigByLegacyPageId('honey_simulation_explore');
    expect(page08Config?.pageType).toBe('HONEY_SIMULATION_ONLY');
    // The required_experiment_count parameter must NOT leak into field_registry / answerList /
    // operationList payload (design Decision 1 + spec Scenario: 参数不进入 payload). Assert it lives
    // only in TracePageConfig (a local mapping field), not in experimentParams or requiredFields.
    expect(page08Config?.experimentParams).toEqual({ temperature: 'exp_param_temperature' });
    expect(page08Config?.requiredFields).toEqual([]);
    // Transition pages (A1_FLOW) are untouched by this change.
    const introConfig = getTracePageConfigByLegacyPageId('honey_intro');
    expect(introConfig?.pageType).toBe('HONEY_FLOW');
    const taskFinishConfig = getTracePageConfigByLegacyPageId('honey_task_finish');
    expect(taskFinishConfig?.pageType).toBe('HONEY_FLOW');
  });

  it('handleFrameNext blocks D2 analysis page when the answer is missing (validatePage coverage)', async () => {
    // honey_analysis_1 (page_09 D2) requires only the Q5 answer selection (Component.tsx
    // validatePage collectMissingKeys([Q5_...]) — EXECUTE_EXP is optional on analysis pages,
    // students may proceed by just choosing). With the stubbed page rendering no answer,
    // clicking next must block via the L2 blocked path.
    renderExperiment('honey_analysis_1');

    await waitFor(() => {
      expect(readFrameState().currentPageId).toBe('honey_analysis_1');
    });

    fireEvent.click(screen.getByTestId('frame-next-button'));

    await waitFor(() => {
      const submitAttempt = readFrameState().operations.find(
        operation => operation.eventType === 'SUBMIT_ATTEMPT'
      );
      expect(submitAttempt).toBeDefined();
    });

    const submitAttempt = readFrameState().operations.find(
      operation => operation.eventType === 'SUBMIT_ATTEMPT'
    );
    const value = submitAttempt?.value as Record<string, any>;

    expect(value.validation_status).toBe('blocked');
    expect(value.metadata?.submit_trigger).toBe('next_button');
    // Q5 answer missing → maps to question_1_answer; EXECUTE_EXP is an event (not a field) so it
    // is intentionally NOT in missing_fields (it's a separate guard inside validatePage).
    expect(value.metadata?.missing_fields).toEqual(['question_1_answer']);
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('honey trace mark validates through the honey task validator (task registry)', () => {
    // 蜂蜜事件使用蜂蜜任务 registry 字面量；最小合法 L2 mark（START_PAGE
    // actor=system + SUBMIT_ATTEMPT success actor=student）必须通过蜂蜜
    // 任务级校验器（合同 actor 约定）。
    const baseTime = '2026-06-14T10:00:00.000+08:00';
    const mark = {
      pageNumber: '1.02',
      pageDesc: '蜂蜜的奥秘',
      beginTime: baseTime,
      endTime: baseTime,
      imgList: [],
      answerList: [],
      operationList: [
        {
          code: 1,
          targetElement: 'P1.02_page',
          eventType: 'START_PAGE',
          time: baseTime,
          value: {
            trace_id: 'honey-test-start',
            page_id: 'page_01_intro',
            page_type: 'HONEY_FLOW',
            target_id: 'page',
            target_type: 'page',
            metadata: { ...CANONICAL_TRACE_METADATA, actor: 'system' },
          },
        },
        {
          code: 2,
          targetElement: 'P1.02_next_button',
          eventType: 'SUBMIT_ATTEMPT',
          time: baseTime,
          value: {
            trace_id: 'honey-test-submit',
            page_id: 'page_01_intro',
            page_type: 'HONEY_FLOW',
            target_id: 'next_button',
            target_type: 'button',
            submit_attempt_id: 'honey-submit-1',
            validation_status: 'success',
            metadata: {
              ...CANONICAL_TRACE_METADATA,
              missing_fields: [],
              submit_trigger: 'next_button',
              actor: 'student',
            },
          },
        },
      ],
    } as unknown as MarkObject;

    expect(() => honeyTaskTraceValidator(mark)).not.toThrow();
  });
});
