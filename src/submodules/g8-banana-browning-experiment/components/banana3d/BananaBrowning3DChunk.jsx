/* eslint-disable react-refresh/only-export-components --
   异步 chunk 入口按设计混出：default 为 3D Canvas，命名导出为同一动态
   单元内的几何/时间轴工具（three 生态与几何 API 单次 import 同时就绪），
   不参与 fast-refresh 的"组件模块"约定。 */
/**
 * banana 3D 呈现异步 chunk 入口：Canvas 与几何/时间轴工具在同一动态
 * import 单元内（three/@react-three/fiber/@react-three/drei 与 GLB 资产
 * 仅经本模块进入生产 chunk，不进主包）。
 *
 * 该模块只被 components/BananaBrowning3DResult.jsx 的手动动态 import
 * 与 dev Harness 静态引用；生产路径失败（chunk reject/GLB reject/
 * Canvas throw/渲染异常/context lost）由调用方统一回退 SVG。
 */
export { default } from './BananaBrowning3DCanvas.jsx';
export {
  BANANA_VIEW,
  CONDITIONS,
  DAY_MAX,
  DAY_MIN,
  DAY_STEP,
  MS_PER_DAY,
  browningAtElapsed,
  clampDay,
  createRunSnapshot,
  createTimeLapseFrames,
  durationForDay,
  easeInOutCubic,
  formatClock,
  formatPercent,
  snapshotAtElapsed,
  stationPositions,
  timeLapseState,
} from './banana3dGeometry.js';
