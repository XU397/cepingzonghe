/* eslint-disable react-refresh/only-export-components --
   异步 chunk 入口按设计混出：default 为 3D Canvas，命名导出为同一动态
   单元内的几何/体积工具（three 生态与几何 API 单次 import 同时就绪），
   不参与 fast-refresh 的"组件模块"约定。 */
/**
 * bun 3D 呈现异步 chunk 入口：Canvas 与几何/体积工具在同一动态
 * import 单元内（three/@react-three/fiber/@react-three/drei 与 GLB
 * 资产仅经本模块进入生产 chunk，不进主包）。
 *
 * 该模块只被 components/BunFermentation3DResult.tsx 的手动动态 import
 * 与 dev Harness 静态引用；生产路径失败（chunk reject/GLB reject/
 * Canvas throw/渲染异常/context lost）由调用方统一回退原 DOM 结果。
 */
export { default } from './BunFermentation3DCanvas.jsx';
export {
  BENCH_LAYOUT,
  BUN_ORBIT_POLAR,
  BUN_VIEW,
  DISPLAY_MAX_VOLUME_ML,
  clampHours,
  createRunSnapshot,
  easeInOutCubic,
  interpolateVolumes,
  stationPositions,
  volumeToHeight,
  volumesForHours,
} from './bun3dGeometry.js';
