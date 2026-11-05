import { describe, expect, it } from 'vitest';
import { SCENE9_DIALOGUE, SCENE9_HANDOFF, SCENE9_OPTIONS, SCENE9_REACTIONS } from '../scene09Content';
import {
  createScene9InitialState,
  loadScene9Progress,
  persistScene9Progress,
  scene09Reducer,
  SCENE9_STORAGE_KEY,
} from '../scene09State';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values,
  };
}

function choiceState(selectedOptionId = null) {
  return { ...createScene9InitialState(), view: 'choice', dialogueIndex: SCENE9_DIALOGUE.length - 1, selectedOptionId };
}

describe('scene9 state', () => {
  it('starts with fixed dialogue, no preselected option and a neutral map', () => {
    let state = createScene9InitialState();
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 0, selectedOptionId: null, viewRouteId: null, notice: null });
    expect(scene09Reducer(state, { type: 'SELECT_OPTION', optionId: 'option1' })).toBe(state);
    state = scene09Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 1 });
    expect(scene09Reducer(state, { type: 'ADVANCE_DIALOGUE' }).view).toBe('choice');
  });

  it('selects and reselects without auto-advancing', () => {
    let state = scene09Reducer(choiceState(), { type: 'SELECT_OPTION', optionId: 'option1' });
    expect(state.selectedOptionId).toBe('option1');
    state = scene09Reducer(state, { type: 'SELECT_OPTION', optionId: 'option3' });
    expect(state.selectedOptionId).toBe('option3');
    expect(state.view).toBe('choice');
    expect(scene09Reducer(state, { type: 'SELECT_OPTION', optionId: 'option9' })).toBe(state);
  });

  it('keeps the answer while viewing routes and moving the camera', () => {
    let state = scene09Reducer(choiceState('option3'), { type: 'VIEW_ROUTE', routeId: 'route2' });
    state = scene09Reducer(state, { type: 'VIEW_ROUTE', routeId: 'route1' });
    state = scene09Reducer(state, { type: 'CAMERA_ROTATE', direction: -1 });
    expect(state.selectedOptionId).toBe('option3');
    expect(state.viewRouteId).toBe('route1');
    expect(state.rotation.key).toBe(1);
  });

  it('gives all four options and no selection a reaction, then one fixed handoff', () => {
    for (const optionId of [...SCENE9_OPTIONS.map(option => option.id), null]) {
      let state = scene09Reducer(choiceState(optionId), { type: 'CONFIRM_RESPONSE' });
      expect(state.view).toBe('reaction');
      expect(SCENE9_REACTIONS[optionId ?? 'no_selection'].text).toBeTruthy();
      state = scene09Reducer(state, { type: 'CONTINUE_REACTION' });
      expect(state.view).toBe('handoff');
      expect(SCENE9_HANDOFF.title).toBe('路线2为主，路线3备选');
    }
  });

  it('locks the selected answer after confirmation', () => {
    let state = scene09Reducer(choiceState('option1'), { type: 'CONFIRM_RESPONSE' });
    expect(scene09Reducer(state, { type: 'SELECT_OPTION', optionId: 'option4' })).toBe(state);
    expect(scene09Reducer(state, { type: 'CONFIRM_RESPONSE' })).toBe(state);
    state = scene09Reducer(state, { type: 'CONTINUE_REACTION' });
    expect(scene09Reducer(state, { type: 'SELECT_OPTION', optionId: 'option2' })).toBe(state);
    expect(scene09Reducer(state, { type: 'ADVANCE_DIALOGUE' })).toBe(state);
  });

  it('persists the selection and viewed route without restoring them on reload', () => {
    const storage = memoryStorage();
    let state = scene09Reducer(choiceState('option2'), { type: 'VIEW_ROUTE', routeId: 'route5' });
    persistScene9Progress(storage, state);
    const record = JSON.parse(storage.values.get(SCENE9_STORAGE_KEY));
    expect(record).toMatchObject({ demoId: 'g4-campus-scene09-demo', selectedOptionId: 'option2', hasSelection: true, viewRouteId: 'route5' });
    const restored = loadScene9Progress(storage);
    expect(restored).toMatchObject({ view: 'dialogue', selectedOptionId: null, viewRouteId: null });
  });
});
