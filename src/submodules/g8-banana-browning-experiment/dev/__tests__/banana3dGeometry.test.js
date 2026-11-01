import { describe, expect, it } from 'vitest';
import {
  BANANA_LAYOUT,
  BANANA_VIEW,
  browningAtElapsed,
  clampDay,
  createRunSnapshot,
  createTimeLapseFrames,
  durationForDay,
  elevationToPolar,
  formatClock,
  snapshotAtElapsed,
  stationPositions,
  timeLapseState,
} from '../../components/banana3d/banana3dGeometry';

describe('banana3dGeometry', () => {
  it('uses the canonical six-condition snapshots from the formal model', () => {
    const initial = createRunSnapshot(0);
    expect(initial.day).toBe(0);
    expect(initial.results.map(result => result.browning)).toEqual([0, 0, 0, 0, 0, 0]);

    const sixDays = createRunSnapshot(6);
    expect(sixDays.results.map(result => result.browning)).toEqual([0.35, 0.04, 0.06, 0.65, 0.03, 0.05]);
    expect(sixDays.results.map(result => result.id)).toEqual([
      'hainan-2',
      'hainan-10',
      'hainan-18',
      'philippines-2',
      'philippines-10',
      'philippines-18',
    ]);
    expect(createRunSnapshot(15).results.map(result => result.browning)).toEqual([1, 0.33, 0.46, 1, 0.25, 0.27]);
  });

  it('clamps and rounds to the formal three-day options', () => {
    expect(clampDay(-9)).toBe(0);
    expect(clampDay(99)).toBe(15);
    expect(clampDay(4)).toBe(3);
    expect(clampDay(5)).toBe(6);
    expect(clampDay('not-a-number')).toBe(0);
  });

  it('creates every intermediate observation frame and a one-second-per-day duration', () => {
    const frames = createTimeLapseFrames(6);
    expect(frames.map(frame => frame.day)).toEqual([0, 3, 6]);
    expect(durationForDay(6)).toBe(6000);
    expect(durationForDay(15)).toBe(15000);
    expect(createTimeLapseFrames(15)).toHaveLength(6);
  });

  it('updates exact readouts only at three-day observation points', () => {
    const frames = createTimeLapseFrames(6);
    expect(snapshotAtElapsed(frames, 2999).day).toBe(0);
    expect(snapshotAtElapsed(frames, 3000).day).toBe(3);
    expect(snapshotAtElapsed(frames, 5999).day).toBe(3);
    expect(snapshotAtElapsed(frames, 6000).day).toBe(6);
    expect(snapshotAtElapsed(frames, 9000).day).toBe(6);
  });

  it('interpolates banana browning within each observation segment', () => {
    const frames = createTimeLapseFrames(6);
    expect(browningAtElapsed(frames, 0, 0)).toBe(0);
    expect(browningAtElapsed(frames, 0, 750)).toBeCloseTo(0.0078125);
    expect(browningAtElapsed(frames, 0, 1500)).toBeCloseTo(0.025);
    expect(browningAtElapsed(frames, 0, 2250)).toBeCloseTo(0.0390625);
    expect(browningAtElapsed(frames, 0, 3000)).toBeCloseTo(0.05);
    expect(browningAtElapsed(frames, 0, 4500)).toBeCloseTo(0.20);
    expect(browningAtElapsed(frames, 3, 4500)).toBeCloseTo(0.34);
    expect(browningAtElapsed(frames, 0, 6000)).toBe(0.35);
  });

  it('maps elevation limits to an ordered OrbitControls polar range', () => {
    const minPolar = elevationToPolar(BANANA_VIEW.max);
    const maxPolar = elevationToPolar(BANANA_VIEW.min);
    expect(minPolar).toBeLessThan(maxPolar);
    expect(elevationToPolar(0)).toBeCloseTo(Math.PI / 2);
    expect(elevationToPolar(BANANA_VIEW.default)).toBeCloseTo(Math.PI * 66 / 180);
  });

  it('maps each simulated day to a 24-hour clock and synchronized daylight', () => {
    const animation = { to: { day: 6 } };
    const start = timeLapseState(animation, 0);
    expect(start.elapsedDay).toBe(0);
    expect(start.hour).toBe(6);
    expect(start.isDay).toBe(true);
    expect(formatClock(start.hour)).toBe('06:00');

    const midnight = timeLapseState(animation, 750);
    expect(midnight.elapsedDay).toBe(0.75);
    expect(midnight.hour).toBe(0);
    expect(midnight.isDay).toBe(false);
    expect(midnight.daylight).toBeLessThan(start.daylight);
    expect(formatClock(midnight.hour)).toBe('00:00');

    expect(timeLapseState(animation, 1000).hour).toBe(6);
    expect(timeLapseState(animation, 99999).elapsedDay).toBe(6);
  });

  it('lays out two origin rows with three finite temperature stations each', () => {
    const stations = stationPositions();
    expect(stations).toHaveLength(6);
    expect(stations.slice(0, 3).every(station => station.position[1] === BANANA_LAYOUT.topRowY)).toBe(true);
    expect(stations.slice(3).every(station => station.position[1] === BANANA_LAYOUT.bottomRowY)).toBe(true);
    stations.forEach((station, index) => {
      expect(station.position[0]).toBeCloseTo((index % 3 - 1) * BANANA_LAYOUT.spacing);
      station.position.forEach(value => expect(Number.isFinite(value)).toBe(true));
    });
  });
});
