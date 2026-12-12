import type { ShortExperiment } from '@shared/shortInquiry/types';
import { ANIMATION_DURATION, getWindSpeedData, HEIGHT_LEVELS, validateHeightLevel } from './constants/windSpeedData.ts';

export const MODEL_REF = { modelId: 'pv_sand_wind', modelVersion: '1.0.0' };

export const windModel = {
  ...MODEL_REF,
  parameters: [{ id: 'height', label: '观测高度', unit: '厘米', initial: 0, values: HEIGHT_LEVELS, control: 'stepper' }],
  durationMs: ANIMATION_DURATION,
  runLabel: '开始',
  allowResetWhileRunning: true,
  carryObservation: false,
  canRun: ({ height }) => validateHeightLevel(height),
  compute({ height }) {
    if (!validateHeightLevel(height)) throw new RangeError('请先选择有效的观测高度');
    return { ...getWindSpeedData(height) };
  },
} satisfies Omit<ShortExperiment, 'Svg' | 'loadScene' | 'renderReading' | 'history'>;
