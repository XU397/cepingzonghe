import {
  CYLINDER_MAX_VOLUME_ML,
  INITIAL_VOLUME_ML,
  TEMPERATURES,
  TIME_MAX_HOURS,
  TIME_MIN_HOURS,
  VOLUME_DATA,
} from '../../models/bunFermentationModel';

export const BUN_VIEW = Object.freeze({
  min: 12,
  default: 28,
  max: 56,
});

/**
 * 正式画布拖拽的极角约束：elevation 域取 0..max（初始 0° 正面必须在
 * 界内，否则 OrbitControls 首次交互会把相机钳回造成视角突跳——香蕉
 * 3D 教训）。映射公式：minPolar=rad(90-maxElevation)、
 * maxPolar=rad(90-minElevation)，minElevation=0。
 */
export const BUN_ORBIT_POLAR = Object.freeze({
  minPolar: ((90 - BUN_VIEW.max) * Math.PI) / 180,
  maxPolar: ((90 - 0) * Math.PI) / 180,
});

/** 3D 量筒满量程与原 DOM 量筒一致（CYLINDER_MAX_VOLUME_ML=250ml）：
 *  面团高度=体积/250，刻度 50/100/150/200 对应原 DOM 五等分刻度线 */
export const DISPLAY_MAX_VOLUME_ML = CYLINDER_MAX_VOLUME_ML;

export const BENCH_LAYOUT = Object.freeze({
  spacing: 1.72,
  // Usable height from the glass inner bottom (0.51) to the rim (2.74).
  cylinderHeight: 2.23,
  doughModelHeight: 1.92,
  cylinderBaseY: 0.51,
});

export function clampHours(hours) {
  const numeric = Number(hours);
  const safe = Number.isFinite(numeric) ? Math.round(numeric) : TIME_MIN_HOURS;
  return Math.min(TIME_MAX_HOURS, Math.max(TIME_MIN_HOURS, safe));
}

export function volumesForHours(hours) {
  const table = VOLUME_DATA[clampHours(hours)] || VOLUME_DATA[TIME_MIN_HOURS];
  return Object.fromEntries(
    TEMPERATURES.map(temperature => [
      String(temperature),
      table[temperature] ?? INITIAL_VOLUME_ML,
    ])
  );
}

export function createRunSnapshot(hours = TIME_MIN_HOURS) {
  const safeHours = clampHours(hours);
  return {
    hours: safeHours,
    volumes: volumesForHours(safeHours),
  };
}

export function volumeToHeight(volume) {
  const numeric = Number(volume);
  const safe = Number.isFinite(numeric) ? numeric : INITIAL_VOLUME_ML;
  const ratio = Math.min(1, Math.max(0, safe / DISPLAY_MAX_VOLUME_ML));
  return ratio * BENCH_LAYOUT.cylinderHeight;
}

/**
 * marker 声明态（供探针 JSX 与测试共用）：不在连续运行（含 reduced-motion
 * 与冷加载加载超时直达终态）时输出 animation.to 终态；运行中输出起始态由
 * useFrame/effect 连续覆盖。Html portal 晚挂/重挂时命令式补写可能落空或被
 * 初始字面量覆盖，声明值保证 data-dough-* 探针与当前 props 语义一致
 * （终态不陈旧）。
 */
export function doughMarkerState(animation, running, reducedMotion, key) {
  const settled = !running || reducedMotion;
  const volume = settled
    ? animation.to[key]
    : (animation.from?.[key] ?? INITIAL_VOLUME_ML);
  return { volume, height: volumeToHeight(volume) };
}

export function easeInOutCubic(progress) {
  const t = Math.min(1, Math.max(0, progress));
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

export function interpolateVolumes(start, target, progress) {
  const t = Math.min(1, Math.max(0, progress));
  return Object.fromEntries(
    TEMPERATURES.map(temperature => {
      const key = String(temperature);
      const from = Number(start?.[key] ?? INITIAL_VOLUME_ML);
      const to = Number(target?.[key] ?? INITIAL_VOLUME_ML);
      return [key, from + (to - from) * t];
    })
  );
}

export function stationPositions() {
  const center = (TEMPERATURES.length - 1) / 2;
  return TEMPERATURES.map((temperature, index) => ({
    temperature,
    position: [(index - center) * BENCH_LAYOUT.spacing, 0, 0],
  }));
}
