import { describe, expect, it } from 'vitest';
import {
  SCENE7_ROUTES,
  SCENE7_FACTS,
  SCENE7_TUTORIAL_NODES,
  formatWalkingMinutes,
  isComposablePrefix,
  matchComposedRoute,
} from '../scene07Data';
import { SCENE7_DIALOGUE, SCENE7_REVIEW } from '../scene07Content';
import {
  createScene7InitialState,
  loadScene7Progress,
  persistScene7Progress,
  scene07Reducer,
  SCENE7_STORAGE_KEY,
} from '../scene07State';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values,
  };
}

function judgeState() {
  return { ...createScene7InitialState(), view: 'judge' };
}

function judgedState() {
  return {
    ...judgeState(),
    filled: SCENE7_ROUTES.map(route => route.id),
    judgments: Object.fromEntries(SCENE7_ROUTES.map(route => [route.id, 'fit'])),
  };
}

describe('scene7 route facts', () => {
  it('derives distances, walking time, check-in, and checkpoints from the campus contract', () => {
    expect(SCENE7_FACTS.route1).toEqual({ distance: 250, time: '5', checkin: '是', checkpoints: 1 });
    expect(SCENE7_FACTS.route2).toEqual({ distance: 510, time: '10.2', checkin: '是', checkpoints: 2 });
    expect(SCENE7_FACTS.route3).toEqual({ distance: 510, time: '10.2', checkin: '是', checkpoints: 2 });
    expect(SCENE7_FACTS.route4).toEqual({ distance: 630, time: '12.6', checkin: '是', checkpoints: 3 });
    expect(SCENE7_FACTS.route5).toEqual({ distance: 760, time: '15.2', checkin: '否', checkpoints: 4 });
  });

  it('formats whole minutes without decimals', () => {
    expect(formatWalkingMinutes(250)).toBe('5');
    expect(formatWalkingMinutes(100)).toBe('2');
  });

  it('matches composed map clicks against the five routes', () => {
    expect(matchComposedRoute(['teaching', 'library'])).toMatchObject({ id: 'route1' });
    expect(matchComposedRoute(['gym', 'playground', 'cafeteria', 'library'])).toMatchObject({ id: 'route5' });
    expect(matchComposedRoute(['teaching'])).toBeNull();
    expect(matchComposedRoute(['teaching', 'gym'])).toBeNull();
    expect(isComposablePrefix(['teaching', 'cafeteria'])).toBe(true);
    expect(isComposablePrefix(['teaching', 'gym'])).toBe(false);
    expect(isComposablePrefix([])).toBe(true);
  });
});

describe('scene7 state transitions', () => {
  it('starts with fixed dialogue and opens guided practice only after both lines', () => {
    let state = createScene7InitialState();
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 0, tutorialStep: 0, tutorialPath: [], filled: [], judgments: {}, rulesOpen: false, helpOpen: false, selectedRouteId: null, reason: '' });
    expect(scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'teaching' })).toBe(state);
    expect(scene07Reducer(state, { type: 'ENTER_CHOICE' })).toBe(state);
    state = scene07Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 1 });
    state = scene07Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state).toMatchObject({ view: 'tutorial', tutorialStep: 0, tutorialPath: [], filled: [] });
    expect(SCENE7_DIALOGUE.map(line => line.text)).toEqual(['我规划了5条路线。', '我们先在地图上逐条走一走，再对照寻信规则判断。']);
  });

  it('teaches two real map clicks without filling or judging a formal route', () => {
    let state = { ...createScene7InitialState(), view: 'tutorial' };
    expect(SCENE7_TUTORIAL_NODES).toEqual(['teaching', 'library']);
    expect(scene07Reducer(state, { type: 'FINISH_TUTORIAL' })).toBe(state);
    expect(scene07Reducer(state, { type: 'TUTORIAL_CLICK', nodeId: 'gym' })).toBe(state);
    expect(scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'teaching' })).toBe(state);
    state = scene07Reducer(state, { type: 'TUTORIAL_CLICK', nodeId: 'teaching' });
    expect(state).toMatchObject({ tutorialStep: 1, tutorialPath: ['teaching'], filled: [], judgments: {} });
    state = scene07Reducer(state, { type: 'RESET_TUTORIAL' });
    expect(state).toMatchObject({ tutorialStep: 0, tutorialPath: [] });
    state = scene07Reducer(state, { type: 'TUTORIAL_CLICK', nodeId: 'teaching' });
    state = scene07Reducer(state, { type: 'TUTORIAL_CLICK', nodeId: 'library' });
    expect(state).toMatchObject({ view: 'tutorial', tutorialStep: 2, tutorialPath: ['teaching', 'library'], filled: [], judgments: {} });
    expect(scene07Reducer(state, { type: 'TUTORIAL_CLICK', nodeId: 'cafeteria' })).toBe(state);
    state = scene07Reducer(state, { type: 'FINISH_TUTORIAL' });
    expect(state).toMatchObject({ view: 'judge', tutorialStep: 0, tutorialPath: [], composed: [], previewRouteId: null, filled: [], judgments: {} });
  });

  it('allows skipping or replaying practice while keeping formal answers untouched', () => {
    const practice = { ...createScene7InitialState(), view: 'tutorial', tutorialStep: 1, tutorialPath: ['teaching'], filled: ['route1'], judgments: { route1: 'fit' } };
    const skipped = scene07Reducer(practice, { type: 'SKIP_TUTORIAL' });
    expect(skipped).toMatchObject({ view: 'judge', tutorialStep: 0, tutorialPath: [], filled: ['route1'], judgments: { route1: 'fit' } });
    expect(scene07Reducer(skipped, { type: 'SKIP_TUTORIAL' })).toBe(skipped);
    expect(scene07Reducer(practice, { type: 'RESET_TUTORIAL' })).toMatchObject({ view: 'tutorial', tutorialStep: 0, tutorialPath: [], filled: ['route1'] });
  });

  it('fills a route only through a complete map composition', () => {
    let state = judgeState();
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'teaching' });
    expect(state.composed).toEqual(['teaching']);
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'library' });
    expect(state).toMatchObject({ composed: [], filled: ['route1'], previewRouteId: 'route1' });
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'gym' });
    expect(state.composed).toEqual(['gym']);
    expect(state.previewRouteId).toBeNull();
    expect(state.filled).toEqual(['route1']);
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'gate' });
    expect(state.composed).toEqual([]);
  });

  it('completing a composition records the route and highlights it on the map', () => {
    let state = scene07Reducer(judgeState(), { type: 'MAP_CLICK', nodeId: 'teaching' });
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'cafeteria' });
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'library' });
    expect(state).toMatchObject({ composed: [], filled: ['route2'], previewRouteId: 'route2' });
    expect(scene07Reducer(state, { type: 'PREVIEW_ROUTE', routeId: 'route4' })).toBe(state);
  });

  it('resetting the map clears only the composition and highlight', () => {
    let state = scene07Reducer(judgeState(), { type: 'MAP_CLICK', nodeId: 'teaching' });
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'library' });
    state = scene07Reducer(state, { type: 'JUDGE', routeId: 'route1', value: 'fit' });
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'gym' });
    const cleared = scene07Reducer(state, { type: 'RESET_MAP' });
    expect(cleared).toMatchObject({ composed: [], previewRouteId: null, filled: ['route1'] });
    expect(cleared.judgments.route1).toBe('fit');
    expect(scene07Reducer(cleared, { type: 'RESET_MAP' })).toBe(cleared);

    let previewing = scene07Reducer(cleared, { type: 'MAP_CLICK', nodeId: 'gym' });
    previewing = scene07Reducer(previewing, { type: 'MAP_CLICK', nodeId: 'playground' });
    previewing = scene07Reducer(previewing, { type: 'MAP_CLICK', nodeId: 'cafeteria' });
    previewing = scene07Reducer(previewing, { type: 'MAP_CLICK', nodeId: 'library' });
    expect(previewing).toMatchObject({ previewRouteId: 'route5', filled: ['route1', 'route5'] });
    expect(scene07Reducer(previewing, { type: 'RESET_MAP' })).toMatchObject({ previewRouteId: null, composed: [] });
  });

  it('explains an adjacent click that is not one of the five routes and resets only the map', () => {
    let state = scene07Reducer(judgeState(), { type: 'MAP_CLICK', nodeId: 'teaching' });
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'cafeteria' });
    const beforeInvalid = state;
    state = scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'playground' });
    expect(state).toMatchObject({ composed: ['teaching', 'cafeteria'], mapNotice: 'notInRoutes', filled: [] });
    expect(state.judgments).toEqual(beforeInvalid.judgments);
    const withExistingAnswer = { ...state, filled: ['route1'], judgments: { route1: 'fit' } };
    expect(scene07Reducer(withExistingAnswer, { type: 'RESET_MAP' })).toMatchObject({ composed: [], previewRouteId: null, mapNotice: null, filled: ['route1'], judgments: { route1: 'fit' } });
  });

  it('opens static help without changing the path, answers, or rules state', () => {
    let state = scene07Reducer(judgeState(), { type: 'MAP_CLICK', nodeId: 'teaching' });
    state = scene07Reducer(state, { type: 'TOGGLE_RULES' });
    state = scene07Reducer(state, { type: 'TOGGLE_HELP' });
    expect(state).toMatchObject({ composed: ['teaching'], helpOpen: true, rulesOpen: false });
    state = scene07Reducer(state, { type: 'TOGGLE_RULES' });
    expect(state).toMatchObject({ composed: ['teaching'], helpOpen: false, rulesOpen: true });
    expect(scene07Reducer({ ...state, view: 'choice' }, { type: 'TOGGLE_HELP' })).toMatchObject({ helpOpen: false });
  });

  it('allows judging only filled routes and gates choice behind 5/5', () => {
    let state = judgeState();
    state = scene07Reducer(state, { type: 'JUDGE', routeId: 'route1', value: 'fit' });
    expect(state.judgments.route1).toBeUndefined();
    const complete = judgedState();
    const partial = { ...complete, judgments: { ...complete.judgments, route5: undefined } };
    expect(scene07Reducer(partial, { type: 'ENTER_CHOICE' })).toBe(partial);
    expect(scene07Reducer(complete, { type: 'ENTER_CHOICE' }).view).toBe('choice');
  });

  it('locks route judgments after entering choice and ignores the old back action', () => {
    let state = scene07Reducer({ ...judgedState(), rulesOpen: true }, { type: 'ENTER_CHOICE' });
    expect(state).toMatchObject({ view: 'choice', rulesOpen: false, composed: [], previewRouteId: null });
    expect(scene07Reducer(state, { type: 'JUDGE', routeId: 'route1', value: 'unfit' })).toBe(state);
    expect(scene07Reducer(state, { type: 'MAP_CLICK', nodeId: 'teaching' })).toBe(state);
    expect(scene07Reducer(state, { type: 'BACK_TO_JUDGE' })).toBe(state);
    state = scene07Reducer(state, { type: 'SELECT_ROUTE', routeId: 'route2' });
    state = scene07Reducer(state, { type: 'SET_REASON', value: '保留当前理由。' });
    state = scene07Reducer(state, { type: 'TOGGLE_RULES' });
    expect(state).toMatchObject({ selectedRouteId: 'route2', reason: '保留当前理由。', rulesOpen: true });
  });

  it('accepts every route and an empty choice or reason into the same fixed review', () => {
    for (const routeId of [...SCENE7_ROUTES.map(route => route.id), null]) {
      let state = { ...judgedState(), view: 'choice', selectedRouteId: routeId, reason: '' };
      state = scene07Reducer(state, { type: 'SUBMIT_CHOICE' });
      expect(state).toMatchObject({ view: 'review', reviewIndex: 0, selectedRouteId: routeId, reason: '', notice: null });
    }
  });

  it('advances the fixed review and prevents all answer edits afterwards', () => {
    let state = { ...judgedState(), view: 'choice', selectedRouteId: 'route5', reason: '任意理由' };
    state = scene07Reducer(state, { type: 'SUBMIT_CHOICE' });
    expect(scene07Reducer(state, { type: 'SELECT_ROUTE', routeId: 'route1' })).toBe(state);
    expect(scene07Reducer(state, { type: 'SET_REASON', value: '改写' })).toBe(state);
    for (let index = 0; index < SCENE7_REVIEW.length; index += 1) {
      state = scene07Reducer(state, { type: 'ADVANCE_REVIEW' });
    }
    expect(state.view).toBe('handoff');
    expect(scene07Reducer(state, { type: 'BACK_TO_JUDGE' })).toBe(state);
    expect(scene07Reducer(state, { type: 'SUBMIT_CHOICE' })).toBe(state);
  });
});

describe('scene7 local persistence', () => {
  it('writes progress without the reason text and never restores it', () => {
    const storage = memoryStorage();
    const state = { ...judgedState(), view: 'choice', selectedRouteId: 'route2', reason: '我的理由草稿' };
    persistScene7Progress(storage, state);
    const raw = JSON.parse(storage.getItem(SCENE7_STORAGE_KEY));
    expect(raw).toMatchObject({ view: 'choice', filled: SCENE7_ROUTES.map(route => route.id), selectedRouteId: 'route2', hasReason: true });
    expect(raw).not.toHaveProperty('reason');
    expect(loadScene7Progress(storage)).toEqual(createScene7InitialState());
  });

  it('settles after repeated storage failures instead of dispatching forever', () => {
    const initial = createScene7InitialState();
    const failed = scene07Reducer(initial, { type: 'STORAGE_FAILURE' });
    expect(failed.notice).toBe('storageUnavailable');
    expect(failed).not.toBe(initial);
    expect(scene07Reducer(failed, { type: 'STORAGE_FAILURE' })).toBe(failed);
  });

  it('keeps a usable in-memory state when storage reads fail', () => {
    const storage = {
      getItem() { throw new Error('denied'); },
      setItem() { throw new Error('denied'); },
      removeItem() { throw new Error('denied'); },
    };
    expect(loadScene7Progress(storage)).toMatchObject({ view: 'dialogue', notice: 'storageUnavailable' });
    expect(() => persistScene7Progress(storage, judgedState())).toThrow('denied');
  });
});
