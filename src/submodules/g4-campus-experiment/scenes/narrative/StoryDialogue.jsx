import React from 'react';
import { AVATARS } from '../scene02/scene02Assets';
import useNarrativeLinePlayback from './useNarrativeLinePlayback';
import styles from './StoryDialogue.module.css';

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
    </svg>
  );
}

// 地图叙事页共用的紧凑单句对白：内容完整显示后才能继续。
export default function StoryDialogue({ line, index, total, onNext, testId, lastLabel = '继续', className = '' }) {
  const playback = useNarrativeLinePlayback(line);
  const isLast = index === total - 1;
  const attributes = {
    [`data-${testId}-dialogue`]: line.id,
  };
  const nextAttributes = {
    [`data-${testId}-dialogue-next`]: true,
    'data-complete': playback.complete ? 'true' : 'false',
  };

  return (
    <section className={`${styles.dialoguePanel} ${className}`} aria-label={`${line.name}的对白`} {...attributes}>
      <div className={styles.dialogueMeta}>
        <span className={`${styles.speakerBadge} ${styles[`speaker_${line.speakerId}`]}`}>
          <img src={AVATARS[line.speakerId]} alt="" />
          <strong>{line.name}</strong>
        </span>
        <span className={styles.dialogueProgress} aria-label={`对话进度，第 ${index + 1} 句，共 ${total} 句`}>
          {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>
      <p className={styles.dialogueText}>
        <span className={styles.srOnly}>{line.text}</span>
        <span aria-hidden="true">
          {playback.visibleText}
          {!playback.complete && <span className={styles.typeCaret} />}
        </span>
      </p>
      <button type="button" className={styles.dialogueNext} onClick={() => (playback.complete ? onNext() : playback.finish())} {...nextAttributes}>
        <span>{playback.complete ? (isLast ? lastLabel : '继续') : '显示完整'}</span>
        <ArrowIcon />
      </button>
    </section>
  );
}
