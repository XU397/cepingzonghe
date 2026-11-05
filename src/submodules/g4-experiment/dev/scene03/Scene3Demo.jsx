import React, { useEffect, useReducer, useRef } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import StoryCharacter from '../narrative/StoryCharacter';
import useNarrativeLinePlayback from '../narrative/useNarrativeLinePlayback';
import { AVATARS, BACKGROUND } from '../scene02/scene02Assets';
import clueMagnifier from '../assets-web/icons/clue-magnifier.webp';
import hintLightbulb from '../assets-web/icons/hint-lightbulb.webp';
import routeClipboard from '../assets-web/icons/route-clipboard.webp';
import styles from './Scene3Demo.module.css';
import {
  SCENE3_BRIEFING,
  SCENE3_CARDS,
  SCENE3_CATEGORIES,
  SCENE3_DISPLAY,
  SCENE3_FEEDBACK,
} from './scene03Content';
import {
  loadScene3Progress,
  persistScene3Progress,
  placedCount,
  scene03Reducer,
} from './scene03State';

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

function DragDotsIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {[3, 8, 13].map(y => <g key={y}><circle cx="5" cy={y} r="1.6" /><circle cx="11" cy={y} r="1.6" /></g>)}
    </svg>
  );
}

function CardMarkerIcon({ marker }) {
  if (marker === 'flag') {
    return (
      <span role="img" aria-label="旗标记" className={styles.cardMarker}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.5 21.5V3.5" fill="none" stroke="#a97026" strokeLinecap="round" strokeWidth="2.2" />
          <path d="M6.5 4h11l-3.2 4 3.2 4h-11z" fill="#e9534f" />
        </svg>
      </span>
    );
  }
  return (
    <span role="img" aria-label="星标记" className={styles.cardMarker}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" fill="#f3a812" stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function ArrowIcon() {
  return <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12h32M24 2l11 10-11 10" /></svg>;
}

const CATEGORY_ICONS = {
  letter_clues: clueMagnifier,
  route_planning: routeClipboard,
};

const OWNER_NAMES = { xiaoming: '小明', xiaoli: '小丽' };

// 正式子模块嵌入模式（g4-campus-experiment 场景3 逻辑页）：embedded=true 时不渲染
// 内部 AssessmentPageFrame；onAnswerChange 上报分类结果（Q3a/Q3b 原始卡片 id 列表）；
// onNext 返回 false 表示提交失败，停留在完成页等待重试。未传可选 props 时 DEMO 行为不变。
export default function Scene3Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene03Reducer, null, () => loadScene3Progress(localStorage));
  const titleRef = useRef(null);
  const workspaceRef = useRef(null);
  const completionRef = useRef(null);
  const { view, briefingIndex, placement, selectedCardId, notice } = state;
  const currentLine = SCENE3_BRIEFING[briefingIndex];
  const playback = useNarrativeLinePlayback(currentLine, view === 'briefing');
  const placed = placedCount(state);
  const bankCards = SCENE3_CARDS.filter(card => placement[card.id] === 'bank');
  const feedback = placed === 0 ? null : placed < 4 ? SCENE3_FEEDBACK.first : placed < SCENE3_CARDS.length ? SCENE3_FEEDBACK.half : SCENE3_FEEDBACK.all;

  useEffect(() => {
    try {
      persistScene3Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (view === 'sorting') workspaceRef.current?.focus({ preventScroll: true });
    if (view === 'complete') completionRef.current?.focus({ preventScroll: true });
  }, [view]);

  function handleDragStart(event, cardId) {
    event.dataTransfer.setData('text/plain', cardId);
    event.dataTransfer.effectAllowed = 'move';
  }

  function handleDrop(event, target) {
    event.preventDefault();
    const cardId = event.dataTransfer.getData('text/plain');
    if (cardId) handleMoveCard(cardId, target);
  }

  function handleZoneClick(target) {
    if (!selectedCardId) return;
    handleMoveCard(selectedCardId, target);
  }

  function handleMoveCard(cardId, target) {
    if (onAnswerChange || onOperation) {
      const nextPlacement = { ...placement, [cardId]: target };
      onAnswerChange?.({
        letter_clues_cards: SCENE3_CARDS.filter(card => nextPlacement[card.id] === 'letter_clues').map(card => card.id),
        route_planning_cards: SCENE3_CARDS.filter(card => nextPlacement[card.id] === 'route_planning').map(card => card.id),
      });
      onOperation?.({
        targetElement: `scene3_card_${cardId}`,
        eventType: 'task_drop',
        value: target,
      });
    }
    dispatch({ type: 'MOVE_CARD', cardId, target });
  }

  function handleBriefingNext() {
    if (view !== 'briefing') return;
    if (!playback.complete) {
      playback.finish();
      return;
    }
    dispatch({ type: briefingIndex === SCENE3_BRIEFING.length - 1 ? 'START_SORTING' : 'ADVANCE_BRIEFING' });
  }

  async function handleNext() {
    if (view !== 'complete') return;
    try {
      persistScene3Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
      return;
    }
    const result = await onNext();
    if (result === false) return;
  }

  const renderCard = card => (
    <li key={card.id}>
      <button
        type="button"
        className={`${styles.card} ${selectedCardId === card.id ? styles.cardSelected : ''}`}
        draggable
        onDragStart={event => handleDragStart(event, card.id)}
        onClick={() => dispatch({ type: 'SELECT_CARD', cardId: card.id })}
        aria-pressed={selectedCardId === card.id}
        data-scene3-card={card.id}
        data-scene3-location={placement[card.id]}
        data-scene3-owner={card.ownerId}
      >
        <span className={styles.cardHandle} aria-hidden="true"><DragDotsIcon /></span>
        <span className={styles.cardIndex}>{SCENE3_CARDS.indexOf(card) + 1}</span>
        <span className={styles.cardText}>{card.text}{card.marker && <CardMarkerIcon marker={card.marker} />}</span>
        <span className={`${styles.cardOwner} ${styles[`owner_${card.ownerId}`]}`}>{OWNER_NAMES[card.ownerId]}</span>
      </button>
    </li>
  );

  const cast = activeSpeakerId => (
    <div className={styles.cast} aria-label="你和小明、小丽一起整理资料">
      <StoryCharacter role="xiaoming" name="小明" active={activeSpeakerId === 'xiaoming'} className={styles.person_xiaoming} testId="scene3" />
      <StoryCharacter role="captain" name="你 · 队长" active={activeSpeakerId === 'captain'} className={styles.person_captain} testId="scene3" />
      <StoryCharacter role="xiaoli" name="小丽" active={activeSpeakerId === 'xiaoli'} className={styles.person_xiaoli} testId="scene3" />
    </div>
  );

  const sceneContent = (
      <div className={styles.scene}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }} data-scene3-phase={view}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE3_DISPLAY.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE3_DISPLAY.location}</span></div>
          </header>

          {view === 'sorting' ? (
            <div className={styles.headRow}>
              <div className={styles.heading}>
                <div className={styles.headingInline}>
                  <span className={styles.sceneBadge}>{SCENE3_DISPLAY.sceneLabel}</span>
                  <h1 className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE3_DISPLAY.title}</h1>
                </div>
                <p className={styles.taskBar}>{SCENE3_DISPLAY.task}</p>
              </div>
              <div className={styles.castRow} aria-label="队员头像">
                {[['captain', '你·队长'], ['xiaoming', '小明'], ['xiaoli', '小丽']].map(([role, name]) => (
                  <figure key={role} className={styles.castMember}><img className={styles.castAvatar} src={AVATARS[role]} alt="" /><figcaption className={styles.castName}>{name}</figcaption></figure>
                ))}
              </div>
            </div>
          ) : (
            <div className={styles.introHead}>
              <span className={styles.sceneBadge}>{SCENE3_DISPLAY.sceneLabel}</span>
              <h1 className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE3_DISPLAY.title}</h1>
            </div>
          )}

          {view === 'briefing' && (
            <>
              {cast(currentLine.speakerId)}
              <section className={styles.briefingPanel} aria-label="整理资料对白" data-scene3-briefing>
                <div className={styles.briefingMeta}>
                  <span className={`${styles.speakerBadge} ${styles[`speaker_${currentLine.speakerId}`]}`}>{currentLine.speaker}</span>
                  <span className={styles.briefingProgress}>{String(briefingIndex + 1).padStart(2, '0')} / 02</span>
                </div>
                <p className={styles.briefingText}>
                  <span className={styles.srOnly}>{currentLine.text}</span>
                  <span aria-hidden="true">{playback.visibleText}{!playback.complete && <span className={styles.typeCaret} />}</span>
                </p>
                <button type="button" className={styles.nextButton} onClick={handleBriefingNext} data-scene3-briefing-next data-complete={playback.complete ? 'true' : 'false'}>
                  <span>{playback.complete ? (briefingIndex === SCENE3_BRIEFING.length - 1 ? SCENE3_DISPLAY.start : '继续') : '显示完整'}</span><ArrowIcon />
                </button>
              </section>
            </>
          )}

          {view === 'sorting' && (
            <>
              <div className={styles.columns} tabIndex={-1} ref={workspaceRef}>
                <section className={`${styles.bank} ${selectedCardId ? styles.zoneReceptive : ''}`} aria-label={SCENE3_DISPLAY.bankTitle} onDragOver={event => event.preventDefault()} onDrop={event => handleDrop(event, 'bank')} onClick={() => handleZoneClick('bank')} data-scene3-zone="bank">
                  <h2 className={styles.bankTitle}><span>{SCENE3_DISPLAY.bankTitle}</span></h2>
                  {bankCards.length ? <ul className={styles.cardList}>{bankCards.map(renderCard)}</ul> : <p className={styles.zoneEmpty}>{SCENE3_DISPLAY.emptyTarget}</p>}
                </section>
                {SCENE3_CATEGORIES.map(category => {
                  const categoryCards = SCENE3_CARDS.filter(card => placement[card.id] === category.id);
                  return (
                    <section key={category.id} className={`${styles.category} ${selectedCardId ? styles.zoneReceptive : ''}`} aria-label={category.label} onDragOver={event => event.preventDefault()} onDrop={event => handleDrop(event, category.id)} onClick={() => handleZoneClick(category.id)} data-scene3-zone={category.id}>
                      <header className={styles.categoryHead}>
                        <img className={styles.categoryIcon} src={CATEGORY_ICONS[category.id]} alt="" />
                        <div className={styles.categoryHeading}><h2 className={styles.categoryTitle}>{category.label}</h2><p className={styles.categoryDesc}>{category.description}</p></div>
                        <span className={styles.categoryCount} data-scene3-count={category.id}>{SCENE3_DISPLAY.categoryCountTemplate(categoryCards.length)}</span>
                      </header>
                      {categoryCards.length ? <ul className={`${styles.cardList} ${styles.categoryList}`}>{categoryCards.map(renderCard)}</ul> : <p className={styles.zoneEmpty}>{SCENE3_DISPLAY.emptyTarget}</p>}
                    </section>
                  );
                })}
              </div>
              <footer className={styles.footer}>
                <p className={styles.progressChip} data-scene3-progress>{SCENE3_DISPLAY.progressTemplate(placed)}</p>
                {feedback ? (
                  <p className={styles.storyFeedback} data-scene3-feedback={placed === 1 ? 'first' : placed === 4 ? 'half' : placed === 8 ? 'all' : 'progress'}>
                    <span>{feedback.speaker}</span>{feedback.text}
                  </p>
                ) : (
                  <p className={styles.tip}><img className={styles.tipIcon} src={hintLightbulb} alt="" /><span>{SCENE3_DISPLAY.tip}</span></p>
                )}
                {placed === SCENE3_CARDS.length && <button type="button" className={styles.nextButton} onClick={() => dispatch({ type: 'COMPLETE_SORTING' })} data-scene3-complete><span>{SCENE3_DISPLAY.complete}</span><ArrowIcon /></button>}
              </footer>
            </>
          )}

          {view === 'complete' && (
            <>
              {cast(SCENE3_FEEDBACK.complete.speakerId)}
              <section className={styles.completionPanel} aria-label="整理完成" tabIndex={-1} ref={completionRef} data-scene3-complete-view>
                <span className={`${styles.speakerBadge} ${styles.speaker_xiaoli}`}>{SCENE3_FEEDBACK.complete.speaker}</span>
                <p>{SCENE3_FEEDBACK.complete.text}</p>
                <div className={styles.completionActions}>
                  <button type="button" className={styles.returnButton} onClick={() => dispatch({ type: 'RETURN_TO_SORTING' })} data-scene3-return>{SCENE3_DISPLAY.returnToSorting}</button>
                  <button type="button" className={styles.nextButton} onClick={handleNext} data-scene3-next><span>{SCENE3_DISPLAY.next}</span><ArrowIcon /></button>
                </div>
              </section>
            </>
          )}

          {notice && <p role="alert" className={styles.notice} data-scene3-notice>本机暂时无法保存进度，请勿刷新页面。</p>}
          {view === 'sorting' && selectedCardId && <p role="status" className={styles.pickHint} data-scene3-pick-hint>已选中这张信息卡，点击目标分类框放置；再点一次卡片可取消。</p>}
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
      pageId="g4-campus-scene03-demo"
    >
      {sceneContent}
    </AssessmentPageFrame>
  );
}
