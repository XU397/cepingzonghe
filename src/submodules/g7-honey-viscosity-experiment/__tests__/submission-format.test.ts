import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  CONTENT_REGISTRY_HASH,
  CONTENT_REGISTRY_VERSION,
  FIELD_REGISTRY_HASH,
  FIELD_REGISTRY_VERSION,
  RULE_CONFIG_HASH,
  RULE_CONFIG_VERSION,
  TRACE_SCHEMA_VERSION,
  validateTraceMark,
} from '@shared/services/submission/trace';
import type { MarkObject } from '@shared/services/submission/schema.ts';
import G7HoneyViscosityExperiment from '../Component';
import { getTracePageConfigByLegacyPageId } from '../mapping';
import type { PageId } from '../mapping';
import type { SubmoduleProps } from '../types';
import { calculateFallTime } from '../components/physicsModel';

// honey reuses banana canonical standardPageIds + registry hashes (design.md Decision 2),
// so the canonical trace metadata literals are the banana globals exported from the shared
// trace module. This test asserts honey emits exactly those literals.
const CANONICAL_TRACE_METADATA = {
  schema_version: TRACE_SCHEMA_VERSION,
  field_registry_version: FIELD_REGISTRY_VERSION,
  field_registry_hash: FIELD_REGISTRY_HASH,
  content_registry_version: CONTENT_REGISTRY_VERSION,
  content_registry_hash: CONTENT_REGISTRY_HASH,
  rule_config_version: RULE_CONFIG_VERSION,
  rule_config_hash: RULE_CONFIG_HASH,
};

const submitSpy = vi.fn(async (options?: { markOverride?: MarkObject }) => {
  try {
    validateTraceMark(options?.markOverride);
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

  it('honey shares banana canonical trace metadata shape (hash reuse)', () => {
    // honey reuses banana registry hashes (design.md Decision 2). Assert shape rather than
    // literal equality so this is a real assertion (the literals come from the same module as
    // CANONICAL_TRACE_METADATA, so literal equality would be a tautology). Drift detection of
    // the banana registry itself is owned by contracts-sync.test.ts.
    expect(CANONICAL_TRACE_METADATA.field_registry_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(CANONICAL_TRACE_METADATA.content_registry_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(CANONICAL_TRACE_METADATA.rule_config_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(CANONICAL_TRACE_METADATA.schema_version).toMatch(/science-inquiry-trace-v2\.\d+/);
    expect(CANONICAL_TRACE_METADATA.field_registry_version).toMatch(
      /science-inquiry-field-registry-v2\.\d+/
    );
    expect(CANONICAL_TRACE_METADATA.content_registry_version).toMatch(
      /science-inquiry-content-registry-banana-v2\.\d+/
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

  it('page_08 skeleton allows direct skip (validatePage default success)', () => {
    // SKELETON: the honey D1 page must NOT block on EXECUTE_EXP count.
    // The D1 change adds the count branch later.
    const page08Config = getTracePageConfigByLegacyPageId('honey_simulation_explore');
    expect(page08Config?.requiredFields).toEqual([]);
    expect(page08Config?.requiredExperimentCount).toBeUndefined();
  });

  it('handleFrameNext runs the L2 pipeline end-to-end on page_08 (default-success submit)', async () => {
    // page_08 is D1_SIMULATION_ONLY with default-success validatePage, so clicking next must
    // drive the full L2 pipeline: validatePage(ok) → frameTraceLogger emit START_PAGE +
    // SUBMIT_ATTEMPT(success) → submit(markOverride) → validateTraceMark passes.
    // drive the full L2 pipeline: validatePage(ok) → frameTraceLogger emit START_PAGE +
    // SUBMIT_ATTEMPT(success) → submit(markOverride) → validateTraceMark passes.
    renderExperiment('honey_simulation_explore');

    await waitFor(() => {
      expect(readFrameState().currentPageId).toBe('honey_simulation_explore');
    });

    fireEvent.click(screen.getByTestId('frame-next-button'));

    const submittedMark = await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledTimes(1);
      return submitSpy.mock.calls[0][0]?.markOverride as MarkObject | undefined;
    });

    // The submitted mark must pass the shared L2 validator (hash reuse contract).
    expect(() => validateTraceMark(submittedMark)).not.toThrow();

    const eventTypes = (submittedMark?.operationList || []).map(op => op.eventType);
    expect(eventTypes).toContain('START_PAGE');
    expect(eventTypes).toContain('SUBMIT_ATTEMPT');
    // Codes must be sequential positive integers.
    (submittedMark?.operationList || []).forEach((op, index) => {
      expect(op.code).toBe(index + 1);
    });
    // page_08 direct-skip (skeleton): SUBMIT_ATTEMPT validation_status must be 'success',
    // not 'blocked'. The D1 change will flip this to 'blocked' when requiredExperimentCount=1.
    const submitAttempt = (submittedMark?.operationList || []).find(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(
      (submitAttempt?.value as Record<string, unknown>).validation_status
    ).toBe('success');
  });

  it('handleFrameNext blocks D2 analysis page when EXECUTE_EXP is missing (validatePage coverage)', async () => {
    // honey_analysis_1 (page_09 D2) requires BOTH EXECUTE_EXP and Q5 answer (Component.tsx
    // validatePage collectMissingKeys([EXECUTE_EXP, Q5_...])). With the stubbed page rendering
    // no execute button and no answer, clicking next must block via the L2 blocked path.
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

  it('honey trace mark validates through the L2 trace validator (hash reuse)', () => {
    // honey reuses banana canonical standardPageId + registry hashes. A minimal valid L2 mark
    // for page_01_intro (START_PAGE + SUBMIT_ATTEMPT success) must pass validateTraceMark.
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
            page_type: 'A1_FLOW',
            target_id: 'page',
            target_type: 'page',
            metadata: CANONICAL_TRACE_METADATA,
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
            page_type: 'A1_FLOW',
            target_id: 'next_button',
            target_type: 'button',
            submit_attempt_id: 'honey-submit-1',
            validation_status: 'success',
            metadata: {
              ...CANONICAL_TRACE_METADATA,
              missing_fields: [],
              submit_trigger: 'next_button',
            },
          },
        },
      ],
    } as unknown as MarkObject;

    expect(() => validateTraceMark(mark)).not.toThrow();
  });
});
