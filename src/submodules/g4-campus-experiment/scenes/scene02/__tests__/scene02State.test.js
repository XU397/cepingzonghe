import { describe, expect, it } from 'vitest';
import {
  getScene2Opening,
  MATERIALS,
  RESPONSE,
  SCENE2_REACTIONS,
  UI_TEXT,
} from '../scene02Content';
import {
  createInitialState,
  scene02Reducer,

} from '../scene02State';

function materialsState() {
  let state = createInitialState();
  state = scene02Reducer(state, { type: 'ADVANCE_DIALOGUE' });
  return scene02Reducer(state, { type: 'ADVANCE_DIALOGUE' });
}

function responseState(optionId = null) {
  let state = materialsState();
  for (const material of MATERIALS) state = scene02Reducer(state, { type: 'OPEN_MATERIAL', materialId: material.id });
  state = scene02Reducer(state, { type: 'OPEN_RESPONSE' });
  if (optionId) state = scene02Reducer(state, { type: 'SELECT_OPTION', optionId });
  return state;
}

describe('scene02 narrative transitions', () => {
  it('starts at the first dialogue line with no viewed cards or response', () => {
    expect(createInitialState()).toMatchObject({
      view: 'dialogue', dialogueIndex: 0, openedMaterialIds: [], selectedOptionId: null,
    });
  });

  it('reveals materials only after both controlled dialogue lines', () => {
    let state = createInitialState();
    expect(scene02Reducer(state, { type: 'OPEN_MATERIAL', materialId: 'xiaoming_materials' })).toBe(state);
    state = scene02Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 1 });
    state = scene02Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state.view).toBe('materials');
  });

  it('allows either card order and requires both cards before responding', () => {
    let state = materialsState();
    expect(scene02Reducer(state, { type: 'OPEN_RESPONSE' })).toBe(state);
    state = scene02Reducer(state, { type: 'OPEN_MATERIAL', materialId: 'xiaoli_materials' });
    expect(state.openedMaterialIds).toEqual(['xiaoli_materials']);
    expect(scene02Reducer(state, { type: 'OPEN_RESPONSE' })).toBe(state);
    const duplicate = scene02Reducer(state, { type: 'OPEN_MATERIAL', materialId: 'xiaoli_materials' });
    expect(duplicate).toBe(state);
    state = scene02Reducer(state, { type: 'OPEN_MATERIAL', materialId: 'xiaoming_materials' });
    state = scene02Reducer(state, { type: 'OPEN_RESPONSE' });
    expect(state).toMatchObject({ view: 'response', openedMaterialIds: ['xiaoli_materials', 'xiaoming_materials'] });
  });

  it('returns to already opened materials without losing the current response', () => {
    const response = responseState('take_both_cards');
    const materials = scene02Reducer(response, { type: 'ENLARGE_MATERIALS' });
    expect(materials.view).toBe('materials');
    expect(materials.openedMaterialIds).toHaveLength(2);
    expect(materials.selectedOptionId).toBe('take_both_cards');
    expect(scene02Reducer(materials, { type: 'OPEN_RESPONSE' }).selectedOptionId).toBe('take_both_cards');
  });

  it('requires a response and confirms it into a partner reaction', () => {
    const empty = responseState();
    expect(scene02Reducer(empty, { type: 'CONFIRM_SUCCESS', optionId: null })).toBe(empty);
    expect(scene02Reducer(empty, { type: 'MISSING_RESPONSE' }).notice).toBe('missingResponse');
    const selected = scene02Reducer(empty, { type: 'SELECT_OPTION', optionId: 'organize_information' });
    const reaction = scene02Reducer(selected, { type: 'CONFIRM_SUCCESS', optionId: 'organize_information' });
    expect(reaction).toMatchObject({ view: 'reaction', selectedOptionId: 'organize_information' });
    expect(scene02Reducer(reaction, { type: 'CONFIRM_SUCCESS', optionId: 'organize_information' })).toBe(reaction);
    const handoff = scene02Reducer(reaction, { type: 'SHOW_HANDOFF' });
    expect(handoff.view).toBe('handoff');
    expect(scene02Reducer(selected, { type: 'SHOW_HANDOFF' })).toBe(selected);
  });

  it('rejects stale actions and invalid ids', () => {
    const state = responseState('follow_teammates');
    expect(scene02Reducer(state, { type: 'SELECT_OPTION', optionId: 'unknown' })).toBe(state);
    expect(scene02Reducer(state, { type: 'CONFIRM_SUCCESS', optionId: 'take_both_cards' })).toBe(state);
    expect(scene02Reducer(state, { type: 'OPEN_MATERIAL', materialId: 'ghost' })).toBe(state);
  });
});

describe('scene02 narrative content', () => {
  it('has a distinct opening for every scene1 choice and a reaction for every scene2 response', () => {
    for (const id of ['study_map_first', 'ask_and_pool_materials', 'decide_route_alone', 'wait_for_teammates']) {
      const lines = getScene2Opening(id);
      expect(lines).toHaveLength(2);
      expect(lines[0].text.length).toBeGreaterThan(0);
      expect(lines[1].text).toContain('每张卡有4条信息');
    }
    for (const option of RESPONSE.options) expect(SCENE2_REACTIONS[option.id]?.text.length).toBeGreaterThan(0);
    expect(RESPONSE.options.map(option => option.text)).toEqual([
      '你们自己先分析资料，我先去研究地图。',
      '信息有点乱，咱们先把信息分分类。',
      '把两张卡都给我，我来统一看。',
      '你们看完告诉我信在哪，我跟着走就行。',
    ]);
    expect(RESPONSE.prompt).toBe('看到队友的资料后，你会怎么说？');
    expect(UI_TEXT.respond).toBe('这样说');
    expect(MATERIALS.flatMap(material => material.items)).toHaveLength(8);
  });
});
