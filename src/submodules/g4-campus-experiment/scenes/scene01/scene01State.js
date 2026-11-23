import { SCENE1_DIALOGUE, SCENE1_OPTIONS } from './scene01Content';

const OPTION_IDS = new Set(SCENE1_OPTIONS.map(option => option.id));

export function createScene1InitialState() {
  // 固定入口始终从会合对白开始；作答与任务在对白之后依次出现。
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    selectedOptionId: null,
    notice: null,
  };
}

export function scene01Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE1_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1, notice: null };
      }
      return { ...state, view: 'choice', notice: null };
    case 'SELECT_OPTION':
      if (state.view !== 'choice' || !OPTION_IDS.has(action.optionId)) return state;
      // 单选，说出回应前可改选；不自动跳转、不给对错反馈。
      return { ...state, selectedOptionId: action.optionId, notice: null };
    case 'SUBMIT_RESPONSE':
      if (state.view !== 'choice' || state.selectedOptionId === null) return state;
      return { ...state, view: 'reaction', notice: null };
    case 'SHOW_TASK':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'task', notice: null };
    case 'MISSING_SELECTION':
      if (state.view !== 'choice' || state.selectedOptionId !== null) return state;
      return { ...state, notice: 'missingSelection' };
    case 'CLEAR_NOTICE':
      if (!state.notice) return state;
      return { ...state, notice: null };
    default:
      return state;
  }
}
