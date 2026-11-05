import { describe, expect, it } from 'vitest';
import { CAMPUS_VIEW } from '../../campus/campusData';
import { SCENE5_DIALOGUE, SCENE5_HANDOFF, SCENE5_REVIEW } from '../scene05Content';
import { SCENE5_ZOOM_MAX, SCENE5_ZOOM_MIN, createScene5InitialState, loadScene5Progress, persistScene5Progress, scene05Reducer, SCENE5_STORAGE_KEY } from '../scene05State';

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), values };
}
function reachResponse() {
  let state = createScene5InitialState();
  for (let index = 0; index < SCENE5_DIALOGUE.length; index += 1) state = scene05Reducer(state, { type: 'ADVANCE_DIALOGUE' });
  return state;
}
function reachHandoff(reason) {
  let state = reachResponse();
  state = scene05Reducer(state, { type: 'SET_REASON', value: reason });
  state = scene05Reducer(state, { type: 'SUBMIT_RESPONSE' });
  expect(state.view).toBe('review');
  for (let index = 0; index < SCENE5_REVIEW.length; index += 1) state = scene05Reducer(state, { type: 'ADVANCE_REVIEW' });
  return state;
}

describe('scene5 fixed narrative and response', () => {
  it('starts from fixed dialogue with empty input, closed layers and default camera', () => {
    expect(createScene5InitialState()).toMatchObject({ view: 'dialogue', dialogueIndex: 0, reviewIndex: 0, cluesOpen: false, hintOpen: false, reason: '', elevation: CAMPUS_VIEW.default, zoom: 1 });
    expect(createScene5InitialState().rotation).toEqual({ direction: 0, key: 0 });
  });

  it('keeps fixed opening and evidence-based review independent of player wording', () => {
    expect(SCENE5_DIALOGUE.map(line => line.id)).toEqual(['captain_open_map', 'xiaoming_straight_path']);
    expect(SCENE5_REVIEW.map(line => line.speakerId)).toEqual(['xiaoming', 'xiaoli', 'xiaoming']);
    expect(SCENE5_REVIEW[1].text).toContain('信件不在上课的地方');
    expect(SCENE5_HANDOFF.title).toBe('用线索逐项排除地点');
  });

  it('gates input until both opening lines are complete', () => {
    const initial = createScene5InitialState();
    expect(scene05Reducer(initial, { type: 'SET_REASON', value: '过早输入' })).toBe(initial);
    const response = reachResponse();
    expect(response.view).toBe('response');
    expect(scene05Reducer(response, { type: 'ADVANCE_DIALOGUE' })).toBe(response);
  });

  it('converges arbitrary, supporting, empty and whitespace responses into the same handoff', () => {
    for (const reason of ['直线也会拐弯。', '我支持小明。', '', '   ']) {
      const state = reachHandoff(reason);
      expect(state.view).toBe('handoff');
      expect(state.reason).toBe(reason);
      expect(state.reviewIndex).toBe(SCENE5_REVIEW.length - 1);
    }
  });

  it('toggles clues and hint independently during response and closes hint for review', () => {
    let state = reachResponse();
    state = scene05Reducer(state, { type: 'TOGGLE_CLUES' });
    state = scene05Reducer(state, { type: 'TOGGLE_HINT' });
    expect(state).toMatchObject({ cluesOpen: true, hintOpen: true });
    state = scene05Reducer(state, { type: 'SUBMIT_RESPONSE' });
    expect(state).toMatchObject({ view: 'review', cluesOpen: true, hintOpen: false });
    expect(scene05Reducer(state, { type: 'TOGGLE_HINT' })).toBe(state);
  });

  it('clamps and resets camera without touching the draft', () => {
    let state = reachResponse();
    state = scene05Reducer(state, { type: 'SET_REASON', value: '直线也会拐弯的。' });
    state = scene05Reducer(state, { type: 'CAMERA_ZOOM', delta: -0.4 });
    expect(state.zoom).toBe(SCENE5_ZOOM_MIN);
    state = scene05Reducer(state, { type: 'CAMERA_ZOOM', delta: 3 });
    expect(state.zoom).toBe(SCENE5_ZOOM_MAX);
    state = scene05Reducer(state, { type: 'CAMERA_ROTATE', direction: 1 });
    state = scene05Reducer(state, { type: 'CAMERA_RESET' });
    expect(state).toMatchObject({ zoom: 1, elevation: CAMPUS_VIEW.default, reason: '直线也会拐弯的。' });
    expect(state.rotation.direction).toBe(0);
  });
});

describe('scene5 local persistence', () => {
  it('writes only layer state and reason presence, never draft text or narrative state', () => {
    const storage = memoryStorage();
    persistScene5Progress(storage, reachHandoff('我的草稿明文'));
    const raw = JSON.parse(storage.getItem(SCENE5_STORAGE_KEY));
    expect(raw).toEqual({ packageVersion: '1.0.0', demoId: 'g4-campus-scene05-demo', cluesOpen: false, hintOpen: false, hasReason: true });
    expect(JSON.stringify(raw)).not.toContain('我的草稿明文');
    expect(loadScene5Progress(storage)).toEqual(createScene5InitialState());
  });

  it('keeps a usable initial state when storage fails', () => {
    const storage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
    expect(loadScene5Progress(storage)).toEqual(createScene5InitialState());
    expect(() => persistScene5Progress(storage, createScene5InitialState())).toThrow('denied');
  });
});
