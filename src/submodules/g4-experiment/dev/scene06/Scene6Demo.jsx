import { useEffect, useReducer, useRef } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import CampusMap3DCanvas from '../campus/CampusMap3DCanvas';
import StoryCharacter from '../narrative/StoryCharacter';
import StoryDialogue from '../narrative/StoryDialogue';
import hintStyles from '../narrative/materialEntryHint.module.css';
import { AVATARS, BACKGROUND } from '../scene02/scene02Assets';
import clueFolder from '../assets-web/icons/clue-folder.webp';
import styles from './Scene6Demo.module.css';
import { SCENE6_CLUES, SCENE6_DISPLAY, SCENE6_DIALOGUE, SCENE6_HANDOFF, SCENE6_PLACES, SCENE6_REVIEW } from './scene06Content';
import { SCENE6_ZOOM_STEP, loadScene6Progress, persistScene6Progress, scene06Reducer } from './scene06State';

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

// 正式子模块嵌入模式（g4-campus-experiment 场景6 逻辑页）：embedded=true 时不渲染
// 内部 AssessmentPageFrame；onAnswerChange 上报 Q6a 地点单选与 Q6b 理由文本。
export default function Scene6Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene06Reducer, null, () => loadScene6Progress(localStorage));
  const { view, dialogueIndex, reviewIndex, cluesOpen, selectedPlaceId, reason, rotation, elevation, zoom, notice } = state;
  const titleRef = useRef(null);
  const contentRef = useRef(null);
  const currentLine = view === 'review' ? SCENE6_REVIEW[reviewIndex] : SCENE6_DIALOGUE[dialogueIndex];
  const activeSpeakerId = view === 'dialogue' || view === 'review' ? currentLine.speakerId : null;

  useEffect(() => {
    try {
      persistScene6Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (view === 'reasoning' || view === 'handoff') contentRef.current?.focus({ preventScroll: true });
  }, [view]);

  function handleSelectPlace(placeId) {
    onAnswerChange?.({ inferred_place: placeId });
    onOperation?.({
      targetElement: 'scene6_inferred_place',
      eventType: 'radio_select',
      value: placeId,
    });
    dispatch({ type: 'SELECT_PLACE', placeId });
  }

  function handleReasonChange(value) {
    onAnswerChange?.({ inferred_reason: value });
    onOperation?.({
      targetElement: 'scene6_inferred_reason',
      eventType: 'input_change',
      value,
    });
    dispatch({ type: 'SET_REASON', value });
  }

  async function handleNext() {
    try {
      persistScene6Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const traversal = { currentId: 'gate', path: ['gate'], edgeKeys: [] };

  const sceneContent = (
      <div className={styles.scene} data-scene6-phase={view}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE6_DISPLAY.productTitle}</span></div><span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE6_DISPLAY.location}</span></div>
          </header>

          <div className={styles.headRow}>
            <div className={styles.heading}><div className={styles.headingInline}><span className={styles.sceneBadge}>{SCENE6_DISPLAY.sceneLabel}</span><h1 className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE6_DISPLAY.title}</h1></div><p className={styles.lead}>{SCENE6_DISPLAY.lead}</p></div>
            <button type="button" className={`${styles.clueTrigger} ${hintStyles.materialEntryHint}`} onClick={() => dispatch({ type: 'TOGGLE_CLUES' })} aria-expanded={cluesOpen} data-scene6-clue-trigger><img className={styles.clueTriggerIcon} src={clueFolder} alt="" /><span>{SCENE6_DISPLAY.clueTrigger}</span><ChevronIcon /></button>
          </div>

          {cluesOpen && (
            <section className={styles.cluesPanel} aria-label={SCENE6_DISPLAY.clueTitle} data-scene6-clues-panel>
              <header className={styles.cluesHead}><img className={styles.cluesHeadIcon} src={clueFolder} alt="" /><strong>{SCENE6_DISPLAY.clueTitle}</strong><button type="button" className={styles.layerClose} onClick={() => dispatch({ type: 'TOGGLE_CLUES' })} aria-label={SCENE6_DISPLAY.clueClose} data-scene6-clues-close><CloseIcon /></button></header>
              <ul className={styles.cluesList}>{SCENE6_CLUES.map(clue => <li key={clue.id}><img className={styles.clueAvatar} src={AVATARS.captain} alt="" /><span>{clue.text}</span></li>)}</ul>
            </section>
          )}

          <div className={styles.characters}>{CAST.map(member => <StoryCharacter key={member.id} role={member.id} name={member.name} active={activeSpeakerId === member.id} className={`${styles.castMember} ${styles[member.className]}`} testId="scene6" />)}</div>

          <div className={styles.panel}>
            <section className={styles.leftCol} aria-label="对白与我的任务">
              {view === 'dialogue' && <StoryDialogue line={currentLine} index={dialogueIndex} total={SCENE6_DIALOGUE.length} onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })} testId="scene6" lastLabel="开始推理" />}
              {view === 'review' && <StoryDialogue line={currentLine} index={reviewIndex} total={SCENE6_REVIEW.length} onNext={() => dispatch({ type: 'ADVANCE_REVIEW' })} testId="scene6-review" lastLabel="确认推理结果" />}

              {view === 'reasoning' && (
                <section className={styles.taskView} aria-label={SCENE6_DISPLAY.taskText} tabIndex={-1} ref={contentRef} data-scene6-reasoning>
                  <div className={styles.dialogueReview} aria-label="需要核对的线索" data-scene6-dialogue-review>
                    {SCENE6_DIALOGUE.slice(1).map(line => <p key={line.id} data-scene6-history={line.id}><strong>{line.name}</strong><span>{line.text}</span></p>)}
                  </div>
                  <div className={styles.taskBlock}><span className={styles.taskLabel}>{SCENE6_DISPLAY.taskLabel}</span><p className={styles.taskText}>{SCENE6_DISPLAY.taskText}</p><div className={styles.actionRow}><button type="button" className={styles.nextButton} onClick={() => dispatch({ type: 'SUBMIT_REASONING' })} data-scene6-respond><span>{SCENE6_DISPLAY.respond}</span><ArrowIcon /></button></div></div>
                  <div className={styles.places} role="radiogroup" aria-label={SCENE6_DISPLAY.taskText}>
                    {SCENE6_PLACES.map(place => (
                      <div key={place.id} className={styles.placeRow} data-scene6-place-row={place.id}>
                        <label className={`${styles.place} ${selectedPlaceId === place.id ? styles.placeSelected : ''}`} data-scene6-place={place.id} data-scene6-selected={selectedPlaceId === place.id ? 'true' : 'false'}>
                          <input type="radio" name="scene6-place" value={place.id} checked={selectedPlaceId === place.id} onChange={() => handleSelectPlace(place.id)} className={styles.placeInput} />
                          <span className={styles.placeRadio} aria-hidden="true" /><span className={styles.placeName}>{place.name}</span>
                        </label>
                        {selectedPlaceId === place.id && (
                          <div className={styles.reasonRow} data-scene6-reason-row>
                            <label className={styles.reasonLabel} htmlFor="scene6-reason-input">{SCENE6_DISPLAY.reasonLabel}</label>
                            <textarea id="scene6-reason-input" className={styles.reasonInput} value={reason} placeholder={SCENE6_DISPLAY.reasonPlaceholder} onChange={event => handleReasonChange(event.target.value)} data-scene6-reason />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {view === 'handoff' && (
                <section className={styles.handoffCard} tabIndex={-1} ref={contentRef} data-scene6-handoff>
                  <span className={styles.handoffBadge}>{SCENE6_HANDOFF.badge}</span><h2>{SCENE6_HANDOFF.title}</h2><p>{SCENE6_HANDOFF.text}</p>
                  <button type="button" className={styles.nextButton} onClick={handleNext} data-scene6-next><span>{SCENE6_DISPLAY.next}</span><ArrowIcon /></button>
                </section>
              )}
              {notice === 'storageUnavailable' && <p role="alert" className={styles.notice} data-scene6-notice>本机暂时无法保存进度，请勿刷新页面。</p>}
            </section>

            <section className={styles.rightCol} aria-label="校园地图">
              <div className={styles.mapWrap}>
                <span className={styles.mapChip}>{SCENE6_DISPLAY.mapChip}</span>
                <CampusMap3DCanvas traversal={traversal} movement={null} rotationRequest={rotation} elevation={elevation} onElevationChange={nextElevation => dispatch({ type: 'SYNC_ELEVATION', elevation: nextElevation })} onVisit={() => {}} freeNavigation zoomRatio={zoom} />
                <div className={styles.mapControls}>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: -1 })} data-scene6-rotate-left><RotateLeftIcon /><span>{SCENE6_DISPLAY.rotateLeft}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: 1 })} data-scene6-rotate-right><RotateRightIcon /><span>{SCENE6_DISPLAY.rotateRight}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_RESET' })} data-scene6-reset-view><ResetIcon /><span>{SCENE6_DISPLAY.resetView}</span></button>
                  <span className={styles.zoomGroup}>
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: -SCENE6_ZOOM_STEP })} aria-label={SCENE6_DISPLAY.zoomOut} data-scene6-zoom-out><MinusIcon /></button><span className={styles.zoomDivider} aria-hidden="true" />
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: SCENE6_ZOOM_STEP })} aria-label={SCENE6_DISPLAY.zoomIn} data-scene6-zoom-in><PlusIcon /></button>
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
    <AssessmentPageFrame className={frameStyles.frame} bodyClassName={styles.frameBody} navigationMode="hidden" showNavigation={false} showTimer={false} hideNextButton autoRecordLifecycle={false} showErrorTray={false} pageId="g4-campus-scene06-demo">
      {sceneContent}
    </AssessmentPageFrame>
  );
}
