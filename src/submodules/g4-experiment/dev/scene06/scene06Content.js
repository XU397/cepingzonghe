// 场景6文案：以任务书（PDF第7页）原文为准，不删改；小明原话中的“线索2”编号保留原稿，不改写线索内容。
export const SCENE6_DISPLAY = {
  productTitle: '寻找时光里的信件',
  sceneLabel: '场景6',
  location: '校园地图',
  title: '推理信件的位置',
  lead: '你们统一了核对口径：直接到达就是中间不经过别的地点。现在一起推理信件位置……',
  clueTrigger: '查看线索卡',
  clueTitle: '线索卡',
  clueClose: '关闭线索卡',
  taskLabel: '我的任务',
  taskText: '你认为信件最可能在哪？并写出理由。',
  respond: '提交推理',
  reasonLabel: '理由',
  reasonPlaceholder: '写下你的理由……',
  next: '开始规划路线',
  rotateLeft: '左旋转',
  rotateRight: '右旋转',
  resetView: '重置',
  zoomIn: '放大地图',
  zoomOut: '缩小地图',
  mapChip: '校园地图',
};

export const SCENE6_DIALOGUE = [
  { id: 'captain_analyze', speakerId: 'captain', name: '你·队长', text: '我们来具体分析下信件位置。' },
  { id: 'xiaoli_clue1', speakerId: 'xiaoli', name: '小丽', text: '线索1说信件不在操场和体育馆。' },
  { id: 'xiaoming_clue2', speakerId: 'xiaoming', name: '小明', text: '线索2说从食堂能直接到达。食堂连着教学楼、图书馆、操场。' },
];

export const SCENE6_REVIEW = [
  { id: 'keep_guess', speakerId: 'xiaoli', name: '小丽', text: '先把猜想留着，我们一起按三条线索逐项核对。' },
  { id: 'exclude_sports', speakerId: 'xiaoli', name: '小丽', text: '操场和体育馆先排除，线索已经说明信件不在那里。' },
  { id: 'exclude_classrooms', speakerId: 'xiaoming', name: '小明', text: '教学楼和实验楼是上课的地方，也不符合；食堂是出发地。' },
  { id: 'library_result', speakerId: 'xiaoli', name: '小丽', text: '再看地图上从食堂直接到达的地点，剩下符合条件的是图书馆。' },
];

export const SCENE6_HANDOFF = {
  badge: '推理结果',
  title: '信件位置已锁定：图书馆',
  text: '带着这个结论，接下来比较几条寻信路线，选出适合全队的走法。',
};

// 地点保持原顺序；六项排三列两行，整项可点。
export const SCENE6_PLACES = [
  { id: 'teaching', name: '教学楼' },
  { id: 'library', name: '图书馆' },
  { id: 'cafeteria', name: '食堂' },
  { id: 'lab', name: '实验楼' },
  { id: 'playground', name: '操场' },
  { id: 'gym', name: '体育馆' },
];

export { SCENE5_CLUES as SCENE6_CLUES } from '../scene05/scene05Content';
