import { describe, expect, it } from 'vitest';
import {
  BENCH_LAYOUT,
  BUN_ORBIT_POLAR,
  BUN_VIEW,
  DISPLAY_MAX_VOLUME_ML,
  clampHours,
  createRunSnapshot,
  easeInOutCubic,
  interpolateVolumes,
  stationPositions,
  volumeToHeight,
} from '../../components/bun3d/bun3dGeometry';

describe('bun3dGeometry', () => {
  it('uses the canonical five-temperature fermentation snapshots', () => {
    expect(createRunSnapshot(1)).toEqual({
      hours: 1,
      volumes: { 20: 70, 25: 70, 30: 70, 35: 70, 40: 70 },
    });
    expect(createRunSnapshot(3)).toEqual({
      hours: 3,
      volumes: { 20: 75, 25: 105, 30: 98, 35: 95, 40: 70 },
    });
    expect(createRunSnapshot(8)).toEqual({
      hours: 8,
      volumes: { 20: 115, 25: 123, 30: 125, 35: 122, 40: 74 },
    });
  });

  it('clamps invalid and out-of-range fermentation hours', () => {
    expect(clampHours(-4)).toBe(1);
    expect(clampHours(99)).toBe(8);
    expect(clampHours(3.6)).toBe(4);
    expect(clampHours('not-a-number')).toBe(1);
    expect(createRunSnapshot(0).hours).toBe(1);
  });

  it('maps volume to a bounded dough height on the original 250ml cylinder scale', () => {
    // 满量程与原 DOM 量筒一致（CYLINDER_MAX_VOLUME_ML=250），不再用 150ml
    expect(DISPLAY_MAX_VOLUME_ML).toBe(250);
    expect(volumeToHeight(-1)).toBe(0);
    expect(volumeToHeight(70)).toBeCloseTo(BENCH_LAYOUT.cylinderHeight * (70 / 250));
    expect(volumeToHeight(125)).toBeCloseTo(BENCH_LAYOUT.cylinderHeight * (125 / 250));
    expect(volumeToHeight(250)).toBe(BENCH_LAYOUT.cylinderHeight);
    expect(volumeToHeight(999)).toBe(BENCH_LAYOUT.cylinderHeight);
  });

  it('interpolates every station from the previous snapshot to the next', () => {
    const start = createRunSnapshot(3).volumes;
    const target = createRunSnapshot(8).volumes;
    expect(interpolateVolumes(start, target, 0)).toEqual(start);
    expect(interpolateVolumes(start, target, 1)).toEqual(target);
    expect(interpolateVolumes(start, target, 0.5)).toEqual({
      20: 95, 25: 114, 30: 111.5, 35: 108.5, 40: 72,
    });
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });

  it('lays out five finite, evenly spaced stations around the center', () => {
    const stations = stationPositions();
    expect(stations.map(station => station.temperature)).toEqual([20, 25, 30, 35, 40]);
    expect(stations.map(station => station.position[0])).toEqual([-3.44, -1.72, 0, 1.72, 3.44]);
    stations.forEach(station => station.position.forEach(value => expect(Number.isFinite(value)).toBe(true)));
  });

  it('orbit polar bounds satisfy the 0°-front mapping (banana 3D lesson)', () => {
    // minPolar=rad(90-maxElevation)、maxPolar=rad(90-minElevation)，且
    // 正式 elevation 域的 minElevation=0——初始 0° 正面机位（polar=90°）
    // 必须在 [minPolar, maxPolar] 内，否则首次拖拽会被 OrbitControls 钳回
    expect(BUN_ORBIT_POLAR.minPolar).toBeCloseTo(((90 - BUN_VIEW.max) * Math.PI) / 180);
    expect(BUN_ORBIT_POLAR.maxPolar).toBeCloseTo(Math.PI / 2);
    expect(BUN_ORBIT_POLAR.minPolar).toBeLessThanOrEqual(BUN_ORBIT_POLAR.maxPolar);
    const frontPolar = ((90 - 0) * Math.PI) / 180;
    expect(frontPolar).toBeGreaterThanOrEqual(BUN_ORBIT_POLAR.minPolar);
    expect(frontPolar).toBeLessThanOrEqual(BUN_ORBIT_POLAR.maxPolar);
  });
});
