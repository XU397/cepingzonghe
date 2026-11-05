import { SCENE1_DIALOGUE, SCENE1_OPTIONS } from './scene01Content';

export const SCENE1_PACKAGE_VERSION = '1.0.0';
export const SCENE1_DEMO_ID = 'g4-campus-scene01-demo';
export const SCENE1_STORAGE_KEY = 'g4-campus-scene01-demo:v1:progress';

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
    case 'STORAGE_FAILURE':
      if (state.notice === 'storageUnavailable') return state;
      return { ...state, notice: 'storageUnavailable' };
    default:
      return state;
  }
}

export function persistScene1Progress(storage, state) {
  const record = {
    packageVersion: SCENE1_PACKAGE_VERSION,
    demoId: SCENE1_DEMO_ID,
    hasSelection: state.selectedOptionId !== null,
    selectedOptionId: state.selectedOptionId,
  };
  storage.setItem(SCENE1_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene1Progress(storage) {
  // 与整个 DEMO 一致的固定入口：本地记录只作写入观测，打开/刷新一律从封面开始。
  try {
    storage.getItem(SCENE1_STORAGE_KEY);
  } catch {
    return createScene1InitialState();
  }
  return createScene1InitialState();
}
