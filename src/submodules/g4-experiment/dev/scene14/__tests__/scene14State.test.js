import { describe, expect, it } from 'vitest';
import { SCENE14_CLOSING_DIALOGUE, SCENE14_DISCOVERY_DIALOGUE } from '../scene14Content';
import {
  createScene14InitialState,
  loadScene14Progress,
  persistScene14Progress,
  scene14Reducer,
  SCENE14_STORAGE_KEY,
  SCENE14_VIEWS,
} from '../scene14State';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values,
  };
}

function readyDiscovery() {
  let state = createScene14InitialState();
  for (let index = 0; index < SCENE14_DISCOVERY_DIALOGUE.length; index += 1) state = scene14Reducer(state, { type: 'ADVANCE_DISCOVERY' });
  return state;
}

describe('scene14 ending state', () => {
  it('starts at the fixed arrival line and gates opening until the dialogue is complete', () => {
    let state = createScene14InitialState();
    expect(state).toMatchObject({ view: 'discovery', dialogueIndex: 0, discoveryReady: false, closingIndex: 0, playToken: 0 });
    expect(scene14Reducer(state, { type: 'OPEN_VIDEO' })).toBe(state);
    state = scene14Reducer(state, { type: 'ADVANCE_DISCOVERY' });
    expect(state).toMatchObject({ view: 'discovery', dialogueIndex: 1, discoveryReady: false });
    state = scene14Reducer(state, { type: 'ADVANCE_DISCOVERY' });
    expect(state.discoveryReady).toBe(true);
    expect(scene14Reducer(state, { type: 'ADVANCE_DISCOVERY' })).toBe(state);
    expect(SCENE14_VIEWS).toEqual(['discovery', 'playing', 'reading', 'closing', 'done']);
  });

  it('plays the video exactly once per open and blocks duplicate plays', () => {
    let state = scene14Reducer(readyDiscovery(), { type: 'OPEN_VIDEO' });
    expect(state).toMatchObject({ view: 'playing', playToken: 1 });
    expect(scene14Reducer(state, { type: 'OPEN_VIDEO' })).toBe(state);
  });

  it('natural end, skip, and playback failure all land on reading; failure keeps a notice', () => {
    const playing = scene14Reducer(readyDiscovery(), { type: 'OPEN_VIDEO' });
    expect(scene14Reducer(playing, { type: 'PLAY_ENDED' })).toMatchObject({ view: 'reading', notice: null });
    expect(scene14Reducer(playing, { type: 'SKIP_PLAY' })).toMatchObject({ view: 'reading', notice: null });
    expect(scene14Reducer(playing, { type: 'PLAY_FAILED' })).toMatchObject({ view: 'reading', notice: 'videoUnavailable' });
    const reading = scene14Reducer(playing, { type: 'PLAY_ENDED' });
    expect(scene14Reducer(reading, { type: 'PLAY_ENDED' })).toBe(reading);
  });

  it('supports reduced-motion direct reading only after the fixed discovery dialogue', () => {
    const initial = createScene14InitialState();
    expect(scene14Reducer(initial, { type: 'SKIP_PLAY' })).toBe(initial);
    const ready = readyDiscovery();
    const reading = scene14Reducer(ready, { type: 'SKIP_PLAY' });
    expect(reading).toMatchObject({ view: 'reading', playToken: 0, notice: null });
  });

  it('requires an explicit reading action and two closing lines before done', () => {
    const playing = scene14Reducer(readyDiscovery(), { type: 'OPEN_VIDEO' });
    expect(scene14Reducer(playing, { type: 'FINISH_READING' })).toBe(playing);
    let state = scene14Reducer(playing, { type: 'PLAY_ENDED' });
    state = scene14Reducer(state, { type: 'FINISH_READING' });
    expect(state).toMatchObject({ view: 'closing', closingIndex: 0 });
    for (let index = 0; index < SCENE14_CLOSING_DIALOGUE.length - 1; index += 1) {
      state = scene14Reducer(state, { type: 'ADVANCE_CLOSING' });
      expect(state).toMatchObject({ view: 'closing', closingIndex: index + 1 });
    }
    state = scene14Reducer(state, { type: 'ADVANCE_CLOSING' });
    expect(state.view).toBe('done');
    expect(scene14Reducer(state, { type: 'OPEN_VIDEO' })).toBe(state);
    expect(scene14Reducer(state, { type: 'FINISH_READING' })).toBe(state);
  });

  it('persists only view and playback observations and always restores the fixed entry', () => {
    const storage = memoryStorage();
    let state = scene14Reducer(readyDiscovery(), { type: 'OPEN_VIDEO' });
    state = scene14Reducer(state, { type: 'PLAY_ENDED' });
    state = scene14Reducer(state, { type: 'FINISH_READING' });
    for (let index = 0; index < SCENE14_CLOSING_DIALOGUE.length; index += 1) state = scene14Reducer(state, { type: 'ADVANCE_CLOSING' });
    persistScene14Progress(storage, state);
    const serialized = storage.values.get(SCENE14_STORAGE_KEY);
    expect(JSON.parse(serialized)).toMatchObject({ demoId: 'g4-campus-scene14-demo', view: 'done', playedOnce: true });
    expect(serialized).not.toContain(SCENE14_CLOSING_DIALOGUE[0].text);
    const restored = loadScene14Progress(storage);
    expect(restored).toMatchObject({ view: 'discovery', dialogueIndex: 0, discoveryReady: false, playToken: 0 });
  });

  it('keeps the current view when storage observation fails', () => {
    const state = readyDiscovery();
    const failed = scene14Reducer(state, { type: 'STORAGE_FAILURE' });
    expect(failed).toMatchObject({ view: 'discovery', discoveryReady: true, notice: 'storageUnavailable' });
    expect(scene14Reducer(failed, { type: 'STORAGE_FAILURE' })).toBe(failed);
  });
});
