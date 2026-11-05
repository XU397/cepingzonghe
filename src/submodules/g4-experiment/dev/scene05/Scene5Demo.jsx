import React, { useEffect, useReducer, useRef, useState } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import CampusMap3DCanvas from '../campus/CampusMap3DCanvas';
import StoryCharacter from '../narrative/StoryCharacter';
import StoryDialogue from '../narrative/StoryDialogue';
import hintStyles from '../narrative/materialEntryHint.module.css';
import { AVATARS, BACKGROUND } from '../scene02/scene02Assets';
import clueFolder from '../assets-web/icons/clue-folder.webp';
import hintLightbulb from '../assets-web/icons/hint-lightbulb.webp';
import styles from './Scene5Demo.module.css';
import { SCENE5_CLUES, SCENE5_DISPLAY, SCENE5_DIALOGUE, SCENE5_HANDOFF, SCENE5_HINT, SCENE5_REVIEW } from './scene05Content';
import { SCENE5_ZOOM_STEP, loadScene5Progress, persistScene5Progress, scene05Reducer } from './scene05State';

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
const SCENE5_HINT_DELAY_MS = 10000;

// 正式子模块嵌入模式（g4-campus-experiment 场景5 逻辑页）：embedded=true 时不渲染
// 内部 AssessmentPageFrame；onAnswerChange 上报 Q5 文本（正式模式收集真实输入，
// 本地 g4- 进度键仍不落明文）；onNext 返回 false 时停留在移交页等待重试。
export default function Scene5Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene05Reducer, null, () => loadScene5Progress(localStorage));
  const [hintTriggerReady, setHintTriggerReady] = useState(false);
  const titleRef = useRef(null);
  const contentRef = useRef(null);
  const { view, dialogueIndex, reviewIndex, cluesOpen, hintOpen, reason, rotation, elevation, zoom, notice } = state;
  const currentLine = view === 'review' ? SCENE5_REVIEW[reviewIndex] : SCENE5_DIALOGUE[dialogueIndex];
  const activeSpeakerId = view === 'dialogue' || view === 'review' ? currentLine.speakerId : null;

  useEffect(() => {
    try {
      persistScene5Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (view === 'response' || view === 'handoff') contentRef.current?.focus({ preventScroll: true });
  }, [view]);

  // 前置对白不消耗提示等待时间；进入作答界面后才开始计时。
  useEffect(() => {
    setHintTriggerReady(false);
    if (view !== 'response') return undefined;
    const timer = window.setTimeout(() => setHintTriggerReady(true), SCENE5_HINT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [view]);

  function handleReasonChange(value) {
    onAnswerChange?.({ reply_xiaoming: value });
    onOperation?.({
      targetElement: 'scene5_reply_xiaoming',
      eventType: 'input_change',
      value,
    });
    dispatch({ type: 'SET_REASON', value });
  }

  async function handleNext() {
    try {
      persistScene5Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const traversal = { currentId: 'gate', path: ['gate'], edgeKeys: [] };

  const sceneContent = (
      <div className={styles.scene} data-scene5-phase={view}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE5_DISPLAY.productTitle}</span></div><span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE5_DISPLAY.location}</span></div>
          </header>

          <div className={styles.headRow}>
            <div className={styles.heading}><div className={styles.headingInline}><span className={styles.sceneBadge}>{SCENE5_DISPLAY.sceneLabel}</span><h1 className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE5_DISPLAY.title}</h1></div><p className={styles.lead}>{SCENE5_DISPLAY.lead}</p></div>
            <button type="button" className={`${styles.clueTrigger} ${hintStyles.materialEntryHint}`} onClick={() => dispatch({ type: 'TOGGLE_CLUES' })} aria-expanded={cluesOpen} data-scene5-clue-trigger><img className={styles.clueTriggerIcon} src={clueFolder} alt="" /><span>{SCENE5_DISPLAY.clueTrigger}</span><ChevronIcon /></button>
          </div>

          {cluesOpen && (
            <section className={styles.cluesPanel} aria-label={SCENE5_DISPLAY.clueTitle} data-scene5-clues-panel>
              <header className={styles.cluesHead}><img className={styles.cluesHeadIcon} src={clueFolder} alt="" /><strong>{SCENE5_DISPLAY.clueTitle}</strong><button type="button" className={styles.layerClose} onClick={() => dispatch({ type: 'TOGGLE_CLUES' })} aria-label={SCENE5_DISPLAY.clueClose} data-scene5-clues-close><CloseIcon /></button></header>
              <ul className={styles.cluesList}>{SCENE5_CLUES.map(clue => <li key={clue.id}><img className={styles.clueAvatar} src={AVATARS.captain} alt="" /><span>{clue.text}</span></li>)}</ul>
            </section>
          )}

          <div className={styles.characters}>{CAST.map(member => <StoryCharacter key={member.id} role={member.id} name={member.name} active={activeSpeakerId === member.id} className={`${styles.castMember} ${styles[member.className]}`} testId="scene5" />)}</div>

          <div className={styles.panel}>
            <section className={styles.leftCol} aria-label="对白与我的任务">
              {view === 'dialogue' && <StoryDialogue line={currentLine} index={dialogueIndex} total={SCENE5_DIALOGUE.length} onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })} testId="scene5" lastLabel="回应小明" />}
              {view === 'review' && <StoryDialogue line={currentLine} index={reviewIndex} total={SCENE5_REVIEW.length} onNext={() => dispatch({ type: 'ADVANCE_REVIEW' })} testId="scene5-review" lastLabel="核对好了" />}

              {view === 'response' && (
                <section className={styles.taskView} aria-label={SCENE5_DISPLAY.taskText} tabIndex={-1} ref={contentRef} data-scene5-response>
                  <div className={styles.dialogueReview} aria-label="小明的原话" data-scene5-dialogue-review>
                    <p data-scene5-history="xiaoming_straight_path"><strong>小明</strong><span>{SCENE5_DIALOGUE[1].text}</span></p>
                  </div>
                  <div className={styles.taskBlock}><span className={styles.taskLabel}>{SCENE5_DISPLAY.taskLabel}</span><p className={styles.taskText}>{SCENE5_DISPLAY.taskText}</p></div>
                  <div className={styles.taskLower}>
                    <textarea className={styles.reasonInput} value={reason} placeholder={SCENE5_DISPLAY.reasonPlaceholder} onChange={event => handleReasonChange(event.target.value)} aria-label={SCENE5_DISPLAY.taskText} data-scene5-reason />
                    <div className={styles.responseActions}>
                      {hintTriggerReady && <button type="button" className={styles.hintTrigger} onClick={() => dispatch({ type: 'TOGGLE_HINT' })} aria-expanded={hintOpen} data-scene5-hint-trigger><img className={styles.hintIcon} src={hintLightbulb} alt="" /><span>{SCENE5_DISPLAY.hintTrigger}</span></button>}
                      <button type="button" className={styles.nextButton} onClick={() => dispatch({ type: 'SUBMIT_RESPONSE' })} data-scene5-respond><span>{SCENE5_DISPLAY.respond}</span><ArrowIcon /></button>
                    </div>
                    {hintOpen && (
                      <section className={styles.hintPanel} aria-label={SCENE5_DISPLAY.hintTrigger} data-scene5-hint-panel>
                        <img className={styles.hintPanelIcon} src={hintLightbulb} alt="" /><p className={styles.hintText}>{SCENE5_HINT}</p>
                        <button type="button" className={styles.layerClose} onClick={() => dispatch({ type: 'TOGGLE_HINT' })} aria-label={SCENE5_DISPLAY.hintClose} data-scene5-hint-close><CloseIcon /></button>
                      </section>
                    )}
                  </div>
                </section>
              )}

              {view === 'handoff' && (
                <section className={styles.handoffCard} tabIndex={-1} ref={contentRef} data-scene5-handoff>
                  <span className={styles.handoffBadge}>{SCENE5_HANDOFF.badge}</span><h2>{SCENE5_HANDOFF.title}</h2><p>{SCENE5_HANDOFF.text}</p>
                  <button type="button" className={styles.nextButton} onClick={handleNext} data-scene5-next><span>{SCENE5_DISPLAY.next}</span><ArrowIcon /></button>
                </section>
              )}
              {notice && <p role="alert" className={styles.notice} data-scene5-notice>本机暂时无法保存进度，请勿刷新页面。</p>}
            </section>

            <section className={styles.rightCol} aria-label="校园地图">
              <div className={styles.mapWrap}>
                <span className={styles.mapChip}>{SCENE5_DISPLAY.mapChip}</span>
                <CampusMap3DCanvas traversal={traversal} movement={null} rotationRequest={rotation} elevation={elevation} onElevationChange={nextElevation => dispatch({ type: 'SYNC_ELEVATION', elevation: nextElevation })} onVisit={() => {}} freeNavigation zoomRatio={zoom} />
                <div className={styles.mapControls}>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: -1 })} data-scene5-rotate-left><RotateLeftIcon /><span>{SCENE5_DISPLAY.rotateLeft}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: 1 })} data-scene5-rotate-right><RotateRightIcon /><span>{SCENE5_DISPLAY.rotateRight}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_RESET' })} data-scene5-reset-view><ResetIcon /><span>{SCENE5_DISPLAY.resetView}</span></button>
                  <span className={styles.zoomGroup}>
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: -SCENE5_ZOOM_STEP })} aria-label={SCENE5_DISPLAY.zoomOut} data-scene5-zoom-out><MinusIcon /></button><span className={styles.zoomDivider} aria-hidden="true" />
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: SCENE5_ZOOM_STEP })} aria-label={SCENE5_DISPLAY.zoomIn} data-scene5-zoom-in><PlusIcon /></button>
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
    <AssessmentPageFrame className={frameStyles.frame} bodyClassName={styles.frameBody} navigationMode="hidden" showNavigation={false} showTimer={false} hideNextButton autoRecordLifecycle={false} showErrorTray={false} pageId="g4-campus-scene05-demo">
      {sceneContent}
    </AssessmentPageFrame>
  );
}
