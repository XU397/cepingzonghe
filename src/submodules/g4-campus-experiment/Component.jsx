/**
 * g4-campus-experiment（四年级校园寻踪-交互）主组件。
 *
 * 顶层唯一的 AssessmentPageFrame：
 * - 不使用左侧导航栏（showNavigation=false）；
 * - 不使用外部下一步按钮（hideNextButton），下一页按钮集成在各场景页面内，
 *   场景离场按钮经 G4CampusContext.submitAndAdvance() 触发
 *   usePageSubmissionContext().submitPage（标准 legacy 管道：自动补
 *   page_enter / flow_context / next_click / page_exit、P 前缀、递增 code，
 *   validateMarkObject 校验后 POST /stu/saveHcMark）；
 * - 右上角浮动任务计时器（showTimer = navigationMode !== 'hidden'），
 *   由 CampusSubmoduleFrame.module.css 浮动在 16:9 舞台右上角，
 *   TimerContainer 原生受管理端 DisplayOptions 控制。
 */

import React, { useEffect, useMemo } from 'react';
import { AssessmentPageFrame, usePageSubmissionContext } from '@shared/ui/PageFrame/AssessmentPageFrame.jsx';
import { buildPageDesc } from '@shared/services/submission/submoduleAdapter';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { G4CampusProvider, useCampusContext } from './context/G4CampusContext';
import { PageRouter } from './PageRouter';
import frameStyles from './styles/CampusSubmoduleFrame.module.css';
import { getPageConfigById, getSubPageNumByPageId, getTotalSteps } from './mapping';

const DISPLAY_NAME = '四年级校园寻踪-交互';
const SUBMODULE_ID = 'g4-campus-experiment';

/**
 * 将 AssessmentPageFrame 的 submitPage 桥接到 G4CampusContext，
 * 供各场景页的离场按钮触发标准提交。
 */
function SubmissionBridge() {
  const { registerSubmitBridge } = useCampusContext();
  const { submitPage } = usePageSubmissionContext();

  useEffect(() => {
    registerSubmitBridge({ submitPage });
    return () => registerSubmitBridge(null);
  }, [registerSubmitBridge, submitPage]);

  return null;
}

function CampusFrame({ userContext, flowContext }) {
  const { currentPageId, collectCurrentAnswers, getOperationsSnapshot } = useCampusContext();

  const pageConfig = getPageConfigById(currentPageId);
  const navigationMode = pageConfig?.navigationMode ?? 'experiment';
  const subPageNum = getSubPageNumByPageId(currentPageId);
  const submissionStepIndex =
    typeof flowContext?.stepIndex === 'number' ? flowContext.stepIndex : 0;
  const pageNumber = encodeCompositePageNum(submissionStepIndex + 1, subPageNum);
  const pageTitle = pageConfig?.pageDesc ?? currentPageId;
  const hasFlow = Boolean(flowContext?.flowId);
  const pageDesc = buildPageDesc(
    pageTitle,
    hasFlow
      ? {
          flowId: flowContext.flowId,
          submoduleId: flowContext.submoduleId ?? SUBMODULE_ID,
          stepIndex: submissionStepIndex,
        }
      : null,
  );
  const showTimer = navigationMode !== 'hidden';
  const timerScope =
    hasFlow && flowContext?.stepIndex != null
      ? `flow::${flowContext.flowId}::${SUBMODULE_ID}::${flowContext.stepIndex}::task`
      : `module.${SUBMODULE_ID}.task`;

  const submissionConfig = useMemo(() => {
    const getUserContext = () => ({
      batchCode: userContext?.batchCode || userContext?.user?.batchCode || '',
      examNo: userContext?.examNo || userContext?.user?.examNo || '',
    });
    const getFlowContext = hasFlow
      ? () => ({
          flowId: flowContext.flowId,
          submoduleId: flowContext.submoduleId ?? SUBMODULE_ID,
          stepIndex: submissionStepIndex,
          moduleName: DISPLAY_NAME,
          pageId: currentPageId,
        })
      : undefined;
    return {
      getUserContext,
      getFlowContext,
      answers: collectCurrentAnswers,
      operations: getOperationsSnapshot,
      allowProceedOnFailureInDev: Boolean(import.meta.env?.DEV),
    };
  }, [
    collectCurrentAnswers,
    currentPageId,
    flowContext,
    getOperationsSnapshot,
    hasFlow,
    submissionStepIndex,
    userContext,
  ]);

  // 同步当前逻辑页进度到 Flow（刷新恢复按 subPageNum 回到当前页起点）。
  useEffect(() => {
    if (typeof flowContext?.updateModuleProgress === 'function') {
      flowContext.updateModuleProgress(String(subPageNum));
    }
  }, [flowContext, subPageNum]);

  return (
    <AssessmentPageFrame
      className={frameStyles.campusFrame}
      bodyClassName={frameStyles.stageHost}
      pageId={currentPageId}
      navigationMode={navigationMode}
      currentStep={subPageNum}
      totalSteps={getTotalSteps()}
      showNavigation={false}
      showTimer={showTimer}
      timerVariant="task"
      timerLabel="剩余时间"
      timerScope={timerScope}
      hideNextButton
      showErrorTray
      submission={submissionConfig}
      pageMeta={{
        pageId: currentPageId,
        pageNumber,
        pageDesc,
        stepIndex: submissionStepIndex,
        subPageNum,
      }}
      timerOnTimeout={() => {
        if (typeof flowContext?.onTimeout === 'function') {
          flowContext.onTimeout();
        }
      }}
    >
      <SubmissionBridge />
      <PageRouter />
    </AssessmentPageFrame>
  );
}

export function G4CampusExperimentComponent({
  userContext,
  initialPageId,
  options,
  flowContext,
}) {
  const resolvedFlowContext = flowContext || options?.flowContext || null;

  return (
    <G4CampusProvider
      initialPageId={initialPageId || 'cover'}
      flowContext={resolvedFlowContext}
    >
      <CampusFrame userContext={userContext} flowContext={resolvedFlowContext} />
    </G4CampusProvider>
  );
}

export default G4CampusExperimentComponent;
