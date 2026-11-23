import { SCENE11_DIALOGUE, SCENE11_OPTIONS, SCENE11_REVIEW } from './scene11Content';
import {
  createReviewCameraState,
  reduceReviewCamera,
} from '../sceneReview/reviewState';

const OPTION_IDS = new Set(SCENE11_OPTIONS.map(option => option.id));

export function createScene11InitialState() {
  // 固定从首句对白开始；多选、资料浮层和地图视角均不继承旧作答。
  return {
    ...createReviewCameraState(),
    view: 'dialogue',
    dialogueIndex: 0,
    reviewIndex: 0,
    selectedOptionIds: [],
    rulesOpen: false,
    cluesOpen: false,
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
      return { ...state, view: 'audit' };
    case 'TOGGLE_OPTION': {
      if (state.view !== 'audit' || !OPTION_IDS.has(action.optionId)) return state;
      // 复选：再次点击可取消，选择互不覆盖；不提示应选几项、不判定对错。
      const selectedOptionIds = state.selectedOptionIds.includes(action.optionId)
        ? state.selectedOptionIds.filter(id => id !== action.optionId)
        : [...state.selectedOptionIds, action.optionId];
      return { ...state, selectedOptionIds };
    }
    case 'TOGGLE_RULES':
      if (state.view !== 'audit') return state;
      return { ...state, rulesOpen: !state.rulesOpen };
    case 'TOGGLE_CLUES':
      if (state.view !== 'audit') return state;
      return { ...state, cluesOpen: !state.cluesOpen };
    case 'SUBMIT_AUDIT':
      if (state.view !== 'audit') return state;
      return { ...state, view: 'reaction', rulesOpen: false, cluesOpen: false };
    case 'CONTINUE_REACTION':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'review', reviewIndex: 0 };
    case 'ADVANCE_REVIEW':
      if (state.view !== 'review') return state;
      if (state.reviewIndex < SCENE11_REVIEW.length - 1) {
        return { ...state, reviewIndex: state.reviewIndex + 1 };
      }
      return { ...state, view: 'handoff' };
    default:
      return state;
  }
}
