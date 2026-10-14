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
import { HCI_EXPERIMENT_REPRESENTATIVE_TASK } from './declaration';
import { getSubPageNumByPageId, PAGE_DESC_MAP } from './mapping';
import ExperimentRepresentativeBody from './pages/ExperimentRepresentativeBody';
import fieldRegistryJson from './generated/field-registry.json';
import contentRegistryJson from './generated/content-registry.json';
import runtimeArtifacts from './generated/task-contract-artifacts.json';

/**
 * HCI 共享实验流程代表页（隔离代表页，不注册生产 submoduleRegistry）。
 *
 * 沿用 AssessmentPageFrame / usePageSubmission 统一提交链（l2-trace 模式）；
 * trace 元数据字面量与任务校验器均消费 generated/ 下的同源导出产物。
 *
 * 捕获缝隙（仅测试/fixture 捕获用，默认真实时钟与随机 ID）：
 * traceClock / traceIdFactory / submitAttemptIdFactory 注入固定时钟与
 * ID 工厂后，真实组件交互的提交产物可字节复现（fixtures 防漂移）。
 */

export interface HCIExperimentRepresentativePageProps {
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
  /** 是否显示子模块计时器（真实计时页语境；隔离验证默认关闭） */
  showTimer?: boolean;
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

function HCIExperimentRepresentativePage({
  userContext,
  flowContext = null,
  submitImpl,
  onComplete,
  traceClock,
  traceIdFactory,
  submitAttemptIdFactory,
  showTimer = false,
}: HCIExperimentRepresentativePageProps) {
  const pageDeclaration = HCI_EXPERIMENT_REPRESENTATIVE_TASK.pages[0];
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
          // 实验页无必答字段（AC04：不新增必答/必做规则）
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
   * 统一补齐。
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
            moduleName: flowContext.moduleName || HCI_EXPERIMENT_REPRESENTATIVE_TASK.moduleName,
            pageId: pageDeclaration.pageId,
          })
        : undefined,
      lifecycleMode: 'l2-trace' as const,
      traceValidator,
      buildMark: buildTimeoutFallbackMark,
      ...(submitImpl ? { submitImpl } : {}),
    }),
    [buildTimeoutFallbackMark, flowContext, pageDeclaration.pageId, submitImpl, traceValidator, userContext]
  );

  const handleFrameNext = useCallback(
    async ({
      submit,
    }: {
      submit?: (options?: { markOverride?: Record<string, unknown> }) => Promise<boolean>;
      defaultSubmit?: () => Promise<boolean>;
    }) => {
      const { flushCollectors } = adapterRef.current;
      flushCollectors();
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
          // 实验页不产出 answerList 答案（模拟实验页语义）
          answerList: [],
          beginTime: formatTimestamp(pageStartTimeRef.current),
          endTime: formatTimestamp(nowDate),
          imgList: [],
        },
      });
      if (!ok) {
        return false;
      }
      operationsRef.current = [];
      setCompleted(true);
      onComplete?.();
      return true;
    },
    [createSubmitAttemptId, onComplete, pageDesc, pageNumber, traceClock, traceLogger]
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
        showTimer={showTimer}
        timerScope={`flow::hci-experiment-representative::${stepIndex}::task`}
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
          <div data-testid="hci-experiment-representative-completion">
            实验代表页流程已完成（隔离验证出口）
          </div>
        ) : (
          <ExperimentRepresentativeBody />
        )}
      </AssessmentPageFrame>
    </AssemblyPageProvider>
  );
}

export default HCIExperimentRepresentativePage;
