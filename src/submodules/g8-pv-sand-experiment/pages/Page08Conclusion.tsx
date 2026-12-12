import { WindChart } from '../WindChart';
import { QUESTION_TEXT_MAP } from '../mapping';
import React, { useState, useEffect, useRef } from 'react';
import { usePvSandContext } from '../context/PvSandContext';
import EventTypes from '@shared/services/submission/eventTypes.js';
import styles from '../styles/Page08Conclusion.module.css';

const Page08Conclusion: React.FC = () => {
  const {
    logOperation,
    setPageStartTime,
    collectAnswer,
    answers,
    getPagePrefix
  } = usePvSandContext();

  const targetPrefix = getPagePrefix();
  const q4aTarget = `${targetPrefix}Q4a_光伏板有效性`;
  const q4bTarget = `${targetPrefix}Q4b_结论理由`;

  const [selectedOption, setSelectedOption] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [showError, setShowError] = useState(false);
  const pageInitializedRef = useRef(false);

  // Initialize from saved answers
  useEffect(() => {
    const savedOption = answers['selectedOption'];
    if (savedOption && typeof savedOption === 'string') {
      setSelectedOption(savedOption);
    }
    const savedReason = answers['reason'];
    if (savedReason && typeof savedReason === 'string') {
      setReason(savedReason);
    }
  }, []);

  // Listen for validation errors from frame
  useEffect(() => {
    const handleValidationError = () => {
      setShowError(true);
      logOperation({
        targetElement: `${targetPrefix}下一页按钮`,
        eventType: EventTypes.CLICK_BLOCKED,
        value: {
          reason: 'conclusion_incomplete',
          missing: ['Q4a_光伏板有效性', 'Q4b_结论理由'],
          timestamp: new Date().toISOString(),
        },
        time: new Date().toISOString(),
      });
      // Auto-hide error after 3 seconds
      setTimeout(() => setShowError(false), 3000);
    };

    window.addEventListener('pv-sand-validation-error', handleValidationError);
    return () => {
      window.removeEventListener('pv-sand-validation-error', handleValidationError);
    };
  }, [targetPrefix, logOperation]);

  useEffect(() => {
    if (pageInitializedRef.current) {
      return;
    }
    pageInitializedRef.current = true;

    const startTime = new Date();
    setPageStartTime(startTime);
  }, [setPageStartTime]);

  const handleOptionChange = (option: string) => {
    setSelectedOption(option);

    collectAnswer({
      targetElement: 'selectedOption',
      value: option
    });

    // 格式化为规范的选项格式
    const formattedValue = option === '是' ? 'A. 是' : 'B. 否';
    logOperation({
      targetElement: q4aTarget,
      eventType: EventTypes.RADIO_SELECT,
      value: formattedValue,
      time: new Date().toISOString()
    });
  };

  const handleReasonChange = (value: string) => {
    const prev = reason;
    setReason(value);

    collectAnswer({
      targetElement: 'reason',
      value: value
    });

    const isDelete = value.length < prev.length;
    const eventType = isDelete ? EventTypes.INPUT_DELETE : EventTypes.INPUT_CHANGE;
    const normalizedValue = isDelete
      ? {
          action: 'delete',
          prevLength: prev.length,
          nextLength: value.length,
        }
      : {
          prev,
          next: value,
        };

    logOperation({
      targetElement: q4bTarget,
      eventType,
      value: normalizedValue,
      time: new Date().toISOString()
    });
  };

  const handleReasonFocus = () => {
    logOperation({
      targetElement: q4bTarget,
      eventType: EventTypes.INPUT_FOCUS,
      value: reason ?? '',
      time: new Date().toISOString(),
    });
  };

  const handleReasonBlur = () => {
    logOperation({
      targetElement: q4bTarget,
      eventType: EventTypes.INPUT_BLUR,
      value: reason ?? '',
      time: new Date().toISOString()
    });
  };

  const isValid = !!selectedOption && reason.length >= 10;

  return (
    <div className={styles.container}>
      <div className={styles.mainContent}>
        <h1 className={styles.title}>光伏治沙</h1>

        <div className={styles.contentWrapper}>
          <div className={styles.leftSection}>
            <div className={styles.questionBox}>
              <p className={styles.questionTitle}>
                {QUESTION_TEXT_MAP.Q4a}
              </p>

              <div className={styles.options}>
                <label className={styles.optionItem}>
                  <input
                    type="radio"
                    name="conclusion"
                    value="是"
                    checked={selectedOption === '是'}
                    onChange={() => handleOptionChange('是')}
                  />
                  <span className={styles.optionText}>是</span>
                </label>
                <label className={styles.optionItem}>
                  <input
                    type="radio"
                    name="conclusion"
                    value="否"
                    checked={selectedOption === '否'}
                    onChange={() => handleOptionChange('否')}
                  />
                  <span className={styles.optionText}>否</span>
                </label>
              </div>

              <p className={styles.reasonLabel}>{QUESTION_TEXT_MAP.Q4b}</p>

              <textarea
                className={styles.reasonInput}
                value={reason}
                onChange={(e) => handleReasonChange(e.target.value)}
                onFocus={handleReasonFocus}
                onBlur={handleReasonBlur}
                placeholder="请输入您的理由..."
                rows={4}
              />
              <div style={{ textAlign: 'right', fontSize: '12px', color: isValid ? 'green' : 'red', marginTop: '5px' }}>
                {reason.length}/10 字符
              </div>

              {showError && (
                <div className={styles.errorMessage}>
                  请选择结论并填写至少 10 个字符的理由
                </div>
              )}
            </div>
          </div>

          <div className={styles.rightSection}>
            <div className={styles.chartContainer}>
              <WindChart />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page08Conclusion;
