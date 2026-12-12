export { randomSource } from '@shared/experiment/observation/randomSource';
// 两种视图使用同一套筒口夹具位置。0.1 秒的入液前动作包含在原落球用时内。
export const ballRadius = 16.6;
export const releaseY = 9;
const floorY = 305;
const airTime = 0.1;
export const surfaceProgress = (106 - ballRadius - releaseY) / (floorY - releaseY);
export const ballY = progress => releaseY + (floorY - releaseY) * progress;
export function fallProgress(time, seconds) {
  if (time >= seconds) return 1;
  if (time < airTime) return surfaceProgress * (time / airTime) ** 2;
  return surfaceProgress + ((1 - surfaceProgress) * (time - airTime)) / (seconds - airTime);
}
// 钢球尚未触及蜂蜜时四组的轨迹完全相同。夹爪同时向外滑动，保持张开至重置。
export function jawTravel(progress) {
  const phase = Math.sqrt(Math.min(1, progress / surfaceProgress));
  return 13 * (1 - (1 - phase) ** 2);
}
export const tickY = ml => 322 - 1.08 * ml;
export const marks = Array.from({ length: 25 }, (_, i) => (i + 1) * 10);
