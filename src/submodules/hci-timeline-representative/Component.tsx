import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AssessmentPageFrame } from '@shared/ui/PageFrame';
import { createPageTraceLogger } from '@shared/services/submission/trace/logger';
import type { TraceIdFactory } from '@shared/services/submission/trace/types';
import { formatTimestamp } from '@shared/services/dataLogger.js';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '@shared/assembly/export/taskRegistry';
import { HCI_TIMELINE_REPRESENTATIVE_TASK } from './declaration';
import { getSubPageNumByPageId, PAGE_DESC_MAP } from './mapping';
import TimelineRepresentativeBody from './pages/TimelineRepresentativeBody';
import fieldRegistryJson from './generated/field-registry.json';
import contentRegistryJson from './generated/content-registry.json';
import runtimeArtifacts from './generated/task-contract-artifacts.json';

/**
 * HCI 时间线方案代表页（隔离代表页，不注册生产 submoduleRegistry）。
 *
 * 沿用 AssessmentPageFrame / usePageSubmission 统一提交链（l2-trace 模式）；
 * trace 元数据字面量与任务校验器均消费 generated/ 下的同源导出产物。
 *
 * 答案一致性（AC03）：answerList 的结构化方案快照与画面来自同一状态源
 * （AssemblyPageProvider 值快照，共享编排板在每次方案变更时发布）；
 * 方案无必答约束——未放置/取消/区域外结束不阻断提交（AC04）。
 *
 * 捕获缝隙（仅测试/fixture 捕获用，默认真实时钟与随机 ID）：
 * traceClock / traceIdFactory / submitAttemptIdFactory。
 */

export interface HCITimelineRepresentativePageProps {
  userContext?: { batchCode?: string; examNo?: string };
  flowContext?: {
    flowId?: string;
    submoduleId?: string;
    stepIndex?: number;
    moduleName?: string;
    pageId?: string;
  } | null;
  submitImpl?: (payload: FormData) => Promise<unknown>;
  onComplete?: () => void;
  /** 捕获缝隙：trace 事件时钟（默认真实时间） */
  traceClock?: () => Date;
  /** 捕获缝隙：trace ID 工厂（默认随机） */
  traceIdFactory?: Partial<TraceIdFactory>;
  /** 捕获缝隙：SUBMIT_ATTEMPT id 工厂（默认随机） */
  submitAttemptIdFactory?: () => string;
}

interface PageAdapter {
  flushCollectors: () => void;
  getValuesSnapshot: () => Record<string, unknown>;
}

/** 把 Provider 内部的收尾/快照能力以稳定引用桥接给外层 onNext 流水线 */
function PageAdapterBridge({ adapterRef }: { adapterRef: React.MutableRefObject<PageAdapter> }) {
  const { flushCollectors, getValuesSnapshot } = useAssemblyPage();
  useEffect(() => {
    adapterRef.current = { flushCollectors, getValuesSnapshot };
  }, [adapterRef, flushCollectors, getValuesSnapshot]);
  return null;
}

const defaultSubmitAttemptId = () =>
  `submit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function HCITimelineRepresentativePage({
  userContext,
  flowContext = null,
  submitImpl,
  onComplete,
  traceClock,
  traceIdFactory,
  submitAttemptIdFactory,
}: HCITimelineRepresentativePageProps) {
  const pageDeclaration = HCI_TIMELINE_REPRESENTATIVE_TASK.pages[0];
  const subPageNum = getSubPageNumByPageId(pageDeclaration.pageId);
  const stepIndex = typeof flowContext?.stepIndex === 'number' ? flowContext.stepIndex : 0;
  const pageNumber = encodeCompositePageNum(stepIndex + 1, subPageNum);
  const pageDesc = PAGE_DESC_MAP[pageDeclaration.pageId] || pageDeclaration.title;

  const operationsRef = useRef<Array<Record<string, any>>>([]);
  const pageStartTimeRef = useRef(traceClock ? traceClock() : new Date());
  const adapterRef = useRef<PageAdapter>({
    flushCollectors: () => {},
    getValuesSnapshot: () => ({}),
  });
  const [completed, setCompleted] = useState(false);
  /**
   * 提交等待窗口锁定（HCI-CP-03 F3）：提交发起即锁住编排板（拖拽/重置
   * 只读），防止等待响应期间产生的可见操作被"提交前快照 + 成功后清空"
   * 静默丢弃；提交失败解锁恢复可操作，成功则页面完成保持锁定。
   */
  const [submitLocked, setSubmitLocked] = useState(false);

  const stableFlowContext = useMemo(
    () =>
      flowContext
        ? {
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            moduleName: flowContext.moduleName,
            pageId: flowContext.pageId,
          }
        : null,
    [
      flowContext?.flowId,
      flowContext?.submoduleId,
      flowContext?.stepIndex,
      flowContext?.moduleName,
      flowContext?.pageId,
    ]
  );

  const traceLogger = useMemo(
    () =>
      createPageTraceLogger({
        page: {
          legacyPageId: pageDeclaration.pageId,
          standardPageId: pageDeclaration.pageId,
          pageIndex: pageDeclaration.order,
          pageType: pageDeclaration.pageType as never,
          lifecycleMode: 'l2-trace',
          // 方案无必答约束（AC04：不新增规则；未放置不阻断提交）
          requiredFields: pageDeclaration.instances
            .filter(instance => instance.required)
            .map(instance => instance.fieldId),
        },
        pageNumber,
        flowContext: stableFlowContext,
        logOperation: operation => {
          operationsRef.current.push({ ...operation });
        },
        ...(traceClock ? { now: traceClock } : {}),
        ...(traceIdFactory ? { idFactory: traceIdFactory } : {}),
        registryMetadata: {
          schemaVersion: runtimeArtifacts.schemaVersionLiteral,
          fieldRegistryVersion: runtimeArtifacts.fieldRegistryVersion,
          fieldRegistryHash: runtimeArtifacts.fieldRegistryHash,
          contentRegistryVersion: runtimeArtifacts.contentRegistryVersion,
          contentRegistryHash: runtimeArtifacts.contentRegistryHash,
        },
      }),
    [pageNumber, pageDeclaration, stableFlowContext, traceClock, traceIdFactory]
  );

  const traceValidator = useMemo(
    () =>
      createTaskTraceValidator({
        fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
        contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
        schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
      }),
    []
  );

  useEffect(() => {
    traceLogger.startPage({
      actor: 'system',
      initial_visible_content_ids: pageDeclaration.instances
        .filter(instance => instance.componentId === 'hci.content.block')
        .map(instance => instance.fieldId),
    });
    // 仅挂载时发一次 START_PAGE
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createSubmitAttemptId = submitAttemptIdFactory ?? defaultSubmitAttemptId;

  /**
   * 超时自动提交的兜底 mark 构建（真实计时页路径）：学生尚未点击下一步
   * 即计时结束时，用当前已采集操作组装 mark；TIMER_COMPLETE 与
   * SUBMIT_ATTEMPT(timeout)（actor=system）由提交层 appendL2TimeoutOperations
   * 统一补齐。拖拽进行中被 flush 以 cancel 补齐配对（共享编排板行为）。
   */
  const buildTimeoutFallbackMark = useCallback(
    () => ({
      pageNumber,
      pageDesc,
      operationList: operationsRef.current.map((operation, index) => ({
        ...operation,
        code: index + 1,
      })),
      answerList: [],
      beginTime: formatTimestamp(pageStartTimeRef.current),
      endTime: formatTimestamp(traceClock ? traceClock() : new Date()),
      imgList: [],
    }),
    [pageDesc, pageNumber, traceClock]
  );

  /**
   * 结构化答案与画面同源（AC03）：answerList 每方案一条，
   * 值 = Provider 值快照（共享编排板发布的 {placements, relationships}）。
   */
  const buildAnswerList = useCallback(
    (values: Record<string, unknown>) => {
      const answers: Array<{ targetElement: string; value: string }> = [];
      pageDeclaration.instances.forEach(instance => {
        if (instance.componentId !== 'hci.timeline.plan_board') {
          return;
        }
        const value = values[instance.instanceId];
        if (value === undefined) {
          return;
        }
        answers.push({
          targetElement: instance.questionText || instance.fieldId,
          value: JSON.stringify(value),
        });
      });
      return answers;
    },
    [pageDeclaration]
  );

  const submissionConfig = useMemo(
    () => ({
      getUserContext: () => ({
        batchCode: userContext?.batchCode || '',
        examNo: userContext?.examNo || '',
      }),
      getFlowContext: flowContext?.flowId
        ? () => ({
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            moduleName: flowContext.moduleName || HCI_TIMELINE_REPRESENTATIVE_TASK.moduleName,
            pageId: pageDeclaration.pageId,
          })
        : undefined,
      lifecycleMode: 'l2-trace' as const,
      traceValidator,
      buildMark: buildTimeoutFallbackMark,
      ...(submitImpl ? { submitImpl } : {}),
    }),
    [
      buildTimeoutFallbackMark,
      flowContext,
      pageDeclaration.pageId,
      submitImpl,
      traceValidator,
      userContext,
    ]
  );

  const handleFrameNext = useCallback(
    async ({
      submit,
    }: {
      submit?: (options?: { markOverride?: Record<string, unknown> }) => Promise<boolean>;
      defaultSubmit?: () => Promise<boolean>;
    }) => {
      const { flushCollectors, getValuesSnapshot } = adapterRef.current;
      setSubmitLocked(true);
      flushCollectors();
      const values = getValuesSnapshot();
      const nowDate = traceClock ? traceClock() : new Date();

      const submitAttemptOperation = traceLogger.emit(
        'SUBMIT_ATTEMPT',
        {
          submit_attempt_id: createSubmitAttemptId(),
          validation_status: 'success',
        },
        {
          targetId: 'next_button',
          targetType: 'button',
          metadata: { missing_fields: [], submit_trigger: 'next_button', actor: 'student' },
          emit: false,
        }
      );
      const operationList = [...operationsRef.current, submitAttemptOperation].map(
        (operation, index) => ({ ...operation, code: index + 1 })
      );

      const ok = await submit?.({
        markOverride: {
          pageNumber,
          pageDesc,
          operationList,
          answerList: buildAnswerList(values),
          beginTime: formatTimestamp(pageStartTimeRef.current),
          endTime: formatTimestamp(nowDate),
          imgList: [],
        },
      });
      if (!ok) {
        // 失败恢复：解锁编排板并保留已采集操作（重试提交包含完整证据链）
        setSubmitLocked(false);
        return false;
      }
      operationsRef.current = [];
      setCompleted(true);
      onComplete?.();
      return true;
    },
    [buildAnswerList, createSubmitAttemptId, onComplete, pageDesc, pageNumber, traceClock, traceLogger]
  );

  return (
    <AssemblyPageProvider
      pageDeclaration={pageDeclaration}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
    >
      <PageAdapterBridge adapterRef={adapterRef} />
      <AssessmentPageFrame
        pageId={pageDeclaration.pageId}
        navigationMode="experiment"
        currentStep={pageDeclaration.order}
        totalSteps={0}
        navTitle="进度"
        showNavigation={false}
        showTimer={false}
        nextLabel="下一步"
        submission={submissionConfig}
        onNext={handleFrameNext}
        pageMeta={{
          pageId: pageDeclaration.pageId,
          pageNumber,
          pageDesc,
          stepIndex,
          subPageNum,
        }}
      >
        {completed ? (
          <div data-testid="hci-timeline-representative-completion">
            时间线代表页流程已完成（隔离验证出口）
          </div>
        ) : (
          <TimelineRepresentativeBody disabled={submitLocked} />
        )}
      </AssessmentPageFrame>
    </AssemblyPageProvider>
  );
}

export default HCITimelineRepresentativePage;
