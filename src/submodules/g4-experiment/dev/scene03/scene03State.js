import { SCENE3_BRIEFING, SCENE3_CARDS, SCENE3_TARGETS } from './scene03Content';

export const SCENE3_PACKAGE_VERSION = '1.0.0';
export const SCENE3_DEMO_ID = 'g4-campus-scene03-demo';
export const SCENE3_STORAGE_KEY = 'g4-campus-scene03-demo:v1:progress';

const CARD_IDS = new Set(SCENE3_CARDS.map(card => card.id));
const TARGET_IDS = new Set(SCENE3_TARGETS);

export function createScene3InitialState() {
  // 先完成分类依据的短对白；八张卡仍全部在候选区，不预填示例答案。
  return {
    view: 'briefing',
    briefingIndex: 0,
    placement: Object.fromEntries(SCENE3_CARDS.map(card => [card.id, 'bank'])),
    selectedCardId: null,
    notice: null,
  };
}

export function placedCount(state) {
  return Object.values(state.placement).filter(target => target !== 'bank').length;
}

export function scene03Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_BRIEFING':
      if (state.view !== 'briefing' || state.briefingIndex >= SCENE3_BRIEFING.length - 1) return state;
      return { ...state, briefingIndex: state.briefingIndex + 1, notice: null };
    case 'START_SORTING':
      if (state.view !== 'briefing' || state.briefingIndex !== SCENE3_BRIEFING.length - 1) return state;
      return { ...state, view: 'sorting', notice: null };
    case 'MOVE_CARD': {
      if (state.view !== 'sorting' || !CARD_IDS.has(action.cardId) || !TARGET_IDS.has(action.target)) return state;
      if (state.placement[action.cardId] === action.target) return state;
      return {
        ...state,
        placement: { ...state.placement, [action.cardId]: action.target },
        selectedCardId: null,
        notice: null,
      };
    }
    case 'SELECT_CARD':
      if (state.view !== 'sorting' || !CARD_IDS.has(action.cardId)) return state;
      if (state.selectedCardId === action.cardId) return { ...state, selectedCardId: null };
      return { ...state, selectedCardId: action.cardId, notice: null };
    case 'CLEAR_SELECTION':
      if (!state.selectedCardId) return state;
      return { ...state, selectedCardId: null };
    case 'COMPLETE_SORTING':
      if (state.view !== 'sorting' || placedCount(state) !== SCENE3_CARDS.length) return state;
      return { ...state, view: 'complete', selectedCardId: null, notice: null };
    case 'RETURN_TO_SORTING':
      if (state.view !== 'complete') return state;
      return { ...state, view: 'sorting', notice: null };
    case 'STORAGE_FAILURE':
      if (state.notice === 'storageUnavailable') return state;
      return { ...state, notice: 'storageUnavailable' };
    default:
      return state;
  }
}

export function persistScene3Progress(storage, state) {
  const record = {
    packageVersion: SCENE3_PACKAGE_VERSION,
    demoId: SCENE3_DEMO_ID,
    placement: state.placement,
    placedCount: placedCount(state),
  };
  storage.setItem(SCENE3_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene3Progress(storage) {
  // 与整个 DEMO 一致的固定入口：本地记录只作写入观测，打开/刷新一律从封面开始。
  try {
    storage.getItem(SCENE3_STORAGE_KEY);
  } catch {
    return createScene3InitialState();
  }
  return createScene3InitialState();
}
