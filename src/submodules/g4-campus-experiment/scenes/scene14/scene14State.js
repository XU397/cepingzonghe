import { SCENE14_CLOSING_DIALOGUE, SCENE14_DISCOVERY_DIALOGUE } from './scene14Content';

export const SCENE14_VIEWS = ['discovery', 'playing', 'reading', 'closing', 'done'];

export function createScene14InitialState() {
  // 固定从抵达图书馆的首句开始；本地记录不恢复旧视图或播放进度。
  return {
    view: 'discovery',
    dialogueIndex: 0,
    discoveryReady: false,
    closingIndex: 0,
    playToken: 0,
    notice: null,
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
    default:
      return state;
  }
}
