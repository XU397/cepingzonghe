import { describe, expect, it } from 'vitest';
import { SCENE6_CLUES, SCENE6_DIALOGUE, SCENE6_HANDOFF, SCENE6_PLACES, SCENE6_REVIEW } from '../scene06Content';
import { SCENE6_STORAGE_KEY, createScene6InitialState, loadScene6Progress, persistScene6Progress, scene06Reducer } from '../scene06State';

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), values };
}
function reachReasoning() {
  let state = createScene6InitialState();
  for (let index = 0; index < SCENE6_DIALOGUE.length; index += 1) state = scene06Reducer(state, { type: 'ADVANCE_DIALOGUE' });
  return state;
}
function reachHandoff(placeId, reason) {
  let state = reachReasoning();
  if (placeId !== null) state = scene06Reducer(state, { type: 'SELECT_PLACE', placeId });
  if (placeId !== null) state = scene06Reducer(state, { type: 'SET_REASON', value: reason });
  state = scene06Reducer(state, { type: 'SUBMIT_REASONING' });
  expect(state.view).toBe('review');
  for (let index = 0; index < SCENE6_REVIEW.length; index += 1) state = scene06Reducer(state, { type: 'ADVANCE_REVIEW' });
  return state;
}

describe('scene6 fixed reasoning narrative', () => {
  it('starts from fixed dialogue with no place, empty reason and default camera', () => {
    expect(createScene6InitialState()).toMatchObject({ view: 'dialogue', dialogueIndex: 0, reviewIndex: 0, cluesOpen: false, selectedPlaceId: null, reason: '', zoom: 1 });
  });

  it('keeps original dialogue and place order, with a shared evidence review', () => {
    expect(SCENE6_DIALOGUE.map(line => line.speakerId)).toEqual(['captain', 'xiaoli', 'xiaoming']);
    expect(SCENE6_PLACES.map(place => place.name)).toEqual(['教学楼', '图书馆', '食堂', '实验楼', '操场', '体育馆']);
    expect(SCENE6_CLUES).toHaveLength(3);
    expect(SCENE6_REVIEW).toHaveLength(4);
    expect(SCENE6_REVIEW.at(-1).text).toContain('图书馆');
    expect(SCENE6_HANDOFF.title).toBe('信件位置已锁定：图书馆');
  });

  it('gates place and reason until all three opening lines are complete', () => {
    const initial = createScene6InitialState();
    expect(scene06Reducer(initial, { type: 'SELECT_PLACE', placeId: 'library' })).toBe(initial);
    expect(scene06Reducer(initial, { type: 'SET_REASON', value: '过早理由' })).toBe(initial);
    expect(reachReasoning().view).toBe('reasoning');
  });

  it('converges all six places and arbitrary reasons into the same library handoff', () => {
    for (const place of SCENE6_PLACES) {
      const state = reachHandoff(place.id, `我的${place.name}理由`);
      expect(state.view).toBe('handoff');
      expect(state.selectedPlaceId).toBe(place.id);
      expect(state.reason).toBe(`我的${place.name}理由`);
    }
  });

  it('also permits no selection or empty reason without blocking the fixed review', () => {
    expect(reachHandoff(null, '').view).toBe('handoff');
    expect(reachHandoff('library', '').view).toBe('handoff');
  });

  it('locks the answer after submission and ignores legacy return actions', () => {
    const handoff = reachHandoff('playground', '提交后不再修改。');
    expect(scene06Reducer(handoff, { type: 'RETURN_TO_REASONING' })).toBe(handoff);
    expect(scene06Reducer(handoff, { type: 'SELECT_PLACE', placeId: 'library' })).toBe(handoff);
    expect(scene06Reducer(handoff, { type: 'SET_REASON', value: '试图改写' })).toBe(handoff);
    expect(handoff).toMatchObject({ view: 'handoff', selectedPlaceId: 'playground', reason: '提交后不再修改。' });
  });

  it('keeps answer through clues and camera operations and rejects unknown place ids', () => {
    let state = reachReasoning();
    expect(scene06Reducer(state, { type: 'SELECT_PLACE', placeId: 'ghost' })).toBe(state);
    state = scene06Reducer(state, { type: 'SELECT_PLACE', placeId: 'teaching' });
    state = scene06Reducer(state, { type: 'SET_REASON', value: '教学楼可签到。' });
    state = scene06Reducer(state, { type: 'TOGGLE_CLUES' });
    state = scene06Reducer(state, { type: 'CAMERA_ROTATE', direction: -1 });
    state = scene06Reducer(state, { type: 'CAMERA_ZOOM', delta: -0.15 });
    state = scene06Reducer(state, { type: 'CAMERA_RESET' });
    expect(state).toMatchObject({ cluesOpen: true, selectedPlaceId: 'teaching', reason: '教学楼可签到。', zoom: 1 });
  });
});

describe('scene6 storage observation', () => {
  it('persists original answer fields without reason text or narrative internals', () => {
    const storage = memoryStorage();
    persistScene6Progress(storage, reachHandoff('library', '图书馆能直接到。'));
    const record = JSON.parse(storage.values.get(SCENE6_STORAGE_KEY));
    expect(record).toEqual({ packageVersion: '1.0.0', demoId: 'g4-campus-scene06-demo', cluesOpen: false, hasPlace: true, selectedPlaceId: 'library', hasReason: true });
    expect(JSON.stringify(record)).not.toContain('图书馆能直接到');
  });

  it('always loads the fixed initial state', () => {
    const storage = memoryStorage();
    storage.setItem(SCENE6_STORAGE_KEY, '{"view":"handoff","selectedPlaceId":"library"}');
    expect(loadScene6Progress(storage)).toEqual(createScene6InitialState());
  });
});
