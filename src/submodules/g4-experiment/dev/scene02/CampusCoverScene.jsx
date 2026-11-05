import React from 'react';
import styles from './Scene02Demo.module.css';
import { COVER_CHARACTERS } from './scene02Assets';
import { COVER } from './scene02Content';
import { useCoverStoryPlayback } from './useScenePlayback';

// 封面视图从 Scene02Demo 抽离为独立组件：DEMO 与正式子模块（g4-campus-experiment
// 的 cover 逻辑页）共用同一份 DOM 结构与样式，保证两处封面行为一致。
// DOM 与原 Scene02Demo 内部 CoverView 完全一致，未传新 props 时行为不变。

function FlagIcon() {
  return (
    <svg viewBox="0 0 28 32" aria-hidden="true" className={styles.flagIcon}>
      <path d="M5 29V3m2 2h17l-5 7 5 7H7" />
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

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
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

export default function CampusCoverScene({ titleRef, prologue, onStart, onMeetTeam }) {
  const storyText = prologue ? COVER.prologueText : COVER.storyText;
  const storyPlayback = useCoverStoryPlayback(storyText);
  const handlePrimary = prologue ? onMeetTeam : onStart;

  return (
    <section className={`${styles.coverView} ${prologue ? styles.coverViewPrologue : ''}`} aria-labelledby="cover-title" data-cover-phase={prologue ? 'prologue' : 'cover'}>
      <p className={styles.coverBadge}><FlagIcon /><span>{COVER.badge}</span></p>
      <h1 id="cover-title" className={styles.coverTitle} tabIndex={-1} ref={titleRef}>
        {COVER.title}
        <svg className={styles.coverTitleStroke} viewBox="0 0 300 24" aria-hidden="true" preserveAspectRatio="none"><path d="M6 17 C 72 7, 158 5, 294 11" /></svg>
      </h1>
      <div className={styles.coverCharacterLayer} aria-hidden="true">
        {COVER.characters.map(({ id }, index) => (
          <img key={id} className={`${styles.coverCharacter} ${styles[`cover_${id}`]}`} style={{ animationDelay: `${index * 110}ms` }} src={COVER_CHARACTERS[id]} alt="" draggable="false" />
        ))}
      </div>
      <div className={styles.coverNameTags}>
        {COVER.characters.map(({ id, name }) => <span key={id} className={`${styles.coverNameTag} ${styles[`coverTag_${id}`]}`}>{name}</span>)}
      </div>
      <footer className={styles.coverStoryPanel}>
        <div className={styles.coverStoryBody}>
          <p className={styles.coverStoryBadge}><BookIcon /><span>{prologue ? COVER.prologueLabel : COVER.storyLabel}</span></p>
          {storyPlayback.complete ? (
            <p className={styles.coverStoryLine}><span>{storyText}</span></p>
          ) : (
            <button type="button" className={`${styles.coverStoryLine} ${styles.coverStoryReveal}`} onClick={storyPlayback.finish} aria-label="显示完整故事" data-cover-reveal>
              <span aria-hidden="true">{storyText.slice(0, storyPlayback.count)}<span className={styles.typeCaret} /></span>
            </button>
          )}
        </div>
        {storyPlayback.complete && (
          <PrimaryButton className={`${styles.coverPrimary} ${styles.guidedButton}`} onClick={handlePrimary} {...(prologue ? { 'data-cover-meet': true } : { 'data-cover-start': true })}>
            {prologue ? COVER.meetTeam : COVER.startStory}
          </PrimaryButton>
        )}
      </footer>
    </section>
  );
}
