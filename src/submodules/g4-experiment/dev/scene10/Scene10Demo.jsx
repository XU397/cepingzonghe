import { useEffect, useReducer, useRef } from 'react';
import RouteReviewShell from '../sceneReview/RouteReviewShell';
import StoryDialogue from '../narrative/StoryDialogue';
import controlStyles from '../sceneReview/reviewControls.module.css';
import { AVATARS } from '../scene02/scene02Assets';
import { SCENE10_DIALOGUE, SCENE10_DISPLAY, SCENE10_HANDOFF, SCENE10_OPTIONS, SCENE10_REACTIONS } from './scene10Content';
import {
  loadScene10Progress,
  persistScene10Progress,
  scene10Reducer,
} from './scene10State';

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
    </svg>
  );
}

// 正式子模块嵌入模式（g4-campus-experiment 场景10 逻辑页）：embedded=true 时由
// RouteReviewShell 跳过内部 AssessmentPageFrame；onAnswerChange 上报 Q10 单选。
export default function Scene10Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene10Reducer, null, () => loadScene10Progress(localStorage));
  const { view, dialogueIndex, selectedOptionId, notice } = state;
  const contentRef = useRef(null);

  useEffect(() => {
    try {
      persistScene10Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    if (view !== 'dialogue') contentRef.current?.focus({ preventScroll: true });
  }, [view]);

  function handleSelectOption(optionId) {
    onAnswerChange?.({ route1_proposal_reply: optionId });
    onOperation?.({
      targetElement: 'scene10_route1_proposal_reply',
      eventType: 'radio_select',
      value: optionId,
    });
    dispatch({ type: 'SELECT_OPTION', optionId });
  }

  async function handleNext() {
    try {
      persistScene10Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const selectedOption = SCENE10_OPTIONS.find(option => option.id === selectedOptionId);
  const reaction = SCENE10_REACTIONS[selectedOptionId ?? 'no_selection'];

  return (
    <RouteReviewShell display={SCENE10_DISPLAY} pageId="g4-campus-scene10-demo" state={state} dispatch={dispatch} embedded={embedded}>
      <section className={controlStyles.narrativeView} tabIndex={-1} ref={contentRef} data-scene10-phase={view}>
        {view === 'dialogue' && <StoryDialogue line={SCENE10_DIALOGUE[dialogueIndex]} index={dialogueIndex} total={SCENE10_DIALOGUE.length} onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })} testId="scene10" lastLabel="开始回应" />}

        {view === 'choice' && (
          <>
            <div className={controlStyles.dialogueReview} aria-label="刚才的讨论" data-scene10-dialogue-review>
              {SCENE10_DIALOGUE.map(line => <p key={line.id} data-scene10-history={line.id}><strong>{line.name}</strong><span>{line.text}</span></p>)}
            </div>
            <div className={controlStyles.taskNote} data-scene10-task>
              <span className={controlStyles.taskLabel}>{SCENE10_DISPLAY.taskLabel}</span>
              <p className={controlStyles.taskText}>{SCENE10_DISPLAY.taskText}</p>
            </div>
            <div className={controlStyles.optionList} role="radiogroup" aria-label={SCENE10_DISPLAY.taskText} data-scene10-choice>
              {SCENE10_OPTIONS.map(option => {
                const selected = selectedOptionId === option.id;
                return (
                  <label key={option.id} className={`${controlStyles.option} ${selected ? controlStyles.optionSelected : ''}`} data-scene10-option={option.id} data-scene10-selected={selected ? 'true' : 'false'}>
                    <input type="radio" name="scene10-option" value={option.id} checked={selected} onChange={() => handleSelectOption(option.id)} className={controlStyles.optionInput} />
                    <span className={controlStyles.optionMark} aria-hidden="true" />
                    <span className={controlStyles.optionText}>{option.text}</span>
                  </label>
                );
              })}
            </div>
            <div className={controlStyles.nextRow}>
              <button type="button" className={controlStyles.primaryButton} onClick={() => dispatch({ type: 'CONFIRM_RESPONSE' })} data-scene10-respond><span>{SCENE10_DISPLAY.respond}</span><ArrowIcon /></button>
            </div>
          </>
        )}

        {view === 'reaction' && (
          <>
            <div className={controlStyles.dialogueReview} data-scene10-selected-review>
              <p><strong>你的回应</strong><span>{selectedOption?.text ?? '还没有选择，先听听伙伴怎么想。'}</span></p>
            </div>
            <div className={controlStyles.reactionCard} data-scene10-reaction={selectedOptionId ?? 'no_selection'}>
              <span className={controlStyles.avatar}><img src={AVATARS[reaction.speakerId]} alt="" /></span>
              <div className={controlStyles.speakerBody}><p className={controlStyles.speakerName}>{reaction.name}</p><p className={controlStyles.speakerText}>{reaction.text}</p></div>
            </div>
            <div className={controlStyles.nextRow}>
              <button type="button" className={controlStyles.primaryButton} onClick={() => dispatch({ type: 'CONTINUE_REACTION' })} data-scene10-reaction-next><span>{SCENE10_DISPLAY.reactionNext}</span><ArrowIcon /></button>
            </div>
          </>
        )}

        {view === 'handoff' && (
          <section className={controlStyles.handoffCard} data-scene10-handoff>
            <span className={controlStyles.handoffBadge}>{SCENE10_HANDOFF.badge}</span>
            <h2>{SCENE10_HANDOFF.title}</h2>
            <p>{SCENE10_HANDOFF.text}</p>
            <button type="button" className={controlStyles.primaryButton} onClick={handleNext} data-scene10-next><span>{SCENE10_HANDOFF.next}</span><ArrowIcon /></button>
          </section>
        )}

        {notice === 'storageUnavailable' && <p role="alert" className={controlStyles.notice} data-scene10-notice>{SCENE10_DISPLAY.storageUnavailable}</p>}
      </section>
    </RouteReviewShell>
  );
}
