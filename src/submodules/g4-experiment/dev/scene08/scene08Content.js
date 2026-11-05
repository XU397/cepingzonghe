export const SCENE8_DISPLAY = {
  sceneLabel: '场景8',
  productTitle: '寻找时光里的信件',
  location: '校园地图',
  title: '一起商量路线',
  intro: '路线2和3都满足条件，但小明和小丽想法不一样……',
  columns: ['路线', '经过地点', '距离（米）', '时间（分）', '优势'],
  viewingBadge: '查看中',
  mapChipNeutral: '点击表格路线，在地图上查看走法',
  mapChipViewing: label => `当前查看：${label}（不是最终选择）`,
  rotateLeft: '左旋转',
  rotateRight: '右旋转',
  resetView: '重置',
  zoomIn: '放大地图',
  zoomOut: '缩小地图',
  taskLabel: '我的任务',
  taskText: '小明想走路线2拿水，小丽想走路线3看展览。你会怎么说？',
  responsePlaceholder: '写下你想对小明和小丽说的话……',
  respond: '回应伙伴',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE8_DIALOGUE = [
  { id: 'xiaoming_plan', speakerId: 'xiaoming', name: '小明', text: '选路线2（经过食堂），路过可以顺便拿水。' },
  { id: 'xiaoli_plan', speakerId: 'xiaoli', name: '小丽', text: '选路线3（经过实验楼），因为门口有科学展览，可以顺便看看。' },
];

export const SCENE8_REVIEW = [
  { id: 'captain_same_facts', speakerId: 'captain', name: '你·队长', text: '两条路线都是510米、10.2分钟，也都会经过教学楼签到。' },
  { id: 'xiaoli_difference', speakerId: 'xiaoli', name: '小丽', text: '区别是路线2经过食堂，路线3经过实验楼；两条路各有2个星标打卡点。' },
  { id: 'xiaoming_next', speakerId: 'xiaoming', name: '小明', text: '那我们先按路线2整理方案，再想想食堂拥挤时怎么办。' },
];

export const SCENE8_HANDOFF = {
  badge: '路线讨论有了下一步',
  title: '先按路线2准备，再想好意外情况',
  text: '方案还需要考虑食堂拥挤等意外。接下来，一起商量遇到情况时怎么办。',
  next: '提前想好怎么办',
};
