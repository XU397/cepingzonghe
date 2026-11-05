import { CAMPUS_VIEW } from '../campus/campusData';
import { SCENE4_DIALOGUE, SCENE4_OPTIONS } from './scene04Content';

export const SCENE4_PACKAGE_VERSION = '1.0.0';
export const SCENE4_DEMO_ID = 'g4-campus-scene04-demo';
export const SCENE4_STORAGE_KEY = 'g4-campus-scene04-demo:v1:progress';

export const SCENE4_ZOOM_STEP = 0.15;
export const SCENE4_ZOOM_MIN = 0.7;
export const SCENE4_ZOOM_MAX = 1.6;

const OPTION_IDS = new Set(SCENE4_OPTIONS.map(option => option.id));

export function createScene4InitialState() {
  // 每次进入均从固定对白开始：线索关闭、无预选、地图默认视角。
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    cluesOpen: false,
    selectedOptionId: null,
    rotation: { direction: 0, key: 0 },
    elevation: CAMPUS_VIEW.default,
    zoom: 1,
    notice: null,
  };
}

export function scene04Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE': {
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE4_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1, notice: null };
      }
      return { ...state, view: 'choice', notice: null };
    }
    case 'CONFIRM_RESPONSE':
      return state.view === 'choice' ? { ...state, view: 'reaction', notice: null } : state;
    case 'CONTINUE_REACTION':
      return state.view === 'reaction' ? { ...state, view: 'handoff', notice: null } : state;
    case 'TOGGLE_CLUES':
      return { ...state, cluesOpen: !state.cluesOpen, notice: null };
    case 'SELECT_OPTION':
      if (state.view !== 'choice' || !OPTION_IDS.has(action.optionId)) return state;
      return { ...state, selectedOptionId: action.optionId, notice: null };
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
      const next = Math.min(SCENE4_ZOOM_MAX, Math.max(SCENE4_ZOOM_MIN, Math.round((state.zoom + action.delta) * 100) / 100));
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

export function persistScene4Progress(storage, state) {
  const record = {
    packageVersion: SCENE4_PACKAGE_VERSION,
    demoId: SCENE4_DEMO_ID,
    cluesOpen: state.cluesOpen,
    hasSelection: state.selectedOptionId !== null,
    selectedOptionId: state.selectedOptionId,
  };
  storage.setItem(SCENE4_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene4Progress(storage) {
  // 本地记录只作写入观测，不恢复半途视图或答案。
  try {
    storage.getItem(SCENE4_STORAGE_KEY);
  } catch {
    return createScene4InitialState();
  }
  return createScene4InitialState();
}
