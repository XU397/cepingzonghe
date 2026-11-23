import { SCENE10_DIALOGUE, SCENE10_OPTIONS } from './scene10Content';
import {
  createReviewCameraState,
  reduceReviewCamera,
} from '../sceneReview/reviewState';

const OPTION_IDS = new Set(SCENE10_OPTIONS.map(option => option.id));

export function createScene10InitialState() {
  // 对白“确定走路线2”是剧情：固定首句、无预选、地图默认中性全图。
  return {
    ...createReviewCameraState(),
    view: 'dialogue',
    dialogueIndex: 0,
    selectedOptionId: null,
  };
}

export function scene10Reducer(state, action) {
  const camera = reduceReviewCamera(state, action);
  if (camera !== undefined) return camera;
  switch (action.type) {
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE10_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return { ...state, view: 'choice' };
    case 'SELECT_OPTION':
      if (state.view !== 'choice' || !OPTION_IDS.has(action.optionId)) return state;
      return { ...state, selectedOptionId: action.optionId };
    case 'CONFIRM_RESPONSE':
      if (state.view !== 'choice') return state;
      return { ...state, view: 'reaction' };
    case 'CONTINUE_REACTION':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'handoff' };
    default:
      return state;
  }
}
