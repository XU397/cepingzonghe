import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { AssemblyPageProvider, useAssemblyPage } from '../assembly/runtime/AssemblyPageProvider';
import type { PageDeclaration } from '../assembly/types';
import { buildPageDesc } from '../services/submission/submoduleAdapter/buildPageDesc';
import {
  buildManualL2Mark,
  logBlockedManualSubmission,
  submitManualPage,
} from '../services/submission/trace/manualSubmission';
import { formatTimestamp } from '../services/submission/createMarkObject.js';
import { AssessmentPageFrame } from '../ui/PageFrame';
import { encodeCompositePageNum } from '../utils/pageMapping';
import { readPageSubmission } from './pageSubmission';
import { useInquiryTrace } from './useInquiryTrace';
import type { ShortInquiryProps, ExperimentSnapshot } from './types';
import type { TraceOperationDraft } from '../services/submission/trace';
import { openDraft, studentOf } from './recovery';
import { useReadingTime } from './useReadingTime';
import InquiryPage from './InquiryPage';
import styles from './inquiry.module.css';

type FrameSubmit = (options: { markOverride: unknown }) => Promise<boolean>;

export default function InquirySession(props: ShortInquiryProps) {
  const { task, initialPageId, flowContext } = props;
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      task.mapping.findIndex(m => m.pageId === initialPageId)
    )
  );
  const current = task.mapping[index];
  const page = task.declaration.pages.find(p => p.pageId === current.pageId);
  const model = useMemo(() => ({ ...task.experiment }), [task.experiment]);
  const observation = useRef<ExperimentSnapshot | undefined>(undefined);
  useLayoutEffect(() => {
    flowContext?.updateModuleProgress?.(String(current.subPageNum));
  }, [flowContext?.updateModuleProgress, current.subPageNum]);
  if (!page) throw new Error('缺少当前测评页声明');
  const pageNumber = encodeCompositePageNum((flowContext?.stepIndex ?? 0) + 1, current.subPageNum);
  return (
    <PageSession
      key={current.pageId}
      {...props}
      page={page}
      pageNumber={pageNumber}
      current={current}
      model={model}
      carry={observation.current}
      advance={snapshot => {
        observation.current =
          model.carryObservation && snapshot
            ? {
                params: snapshot.params,
                current: snapshot.current,
                runs: [],
                resetCount: 0,
                busy: false,
              }
            : undefined;
        if (index === task.mapping.length - 1) flowContext?.onComplete?.();
        else setIndex(index + 1);
      }}
    />
  );
}

type PageProps = ShortInquiryProps & {
  page: PageDeclaration;
  pageNumber: string;
  current: ShortInquiryProps['task']['mapping'][number];
  model: ShortInquiryProps['task']['experiment'];
  carry?: ExperimentSnapshot;
  advance: (snapshot?: ExperimentSnapshot) => void;
};

function PageSession(props: PageProps) {
  const { page, pageNumber } = props;
  const [draft] = useState(() => openDraft(props, page, props.carry));
  const trace = useInquiryTrace(props, page, pageNumber, draft.initial.events);
  return (
    <AssemblyPageProvider pageDeclaration={page} pageNumber={pageNumber} traceLogger={trace.logger}>
      <ExamFrame {...props} trace={trace} draft={draft} />
    </AssemblyPageProvider>
  );
}

function ExamFrame(
  props: PageProps & {
    trace: ReturnType<typeof useInquiryTrace>;
    draft: ReturnType<typeof openDraft>;
  }
) {
  const { page, pageNumber, current, task, flowContext, trace, advance, model, draft, options } =
    props;
  const { logger, validator, operations, flow } = trace;
  const { getValuesSnapshot, flushCollectors, getInstanceValue, updateInstanceValue } =
    useAssemblyPage();
  const { subPageNum } = current;
  const notice = subPageNum === 1;
  const last = subPageNum === task.mapping.length;
  const beginTime = formatTimestamp(new Date(draft.initial.startedAt));
  const remaining = useReadingTime(
    draft.initial.startedAt,
    notice ? task.noticeSeconds : subPageNum === 2 ? task.backgroundSeconds : 0
  );
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    Object.entries(draft.initial.values).forEach(([id, value]) => updateInstanceValue(id, value));
    setReady(true);
  }, [draft, updateInstanceValue]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (error) setError(readPageSubmission(task, page, subPageNum, getValuesSnapshot()).message);
  }, [error, getInstanceValue, getValuesSnapshot, page, subPageNum, task]);
  const locked = useRef(false);
  const [waiting, setWaiting] = useState(false);
  const [expired, setExpired] = useState(Boolean(draft.initial.timeout));
  const timeout = useRef(draft.initial.timeout);
  const frozenEvents = useRef(draft.initial.events);
  const submitted = useRef(false);
  const [sending, setSending] = useState(false);
  const [smallScreen, setSmallScreen] = useState(() => window.innerWidth <= 768);
  useEffect(() => {
    const resize = () => setSmallScreen(window.innerWidth <= 768);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const pending = useRef<((proceed: boolean) => void) | null>(null);
  const snapshot = useRef(
    draft.panelId ? (draft.initial.values[draft.panelId] as ExperimentSnapshot) : undefined
  );
  const onSnapshot = useCallback((value: ExperimentSnapshot) => {
    snapshot.current = value;
    if (!value.busy) {
      pending.current?.(true);
      pending.current = null;
    }
  }, []);
  const active = useRef(true);
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      pending.current?.(false);
      pending.current = null;
    };
  }, []);
  const read = () => readPageSubmission(task, page, subPageNum, getValuesSnapshot());
  const flush = () => {
    flushCollectors();
    operations.flushTraceCollectors();
  };
  useEffect(() => {
    if (!ready || expired) return;
    const save = () =>
      draft.save(getValuesSnapshot(), operations.getOperationsSnapshot() as TraceOperationDraft[]);
    const pageHide = () => {
      flushCollectors();
      save();
    };
    save();
    window.addEventListener('pagehide', pageHide);
    return () => window.removeEventListener('pagehide', pageHide);
  }, [draft, expired, flushCollectors, getInstanceValue, getValuesSnapshot, operations, ready]);
  const buildMark = () => {
    if (!timeout.current) flush();
    return {
      pageNumber,
      pageDesc: buildPageDesc(page.title, flow),
      operationList: timeout.current ? frozenEvents.current : operations.getOperationsSnapshot(),
      answerList: timeout.current?.answers ?? read().answers,
      beginTime,
      endTime: formatTimestamp(new Date(timeout.current?.timeoutAt ?? Date.now())),
      imgList: [],
    };
  };

  // Manual marks are passed explicitly. The frame requests a mark itself on
  // automatic submission. Capture the page-specific L2 evidence only once.
  const buildAutomaticMark = () => {
    if (!timeout.current) {
      pending.current?.(false);
      pending.current = null;
      flush();
      const { answers, missingFields } = read();
      const metadata = {
        actor: 'system' as const,
        trigger: 'timer_timeout',
        auto_submit_reason: 'timeout_auto_submit',
      };
      logger.emit('TIMER_COMPLETE', {}, { targetId: 'timer', targetType: 'timer', metadata });
      logger.submitAttempt({ validationStatus: 'timeout', targetId: 'timeout_submit', missingFields, metadata });
      logger.taskFinish(metadata);
      timeout.current = { timeoutAt: Date.now(), answers, missingFields };
      frozenEvents.current = operations.getOperationsSnapshot() as TraceOperationDraft[];
      draft.save({}, frozenEvents.current, timeout.current);
      setWaiting(false);
      setError('');
      setExpired(true);
    }
    return buildMark();
  };

  const finishAutomatic = () => {
    draft.finish();
    operations.clearOperations();
    flowContext?.onTimeout?.();
  };

  const handleNext = async ({ submit }: { submit: FrameSubmit }) => {
    if (locked.current || remaining) return false;
    locked.current = true;
    try {
      if (timeout.current) {
        const success = await submit({ markOverride: buildMark() });
        if (success && active.current) finishAutomatic();
        return success;
      }
      if (snapshot.current?.busy) {
        setWaiting(true);
        const proceed = await new Promise<boolean>(resolve => {
          pending.current = resolve;
        });
        if (!active.current || !proceed) return false;
        setWaiting(false);
      }
      return await submitManualPage({
        flushCollectors: flush,
        validate: () => {
          const { missingFields, message } = read();
          return missingFields.length
            ? {
                ok: false,
                message,
                logBlocked: () => logBlockedManualSubmission(logger, missingFields),
              }
            : { ok: true };
        },
        setValidationError: setError,
        submit: async () => {
          const markOverride = buildManualL2Mark({
            logger,
            flowContext: flow,
            buildMark,
            selectOperations: list => list,
          });
          if (last) {
            const finish = logger.emit(
              'TASK_FINISH',
              {},
              {
                targetId: 'task_finish',
                targetType: 'button',
                metadata: { actor: 'student' },
                emit: false,
              }
            );
            markOverride.operationList.push({
              ...finish,
              code: markOverride.operationList.length + 1,
            });
          }
          setSending(true);
          const success = await submit({ markOverride });
          if (active.current && !success) setSending(false);
          return success && active.current;
        },
        clearOperations: operations.clearOperations,
        advance: () => {
          draft.finish();
          // The request may finish after the timer has fired. A completed final
          // page still counts as completion, but a new page must never start.
          if (!last && timeout.current) flowContext?.onTimeout?.();
          else advance(snapshot.current);
        },
      });
    } finally {
      locked.current = false;
    }
  };

  return (
    <div className={styles.root} data-lab-page={Boolean(draft.panelId)}
      style={{ '--inquiry-accent': task.accent } as CSSProperties}>
      <AssessmentPageFrame
        pageId={page.pageId}
        pageMeta={{ pageNumber, pageDesc: page.title, subPageNum, stepIndex: flow?.stepIndex ?? 0 }}
        navigationMode={notice ? 'hidden' : 'experiment'}
        currentStep={current.stepIndex}
        totalSteps={task.mapping.length - 1}
        showNavigation={!notice && !smallScreen}
        showTimer={!notice && !expired}
        timerVariant="task"
        timerLabel="剩余时间"
        timerScope={
          flow
            ? `flow::${flow.flowId}::${flow.submoduleId}::${flow.stepIndex}::task`
            : `module.${task.declaration.moduleId}.task`
        }
        nextButtonProps={{ 'data-testid': 'frame-next-button' }}
        nextEnabled={ready && (expired || (!remaining && !waiting))}
        nextLabel={
          expired
            ? '重试提交'
            : waiting
              ? '等待实验完成'
              : remaining
                ? `请阅读 ${remaining} 秒`
                : '下一步'
        }
        onNext={handleNext}
        submission={{
          getUserContext: () => studentOf(props),
          getFlowContext: () => flow,
          buildMark: buildAutomaticMark,
          lifecycleMode: 'l2-trace',
          traceValidator: validator,
          allowProceedOnFailureInDev: false,
          onAfter: () => { submitted.current = true; },
        }}
        timerOnTimeout={() => {
          if (!active.current) return;
          // The shared frame can notify us during a manual request or after
          // exhausting its retries. Leave an unsuccessful mark available for retry.
          if (!timeout.current) buildAutomaticMark();
          if (submitted.current && !sending) finishAutomatic();
        }}
        bodyClassName={styles.body}
        className={
          notice && task.coverClassName
            ? `${styles.frame} ${styles.cover} ${task.coverClassName}`
            : styles.frame
        }
        footerSlot={
          error && (
            <div className={styles.error} role="alert">
              {error}
            </div>
          )
        }
      >
        {smallScreen && !notice && (
          <div className={styles.compactProgress} aria-label="进度">
            第 {current.stepIndex} 步 / 共 {task.mapping.length - 1} 步
          </div>
        )}
        {ready && !expired && (
          <fieldset className={styles.surface} disabled={sending}>
            <InquiryPage
              task={task}
              model={model}
              subPageNum={subPageNum}
              reading={remaining > 0}
              taskNumber={(flow?.stepIndex ?? 0) + 1}
              minutes={Math.round((options?.timers?.task ?? 1200) / 60)}
              initial={
                draft.panelId
                  ? (draft.initial.values[draft.panelId] as ExperimentSnapshot)
                  : undefined
              }
              onSnapshot={onSnapshot}
            />
          </fieldset>
        )}
        {expired && (
          <p role="status" className={styles.expired}>
            任务时间已到，作答已锁定。
            {draft.initial.timeout ? '请点击“重试提交”完成提交。' : '若提交失败，请点击“重试提交”。'}
          </p>
        )}
      </AssessmentPageFrame>
    </div>
  );
}
