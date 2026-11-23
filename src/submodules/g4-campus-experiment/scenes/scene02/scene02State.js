import { MATERIALS, RESPONSE, SCENE2_OPENING_LINE_COUNT } from './scene02Content';

const OPTION_IDS = new Set(RESPONSE.options.map(option => option.id));
const MATERIAL_IDS = new Set(MATERIALS.map(material => material.id));

export function createInitialState() {
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    openedMaterialIds: [],
    selectedOptionId: null,
    notice: null,
  };
}

export function scene02Reducer(state, action) {
  switch (action.type) {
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
        notice: null,
      };
    case 'SHOW_HANDOFF':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'handoff', notice: null };
    default:
      return state;
  }
}
