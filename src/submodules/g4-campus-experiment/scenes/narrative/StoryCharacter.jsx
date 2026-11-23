import React from 'react';
import { CHARACTER_POSES } from '../scene02/scene02Assets';
import styles from './StoryCharacter.module.css';

export default function StoryCharacter({ role, name, active, className = '', testId = 'narrative' }) {
  const testAttributes = {
    [`data-${testId}-character`]: role,
    [`data-${testId}-speaking`]: active ? 'true' : 'false',
  };

  return (
    <figure className={`${styles.person} ${className} ${active ? styles.personActive : ''}`} {...testAttributes}>
      <img
        className={`${styles.pose} ${active ? styles.poseHidden : ''}`}
        src={CHARACTER_POSES[role].neutral}
        alt=""
        draggable="false"
      />
      <img
        className={`${styles.pose} ${active ? '' : styles.poseHidden}`}
        src={CHARACTER_POSES[role].active}
        alt=""
        draggable="false"
      />
      <figcaption className={styles.personName}>{name}</figcaption>
    </figure>
  );
}
