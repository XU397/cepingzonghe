import type { SceneProps } from '@shared/shortInquiry/types';
import { validateHeightLevel, WIND_SPEED_DATA } from './constants/windSpeedData';

export const zones = ['withPanel', 'noPanel'] as const;
export const zoneName = { withPanel: '有板区', noPanel: '无板区' };

export function observation(scene: SceneProps, zone: typeof zones[number]) {
  const { params: { height }, running, progress, result, reducedMotion } = scene;
  // 动画只取当前高度的速率比例，无法创建运行，也不控制读数时机。
  const speed = validateHeightLevel(height) && running ? WIND_SPEED_DATA[height][zone] : result?.[zone];
  const motion = running && !reducedMotion && speed ? progress * speed : 0;
  return {
    rise: validateHeightLevel(height) ? height / 100 : 0,
    angle: motion * Math.PI * 2,
    air: speed ? Array.from({ length: 14 }, (_, index) => ({
      x: ((index * 0.618 + motion * 0.62) % 1 - 0.5) * 3.68,
      y: 0.26 + ((index * 13) % 19) * 0.116,
      length: 0.13 + speed * 0.15 + (index % 3) * 0.09,
    })) : [],
  };
}
