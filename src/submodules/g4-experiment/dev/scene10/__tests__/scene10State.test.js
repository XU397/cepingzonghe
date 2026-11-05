import { describe, expect, it } from 'vitest';
import { SCENE10_DIALOGUE, SCENE10_HANDOFF, SCENE10_OPTIONS, SCENE10_REACTIONS } from '../scene10Content';
import {
  createScene10InitialState,
  loadScene10Progress,
  persistScene10Progress,
  scene10Reducer,
  SCENE10_STORAGE_KEY,
} from '../scene10State';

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
  return { ...createScene10InitialState(), view: 'choice', dialogueIndex: SCENE10_DIALOGUE.length - 1, selectedOptionId };
}

describe('scene10 state', () => {
  it('starts with fixed dialogue and no answer even though a route is decided in the story', () => {
    let state = createScene10InitialState();
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 0, selectedOptionId: null, viewRouteId: null });
    expect(scene10Reducer(state, { type: 'SELECT_OPTION', optionId: 'option4' })).toBe(state);
    state = scene10Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state.dialogueIndex).toBe(1);
    expect(scene10Reducer(state, { type: 'ADVANCE_DIALOGUE' }).view).toBe('choice');
  });

  it('allows reselecting and keeps the answer across map viewing', () => {
    let state = scene10Reducer(choiceState('option4'), { type: 'SELECT_OPTION', optionId: 'option1' });
    state = scene10Reducer(state, { type: 'VIEW_ROUTE', routeId: 'route1' });
    state = scene10Reducer(state, { type: 'CAMERA_ZOOM', delta: 0.15 });
    expect(state).toMatchObject({ view: 'choice', selectedOptionId: 'option1', viewRouteId: 'route1', zoom: 1.15 });
  });

  it('gives all four options and no selection a reaction, then one fixed handoff', () => {
    for (const optionId of [...SCENE10_OPTIONS.map(option => option.id), null]) {
      let state = scene10Reducer(choiceState(optionId), { type: 'CONFIRM_RESPONSE' });
      expect(state.view).toBe('reaction');
      expect(SCENE10_REACTIONS[optionId ?? 'no_selection'].text).toBeTruthy();
      state = scene10Reducer(state, { type: 'CONTINUE_REACTION' });
      expect(state.view).toBe('handoff');
      expect(SCENE10_HANDOFF.next).toBe('审核路线备忘录');
    }
  });

  it('locks the answer after confirmation', () => {
    let state = scene10Reducer(choiceState('option2'), { type: 'CONFIRM_RESPONSE' });
    expect(scene10Reducer(state, { type: 'SELECT_OPTION', optionId: 'option1' })).toBe(state);
    state = scene10Reducer(state, { type: 'CONTINUE_REACTION' });
    expect(scene10Reducer(state, { type: 'SELECT_OPTION', optionId: 'option4' })).toBe(state);
    expect(scene10Reducer(state, { type: 'CONFIRM_RESPONSE' })).toBe(state);
  });

  it('preserves the original option and states the updated checkpoint facts without compliance claims', () => {
    expect(SCENE10_OPTIONS[3].text).toBe('不行，路线1违规，路线2虽然远，但合规没超时。');
    expect(SCENE10_REACTIONS.option4.text).not.toContain('合规');
    // 图书馆已计入星标：路线1只有1个星标不满足规则；新增文案仍不替学生宣称路线2已经合规。
    expect(SCENE10_REACTIONS.option1.text).toContain('只有1个星标打卡点');
    expect(SCENE10_HANDOFF.text).toContain('路线1只有1个星标打卡点');
    expect(SCENE10_HANDOFF.text).not.toContain('已经合规');
  });

  it('persists independently under the scene10 key and reloads from fixed dialogue', () => {
    const storage = memoryStorage();
    const state = choiceState('option3');
    persistScene10Progress(storage, state);
    const record = JSON.parse(storage.values.get(SCENE10_STORAGE_KEY));
    expect(record.demoId).toBe('g4-campus-scene10-demo');
    expect(record.selectedOptionId).toBe('option3');
    expect(loadScene10Progress(storage)).toMatchObject({ view: 'dialogue', selectedOptionId: null, viewRouteId: null });
  });
});
