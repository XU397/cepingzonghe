import { useEffect, useReducer, useRef } from 'react';
import RouteReviewShell from '../sceneReview/RouteReviewShell';
import StoryDialogue from '../narrative/StoryDialogue';
import hintStyles from '../narrative/materialEntryHint.module.css';
import controlStyles from '../sceneReview/reviewControls.module.css';
import localStyles from './Scene11Demo.module.css';
import { AVATARS } from '../scene02/scene02Assets';
import clueFolder from '../assets-web/icons/clue-folder.webp';
import {
  SCENE11_CLUES,
  SCENE11_DIALOGUE,
  SCENE11_DISPLAY,
  SCENE11_HANDOFF,
  SCENE11_MEMO,
  SCENE11_OPTIONS,
  SCENE11_REACTIONS,
  SCENE11_REVIEW,
  SCENE11_RULES,
} from './scene11Content';
import {
  loadScene11Progress,
  persistScene11Progress,
  scene11Reducer,
} from './scene11State';

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 9c-2.6-2-6.4-2.6-11-2v17c4.6-.6 8.4 0 11 2 2.6-2 6.4-2.6 11-2V7c-4.6-.6-8.4 0-11 2Zm0 0v17" />
    </svg>
  );
}

function MemoCard({ tight = false }) {
  return (
    <div className={`${controlStyles.memoCard} ${tight ? controlStyles.memoCardTight : ''}`} data-scene11-memo>
      <p className={controlStyles.memoTitle}>{SCENE11_MEMO.title}</p>
      {SCENE11_MEMO.lines.map(line => (
        <p key={line.id} className={controlStyles.memoLine} data-scene11-memo-line={line.id}>{line.text}</p>
      ))}
      <p className={`${controlStyles.memoLine} ${controlStyles.memoLineTotal}`} data-scene11-memo-total>{SCENE11_MEMO.total}</p>
    </div>
  );
}

function MaterialPanel({ title, closeLabel, onClose, items, panelFlag, closeFlag }) {
  return (
    <section className={controlStyles.materialPanel} aria-label={title} {...{ [panelFlag]: true }}>
      <header className={controlStyles.materialHead}>
        <BookIcon />
        <strong>{title}</strong>
        <button
          type="button"
          className={controlStyles.materialClose}
          onClick={onClose}
          {...{ [closeFlag]: true }}
        >
          {closeLabel}
        </button>
      </header>
      <ol className={controlStyles.materialList}>
        {items.map((item, index) => (
          <li key={item}>
            <span className={controlStyles.materialIndex}>{index + 1}</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// 正式子模块嵌入模式（g4-campus-experiment 场景11 逻辑页）：embedded=true 时由
// RouteReviewShell 跳过内部 AssessmentPageFrame；onAnswerChange 上报 Q11 多选数组。
export default function Scene11Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene11Reducer, null, () => loadScene11Progress(localStorage));
  const { view, dialogueIndex, reviewIndex, selectedOptionIds, rulesOpen, cluesOpen, notice } = state;
  const contentRef = useRef(null);

  useEffect(() => {
    try {
      persistScene11Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    if (view !== 'dialogue') contentRef.current?.focus({ preventScroll: true });
  }, [view]);

  function handleToggleOption(optionId) {
    const willCheck = !selectedOptionIds.includes(optionId);
    onAnswerChange?.({
      memo_errors: willCheck
        ? [...selectedOptionIds, optionId]
        : selectedOptionIds.filter(id => id !== optionId),
    });
    onOperation?.({
      targetElement: `scene11_option_${optionId}`,
      eventType: willCheck ? 'checkbox_check' : 'checkbox_uncheck',
      value: optionId,
    });
    dispatch({ type: 'TOGGLE_OPTION', optionId });
  }

  async function handleNext() {
    if (view !== 'handoff') return;
    try {
      persistScene11Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const reaction = SCENE11_REACTIONS[selectedOptionIds.length > 0 ? 'selected' : 'no_selection'];
  const selectedOptions = SCENE11_OPTIONS.filter(option => selectedOptionIds.includes(option.id));

  return (
    <RouteReviewShell display={SCENE11_DISPLAY} pageId="g4-campus-scene11-demo" state={state} dispatch={dispatch} embedded={embedded}>
      <section className={controlStyles.narrativeView} tabIndex={-1} ref={contentRef} data-scene11-phase={view}>
        {view === 'dialogue' && (
          <div className={localStyles.openingView}>
            <StoryDialogue
              line={SCENE11_DIALOGUE[dialogueIndex]}
              index={dialogueIndex}
              total={SCENE11_DIALOGUE.length}
              onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })}
              testId="scene11"
              lastLabel="开始审核"
            />
            <MemoCard />
          </div>
        )}

        {view === 'audit' && (
          <>
            <div className={localStyles.topRow}>
              <div className={`${controlStyles.dialogueReview} ${localStyles.dialogueCell}`} aria-label="刚才的讨论" data-scene11-dialogue-review>
                {SCENE11_DIALOGUE.map(line => <p key={line.id} data-scene11-history={line.id}><strong>{line.name}</strong><span>{line.text}</span></p>)}
              </div>
              <div className={localStyles.memoCell}><MemoCard tight /></div>
            </div>

            <div className={controlStyles.taskNote} data-scene11-task>
              <span className={controlStyles.taskLabel}>{SCENE11_DISPLAY.taskLabel}</span>
              <p className={`${controlStyles.taskText} ${controlStyles.taskTextOneLine}`}>{SCENE11_DISPLAY.taskText}</p>
            </div>

            <div className={controlStyles.materialButtons}>
              <button
                type="button"
                className={`${controlStyles.materialButton} ${hintStyles.materialEntryHint} ${rulesOpen ? controlStyles.materialButtonOpen : ''}`}
                onClick={() => dispatch({ type: 'TOGGLE_RULES' })}
                aria-expanded={rulesOpen}
                data-scene11-rules-toggle
              >
                <BookIcon />
                <span>{SCENE11_DISPLAY.rulesButton}</span>
              </button>
              <button
                type="button"
                className={`${controlStyles.materialButton} ${hintStyles.materialEntryHint} ${cluesOpen ? controlStyles.materialButtonOpen : ''}`}
                onClick={() => dispatch({ type: 'TOGGLE_CLUES' })}
                aria-expanded={cluesOpen}
                data-scene11-clues-toggle
              >
                <img src={clueFolder} alt="" style={{ width: 'calc(20 * var(--u))', height: 'calc(20 * var(--u))', objectFit: 'contain' }} />
                <span>{SCENE11_DISPLAY.cluesButton}</span>
              </button>
            </div>

            <div className={`${controlStyles.optionList} ${controlStyles.optionListTight}`} aria-label={SCENE11_DISPLAY.taskText} data-scene11-options>
              {SCENE11_OPTIONS.map(option => {
                const selected = selectedOptionIds.includes(option.id);
                return (
                  <label
                    key={option.id}
                    className={`${controlStyles.option} ${selected ? controlStyles.optionSelected : ''}`}
                    data-scene11-option={option.id}
                    data-scene11-selected={selected ? 'true' : 'false'}
                  >
                    <input
                      type="checkbox"
                      name="scene11-option"
                      value={option.id}
                      checked={selected}
                      onChange={() => handleToggleOption(option.id)}
                      className={controlStyles.optionInput}
                    />
                    <span className={`${controlStyles.optionMark} ${controlStyles.optionMarkBox}`} aria-hidden="true" />
                    <span className={controlStyles.optionText}>{option.text}</span>
                  </label>
                );
              })}
            </div>

            <div className={controlStyles.nextRow}>
              <button type="button" className={controlStyles.primaryButton} onClick={() => dispatch({ type: 'SUBMIT_AUDIT' })} data-scene11-submit>
                <span>{SCENE11_DISPLAY.submit}</span>
                <ArrowIcon />
              </button>
            </div>
          </>
        )}

        {view === 'reaction' && (
          <>
            <div className={controlStyles.dialogueReview} data-scene11-selected-review>
              <p><strong>你的审核</strong><span>{selectedOptions.length > 0 ? selectedOptions.map(option => option.text).join(' ') : '本次没有勾选说法，先和伙伴逐项核对。'}</span></p>
            </div>
            <div className={controlStyles.reactionCard} data-scene11-reaction={selectedOptionIds.length > 0 ? 'selected' : 'no_selection'}>
              <span className={controlStyles.avatar}><img src={AVATARS[reaction.speakerId]} alt="" /></span>
              <div className={controlStyles.speakerBody}><p className={controlStyles.speakerName}>{reaction.name}</p><p className={controlStyles.speakerText}>{reaction.text}</p></div>
            </div>
            <div className={controlStyles.nextRow}>
              <button type="button" className={controlStyles.primaryButton} onClick={() => dispatch({ type: 'CONTINUE_REACTION' })} data-scene11-reaction-next>
                <span>{SCENE11_DISPLAY.reactionNext}</span>
                <ArrowIcon />
              </button>
            </div>
          </>
        )}

        {view === 'review' && (
          <StoryDialogue
            line={SCENE11_REVIEW[reviewIndex]}
            index={reviewIndex}
            total={SCENE11_REVIEW.length}
            onNext={() => dispatch({ type: 'ADVANCE_REVIEW' })}
            testId="scene11-review"
            lastLabel="完成复盘"
          />
        )}

        {view === 'handoff' && (
          <section className={controlStyles.handoffCard} data-scene11-handoff>
            <span className={controlStyles.handoffBadge}>{SCENE11_HANDOFF.badge}</span>
            <h2>{SCENE11_HANDOFF.title}</h2>
            <p>{SCENE11_HANDOFF.text}</p>
            <button type="button" className={controlStyles.primaryButton} onClick={handleNext} data-scene11-next><span>{SCENE11_HANDOFF.next}</span><ArrowIcon /></button>
          </section>
        )}

        {view === 'audit' && rulesOpen && (
          <MaterialPanel
            title={SCENE11_DISPLAY.rulesTitle}
            closeLabel={SCENE11_DISPLAY.rulesClose}
            onClose={() => dispatch({ type: 'TOGGLE_RULES' })}
            items={SCENE11_RULES}
            panelFlag="data-scene11-rules-panel"
            closeFlag="data-scene11-rules-close"
          />
        )}

        {view === 'audit' && cluesOpen && (
          <MaterialPanel
            title={SCENE11_DISPLAY.cluesTitle}
            closeLabel={SCENE11_DISPLAY.cluesClose}
            onClose={() => dispatch({ type: 'TOGGLE_CLUES' })}
            items={SCENE11_CLUES}
            panelFlag="data-scene11-clues-panel"
            closeFlag="data-scene11-clues-close"
          />
        )}

        {notice === 'storageUnavailable' && (
          <p role="alert" className={controlStyles.notice} data-scene11-notice>{SCENE11_DISPLAY.storageUnavailable}</p>
        )}
      </section>
    </RouteReviewShell>
  );
}
