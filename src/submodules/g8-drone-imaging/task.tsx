import React from 'react';
import type { ShortTask } from '@shared/shortInquiry/types';
import { TASK_DECLARATION, timing } from './declaration';
import { MIN_CHARS, PAGE_CONFIGS } from './mapping';
import { droneModel } from './model';
import { restoreLegacy } from './legacyRecovery';
import { DroneIllustration } from './components/DroneIllustration';
import { AerialPhoto, ReferenceGraph } from './components/DroneMaterials';
import styles from './styles/Flight.module.css';

export const task: ShortTask = {
  declaration: TASK_DECLARATION,
  mapping: PAGE_CONFIGS,
  ...timing,
  minChars: { design: MIN_CHARS, reason: MIN_CHARS },
  trimForLength: true,
  submitNotice: '已确认',
  accent: '#126c86',
  coverClassName: styles.cover,
  restoreLegacy,
  media: { 2: AerialPhoto, 7: ReferenceGraph },
  experiment: {
    ...droneModel,
    Svg: DroneIllustration,
    loadScene: () => import('./components/DroneScene'),
    renderReading: ({ result }) => (
      <span>地面采样距离（GSD） <strong>{result ? result.gsd.toFixed(2) + ' 厘米/像素' : '未测量'}</strong></span>
    ),
  },
};
