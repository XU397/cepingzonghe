import {
  SCENE7_ROUTES,
  SCENE7_TUTORIAL_NODES,
  isComposablePrefix,
  matchComposedRoute,
} from './scene07Data';
import { SCENE7_DIALOGUE, SCENE7_REVIEW } from './scene07Content';

const ROUTE_IDS = new Set(SCENE7_ROUTES.map(route => route.id));
const JUDGMENT_VALUES = new Set(['fit', 'unfit']);

export function createScene7InitialState() {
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
      };
    }
    case 'JUDGE': {
      if (state.view !== 'judge') return state;
      if (!ROUTE_IDS.has(action.routeId) || !JUDGMENT_VALUES.has(action.value)) return state;
      if (!state.filled.includes(action.routeId)) return state;
      return {
        ...state,
        judgments: { ...state.judgments, [action.routeId]: action.value },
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
      return { ...state, view: 'choice', rulesOpen: false, helpOpen: false, composed: [], previewRouteId: null, mapNotice: null };
    case 'SELECT_ROUTE':
      if (state.view !== 'choice' || !ROUTE_IDS.has(action.routeId)) return state;
      return { ...state, selectedRouteId: action.routeId };
    case 'SET_REASON':
      if (state.view !== 'choice') return state;
      return { ...state, reason: action.value };
    case 'SUBMIT_CHOICE':
      if (state.view !== 'choice') return state;
      return { ...state, view: 'review', reviewIndex: 0, rulesOpen: false };
    case 'ADVANCE_REVIEW':
      if (state.view !== 'review') return state;
      if (state.reviewIndex < SCENE7_REVIEW.length - 1) {
        return { ...state, reviewIndex: state.reviewIndex + 1 };
      }
      return { ...state, view: 'handoff' };
    default:
      return state;
  }
}
