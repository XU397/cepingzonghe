import React, { useEffect, useReducer, useRef } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import StoryCharacter from '../narrative/StoryCharacter';
import useNarrativeLinePlayback from '../narrative/useNarrativeLinePlayback';
import { BACKGROUND } from '../scene02/scene02Assets';
import styles from './Scene1Demo.module.css';
import {
  SCENE1_DIALOGUE,
  SCENE1_DISPLAY,
  SCENE1_OPTIONS,
  SCENE1_REACTIONS,
  SCENE1_TASK,
} from './scene01Content';
import {
  loadScene1Progress,
  persistScene1Progress,
  scene01Reducer,
} from './scene01State';

function SchoolIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M7 21 24 8l17 13M11 19v22h26V19M18 41V29h12v12M4 41h40M24 8V3m0 1h12l-3 4 3 4H24" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 32 40" aria-hidden="true">
      <path d="M16 38S3 23.6 3 15.5a13 13 0 1 1 26 0C29 23.6 16 38 16 38Z" />
      <circle cx="16" cy="15" r="5" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
    </svg>
  );
}

// 正式子模块嵌入模式（g4-campus-experiment 场景1 逻辑页）：
// - embedded=true 时不渲染内部 AssessmentPageFrame，直接渲染舞台根容器；
// - onAnswerChange/onOperation 为可选答案与操作上报钩子；
// - onNext 返回 false（提交失败）时停留在任务揭示页等待重试。
// 未传可选 props 时，独立 DEMO 行为与原来完全一致。
export default function Scene1Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene01Reducer, null, () => loadScene1Progress(localStorage));
  const { view, dialogueIndex, selectedOptionId, notice } = state;
  const titleRef = useRef(null);
  const choiceRef = useRef(null);
  const reactionRef = useRef(null);
  const taskRef = useRef(null);
  const currentLine = SCENE1_DIALOGUE[dialogueIndex];
  const playback = useNarrativeLinePlayback(currentLine);
  const selectedOption = SCENE1_OPTIONS.find(option => option.id === selectedOptionId);
  const reaction = selectedOptionId ? SCENE1_REACTIONS[selectedOptionId] : null;
  const activeSpeakerId = view === 'dialogue'
    ? currentLine.speakerId
    : view === 'choice'
      ? 'captain'
      : view === 'reaction'
        ? reaction?.speakerId
        : null;

  useEffect(() => {
    try {
      persistScene1Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const target = { choice: choiceRef, reaction: reactionRef, task: taskRef }[view]?.current;
    target?.focus({ preventScroll: true });
  }, [view]);

  function handleDialogueNext() {
    if (view !== 'dialogue') return;
    if (!playback.complete) {
      playback.finish();
      return;
    }
    dispatch({ type: 'ADVANCE_DIALOGUE' });
  }

  function handleRespond() {
    if (selectedOptionId === null) {
      dispatch({ type: 'MISSING_SELECTION' });
      choiceRef.current?.focus({ preventScroll: true });
      return;
    }
    dispatch({ type: 'SUBMIT_RESPONSE' });
  }

  function handleSelectOption(optionId) {
    onAnswerChange?.({ captain_action: optionId });
    onOperation?.({
      targetElement: 'scene1_captain_action',
      eventType: 'radio_select',
      value: optionId,
    });
    dispatch({ type: 'SELECT_OPTION', optionId });
  }

  async function handleNext() {
    // 任务揭示后的主动继续才进入场景2；确认写入失败时保留当前画面与选择。
    if (view !== 'task') return;
    try {
      persistScene1Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
      return;
    }
    const result = await onNext?.(selectedOptionId);
    if (result === false) return;
  }

  const sceneContent = (
      <div className={styles.scene}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }} data-scene1-phase={view}>
          <div className={styles.stageVeil} aria-hidden="true" />
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE1_DISPLAY.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE1_DISPLAY.location}</span></div>
          </header>

          <div className={styles.introHead}>
            <span className={styles.sceneBadge}>{SCENE1_DISPLAY.sceneLabel}</span>
            <h1 className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE1_DISPLAY.title}</h1>
          </div>

          <div className={styles.cast} aria-label="你和小明、小丽在校门口会合">
            <StoryCharacter role="xiaoming" name="小明" active={activeSpeakerId === 'xiaoming'} className={styles.person_xiaoming} testId="scene1" />
            <StoryCharacter role="captain" name="你 · 队长" active={activeSpeakerId === 'captain'} className={styles.person_captain} testId="scene1" />
            <StoryCharacter role="xiaoli" name="小丽" active={activeSpeakerId === 'xiaoli'} className={styles.person_xiaoli} testId="scene1" />
          </div>

          {view === 'dialogue' && (
            <section className={styles.dialoguePanel} aria-label="会合对白" data-scene1-dialogue>
              <div className={styles.dialogueMeta}>
                <span className={`${styles.speakerBadge} ${styles[`speaker_${currentLine.speakerId}`]}`}>{currentLine.speaker}</span>
                <span className={styles.dialogueProgress} aria-label={`对话进度，第 ${dialogueIndex + 1} 句，共 ${SCENE1_DIALOGUE.length} 句`}>
                  {String(dialogueIndex + 1).padStart(2, '0')} / {String(SCENE1_DIALOGUE.length).padStart(2, '0')}
                </span>
              </div>
              <p className={styles.dialogueText}>
                <span className={styles.srOnly}>{currentLine.text}</span>
                <span aria-hidden="true">
                  {playback.visibleText}
                  {!playback.complete && <span className={styles.typeCaret} />}
                </span>
              </p>
              <button
                type="button"
                className={styles.dialogueNext}
                onClick={handleDialogueNext}
                data-scene1-dialogue-next
                data-complete={playback.complete ? 'true' : 'false'}
              >
                <span>{playback.complete ? (dialogueIndex === SCENE1_DIALOGUE.length - 1 ? '作出回应' : '继续') : '显示完整'}</span>
                <ArrowIcon />
              </button>
            </section>
          )}

          {view === 'choice' && (
            <section className={styles.responsePanel} aria-label={SCENE1_DISPLAY.responseHeading} tabIndex={-1} ref={choiceRef}>
              <span className={styles.responseHeading}>{SCENE1_DISPLAY.responseHeading}</span>
              <p className={styles.choicePrompt}>“那我们接下来先做什么？”</p>
              <p className={styles.choiceHint}>{SCENE1_DISPLAY.responseHint}</p>

              <div className={styles.options} role="radiogroup" aria-label={SCENE1_DISPLAY.responseHeading}>
                {SCENE1_OPTIONS.map(option => (
                  <label
                    key={option.id}
                    className={`${styles.option} ${selectedOptionId === option.id ? styles.optionSelected : ''}`}
                    data-scene1-option={option.id}
                    data-scene1-selected={selectedOptionId === option.id ? 'true' : 'false'}
                  >
                    <input
                      type="radio"
                      name="scene1-first-choice"
                      value={option.id}
                      checked={selectedOptionId === option.id}
                      onChange={() => handleSelectOption(option.id)}
                      className={styles.optionInput}
                    />
                    <span className={styles.optionRadio} aria-hidden="true" />
                    <span className={styles.optionText}>{option.text}</span>
                  </label>
                ))}
              </div>

              <div className={styles.nextRow}>
                <button type="button" className={styles.nextButton} onClick={handleRespond} data-scene1-respond>
                  <span>{SCENE1_DISPLAY.respond}</span>
                  <ArrowIcon />
                </button>
              </div>
            </section>
          )}

          {view === 'reaction' && selectedOption && reaction && (
            <section className={styles.reactionPanel} aria-label="伙伴回应" tabIndex={-1} ref={reactionRef} data-scene1-reaction>
              <p className={styles.replyHistory}><strong>你</strong><span>{selectedOption.text}</span></p>
              <div className={styles.reactionCurrent}>
                <span className={`${styles.speakerBadge} ${styles[`speaker_${reaction.speakerId}`]}`}>{reaction.speaker}</span>
                <p>{reaction.text}</p>
              </div>
              <button type="button" className={styles.dialogueNext} onClick={() => dispatch({ type: 'SHOW_TASK' })} data-scene1-reaction-next>
                <span>{SCENE1_DISPLAY.reactionNext}</span>
                <ArrowIcon />
              </button>
            </section>
          )}

          {view === 'task' && (
            <section className={styles.taskPanel} aria-labelledby="scene1-task-title" tabIndex={-1} ref={taskRef} data-scene1-task>
              <span className={styles.taskBadge}>{SCENE1_TASK.badge}</span>
              <h2 id="scene1-task-title">{SCENE1_TASK.title}</h2>
              <p className={styles.taskNote}>{SCENE1_TASK.note}</p>
              <ol className={styles.taskSteps}>
                {SCENE1_TASK.steps.map((step, index) => (
                  <li key={step}>
                    <span className={styles.taskNumber}>{index + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <button type="button" className={styles.nextButton} onClick={handleNext} data-scene1-next>
                <span>{SCENE1_DISPLAY.next}</span>
                <ArrowIcon />
              </button>
            </section>
          )}

          {notice === 'missingSelection' && (
            <p role="alert" className={styles.noticeBar} data-scene1-notice>{SCENE1_DISPLAY.noticeMissingSelection}</p>
          )}
          {notice === 'storageUnavailable' && (
            <p role="alert" className={styles.noticeBar} data-scene1-storage-notice>{SCENE1_DISPLAY.storageUnavailable}</p>
          )}
        </div>
      </div>
  );

  if (embedded) {
    return sceneContent;
  }

  return (
    <AssessmentPageFrame
      className={frameStyles.frame}
      bodyClassName={styles.frameBody}
      navigationMode="hidden"
      showNavigation={false}
      showTimer={false}
      hideNextButton
      autoRecordLifecycle={false}
      showErrorTray={false}
      pageId="g4-campus-scene01-demo"
    >
      {sceneContent}
    </AssessmentPageFrame>
  );
}
