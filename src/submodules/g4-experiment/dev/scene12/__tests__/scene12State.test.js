import { describe, expect, it } from 'vitest';
import { SCENE12_DIALOGUE, SCENE12_MEMBERS, SCENE12_TASKS } from '../scene12Content';
import {
  SCENE12_STORAGE_KEY,
  assignedCount,
  createScene12InitialState,
  loadScene12Progress,
  persistScene12Progress,
  scene12Reducer,
  taskOfMember,
} from '../scene12State';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values,
  };
}

function enterAssignment() {
  let state = createScene12InitialState();
  for (let index = 0; index < SCENE12_DIALOGUE.length; index += 1) state = scene12Reducer(state, { type: 'ADVANCE_DIALOGUE' });
  return state;
}

function stateWith(pairs) {
  const state = enterAssignment();
  return { ...state, assignments: { ...state.assignments, ...Object.fromEntries(pairs) } };
}

const TASK_IDS = SCENE12_TASKS.map(task => task.id);
const MEMBER_IDS = SCENE12_MEMBERS.map(member => member.id);

describe('scene12 narrative contract', () => {
  it('starts on the fixed first line with no connections and an empty selection', () => {
    const state = createScene12InitialState();
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 0, selectedTaskId: null, notice: null });
    expect(assignedCount(state)).toBe(0);
    expect(TASK_IDS).toEqual(['task_a', 'task_b', 'task_c']);
    expect(MEMBER_IDS).toEqual(['captain', 'xiaoming', 'xiaoli']);
    expect(scene12Reducer(state, { type: 'ASSIGN', taskId: 'task_a', memberId: 'xiaoming' })).toBe(state);
    expect(scene12Reducer(state, { type: 'SUBMIT_ASSIGNMENT' })).toBe(state);
  });

  it('advances two player-controlled lines before opening a blank assignment board', () => {
    let state = scene12Reducer(createScene12InitialState(), { type: 'ADVANCE_DIALOGUE' });
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 1 });
    state = scene12Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state.view).toBe('assignment');
    expect(assignedCount(state)).toBe(0);
    expect(scene12Reducer(state, { type: 'ADVANCE_DIALOGUE' })).toBe(state);
  });

  it('moves through reaction to one fixed handoff', () => {
    let state = scene12Reducer(enterAssignment(), { type: 'SUBMIT_ASSIGNMENT' });
    expect(state.view).toBe('reaction');
    state = scene12Reducer(state, { type: 'CONTINUE_REACTION' });
    expect(state.view).toBe('handoff');
    expect(scene12Reducer(state, { type: 'CONTINUE_REACTION' })).toBe(state);
  });
});

describe('scene12 assignment rules', () => {
  it('assigns a free member and replaces only that task previous connection on reconnect', () => {
    let state = scene12Reducer(enterAssignment(), { type: 'ASSIGN', taskId: 'task_a', memberId: 'captain' });
    expect(state.assignments.task_a).toBe('captain');
    expect(assignedCount(state)).toBe(1);
    state = scene12Reducer(state, { type: 'ASSIGN', taskId: 'task_a', memberId: 'xiaoming' });
    expect(state.assignments.task_a).toBe('xiaoming');
    expect(assignedCount(state)).toBe(1);
    expect(state.selectedTaskId).toBeNull();
  });

  it('rejects an occupied member with a notice while keeping every existing connection', () => {
    let state = scene12Reducer(enterAssignment(), { type: 'ASSIGN', taskId: 'task_a', memberId: 'xiaoming' });
    state = scene12Reducer(state, { type: 'ASSIGN', taskId: 'task_b', memberId: 'xiaoming' });
    expect(state.assignments.task_a).toBe('xiaoming');
    expect(state.assignments.task_b).toBeNull();
    expect(assignedCount(state)).toBe(1);
    expect(state.notice).toBe('occupied:xiaoming:小明');
    expect(taskOfMember(state, 'xiaoming')).toBe('task_a');
    state = scene12Reducer(state, { type: 'CLEAR_NOTICE' });
    expect(state.notice).toBeNull();
  });

  it('allows assigning the same member again only through its current task', () => {
    const state = scene12Reducer(enterAssignment(), { type: 'ASSIGN', taskId: 'task_a', memberId: 'xiaoli' });
    expect(scene12Reducer(state, { type: 'ASSIGN', taskId: 'task_a', memberId: 'xiaoli' })).toBe(state);
  });

  it('fills all three tasks one-to-one up to 3/3', () => {
    let state = scene12Reducer(enterAssignment(), { type: 'ASSIGN', taskId: 'task_a', memberId: 'xiaoming' });
    state = scene12Reducer(state, { type: 'ASSIGN', taskId: 'task_b', memberId: 'xiaoli' });
    state = scene12Reducer(state, { type: 'ASSIGN', taskId: 'task_c', memberId: 'captain' });
    expect(assignedCount(state)).toBe(3);
    expect(taskOfMember(state, 'captain')).toBe('task_c');
  });

  it('cancels exactly one connection and leaves the others untouched', () => {
    let state = stateWith([['task_a', 'xiaoming'], ['task_b', 'xiaoli']]);
    state = scene12Reducer(state, { type: 'CANCEL_ASSIGNMENT', taskId: 'task_a' });
    expect(state.assignments.task_a).toBeNull();
    expect(state.assignments.task_b).toBe('xiaoli');
    expect(assignedCount(state)).toBe(1);
    expect(scene12Reducer(state, { type: 'CANCEL_ASSIGNMENT', taskId: 'task_a' })).toBe(state);
  });

  it('toggles task selection and supports explicit clear', () => {
    let state = scene12Reducer(enterAssignment(), { type: 'SELECT_TASK', taskId: 'task_b' });
    expect(state.selectedTaskId).toBe('task_b');
    state = scene12Reducer(state, { type: 'SELECT_TASK', taskId: 'task_b' });
    expect(state.selectedTaskId).toBeNull();
    state = scene12Reducer(state, { type: 'SELECT_TASK', taskId: 'task_b' });
    state = scene12Reducer(state, { type: 'CLEAR_SELECTION' });
    expect(state.selectedTaskId).toBeNull();
  });

  it('ignores unknown task or member ids', () => {
    const base = enterAssignment();
    expect(scene12Reducer(base, { type: 'ASSIGN', taskId: 'task_x', memberId: 'xiaoming' })).toBe(base);
    expect(scene12Reducer(base, { type: 'ASSIGN', taskId: 'task_a', memberId: 'ghost' })).toBe(base);
    expect(scene12Reducer(base, { type: 'SELECT_TASK', taskId: 'nope' })).toBe(base);
    expect(scene12Reducer(base, { type: 'CANCEL_ASSIGNMENT', taskId: 'nope' })).toBe(base);
  });
});

describe('scene12 submission and storage', () => {
  it('accepts empty, partial and full assignments without a correctness gate', () => {
    const variants = [
      [],
      [['task_a', 'xiaoming']],
      [['task_a', 'xiaoming'], ['task_b', 'xiaoli']],
      [['task_a', 'captain'], ['task_b', 'xiaoming'], ['task_c', 'xiaoli']],
    ];
    for (const pairs of variants) {
      const state = stateWith(pairs);
      const submitted = scene12Reducer(state, { type: 'SUBMIT_ASSIGNMENT' });
      expect(submitted.view).toBe('reaction');
      expect(submitted.assignments).toEqual(state.assignments);
      expect(submitted.selectedTaskId).toBeNull();
      expect(scene12Reducer(submitted, { type: 'CONTINUE_REACTION' }).view).toBe('handoff');
    }
  });

  it('locks selection, assignment, cancellation and duplicate submission after confirm', () => {
    const selected = scene12Reducer(stateWith([['task_a', 'xiaoming']]), { type: 'SELECT_TASK', taskId: 'task_b' });
    const submitted = scene12Reducer(selected, { type: 'SUBMIT_ASSIGNMENT' });
    for (const action of [
      { type: 'SELECT_TASK', taskId: 'task_c' },
      { type: 'CLEAR_SELECTION' },
      { type: 'ASSIGN', taskId: 'task_b', memberId: 'xiaoli' },
      { type: 'CANCEL_ASSIGNMENT', taskId: 'task_a' },
      { type: 'SUBMIT_ASSIGNMENT' },
    ]) expect(scene12Reducer(submitted, action)).toBe(submitted);
  });

  it('persists only view, assignment ids and count without selection, notice or display text', () => {
    const storage = memoryStorage();
    let state = scene12Reducer(enterAssignment(), { type: 'ASSIGN', taskId: 'task_a', memberId: 'xiaoming' });
    state = scene12Reducer(state, { type: 'SELECT_TASK', taskId: 'task_b' });
    persistScene12Progress(storage, state);
    const serialized = storage.values.get(SCENE12_STORAGE_KEY);
    const record = JSON.parse(serialized);
    expect(record).toMatchObject({ demoId: 'g4-campus-scene12-demo', view: 'assignment', assignedCount: 1 });
    expect(record.assignments.task_a).toBe('xiaoming');
    expect(record.selectedTaskId).toBeUndefined();
    expect(record.notice).toBeUndefined();
    expect(serialized).not.toContain(SCENE12_TASKS[0].text);
    expect(serialized).not.toContain(SCENE12_MEMBERS[0].traits);
  });

  it('always loads the fixed-entry initial state', () => {
    const storage = memoryStorage();
    storage.setItem(SCENE12_STORAGE_KEY, '{"view":"handoff"}');
    expect(loadScene12Progress(storage)).toMatchObject({ view: 'dialogue', dialogueIndex: 0, selectedTaskId: null });
    expect(assignedCount(loadScene12Progress(storage))).toBe(0);
  });

  it('keeps assignments visible when storage fails', () => {
    const state = stateWith([['task_a', 'xiaoming']]);
    const failed = scene12Reducer(state, { type: 'STORAGE_FAILURE' });
    expect(failed).toMatchObject({ view: 'assignment', notice: 'storageUnavailable' });
    expect(failed.assignments).toEqual(state.assignments);
    expect(scene12Reducer(failed, { type: 'STORAGE_FAILURE' })).toBe(failed);
  });
});
