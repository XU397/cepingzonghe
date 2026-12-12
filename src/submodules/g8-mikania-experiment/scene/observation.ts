import type { SceneProps } from '@shared/shortInquiry/types';
import { getSproutedSeedCount } from '../utils/experimentData.js';

// Fixed overhead projection. World coordinates are shared by the two renderers.
export const VIEW = {
  width: 740,
  height: 384,
  centerX: 365,
  centerY: 207,
  sin: 0.83,
  cos: Math.sqrt(1 - 0.83 ** 2),
};
export const projectY = (y: number, z: number) => VIEW.centerY + z * VIEW.sin - y * VIEW.cos;

const rows = [6, 8, 10, 12, 14, 14, 12, 10, 8, 6];
export const SEEDS = rows
  .flatMap((size, row) =>
    Array.from({ length: size }, (_, col) => ({
      x: (col - (size - 1) / 2) * 23,
      z: (row - 4.5) * 31.5,
    }))
  )
  .map(({ x, z }, id) => ({
    id,
    x,
    z,
    angle: ((((id * 53) % 85) - 42) * Math.PI) / 180,
    // A permutation modulo 100. Increasing rates reveal a stable subset of the same seeds.
    rank: (id * 37 + 13) % 100,
  }));

function ramp(t: number, start: number, end: number) {
  const a = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return a * a * (3 - 2 * a);
}

export function observe({ params, result, running, reducedMotion, progress }: SceneProps) {
  const reading = running ? null : result;
  const t = running && !reducedMotion ? progress : 0;
  // The clock may reach 1 before the completed run is published. Keep the final
  // sprout and the numeric reading for that publication, even at this boundary.
  let sprouts = reading?.sproutedCount ?? 0;
  if (t > 0.65) {
    const count = getSproutedSeedCount(params.concentration, params.days);
    sprouts = Math.ceil(Math.max(0, count - 1) * ramp(t, 0.65, 1));
  }
  const reach = ramp(t, 0, 0.235) - ramp(t, 0.51, 0.72);
  const x = 152 - reach * 132;
  const y = 36 + reach * 50;
  const z = -37 + reach * 60;
  const fall = Math.max(0, Math.min(1, (t - 0.375) / 0.14));
  return {
    x,
    y,
    z,
    squeeze: ramp(t, 0.24, 0.36) - ramp(t, 0.39, 0.5),
    dropY: y - 5 - (y - 26) * fall * fall,
    dropSize: ramp(t, 0.27, 0.365) - ramp(t, 0.505, 0.525),
    ripple: ramp(t, 0.51, 0.66),
    moisture: reading ? 1 : ramp(t, 0.51, 0.94),
    sprouts,
    rate: reading?.germinationRate ?? null,
  };
}
