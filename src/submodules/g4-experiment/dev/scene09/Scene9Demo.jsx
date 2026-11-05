import { useEffect, useReducer, useRef } from 'react';
import RouteReviewShell from '../sceneReview/RouteReviewShell';
import StoryDialogue from '../narrative/StoryDialogue';
import controlStyles from '../sceneReview/reviewControls.module.css';
import { AVATARS } from '../scene02/scene02Assets';
import { SCENE9_DIALOGUE, SCENE9_DISPLAY, SCENE9_HANDOFF, SCENE9_OPTIONS, SCENE9_REACTIONS } from './scene09Content';
import {
  loadScene9Progress,
  persistScene9Progress,
  scene09Reducer,
} from './scene09State';

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
    </svg>
  );
}

// 正式子模块嵌入模式（g4-campus-experiment 场景9 逻辑页）：embedded=true 时由
// RouteReviewShell 跳过内部 AssessmentPageFrame；onAnswerChange 上报 Q9 单选。
export default function Scene9Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene09Reducer, null, () => loadScene9Progress(localStorage));
  const { view, dialogueIndex, selectedOptionId, notice } = state;
  const contentRef = useRef(null);

  useEffect(() => {
    try {
      persistScene9Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    if (view !== 'dialogue') contentRef.current?.focus({ preventScroll: true });
  }, [view]);

  function handleSelectOption(optionId) {
    onAnswerChange?.({ contingency_choice: optionId });
    onOperation?.({
      targetElement: 'scene9_contingency_choice',
      eventType: 'radio_select',
      value: optionId,
    });
    dispatch({ type: 'SELECT_OPTION', optionId });
  }

  async function handleNext() {
    try {
      persistScene9Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const selectedOption = SCENE9_OPTIONS.find(option => option.id === selectedOptionId);
  const reaction = SCENE9_REACTIONS[selectedOptionId ?? 'no_selection'];

  return (
    <RouteReviewShell display={SCENE9_DISPLAY} pageId="g4-campus-scene09-demo" state={state} dispatch={dispatch} embedded={embedded}>
      <section className={controlStyles.narrativeView} tabIndex={-1} ref={contentRef} data-scene9-phase={view}>
        {view === 'dialogue' && <StoryDialogue line={SCENE9_DIALOGUE[dialogueIndex]} index={dialogueIndex} total={SCENE9_DIALOGUE.length} onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })} testId="scene9" lastLabel="开始回应" />}

        {view === 'choice' && (
          <>
            <div className={controlStyles.dialogueReview} aria-label="刚才的讨论" data-scene9-dialogue-review>
              {SCENE9_DIALOGUE.map(line => <p key={line.id} data-scene9-history={line.id}><strong>{line.name}</strong><span>{line.text}</span></p>)}
            </div>
            <div className={controlStyles.taskNote} data-scene9-task>
              <span className={controlStyles.taskLabel}>{SCENE9_DISPLAY.taskLabel}</span>
              <p className={controlStyles.taskText}>{SCENE9_DISPLAY.taskText}</p>
            </div>
            <div className={controlStyles.optionList} role="radiogroup" aria-label={SCENE9_DISPLAY.taskText} data-scene9-choice>
              {SCENE9_OPTIONS.map(option => {
                const selected = selectedOptionId === option.id;
                return (
                  <label key={option.id} className={`${controlStyles.option} ${selected ? controlStyles.optionSelected : ''}`} data-scene9-option={option.id} data-scene9-selected={selected ? 'true' : 'false'}>
                    <input type="radio" name="scene9-option" value={option.id} checked={selected} onChange={() => handleSelectOption(option.id)} className={controlStyles.optionInput} />
                    <span className={controlStyles.optionMark} aria-hidden="true" />
                    <span className={controlStyles.optionText}>{option.text}</span>
                  </label>
                );
              })}
            </div>
            <div className={controlStyles.nextRow}>
              <button type="button" className={controlStyles.primaryButton} onClick={() => dispatch({ type: 'CONFIRM_RESPONSE' })} data-scene9-respond><span>{SCENE9_DISPLAY.respond}</span><ArrowIcon /></button>
            </div>
          </>
        )}

        {view === 'reaction' && (
          <>
            <div className={controlStyles.dialogueReview} data-scene9-selected-review>
              <p><strong>你的回应</strong><span>{selectedOption?.text ?? '还没有选择，先听听伙伴怎么想。'}</span></p>
            </div>
            <div className={controlStyles.reactionCard} data-scene9-reaction={selectedOptionId ?? 'no_selection'}>
              <span className={controlStyles.avatar}><img src={AVATARS[reaction.speakerId]} alt="" /></span>
              <div className={controlStyles.speakerBody}><p className={controlStyles.speakerName}>{reaction.name}</p><p className={controlStyles.speakerText}>{reaction.text}</p></div>
            </div>
            <div className={controlStyles.nextRow}>
              <button type="button" className={controlStyles.primaryButton} onClick={() => dispatch({ type: 'CONTINUE_REACTION' })} data-scene9-reaction-next><span>{SCENE9_DISPLAY.reactionNext}</span><ArrowIcon /></button>
            </div>
          </>
        )}

        {view === 'handoff' && (
          <section className={controlStyles.handoffCard} data-scene9-handoff>
            <span className={controlStyles.handoffBadge}>{SCENE9_HANDOFF.badge}</span>
            <h2>{SCENE9_HANDOFF.title}</h2>
            <p>{SCENE9_HANDOFF.text}</p>
            <button type="button" className={controlStyles.primaryButton} onClick={handleNext} data-scene9-next><span>{SCENE9_HANDOFF.next}</span><ArrowIcon /></button>
          </section>
        )}

        {notice === 'storageUnavailable' && <p role="alert" className={controlStyles.notice} data-scene9-notice>{SCENE9_DISPLAY.storageUnavailable}</p>}
      </section>
    </RouteReviewShell>
  );
}
