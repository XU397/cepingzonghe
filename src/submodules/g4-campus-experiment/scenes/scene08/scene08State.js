import { CAMPUS_VIEW } from '../campus/campusData';
import { SCENE8_ROUTE_IDS } from './scene08Data';
import { SCENE8_DIALOGUE, SCENE8_REVIEW } from './scene08Content';

export const SCENE8_ZOOM_STEP = 0.15;
export const SCENE8_ZOOM_MIN = 0.7;
export const SCENE8_ZOOM_MAX = 1.6;

const VIEWABLE_ROUTE_IDS = new Set(SCENE8_ROUTE_IDS);

export function createScene8InitialState() {
  // 初始为固定对白、中性全图和空回答；“当前查看路线”只是地图对照状态。
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    reviewIndex: 0,
    viewRouteId: null,
    reason: '',
    rotation: { direction: 0, key: 0 },
    elevation: CAMPUS_VIEW.default,
    zoom: 1,
  };
}

export function scene08Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE8_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return { ...state, view: 'response' };
    case 'SUBMIT_RESPONSE':
      if (state.view !== 'response') return state;
      return { ...state, view: 'review', reviewIndex: 0 };
    case 'ADVANCE_REVIEW':
      if (state.view !== 'review') return state;
      if (state.reviewIndex < SCENE8_REVIEW.length - 1) {
        return { ...state, reviewIndex: state.reviewIndex + 1 };
      }
      return { ...state, view: 'handoff' };
    case 'VIEW_ROUTE':
      if (!VIEWABLE_ROUTE_IDS.has(action.routeId)) return state;
      if (state.viewRouteId === action.routeId) return state;
      return { ...state, viewRouteId: action.routeId };
    case 'SET_REASON':
      if (state.view !== 'response' || state.reason === action.value) return state;
      return { ...state, reason: action.value };
    case 'CAMERA_ROTATE':
      if (action.direction !== -1 && action.direction !== 1) return state;
      return {
        ...state,
        rotation: { direction: action.direction, key: state.rotation.key + 1 },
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
      };
    }
    case 'CAMERA_ZOOM': {
      const next = Math.min(SCENE8_ZOOM_MAX, Math.max(SCENE8_ZOOM_MIN, Math.round((state.zoom + action.delta) * 100) / 100));
      if (next === state.zoom) return state;
      return { ...state, zoom: next };
    }
    case 'SYNC_ELEVATION':
      if (action.elevation === state.elevation) return state;
      return { ...state, elevation: action.elevation };
    default:
      return state;
  }
}
