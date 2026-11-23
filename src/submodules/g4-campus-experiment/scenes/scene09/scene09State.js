import { SCENE9_DIALOGUE, SCENE9_OPTIONS } from './scene09Content';
import {
  createReviewCameraState,
  reduceReviewCamera,
} from '../sceneReview/reviewState';

const OPTION_IDS = new Set(SCENE9_OPTIONS.map(option => option.id));

export function createScene9InitialState() {
  // 固定从首句对白开始；单选无预选，地图默认中性全图。
  return {
    ...createReviewCameraState(),
    view: 'dialogue',
    dialogueIndex: 0,
    selectedOptionId: null,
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
