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
import { HCI_TICKETING_REPRESENTATIVE_TASK } from './declaration';
import { getSubPageNumByPageId, PAGE_DESC_MAP } from './mapping';
import TicketingRepresentativeBody from './pages/TicketingRepresentativeBody';
import fieldRegistryJson from './generated/field-registry.json';
import contentRegistryJson from './generated/content-registry.json';
import runtimeArtifacts from './generated/task-contract-artifacts.json';

/**
 * HCI 火车购票代表页（隔离代表页，不注册生产 submoduleRegistry）。
 *
 * 沿用 AssessmentPageFrame / usePageSubmission 统一提交链（l2-trace 模式）；
 * trace 元数据字面量与任务校验器均消费 generated/ 下的同源导出产物。
 *
 * 任务提交规则（AC01，原样沿用 g4，属任务侧而非共享组件职责）：
 * - 路线 1/路线 5 里程为正数（isPositiveNumber 语义）；
 * - 车次筛选与推荐车次至少各选一个；
 * - 计算过程非空且总票价为正整数（parseInt 语义）。
 * 未满足时：SUBMIT_ATTEMPT(blocked, actor=student) 留痕、不发起提交；
 * 满足时经任务校验器后提交，answerList 值 = Provider 快照（与画面同源）。
 *
 * 提交等待窗口锁定（CP-03 F3 模式）：发起即锁三个机制（只读、零学生
 * 事件），失败解锁恢复可操作且保留已采集操作，成功保持锁定。
 *
 * 捕获缝隙（仅测试/fixture 捕获用，默认真实时钟与随机 ID）：
 * traceClock / traceIdFactory / submitAttemptIdFactory。
 */

export interface HCITicketingRepresentativePageProps {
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

/** g4 Page05 isPositiveNumber 语义原样（任务侧规则，非共享组件职责） */
const isPositiveNumber = (value: unknown): boolean => {
  const text = String(value ?? '').trim();
  if (!text) return false;
  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed > 0;
};

/** g4 Page11 总票价校验语义原样：非空、parseInt 可解析、正整数 */
const isValidTotalPrice = (value: unknown): boolean => {
  const text = String(value ?? '').trim();
  if (!text) return false;
  const parsed = parseInt(text, 10);
  return !Number.isNaN(parsed) && parsed > 0 && Number.isInteger(parsed);
};

interface RouteMapSnapshotLike {
  mileages?: Record<string, string>;
}
interface FilterSnapshotLike {
  selectedItemIds?: string[];
}
interface PricingSnapshotLike {
  calculationProcess?: string;
  totalPrice?: string;
}

function HCITicketingRepresentativePage({
  userContext,
  flowContext = null,
  submitImpl,
  onComplete,
  traceClock,
  traceIdFactory,
  submitAttemptIdFactory,
}: HCITicketingRepresentativePageProps) {
  const pageDeclaration = HCI_TICKETING_REPRESENTATIVE_TASK.pages[0];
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
  const [validationError, setValidationError] = useState('');
  /**
   * 提交等待窗口锁定（CP-03 F3 模式）：发起即锁三个机制（选择/输入只读），
   * 防止等待响应期间产生的可见操作被静默丢弃；失败解锁恢复可操作，成功
   * 保持锁定（页面完成）。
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
   * 统一补齐。文本/选择采集器的收尾由 flushCollectors 补齐。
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
   * 结构化答案与画面同源（AC03）：每个机制实例一条，
   * 值 = Provider 值快照（共享组件发布的结构化状态）。
   */
  const buildAnswerList = useCallback(
    (values: Record<string, unknown>) => {
      const answers: Array<{ targetElement: string; value: string }> = [];
      pageDeclaration.instances.forEach(instance => {
        if (instance.componentId === 'hci.content.block') {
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

  /**
   * 必答校验（g4 提交规则原样，AC01）：逐机制检查快照值；
   * 返回缺失字段（主 fieldId）与提示文案。
   */
  const validateRequired = useCallback(
    (values: Record<string, unknown>): { missing: string[]; message: string } => {
      const missing: string[] = [];
      let message = '';
      pageDeclaration.instances.forEach(instance => {
        if (!instance.required) {
          return;
        }
        const value = values[instance.instanceId];
        if (instance.componentId === 'hci.map.route') {
          const editableRouteIds = (instance.routeMap?.routes || [])
            .filter(route => route.mileageEditable)
            .map(route => route.routeId);
          const mileages = (value as RouteMapSnapshotLike | undefined)?.mileages ?? {};
          const invalid = editableRouteIds.filter(
            routeId => !isPositiveNumber(mileages[routeId])
          );
          if (invalid.length > 0) {
            missing.push(instance.fieldId);
            if (!message) {
              message = invalid.some(routeId => !String(mileages[routeId] ?? '').trim())
                ? '请填写路线1、路线5里程'
                : '请输入路线1、路线5的有效数字里程';
            }
          }
        } else if (instance.componentId === 'hci.filter.condition') {
          const selected = (value as FilterSnapshotLike | undefined)?.selectedItemIds ?? [];
          if (selected.length === 0) {
            missing.push(instance.fieldId);
            if (!message) {
              message = '请至少选择一个车次';
            }
          }
        } else if (instance.componentId === 'hci.pricing.keyboard') {
          const snapshot = (value as PricingSnapshotLike | undefined) ?? {};
          const calcEmpty = !String(snapshot.calculationProcess ?? '').trim();
          const totalInvalid = !isValidTotalPrice(snapshot.totalPrice);
          if (calcEmpty || totalInvalid) {
            missing.push(instance.fieldId);
            if (!message) {
              message = calcEmpty ? '请输入计算过程' : '请输入有效的总票价（正整数）';
            }
          }
        }
      });
      return { missing, message: message || '请完成当前页面必填项后再进入下一页' };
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
            moduleName: flowContext.moduleName || HCI_TICKETING_REPRESENTATIVE_TASK.moduleName,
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
      flushCollectors();
      const values = getValuesSnapshot();
      const { missing, message } = validateRequired(values);

      if (missing.length > 0) {
        // 边界路径：阻断留痕（actor=student），不发起提交、不锁定
        setValidationError(message);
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
      setSubmitLocked(true);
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
        // 失败恢复：解锁机制并保留已采集操作（重试提交包含完整证据链）
        setSubmitLocked(false);
        return false;
      }
      operationsRef.current = [];
      setCompleted(true);
      onComplete?.();
      return true;
    },
    [
      buildAnswerList,
      createSubmitAttemptId,
      onComplete,
      pageDesc,
      pageNumber,
      traceClock,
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
      >
        {completed ? (
          <div data-testid="hci-ticketing-representative-completion">
            购票代表页流程已完成（隔离验证出口）
          </div>
        ) : (
          <>
            {validationError && (
              <p role="alert" data-testid="ticketing-validation-error" style={{ color: '#dc2626' }}>
                {validationError}
              </p>
            )}
            <TicketingRepresentativeBody disabled={submitLocked} />
          </>
        )}
      </AssessmentPageFrame>
    </AssemblyPageProvider>
  );
}

export default HCITicketingRepresentativePage;
