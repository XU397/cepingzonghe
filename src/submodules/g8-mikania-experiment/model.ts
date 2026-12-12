import type { ShortExperiment } from '@shared/shortInquiry/types';
import {
  CONCENTRATION_OPTIONS,
  DAYS_RANGE,
  TOTAL_SEEDS,
  getGerminationRate,
} from './utils/experimentData.js';

export const modelReference = { modelId: 'mikania_germination', modelVersion: '1.0.0' };

export const germination: Omit<ShortExperiment, 'Svg' | 'loadScene' | 'renderReading'> = {
  ...modelReference,
  parameters: [
    {
      id: 'concentration',
      label: '菟丝子水浸液浓度',
      unit: 'mg/ml',
      initial: 0,
      values: CONCENTRATION_OPTIONS.map(({ value }) => value),
      control: 'buttons',
    },
    {
      id: 'days',
      label: '处理时间',
      unit: '天',
      initial: DAYS_RANGE.default,
      values: Array.from(
        { length: DAYS_RANGE.max - DAYS_RANGE.min + 1 },
        (_, i) => DAYS_RANGE.min + i
      ),
      control: 'stepper',
    },
  ],
  durationMs: 3500,
  runLabel: '开始',
  canRun: ({ concentration, days }) => getGerminationRate(concentration, days) !== null,
  allowResetWhileRunning: false,
  carryObservation: true,
  compute({ concentration, days }) {
    const germinationRate = getGerminationRate(concentration, days);
    if (germinationRate === null) throw new RangeError('浓度或天数超出模拟实验范围');
    return { germinationRate, sproutedCount: Math.round((germinationRate * TOTAL_SEEDS) / 100) };
  },
  history(subPageNum, runs) {
    if (subPageNum !== 4 || !runs.length) return null;
    return {
      suffix: '实验历史',
      data: {
        runs: runs.map(({ params, result, timestamp }) => ({
          concentration: `${params.concentration}mg/ml`,
          days: params.days,
          germinationRate: result.germinationRate,
          timestamp,
        })),
      },
    };
  },
};
