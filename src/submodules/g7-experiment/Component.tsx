import React, { Suspense, lazy, useCallback, useEffect, useMemo } from 'react';
import { AssessmentPageFrame } from '@shared/ui/PageFrame';
import frameStyles from './styles/Frame.module.css';
import { formatTimestamp } from '@shared/services/submission/createMarkObject.js';
import EventTypes from '@shared/services/submission/eventTypes.js';
import {
  collectAnswers as collectAnswersFromConfig,
  buildPageDesc as buildSharedPageDesc,
} from '@shared/services/submission/submoduleAdapter';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import type { OperationLog, SubmoduleProps } from './types';
import { useBunTraceLogger } from './trace/useBunTraceLogger';
import {
  getTracePageConfigByLegacyPageId,
  getSubPageNumByPageId,
  getPageConfig,
  PAGE_CONFIGS,
  PAGE_DESC_MAP,
  SUBMODULE_MAPPING_CONFIG,
  type PageId,
} from './mapping';
import { G7BunProvider, useG7BunContext, G7_BUN_MODULE_NAME } from './context/G7BunContext';
import { TraceCaptureProvider, type TraceCaptureHarness } from './trace/traceCaptureContext';
// 运行时合同产物（导出命令生成，sync 测试防漂移）
import fieldRegistryJson from './generated/field-registry.json';
import contentRegistryJson from './generated/content-registry.json';
import runtimeArtifacts from './generated/task-contract-artifacts.json';

/**
 * g7-experiment（蒸馒头）Standard 子模块组件（HCI-CP-07 迁移）。
 *
 * 提交管线语义承接旧 Grade7Wrapper（AC04）：
 * - 提交页码 = encodeCompositePageNum(stepIndex+1, subPageNum)，13 个
 *   映射页 subPageNum=1..13（Page_18 提交页码 1.13）；
 * - Flow 进度上报 = getPageNumByPageId（末尾压缩：Page_18→'12'），
 *   由本组件 updateModuleProgress 承担（12 个显示步骤）；
 * - 末页（Page_18）提交成功即 flowContext.onComplete()（Flow 999
 *   任务出口）——本页是方案选择内容页，不是纯完成页；
 * - answerList 语义 = 旧 normalizeAnswersForSubmission 的整页二选一：
 *   collectAnswers 命中（01/04/14/15/16/17）输出映射条目（旧 code/
 *   targetElement），否则按页面 collectAnswer 键原样 fallback
 *   （code=index+1，03/11/12/18）。
 */

const Page01Notice = lazy(() => import('./pages/Page01Notice'));
const Page02Intro = lazy(() => import('./pages/Page02Intro'));
const Page03DialogueQuestion = lazy(() => import('./pages/Page03DialogueQuestion'));
const Page04MaterialReading = lazy(() => import('./pages/Page04MaterialReading'));
const Page05HypothesisFocus = lazy(() => import('./pages/Page05HypothesisFocus'));
const Page06DesignIdeas = lazy(() => import('./pages/Page06DesignIdeas'));
const Page07Evaluation = lazy(() => import('./pages/Page07Evaluation'));
const Page08TransitionSimulation = lazy(() => import('./pages/Page08TransitionSimulation'));
const Page09SimulationExplore = lazy(() => import('./pages/Page09SimulationExplore'));
const Page10SimulationQ1 = lazy(() => import('./pages/Page10SimulationQ1'));
const Page11SimulationQ2 = lazy(() => import('./pages/Page11SimulationQ2'));
const Page12SimulationQ3 = lazy(() => import('./pages/Page12SimulationQ3'));
const Page13SolutionSelection = lazy(() => import('./pages/Page13SolutionSelection'));

const PageRouter: React.FC = () => {
  const { currentPageId } = useG7BunContext();

  switch (currentPageId) {
    case 'Page_01_Precautions':
      return <Page01Notice />;
    case 'Page_02_Introduction':
      return <Page02Intro />;
    case 'Page_03_Dialogue_Question':
      return <Page03DialogueQuestion />;
    case 'Page_04_Material_Reading_Factor_Selection':
      return <Page04MaterialReading />;
    case 'Page_10_Hypothesis_Focus':
      return <Page05HypothesisFocus />;
    case 'Page_11_Solution_Design_Measurement_Ideas':
      return <Page06DesignIdeas />;
    case 'Page_12_Solution_Evaluation_Measurement_Critique':
      return <Page07Evaluation />;
    case 'Page_13_Transition_To_Simulation':
      return <Page08TransitionSimulation />;
    case 'Page_14_Simulation_Intro_Exploration':
      return <Page09SimulationExplore />;
    case 'Page_15_Simulation_Question_1':
      return <Page10SimulationQ1 />;
    case 'Page_16_Simulation_Question_2':
      return <Page11SimulationQ2 />;
    case 'Page_17_Simulation_Question_3':
      return <Page12SimulationQ3 />;
    case 'Page_18_Solution_Selection':
      return <Page13SolutionSelection />;
    default:
      return <div>未知页面：{currentPageId}</div>;
  }
};

const BUN_MODULE_NAME = G7_BUN_MODULE_NAME;
const SIMULATION_EXECUTE_EVENT = 'EXECUTE_EXP';
const INTRO_COUNTDOWN_REASON = 'countdown_not_finished';
const MIN_IDEA_CHARS = 2;

const createSubmitAttemptId = () =>
  `submit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const isRecordValue = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

const isCurrentPageL2TraceOperation = (
  operation: OperationLog,
  tracePageConfig: { standardPageId: string }
) => {
  const value = operation.value;
  return (
    isRecordValue(value) &&
    typeof value.page_id === 'string' &&
    value.page_id === tracePageConfig.standardPageId
  );
};

const isCurrentPageStartPage = (
  operation: OperationLog,
  tracePageConfig: { standardPageId: string }
) =>
  isRecordValue(operation.value) &&
  operation.eventType === 'START_PAGE' &&
  operation.value.page_id === tracePageConfig.standardPageId;

const isL2SuccessSubmitAttempt = (
  operation: OperationLog,
  tracePageConfig: { standardPageId: string }
) => {
  const value = operation.value;
  return (
    isRecordValue(value) &&
    operation.eventType === 'SUBMIT_ATTEMPT' &&
    value.validation_status === 'success' &&
    value.page_id === tracePageConfig.standardPageId
  );
};

const withSequentialOperationCodes = (operations: OperationLog[]): OperationLog[] =>
  operations.map((operation, index) => ({ ...operation, code: index + 1 }));

const withStartPageFlowContext = (
  operation: OperationLog,
  tracePageConfig: { standardPageId: string } | undefined,
  traceFlowContext: Record<string, unknown> | null
): OperationLog => {
  if (!tracePageConfig || !traceFlowContext) {
    return operation;
  }
  if (!isCurrentPageL2TraceOperation(operation, tracePageConfig)) {
    return operation;
  }
  if (!isRecordValue(operation.value)) {
    return operation;
  }
  if (operation.eventType === 'START_PAGE') {
    return {
      ...operation,
      value: { ...operation.value, flow_context: traceFlowContext },
    };
  }
  return operation;
};

interface PageValidationSuccess {
  ok: true;
}

interface PageValidationFailure {
  ok: false;
  message: string;
  reason: string;
  missing: string[];
}

type PageValidationResult = PageValidationSuccess | PageValidationFailure;

const buildValidationSuccess = (): PageValidationSuccess => ({ ok: true });

const buildValidationFailure = (
  message: string,
  reason: string,
  missing: string[]
): PageValidationFailure => ({ ok: false, message, reason, missing });

const FACTOR_ANSWER_KEYS = [
  '影响因素选择:发酵时长',
  '影响因素选择:酵母用量',
  '影响因素选择:发酵温度',
  '影响因素选择:白糖用量',
  '影响因素选择:揉面力度',
  '影响因素选择:食用油用量',
];

const METHOD_ANSWER_KEYS = [
  '测量方法_1_优点',
  '测量方法_1_缺点',
  '测量方法_2_优点',
  '测量方法_2_缺点',
  '测量方法_3_优点',
  '测量方法_3_缺点',
];

/**
 * 逐页必答校验（规则与迁移前旧页面 validate/missing 检查一致）：
 * - Page_01：倒计时完成 + 勾选确认（countdown_not_finished / ack）；
 * - Page_03：科学问题非空；
 * - Page_04：至少一个因素；
 * - Page_11：三想法各 ≥2 字（MIN_CHAR_COUNT）；
 * - Page_12：六字段非空；
 * - Page_14：必做 1 次"计时开始"（EXECUTE_EXP ≥ 1）；
 * - Page_15/16/17：单选必答（实验可选）；
 * - Page_18：方案行 + 💡最佳 + 理由（三条 missing）。
 */
const validatePage = (
  pageId: PageId,
  answers: Record<string, unknown>,
  validationContext: { operations: OperationLog[] } = { operations: [] }
): PageValidationResult => {
  const operations = validationContext.operations ?? [];
  const hasTextAnswer = (value: unknown) => String(value ?? '').trim().length > 0;

  switch (pageId) {
    case 'Page_01_Precautions': {
      const missing: string[] = [];
      // C7R1：倒计时完成状态接线真实答案（页面倒计时结束时
      // collectAnswer timer_completed=true——单一来源，不再要求调用方
      // 额外传 noticeCountdownDone（恒 undefined 导致永不满足））
      if (answers['timer_completed'] !== 'true') {
        missing.push('timer_completed');
      }
      if (answers['确认：已阅读并同意注意事项？'] !== 'A. 已阅读并同意') {
        missing.push('instructions_read');
      }
      if (missing.length > 0) {
        const message = missing.includes('timer_completed')
          ? '请仔细阅读注意事项，倒计时结束后勾选确认'
          : '请勾选"我已阅读并理解上述注意事项"后继续';
        return buildValidationFailure(message, INTRO_COUNTDOWN_REASON, missing);
      }
      return buildValidationSuccess();
    }
    case 'Page_03_Dialogue_Question': {
      if (!hasTextAnswer(answers['科学问题'])) {
        return buildValidationFailure('请写出接下来小明要探究的科学问题', 'required_fields_missing', ['input_question_1']);
      }
      return buildValidationSuccess();
    }
    case 'Page_04_Material_Reading_Factor_Selection': {
      const hasSelection = FACTOR_ANSWER_KEYS.some(key => answers[key] !== undefined && answers[key] !== null && answers[key] !== '');
      if (!hasSelection) {
        return buildValidationFailure('请至少选择一个可能的因素', 'required_fields_missing', ['factor_selection']);
      }
      return buildValidationSuccess();
    }
    case 'Page_11_Solution_Design_Measurement_Ideas': {
      const missing: string[] = [];
      ([1, 2, 3] as const).forEach(index => {
        const value = String(answers[`测量想法_${index}`] ?? '').trim();
        if (value.length < MIN_IDEA_CHARS) {
          missing.push(`input_idea_${index}`);
        }
      });
      if (missing.length > 0) {
        return buildValidationFailure('请至少输入一种测量方法构思（每个至少 2 字）', 'required_fields_missing', missing);
      }
      return buildValidationSuccess();
    }
    case 'Page_12_Solution_Evaluation_Measurement_Critique': {
      const missing = METHOD_ANSWER_KEYS.filter(
        key => String(answers[key] ?? '').trim().length === 0
      ).map(key =>
        key
          .replace('测量方法_', 'method_')
          .replace('_优点', '_advantage')
          .replace('_缺点', '_disadvantage')
          .replace(/_(\d)/g, '_$1')
      );
      if (missing.length > 0) {
        return buildValidationFailure('请完成三种方法优缺点的全部 6 个字段', 'required_fields_missing', missing);
      }
      return buildValidationSuccess();
    }
    case 'Page_14_Simulation_Intro_Exploration': {
      const traceConfig = getTracePageConfigByLegacyPageId(pageId);
      const requiredCount = traceConfig?.requiredExperimentCount ?? 0;
      if (requiredCount > 0) {
        const executeCount = operations.filter(
          operation =>
            operation.eventType === SIMULATION_EXECUTE_EVENT &&
            (!operation.pageId || operation.pageId === pageId)
        ).length;
        if (executeCount < requiredCount) {
          return buildValidationFailure(
            '请至少进行一次"计时开始"操作以熟悉界面',
            'required_experiment_count',
            ['simulation_timing_started']
          );
        }
      }
      return buildValidationSuccess();
    }
    case 'Page_15_Simulation_Question_1': {
      if (!hasTextAnswer(answers['发酵3小时后体积最大的温度'])) {
        return buildValidationFailure('请先选择一个选项。', 'required_fields_missing', ['question_1']);
      }
      return buildValidationSuccess();
    }
    case 'Page_16_Simulation_Question_2': {
      if (!hasTextAnswer(answers['35°C时发酵到95ml所需时间'])) {
        return buildValidationFailure('请先选择一个选项。', 'required_fields_missing', ['question_2']);
      }
      return buildValidationSuccess();
    }
    case 'Page_17_Simulation_Question_3': {
      if (!hasTextAnswer(answers['发酵缓慢的温度'])) {
        return buildValidationFailure('请先选择一个选项。', 'required_fields_missing', ['question_3']);
      }
      return buildValidationSuccess();
    }
    case 'Page_18_Solution_Selection': {
      const combinations = answers['方案组合'];
      const hasRow =
        typeof combinations === 'string' &&
        combinations.trim().length > 0 &&
        (() => {
          try {
            return Array.isArray(JSON.parse(combinations)) && (JSON.parse(combinations) as unknown[]).length > 0;
          } catch {
            return false;
          }
        })();
      const hasBest =
        typeof answers['最佳方案'] === 'string' &&
        answers['最佳方案'].trim().length > 0 &&
        (() => {
          try {
            return (JSON.parse(answers['最佳方案'] as string) as unknown[]).length > 0;
          } catch {
            return false;
          }
        })();
      const hasReason = hasTextAnswer(answers['方案理由']);

      const missing: string[] = [];
      if (!hasRow) missing.push('solution_combinations');
      if (!hasBest) missing.push('best_solutions');
      if (!hasReason) missing.push('solution_reason');

      if (missing.length > 0) {
        return buildValidationFailure(
          '请完成所有必填项：至少添加一个方案、选择一个最佳方案并填写理由。',
          'required_fields_missing',
          missing
        );
      }
      return buildValidationSuccess();
    }
    default:
      return buildValidationSuccess();
  }
};

/** 任务级 L2 校验器（蜂蜜先例：消费本模块 generated/ registry 产物） */
const bunTaskTraceValidator = createTaskTraceValidator({
  // @ts-expect-error -- generated JSON 结构由导出命令保证（sync 防漂移）
  fieldRegistry: fieldRegistryJson,
  // @ts-expect-error -- generated JSON 结构由导出命令保证（sync 防漂移）
  contentRegistry: contentRegistryJson,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});

function G7BunFrame(
  props: Omit<SubmoduleProps, 'initialPageId'> & { traceCaptureHarness?: TraceCaptureHarness | null }
) {
  const { flowContext, userContext, traceCaptureHarness } = props;
  const {
    currentPageId,
    logOperation,
    clearOperations,
    answerDraft,
    pageStartTime,
    setFlowContext,
    setValidationError,
    validationError,
    flushTraceCollectors,
    getOperationsSnapshot,
    navigateToPage,
  } = useG7BunContext();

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
  // C7R4：无 Flow 时 stepIndex 兜底 0（旧 Grade7Wrapper 的 meta.stepIndex
  // 恒 undefined → 0——第一段恒 1：1.01..1.13）。不得用页序兜底（会让
  // Page_02 提交 2.02 且与页面事件前缀 P1.02 分叉）
  const submissionStepIndex = typeof flowContext?.stepIndex === 'number' ? flowContext.stepIndex : 0;
  const pageNumber = encodeCompositePageNum(
    typeof submissionStepIndex === 'number' ? submissionStepIndex + 1 : 1,
    subPageNum
  );

  // Flow 进度上报：末尾压缩规则（getPageNumByPageId，Page_18 → '12'）
  const progressPageNum = useMemo(() => {
    if (currentPageId === 'Page_18_Solution_Selection') return '12';
    if (currentPageId === 'Page_17_Simulation_Question_3') return '11';
    const parsed = parseInt(String(subPageNum), 10);
    return String(Math.min(Number.isFinite(parsed) ? parsed : 1, 12));
  }, [currentPageId, subPageNum]);

  useEffect(() => {
    if (flowContext?.updateModuleProgress) {
      flowContext.updateModuleProgress(progressPageNum);
    }
  }, [flowContext, progressPageNum]);

  const traceFlowContext = useMemo(
    () =>
      flowContext
        ? {
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            moduleName: BUN_MODULE_NAME,
            pageId: currentPageId,
          }
        : null,
    [currentPageId, flowContext?.flowId, flowContext?.stepIndex, flowContext?.submoduleId]
  );

  const frameTraceLogger = useBunTraceLogger({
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

  const getOperationsForSubmission = useCallback(
    () =>
      getOperationsSnapshot()
        .filter(operation => !operation.pageId || operation.pageId === currentPageId)
        .map(operation => withStartPageFlowContext(operation, tracePageConfig, traceFlowContext)),
    [currentPageId, getOperationsSnapshot, traceFlowContext, tracePageConfig]
  );

  const buildPageDescFor = useCallback(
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

  /**
   * answerList 语义等价（旧 normalizeAnswersForSubmission 的整页二选一）：
   * collectAnswers 命中（该页至少一个答案键在 PAGE_QUESTIONS）→ 全部
   * 输出映射条目（旧 code/targetElement/value）；否则按页面 collectAnswer
   * 键原样 fallback（code=index+1）。空值条目（undefined 的取消勾选）
   * 不输出。
   */
  const buildAnswerList = useCallback(() => {
    const mappedAnswers = collectAnswersFromConfig(
      currentPageId,
      answers as Record<string, unknown>,
      SUBMODULE_MAPPING_CONFIG
    );
    if (mappedAnswers.length > 0) {
      return mappedAnswers.map((entry, index) => ({
        ...entry,
        code: typeof entry.code === 'number' ? entry.code : index + 1,
        value: entry.value ?? '',
      }));
    }
    return Object.entries(pageAnswers)
      .filter(([, meta]) => meta?.value !== undefined && meta?.value !== null && meta?.value !== '')
      .map(([targetElement, meta], index) => ({
        code: index + 1,
        targetElement,
        value: typeof meta.value === 'string' ? meta.value : JSON.stringify(meta.value),
      }));
  }, [answers, currentPageId, pageAnswers]);

  const buildSubmissionMark = useCallback(() => {
    flushTraceCollectors();
    return {
      pageNumber,
      pageDesc: buildPageDescFor(currentPageId as PageId),
      operationList: getOperationsForSubmission(),
      answerList: buildAnswerList(),
      beginTime: pageStartTime ? formatTimestamp(pageStartTime) : formatTimestamp(new Date()),
      endTime: formatTimestamp(new Date()),
      imgList: [],
    };
  }, [
    buildAnswerList,
    buildPageDescFor,
    currentPageId,
    flushTraceCollectors,
    getOperationsForSubmission,
    pageStartTime,
    pageNumber,
  ]);

  const submissionConfig = useMemo(() => {
    const getUserContext = () => ({
      batchCode: (userContext as Record<string, unknown>)?.batchCode || (userContext as Record<string, { batchCode?: string }>)?.user?.batchCode || '',
      examNo: (userContext as Record<string, unknown>)?.examNo || (userContext as Record<string, { examNo?: string }>)?.user?.examNo || '',
    });

    const getFlowContext = flowContext?.flowId
      ? () => ({
          flowId: flowContext.flowId,
          submoduleId: flowContext.submoduleId,
          stepIndex: flowContext.stepIndex,
          moduleName: BUN_MODULE_NAME,
          pageId: currentPageId,
        })
      : undefined;

    return {
      getUserContext,
      getFlowContext,
      buildMark: buildSubmissionMark,
      lifecycleMode: isL2TracePage ? ('l2-trace' as const) : ('legacy' as const),
      traceValidator: isL2TracePage ? bunTaskTraceValidator : undefined,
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

  /**
   * 顺序推进 + 末页任务出口：Page_18 是最后一个映射页（第十二题），
   * 提交成功后调用 flowContext.onComplete()（Flow 999）——没有独立
   * 完成页，末页不能误当纯完成页（AC04）。
   */
  const goToNextPage = useCallback(() => {
    const currentIndex = PAGE_CONFIGS.findIndex(config => config.pageId === (currentPageId as PageId));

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
            missingFields: validation.missing,
            targetId: 'next_button',
            submitTrigger: 'next_button',
            metadata: { actor: 'student' },
          });
        } else {
          logOperation({
            targetElement: `P${pageNumber}_next_button`,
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
              actor: 'system',
              flow_context: traceFlowContext,
            },
            emit: false,
          }
        );
        const submitAttemptOperation = frameTraceLogger.emit(
          'SUBMIT_ATTEMPT',
          {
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
          ...(!hasStartPage ? [startPageOperation as unknown as OperationLog] : []),
          ...l2Operations,
          submitAttemptOperation as unknown as OperationLog,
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
      traceCaptureHarness,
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

  // Keep the blocked attempt in the trace, and display its prompt only
  // while the original page requirements are still unmet.
  const showValidationError = validationError && currentPageId !== 'Page_03_Dialogue_Question' &&
    !validatePage(currentPageId as PageId, answers, {
      operations: getOperationsForSubmission(),
    }).ok;

  return (
    <AssessmentPageFrame
      className={frameStyles.frame}
      pageId={pageMeta.pageId}
      navigationMode={navigationMode}
      currentStep={currentStep}
      totalSteps={totalSteps}
      navTitle="进度"
      showNavigation={navigationMode !== 'hidden'}
      showTimer={showTimer}
      timerVariant="task"
      timerLabel="剩余时间"
      timerScope="module.g7-experiment.task"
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

const G7BunExperiment: React.FC<
  SubmoduleProps & { traceCaptureHarness?: TraceCaptureHarness | null }
> = ({ userContext, initialPageId, options, flowContext, traceCaptureHarness }) => {
  const validPageId = (initialPageId as PageId) || 'Page_01_Precautions';
  const initialFlowContext = flowContext
    ? {
        flowId: flowContext.flowId,
        submoduleId: flowContext.submoduleId,
        stepIndex: flowContext.stepIndex,
      }
    : null;

  return (
    <G7BunProvider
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
            正在加载7年级蒸馒头科学探究...
          </div>
        }
      >
        <TraceCaptureProvider value={traceCaptureHarness ?? null}>
          <G7BunFrame
            userContext={userContext}
            flowContext={flowContext}
            options={options}
            traceCaptureHarness={traceCaptureHarness ?? null}
          />
        </TraceCaptureProvider>
      </Suspense>
    </G7BunProvider>
  );
};

export default G7BunExperiment;
