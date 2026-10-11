/**
 * 4年级火车购票实验子模块主组件
 *
 * HCI-CP-08 建骨架、CP-09 补页 7-9，HCI-CP-10 补页 10-12 形成完整
 * 十二页：逻辑页 2-12 声明式骨架 + L2 trace 提交（页 10 车票筛选/
 * 页 11 车票计价/页 12 完成页——本票迁移），页 1 注意事项保持 legacy
 * 提交（40s 倒计时 + 勾选 + legacy 事件链，正文声明同源）。
 *
 * 提交管线按页分流（蜂蜜 Component 先例）：
 * - L2 页（2-12）：lifecycleMode='l2-trace' + 任务级校验器
 *   （createTaskTraceValidator，registry 从 declaration 同源构建）；
 *   onNext 走 START_PAGE/SUBMIT_ATTEMPT(emit:false) 合并 → markOverride；
 * - legacy 页（仅页 1 注意事项）：usePageSubmission legacy 模式原样
 *   （生命周期补齐/flow_context/validateMarkObject）。
 */

import { useCallback, useEffect, useMemo } from 'react';
import { AssessmentPageFrame } from '@/shared/ui/PageFrame';
import { formatTimestamp } from '@shared/services/submission/createMarkObject.js';
import {
  buildPageDesc,
  collectAnswers as collectAnswersFromConfig,
} from '@shared/services/submission/submoduleAdapter';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import { useG4TraceLogger } from './trace/useG4TraceLogger';
import { TraceCaptureProvider } from './trace/traceCaptureContext';
import {
  g4FieldRegistry,
  g4ContentRegistry,
  G4_SCHEMA_VERSION_LITERAL,
} from './trace/taskRegistries';
import { G4Provider, useG4Context } from './context/G4Context';
import { PageRouter } from './PageRouter';
import {
  SUBMODULE_MAPPING_CONFIG,
  getNavigationMode,
  getNextPageId,
  getPageConfigById,
  getPlanOptimalAnswerValue,
  getStepIndex,
  getSubPageNumByPageId,
  getTotalSteps,
  getTracePageConfigByLegacyPageId,
} from './mapping';

const DISPLAY_NAME = '4年级火车购票-交互';

/**
 * 任务级 L2 校验器（registry 从 g4 任务声明同源构建——与 banana/honey/
 * 蒸馒头各自的 registry 互不混用；HCI-CP-10 补页 10-12 后全 12 页实例
 * 进入 registry，随声明升版 1.2.0）。
 */
const g4TaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: g4FieldRegistry,
  contentRegistry: g4ContentRegistry,
  schemaVersionLiteral: G4_SCHEMA_VERSION_LITERAL,
});

const createSubmitAttemptId = () =>
  `submit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const isRecordValue = value =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

/**
 * blocked missing 键（G4Context getCurrentMissingFields）→ L2 fieldId。
 * 页感知映射（HCI-CP-10）：页 6 与页 11 的 missing 键「推荐理由」同名但
 * fieldId 不同（station_reason / recommend_reason），按页解析不再串页。
 */
const L2_MISSING_FIELD_BY_PAGE = {
  'problem-identification': { 问题输入框: 'input_question_1' },
  'factor-analysis': { 选中因素: 'factor_selection' },
  'route-analysis': {
    路线1路程: 'route_map_analysis__mileage_route_1',
    路线5路程: 'route_map_analysis__mileage_route_5',
  },
  'station-recommendation': {
    推荐出发站: 'station_selection',
    推荐理由: 'station_reason',
  },
  'ticket-filter': { 车次选择: 'ticket_filter_selection' },
  'ticket-pricing': {
    推荐车次: 'recommended_train_selection',
    推荐理由: 'recommend_reason',
    计算过程: 'ticket_pricing__calc_process',
    总票价: 'ticket_pricing__total_price',
  },
};

const mapMissingFieldsForL2 = (pageId, missing) => {
  const fieldByKey = L2_MISSING_FIELD_BY_PAGE[pageId] || {};
  return (missing || [])
    .map(key => fieldByKey[key])
    .filter(Boolean);
};

/**
 * L2 页 blocked 提示文案（页 5/6 保留旧文案分支；页 3/4 为缺陷修复配套
 * 新增提示；页 10/11 为 HCI-CP-10 迁移页——旧页面 blocked 文案逐字）。
 */
const buildL2BlockedMessage = (pageId, state) => {
  if (pageId === 'route-analysis') {
    const route1Empty = String(state.routeInputs?.route1 ?? '').trim().length === 0;
    const route5Empty = String(state.routeInputs?.route5 ?? '').trim().length === 0;
    return route1Empty || route5Empty
      ? '请填写线路1、线路5里程'
      : '请输入线路1、线路5的有效数字里程';
  }
  if (pageId === 'station-recommendation') {
    const hasStation = Boolean(state.selectedStation);
    const hasReason = String(state.stationReason || '').trim().length > 0;
    if (!hasStation && !hasReason) return '请先选择推荐出发站，并填写推荐理由。';
    if (!hasStation) return '请先选择推荐出发站。';
    return '请先填写推荐理由。';
  }
  if (pageId === 'problem-identification') {
    return '请先回答科学问题';
  }
  if (pageId === 'factor-analysis') {
    return '请至少选择一个购票需要考虑的因素';
  }
  // 页 10（旧 Page10 handleSubmit 文案逐字）
  if (pageId === 'ticket-filter') {
    return '请至少选择一个符合条件的车次';
  }
  // 页 11（旧 Page11 handleSubmit 四分支按优先级逐字）
  if (pageId === 'ticket-pricing') {
    if (!state.recommendedTrain) return '请选择推荐的车次';
    if (String(state.recommendReason || '').trim().length === 0) return '请填写推荐理由';
    if (String(state.calculationProcess || '').trim().length === 0) return '请输入计算过程';
    return '请输入有效的总票价（正整数）';
  }
  return '请完成当前页面必填项';
};

const withSequentialOperationCodes = operations =>
  operations.map((operation, index) => ({
    ...operation,
    code: index + 1,
  }));

/** START_PAGE 事件的 metadata 补 flow_context（蜂蜜同款） */
const withStartPageFlowContext = (operation, tracePageConfig, traceFlowContext) => {
  if (
    !tracePageConfig ||
    !traceFlowContext ||
    operation.eventType !== 'START_PAGE' ||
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

function G4ExperimentFrame({ userContext, flowContext, traceCaptureHarness }) {
  const {
    state,
    navigateToPage,
    clearOperations,
    collectAnswer,
    pageNumber,
    subPageNum,
    validateCurrentPage,
    getCurrentMissingFields,
    flushTraceCollectors,
    getOperationsSnapshot,
    validationError,
    setValidationError,
  } = useG4Context();

  const currentPageId = state.currentPageId;
  const stepIndex = getStepIndex(currentPageId);
  const totalSteps = getTotalSteps();
  const navigationMode = getNavigationMode(currentPageId);
  const tracePageConfig = getTracePageConfigByLegacyPageId(currentPageId);
  const isL2TracePage = Boolean(tracePageConfig);

  const collectedAnswerSource = useMemo(
    () =>
      (Array.isArray(state.answers) ? state.answers : []).reduce((acc, answer) => {
        const targetElement =
          typeof answer?.targetElement === 'string' ? answer.targetElement.trim() : '';
        if (!targetElement) {
          return acc;
        }
        acc[targetElement] = answer?.value;
        return acc;
      }, {}),
    [state.answers]
  );

  const derivedAnswerSource = useMemo(
    () => ({
      问题输入框: String(state.problemAnswer || '').trim(),
      选中因素: Array.isArray(state.selectedFactors) ? state.selectedFactors : [],
      route1_total: state.routeInputs?.route1,
      route5_total: state.routeInputs?.route5,
      推荐出发站: state.selectedStation,
      推荐理由_站点: String(state.stationReason || '').trim(),
      方案一: state.solutions?.solution1 || null,
      方案二: state.solutions?.solution2 || null,
      // HCI-CP-09 修复轮 F3：提交源从声明选项同源派生（声明标签变异 →
      // 最终答案 'A. xxx'/'B. xxx' 形态随变，不再固定「是/否」字面量）
      方案最优:
        typeof state.isOptimal === 'boolean'
          ? getPlanOptimalAnswerValue(state.isOptimal)
          : state.isOptimal,
      改进方案: state.improvedSolution,
      选中车次: Array.isArray(state.selectedTrains) ? state.selectedTrains : [],
      推荐车次: state.recommendedTrain,
      推荐理由: String(state.recommendReason || '').trim(),
      计算过程: String(state.calculationProcess || '').trim(),
      总票价: String(state.totalPrice || '').trim(),
    }),
    [
      state.calculationProcess,
      state.improvedSolution,
      state.isOptimal,
      state.problemAnswer,
      state.recommendReason,
      state.recommendedTrain,
      state.routeInputs?.route1,
      state.routeInputs?.route5,
      state.selectedFactors,
      state.selectedStation,
      state.selectedTrains,
      state.solutions?.solution1,
      state.solutions?.solution2,
      state.stationReason,
      state.totalPrice,
    ]
  );

  const answerSource = useMemo(
    () => ({
      ...collectedAnswerSource,
      ...derivedAnswerSource,
    }),
    [collectedAnswerSource, derivedAnswerSource]
  );

  const answerList = useMemo(
    () =>
      collectAnswersFromConfig(currentPageId, answerSource, SUBMODULE_MAPPING_CONFIG).filter(
        answer => typeof answer.value === 'string' && answer.value.trim().length > 0
      ),
    [answerSource, currentPageId]
  );

  // 同步当前页面的进度到 Flow 框架（组件加载时和页面变化时）
  useEffect(() => {
    if (flowContext?.updateModuleProgress && subPageNum) {
      flowContext.updateModuleProgress(String(subPageNum));
    }
  }, [flowContext, subPageNum]);

  const canProceed = useMemo(() => validateCurrentPage(), [validateCurrentPage]);

  const pageTitle = useMemo(() => {
    const config = getPageConfigById(currentPageId);
    return config?.description || currentPageId || '未知页面';
  }, [currentPageId]);

  const pageDesc = useMemo(
    () =>
      buildPageDesc(
        pageTitle,
        flowContext?.flowId
          ? {
              flowId: flowContext.flowId,
              submoduleId: flowContext.submoduleId,
              stepIndex: flowContext.stepIndex,
            }
          : null
      ),
    [flowContext?.flowId, flowContext?.stepIndex, flowContext?.submoduleId, pageTitle]
  );

  const traceFlowContext = useMemo(
    () =>
      flowContext
        ? {
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            moduleName: DISPLAY_NAME,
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

  // Component 级 trace logger：handleFrameNext 的 blocked/success SUBMIT_ATTEMPT
  // 与 START_PAGE 合并（emit:false）用；页面挂载 START_PAGE 由各页面
  // useG4TracePageStart 发出（进 operations）。
  const frameTraceLogger = useG4TraceLogger({
    pageId: currentPageId,
    pageNumber,
    flowContext: traceFlowContext,
    ...(traceCaptureHarness?.now ? { now: traceCaptureHarness.now } : {}),
    ...(traceCaptureHarness?.idFactory ? { idFactory: traceCaptureHarness.idFactory } : {}),
  });

  /**
   * L2 页提交操作：当前页 L2 事件（过滤+flow_context 注入+code 重排）。
   * C8R1：消费 G4Context 的同步操作快照（getOperationsSnapshot）——
   * flushTraceCollectors() 的收尾事件经 logOperation dispatch 是异步批处理，
   * 读渲染闭包 state.operations 会拿到旧值导致 TEXT_CHANGE/TEXT_BLUR 丢失；
   * 快照与 flush 同源同步更新，mark 构造不漂移。
   */
  const getL2OperationsForSubmission = useCallback(() => {
    if (!tracePageConfig) {
      return [];
    }
    return getOperationsSnapshot()
      .filter(operation => {
        const value = operation?.value;
        return (
          isRecordValue(value) &&
          typeof value.trace_id === 'string' &&
          value.page_id === tracePageConfig.standardPageId
        );
      })
      .map(operation => withStartPageFlowContext(operation, tracePageConfig, traceFlowContext));
  }, [getOperationsSnapshot, traceFlowContext, tracePageConfig]);

  /** L2 页提交 mark（flush 收尾 + L2 操作流 + 既有 answerList 管线） */
  const buildL2SubmissionMark = useCallback(() => {
    flushTraceCollectors();
    let operations = getL2OperationsForSubmission();
    // START_PAGE 兜底：极端时序（如挂载期超时先于页面 passive effect）下
    // START_PAGE 尚未落账——校验器要求 mark 必含 START_PAGE，此处补系统
    // 事件（emit:false，不重复入 operations）。与 handleFrameNext success
    // 路径的合并逻辑同源。
    const hasStartPage = operations.some(operation => operation.eventType === 'START_PAGE');
    if (!hasStartPage && frameTraceLogger) {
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
      operations = [startPageOperation, ...operations];
    }
    return {
      pageNumber,
      pageDesc,
      operationList: withSequentialOperationCodes(operations),
      answerList,
      beginTime: formatTimestamp(new Date(state.pageBeginTime)),
      endTime: formatTimestamp(new Date()),
      imgList: [],
    };
  }, [answerList, flushTraceCollectors, frameTraceLogger, getL2OperationsForSubmission, pageDesc, pageNumber, state.pageBeginTime, traceFlowContext]);

  const submissionConfig = useMemo(() => {
    const getUserContext = () => {
      const flatBatchCode = userContext?.batchCode || '';
      const flatExamNo = userContext?.examNo || '';
      const nestedBatchCode = userContext?.user?.batchCode || '';
      const nestedExamNo = userContext?.user?.examNo || '';
      return {
        batchCode: flatBatchCode || nestedBatchCode || '',
        examNo: flatExamNo || nestedExamNo || '',
      };
    };

    const buildMark = () => {
      if (isL2TracePage) {
        return buildL2SubmissionMark();
      }
      return {
        pageNumber,
        pageDesc,
        operationList: state.operations,
        answerList,
        beginTime: formatTimestamp(new Date(state.pageBeginTime)),
        endTime: formatTimestamp(new Date()),
        imgList: [],
      };
    };

    const getFlowContext = flowContext?.flowId
      ? () => ({
          flowId: flowContext.flowId,
          submoduleId: flowContext.submoduleId,
          stepIndex: flowContext.stepIndex,
          moduleName: DISPLAY_NAME,
          pageId: currentPageId,
        })
      : undefined;

    return {
      getUserContext,
      buildMark,
      getFlowContext,
      // L2 页走任务级校验器（含超时 submitOnTimeout 通道）；legacy 页
      // 保持 legacy 校验（validateMarkObject）
      lifecycleMode: isL2TracePage ? 'l2-trace' : 'legacy',
      ...(isL2TracePage ? { traceValidator: g4TaskTraceValidator } : {}),
      allowProceedOnFailureInDev: true,
    };
  }, [
    answerList,
    buildL2SubmissionMark,
    currentPageId,
    flowContext,
    isL2TracePage,
    pageDesc,
    pageNumber,
    state.operations,
    state.pageBeginTime,
    userContext,
  ]);

  const goToNextPage = useCallback(() => {
    const nextPageId = getNextPageId(currentPageId);

    if (!nextPageId) {
      if (typeof flowContext?.onComplete === 'function') {
        flowContext.onComplete();
      }
      return;
    }

    if (flowContext?.updateModuleProgress) {
      const nextSubPageNum = getSubPageNumByPageId(nextPageId);
      flowContext.updateModuleProgress(String(nextSubPageNum));
    }

    navigateToPage(nextPageId);
  }, [currentPageId, flowContext, navigateToPage]);

  const handleFrameNext = useCallback(
    async ({ defaultSubmit, submit }) => {
      if (isL2TracePage && tracePageConfig && frameTraceLogger) {
        // L2 页（逻辑页 2-12）：Frame 层统一校验/提交（蜂蜜先例管线）
        flushTraceCollectors();

        if (!canProceed) {
          const missing = getCurrentMissingFields();
          setValidationError(buildL2BlockedMessage(currentPageId, state));
          frameTraceLogger.submitAttempt({
            validationStatus: 'blocked',
            missingFields: mapMissingFieldsForL2(currentPageId, missing),
            targetId: 'next_button',
            submitTrigger: 'next_button',
            // 合同 actor_convention：用户发起的提交尝试 actor=student
            metadata: { actor: 'student' },
          });
          return false;
        }

        setValidationError('');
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
        const baseMark = buildL2SubmissionMark();
        // 保留此前的 blocked SUBMIT_ATTEMPT（操作链完整保留是设计行为）；
        // 仅排除不应存在的 success 形态（由下方显式追加，防重复）
        const l2Operations = baseMark.operationList.filter(
          operation =>
            !(
              operation.eventType === 'SUBMIT_ATTEMPT' &&
              operation.value?.validation_status === 'success' &&
              operation.value?.target_id === 'next_button'
            )
        );
        const hasStartPage = l2Operations.some(operation => operation.eventType === 'START_PAGE');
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
        clearOperations();
        goToNextPage();
        return true;
      }

      // legacy 页（仅注意事项）：原管线
      if (!canProceed) {
        const pageNextButton = document.querySelector('[data-testid="next-button"]');
        if (pageNextButton) {
          pageNextButton.click();
        }
        return false;
      }

      if (typeof defaultSubmit === 'function') {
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
      buildL2SubmissionMark,
      canProceed,
      clearOperations,
      currentPageId,
      frameTraceLogger,
      flushTraceCollectors,
      getCurrentMissingFields,
      goToNextPage,
      isL2TracePage,
      setValidationError,
      state,
      traceCaptureHarness,
      traceFlowContext,
      tracePageConfig,
    ]
  );

  const timerScope = useMemo(() => {
    if (flowContext?.flowId && flowContext?.stepIndex != null) {
      return `flow::${flowContext.flowId}::module::g4-experiment::step::${flowContext.stepIndex}::task`;
    }
    return 'module.g4-experiment.task';
  }, [flowContext?.flowId, flowContext?.stepIndex]);

  const handleTimerTimeout = useCallback(() => {
    if (typeof flowContext?.onTimeout === 'function') {
      flowContext.onTimeout();
    }
  }, [flowContext]);

  const showTimer = navigationMode !== 'hidden';

  const pageMeta = useMemo(
    () => ({
      pageId: currentPageId,
      pageNumber,
      pageDesc,
    }),
    [currentPageId, pageDesc, pageNumber]
  );

  return (
    <AssessmentPageFrame
      pageId={currentPageId}
      navigationMode={navigationMode}
      currentStep={stepIndex}
      totalSteps={totalSteps}
      navTitle="进度"
      showNavigation={navigationMode !== 'hidden'}
      showTimer={showTimer}
      timerVariant="task"
      timerLabel="剩余时间"
      timerScope={timerScope}
      nextLabel="下一步"
      submission={submissionConfig}
      onNext={handleFrameNext}
      timerOnTimeout={handleTimerTimeout}
      pageMeta={pageMeta}
      nextButtonProps={{ 'data-testid': 'frame-next-button' }}
      footerSlot={
        isL2TracePage && validationError ? (
          <div style={{ color: '#d32f2f' }} data-testid="g4-l2-validation-error">
            {validationError}
          </div>
        ) : null
      }
    >
      <PageRouter />
    </AssessmentPageFrame>
  );
}

export function G4ExperimentComponent({ userContext, initialPageId, options, flowContext, traceCaptureHarness }) {
  const resolvedFlowContext = flowContext || options?.flowContext;

  return (
    <G4Provider
      initialPageId={initialPageId}
      userContext={userContext}
      flowContext={resolvedFlowContext}
    >
      <TraceCaptureProvider value={traceCaptureHarness ?? null}>
        <G4ExperimentFrame
          userContext={userContext}
          flowContext={resolvedFlowContext}
          traceCaptureHarness={traceCaptureHarness ?? null}
        />
      </TraceCaptureProvider>
    </G4Provider>
  );
}

export default G4ExperimentComponent;
