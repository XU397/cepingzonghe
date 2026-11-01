/**
 * banana 3D 呈现的几何/时间轴工具（自 g8 dev 小样提升为任务私有正式实现）。
 *
 * 只读复用正式模型 `bananaBrowningModel` 的参数域与 compute 结果
 * （不复制 RESULT_TABLE）；本模块仅被 dev Harness 与 3D 异步 chunk
 * 引用，不进入生产主包。
 */
import bananaBrowningModel from '../../models/bananaBrowningModel';

const dayParameter = bananaBrowningModel.params.find(param => param.paramName === 'days');
const dayDomain = dayParameter.domain;

export const DAY_MIN = dayDomain.min;
export const DAY_MAX = dayDomain.max;
export const DAY_STEP = dayDomain.step;
export const MS_PER_DAY = 1000;

export const BANANA_VIEW = Object.freeze({
  min: 0,
  default: 24,
  max: 48,
});

export function elevationToPolar(elevation) {
  return (90 - elevation) * Math.PI / 180;
}

export const BANANA_LAYOUT = Object.freeze({
  spacing: 2.05,
  bottomRowY: 0.06,
  topRowY: 1.98,
});

const originId = origin => origin === '海南' ? 'hainan' : 'philippines';
const conditionId = result => `${originId(result.origin)}-${Number.parseInt(result.temperature, 10)}`;

export const CONDITIONS = Object.freeze(
  bananaBrowningModel.compute({ days: DAY_MIN }).results.map(result => ({
    id: conditionId(result),
    origin: result.origin,
    temperature: result.temperature,
  }))
);

export function clampDay(value) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : DAY_MIN;
  const stepped = DAY_MIN + Math.round((safe - DAY_MIN) / DAY_STEP) * DAY_STEP;
  return Math.min(DAY_MAX, Math.max(DAY_MIN, stepped));
}

export function createRunSnapshot(day = DAY_MIN) {
  const safeDay = clampDay(day);
  const result = bananaBrowningModel.compute({ days: safeDay });
  return {
    day: safeDay,
    results: result.results.map(item => ({
      id: conditionId(item),
      origin: item.origin,
      temperature: item.temperature,
      browning: item.browning,
    })),
  };
}

export function easeInOutCubic(progress) {
  const t = Math.min(1, Math.max(0, progress));
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

function smoothstep(progress) {
  const t = Math.min(1, Math.max(0, progress));
  return t * t * (3 - 2 * t);
}

export function createTimeLapseFrames(day = DAY_MIN) {
  const targetDay = clampDay(day);
  const frames = [];
  for (let frameDay = DAY_MIN; frameDay <= targetDay; frameDay += DAY_STEP) {
    frames.push(createRunSnapshot(frameDay));
  }
  return frames;
}

export function durationForDay(day) {
  return clampDay(day) * MS_PER_DAY;
}

export function timeLapseState(animation, elapsedMs) {
  const targetDay = animation.to?.day ?? DAY_MIN;
  const elapsedDay = Math.min(targetDay, Math.max(0, Number(elapsedMs) || 0) / MS_PER_DAY);
  const hour = (6 + elapsedDay * 24) % 24;
  const daylight = Math.min(1, Math.max(0.22, 0.55 + 0.45 * Math.sin(((hour - 6) / 24) * Math.PI * 2)));
  return {
    elapsedDay,
    hour,
    daylight,
    isDay: hour >= 6 && hour < 18,
    progress: targetDay === 0 ? 0 : elapsedDay / targetDay,
  };
}

export function snapshotAtElapsed(frames, elapsedMs) {
  const lastFrame = frames[frames.length - 1];
  const elapsedDay = Math.min(lastFrame.day, Math.max(0, Number(elapsedMs) || 0) / MS_PER_DAY);
  const index = Math.min(frames.length - 1, Math.floor(elapsedDay / DAY_STEP));
  return frames[index];
}

export function browningAtElapsed(frames, index, elapsedMs) {
  const lastFrame = frames[frames.length - 1];
  const elapsedDay = Math.min(lastFrame.day, Math.max(0, Number(elapsedMs) || 0) / MS_PER_DAY);
  if (elapsedDay >= lastFrame.day) return lastFrame.results[index]?.browning ?? 0;
  const frameIndex = Math.floor(elapsedDay / DAY_STEP);
  const progress = (elapsedDay - frameIndex * DAY_STEP) / DAY_STEP;
  const start = frames[frameIndex].results[index]?.browning ?? 0;
  const target = frames[frameIndex + 1].results[index]?.browning ?? start;
  return start + (target - start) * smoothstep(progress);
}

export function formatClock(hour) {
  const totalMinutes = Math.floor((hour % 24) * 60);
  const hours = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
  const minutes = (totalMinutes % 60).toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatPercent(value) {
  return `${Math.round(Number(value || 0) * 100)}%`;
}

export function stationPositions() {
  return CONDITIONS.map((condition, index) => ({
    ...condition,
    position: [
      (index % 3 - 1) * BANANA_LAYOUT.spacing,
      index < 3 ? BANANA_LAYOUT.topRowY : BANANA_LAYOUT.bottomRowY,
      0,
    ],
  }));
}
