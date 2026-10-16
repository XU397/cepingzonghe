import React, { useEffect, useRef, useState } from 'react';
import EventTypes from '@shared/services/submission/eventTypes.js';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import styles from '../styles/Page01Notice.module.css';
import {
  BananaAssemblyProvider,
  useBananaDeclarationInstance,
} from '../declarative/BananaAssemblyPage';
import { DeclarativeContent } from '@shared/components/interactive';

/**
 * HCI-CP-05 迁移：注意事项正文由声明组装渲染共享内容组件
 * （DeclarativeContent，内容与预计用时同源声明）。本页为 legacy
 * 计时页（无 L2 trace 配置），traceLogger=null——共享组件零事件，
 * 计时器/复选框的 legacy 事件与阻断规则原样保留。
 */

const NOTICE_COUNTDOWN_SECONDS = 30;

const Page01Notice: React.FC = () => {
  const {
    logOperation,
    setPageStartTime,
    collectAnswer,
    answers,
    taskDurationMinutes,
    getPagePrefix,
  } = useG8BananaBrowningContext();
  // C2R1-F7：注意事项用时从 options.timers.task 实际任务配置派生
  // （{taskDurationMinutes} 占位符在渲染时插值，声明不写死分钟数）
  const noticeInstance = useBananaDeclarationInstance('intro_notice', 'inst_notice_content');
  const interpolatedNoticeInstance = noticeInstance
    ? {
        ...noticeInstance,
        content: noticeInstance.content
          ? {
              ...noticeInstance.content,
              body: noticeInstance.content.body
                .split('{taskDurationMinutes}')
                .join(String(taskDurationMinutes)),
            }
          : undefined,
      }
    : undefined;
  const targetPrefix = getPagePrefix();

  const [countdown, setCountdown] = useState(NOTICE_COUNTDOWN_SECONDS);
  const [canCheck, setCanCheck] = useState(false);
  const timerCompletedRef = useRef(false);
  const pageInitializedRef = useRef(false);

  const isChecked = answers.instructions_read === 'true';

  useEffect(() => {
    if (pageInitializedRef.current) {
      return;
    }

    pageInitializedRef.current = true;
    const startTime = new Date();
    setPageStartTime(startTime);
    logOperation({
      targetElement: `${targetPrefix}任务计时器`,
      eventType: EventTypes.TIMER_START,
      value: { duration: NOTICE_COUNTDOWN_SECONDS, unit: 'seconds' },
      time: startTime.toISOString(),
    });
  }, [logOperation, setPageStartTime, targetPrefix]);

  useEffect(() => {
    if (countdown <= 0) {
      if (!timerCompletedRef.current) {
        timerCompletedRef.current = true;
        logOperation({
          targetElement: `${targetPrefix}任务计时器`,
          eventType: EventTypes.TIMER_COMPLETE,
          value: { duration: NOTICE_COUNTDOWN_SECONDS, unit: 'seconds', remaining: 0 },
          time: new Date().toISOString(),
        });
        collectAnswer({ targetElement: 'timer_completed', value: 'true' });
      }

      setCanCheck(true);
      return;
    }

    const timer = window.setTimeout(() => {
      setCountdown(previous => previous - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [collectAnswer, countdown, logOperation, targetPrefix]);

  const handleCheckboxChange = () => {
    if (!canCheck) {
      const timestamp = new Date().toISOString();

      logOperation({
        targetElement: `${targetPrefix}阅读确认复选框`,
        eventType: EventTypes.CLICK_BLOCKED,
        value: {
          reason: 'countdown_not_finished',
          missing: ['timer_completed'],
          timestamp,
          remainingSeconds: countdown,
        },
        time: timestamp,
      });
      return;
    }

    const newChecked = !isChecked;
    collectAnswer({
      targetElement: 'instructions_read',
      value: newChecked ? 'true' : 'false',
    });
    logOperation({
      targetElement: `${targetPrefix}阅读确认复选框`,
      eventType: newChecked ? EventTypes.CHECKBOX_CHECK : EventTypes.CHECKBOX_UNCHECK,
      value: newChecked ? '已勾选' : '取消勾选',
      time: new Date().toISOString(),
    });
  };

  return (
    <BananaAssemblyProvider
      standardPageId="intro_notice"
      pageNumber={targetPrefix.replace(/^P/, '').replace(/_$/, '')}
      traceLogger={null}
      answers={answers}
      onCollectAnswer={() => undefined}
    >
      <div className={styles.container}>
        <div className={styles.content}>
          <div className={styles.titleSection}>
            <h1 className={styles.title}>
              8年级香蕉变黑科学探究
              <span className={styles.titleUnderline} />
            </h1>
          </div>

          <div className={styles.noticeArea}>
            <span className={styles.noticeBadge}>注意事项</span>
            {interpolatedNoticeInstance && (
              <DeclarativeContent
                instance={interpolatedNoticeInstance}
                classNames={{ body: styles.noticeBody, title: styles.noticeTitle }}
              />
            )}
          </div>

          <div className={styles.confirmationBox}>
            <div className={styles.checkboxWrapper}>
              <label className={`${styles.checkboxLabel} ${!canCheck ? styles.disabled : ''}`}>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={handleCheckboxChange}
                  className={`${styles.checkbox} ${!canCheck ? styles.checkboxPending : ''}`}
                  aria-disabled={!canCheck}
                />
                <span>我已阅读并理解上述注意事项</span>
              </label>
            </div>

            {!canCheck && (
              <div className={styles.countdownButton}>
                请仔细阅读注意事项，{countdown} 秒后可勾选确认……
              </div>
            )}
          </div>
        </div>
      </div>
    </BananaAssemblyProvider>
  );
};

export default Page01Notice;
