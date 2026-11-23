import { CAMPUS_VIEW } from '../campus/campusData';
import { SCENE4_DIALOGUE, SCENE4_OPTIONS } from './scene04Content';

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
  };
}

export function scene04Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE': {
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE4_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return { ...state, view: 'choice' };
    }
    case 'CONFIRM_RESPONSE':
      return state.view === 'choice' ? { ...state, view: 'reaction' } : state;
    case 'CONTINUE_REACTION':
      return state.view === 'reaction' ? { ...state, view: 'handoff' } : state;
    case 'TOGGLE_CLUES':
      return { ...state, cluesOpen: !state.cluesOpen };
    case 'SELECT_OPTION':
      if (state.view !== 'choice' || !OPTION_IDS.has(action.optionId)) return state;
      return { ...state, selectedOptionId: action.optionId };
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
      const next = Math.min(SCENE4_ZOOM_MAX, Math.max(SCENE4_ZOOM_MIN, Math.round((state.zoom + action.delta) * 100) / 100));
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
