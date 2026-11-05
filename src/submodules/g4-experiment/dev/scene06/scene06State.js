import { CAMPUS_VIEW } from '../campus/campusData';
import { SCENE6_DIALOGUE, SCENE6_PLACES, SCENE6_REVIEW } from './scene06Content';

export const SCENE6_PACKAGE_VERSION = '1.0.0';
export const SCENE6_DEMO_ID = 'g4-campus-scene06-demo';
export const SCENE6_STORAGE_KEY = 'g4-campus-scene06-demo:v1:progress';

export const SCENE6_ZOOM_STEP = 0.15;
export const SCENE6_ZOOM_MIN = 0.7;
export const SCENE6_ZOOM_MAX = 1.6;

const PLACE_IDS = new Set(SCENE6_PLACES.map(place => place.id));

export function createScene6InitialState() {
  // 固定开始：固定对白、线索关闭、地点无预选、理由为空、地图默认视角。
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    reviewIndex: 0,
    cluesOpen: false,
    selectedPlaceId: null,
    reason: '',
    rotation: { direction: 0, key: 0 },
    elevation: CAMPUS_VIEW.default,
    zoom: 1,
    notice: null,
  };
}

export function scene06Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE': {
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE6_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1, notice: null };
      }
      return { ...state, view: 'reasoning', notice: null };
    }
    case 'SUBMIT_REASONING':
      return state.view === 'reasoning'
        ? { ...state, view: 'review', reviewIndex: 0, notice: null }
        : state;
    case 'ADVANCE_REVIEW': {
      if (state.view !== 'review') return state;
      if (state.reviewIndex < SCENE6_REVIEW.length - 1) {
        return { ...state, reviewIndex: state.reviewIndex + 1, notice: null };
      }
      return { ...state, view: 'handoff', notice: null };
    }
    case 'TOGGLE_CLUES':
      return { ...state, cluesOpen: !state.cluesOpen, notice: null };
    case 'SELECT_PLACE':
      if (state.view !== 'reasoning' || !PLACE_IDS.has(action.placeId)) return state;
      return { ...state, selectedPlaceId: action.placeId, notice: null };
    case 'SET_REASON':
      if (state.view !== 'reasoning') return state;
      return { ...state, reason: action.value, notice: null };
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
      const next = Math.min(SCENE6_ZOOM_MAX, Math.max(SCENE6_ZOOM_MIN, Math.round((state.zoom + action.delta) * 100) / 100));
      if (next === state.zoom) return state;
      return { ...state, zoom: next, notice: null };
    }
    case 'SYNC_ELEVATION':
      if (action.elevation === state.elevation) return state;
      return { ...state, elevation: action.elevation };
    case 'STORAGE_FAILURE':
      return { ...state, notice: 'storageUnavailable' };
    default:
      return state;
  }
}

export function persistScene6Progress(storage, state) {
  const record = {
    packageVersion: SCENE6_PACKAGE_VERSION,
    demoId: SCENE6_DEMO_ID,
    cluesOpen: state.cluesOpen,
    hasPlace: state.selectedPlaceId !== null,
    selectedPlaceId: state.selectedPlaceId,
    hasReason: Boolean(state.reason.trim()),
  };
  storage.setItem(SCENE6_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene6Progress(storage) {
  // 本地记录只作写入观测，打开或刷新不恢复地点、理由或视图。
  try {
    storage.getItem(SCENE6_STORAGE_KEY);
  } catch {
    return createScene6InitialState();
  }
  return createScene6InitialState();
}
