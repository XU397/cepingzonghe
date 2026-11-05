// 场景12文案：原对白、任务、成员与特质保持不变，新增回应只承接操作，不判断分配对错。
export const SCENE12_DISPLAY = {
  productTitle: '寻找时光里的信件',
  location: '校门口',
  sceneLabel: '场景12',
  title: '出发前，分好工',
  myTaskLabel: '我的任务：',
  myTaskText: '马上出发，完成团队任务分配。',
  introCta: '开始任务分配',
  taskPrompt: '请仔细阅读小组成员特质，将下列任务连线给最适合的队员。',
  tasksTitle: '待分配任务',
  laneTitle: '连线区',
  membersTitle: '小组成员',
  assignedTemplate: count => `已分配 ${count}/3 项任务`,
  tip: '每人负责一个任务，连线后可取消重连。',
  submit: '确认分工',
  reactionNext: '继续',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE12_DIALOGUE = [
  { id: 'xiaoli', speakerId: 'xiaoli', name: '小丽', text: '呼，方案完美了，准备出发吧！' },
  {
    id: 'xiaoming',
    speakerId: 'xiaoming',
    name: '小明',
    text: '等等，路上情况复杂，要算时间、盯打卡，还得找信。咱们出发前得明确一下谁负责什么。',
  },
];

export const SCENE12_TASKS = [
  { id: 'task_a', label: '任务A', text: '拿着地图走前面带路，寻找最快通道。' },
  { id: 'task_b', label: '任务B', text: '拿着备忘录，专门盯紧时间并逐一核对打卡点。' },
  { id: 'task_c', label: '任务C', text: '负责保管线索卡和最终找到的信件，确保物品不丢失。' },
];

export const SCENE12_MEMBERS = [
  { id: 'captain', name: '你·队长', traits: '统筹能力强，能照顾大局，但算数容易错。' },
  { id: 'xiaoming', name: '小明', traits: '方向感强，跑得快，但有点急躁、粗心。' },
  { id: 'xiaoli', name: '小丽', traits: '做事细心，过目不忘，但体力较弱。' },
];

export function getScene12Reaction(count) {
  if (count === 0) {
    return { speakerId: 'xiaoming', name: '小明', text: '还没有连线。带路、看时间和保管物品都不能漏，我们先把三项职责再确认一遍。' };
  }
  if (count < SCENE12_TASKS.length) {
    return { speakerId: 'xiaoli', name: '小丽', text: `现在已经分配了${count}项任务，剩下的职责也要有人接住，出发前再一起确认。` };
  }
  return { speakerId: 'xiaoming', name: '小明', text: '三项任务都有队员接手了。出发前，我们再互相提醒各自要核对的内容。' };
}

export const SCENE12_HANDOFF = {
  badge: '出发前的分工约定',
  title: '确认职责，准备前往图书馆',
  text: '带路、看时间与打卡、保管线索和信件，三项职责都不能遗漏。出发前，我们再互相提醒、共同确认。',
  next: '一起前往图书馆',
};

export function scene12OccupiedNotice(memberName) {
  return `「${memberName}」已承担一个任务，请先取消其原有分配，再进行新的连线。`;
}
