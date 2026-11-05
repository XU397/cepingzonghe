import { CAMPUS_VIEW } from '../campus/campusData';
import { SCENE5_DIALOGUE, SCENE5_REVIEW } from './scene05Content';

export const SCENE5_PACKAGE_VERSION = '1.0.0';
export const SCENE5_DEMO_ID = 'g4-campus-scene05-demo';
export const SCENE5_STORAGE_KEY = 'g4-campus-scene05-demo:v1:progress';

export const SCENE5_ZOOM_STEP = 0.15;
export const SCENE5_ZOOM_MIN = 0.7;
export const SCENE5_ZOOM_MAX = 1.6;

export function createScene5InitialState() {
  // 固定开始：固定对白、两层关闭、输入为空、地图默认视角。
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    reviewIndex: 0,
    cluesOpen: false,
    hintOpen: false,
    reason: '',
    rotation: { direction: 0, key: 0 },
    elevation: CAMPUS_VIEW.default,
    zoom: 1,
    notice: null,
  };
}

export function scene05Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE': {
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE5_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1, notice: null };
      }
      return { ...state, view: 'response', notice: null };
    }
    case 'SUBMIT_RESPONSE':
      return state.view === 'response'
        ? { ...state, view: 'review', reviewIndex: 0, hintOpen: false, notice: null }
        : state;
    case 'ADVANCE_REVIEW': {
      if (state.view !== 'review') return state;
      if (state.reviewIndex < SCENE5_REVIEW.length - 1) {
        return { ...state, reviewIndex: state.reviewIndex + 1, notice: null };
      }
      return { ...state, view: 'handoff', notice: null };
    }
    case 'TOGGLE_CLUES':
      return { ...state, cluesOpen: !state.cluesOpen, notice: null };
    case 'TOGGLE_HINT':
      if (state.view !== 'response') return state;
      return { ...state, hintOpen: !state.hintOpen, notice: null };
    case 'SET_REASON':
      if (state.view !== 'response') return state;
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
      const next = Math.min(SCENE5_ZOOM_MAX, Math.max(SCENE5_ZOOM_MIN, Math.round((state.zoom + action.delta) * 100) / 100));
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

export function persistScene5Progress(storage, state) {
  const record = {
    packageVersion: SCENE5_PACKAGE_VERSION,
    demoId: SCENE5_DEMO_ID,
    cluesOpen: state.cluesOpen,
    hintOpen: state.hintOpen,
    hasReason: Boolean(state.reason.trim()),
  };
  storage.setItem(SCENE5_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene5Progress(storage) {
  // 固定入口：忽略历史记录，不恢复文本、浮层或视图。
  try {
    storage.getItem(SCENE5_STORAGE_KEY);
  } catch {
    return createScene5InitialState();
  }
  return createScene5InitialState();
}
