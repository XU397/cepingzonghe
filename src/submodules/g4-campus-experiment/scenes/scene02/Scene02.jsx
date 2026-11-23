import React, { useEffect, useMemo, useReducer, useRef } from 'react';
import styles from './Scene02.module.css';
import useNarrativeLinePlayback from '../narrative/useNarrativeLinePlayback';
import { AVATARS, BACKGROUND, CHARACTER_POSES } from './scene02Assets';
import {
  DISPLAY,
  getScene2Opening,
  MATERIALS,
  RESPONSE,
  SCENE2_HANDOFF,
  SCENE2_REACTIONS,
  UI_TEXT,
} from './scene02Content';
import { createInitialState, scene02Reducer } from './scene02State';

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

function FlagIcon() {
  return (
    <svg viewBox="0 0 28 32" aria-hidden="true" className={styles.flagIcon}>
      <path d="M5 29V3m2 2h17l-5 7 5 7H7" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={styles.starIcon}>
      <path d="m16 2 4.2 8.6 9.5 1.4-6.9 6.7 1.7 9.4-8.5-4.5-8.5 4.5 1.7-9.4L2.3 12l9.5-1.4L16 2Z" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={styles.coverStoryIcon}>
      <path d="M16 9c-2.6-2-6.4-2.6-11-2v17c4.6-.6 8.4 0 11 2 2.6-2 6.4-2.6 11 2V7c-4.6-.6-8.4 0-11 2Zm0 0v17" />
    </svg>
  );
}

function PrimaryButton({ children, className = '', ...props }) {
  return (
    <button type="button" className={`${styles.primaryButton} ${className}`} {...props}>
      <span>{children}</span>
      <ArrowIcon />
    </button>
  );
}

function Avatar({ ownerId, compact = false, response = false }) {
  return (
    <span className={`${styles.avatar} ${compact ? styles.avatarCompact : ''} ${response ? styles.avatarResponse : ''}`}>
      <img src={AVATARS[ownerId]} alt="" />
    </span>
  );
}

function MaterialText({ text }) {
  const symbol = text.includes('旗标记') ? '旗' : text.includes('星标记') ? '星' : null;
  if (!symbol) return text;
  const index = text.indexOf(symbol);
  return (
    <>
      {text.slice(0, index)}
      <span className={styles.materialSymbol}>
        {symbol === '旗' ? <FlagIcon /> : <StarIcon />}
        <span className={styles.srOnly}>{symbol}</span>
      </span>
      {text.slice(index + 1)}
    </>
  );
}

function MaterialItems({ material }) {
  return (
    <ul className={styles.materialList}>
      {material.items.map(item => (
        <li key={item.id}>
          <span className={styles.itemDot} aria-hidden="true" />
          <span><MaterialText text={item.text} /></span>
        </li>
      ))}
    </ul>
  );
}

function MaterialCard({ material }) {
  return (
    <article className={`${styles.materialCard} ${styles[material.ownerId]} ${styles.materialCardCompact}`} aria-label={material.title}>
      <header className={styles.materialHeader}>
        <Avatar ownerId={material.ownerId} compact />
        <div className={styles.materialHeading}><h3>{material.title}</h3></div>
      </header>
      <MaterialItems material={material} />
    </article>
  );
}

function MaterialChoiceCard({ material, opened, onOpen }) {
  return (
    <article
      className={`${styles.materialCard} ${styles[material.ownerId]} ${opened ? styles.materialOpened : ''}`}
      aria-label={material.title}
      data-scene2-material={material.id}
      data-opened={opened ? 'true' : 'false'}
    >
      <header className={styles.materialHeader}>
        <Avatar ownerId={material.ownerId} />
        <div className={styles.materialHeading}>
          <h3>{material.title}</h3>
          <p>{opened ? '4条信息已展开' : '4条信息，等待查看'}</p>
        </div>
      </header>
      {opened ? (
        <MaterialItems material={material} />
      ) : (
        <button type="button" className={styles.materialCover} onClick={() => onOpen(material.id)} data-scene2-material-open={material.id}>
          <BookIcon />
          <span>翻开{material.owner}的资料卡</span>
          <small>点击查看四条信息</small>
        </button>
      )}
    </article>
  );
}

function PaperDecoration() {
  return (
    <span className={styles.paper} aria-hidden="true">
      <span className={styles.paperClip} />
      <span className={styles.paperLine} />
      <span className={styles.paperLine} />
      <span className={styles.paperLine} />
    </span>
  );
}

function PreviewCard({ material, active }) {
  return (
    <article className={`${styles.previewCard} ${active ? styles.previewActive : ''}`} aria-label={`${material.title}，4条信息`}>
      <Avatar ownerId={material.ownerId} compact />
      <div className={styles.previewText}>
        <h3>{material.title}</h3>
        <p>4条信息</p>
      </div>
      <PaperDecoration />
    </article>
  );
}

function Character({ role, active }) {
  return (
    <>
      <img className={`${styles.pose} ${styles[`${role}Neutral`]} ${active ? styles.poseHidden : ''}`} src={CHARACTER_POSES[role].neutral} alt="" draggable="false" />
      <img className={`${styles.pose} ${styles[`${role}Active`]} ${active ? '' : styles.poseHidden}`} src={CHARACTER_POSES[role].active} alt="" draggable="false" />
    </>
  );
}

function CharacterLayer({ hidden, activeSpeakerId }) {
  return (
    <div className={`${styles.characters} ${hidden ? styles.charactersHidden : ''}`} aria-hidden="true">
      <div className={styles.characterShadows} />
      <Character role="xiaoming" active={activeSpeakerId === 'xiaoming'} />
      <Character role="captain" active={activeSpeakerId === 'captain'} />
      <Character role="xiaoli" active={activeSpeakerId === 'xiaoli'} />
      <span className={`${styles.nameTag} ${styles.xiaomingName}`}>小明</span>
      <span className={`${styles.nameTag} ${styles.captainName}`}>你 · 队长</span>
      <span className={`${styles.nameTag} ${styles.xiaoliName}`}>小丽</span>
    </div>
  );
}

function NarrativeDialoguePanel({ line, index, total, playback, onNext, panelRef }) {
  return (
    <section className={styles.narrativePanel} aria-label="资料卡对白" tabIndex={-1} ref={panelRef} data-scene2-dialogue>
      <div className={styles.narrativeMeta}>
        <span className={`${styles.narrativeSpeaker} ${styles[`narrative_${line.speakerId}`]}`}>{line.speaker}</span>
        <span className={styles.narrativeProgress}>{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
      </div>
      <p className={styles.narrativeText}>
        <span className={styles.srOnly}>{line.text}</span>
        <span aria-hidden="true">{playback.visibleText}{!playback.complete && <span className={styles.typeCaret} />}</span>
      </p>
      <PrimaryButton className={styles.narrativeNext} onClick={onNext} data-scene2-dialogue-next data-complete={playback.complete ? 'true' : 'false'}>
        {playback.complete ? (index === total - 1 ? UI_TEXT.openMaterials : '继续') : '显示完整'}
      </PrimaryButton>
    </section>
  );
}

export default function Scene02({ scene1ResponseId, onNext, onAnswerChange, onOperation }) {
  const [state, dispatch] = useReducer(scene02Reducer, null, createInitialState);
  const confirmLockRef = useRef(false);
  const previousViewRef = useRef(state.view);
  const dialoguePanelRef = useRef(null);
  const materialsTitleRef = useRef(null);
  const responseTitleRef = useRef(null);
  const responseGroupRef = useRef(null);
  const reactionRef = useRef(null);
  const handoffRef = useRef(null);

  const { view, dialogueIndex, openedMaterialIds, selectedOptionId } = state;
  const openingLines = useMemo(() => getScene2Opening(scene1ResponseId), [scene1ResponseId]);
  const currentLine = openingLines[dialogueIndex] ?? openingLines[0];
  const dialoguePlayback = useNarrativeLinePlayback(currentLine, view === 'dialogue');
  const selectedOption = RESPONSE.options.find(option => option.id === selectedOptionId);
  const reaction = selectedOptionId ? SCENE2_REACTIONS[selectedOptionId] : null;
  const allMaterialsOpened = openedMaterialIds.length === MATERIALS.length;
  const activeSpeakerId = view === 'dialogue' ? currentLine.speakerId : view === 'reaction' ? reaction?.speakerId : null;

  useEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    confirmLockRef.current = false;
    const target = {
      dialogue: dialoguePanelRef.current,
      materials: materialsTitleRef.current,
      response: responseTitleRef.current,
      reaction: reactionRef.current,
      handoff: handoffRef.current,
    }[view];
    target?.focus({ preventScroll: true });
  }, [view]);

  function handleDialogueNext() {
    if (view !== 'dialogue') return;
    if (!dialoguePlayback.complete) {
      dialoguePlayback.finish();
      return;
    }
    onOperation?.({
      targetElement: 'scene2_dialogue_next',
      eventType: 'dialogue_play',
      value: currentLine?.id ?? String(dialogueIndex),
    });
    dispatch({ type: 'ADVANCE_DIALOGUE' });
  }

  function handleOpenMaterial(materialId) {
    onOperation?.({
      targetElement: `scene2_material_${materialId}`,
      eventType: 'view_material',
      value: materialId,
    });
    dispatch({ type: 'OPEN_MATERIAL', materialId });
  }

  function handleSelectOption(optionId) {
    onAnswerChange?.({ team_response: optionId });
    onOperation?.({
      targetElement: 'scene2_team_response',
      eventType: 'radio_select',
      value: optionId,
    });
    dispatch({ type: 'SELECT_OPTION', optionId });
  }

  function handleConfirm() {
    if (view !== 'response' || confirmLockRef.current) return;
    if (!selectedOptionId) {
      dispatch({ type: 'MISSING_RESPONSE' });
      responseGroupRef.current?.focus({ preventScroll: true });
      return;
    }
    confirmLockRef.current = true;
    dispatch({ type: 'CONFIRM_SUCCESS', optionId: selectedOptionId });
  }

  return (
      <div className={styles.scene} data-view={view}>
        <div key={view} className={styles.backdrop} style={{ backgroundImage: `url(${BACKGROUND})` }} />
        <div key={`transition-${view}`} className={`${styles.sceneTransition} ${styles[`transition_${view}`]}`} aria-hidden="true" />
        <div className={styles.stage}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{DISPLAY.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{DISPLAY.location}</span></div>
          </header>
          <div className={styles.sceneHeading}><span className={styles.sceneBadge}>{DISPLAY.sceneLabel}</span><h1>{DISPLAY.title}</h1></div>

          <CharacterLayer hidden={view !== 'dialogue' && view !== 'reaction' && view !== 'handoff'} activeSpeakerId={activeSpeakerId} />

          {view === 'dialogue' && (
            <div className={styles.dialogueView}>
              <div className={styles.previewStack}>{MATERIALS.map(material => <PreviewCard key={material.id} material={material} active={activeSpeakerId === material.ownerId} />)}</div>
              <NarrativeDialoguePanel line={currentLine} index={dialogueIndex} total={openingLines.length} playback={dialoguePlayback} onNext={handleDialogueNext} panelRef={dialoguePanelRef} />
            </div>
          )}

          {view === 'materials' && (
            <section className={styles.workspace} aria-labelledby="materials-view-title" data-scene2-materials>
              <h2 id="materials-view-title" className={styles.srOnly} tabIndex={-1} ref={materialsTitleRef}>两张资料卡</h2>
              <div className={styles.materialCards}>
                {MATERIALS.map(material => <MaterialChoiceCard key={material.id} material={material} opened={openedMaterialIds.includes(material.id)} onOpen={handleOpenMaterial} />)}
              </div>
              <p className={styles.materialsPrompt}>{allMaterialsOpened ? UI_TEXT.bothMaterialsRead : openedMaterialIds.length === 0 ? UI_TEXT.noMaterialsRead : UI_TEXT.oneMaterialRead}</p>
              {allMaterialsOpened && <PrimaryButton className={`${styles.materialsPrimary} ${styles.guidedButton}`} onClick={() => dispatch({ type: 'OPEN_RESPONSE' })} data-scene2-open-response>{UI_TEXT.toResponse}</PrimaryButton>}
            </section>
          )}

          {view === 'response' && (
            <form className={styles.workspace} aria-labelledby="response-view-title" onSubmit={event => { event.preventDefault(); handleConfirm(); }}>
              <div className={styles.responseMaterials}>{MATERIALS.map(material => <MaterialCard key={material.id} material={material} />)}</div>
              <section className={styles.responseCard}>
                <header className={styles.responseHeader}><Avatar ownerId="captain" response /><h2 id="response-view-title" tabIndex={-1} ref={responseTitleRef}>{UI_TEXT.responseTitle}</h2></header>
                <div className={styles.responseBody}>
                  <p id="response-question" className={styles.responseQuestion}>{RESPONSE.prompt}</p>
                  <div className={styles.responseOptions} role="radiogroup" aria-labelledby="response-question" aria-describedby={state.notice ? 'scene02-notice' : undefined} tabIndex={-1} ref={responseGroupRef}>
                    {RESPONSE.options.map(option => {
                      const checked = selectedOptionId === option.id;
                      return (
                        <label key={option.id} className={`${styles.responseOption} ${checked ? styles.selected : ''}`} data-scene2-option={option.id}>
                          <input type="radio" name="team-response" value={option.id} aria-label={option.text} checked={checked} onChange={() => handleSelectOption(option.id)} />
                          <span className={styles.radioMark} aria-hidden="true" />
                          <span>{option.text}</span>
                        </label>
                      );
                    })}
                  </div>
                  <PrimaryButton type="submit" className={styles.responsePrimary} data-scene2-respond>{UI_TEXT.respond}</PrimaryButton>
                </div>
              </section>
              <button type="button" className={styles.enlargeButton} onClick={() => dispatch({ type: 'ENLARGE_MATERIALS' })}>{UI_TEXT.enlargeMaterials}</button>
            </form>
          )}

          {view === 'reaction' && selectedOption && reaction && (
            <section className={`${styles.narrativePanel} ${styles.reactionPanel}`} aria-label="伙伴回应" tabIndex={-1} ref={reactionRef} data-scene2-reaction>
              <p className={styles.replyHistory}><strong>你</strong><span>{selectedOption.text}</span></p>
              <span className={`${styles.narrativeSpeaker} ${styles[`narrative_${reaction.speakerId}`]}`}>{reaction.speaker}</span>
              <p className={styles.reactionText}>{reaction.text}</p>
              <PrimaryButton className={styles.narrativeNext} onClick={() => dispatch({ type: 'SHOW_HANDOFF' })} data-scene2-reaction-next>{UI_TEXT.reactionNext}</PrimaryButton>
            </section>
          )}

          {view === 'handoff' && (
            <section className={styles.handoffCard} aria-labelledby="scene2-handoff-title" tabIndex={-1} ref={handoffRef} data-scene2-handoff>
              <span className={styles.handoffBadge}>{SCENE2_HANDOFF.badge}</span>
              <h2 id="scene2-handoff-title">{SCENE2_HANDOFF.title}</h2>
              <p>{SCENE2_HANDOFF.note}</p>
              <PrimaryButton onClick={onNext} data-scene2-next>{UI_TEXT.next}</PrimaryButton>
            </section>
          )}

          {state.notice && <p id="scene02-notice" role="alert" className={`${styles.notice} ${styles[`notice_${view}`]}`}>{UI_TEXT[state.notice]}</p>}
        </div>
      </div>
  );

}
