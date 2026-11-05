import { SCENE14_CLOSING_DIALOGUE, SCENE14_DISCOVERY_DIALOGUE } from './scene14Content';

export const SCENE14_PACKAGE_VERSION = '1.0.0';
export const SCENE14_DEMO_ID = 'g4-campus-scene14-demo';
export const SCENE14_STORAGE_KEY = 'g4-campus-scene14-demo:v1:progress';

export const SCENE14_VIEWS = ['discovery', 'playing', 'reading', 'closing', 'done'];

export function createScene14InitialState(notice = null) {
  // 固定从抵达图书馆的首句开始；本地记录不恢复旧视图或播放进度。
  return {
    view: 'discovery',
    dialogueIndex: 0,
    discoveryReady: false,
    closingIndex: 0,
    playToken: 0,
    notice,
  };
}

export function scene14Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DISCOVERY':
      if (state.view !== 'discovery' || state.discoveryReady) return state;
      if (state.dialogueIndex < SCENE14_DISCOVERY_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return { ...state, discoveryReady: true, notice: null };
    case 'OPEN_VIDEO':
      // 对白完成后才可打开；播放中重复点击不会叠加或重播。
      if (state.view !== 'discovery' || !state.discoveryReady) return state;
      return { ...state, view: 'playing', playToken: state.playToken + 1, notice: null };
    case 'PLAY_ENDED':
    case 'PLAY_FAILED':
      if (state.view !== 'playing') return state;
      return {
        ...state,
        view: 'reading',
        notice: action.type === 'PLAY_FAILED' ? 'videoUnavailable' : null,
      };
    case 'SKIP_PLAY':
      // 播放中主动跳过；减少动态时从已完成的发现对白直接进静态阅读。
      if (state.view === 'discovery' && state.discoveryReady) return { ...state, view: 'reading', notice: null };
      if (state.view !== 'playing') return state;
      return { ...state, view: 'reading', notice: null };
    case 'FINISH_READING':
      if (state.view !== 'reading') return state;
      return { ...state, view: 'closing', closingIndex: 0, notice: null };
    case 'ADVANCE_CLOSING':
      if (state.view !== 'closing') return state;
      if (state.closingIndex < SCENE14_CLOSING_DIALOGUE.length - 1) {
        return { ...state, closingIndex: state.closingIndex + 1 };
      }
      return { ...state, view: 'done', notice: null };
    case 'STORAGE_FAILURE':
      if (state.notice === 'storageUnavailable') return state;
      return { ...state, notice: 'storageUnavailable' };
    default:
      return state;
  }
}

export function persistScene14Progress(storage, state) {
  const record = {
    packageVersion: SCENE14_PACKAGE_VERSION,
    demoId: SCENE14_DEMO_ID,
    view: state.view,
    playedOnce: state.playToken > 0,
  };
  storage.setItem(SCENE14_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene14Progress(storage) {
  // 与整个 DEMO 一致的固定入口：本地记录只作写入观测，打开/刷新一律从封面开始。
  try {
    storage.getItem(SCENE14_STORAGE_KEY);
  } catch {
    return createScene14InitialState();
  }
  return createScene14InitialState();
}
