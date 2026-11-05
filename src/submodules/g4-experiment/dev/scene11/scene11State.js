import { SCENE11_DIALOGUE, SCENE11_OPTIONS, SCENE11_REVIEW } from './scene11Content';
import {
  createReviewCameraState,
  reduceReviewCamera,
} from '../sceneReview/reviewState';

export const SCENE11_PACKAGE_VERSION = '1.0.0';
export const SCENE11_DEMO_ID = 'g4-campus-scene11-demo';
export const SCENE11_STORAGE_KEY = 'g4-campus-scene11-demo:v1:progress';

const OPTION_IDS = new Set(SCENE11_OPTIONS.map(option => option.id));

export function createScene11InitialState(notice = null) {
  // 固定从首句对白开始；多选、资料浮层和地图视角均不继承旧作答。
  return {
    ...createReviewCameraState(),
    view: 'dialogue',
    dialogueIndex: 0,
    reviewIndex: 0,
    selectedOptionIds: [],
    rulesOpen: false,
    cluesOpen: false,
    notice,
  };
}

export function scene11Reducer(state, action) {
  const camera = reduceReviewCamera(state, action);
  if (camera !== undefined) return camera;
  switch (action.type) {
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE11_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return { ...state, view: 'audit', notice: null };
    case 'TOGGLE_OPTION': {
      if (state.view !== 'audit' || !OPTION_IDS.has(action.optionId)) return state;
      // 复选：再次点击可取消，选择互不覆盖；不提示应选几项、不判定对错。
      const selectedOptionIds = state.selectedOptionIds.includes(action.optionId)
        ? state.selectedOptionIds.filter(id => id !== action.optionId)
        : [...state.selectedOptionIds, action.optionId];
      return { ...state, selectedOptionIds, notice: null };
    }
    case 'TOGGLE_RULES':
      if (state.view !== 'audit') return state;
      return { ...state, rulesOpen: !state.rulesOpen, notice: null };
    case 'TOGGLE_CLUES':
      if (state.view !== 'audit') return state;
      return { ...state, cluesOpen: !state.cluesOpen, notice: null };
    case 'SUBMIT_AUDIT':
      if (state.view !== 'audit') return state;
      return { ...state, view: 'reaction', rulesOpen: false, cluesOpen: false, notice: null };
    case 'CONTINUE_REACTION':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'review', reviewIndex: 0, notice: null };
    case 'ADVANCE_REVIEW':
      if (state.view !== 'review') return state;
      if (state.reviewIndex < SCENE11_REVIEW.length - 1) {
        return { ...state, reviewIndex: state.reviewIndex + 1 };
      }
      return { ...state, view: 'handoff', notice: null };
    case 'STORAGE_FAILURE':
      if (state.notice === 'storageUnavailable') return state;
      return { ...state, notice: 'storageUnavailable' };
    default:
      return state;
  }
}

export function persistScene11Progress(storage, state) {
  const record = {
    packageVersion: SCENE11_PACKAGE_VERSION,
    demoId: SCENE11_DEMO_ID,
    selectedOptionIds: state.selectedOptionIds,
    hasSelection: state.selectedOptionIds.length > 0,
    rulesOpen: state.rulesOpen,
    cluesOpen: state.cluesOpen,
    viewRouteId: state.viewRouteId,
  };
  storage.setItem(SCENE11_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene11Progress(storage) {
  // 与整个 DEMO 一致的固定入口：本地记录只作写入观测，打开/刷新一律从封面开始。
  try {
    storage.getItem(SCENE11_STORAGE_KEY);
  } catch {
    return createScene11InitialState();
  }
  return createScene11InitialState();
}
