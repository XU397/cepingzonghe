export const SCENE5_DISPLAY = {
  productTitle: '寻找时光里的信件',
  sceneLabel: '场景5',
  location: '校园地图',
  title: '对照地图，回应小明',
  lead: '你们打开地图，小明还是坚持自己的理解……',
  clueTrigger: '查看线索卡',
  clueTitle: '线索卡',
  clueClose: '关闭线索卡',
  hintTrigger: '查看提示',
  hintClose: '关闭提示',
  taskLabel: '我的任务',
  taskText: '你会怎么跟小明说，让他明白自己的理解可能不对？',
  respond: '回应小明',
  reasonPlaceholder: '写下你想对小明说的话……',
  next: '一起推理信件位置',
  rotateLeft: '左旋转',
  rotateRight: '右旋转',
  resetView: '重置',
  zoomIn: '放大地图',
  zoomOut: '缩小地图',
  mapChip: '校园地图',
};

export const SCENE5_DIALOGUE = [
  { id: 'captain_open_map', speakerId: 'captain', name: '你·队长', text: '我们打开地图看看，从食堂出发都有哪些路？' },
  { id: 'xiaoming_straight_path', speakerId: 'xiaoming', name: '小明', text: '你们看，食堂到教学楼的这条路就是笔直的！所以“直接到达”肯定就是走直线、不拐弯！' },
];

export const SCENE5_CLUES = [
  { id: 'exclude_sports', text: '信件不在操场和体育馆' },
  { id: 'exclude_classrooms', text: '信件不在上课的地方' },
  { id: 'direct_from_cafeteria', text: '信件所在地从食堂能直接到达' },
];

// 固定事实复盘：不根据学生自由文本猜测语义或判定对错。
export const SCENE5_REVIEW = [
  { id: 'straight_to_teaching', speakerId: 'xiaoming', name: '小明', text: '这条直路确实通向教学楼。' },
  { id: 'classroom_conflict', speakerId: 'xiaoli', name: '小丽', text: '但线索说“信件不在上课的地方”，所以不能只凭路直不直下结论。' },
  { id: 'shared_understanding', speakerId: 'xiaoming', name: '小明', text: '明白了。我们先按“中间不经过其他地点”的理解，把地点逐个核对。' },
];

export const SCENE5_HANDOFF = {
  badge: '统一核对口径',
  title: '用线索逐项排除地点',
  text: '理解已经对齐，接下来把六个地点放到三条线索里逐一检查。',
};

export const SCENE5_HINT = '先想：按小明的理解，信件可能会在哪？再想，会和其他线索冲突吗？最后，说明什么？';
