import type { Parameters } from '@shared/shortInquiry/types';

// The scene is a scale illustration. Compress the 18.75:1 range to keep the target
// visible at all nine settings. Equal height/focal ratios have identical footprints.
export function fieldWidth({ height, focalLength }: Parameters) {
  return height > 0 ? 4.6 * Math.sqrt(((height / 100) * 24) / focalLength) : 0;
}

export const droneY = (height: number) => 1.145 + 0.029 * height;
export const cottage = { x: -5.15, z: -2 };
export const trees = [
  [-7.8, -3.3, 1.08],
  [-6.6, 0.6, 0.72],
  [4.2, -1.65, 1.01],
  [5.3, -3.67, 1.26],
  [5.6, 0.8, 0.8],
  [6.8, 1.5, 0.68],
] as const;

export const projection = {
  azimuth: Math.PI / 12,
  elevation: Math.PI / 7.5,
  width: 21.4,
  height: 16.4,
  centerY: 4.14,
};

export function project(x: number, y: number, z: number) {
  const { azimuth, elevation, centerY } = projection;
  return [
    x * Math.cos(azimuth) - z * Math.sin(azimuth),
    (centerY - y) * Math.cos(elevation) +
      (x * Math.sin(azimuth) + z * Math.cos(azimuth)) * Math.sin(elevation),
  ];
}
