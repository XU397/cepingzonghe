// 场景4文案：以任务书（PDF第5页）原文为准，不删改。
export const SCENE4_DISPLAY = {
  productTitle: '寻找时光里的信件',
  sceneLabel: '场景4',
  location: '校园地图',
  title: '大家的理解不一样',
  lead: '信息分好了。接下来，用线索推理信件在哪……',
  clueTrigger: '查看线索卡',
  clueTitle: '线索卡',
  clueClose: '关闭线索卡',
  taskLabel: '我的任务',
  taskText: '小明和小丽的理解不一样，你觉得该怎么办？',
  respond: '这样说',
  next: '打开地图对照',
  rotateLeft: '左旋转',
  rotateRight: '右旋转',
  resetView: '重置',
  zoomIn: '放大地图',
  zoomOut: '缩小地图',
  mapChip: '校园地图',
};

export const SCENE4_DIALOGUE = [
  { id: 'captain_clue3', speakerId: 'captain', name: '你·队长', text: '线索3说从食堂能直接到达，什么叫直接到达？' },
  { id: 'xiaoming_straight', speakerId: 'xiaoming', name: '小明', text: '直接到达？那肯定是不拐弯，走直线啊！拐弯就不算直接到达！' },
  { id: 'xiaoli_not_pass', speakerId: 'xiaoli', name: '小丽', text: '不对吧，直接到的意思是不是中间不经过其他地方啊。' },
];

export const SCENE4_OPTIONS = [
  { id: 'follow_xiaoming', text: '听小明的，因为他先说的。' },
  { id: 'follow_xiaoli', text: '听小丽的，不经过其他地点就是直接到达。' },
  { id: 'check_map_together', text: '打开地图对照一下，看路是怎么画的。' },
  { id: 'trust_my_own', text: '不用管他们，我觉得是哪里就是哪里。' },
];

export const SCENE4_REACTIONS = {
  follow_xiaoming: { id: 'follow_xiaoming_reply', speakerId: 'xiaoli', name: '小丽', text: '先别急着只听谁先发言，我们把两种理解放到地图上核对。' },
  follow_xiaoli: { id: 'follow_xiaoli_reply', speakerId: 'xiaoming', name: '小明', text: '那就用地图看看，哪种理解和道路、线索都对得上。' },
  check_map_together: { id: 'check_map_reply', speakerId: 'xiaoli', name: '小丽', text: '好，我们把地图和线索卡放在一起，逐项对照。' },
  trust_my_own: { id: 'trust_my_own_reply', speakerId: 'xiaoming', name: '小明', text: '猜想可以先保留，再用地图和线索验证，免得漏掉条件。' },
  no_selection: { id: 'no_selection_reply', speakerId: 'xiaoli', name: '小丽', text: '两种说法先都保留，我们打开地图一起核对。' },
};

export const SCENE4_HANDOFF = {
  badge: '下一步',
  title: '用地图核对两种理解',
  text: '不急着选谁说得对，先看看实际道路和线索能不能对应。',
};

// 线索三条与场景5 完全一致，直接复用场景5 的内容定义。
export { SCENE5_CLUES as SCENE4_CLUES } from '../scene05/scene05Content';
