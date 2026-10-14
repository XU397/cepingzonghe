import React, { useEffect, useRef, useState } from 'react';
import EventTypes from '@shared/services/submission/eventTypes.js';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import styles from '../styles/Page01Notice.module.css';
import {
  DeclarationInstructionText,
  useHoneyDeclarationInstance,
} from '../declarative/HoneyAssemblyPage';

/**
 * HCI-CP-06 迁移：注意事项四条正文唯一源自任务声明（intro_notice 的
 * 4 个 content 实例），高亮片段经 highlightTerms 呈现；{taskDurationMinutes}
 * 占位符渲染时从 options.timers.task 派生插值（不写死分钟数）。
 * 倒计时/复选框/阻断提示为蜂蜜原实现（legacy 页，无 L2 logger）。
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
  } = useG7HoneyViscosityContext();
  const targetPrefix = getPagePrefix();
  const noticeItem1 = useHoneyDeclarationInstance('intro_notice', 'inst_notice_item_1');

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

  const noticeHighlightTerms = [
    { term: '蜂蜜黏度', className: styles.highlight },
    { term: `${taskDurationMinutes} 分钟`, className: styles.highlight },
    { term: '不要在准备不足时提前进入下一页', className: styles.highlightRed },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.titleSection}>
          <h1 className={styles.title}>
            {noticeItem1?.content?.title || '7年级蜂蜜黏度科学探究'}
            <span className={styles.titleUnderline} />
          </h1>
        </div>

        <div className={styles.noticeArea}>
          <span className={styles.noticeBadge}>注意事项</span>
          <ul className={styles.noticeList}>
            {['notice_item_1', 'notice_item_2', 'notice_item_3', 'notice_item_4'].map(fieldId => (
              <li key={fieldId}>
                <DeclarationInstructionText
                  standardPageId="intro_notice"
                  fieldId={fieldId}
                  interpolations={{ taskDurationMinutes }}
                  highlightTerms={noticeHighlightTerms}
                />
              </li>
            ))}
          </ul>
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
  );
};

export default Page01Notice;
