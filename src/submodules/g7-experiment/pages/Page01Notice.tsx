import React, { useEffect, useRef, useState } from 'react';
import EventTypes from '@shared/services/submission/eventTypes.js';
import { usePageSubmissionContext } from '@shared/ui/PageFrame/AssessmentPageFrame.jsx';
import { useG7BunContext } from '../context/G7BunContext';
import { DeclarationInstructionText } from '../declarative/BunAssemblyPage';
import s from '../styles/Inquiry.module.css';
import { Steamer } from '../components/Artwork';

/**
 * HCI-CP-07 迁移：注意事项四条正文唯一源自任务声明（intro_notice 的
 * 4 个 content 实例），高亮片段经 highlightTerms 呈现；
 * {taskDurationMinutes} 占位符渲染时从 options.timers.task 派生插值。
 * 倒计时（10s）/复选框/30s 超时自动提交为蒸馒头原实现（legacy 页，
 * 无 L2 logger；超时占位答案=旧 handleTimeoutSubmit 语义）。
 */
const NOTICE_COUNTDOWN_SECONDS = 10;
const NOTICE_TIMEOUT_SECONDS = 30;
/** 旧 PrecautionsPage READING_TIME_SECONDS（reading_duration 答案值） */
const READING_TIME_SECONDS = 10;

const NOTICE_FIELDS: Array<{ fieldId: string; highlightTerms: string[] }> = [
  { fieldId: 'notice_item_1', highlightTerms: ['{taskDurationMinutes} 分钟', '30 分钟'] },
  { fieldId: 'notice_item_2', highlightTerms: ['完成当前页的作答后'] },
  { fieldId: 'notice_item_3', highlightTerms: ['不能返回'] },
  { fieldId: 'notice_item_4', highlightTerms: ['请举手告诉老师'] },
];

const Page01Notice: React.FC = () => {
  const {
    logOperation,
    setPageStartTime,
    collectAnswer,
    answers,
    taskDurationMinutes,
    navigateToPage,
    getPagePrefix,
    getOperationsSnapshot,
  } = useG7BunContext();
  // 共享 JS 上下文的默认空实现不声明参数，正式 Frame 接受超时提交选项。
  const {
    submitOnTimeout,
  }: {
    submitOnTimeout: (_options: Record<string, unknown>) => Promise<boolean>;
  } = usePageSubmissionContext();
  const targetPrefix = getPagePrefix();

  const [countdown, setCountdown] = useState(NOTICE_COUNTDOWN_SECONDS);
  const [canCheck, setCanCheck] = useState(false);
  const timerCompletedRef = useRef(false);
  const pageInitializedRef = useRef(false);
  const timeoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSubmittedRef = useRef(false);

  const isAcknowledged = answers['确认：已阅读并同意注意事项？'] === 'A. 已阅读并同意';

  useEffect(() => {
    if (pageInitializedRef.current) {
      return;
    }

    pageInitializedRef.current = true;
    const startTime = new Date();
    setPageStartTime(startTime);
    logOperation({
      targetElement: `${targetPrefix}倒计时`,
      eventType: EventTypes.TIMER_START,
      value: { duration: NOTICE_COUNTDOWN_SECONDS, unit: 'seconds' },
      time: startTime.toISOString(),
      pageId: 'Page_01_Precautions',
    });
  }, [logOperation, setPageStartTime, targetPrefix]);

  // 倒计时结束：记录 TIMER_COMPLETE + 启动 30s 超时自动提交计时器
  useEffect(() => {
    if (countdown <= 0) {
      if (!timerCompletedRef.current) {
        timerCompletedRef.current = true;
        logOperation({
          targetElement: `${targetPrefix}倒计时`,
          eventType: EventTypes.TIMER_COMPLETE,
          value: { duration: NOTICE_COUNTDOWN_SECONDS, unit: 'seconds', remaining: 0 },
          time: new Date().toISOString(),
          pageId: 'Page_01_Precautions',
        });
        collectAnswer({ targetElement: 'timer_completed', value: 'true' });
        // reading_duration 为提交时快照型答案（旧 PrecautionsPage 提交值
        // 固定为 READING_TIME_SECONDS）；倒计时完成时即写入固定值
        collectAnswer({ targetElement: 'reading_duration', value: String(READING_TIME_SECONDS) });
        timeoutTimerRef.current = setTimeout(() => {
          void handleTimeoutSubmit();
        }, NOTICE_TIMEOUT_SECONDS * 1000);
      }

      setCanCheck(true);
      return;
    }

    const timer = window.setTimeout(() => {
      setCountdown(previous => previous - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  useEffect(
    () => () => {
      if (timeoutTimerRef.current) {
        clearTimeout(timeoutTimerRef.current);
        timeoutTimerRef.current = null;
      }
    },
    []
  );

  const handleTimeoutSubmit = async () => {
    if (hasSubmittedRef.current) {
      return;
    }
    hasSubmittedRef.current = true;

    // C7R5：超时走 submitOnTimeout（旧 PrecautionsPage handleTimeoutSubmit
    // 的等价通道）：timeout 管线补齐 page_enter/auto_submit/page_exit 生命
    // 周期事件，占位答案与计时操作随 markOverride 提交（answerList 保
    // 旧超时形态：原键+P 前缀；timer_start/timer_complete 已在页面
    // logOperation 通道入账）
    const success = await submitOnTimeout({
      missingAnswerTargets: [
        { targetElement: '确认：已阅读并同意注意事项？', value: '超时未确认' },
      ],
      autoSubmitReason: '超时自动提交',
      autoSubmitMeta: {
        timeout: NOTICE_TIMEOUT_SECONDS,
        readingDuration: READING_TIME_SECONDS,
      },
      pageExitReason: 'timeout_auto_submit',
      timeoutSeconds: NOTICE_TIMEOUT_SECONDS,
      placeholderValue: '超时未确认',
      markOverride: {
        // 页面已入账的计时操作（timer_start/timer_complete）随 mark 提交；
        // page_enter/auto_submit/page_exit 由 timeout 管线补齐（Base 5 事件集）
        operationList: getOperationsSnapshot(),
        answerList: [
          { targetElement: '确认：已阅读并同意注意事项？', value: '超时未确认' },
          { targetElement: '阅读时长', value: String(READING_TIME_SECONDS) },
        ],
      },
    });

    if (success) {
      navigateToPage('Page_02_Introduction');
    }
  };

  const handleCheckboxChange = () => {
    if (!canCheck) {
      const timestamp = new Date().toISOString();
      logOperation({
        targetElement: `${targetPrefix}注意事项已确认`,
        eventType: EventTypes.CLICK_BLOCKED,
        value: {
          reason: 'countdown_not_finished',
          missing: ['timer_completed'],
          timestamp,
          remainingSeconds: countdown,
        },
        time: timestamp,
        pageId: 'Page_01_Precautions',
      });
      return;
    }

    const newChecked = !isAcknowledged;
    collectAnswer({
      targetElement: '确认：已阅读并同意注意事项？',
      value: newChecked ? 'A. 已阅读并同意' : '',
    });
    logOperation({
      targetElement: `${targetPrefix}注意事项已确认`,
      eventType: newChecked ? EventTypes.CHECKBOX_CHECK : EventTypes.CHECKBOX_UNCHECK,
      value: newChecked ? 'true' : 'false',
      time: new Date().toISOString(),
      pageId: 'Page_01_Precautions',
    });
  };

  return (
    <main className={[s.page, s.centered, s.notice].join(' ')}>
      <section className={[s.paper, s.welcome].join(' ')}>
        <div className={s.cover}>
          <span className={s.eyebrow}>科学探究 · 任务二</span>
          <h1>蒸馒头</h1>
          <Steamer />
        </div>
        <article>
          <h2>注意事项</h2>
          <ol>
            {NOTICE_FIELDS.map(({ fieldId, highlightTerms }, i) => (
              <li key={fieldId}>
                <b>{i + 1}</b>
                <span>
                  <DeclarationInstructionText
                    standardPageId="intro_notice"
                    fieldId={fieldId}
                    interpolations={{ taskDurationMinutes }}
                    highlightTerms={highlightTerms.map(term => ({
                      term: term.replace('{taskDurationMinutes}', String(taskDurationMinutes)),
                    }))}
                    highlightClassName={s.emphasis}
                  />
                </span>
              </li>
            ))}
          </ol>
          <label className={s.confirm}>
            <input
              type="checkbox"
              id="acknowledge-checkbox"
              checked={isAcknowledged}
              onChange={handleCheckboxChange}
              disabled={!canCheck}
              data-testid="notice-acknowledge-checkbox"
            />
            我已阅读并理解上述注意事项
          </label>
          {countdown > 0 && (
            <div className={s.wait} data-testid="notice-countdown-text">
              {countdown} 秒后可以勾选
            </div>
          )}
        </article>
      </section>
    </main>
  );
};

export default Page01Notice;
