import { describe, expect, it } from 'vitest';
import {
  SCENE1_CARDS,
  SCENE1_DIALOGUE,
  SCENE1_DISPLAY,
  SCENE1_OPTIONS,
  SCENE1_QUESTION,
  SCENE1_REACTIONS,
} from '../scene01Content';
import {
  createScene1InitialState,
  scene01Reducer,
} from '../scene01State';

function choiceState() {
  let state = createScene1InitialState();
  for (let index = 0; index < SCENE1_DIALOGUE.length; index += 1) {
    state = scene01Reducer(state, { type: 'ADVANCE_DIALOGUE' });
  }
  return state;
}

describe('scene1 narrative contract', () => {
  it('starts at the team dialogue with no option selected or task revealed', () => {
    expect(createScene1InitialState()).toMatchObject({
      view: 'dialogue',
      dialogueIndex: 0,
      selectedOptionId: null,
      notice: null,
    });
  });

  it('keeps the source question, four options, two task cards, and a reaction for every option', () => {
    expect(SCENE1_QUESTION).toContain('你拿到了校园地图');
    expect(SCENE1_OPTIONS.map(option => option.id)).toEqual([
      'study_map_first',
      'ask_and_pool_materials',
      'decide_route_alone',
      'wait_for_teammates',
    ]);
    expect(SCENE1_OPTIONS.map(option => option.text)).toEqual([
      '我先来研究地图，推出信件位置后告诉小明和小丽',
      '先询问小明和小丽手里的资料，汇总后再决定',
      '我有地图，我定好路线后告诉小明和小丽',
      '我先等小明和小丽主动把拿到的资料告诉我',
    ]);
    expect(SCENE1_DISPLAY.respond).toBe('这样做');
    expect(SCENE1_DISPLAY.responseHint).toBe('选择队长接下来要怎么做');
    expect(SCENE1_CARDS.map(card => card.title)).toEqual(['推理位置', '规划路线']);
    expect(SCENE1_OPTIONS.every(option => SCENE1_REACTIONS[option.id]?.text.length > 0)).toBe(true);
  });

  it('reveals the choice only after every dialogue line has been advanced', () => {
    let state = createScene1InitialState();
    for (let index = 1; index < SCENE1_DIALOGUE.length; index += 1) {
      state = scene01Reducer(state, { type: 'ADVANCE_DIALOGUE' });
      expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: index });
      expect(scene01Reducer(state, { type: 'SHOW_TASK' })).toBe(state);
    }
    state = scene01Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state.view).toBe('choice');
    expect(scene01Reducer(state, { type: 'ADVANCE_DIALOGUE' })).toBe(state);
  });
});

describe('scene1 response and task gates', () => {
  it('selects and changes a response only during the choice phase', () => {
    const initial = createScene1InitialState();
    expect(scene01Reducer(initial, { type: 'SELECT_OPTION', optionId: 'study_map_first' })).toBe(initial);
    let state = choiceState();
    state = scene01Reducer(state, { type: 'SELECT_OPTION', optionId: 'study_map_first' });
    expect(state.selectedOptionId).toBe('study_map_first');
    state = scene01Reducer(state, { type: 'SELECT_OPTION', optionId: 'wait_for_teammates' });
    expect(state.selectedOptionId).toBe('wait_for_teammates');
  });

  it('flags a missing response and never submits an empty choice', () => {
    const empty = choiceState();
    const noticed = scene01Reducer(empty, { type: 'MISSING_SELECTION' });
    expect(noticed.notice).toBe('missingSelection');
    expect(scene01Reducer(empty, { type: 'SUBMIT_RESPONSE' })).toBe(empty);
    const chosen = scene01Reducer(noticed, { type: 'SELECT_OPTION', optionId: 'study_map_first' });
    expect(chosen.notice).toBeNull();
  });

  it('requires response, partner reaction, then task in that order', () => {
    const choice = scene01Reducer(choiceState(), { type: 'SELECT_OPTION', optionId: 'ask_and_pool_materials' });
    const reaction = scene01Reducer(choice, { type: 'SUBMIT_RESPONSE' });
    expect(reaction.view).toBe('reaction');
    expect(scene01Reducer(choice, { type: 'SHOW_TASK' })).toBe(choice);
    const task = scene01Reducer(reaction, { type: 'SHOW_TASK' });
    expect(task.view).toBe('task');
    expect(scene01Reducer(task, { type: 'SELECT_OPTION', optionId: 'study_map_first' })).toBe(task);
    expect(scene01Reducer(task, { type: 'SHOW_TASK' })).toBe(task);
  });

  it('ignores unknown option ids and clears notices on a new selection', () => {
    const base = choiceState();
    expect(scene01Reducer(base, { type: 'SELECT_OPTION', optionId: 'ghost' })).toBe(base);
    const noticed = { ...base, notice: 'missingSelection' };
    expect(scene01Reducer(noticed, { type: 'SELECT_OPTION', optionId: 'study_map_first' }).notice).toBeNull();
  });
});
