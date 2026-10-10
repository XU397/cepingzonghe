import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AssessmentPageFrame } from '@shared/ui/PageFrame';
import { createPageTraceLogger } from '@shared/services/submission/trace/logger';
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
import { HCI_REPRESENTATIVE_TASK } from './declaration';
import { getSubPageNumByPageId, PAGE_DESC_MAP } from './mapping';
import RepresentativePageBody from './pages/RepresentativePageBody';
import fieldRegistryJson from './generated/field-registry.json';
import contentRegistryJson from './generated/content-registry.json';
import runtimeArtifacts from './generated/task-contract-artifacts.json';

/**
 * HCI 代表交互页（隔离代表页，不注册生产 submoduleRegistry）。
 *
 * 沿用 AssessmentPageFrame / usePageSubmission 统一提交链（l2-trace 模式）；
 * trace 元数据字面量与任务校验器均消费 generated/ 下的同源导出产物。
 */

export interface HCIRepresentativePageProps {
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

const createSubmitAttemptId = () =>
  `submit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function HCIRepresentativePage({
  userContext,
  flowContext = null,
  submitImpl,
  onComplete,
}: HCIRepresentativePageProps) {
  const pageDeclaration = HCI_REPRESENTATIVE_TASK.pages[0];
  const subPageNum = getSubPageNumByPageId(pageDeclaration.pageId);
  const stepIndex = typeof flowContext?.stepIndex === 'number' ? flowContext.stepIndex : 0;
  const pageNumber = encodeCompositePageNum(stepIndex + 1, subPageNum);
  const pageDesc = PAGE_DESC_MAP[pageDeclaration.pageId] || pageDeclaration.title;

  const operationsRef = useRef<Array<Record<string, any>>>([]);
  const pageStartTimeRef = useRef(new Date());
  const adapterRef = useRef<PageAdapter>({
    flushCollectors: () => {},
    getValuesSnapshot: () => ({}),
  });
  const [validationError, setValidationError] = useState('');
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
          requiredFields: pageDeclaration.instances
            .filter(instance => instance.required)
            .map(instance => instance.fieldId),
        },
        pageNumber,
        flowContext: stableFlowContext,
        logOperation: operation => {
          operationsRef.current.push({ ...operation });
        },
        registryMetadata: {
          schemaVersion: runtimeArtifacts.schemaVersionLiteral,
          fieldRegistryVersion: runtimeArtifacts.fieldRegistryVersion,
          fieldRegistryHash: runtimeArtifacts.fieldRegistryHash,
          contentRegistryVersion: runtimeArtifacts.contentRegistryVersion,
          contentRegistryHash: runtimeArtifacts.contentRegistryHash,
        },
      }),
    [pageNumber, pageDeclaration, stableFlowContext]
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

  const buildAnswerList = useCallback(
    (values: Record<string, unknown>) => {
      const answers: Array<{ targetElement: string; value: string }> = [];
      pageDeclaration.instances.forEach(instance => {
        if (instance.componentId === 'hci.content.block') {
          return;
        }
        const value = values[instance.instanceId];
        let formatted = '';
        if (instance.componentId === 'hci.choice.single' && typeof value === 'string' && value) {
          const option = instance.options?.find(item => item.optionId === value);
          if (option) {
            formatted = `${option.optionId.replace(/^option_/, '').toUpperCase()}. ${option.label}`;
          }
        } else if (
          instance.componentId === 'hci.choice.multi' &&
          Array.isArray(value) &&
          value.length > 0
        ) {
          formatted = value
            .map(optionId => {
              const option = instance.options?.find(item => item.optionId === optionId);
              return option
                ? `${option.optionId.replace(/^option_/, '').toUpperCase()}. ${option.label}`
                : String(optionId);
            })
            .join(', ');
        } else if (typeof value === 'string' && value.trim()) {
          formatted = value;
        }
        if (formatted && instance.questionText) {
          answers.push({ targetElement: instance.questionText, value: formatted });
        }
      });
      return answers;
    },
    [pageDeclaration]
  );

  const validateRequired = useCallback(
    (values: Record<string, unknown>): string[] => {
      const missing: string[] = [];
      pageDeclaration.instances.forEach(instance => {
        if (!instance.required) {
          return;
        }
        const value = values[instance.instanceId];
        const satisfied = Array.isArray(value)
          ? value.length > 0
          : typeof value === 'string' && value.trim().length > 0;
        if (!satisfied) {
          missing.push(instance.fieldId);
        }
      });
      return missing;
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
            moduleName: flowContext.moduleName || HCI_REPRESENTATIVE_TASK.moduleName,
            pageId: pageDeclaration.pageId,
          })
        : undefined,
      lifecycleMode: 'l2-trace' as const,
      traceValidator,
      ...(submitImpl ? { submitImpl } : {}),
    }),
    [flowContext, pageDeclaration.pageId, submitImpl, traceValidator, userContext]
  );

  const handleFrameNext = useCallback(
    async ({
      submit,
    }: {
      submit?: (options?: { markOverride?: Record<string, unknown> }) => Promise<boolean>;
      defaultSubmit?: () => Promise<boolean>;
    }) => {
      const { flushCollectors, getValuesSnapshot } = adapterRef.current;
      flushCollectors();
      const values = getValuesSnapshot();
      const missing = validateRequired(values);

      if (missing.length > 0) {
        setValidationError('请完成当前页面必填项后再进入下一页');
        traceLogger.submitAttempt({
          validationStatus: 'blocked',
          missingFields: missing,
          targetId: 'next_button',
          submitTrigger: 'next_button',
          metadata: { actor: 'student' },
        });
        return false;
      }

      setValidationError('');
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
          endTime: formatTimestamp(new Date()),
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
    [
      buildAnswerList,
      onComplete,
      pageDesc,
      pageNumber,
      traceLogger,
      validateRequired,
    ]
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
        footerSlot={
          validationError ? <div style={{ color: '#d32f2f' }}>{validationError}</div> : null
        }
      >
        {completed ? (
          <div data-testid="hci-representative-completion">代表页流程已完成（隔离验证出口）</div>
        ) : (
          <RepresentativePageBody />
        )}
      </AssessmentPageFrame>
    </AssemblyPageProvider>
  );
}

export default HCIRepresentativePage;
