import { describe, expect, it } from 'vitest';
import {
  HONEY_LAYOUT,
  HONEY_ORBIT_POLAR,
  HONEY_VIEW,
  ballYAtTime,
  clampTemperature,
  createRunSnapshot,
  fallProgress,
  stationPositions,
} from '../../components/honey3d/honey3dGeometry';

describe('honey3dGeometry', () => {
  it('uses the canonical four-sample fall-time snapshots and real lock windows', () => {
    expect(createRunSnapshot(25)).toEqual({
      temperature: 25,
      fallTimes: { 15: 16.5, 17: 5.7, 19: 2.9, 21: 1.5 },
      durationMs: 16500,
    });
    expect(createRunSnapshot(30)).toEqual({
      temperature: 30,
      fallTimes: { 15: 8.6, 17: 3.1, 19: 1.6, 21: 1.1 },
      durationMs: 8600,
    });
    expect(createRunSnapshot(45)).toEqual({
      temperature: 45,
      fallTimes: { 15: 1.6, 17: 0.7, 19: 0.4, 21: 0.3 },
      durationMs: 1600,
    });
  });

  it('clamps temperature to the formal five-degree options', () => {
    expect(clampTemperature(-20)).toBe(25);
    expect(clampTemperature(99)).toBe(45);
    expect(clampTemperature(32)).toBe(30);
    expect(clampTemperature(33)).toBe(35);
    expect(clampTemperature('not-a-number')).toBe(25);
  });

  it('moves each ball at a constant rate between the fixed start and bottom', () => {
    expect(fallProgress(-1, 16.5)).toBe(0);
    expect(fallProgress(8.25, 16.5)).toBe(0.5);
    expect(fallProgress(20, 16.5)).toBe(1);
    expect(fallProgress(0, 0)).toBe(1);
    expect(ballYAtTime(0, 16.5)).toBe(HONEY_LAYOUT.ballStartY);
    expect(ballYAtTime(8.25, 16.5)).toBeCloseTo(
      (HONEY_LAYOUT.ballStartY + HONEY_LAYOUT.ballEndY) / 2
    );
    expect(ballYAtTime(20, 16.5)).toBe(HONEY_LAYOUT.ballEndY);
  });

  it('lets shorter-duration balls reach the bottom earlier without changing their path', () => {
    const snapshot = createRunSnapshot(25);
    const slowY = ballYAtTime(1, snapshot.fallTimes[15]);
    const fastY = ballYAtTime(1, snapshot.fallTimes[21]);
    expect(fastY).toBeLessThan(slowY);
    expect(ballYAtTime(2, snapshot.fallTimes[21])).toBe(HONEY_LAYOUT.ballEndY);
    expect(ballYAtTime(2, snapshot.fallTimes[15])).toBeGreaterThan(HONEY_LAYOUT.ballEndY);
  });

  it('lays out four finite, evenly spaced stations around the center', () => {
    const stations = stationPositions();
    expect(stations.map(station => station.waterContent)).toEqual([15, 17, 19, 21]);
    stations.forEach((station, index) => {
      expect(station.position[0]).toBeCloseTo((index - 1.5) * HONEY_LAYOUT.spacing);
      station.position.forEach(value => expect(Number.isFinite(value)).toBe(true));
    });
  });

  it('orbit polar bounds satisfy the 0°-front mapping (banana 3D lesson)', () => {
    // minPolar=rad(90-maxElevation)、maxPolar=rad(90-minElevation)，且
    // 正式 elevation 域的 minElevation=0——初始 0° 正面机位（polar=90°）
    // 必须在 [minPolar, maxPolar] 内，否则首次拖拽会被 OrbitControls 钳回
    expect(HONEY_ORBIT_POLAR.minPolar).toBeCloseTo(((90 - HONEY_VIEW.max) * Math.PI) / 180);
    expect(HONEY_ORBIT_POLAR.maxPolar).toBeCloseTo(Math.PI / 2);
    expect(HONEY_ORBIT_POLAR.minPolar).toBeLessThanOrEqual(HONEY_ORBIT_POLAR.maxPolar);
    const frontPolar = ((90 - 0) * Math.PI) / 180;
    expect(frontPolar).toBeGreaterThanOrEqual(HONEY_ORBIT_POLAR.minPolar);
    expect(frontPolar).toBeLessThanOrEqual(HONEY_ORBIT_POLAR.maxPolar);
  });
});
