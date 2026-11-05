import {
  SCENE7_ROUTES,
  SCENE7_TUTORIAL_NODES,
  isComposablePrefix,
  matchComposedRoute,
} from './scene07Data';
import { SCENE7_DIALOGUE, SCENE7_REVIEW } from './scene07Content';

export const SCENE7_PACKAGE_VERSION = '1.0.0';
export const SCENE7_DEMO_ID = 'g4-campus-scene07-demo';
export const SCENE7_STORAGE_KEY = 'g4-campus-scene07-demo:v1:progress';

const ROUTE_IDS = new Set(SCENE7_ROUTES.map(route => route.id));
const JUDGMENT_VALUES = new Set(['fit', 'unfit']);

export function createScene7InitialState(notice = null) {
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    reviewIndex: 0,
    tutorialStep: 0,
    tutorialPath: [],
    filled: [],
    judgments: {},
    rulesOpen: false,
    helpOpen: false,
    previewRouteId: null,
    composed: [],
    mapNotice: null,
    selectedRouteId: null,
    reason: '',
    notice,
  };
}

function enterJudge(state) {
  return {
    ...state,
    view: 'judge',
    tutorialStep: 0,
    tutorialPath: [],
    composed: [],
    previewRouteId: null,
    mapNotice: null,
    rulesOpen: false,
    helpOpen: false,
    notice: null,
  };
}

export function scene07Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE7_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return {
        ...state,
        view: 'tutorial',
        tutorialStep: 0,
        tutorialPath: [],
        mapNotice: null,
        notice: null,
      };
    case 'TUTORIAL_CLICK': {
      if (state.view !== 'tutorial' || state.tutorialStep >= SCENE7_TUTORIAL_NODES.length) return state;
      const expected = SCENE7_TUTORIAL_NODES[state.tutorialStep];
      if (action.nodeId !== expected) return state;
      return {
        ...state,
        tutorialStep: state.tutorialStep + 1,
        tutorialPath: [...state.tutorialPath, action.nodeId],
      };
    }
    case 'RESET_TUTORIAL':
      if (state.view !== 'tutorial') return state;
      if (!state.tutorialStep && !state.tutorialPath.length) return state;
      return { ...state, tutorialStep: 0, tutorialPath: [] };
    case 'SKIP_TUTORIAL':
      if (state.view !== 'tutorial') return state;
      return enterJudge(state);
    case 'FINISH_TUTORIAL':
      if (state.view !== 'tutorial' || state.tutorialStep !== SCENE7_TUTORIAL_NODES.length) return state;
      return enterJudge(state);
    case 'RESET_MAP':
      // 只清空地图上的路线选择（组合与高亮），不影响表格中已记录的路线信息。
      if (state.view !== 'judge' && state.view !== 'choice') return state;
      if (!state.composed.length && !state.previewRouteId && !state.mapNotice) return state;
      return { ...state, composed: [], previewRouteId: null, mapNotice: null };
    case 'MAP_CLICK': {
      if (state.view !== 'judge') return state;
      // 校门口是固定起点：点击它表示重新开始组合。
      if (action.nodeId === 'gate') {
        if (!state.composed.length && !state.mapNotice) return state;
        return { ...state, composed: [], mapNotice: null };
      }
      const candidate = [...state.composed, action.nodeId];
      if (!isComposablePrefix(candidate)) return { ...state, mapNotice: 'notInRoutes' };
      const matched = matchComposedRoute(candidate);
      if (!matched) return { ...state, composed: candidate, previewRouteId: null, mapNotice: null };
      return {
        ...state,
        composed: [],
        previewRouteId: matched.id,
        filled: state.filled.includes(matched.id) ? state.filled : [...state.filled, matched.id],
        mapNotice: null,
        notice: null,
      };
    }
    case 'JUDGE': {
      if (state.view !== 'judge') return state;
      if (!ROUTE_IDS.has(action.routeId) || !JUDGMENT_VALUES.has(action.value)) return state;
      if (!state.filled.includes(action.routeId)) return state;
      return {
        ...state,
        judgments: { ...state.judgments, [action.routeId]: action.value },
        notice: null,
      };
    }
    case 'TOGGLE_RULES':
      if (state.view !== 'judge' && state.view !== 'choice') return state;
      return { ...state, rulesOpen: !state.rulesOpen, helpOpen: false };
    case 'TOGGLE_HELP':
      if (state.view !== 'judge') return state;
      return { ...state, helpOpen: !state.helpOpen, rulesOpen: false };
    case 'ENTER_CHOICE':
      if (state.view !== 'judge') return state;
      if (state.filled.length !== SCENE7_ROUTES.length) return state;
      if (SCENE7_ROUTES.some(route => !state.judgments[route.id])) return state;
      return { ...state, view: 'choice', rulesOpen: false, helpOpen: false, composed: [], previewRouteId: null, mapNotice: null, notice: null };
    case 'SELECT_ROUTE':
      if (state.view !== 'choice' || !ROUTE_IDS.has(action.routeId)) return state;
      return { ...state, selectedRouteId: action.routeId, notice: null };
    case 'SET_REASON':
      if (state.view !== 'choice') return state;
      return { ...state, reason: action.value, notice: null };
    case 'SUBMIT_CHOICE':
      if (state.view !== 'choice') return state;
      return { ...state, view: 'review', reviewIndex: 0, rulesOpen: false, notice: null };
    case 'ADVANCE_REVIEW':
      if (state.view !== 'review') return state;
      if (state.reviewIndex < SCENE7_REVIEW.length - 1) {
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

export function persistScene7Progress(storage, state) {
  const record = {
    packageVersion: SCENE7_PACKAGE_VERSION,
    demoId: SCENE7_DEMO_ID,
    view: state.view,
    filled: state.filled,
    judgments: state.judgments,
    rulesOpen: state.rulesOpen,
    selectedRouteId: state.selectedRouteId,
    hasReason: Boolean(state.reason.trim()),
  };
  storage.setItem(SCENE7_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene7Progress(storage) {
  // 场景7与整个 DEMO 一致采用固定入口：本地记录只作写入观测，打开/刷新一律从封面开始。
  try {
    storage.getItem(SCENE7_STORAGE_KEY);
  } catch {
    return createScene7InitialState('storageUnavailable');
  }
  return createScene7InitialState();
}
