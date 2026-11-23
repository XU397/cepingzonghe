import { CAMPUS_VIEW } from '../campus/campusData';
import { REVIEW_ROUTE_EDGES, REVIEW_ROWS } from './reviewRoutes';

// 场景9/10/11 共用的“查看路线 + 相机”状态片段：当前查看与答案选择相互独立。
export const REVIEW_ZOOM_STEP = 0.15;
export const REVIEW_ZOOM_MIN = 0.7;
export const REVIEW_ZOOM_MAX = 1.6;

const VIEWABLE_IDS = new Set(REVIEW_ROWS.map(row => row.id));

export function createReviewCameraState() {
  return {
    viewRouteId: null,
    rotation: { direction: 0, key: 0 },
    elevation: CAMPUS_VIEW.default,
    zoom: 1,
  };
}

// 处理共享 action 时返回新状态；不是共享 action 时返回 undefined，由调用方继续处理。
export function reduceReviewCamera(state, action) {
  switch (action.type) {
    case 'VIEW_ROUTE':
      if (!VIEWABLE_IDS.has(action.routeId)) return state;
      if (state.viewRouteId === action.routeId) return state;
      return { ...state, viewRouteId: action.routeId, notice: null };
    case 'CAMERA_ROTATE':
      if (action.direction !== -1 && action.direction !== 1) return state;
      return {
        ...state,
        rotation: { direction: action.direction, key: state.rotation.key + 1 },
        notice: null,
      };
    case 'CAMERA_RESET': {
      if (state.rotation.direction === 0 && state.zoom === 1 && state.elevation === CAMPUS_VIEW.default) {
        return state;
      }
      return {
        ...state,
        rotation: { direction: 0, key: state.rotation.key + 1 },
        elevation: CAMPUS_VIEW.default,
        zoom: 1,
        notice: null,
      };
    }
    case 'CAMERA_ZOOM': {
      const next = Math.min(REVIEW_ZOOM_MAX, Math.max(REVIEW_ZOOM_MIN, Math.round((state.zoom + action.delta) * 100) / 100));
      if (next === state.zoom) return state;
      return { ...state, zoom: next, notice: null };
    }
    case 'SYNC_ELEVATION':
      if (action.elevation === state.elevation) return state;
      return { ...state, elevation: action.elevation };
    default:
      return undefined;
  }
}

export function reviewEdgeKeys(viewRouteId) {
  return viewRouteId ? REVIEW_ROUTE_EDGES[viewRouteId] : [];
}
