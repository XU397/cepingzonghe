import { describe, expect, it } from 'vitest';
import { SCENE7_FACTS, SCENE7_ROUTES } from '../../scene07/scene07Data';
import { SCENE8_DIALOGUE, SCENE8_REVIEW } from '../scene08Content';
import { SCENE8_ROWS, SCENE8_ROUTE_EDGES, SCENE8_ROUTE_IDS } from '../scene08Data';
import {
  createScene8InitialState,
  loadScene8Progress,
  persistScene8Progress,
  scene08Reducer,
  SCENE8_STORAGE_KEY,
  SCENE8_ZOOM_MAX,
  SCENE8_ZOOM_MIN,
} from '../scene08State';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values,
  };
}

function responseState(reason = '') {
  return { ...createScene8InitialState(), view: 'response', dialogueIndex: SCENE8_DIALOGUE.length - 1, reason };
}

describe('scene8 candidate rows', () => {
  it('keeps the original route numbers and reuses scene7 facts without copying the five-route set', () => {
    expect(SCENE8_ROUTE_IDS).toEqual(['route2', 'route3']);
    expect(SCENE8_ROWS.map(row => row.label)).toEqual(['路线2', '路线3']);
    expect(SCENE8_ROWS[0]).toMatchObject({ pathText: '校门口—教学楼—食堂—图书馆', distance: 510, time: '10.2', advantage: '可拿水' });
    expect(SCENE8_ROWS[1]).toMatchObject({ pathText: '校门口—教学楼—实验楼—图书馆', distance: 510, time: '10.2', advantage: '可看展览' });
    for (const row of SCENE8_ROWS) {
      expect(row.distance).toBe(SCENE7_FACTS[row.id].distance);
      expect(row.time).toBe(SCENE7_FACTS[row.id].time);
    }
    expect(SCENE7_ROUTES).toHaveLength(5);
  });

  it('highlights only the three road segments each route actually passes', () => {
    expect(SCENE8_ROUTE_EDGES.route2).toEqual(['gate|teaching', 'cafeteria|teaching', 'cafeteria|library']);
    expect(SCENE8_ROUTE_EDGES.route3).toEqual(['gate|teaching', 'lab|teaching', 'lab|library']);
    expect(SCENE8_ROUTE_EDGES.route2).not.toContain('library|teaching');
  });
});

describe('scene8 reducer', () => {
  it('starts with fixed dialogue, a neutral map and an empty response', () => {
    let state = createScene8InitialState();
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 0, viewRouteId: null, reason: '', notice: null });
    expect(scene08Reducer(state, { type: 'SET_REASON', value: '过早输入' })).toBe(state);
    state = scene08Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state).toMatchObject({ view: 'dialogue', dialogueIndex: 1 });
    state = scene08Reducer(state, { type: 'ADVANCE_DIALOGUE' });
    expect(state.view).toBe('response');
  });

  it('switches the viewed route without treating it as a final choice', () => {
    let state = scene08Reducer(createScene8InitialState(), { type: 'VIEW_ROUTE', routeId: 'route2' });
    expect(state.viewRouteId).toBe('route2');
    state = scene08Reducer(state, { type: 'VIEW_ROUTE', routeId: 'route3' });
    expect(state.viewRouteId).toBe('route3');
    state = scene08Reducer(state, { type: 'VIEW_ROUTE', routeId: 'route1' });
    expect(state.viewRouteId).toBe('route3');
  });

  it('keeps the response draft while viewing and rotating', () => {
    let state = responseState('我想走路线2，顺路拿水。');
    state = scene08Reducer(state, { type: 'VIEW_ROUTE', routeId: 'route3' });
    state = scene08Reducer(state, { type: 'CAMERA_ROTATE', direction: 1 });
    expect(state.reason).toBe('我想走路线2，顺路拿水。');
    expect(state.viewRouteId).toBe('route3');
    expect(state.rotation).toEqual({ direction: 1, key: 1 });
  });

  it('clamps zoom and resets the camera back to the scene default', () => {
    let state = scene08Reducer(createScene8InitialState(), { type: 'CAMERA_ZOOM', delta: 5 });
    expect(state.zoom).toBe(SCENE8_ZOOM_MAX);
    state = scene08Reducer(state, { type: 'CAMERA_ZOOM', delta: -5 });
    expect(state.zoom).toBe(SCENE8_ZOOM_MIN);
    state = scene08Reducer(state, { type: 'CAMERA_RESET' });
    expect(state.zoom).toBe(1);
    expect(state.rotation).toEqual({ direction: 0, key: 1 });
  });

  it('ignores invalid rotate directions', () => {
    const state = createScene8InitialState();
    expect(scene08Reducer(state, { type: 'CAMERA_ROTATE', direction: 0 }).rotation.key).toBe(0);
  });

  it('accepts arbitrary, unrelated and empty responses into the same review', () => {
    for (const reason of ['先走路线2。', '任何自由回答', '', '   ']) {
      const state = scene08Reducer(responseState(reason), { type: 'SUBMIT_RESPONSE' });
      expect(state).toMatchObject({ view: 'review', reviewIndex: 0, reason });
    }
  });

  it('locks the response through review and handoff', () => {
    let state = scene08Reducer(responseState('提交后不改'), { type: 'SUBMIT_RESPONSE' });
    expect(scene08Reducer(state, { type: 'SET_REASON', value: '改写' })).toBe(state);
    for (let index = 0; index < SCENE8_REVIEW.length; index += 1) {
      state = scene08Reducer(state, { type: 'ADVANCE_REVIEW' });
    }
    expect(state.view).toBe('handoff');
    expect(scene08Reducer(state, { type: 'SET_REASON', value: '改写' })).toBe(state);
    expect(scene08Reducer(state, { type: 'SUBMIT_RESPONSE' })).toBe(state);
  });
});

describe('scene8 persistence', () => {
  it('records observation keys without storing the response text', () => {
    const storage = memoryStorage();
    let state = scene08Reducer(responseState('经过食堂可以拿水，也更省时间。'), { type: 'VIEW_ROUTE', routeId: 'route2' });
    persistScene8Progress(storage, state);
    const record = JSON.parse(storage.values.get(SCENE8_STORAGE_KEY));
    expect(record).toMatchObject({ demoId: 'g4-campus-scene08-demo', viewRouteId: 'route2', hasReason: true });
    expect(JSON.stringify(record)).not.toContain('经过食堂');
  });

  it('always reloads from the fixed entry instead of restoring a saved view', () => {
    const storage = memoryStorage();
    const state = scene08Reducer(responseState('草稿'), { type: 'VIEW_ROUTE', routeId: 'route3' });
    persistScene8Progress(storage, state);
    const restored = loadScene8Progress(storage);
    expect(restored).toMatchObject({ view: 'dialogue', dialogueIndex: 0, viewRouteId: null, reason: '' });
  });

  it('starts with a usable state when reads fail', () => {
    const brokenStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => {}, removeItem: () => {} };
    expect(loadScene8Progress(brokenStorage).notice).toBeNull();
    expect(() => persistScene8Progress(memoryStorage(), createScene8InitialState())).not.toThrow();
  });
});
