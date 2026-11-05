import { describe, expect, it } from 'vitest';
import { SCENE11_DIALOGUE, SCENE11_OPTIONS, SCENE11_REVIEW } from '../scene11Content';
import {
  createScene11InitialState,
  loadScene11Progress,
  persistScene11Progress,
  scene11Reducer,
  SCENE11_STORAGE_KEY,
} from '../scene11State';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values,
  };
}

function enterAudit() {
  let state = createScene11InitialState();
  for (let index = 0; index < SCENE11_DIALOGUE.length; index += 1) {
    state = scene11Reducer(state, { type: 'ADVANCE_DIALOGUE' });
  }
  return state;
}

describe('scene11 state', () => {
  it('starts at the fixed dialogue with empty answers and closed material panels', () => {
    const state = createScene11InitialState();
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 0, reviewIndex: 0, selectedOptionIds: [], rulesOpen: false, cluesOpen: false, viewRouteId: null });
    expect(scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId: 'option1' })).toBe(state);
    expect(scene11Reducer(state, { type: 'SUBMIT_AUDIT' })).toBe(state);
  });

  it('advances the two fixed opening lines before enabling the audit', () => {
    let state = createScene11InitialState();
    state = scene11Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 1 });
    state = scene11Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state.view).toBe('audit');
    expect(scene11Reducer(state, { type: 'ADVANCE_DIALOGUE' })).toBe(state);
  });

  it('toggles multiple options independently and unselects without clearing others', () => {
    let state = enterAudit();
    for (const optionId of ['option1', 'option3', 'option5']) state = scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId });
    expect(state.selectedOptionIds).toEqual(['option1', 'option3', 'option5']);
    state = scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId: 'option3' });
    expect(state.selectedOptionIds).toEqual(['option1', 'option5']);
    state = scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId: 'option3' });
    expect(state.selectedOptionIds).toEqual(['option1', 'option5', 'option3']);
    expect(scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId: 'unknown' })).toBe(state);
  });

  it('keeps selections and map state through rules/clues toggles and camera moves', () => {
    let state = scene11Reducer(enterAudit(), { type: 'TOGGLE_OPTION', optionId: 'option2' });
    state = scene11Reducer(state, { type: 'VIEW_ROUTE', routeId: 'route2' });
    state = scene11Reducer(state, { type: 'TOGGLE_RULES' });
    state = scene11Reducer(state, { type: 'TOGGLE_CLUES' });
    state = scene11Reducer(state, { type: 'CAMERA_ROTATE', direction: 1 });
    expect(state.selectedOptionIds).toEqual(['option2']);
    expect(state).toMatchObject({ viewRouteId: 'route2', rulesOpen: true, cluesOpen: true, rotation: { direction: 1, key: 1 } });
    state = scene11Reducer(state, { type: 'TOGGLE_RULES' });
    expect(state).toMatchObject({ rulesOpen: false, cluesOpen: true });
  });

  it('converges all 32 selection combinations without judging correctness', () => {
    for (let mask = 0; mask < 2 ** SCENE11_OPTIONS.length; mask += 1) {
      let state = enterAudit();
      SCENE11_OPTIONS.forEach((option, index) => {
        if (mask & (1 << index)) state = scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId: option.id });
      });
      const selectedOptionIds = state.selectedOptionIds;
      state = scene11Reducer(state, { type: 'SUBMIT_AUDIT' });
      expect(state.view).toBe('reaction');
      expect(state.selectedOptionIds).toEqual(selectedOptionIds);
      expect(state.rulesOpen).toBe(false);
      expect(state.cluesOpen).toBe(false);
      expect(scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId: 'option1' })).toBe(state);
      expect(scene11Reducer(state, { type: 'SUBMIT_AUDIT' })).toBe(state);
      state = scene11Reducer(state, { type: 'CONTINUE_REACTION' });
      expect(state).toMatchObject({ view: 'review', reviewIndex: 0 });
      for (let index = 0; index < SCENE11_REVIEW.length; index += 1) state = scene11Reducer(state, { type: 'ADVANCE_REVIEW' });
      expect(state.view).toBe('handoff');
      expect(state.selectedOptionIds).toEqual(selectedOptionIds);
      expect(scene11Reducer(state, { type: 'TOGGLE_RULES' })).toBe(state);
    }
  });

  it('uses one fixed review sequence after an empty submission', () => {
    let state = scene11Reducer(enterAudit(), { type: 'SUBMIT_AUDIT' });
    expect(state).toMatchObject({ view: 'reaction', selectedOptionIds: [] });
    state = scene11Reducer(state, { type: 'CONTINUE_REACTION' });
    for (let index = 0; index < SCENE11_REVIEW.length - 1; index += 1) {
      expect(state).toMatchObject({ view: 'review', reviewIndex: index });
      state = scene11Reducer(state, { type: 'ADVANCE_REVIEW' });
    }
    expect(state).toMatchObject({ view: 'review', reviewIndex: SCENE11_REVIEW.length - 1 });
    state = scene11Reducer(state, { type: 'ADVANCE_REVIEW' });
    expect(state.view).toBe('handoff');
  });

  it('persists only option ids and observations without restoring the old view', () => {
    const storage = memoryStorage();
    let state = scene11Reducer(enterAudit(), { type: 'TOGGLE_OPTION', optionId: 'option1' });
    state = scene11Reducer(state, { type: 'TOGGLE_OPTION', optionId: 'option4' });
    persistScene11Progress(storage, state);
    const serialized = storage.values.get(SCENE11_STORAGE_KEY);
    const record = JSON.parse(serialized);
    expect(record).toMatchObject({ demoId: 'g4-campus-scene11-demo', selectedOptionIds: ['option1', 'option4'], hasSelection: true });
    expect(serialized).not.toContain('打卡点');
    expect(serialized).not.toContain(SCENE11_OPTIONS[0].text);
    const restored = loadScene11Progress(storage);
    expect(restored).toMatchObject({ view: 'dialogue', dialogueIndex: 0, selectedOptionIds: [], rulesOpen: false, cluesOpen: false });
  });

  it('records storage failure without changing the current answer', () => {
    const state = scene11Reducer(enterAudit(), { type: 'TOGGLE_OPTION', optionId: 'option2' });
    const failed = scene11Reducer(state, { type: 'STORAGE_FAILURE' });
    expect(failed).toMatchObject({ view: 'audit', selectedOptionIds: ['option2'], notice: 'storageUnavailable' });
    expect(scene11Reducer(failed, { type: 'STORAGE_FAILURE' })).toBe(failed);
  });
});
