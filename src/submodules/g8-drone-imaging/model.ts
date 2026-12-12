import type { Parameters, ShortExperiment } from '@shared/shortInquiry/types';
import { lookupGSD } from './utils/gsdLookup.ts';

export const heights = [100, 200, 300] as const;
export const focalLengths = [8, 24, 50] as const;
export const modelIdentity = { modelId: 'drone-imaging-gsd', modelVersion: '1.0.0' };

function canRun(params: Parameters): params is Parameters & {
  height: (typeof heights)[number];
  focalLength: (typeof focalLengths)[number];
} {
  return heights.some(h => h === params.height) && focalLengths.some(f => f === params.focalLength);
}

export const droneModel = {
  ...modelIdentity,
  parameters: [
    {
      id: 'height',
      label: '飞行高度',
      unit: '米',
      initial: 0,
      values: [...heights],
      control: 'buttons',
    },
    {
      id: 'focalLength',
      label: '镜头焦距',
      unit: '毫米',
      initial: 24,
      values: [...focalLengths],
      control: 'stepper',
    },
  ],
  durationMs: 0,
  runLabel: '拍照',
  canRun,
  allowResetWhileRunning: true,
  carryObservation: true,
  compute(params: Parameters) {
    if (!canRun(params)) throw new RangeError('请选择有效的飞行高度和镜头焦距。');
    return { gsd: lookupGSD(params.height, params.focalLength) };
  },
  history(subPageNum, runs) {
    if (subPageNum !== 4 || runs.length === 0) return null;
    return {
      suffix: 'experiment_captures',
      data: runs.map(({ params, result, timestamp }) => ({
        height: params.height,
        focalLength: params.focalLength,
        gsd: result.gsd,
        timestamp,
      })),
    };
  },
} satisfies Omit<ShortExperiment, 'Svg' | 'loadScene' | 'renderReading'>;

export const chartData: Array<Record<string, number>> = focalLengths.map(focalLength => ({
  focalLength,
  ...Object.fromEntries(heights.map(height => [`${height}米`, lookupGSD(height, focalLength)])),
}));
