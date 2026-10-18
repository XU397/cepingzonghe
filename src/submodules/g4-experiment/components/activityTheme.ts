import type { TimelineItemDeclaration } from '@shared/assembly/types';
import type { CSSProperties } from 'react';

export const ACTIVITY_COLORS = ['#1d4ed8', '#b45309', '#4b5563', '#15803d', '#be185d'];
export const ACTIVITY_SYMBOLS = ['①', '②', '③', '④', '⑤'];
export const activityStyle = (item: TimelineItemDeclaration) =>
  ({
    '--activity-color': ACTIVITY_COLORS[item.orderIndex - 1] ?? '#4b5563',
  }) as CSSProperties;
