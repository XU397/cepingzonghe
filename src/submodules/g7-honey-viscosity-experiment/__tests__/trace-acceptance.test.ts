import { describe, expect, it } from 'vitest';
import { createPageTraceLogger, validateTraceMark } from '@shared/services/submission/trace';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

// HCI-CP-13：运行时探针 mark 按蜂蜜任务自身 registry 校验（页型改名后
// legacy 白名单不再匹配；与 Component 运行时校验器同源）。
const honeyTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});

// 运行时探针携带的 registry 身份（与 useHoneyTraceLogger 注入同源）。
const HONEY_RUNTIME_REGISTRY_METADATA = {
  schemaVersion: runtimeArtifacts.schemaVersionLiteral,
  fieldRegistryVersion: runtimeArtifacts.fieldRegistryVersion,
  fieldRegistryHash: runtimeArtifacts.fieldRegistryHash,
  contentRegistryVersion: runtimeArtifacts.contentRegistryVersion,
  contentRegistryHash: runtimeArtifacts.contentRegistryHash,
};
import page01IntroFlow from '../../../../docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page01_intro_flow.json';
import page02QuestionGeneration from '../../../../docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page02_question_generation.json';
import page03FactorSelection from '../../../../docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page03_factor_selection.json';
import page04TransitionFlow from '../../../../docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page04_transition_flow.json';
import page07ExperimentIntro from '../../../../docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page07_experiment_intro.json';
import page08DirectSkip from '../../../../docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page08_direct_skip.json';
import page13TaskFinish from '../../../../docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page13_task_finish.json';
import { getTracePageConfigByStandardPageId, type TracePageConfig } from '../mapping';

// honey reuses banana canonical standardPageIds and registry hashes (design.md Decision 2),
// so the banana acceptance fixtures validate against honey's TRACE_PAGE_CONFIGS whose
// standardPageId matches. This test covers V1 page paths (A1_FLOW / B1 / C1 option_a~d
// subset / D1 / D2 / A1 finish) that are isomorphic to banana.
type AcceptanceCase = {
  case_id: string;
  input: {
    pageNumber: string | number;
    pageDesc: string;
    beginTime: string;
    endTime: string;
    answerList?: unknown[];
    imgList?: unknown[];
    operationList: unknown[];
  };
};

const v1IsomorphicCases: AcceptanceCase[] = [
  page01IntroFlow,
  page02QuestionGeneration,
  page03FactorSelection,
  page04TransitionFlow,
  page07ExperimentIntro,
  page08DirectSkip,
  page13TaskFinish,
];

const getTracePageConfig = (standardPageId: string) => {
  const page = getTracePageConfigByStandardPageId(standardPageId);
  if (!page) {
    throw new Error(`Missing trace page config for ${standardPageId}`);
  }
  return page;
};

describe('honey V1 acceptance paths validate against the shared trace contract', () => {
  it('every isomorphic V1 acceptance fixture validates through validateTraceMark', () => {
    v1IsomorphicCases.forEach(acceptanceCase => {
      const mark = {
        pageNumber: String(acceptanceCase.input.pageNumber),
        pageDesc: acceptanceCase.input.pageDesc,
        beginTime: acceptanceCase.input.beginTime,
        endTime: acceptanceCase.input.endTime,
        answerList: acceptanceCase.input.answerList || [],
        imgList: acceptanceCase.input.imgList || [],
        operationList: acceptanceCase.input.operationList,
      };
      expect(() => validateTraceMark(mark)).not.toThrow();
    });
  });

  it('honey TRACE_PAGE_CONFIGS resolve every V1 fixture standardPageId', () => {
    const standardPageIdsTouched = new Set<string>();
    v1IsomorphicCases.forEach(acceptanceCase => {
      acceptanceCase.input.operationList.forEach(operation => {
        const value = (operation as { value?: { page_id?: string } }).value;
        if (value && typeof value.page_id === 'string') {
          standardPageIdsTouched.add(value.page_id);
        }
      });
    });

    standardPageIdsTouched.forEach(standardPageId => {
      expect(getTracePageConfigByStandardPageId(standardPageId)).toBeDefined();
    });
  });

  it('honey D1 page_08 logger emits a validator-compatible mark (registry hash reuse)', () => {
    // Note: this test directly drives the trace logger and feeds the mark to validateTraceMark.
    // It verifies that honey reuses banana's standardPageId (page_08_simulation_explore) +
    // banana registry hashes, so a START_PAGE + SUBMIT_ATTEMPT mark passes the shared L2
    // validator. The 'success' status here is the logger's literal output, NOT honey's runtime
    // validatePage behavior. honey's runtime page_08 now requires at least one EXECUTE_EXP
    // (requiredExperimentCount=1, KB v2.3 §15) — the must-execute blocked/passed path is covered
    // by submission-format.test.ts ('handleFrameNext blocks page_08 when EXECUTE_EXP is missing').
    // banana's page_08 keeps the direct-skip path (requiredExperimentCount=0), covered by
    // banana's own acceptance suite + page08_direct_skip.json.
    const page = getTracePageConfig('page_08_simulation_explore') as TracePageConfig;
    const operations: Array<{ value: Record<string, any> }> = [];
    const logger = createPageTraceLogger({
      page,
      pageNumber: '1.09',
      logOperation: operation => operations.push(operation as { value: Record<string, any> }),
      now: () => new Date('2026-06-14T02:00:00.000Z'),
      idFactory: {
        traceId: () => 'honey-page08-trace',
        submitAttemptId: () => 'honey-page08-submit',
      },
      registryMetadata: HONEY_RUNTIME_REGISTRY_METADATA,
    });

    logger.startPage({ actor: 'system', initial_state: { temperature: 25 } });
    logger.submitAttempt({
      validationStatus: 'success',
      targetId: 'next_button',
      metadata: { actor: 'student' },
    });

    const mark = {
      pageNumber: '1.09',
      pageDesc: '模拟实验',
      beginTime: '2026-06-14T10:00:00.000+08:00',
      endTime: '2026-06-14T10:00:05.000+08:00',
      answerList: [],
      imgList: [],
      operationList: operations.map((operation, index) => ({
        ...operation,
        code: index + 1,
      })),
    };

    expect(() => honeyTaskTraceValidator(mark)).not.toThrow();
    expect(operations[0].value.page_id).toBe('page_08_simulation_explore');
    expect(operations[1].value.validation_status).toBe('success');
  });

  it('honey EXECUTE_EXP on page_08 logs into context operations (D1 count source)', () => {
    // The D1 change counts EXECUTE_EXP events. Verify the honey D1 logger can emit one.
    const page = getTracePageConfig('page_08_simulation_explore') as TracePageConfig;
    const operations: Array<{ eventType: string; value: Record<string, any> }> = [];
    const logger = createPageTraceLogger({
      page,
      pageNumber: '1.09',
      logOperation: operation =>
        operations.push(operation as { eventType: string; value: Record<string, any> }),
      now: () => new Date('2026-06-14T02:00:00.000Z'),
      idFactory: {
        traceId: () => 'honey-page08-execute-trace',
        expRunId: (_pageId, runSeq) => `page_08_simulation_explore_exp_run_${runSeq}`,
      },
      registryMetadata: HONEY_RUNTIME_REGISTRY_METADATA,
    });

    logger.startPage({ actor: 'system', initial_state: { temperature: 25 } });
    logger.executeExp('page_08_simulation_explore_exp_run_1', {});

    const executeEvents = operations.filter(op => op.eventType === 'EXECUTE_EXP');
    expect(executeEvents).toHaveLength(1);
    expect(executeEvents[0].value.exp_run_id).toBe('page_08_simulation_explore_exp_run_1');
  });
});
