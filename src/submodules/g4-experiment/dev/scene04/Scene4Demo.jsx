import React, { useEffect, useReducer, useRef } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import CampusMap3DCanvas from '../campus/CampusMap3DCanvas';
import StoryCharacter from '../narrative/StoryCharacter';
import StoryDialogue from '../narrative/StoryDialogue';
import hintStyles from '../narrative/materialEntryHint.module.css';
import { AVATARS, BACKGROUND } from '../scene02/scene02Assets';
import clueFolder from '../assets-web/icons/clue-folder.webp';
import styles from './Scene4Demo.module.css';
import {
  SCENE4_CLUES,
  SCENE4_DISPLAY,
  SCENE4_DIALOGUE,
  SCENE4_HANDOFF,
  SCENE4_OPTIONS,
  SCENE4_REACTIONS,
} from './scene04Content';
import {
  SCENE4_ZOOM_STEP,
  loadScene4Progress,
  persistScene4Progress,
  scene04Reducer,
} from './scene04State';

function SchoolIcon() {
  return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 21 24 8l17 13M11 19v22h26V19M18 41V29h12v12M4 41h40M24 8V3m0 1h12l-3 4 3 4H24" /></svg>;
}
function PinIcon() {
  return <svg viewBox="0 0 32 40" aria-hidden="true"><path d="M16 38S3 23.6 3 15.5a13 13 0 1 1 26 0C29 23.6 16 38 16 38Z" /><circle cx="16" cy="15" r="5" /></svg>;
}
function ChevronIcon() {
  return <svg viewBox="0 0 16 24" aria-hidden="true"><path d="m4 4 8 8-8 8" /></svg>;
}
function CloseIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>;
}
function ArrowIcon() {
  return <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12h32M24 2l11 10-11 10" /></svg>;
}
function RotateLeftIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.34-5.66M4 3v4h4" /></svg>;
}
function RotateRightIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 0-2.34-5.66M20 3v4h-4" /></svg>;
}
function ResetIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 0-2.34-5.66M20 3v4h-4" /></svg>;
}
function PlusIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
}
function MinusIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>;
}

const CAST = [
  { id: 'xiaoming', name: '小明', className: 'castXiaoming' },
  { id: 'captain', name: '你·队长', className: 'castCaptain' },
  { id: 'xiaoli', name: '小丽', className: 'castXiaoli' },
];

// 正式子模块嵌入模式（g4-campus-experiment 场景4 逻辑页）：embedded=true 时不渲染
// 内部 AssessmentPageFrame；onAnswerChange 上报 Q4 单选；onNext 返回 false 时停留。
export default function Scene4Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene04Reducer, null, () => loadScene4Progress(localStorage));
  const { view, dialogueIndex, cluesOpen, selectedOptionId, rotation, elevation, zoom, notice } = state;
  const titleRef = useRef(null);
  const contentRef = useRef(null);
  const currentLine = SCENE4_DIALOGUE[dialogueIndex];
  const selectedOption = SCENE4_OPTIONS.find(option => option.id === selectedOptionId);
  const reaction = SCENE4_REACTIONS[selectedOptionId ?? 'no_selection'];
  const activeSpeakerId = view === 'dialogue' ? currentLine.speakerId : view === 'reaction' ? reaction.speakerId : null;

  useEffect(() => {
    try {
      persistScene4Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (view !== 'dialogue') contentRef.current?.focus({ preventScroll: true });
  }, [view]);

  function handleSelectOption(optionId) {
    onAnswerChange?.({ understanding_choice: optionId });
    onOperation?.({
      targetElement: 'scene4_understanding_choice',
      eventType: 'radio_select',
      value: optionId,
    });
    dispatch({ type: 'SELECT_OPTION', optionId });
  }

  async function handleNext() {
    try {
      persistScene4Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const traversal = { currentId: 'gate', path: ['gate'], edgeKeys: [] };

  const sceneContent = (
      <div className={styles.scene} data-scene4-phase={view}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE4_DISPLAY.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE4_DISPLAY.location}</span></div>
          </header>

          <div className={styles.headRow}>
            <div className={styles.heading}>
              <div className={styles.headingInline}>
                <span className={styles.sceneBadge}>{SCENE4_DISPLAY.sceneLabel}</span>
                <h1 className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE4_DISPLAY.title}</h1>
              </div>
              <p className={styles.lead}>{SCENE4_DISPLAY.lead}</p>
            </div>
            <button type="button" className={`${styles.clueTrigger} ${hintStyles.materialEntryHint}`} onClick={() => dispatch({ type: 'TOGGLE_CLUES' })} aria-expanded={cluesOpen} data-scene4-clue-trigger>
              <img className={styles.clueTriggerIcon} src={clueFolder} alt="" /><span>{SCENE4_DISPLAY.clueTrigger}</span><ChevronIcon />
            </button>
          </div>

          {cluesOpen && (
            <section className={styles.cluesPanel} aria-label={SCENE4_DISPLAY.clueTitle} data-scene4-clues-panel>
              <header className={styles.cluesHead}>
                <img className={styles.cluesHeadIcon} src={clueFolder} alt="" /><strong>{SCENE4_DISPLAY.clueTitle}</strong>
                <button type="button" className={styles.layerClose} onClick={() => dispatch({ type: 'TOGGLE_CLUES' })} aria-label={SCENE4_DISPLAY.clueClose} data-scene4-clues-close><CloseIcon /></button>
              </header>
              <ul className={styles.cluesList}>{SCENE4_CLUES.map(clue => <li key={clue.id}><img className={styles.clueAvatar} src={AVATARS.captain} alt="" /><span>{clue.text}</span></li>)}</ul>
            </section>
          )}

          <div className={styles.characters}>
            {CAST.map(member => <StoryCharacter key={member.id} role={member.id} name={member.name} active={activeSpeakerId === member.id} className={`${styles.castMember} ${styles[member.className]}`} testId="scene4" />)}
          </div>

          <div className={styles.panel}>
            <section className={styles.leftCol} aria-label="对白与我的任务">
              {view === 'dialogue' && (
                <StoryDialogue line={currentLine} index={dialogueIndex} total={SCENE4_DIALOGUE.length} onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })} testId="scene4" lastLabel="作出回应" />
              )}

              {view === 'choice' && (
                <section className={styles.taskView} aria-label={SCENE4_DISPLAY.taskText} tabIndex={-1} ref={contentRef} data-scene4-choice>
                  <div className={styles.dialogueReview} aria-label="刚才的讨论" data-scene4-dialogue-review>
                    {SCENE4_DIALOGUE.map(line => <p key={line.id} data-scene4-history={line.id}><strong>{line.name}</strong><span>{line.text}</span></p>)}
                  </div>
                  <div className={styles.taskBlock}><span className={styles.taskLabel}>{SCENE4_DISPLAY.taskLabel}</span><p className={styles.taskText}>{SCENE4_DISPLAY.taskText}</p></div>
                  <div className={styles.options} role="radiogroup" aria-label={SCENE4_DISPLAY.taskText}>
                    {SCENE4_OPTIONS.map(option => (
                      <label key={option.id} className={`${styles.option} ${selectedOptionId === option.id ? styles.optionSelected : ''}`} data-scene4-option={option.id} data-scene4-selected={selectedOptionId === option.id ? 'true' : 'false'}>
                        <input type="radio" name="scene4-understanding" value={option.id} checked={selectedOptionId === option.id} onChange={() => handleSelectOption(option.id)} className={styles.optionInput} />
                        <span className={styles.optionRadio} aria-hidden="true" /><span className={styles.optionText}>{option.text}</span>
                      </label>
                    ))}
                  </div>
                  <div className={styles.actionRow}><button type="button" className={styles.nextButton} onClick={() => dispatch({ type: 'CONFIRM_RESPONSE' })} data-scene4-respond><span>{SCENE4_DISPLAY.respond}</span><ArrowIcon /></button></div>
                </section>
              )}

              {view === 'reaction' && (
                <section className={styles.reactionCard} tabIndex={-1} ref={contentRef} data-scene4-reaction>
                  {selectedOption && <p className={styles.replyHistory}><strong>你</strong><span>{selectedOption.text}</span></p>}
                  <div className={styles.reactionSpeaker}><img src={AVATARS[reaction.speakerId]} alt="" /><strong>{reaction.name}</strong></div>
                  <p className={styles.reactionText}>{reaction.text}</p>
                  <button type="button" className={styles.nextButton} onClick={() => dispatch({ type: 'CONTINUE_REACTION' })} data-scene4-reaction-next><span>继续</span><ArrowIcon /></button>
                </section>
              )}

              {view === 'handoff' && (
                <section className={styles.handoffCard} tabIndex={-1} ref={contentRef} data-scene4-handoff>
                  <span className={styles.handoffBadge}>{SCENE4_HANDOFF.badge}</span><h2>{SCENE4_HANDOFF.title}</h2><p>{SCENE4_HANDOFF.text}</p>
                  <button type="button" className={styles.nextButton} onClick={handleNext} data-scene4-next><span>{SCENE4_DISPLAY.next}</span><ArrowIcon /></button>
                </section>
              )}
              {notice === 'storageUnavailable' && <p role="alert" className={styles.notice} data-scene4-notice>本机暂时无法保存进度，请勿刷新页面。</p>}
            </section>

            <section className={styles.rightCol} aria-label="校园地图">
              <div className={styles.mapWrap}>
                <span className={styles.mapChip}>{SCENE4_DISPLAY.mapChip}</span>
                <CampusMap3DCanvas traversal={traversal} movement={null} rotationRequest={rotation} elevation={elevation} onElevationChange={nextElevation => dispatch({ type: 'SYNC_ELEVATION', elevation: nextElevation })} onVisit={() => {}} freeNavigation zoomRatio={zoom} />
                <div className={styles.mapControls}>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: -1 })} data-scene4-rotate-left><RotateLeftIcon /><span>{SCENE4_DISPLAY.rotateLeft}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: 1 })} data-scene4-rotate-right><RotateRightIcon /><span>{SCENE4_DISPLAY.rotateRight}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_RESET' })} data-scene4-reset-view><ResetIcon /><span>{SCENE4_DISPLAY.resetView}</span></button>
                  <span className={styles.zoomGroup}>
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: -SCENE4_ZOOM_STEP })} aria-label={SCENE4_DISPLAY.zoomOut} data-scene4-zoom-out><MinusIcon /></button><span className={styles.zoomDivider} aria-hidden="true" />
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: SCENE4_ZOOM_STEP })} aria-label={SCENE4_DISPLAY.zoomIn} data-scene4-zoom-in><PlusIcon /></button>
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
  );

  if (embedded) {
    return sceneContent;
  }

  return (
    <AssessmentPageFrame className={frameStyles.frame} bodyClassName={styles.frameBody} navigationMode="hidden" showNavigation={false} showTimer={false} hideNextButton autoRecordLifecycle={false} showErrorTray={false} pageId="g4-campus-scene04-demo">
      {sceneContent}
    </AssessmentPageFrame>
  );
}
