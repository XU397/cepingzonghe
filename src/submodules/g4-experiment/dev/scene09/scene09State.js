import { SCENE9_DIALOGUE, SCENE9_OPTIONS } from './scene09Content';
import {
  createReviewCameraState,
  reduceReviewCamera,
} from '../sceneReview/reviewState';

export const SCENE9_PACKAGE_VERSION = '1.0.0';
export const SCENE9_DEMO_ID = 'g4-campus-scene09-demo';
export const SCENE9_STORAGE_KEY = 'g4-campus-scene09-demo:v1:progress';

const OPTION_IDS = new Set(SCENE9_OPTIONS.map(option => option.id));

export function createScene9InitialState(notice = null) {
  // 固定从首句对白开始；单选无预选，地图默认中性全图。
  return {
    ...createReviewCameraState(),
    view: 'dialogue',
    dialogueIndex: 0,
    selectedOptionId: null,
    notice,
  };
}

export function scene09Reducer(state, action) {
  const camera = reduceReviewCamera(state, action);
  if (camera !== undefined) return camera;
  switch (action.type) {
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE9_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return { ...state, view: 'choice', notice: null };
    case 'SELECT_OPTION':
      if (state.view !== 'choice' || !OPTION_IDS.has(action.optionId)) return state;
      return { ...state, selectedOptionId: action.optionId, notice: null };
    case 'CONFIRM_RESPONSE':
      if (state.view !== 'choice') return state;
      return { ...state, view: 'reaction', notice: null };
    case 'CONTINUE_REACTION':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'handoff', notice: null };
    case 'STORAGE_FAILURE':
      return { ...state, notice: 'storageUnavailable' };
    default:
      return state;
  }
}

export function persistScene9Progress(storage, state) {
  const record = {
    packageVersion: SCENE9_PACKAGE_VERSION,
    demoId: SCENE9_DEMO_ID,
    selectedOptionId: state.selectedOptionId,
    hasSelection: state.selectedOptionId !== null,
    viewRouteId: state.viewRouteId,
  };
  storage.setItem(SCENE9_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene9Progress(storage) {
  // 与整个 DEMO 一致的固定入口：本地记录只作写入观测，打开/刷新一律从封面开始。
  try {
    storage.getItem(SCENE9_STORAGE_KEY);
  } catch {
    return createScene9InitialState();
  }
  return createScene9InitialState();
}
