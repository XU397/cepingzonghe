import React, { Suspense, lazy, useCallback, useEffect, useMemo } from 'react';
import { AssessmentPageFrame } from '@shared/ui/PageFrame';
import entryFrameStyles from './styles/EntryPageFrame.module.css';
import { formatTimestamp } from '@shared/services/dataLogger.js';
import EventTypes from '@shared/services/submission/eventTypes.js';
import {
  collectAnswers as collectAnswersFromConfig,
  buildPageDesc as buildSharedPageDesc,
} from '@shared/services/submission/submoduleAdapter';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import type { OperationLog, SubmoduleProps } from './types';
import { useHoneyTraceLogger } from './trace/useHoneyTraceLogger';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from './generated/field-registry.json';
import contentRegistryJson from './generated/content-registry.json';
import runtimeArtifacts from './generated/task-contract-artifacts.json';
import { TraceCaptureProvider, type TraceCaptureHarness } from './trace/traceCaptureContext';

/**
 * HCI-CP-06：运行时 trace 校验器切换为蜂蜜任务自身的 registry
 * （createTaskTraceValidator + generated/ 同源导出产物）。
 *
 * 旧骨架借用 banana v2.2 registry 字面量与校验器（design Decision 2
 * 过渡形态）：蜂蜜 6 选项因素选择（option_e/f）与蜂蜜专属素材身份
 * （resource_card_* 等）在 banana 绑定校验器下无法合法提交——
 * mapping 注释明示等待共享多模块 registry 抽象（CP-01 已交付）。
 * 本迁移补齐该遗留：事件/校验均使用蜂蜜任务 registry（AC04 不串用
 * 香蕉定义）；banana 模块的 validateTraceMark 路径不受影响。
 */
const honeyTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});
import {
  HONEY_QUESTION_BY_ANSWER_KEY,
  HONEY_TEXT_FIELD_BY_ANSWER_KEY,
} from './trace/fieldBindings';
import {
  G7HoneyViscosityProvider,
  useG7HoneyViscosityContext,
} from './context/G7HoneyViscosityContext';
import {
  getTracePageConfigByLegacyPageId,
  getSubPageNumByPageId,
  getPageConfig,
  PAGE_CONFIGS,
  PAGE_DESC_MAP,
  SUBMODULE_MAPPING_CONFIG,
  type PageId,
  type TracePageConfig,
} from './mapping';

const Page01Notice = lazy(() => import('./pages/Page01Notice'));
const Page02HoneyIntro = lazy(() => import('./pages/Page02HoneyIntro'));
const Page03HoneyQuestion = lazy(() => import('./pages/Page03HoneyQuestion'));
const Page04HoneyFactorSelection = lazy(() => import('./pages/Page04HoneyFactorSelection'));
const Page05HoneyHypothesis = lazy(() => import('./pages/Page05HoneyHypothesis'));
const Page06HoneyDesign = lazy(() => import('./pages/Page06HoneyDesign'));
const Page07HoneyEvaluation = lazy(() => import('./pages/Page07HoneyEvaluation'));
const Page08HoneyExperimentIntro = lazy(() => import('./pages/Page08HoneyExperimentIntro'));
const Page09HoneySimulationExplore = lazy(() => import('./pages/Page09HoneySimulationExplore'));
const Page10HoneyAnalysis1 = lazy(() => import('./pages/Page10HoneyAnalysis1'));
const Page11HoneyAnalysis2 = lazy(() => import('./pages/Page11HoneyAnalysis2'));
const Page12HoneyAnalysis3 = lazy(() => import('./pages/Page12HoneyAnalysis3'));
const Page13HoneySolution = lazy(() => import('./pages/Page13HoneySolution'));
const Page14HoneyTaskCompletion = lazy(() => import('./pages/Page14HoneyTaskCompletion'));

const PageRouter: React.FC = () => {
  const { currentPageId } = useG7HoneyViscosityContext();

  switch (currentPageId) {
    case 'intro_notice':
      return <Page01Notice />;
    case 'honey_intro':
      return <Page02HoneyIntro />;
    case 'honey_question':
      return <Page03HoneyQuestion />;
    case 'honey_factor_selection':
      return <Page04HoneyFactorSelection />;
    case 'honey_hypothesis':
      return <Page05HoneyHypothesis />;
    case 'honey_design':
      return <Page06HoneyDesign />;
    case 'honey_evaluation':
      return <Page07HoneyEvaluation />;
    case 'honey_experiment_intro':
      return <Page08HoneyExperimentIntro />;
    case 'honey_simulation_explore':
      return <Page09HoneySimulationExplore />;
    case 'honey_analysis_1':
      return <Page10HoneyAnalysis1 />;
    case 'honey_analysis_2':
      return <Page11HoneyAnalysis2 />;
    case 'honey_analysis_3':
      return <Page12HoneyAnalysis3 />;
    case 'honey_solution':
      return <Page13HoneySolution />;
    case 'honey_task_finish':
      return <Page14HoneyTaskCompletion />;
    default:
      return <Page01Notice />;
  }
};

const HONEY_MODULE_NAME = '7年级蜂蜜黏度科学探究';

const formatPageNumber = (stepIndex: number | undefined, subPageNum: number) => {
  const safeStep = typeof stepIndex === 'number' ? stepIndex + 1 : 1;
  return encodeCompositePageNum(safeStep, subPageNum);
};

type PageValidationSuccess = { ok: true };
type PageValidationFailure = {
  ok: false;
  reason: string;
  message: string;
  missing: string[];
};
type PageValidationResult = PageValidationSuccess | PageValidationFailure;

const VALIDATION_REASON = 'required_fields_missing';
const SIMULATION_EXECUTE_EVENT = 'EXECUTE_EXP';
const INTRO_COUNTDOWN_REASON = 'countdown_not_finished';

type OperationWithOptionalCode = Omit<OperationLog, 'code'> & { code?: number };

const createSubmitAttemptId = () =>
  `submit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const isRecordValue = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

const isCurrentPageL2TraceOperation = (
  operation: OperationWithOptionalCode,
  tracePageConfig: TracePageConfig
) => {
  const value = operation.value;
  return Boolean(
    isRecordValue(value) &&
      typeof value.trace_id === 'string' &&
      value.page_id === tracePageConfig.standardPageId
  );
};

const isCurrentPageStartPage = (
  operation: OperationWithOptionalCode,
  tracePageConfig: TracePageConfig
) =>
  operation.eventType === 'START_PAGE' &&
  isCurrentPageL2TraceOperation(operation, tracePageConfig);

const isL2SuccessSubmitAttempt = (
  operation: OperationWithOptionalCode,
  tracePageConfig: TracePageConfig
) => {
  const value = operation.value;
  return Boolean(
    operation.eventType === 'SUBMIT_ATTEMPT' &&
      isCurrentPageL2TraceOperation(operation, tracePageConfig) &&
      isRecordValue(value) &&
      value.validation_status === 'success' &&
      value.target_id === 'next_button'
  );
};

const mapBlockedMissingFieldsForL2 = (
  tracePageConfig: TracePageConfig | undefined,
  missingFields: string[]
) => {
  const allowedFields = new Set([
    ...(tracePageConfig?.requiredFields || []),
    ...(tracePageConfig?.fieldIds || []),
  ]);
  const fallbackFieldByMissingKey: Record<string, string> = {
    Q2_影响因素: 'factor_selection',
    Q8_方案表格: 'plan_table',
    Q8_最优方案: 'plan_table',
  };
  const mappedFields: string[] = [];

  for (const missingField of missingFields) {
    const questionBinding =
      HONEY_QUESTION_BY_ANSWER_KEY[
        missingField as keyof typeof HONEY_QUESTION_BY_ANSWER_KEY
      ];
    const fieldId =
      HONEY_TEXT_FIELD_BY_ANSWER_KEY[missingField] ||
      questionBinding?.fieldId ||
      fallbackFieldByMissingKey[missingField];

    if (!fieldId) {
      continue;
    }
    if (allowedFields.size > 0 && !allowedFields.has(fieldId)) {
      continue;
    }
    if (!mappedFields.includes(fieldId)) {
      mappedFields.push(fieldId);
    }
  }

  return mappedFields;
};

const withSequentialOperationCodes = (
  operations: OperationWithOptionalCode[]
): OperationLog[] =>
  operations.map((operation, index) => ({
    ...operation,
    code: index + 1,
  }));

const withStartPageFlowContext = (
  operation: OperationLog,
  tracePageConfig: TracePageConfig | undefined,
  traceFlowContext: Record<string, unknown> | null
): OperationLog => {
  if (
    !tracePageConfig ||
    !traceFlowContext ||
    !isCurrentPageStartPage(operation, tracePageConfig) ||
    !isRecordValue(operation.value)
  ) {
    return operation;
  }

  return {
    ...operation,
    value: {
      ...operation.value,
      metadata: {
        ...(isRecordValue(operation.value.metadata) ? operation.value.metadata : {}),
        flow_context: traceFlowContext,
      },
    },
  };
};

const buildValidationSuccess = (): PageValidationSuccess => ({ ok: true });

const buildValidationFailure = (
  reason: string,
  message: string,
  missing: string[]
): PageValidationResult => ({
  ok: false,
  reason,
  message,
  missing,
});

const validatePage = (
  pageId: PageId,
  answers: Record<string, unknown>,
  validationContext?: { operations?: OperationLog[] }
): PageValidationResult => {
  const operations = validationContext?.operations ?? [];
  const hasTextAnswer = (value: unknown) => String(value || '').trim().length > 0;
  const hasSelectionAnswer = (value: unknown) =>
    value !== undefined && value !== null && value !== '';
  const buildMissingResult = (
    missing: string[],
    message: string,
    reason = VALIDATION_REASON
  ): PageValidationResult =>
    missing.length > 0 ? buildValidationFailure(reason, message, missing) : buildValidationSuccess();
  const collectMissingKeys = (
    requiredKeys: string[],
    predicate: (_key: string) => boolean
  ): string[] => requiredKeys.filter(key => !predicate(key));

  if (pageId === 'intro_notice') {
    const missing = collectMissingKeys(
      ['timer_completed', 'instructions_read'],
      key => answers[key] === 'true'
    );

    return buildMissingResult(
      missing,
      missing.includes('timer_completed')
        ? '请仔细阅读注意事项，倒计时结束后才能继续'
        : '请勾选我已阅读并理解上述注意事项',
      missing.includes('timer_completed') ? INTRO_COUNTDOWN_REASON : VALIDATION_REASON
    );
  }

  switch (pageId) {
    case 'honey_question': {
      return buildMissingResult(
        collectMissingKeys(['Q1_科学问题'], key => hasTextAnswer(answers[key])),
        '请输入你的科学问题'
      );
    }
    case 'honey_factor_selection': {
      return buildMissingResult(
        collectMissingKeys(['Q2_影响因素'], key => hasSelectionAnswer(answers[key])),
        '请完成当前页面必填项'
      );
    }
    case 'honey_design': {
      return buildMissingResult(
        collectMissingKeys(
          ['Q3a_想法1', 'Q3b_想法2', 'Q3c_想法3'],
          key => hasTextAnswer(answers[key])
        ),
        '请完成当前页面必填项'
      );
    }
    case 'honey_evaluation': {
      return buildMissingResult(
        collectMissingKeys(
          [
            'Q4a_观察法优点',
            'Q4b_观察法缺点',
            'Q4c_落球法优点',
            'Q4d_落球法缺点',
            'Q4e_流速法优点',
            'Q4f_流速法缺点',
          ],
          key => hasTextAnswer(answers[key])
        ),
        '请完成当前页面必填项'
      );
    }
    case 'honey_analysis_1': {
      // D2 analysis pages allow (but do not require) re-running the experiment to observe
      // data before answering. validatePage only requires the answer selection; EXECUTE_EXP
      // is optional (matches legacy Page11/12/13 which let students proceed by just choosing).
      return buildMissingResult(
        collectMissingKeys(['Q5_含水量下落时间最长'], key => hasSelectionAnswer(answers[key])),
        '请完成当前页面必填项'
      );
    }
    case 'honey_analysis_2': {
      return buildMissingResult(
        collectMissingKeys(['Q6_温度阈值'], key => hasSelectionAnswer(answers[key])),
        '请完成当前页面必填项'
      );
    }
    case 'honey_analysis_3': {
      return buildMissingResult(
        collectMissingKeys(['Q7_变化速度较慢含水量'], key => hasSelectionAnswer(answers[key])),
        '请完成当前页面必填项'
      );
    }
    case 'honey_solution': {
      // E1 page_12 solution selection. Mirrors legacy Page14_Solution canSubmit: at least one
      // valid table row (temperature + waterContent both selected) + reason text >= 4 chars.
      // The best-solution star is NOT forced (legacy canSubmit did not require it; trace
      // requiredFields is ['plan_table', 'reason_text'] — no best_solution field).
      const reasonValue = String(answers['Q8_理由'] ?? '').trim();
      const missing: string[] = [];
      if (!hasSelectionAnswer(answers['Q8_方案表格'])) {
        missing.push('Q8_方案表格');
      }
      if (reasonValue.length < 4) {
        missing.push('Q8_理由');
      }
      return buildMissingResult(missing, '请完成当前页面必填项');
    }
    case 'honey_simulation_explore': {
      // D1 required_experiment_count (KB v2.3 §15, change science-inquiry-trace-contract-v2-3-d1-required-experiment).
      // When requiredExperimentCount > 0, the student must execute at least that many experiments
      // before the next-page submit is allowed. Count comes from the current operations snapshot
      // (EXECUTE_EXP events), mirroring banana's hasSimulationExecute but generalized to a count.
      const traceConfig = getTracePageConfigByLegacyPageId(pageId);
      const requiredCount = traceConfig?.requiredExperimentCount ?? 0;
      if (requiredCount > 0) {
        const executeCount = operations.filter(
          operation => operation.eventType === SIMULATION_EXECUTE_EVENT
        ).length;
        if (executeCount < requiredCount) {
          // D1 page has no requiredFields (fieldIds empty), so missing array stays empty;
          // mapBlockedMissingFieldsForL2 will return [] for this page. Do not push EXECUTE_EXP
          // into missing (it is an event, not a field — would be semantic noise).
          return buildValidationFailure(
            VALIDATION_REASON,
            '请先完成实验',
            []
          );
        }
      }
      return buildValidationSuccess();
    }
    default:
      return buildValidationSuccess();
  }
};

function G7HoneyViscosityFrame(
  props: Omit<SubmoduleProps, 'initialPageId'> & { traceCaptureHarness?: TraceCaptureHarness | null }
) {
  const { flowContext, userContext, traceCaptureHarness } = props;
  const {
    currentPageId,
    navigateToPage,
    logOperation,
    clearOperations,
    answerDraft,
    pageStartTime,
    setFlowContext,
    setValidationError,
    validationError,
    flushTraceCollectors,
    getOperationsSnapshot,
  } = useG7HoneyViscosityContext();

  useEffect(() => {
    if (flowContext) {
      setFlowContext({
        flowId: flowContext.flowId,
        submoduleId: flowContext.submoduleId,
        stepIndex: flowContext.stepIndex,
      });
    }
  }, [flowContext, setFlowContext]);

  const pageConfig = getPageConfig(currentPageId as PageId);
  const tracePageConfig = getTracePageConfigByLegacyPageId(currentPageId);
  const isL2TracePage = Boolean(tracePageConfig);
  const navigationMode = pageConfig?.navigationMode ?? 'experiment';
  const currentStep = pageConfig?.stepIndex ?? 0;
  const totalSteps = PAGE_CONFIGS.filter(config => config.stepIndex > 0).length;
  const subPageNum = getSubPageNumByPageId(currentPageId as PageId);
  const submissionStepIndex =
    typeof flowContext?.stepIndex === 'number'
      ? flowContext.stepIndex
      : (pageConfig?.stepIndex ?? 0);
  const pageNumber = formatPageNumber(submissionStepIndex, subPageNum);
  const traceFlowContext = useMemo(
    () =>
      flowContext
        ? {
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            moduleName: HONEY_MODULE_NAME,
            pageId: currentPageId,
          }
        : null,
    [
      currentPageId,
      flowContext?.flowId,
      flowContext?.stepIndex,
      flowContext?.submoduleId,
    ]
  );
  const frameTraceLogger = useHoneyTraceLogger({
    pageId: currentPageId as PageId,
    pageNumber,
    flowContext: traceFlowContext,
    ...(traceCaptureHarness?.now ? { now: traceCaptureHarness.now } : {}),
    ...(traceCaptureHarness?.idFactory ? { idFactory: traceCaptureHarness.idFactory } : {}),
  });
  const pageDesc = pageConfig?.pageDesc ?? currentPageId;
  const showTimer = navigationMode !== 'hidden';

  const pageAnswers = answerDraft.pageAnswers[currentPageId] || {};
  const answers = useMemo(
    () =>
      Object.entries(pageAnswers).reduce(
        (acc, [key, meta]) => {
          acc[key] = meta?.value;
          return acc;
        },
        {} as Record<string, unknown>
      ),
    [pageAnswers]
  );

  useEffect(() => {
    if (flowContext?.updateModuleProgress) {
      flowContext.updateModuleProgress(String(subPageNum));
    }
  }, [flowContext, subPageNum]);

  const getOperationsForSubmission = useCallback(
    () =>
      getOperationsSnapshot()
        .filter(operation => !operation.pageId || operation.pageId === currentPageId)
        .map(operation =>
          withStartPageFlowContext(operation, tracePageConfig, traceFlowContext)
        ),
    [currentPageId, getOperationsSnapshot, traceFlowContext, tracePageConfig]
  );

  const buildPageDesc = useCallback(
    (pageId: PageId) => {
      const title = PAGE_DESC_MAP[pageId] || '未知页面';
      const currentFlowContext = flowContext
        ? {
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            totalSteps: 0,
          }
        : null;

      return buildSharedPageDesc(title, currentFlowContext);
    },
    [flowContext]
  );

  const buildAnswerList = useCallback(() => {
    return collectAnswersFromConfig(currentPageId, answers, SUBMODULE_MAPPING_CONFIG).filter(
      entry => entry.value !== ''
    );
  }, [answers, currentPageId]);

  const buildSubmissionMark = useCallback(
    () => {
      flushTraceCollectors();
      return {
        pageNumber,
        pageDesc: buildPageDesc(currentPageId as PageId),
        operationList: getOperationsForSubmission(),
        answerList: buildAnswerList(),
        beginTime: pageStartTime ? formatTimestamp(pageStartTime) : formatTimestamp(new Date()),
        endTime: formatTimestamp(new Date()),
        imgList: [],
      };
    },
    [
      buildAnswerList,
      buildPageDesc,
      currentPageId,
      flushTraceCollectors,
      getOperationsForSubmission,
      pageNumber,
      pageStartTime,
    ]
  );

  const submissionConfig = useMemo(() => {
    const getUserContext = () => ({
      batchCode: (userContext as any)?.batchCode || (userContext as any)?.user?.batchCode || '',
      examNo: (userContext as any)?.examNo || (userContext as any)?.user?.examNo || '',
    });

    const getFlowContext = flowContext?.flowId
      ? () => ({
          flowId: flowContext.flowId,
          submoduleId: flowContext.submoduleId,
          stepIndex: flowContext.stepIndex,
          moduleName: HONEY_MODULE_NAME,
          pageId: currentPageId,
        })
      : undefined;

    return {
      getUserContext,
      getFlowContext,
      buildMark: buildSubmissionMark,
      lifecycleMode: isL2TracePage ? 'l2-trace' : 'legacy',
      traceValidator: isL2TracePage ? honeyTaskTraceValidator : undefined,
      allowProceedOnFailureInDev: Boolean(import.meta.env?.DEV),
      logOperation,
    };
  }, [
    buildSubmissionMark,
    currentPageId,
    flowContext,
    isL2TracePage,
    logOperation,
    userContext,
  ]);

  const goToNextPage = useCallback(() => {
    const currentIndex = PAGE_CONFIGS.findIndex(
      config => config.pageId === (currentPageId as PageId)
    );

    if (currentIndex >= 0 && currentIndex < PAGE_CONFIGS.length - 1) {
      navigateToPage(PAGE_CONFIGS[currentIndex + 1].pageId);
      return;
    }

    if (currentIndex === PAGE_CONFIGS.length - 1 && flowContext?.onComplete) {
      flowContext.onComplete();
    }
  }, [currentPageId, flowContext, navigateToPage]);

  const handleFrameNext = useCallback(
    async ({
      defaultSubmit,
      submit,
    }: {
      defaultSubmit?: () => Promise<boolean>;
      submit?: (_options?: {
        markOverride?: ReturnType<typeof buildSubmissionMark>;
      }) => Promise<boolean>;
    }) => {
      flushTraceCollectors();
      const currentOperationsForSubmission = getOperationsForSubmission();
      const validation = validatePage(currentPageId as PageId, answers, {
        operations: currentOperationsForSubmission,
      });

      if (!validation.ok) {
        const message = validation.message || '请完成当前页面必填项';
        const timestamp = formatTimestamp(new Date());
        setValidationError(message);
        if (isL2TracePage) {
          frameTraceLogger?.submitAttempt({
            validationStatus: 'blocked',
            missingFields: mapBlockedMissingFieldsForL2(
              tracePageConfig,
              validation.missing || []
            ),
            targetId: 'next_button',
            submitTrigger: 'next_button',
            // 任务级校验器（合同 actor_convention）：用户发起的提交尝试
            // （success/blocked）actor 必须为 student
            metadata: { actor: 'student' },
          });
        } else {
          logOperation({
            targetElement: `P${pageNumber}_下一页按钮`,
            eventType: EventTypes.CLICK_BLOCKED,
            value: {
              reason: validation.reason,
              missing: validation.missing,
              timestamp,
              message,
            },
            time: timestamp,
            pageId: currentPageId,
          });
        }
        return false;
      }

      setValidationError('');
      if (isL2TracePage && tracePageConfig && frameTraceLogger && typeof submit === 'function') {
        const startPageOperation = frameTraceLogger.emit(
          'START_PAGE',
          {},
          {
            targetId: 'page',
            targetType: 'page',
            metadata: {
              // 任务级校验器（合同 actor_convention）：START_PAGE 为系统事件
              actor: 'system',
              flow_context: traceFlowContext,
            },
            emit: false,
          }
        );
        const submitAttemptOperation = frameTraceLogger.emit(
          'SUBMIT_ATTEMPT',
          {
            // fixture 捕获缝隙（CP-05 先例）：success 的 submit_attempt_id
            // 本地生成不可注入，经 harness 注入后字节可复现
            submit_attempt_id:
              traceCaptureHarness?.idFactory?.submitAttemptId?.() ?? createSubmitAttemptId(),
            validation_status: 'success',
          },
          {
            targetId: 'next_button',
            targetType: 'button',
            metadata: {
              missing_fields: [],
              submit_trigger: 'next_button',
              // 任务级校验器（合同 actor_convention）：用户发起的提交
              // 尝试（success/blocked）actor 必须为 student
              actor: 'student',
            },
            emit: false,
          }
        );
        const baseMark = buildSubmissionMark();
        const l2Operations = baseMark.operationList
          .filter(operation => isCurrentPageL2TraceOperation(operation, tracePageConfig))
          .filter(operation => !isL2SuccessSubmitAttempt(operation, tracePageConfig));
        const hasStartPage = l2Operations.some(operation =>
          isCurrentPageStartPage(operation, tracePageConfig)
        );
        const operationList = withSequentialOperationCodes([
          ...(!hasStartPage ? [startPageOperation] : []),
          ...l2Operations,
          submitAttemptOperation,
        ]);
        const ok = await submit({
          markOverride: {
            ...baseMark,
            operationList,
          },
        });
        if (!ok) {
          return false;
        }
      } else if (typeof defaultSubmit === 'function') {
        const ok = await defaultSubmit();
        if (!ok) {
          return false;
        }
      }

      clearOperations();
      goToNextPage();
      return true;
    },
    [
      answers,
      buildSubmissionMark,
      clearOperations,
      currentPageId,
      frameTraceLogger,
      flushTraceCollectors,
      getOperationsForSubmission,
      goToNextPage,
      isL2TracePage,
      logOperation,
      pageNumber,
      setValidationError,
      traceFlowContext,
      tracePageConfig,
    ]
  );

  const handleTimerTimeout = useCallback(() => {
    if (flowContext?.onTimeout) {
      flowContext.onTimeout();
    }
  }, [flowContext]);

  const pageMeta = {
    pageId: pageConfig?.pageId ?? currentPageId,
    pageNumber,
    pageDesc,
    stepIndex: submissionStepIndex,
    subPageNum,
  };

  // A blocked attempt remains in the trace; its prompt is shown only while
  // the same original page validation still fails after the student edits.
  const showValidationError = validationError && currentPageId !== 'honey_question' &&
    !validatePage(currentPageId as PageId, answers, {
      operations: getOperationsForSubmission(),
    }).ok;

  return (
    <AssessmentPageFrame
      className={
        currentPageId === 'intro_notice' || currentPageId === 'honey_intro'
          ? entryFrameStyles.frame
          : undefined
      }
      pageId={pageMeta.pageId}
      navigationMode={navigationMode}
      currentStep={currentStep}
      totalSteps={totalSteps}
      navTitle="进度"
      showNavigation={navigationMode !== 'hidden'}
      showTimer={showTimer}
      timerVariant="task"
      timerLabel="剩余时间"
      timerScope="module.g7-honey-viscosity-experiment.task"
      nextLabel="下一步"
      submission={submissionConfig}
      onNext={handleFrameNext}
      timerOnTimeout={handleTimerTimeout}
      pageMeta={pageMeta}
      nextButtonProps={{ 'data-testid': 'frame-next-button' }}
      footerSlot={
        showValidationError ? (
          <div style={{ color: '#d32f2f' }}>{validationError}</div>
        ) : null
      }
    >
      <div style={{ width: '100%', height: '100%', overflowY: 'auto' }}>
        <PageRouter />
      </div>
    </AssessmentPageFrame>
  );
}

const G7HoneyViscosityExperiment: React.FC<
  SubmoduleProps & { traceCaptureHarness?: TraceCaptureHarness | null }
> = ({
  userContext,
  initialPageId,
  options,
  flowContext,
  traceCaptureHarness,
}) => {
  const validPageId = (initialPageId as PageId) || 'intro_notice';
  const initialFlowContext = flowContext
    ? {
        flowId: flowContext.flowId,
        submoduleId: flowContext.submoduleId,
        stepIndex: flowContext.stepIndex,
      }
    : null;

  return (
    <G7HoneyViscosityProvider
      initialPageId={validPageId}
      options={options}
      initialFlowContext={initialFlowContext}
    >
      <Suspense
        fallback={
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              height: '100vh',
            }}
          >
            正在加载7年级蜂蜜黏度科学探究...
          </div>
        }
      >
        <TraceCaptureProvider value={traceCaptureHarness ?? null}>
          <G7HoneyViscosityFrame
            userContext={userContext}
            flowContext={flowContext}
            options={options}
            traceCaptureHarness={traceCaptureHarness ?? null}
          />
        </TraceCaptureProvider>
      </Suspense>
    </G7HoneyViscosityProvider>
  );
};

export default G7HoneyViscosityExperiment;
