import { describe, expect, it } from 'vitest';
import { chartData, droneModel } from '../model';

describe('无人机航拍', () => {
  it('不能将地面或档位以外的参数当作有效拍照', () => {
    expect(droneModel.parameters.map(p => [p.id, p.initial])).toEqual([
      ['height', 0],
      ['focalLength', 24],
    ]);
    expect(droneModel.durationMs).toBe(0);
    for (const params of [
      { height: 0, focalLength: 24 },
      { height: 100, focalLength: 25 },
      { height: 50, focalLength: 8 },
    ]) {
      expect(droneModel.canRun(params)).toBe(false);
      expect(() => droneModel.compute(params)).toThrow();
    }
  });
});

it.each([
  [100, 8, 3.01],
  [100, 24, 1.0],
  [100, 50, 0.48],
  [200, 8, 6.03],
  [200, 24, 2.01],
  [200, 50, 0.96],
  [300, 8, 9.04],
  [300, 24, 3.01],
  [300, 50, 1.45],
])('%i米 / %i毫米下，模型与结论图均给出 %f 厘米/像素', (height, focalLength, gsd) => {
  expect(droneModel.compute({ height, focalLength })).toEqual({ gsd });
  expect(chartData.find(row => row.focalLength === focalLength)?.[`${height}米`]).toBe(gsd);
});

it('第4页保留旧拍照数组，空历史、探究题与参考曲线不向答案追加照片', () => {
  const timestamp = '2026-12-12 10:00:00';
  const runs = [
    {
      params: { height: 100, focalLength: 24 },
      result: { gsd: 1 },
      timestamp,
      expRunId: 'first',
      runIndex: 1,
    },
  ];
  expect(droneModel.history(4, runs)).toEqual({
    suffix: 'experiment_captures',
    data: [{ height: 100, focalLength: 24, gsd: 1, timestamp }],
  });
  expect(droneModel.history(4, [])).toBeNull();
  for (const n of [5, 6, 7]) expect(droneModel.history(n, runs)).toBeNull();
});
