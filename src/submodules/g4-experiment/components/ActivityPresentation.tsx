import React from 'react';
import type { TimelineItemDeclaration } from '@shared/assembly/types';
import styles from './WoodTimeline.module.css';
export function ActivityLabel({ item }: { item: TimelineItemDeclaration }) {
  return <span className={styles.number}>{item.orderIndex}</span>;
}
