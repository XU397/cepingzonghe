import { describe, expect, it } from 'vitest';
import { SCENE4_CLUES, SCENE4_DIALOGUE, SCENE4_HANDOFF, SCENE4_OPTIONS, SCENE4_REACTIONS } from '../scene04Content';
import { SCENE4_STORAGE_KEY, createScene4InitialState, loadScene4Progress, persistScene4Progress, scene04Reducer } from '../scene04State';

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), values };
}
function reachChoice() {
  let state = createScene4InitialState();
  for (let index = 0; index < SCENE4_DIALOGUE.length; index += 1) state = scene04Reducer(state, { type: 'ADVANCE_DIALOGUE' });
  return state;
}
function reachHandoff(optionId) {
  let state = reachChoice();
  if (optionId !== null) state = scene04Reducer(state, { type: 'SELECT_OPTION', optionId });
  state = scene04Reducer(state, { type: 'CONFIRM_RESPONSE' });
  expect(state.view).toBe('reaction');
  return scene04Reducer(state, { type: 'CONTINUE_REACTION' });
}

describe('scene4 narrative flow', () => {
  it('always starts from fixed dialogue with no answer and default camera', () => {
    expect(createScene4InitialState()).toMatchObject({ view: 'dialogue', dialogueIndex: 0, cluesOpen: false, selectedOptionId: null, zoom: 1, notice: null });
  });

  it('keeps original dialogue, options and clues, with a reaction for every branch', () => {
    expect(SCENE4_DIALOGUE.map(line => line.speakerId)).toEqual(['captain', 'xiaoming', 'xiaoli']);
    expect(SCENE4_OPTIONS.map(option => option.text)).toEqual(['听小明的，因为他先说的。', '听小丽的，不经过其他地点就是直接到达。', '打开地图对照一下，看路是怎么画的。', '不用管他们，我觉得是哪里就是哪里。']);
    expect(SCENE4_CLUES).toHaveLength(3);
    for (const option of SCENE4_OPTIONS) expect(SCENE4_REACTIONS[option.id].text.length).toBeGreaterThan(0);
    expect(SCENE4_REACTIONS.no_selection.text).toContain('两种说法先都保留');
    expect(SCENE4_HANDOFF.title).toBe('用地图核对两种理解');
  });

  it('gates selection until all three controlled dialogue lines are complete', () => {
    const initial = createScene4InitialState();
    expect(scene04Reducer(initial, { type: 'SELECT_OPTION', optionId: 'follow_xiaoming' })).toBe(initial);
    const choice = reachChoice();
    expect(choice.view).toBe('choice');
    expect(scene04Reducer(choice, { type: 'ADVANCE_DIALOGUE' })).toBe(choice);
  });

  it('converges every option and no selection into the same handoff without erasing the answer', () => {
    for (const optionId of [...SCENE4_OPTIONS.map(option => option.id), null]) {
      const state = reachHandoff(optionId);
      expect(state.view).toBe('handoff');
      expect(state.selectedOptionId).toBe(optionId);
    }
  });

  it('selects, reselects and rejects unknown ids only in choice view', () => {
    let state = reachChoice();
    state = scene04Reducer(state, { type: 'SELECT_OPTION', optionId: 'check_map_together' });
    state = scene04Reducer(state, { type: 'SELECT_OPTION', optionId: 'follow_xiaoli' });
    expect(state.selectedOptionId).toBe('follow_xiaoli');
    expect(scene04Reducer(state, { type: 'SELECT_OPTION', optionId: 'ghost' })).toBe(state);
    const reaction = scene04Reducer(state, { type: 'CONFIRM_RESPONSE' });
    expect(scene04Reducer(reaction, { type: 'SELECT_OPTION', optionId: 'follow_xiaoming' })).toBe(reaction);
  });

  it('preserves the answer through clues and camera operations', () => {
    let state = reachChoice();
    state = scene04Reducer(state, { type: 'SELECT_OPTION', optionId: 'trust_my_own' });
    state = scene04Reducer(state, { type: 'TOGGLE_CLUES' });
    state = scene04Reducer(state, { type: 'CAMERA_ROTATE', direction: 1 });
    state = scene04Reducer(state, { type: 'CAMERA_ZOOM', delta: 0.15 });
    state = scene04Reducer(state, { type: 'CAMERA_RESET' });
    expect(state).toMatchObject({ cluesOpen: true, selectedOptionId: 'trust_my_own', zoom: 1 });
    expect(state.rotation.direction).toBe(0);
  });
});

describe('scene4 storage observation', () => {
  it('keeps the original record fields without storing narrative internals', () => {
    const storage = memoryStorage();
    persistScene4Progress(storage, reachHandoff('follow_xiaoming'));
    const record = JSON.parse(storage.values.get(SCENE4_STORAGE_KEY));
    expect(record).toEqual({ packageVersion: '1.0.0', demoId: 'g4-campus-scene04-demo', cluesOpen: false, hasSelection: true, selectedOptionId: 'follow_xiaoming' });
  });

  it('always loads the fixed initial state', () => {
    const storage = memoryStorage();
    storage.setItem(SCENE4_STORAGE_KEY, '{"view":"handoff","selectedOptionId":"follow_xiaoming"}');
    expect(loadScene4Progress(storage)).toEqual(createScene4InitialState());
  });
});
