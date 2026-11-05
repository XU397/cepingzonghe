import { SCENE12_DIALOGUE, SCENE12_MEMBERS, SCENE12_TASKS } from './scene12Content';

export const SCENE12_PACKAGE_VERSION = '1.0.0';
export const SCENE12_DEMO_ID = 'g4-campus-scene12-demo';
export const SCENE12_STORAGE_KEY = 'g4-campus-scene12-demo:v1:progress';

const TASK_IDS = new Set(SCENE12_TASKS.map(task => task.id));
const MEMBER_IDS = new Set(SCENE12_MEMBERS.map(member => member.id));

export function createScene12InitialState(notice = null) {
  // 固定从首句对白开始；不恢复旧连线，也不在开场预选任务。
  return {
    view: 'dialogue',
    dialogueIndex: 0,
    assignments: Object.fromEntries(SCENE12_TASKS.map(task => [task.id, null])),
    selectedTaskId: null,
    notice,
  };
}

export function assignedCount(state) {
  return SCENE12_TASKS.filter(task => state.assignments[task.id]).length;
}

// 一人一任务：成员被占用时返回占用它的任务 id，否则 null。
export function taskOfMember(state, memberId) {
  const task = SCENE12_TASKS.find(task => state.assignments[task.id] === memberId);
  return task ? task.id : null;
}

export function scene12Reducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_DIALOGUE':
      if (state.view !== 'dialogue') return state;
      if (state.dialogueIndex < SCENE12_DIALOGUE.length - 1) {
        return { ...state, dialogueIndex: state.dialogueIndex + 1 };
      }
      return { ...state, view: 'assignment', notice: null };
    case 'SUBMIT_ASSIGNMENT':
      if (state.view !== 'assignment') return state;
      return { ...state, view: 'reaction', selectedTaskId: null, notice: null };
    case 'CONTINUE_REACTION':
      if (state.view !== 'reaction') return state;
      return { ...state, view: 'handoff', notice: null };
    case 'SELECT_TASK': {
      if (state.view !== 'assignment' || !TASK_IDS.has(action.taskId)) return state;
      // 再次点击已选中的任务取消选中。
      if (state.selectedTaskId === action.taskId) return { ...state, selectedTaskId: null };
      return { ...state, selectedTaskId: action.taskId, notice: null };
    }
    case 'CLEAR_SELECTION':
      if (state.view !== 'assignment' || !state.selectedTaskId) return state;
      return { ...state, selectedTaskId: null };
    case 'ASSIGN': {
      if (state.view !== 'assignment' || !TASK_IDS.has(action.taskId) || !MEMBER_IDS.has(action.memberId)) return state;
      if (state.assignments[action.taskId] === action.memberId) return state;
      // 目标队员已被其他任务占用：明确提示已分配状态，保留全部原连线，不自动顶替。
      const holder = taskOfMember(state, action.memberId);
      if (holder && holder !== action.taskId) {
        const member = SCENE12_MEMBERS.find(member => member.id === action.memberId);
        return { ...state, notice: `occupied:${action.memberId}:${member.name}` };
      }
      // 改连到空闲队员：替换该任务原连线；其他任务的连线不受影响。
      return {
        ...state,
        assignments: { ...state.assignments, [action.taskId]: action.memberId },
        selectedTaskId: null,
        notice: null,
      };
    }
    case 'CANCEL_ASSIGNMENT': {
      if (state.view !== 'assignment' || !TASK_IDS.has(action.taskId) || !state.assignments[action.taskId]) return state;
      // 只删除这一条关系，其他连线保持原样。
      return {
        ...state,
        assignments: { ...state.assignments, [action.taskId]: null },
        selectedTaskId: null,
        notice: null,
      };
    }
    case 'CLEAR_NOTICE':
      if (state.view !== 'assignment' || !state.notice) return state;
      return { ...state, notice: null };
    case 'STORAGE_FAILURE':
      if (state.notice === 'storageUnavailable') return state;
      return { ...state, notice: 'storageUnavailable' };
    default:
      return state;
  }
}

export function persistScene12Progress(storage, state) {
  const record = {
    packageVersion: SCENE12_PACKAGE_VERSION,
    demoId: SCENE12_DEMO_ID,
    view: state.view,
    assignments: state.assignments,
    assignedCount: assignedCount(state),
  };
  storage.setItem(SCENE12_STORAGE_KEY, JSON.stringify(record));
}

export function loadScene12Progress(storage) {
  // 与整个 DEMO 一致的固定入口：本地记录只作写入观测，打开/刷新一律从封面开始。
  try {
    storage.getItem(SCENE12_STORAGE_KEY);
  } catch {
    return createScene12InitialState();
  }
  return createScene12InitialState();
}
