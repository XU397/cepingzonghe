import { calculateFallTime } from '../../components/physicsModel';
import {
  TEMPERATURE_OPTIONS,
  WATER_CONTENT_OPTIONS,
} from '../../models/honeyViscosityModel';

export const HONEY_VIEW = Object.freeze({
  min: 12,
  default: 26,
  max: 52,
});

/**
 * 正式画布拖拽的极角约束：elevation 域取 0..max（初始 0° 正面必须在
 * 界内，否则 OrbitControls 首次交互会把相机钳回造成视角突跳——香蕉
 * 3D 教训）。映射公式：minPolar=rad(90-maxElevation)、
 * maxPolar=rad(90-minElevation)，minElevation=0。
 */
export const HONEY_ORBIT_POLAR = Object.freeze({
  minPolar: ((90 - HONEY_VIEW.max) * Math.PI) / 180,
  maxPolar: ((90 - 0) * Math.PI) / 180,
});

export const HONEY_LAYOUT = Object.freeze({
  spacing: 1.8,
  cylinderBaseY: 0.52,
  cylinderHeight: 2.55,
  liquidHeight: 2.295,
  ballRadius: 0.13,
  ballStartY: 2.91,
  ballEndY: 0.69,
});

export function clampTemperature(temperature) {
  const numeric = Number(temperature);
  const safe = Number.isFinite(numeric) ? numeric : TEMPERATURE_OPTIONS[0];
  const index = Math.round((safe - TEMPERATURE_OPTIONS[0]) / 5);
  return TEMPERATURE_OPTIONS[
    Math.min(TEMPERATURE_OPTIONS.length - 1, Math.max(0, index))
  ];
}

export function fallTimesForTemperature(temperature) {
  const safeTemperature = clampTemperature(temperature);
  return Object.fromEntries(
    WATER_CONTENT_OPTIONS.map(waterContent => [
      String(waterContent),
      calculateFallTime(waterContent, safeTemperature),
    ])
  );
}

export function createRunSnapshot(temperature = TEMPERATURE_OPTIONS[0]) {
  const safeTemperature = clampTemperature(temperature);
  const fallTimes = fallTimesForTemperature(safeTemperature);
  return {
    temperature: safeTemperature,
    fallTimes,
    durationMs: Math.round(Math.max(...Object.values(fallTimes)) * 1000),
  };
}

export function fallProgress(elapsedSeconds, fallTimeSeconds) {
  const elapsed = Number(elapsedSeconds);
  const duration = Number(fallTimeSeconds);
  if (!Number.isFinite(duration) || duration <= 0) return 1;
  if (!Number.isFinite(elapsed)) return 0;
  return Math.min(1, Math.max(0, elapsed / duration));
}

export function ballYAtTime(elapsedSeconds, fallTimeSeconds) {
  const progress = fallProgress(elapsedSeconds, fallTimeSeconds);
  return HONEY_LAYOUT.ballStartY
    + (HONEY_LAYOUT.ballEndY - HONEY_LAYOUT.ballStartY) * progress;
}

/**
 * marker 声明态（供探针 JSX 与测试共用）：有运行快照且不在连续运行
 * （含 reduced-motion 与冷加载加载超时直达终态）时输出终点；运行中输出
 * 起始态由 useFrame/effect 连续覆盖；无快照（初始/重置）保持零态。
 * Html portal 晚挂/重挂时命令式补写可能落空或被初始字面量覆盖，声明值
 * 保证 data-ball-* 探针与当前 props 语义一致（终态不陈旧）。
 */
export function ballMarkerState(animation, running, reducedMotion) {
  const settled = Boolean(animation?.snapshot) && (!running || reducedMotion);
  return settled
    ? { y: HONEY_LAYOUT.ballEndY, progress: 1 }
    : { y: HONEY_LAYOUT.ballStartY, progress: 0 };
}

export function stationPositions() {
  const center = (WATER_CONTENT_OPTIONS.length - 1) / 2;
  return WATER_CONTENT_OPTIONS.map((waterContent, index) => ({
    waterContent,
    position: [(index - center) * HONEY_LAYOUT.spacing, 0, 0],
  }));
}
