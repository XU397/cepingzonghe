import React from 'react';
import type { TimelineItemDeclaration } from '@shared/assembly/types';
import styles from '../styles/InteractiveFields.module.css';
import { ACTIVITY_SYMBOLS } from './activityTheme';
export function ActivityLabel({ item }: { item: TimelineItemDeclaration }) {
  return (
    <span className={styles.activityLabel}>
      {ACTIVITY_SYMBOLS[item.orderIndex - 1]}
      <br />
      {item.durationMinutes}分
    </span>
  );
}
export function MinuteAxis() {
  return (
    <div className={styles.minuteAxis} aria-hidden="true">
      {Array.from({ length: 23 }, (_, i) => (
        <span key={i} style={{ left: 40 + i * 40 }}>
          {i}
        </span>
      ))}
      <b>分钟</b>
    </div>
  );
}
