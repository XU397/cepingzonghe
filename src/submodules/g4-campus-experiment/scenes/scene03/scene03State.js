import { SCENE3_BRIEFING, SCENE3_CARDS, SCENE3_TARGETS } from './scene03Content';

const CARD_IDS = new Set(SCENE3_CARDS.map(card => card.id));
const TARGET_IDS = new Set(SCENE3_TARGETS);

export function createScene3InitialState() {
  // 先完成分类依据的短对白；八张卡仍全部在候选区，不预填示例答案。
  return {
    view: 'briefing',
    briefingIndex: 0,
    placement: Object.fromEntries(SCENE3_CARDS.map(card => [card.id, 'bank'])),
    selectedCardId: null,
  };
}

export function placedCount(state) {
  return Object.values(state.placement).filter(target => target !== 'bank').length;
}

export function scene03Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_BRIEFING':
      if (state.view !== 'briefing' || state.briefingIndex >= SCENE3_BRIEFING.length - 1) return state;
      return { ...state, briefingIndex: state.briefingIndex + 1 };
    case 'START_SORTING':
      if (state.view !== 'briefing' || state.briefingIndex !== SCENE3_BRIEFING.length - 1) return state;
      return { ...state, view: 'sorting' };
    case 'MOVE_CARD': {
      if (state.view !== 'sorting' || !CARD_IDS.has(action.cardId) || !TARGET_IDS.has(action.target)) return state;
      if (state.placement[action.cardId] === action.target) return state;
      return {
        ...state,
        placement: { ...state.placement, [action.cardId]: action.target },
        selectedCardId: null,
      };
    }
    case 'SELECT_CARD':
      if (state.view !== 'sorting' || !CARD_IDS.has(action.cardId)) return state;
      if (state.selectedCardId === action.cardId) return { ...state, selectedCardId: null };
      return { ...state, selectedCardId: action.cardId };
    case 'CLEAR_SELECTION':
      if (!state.selectedCardId) return state;
      return { ...state, selectedCardId: null };
    case 'COMPLETE_SORTING':
      if (state.view !== 'sorting' || placedCount(state) !== SCENE3_CARDS.length) return state;
      return { ...state, view: 'complete', selectedCardId: null };
    case 'RETURN_TO_SORTING':
      if (state.view !== 'complete') return state;
      return { ...state, view: 'sorting' };
    default:
      return state;
  }
}
