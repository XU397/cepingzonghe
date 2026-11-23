import { describe, expect, it } from 'vitest';
import { SCENE14_CLOSING_DIALOGUE, SCENE14_DISCOVERY_DIALOGUE } from '../scene14Content';
import {
  createScene14InitialState,
  scene14Reducer,
  SCENE14_VIEWS,
} from '../scene14State';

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

});
