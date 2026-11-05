import { MATERIALS, RESPONSE, SCENE2_OPENING_LINE_COUNT } from './scene02Content';

export const PACKAGE_VERSION = '1.0.0';
export const DEMO_ID = 'g4-campus-scene02-demo';
export const STORAGE_KEY = 'g4-campus-scene02-demo:v1:progress';

const OPTION_IDS = new Set(RESPONSE.options.map(option => option.id));
const MATERIAL_IDS = new Set(MATERIALS.map(material => material.id));

export function createInitialState(notice = null) {
  return {
    view: 'cover',
    dialogueIndex: 0,
    openedMaterialIds: [],
    selectedOptionId: null,
    responseVisited: false,
    confirmedOptionId: null,
    notice,
  };
}

export function loadProgress(storage) {
  try {
    storage.getItem(STORAGE_KEY);
  } catch {
    return createInitialState('storageUnavailable');
  }
  // 封面是固定入口：每次打开或刷新都从封面开始，本地记录只作为写入观测。
  return createInitialState();
}

export function persistProgress(storage, state) {
  const record = {
    packageVersion: PACKAGE_VERSION,
    demoId: DEMO_ID,
    view: state.view,
    responseVisited: state.responseVisited,
    confirmedOptionId: state.confirmedOptionId,
  };
  storage.setItem(STORAGE_KEY, JSON.stringify(record));
}

export function scene02Reducer(state, action) {
  switch (action.type) {
    case 'START_STORY':
      if (state.view !== 'cover') return state;
      return { ...state, view: 'prologue', notice: null };
    case 'ENTER_SCENE1':
      if (state.view !== 'prologue') return state;
      return { ...state, view: 'dialogue', dialogueIndex: 0, notice: null };
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE2_OPENING_LINE_COUNT - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1, notice: null };
      }
      return { ...state, view: 'materials', notice: null };
    case 'OPEN_MATERIAL': {
      if (state.view !== 'materials' || !MATERIAL_IDS.has(action.materialId)) return state;
      if (state.openedMaterialIds.includes(action.materialId)) return state;
      return {
        ...state,
        openedMaterialIds: [...state.openedMaterialIds, action.materialId],
        notice: null,
      };
    }
    case 'OPEN_RESPONSE':
      if (state.view !== 'materials' || state.openedMaterialIds.length !== MATERIALS.length) return state;
      return {
        ...state,
        view: 'response',
        responseVisited: true,
        notice: null,
      };
    case 'ENLARGE_MATERIALS':
      if (state.view !== 'response') return state;
      return { ...state, view: 'materials', notice: null };
    case 'SELECT_OPTION':
      if (state.view !== 'response' || !OPTION_IDS.has(action.optionId)) return state;
      return { ...state, selectedOptionId: action.optionId, notice: null };
    case 'MISSING_RESPONSE':
      if (state.view !== 'response' || state.selectedOptionId !== null) return state;
      return { ...state, notice: 'missingResponse' };
    case 'CONFIRM_SUCCESS':
      if (state.view !== 'response' || state.selectedOptionId === null || state.selectedOptionId !== action.optionId) return state;
      return {
        ...state,
        view: 'reaction',
        confirmedOptionId: action.optionId,
        notice: null,
      };
    case 'SHOW_HANDOFF':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'handoff', notice: null };
    case 'STORAGE_FAILURE':
      if (state.notice === 'storageUnavailable') return state;
      return { ...state, notice: 'storageUnavailable' };
    case 'RESTART_DEMO':
      // 链尾“重新体验”回到场景1；下一次场景1完成后应直接进入场景2对白。
      return { ...createInitialState(), view: 'dialogue' };
    default:
      return state;
  }
}
