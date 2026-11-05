import { describe, expect, it } from 'vitest';
import { SCENE3_BRIEFING, SCENE3_CARDS } from '../scene03Content';
import {
  createScene3InitialState,
  loadScene3Progress,
  persistScene3Progress,
  placedCount,
  scene03Reducer,
  SCENE3_STORAGE_KEY,
} from '../scene03State';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values,
  };
}

function sortingState() {
  let state = createScene3InitialState();
  for (let index = 0; index < SCENE3_BRIEFING.length; index += 1) {
    state = index < SCENE3_BRIEFING.length - 1
      ? scene03Reducer(state, { type: 'ADVANCE_BRIEFING' })
      : scene03Reducer(state, { type: 'START_SORTING' });
  }
  return state;
}

function placeAll(state, target = 'letter_clues') {
  let next = state;
  for (const card of SCENE3_CARDS) next = scene03Reducer(next, { type: 'MOVE_CARD', cardId: card.id, target });
  return next;
}

describe('scene3 narrative gates', () => {
  it('starts with briefing and all eight cards in the bank', () => {
    const state = createScene3InitialState();
    expect(state).toMatchObject({ view: 'briefing', briefingIndex: 0, selectedCardId: null });
    expect(Object.keys(state.placement)).toHaveLength(8);
    expect(Object.values(state.placement).every(target => target === 'bank')).toBe(true);
    expect(placedCount(state)).toBe(0);
  });

  it('does not allow moving or starting before the two briefing lines complete', () => {
    const initial = createScene3InitialState();
    expect(scene03Reducer(initial, { type: 'START_SORTING' })).toBe(initial);
    expect(scene03Reducer(initial, { type: 'MOVE_CARD', cardId: 'exclude_sports', target: 'letter_clues' })).toBe(initial);
    const second = scene03Reducer(initial, { type: 'ADVANCE_BRIEFING' });
    expect(second).toMatchObject({ view: 'briefing', briefingIndex: 1 });
    expect(scene03Reducer(second, { type: 'ADVANCE_BRIEFING' })).toBe(second);
    expect(scene03Reducer(second, { type: 'START_SORTING' }).view).toBe('sorting');
  });

  it('completes only when all eight cards are placed and can return without losing them', () => {
    const sorting = sortingState();
    expect(scene03Reducer(sorting, { type: 'COMPLETE_SORTING' })).toBe(sorting);
    const seven = placeAll(sorting).placement;
    expect(Object.keys(seven)).toHaveLength(8);
    const all = placeAll(sorting);
    expect(placedCount(all)).toBe(8);
    const complete = scene03Reducer(all, { type: 'COMPLETE_SORTING' });
    expect(complete.view).toBe('complete');
    expect(scene03Reducer(complete, { type: 'MOVE_CARD', cardId: 'start_gate', target: 'bank' })).toBe(complete);
    const returned = scene03Reducer(complete, { type: 'RETURN_TO_SORTING' });
    expect(returned.view).toBe('sorting');
    expect(returned.placement).toEqual(all.placement);
  });
});

describe('scene3 placement rules', () => {
  it('moves a card into a category and counts it as placed', () => {
    const state = scene03Reducer(sortingState(), { type: 'MOVE_CARD', cardId: 'exclude_sports', target: 'letter_clues' });
    expect(state.placement.exclude_sports).toBe('letter_clues');
    expect(placedCount(state)).toBe(1);
    expect(state.selectedCardId).toBeNull();
  });

  it('moves cards across categories and back to the bank without copying', () => {
    let state = scene03Reducer(sortingState(), { type: 'MOVE_CARD', cardId: 'start_gate', target: 'route_planning' });
    state = scene03Reducer(state, { type: 'MOVE_CARD', cardId: 'start_gate', target: 'letter_clues' });
    expect(state.placement.start_gate).toBe('letter_clues');
    expect(placedCount(state)).toBe(1);
    state = scene03Reducer(state, { type: 'MOVE_CARD', cardId: 'start_gate', target: 'bank' });
    expect(state.placement.start_gate).toBe('bank');
    expect(placedCount(state)).toBe(0);
  });

  it('ignores invalid cards, invalid targets, and no-op moves', () => {
    const state = sortingState();
    expect(scene03Reducer(state, { type: 'MOVE_CARD', cardId: 'unknown', target: 'bank' })).toBe(state);
    expect(scene03Reducer(state, { type: 'MOVE_CARD', cardId: 'start_gate', target: 'nowhere' })).toBe(state);
    expect(scene03Reducer(state, { type: 'MOVE_CARD', cardId: 'start_gate', target: 'bank' })).toBe(state);
    expect(scene03Reducer(state, { type: 'SELECT_CARD', cardId: 'unknown' })).toBe(state);
  });

  it('supports click-to-place and re-click deselection', () => {
    let state = scene03Reducer(sortingState(), { type: 'SELECT_CARD', cardId: 'time_and_speed' });
    expect(state.selectedCardId).toBe('time_and_speed');
    state = scene03Reducer(state, { type: 'SELECT_CARD', cardId: 'time_and_speed' });
    expect(state.selectedCardId).toBeNull();
    state = scene03Reducer(sortingState(), { type: 'SELECT_CARD', cardId: 'time_and_speed' });
    state = scene03Reducer(state, { type: 'MOVE_CARD', cardId: 'time_and_speed', target: 'route_planning' });
    expect(state).toMatchObject({ selectedCardId: null, placement: { time_and_speed: 'route_planning' } });
  });

  it('allows all eight cards in one category without capacity or correctness judgments', () => {
    const state = placeAll(sortingState(), 'route_planning');
    expect(placedCount(state)).toBe(8);
    expect(Object.values(state.placement).every(target => target === 'route_planning')).toBe(true);
  });

  it('keeps each card source ownership attached to the original teammate', () => {
    expect(SCENE3_CARDS.filter(card => card.ownerId === 'xiaoming')).toHaveLength(4);
    expect(SCENE3_CARDS.filter(card => card.ownerId === 'xiaoli')).toHaveLength(4);
  });
});

describe('scene3 local persistence', () => {
  it('writes placement without any answer mapping and never restores it', () => {
    const storage = memoryStorage();
    let state = scene03Reducer(sortingState(), { type: 'MOVE_CARD', cardId: 'exclude_sports', target: 'letter_clues' });
    state = scene03Reducer(state, { type: 'SELECT_CARD', cardId: 'start_gate' });
    persistScene3Progress(storage, state);
    const raw = JSON.parse(storage.getItem(SCENE3_STORAGE_KEY));
    expect(raw).toMatchObject({ packageVersion: '1.0.0', demoId: 'g4-campus-scene03-demo', placedCount: 1 });
    expect(raw.placement.exclude_sports).toBe('letter_clues');
    expect(raw).not.toHaveProperty('selectedCardId');
    expect(raw).not.toHaveProperty('view');
    expect(JSON.stringify(raw)).not.toMatch(/正确|answer|correct/i);
    expect(loadScene3Progress(storage)).toEqual(createScene3InitialState());
  });

  it('keeps a usable in-memory state when storage fails', () => {
    const storage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
    expect(loadScene3Progress(storage)).toEqual(createScene3InitialState());
    expect(() => persistScene3Progress(storage, createScene3InitialState())).toThrow('denied');
  });
});
