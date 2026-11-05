export const SCENE3_DISPLAY = {
  productTitle: '寻找时光里的信件',
  sceneLabel: '场景3',
  location: '校门口',
  title: '一起整理资料',
  task: '把每条信息拖到合适的分类框里，每条信息只能放一个框。',
  bankTitle: '候选信息',
  emptyTarget: '把信息卡拖到这里',
  progressTemplate: count => `已整理 ${count}/8 条信息`,
  categoryCountTemplate: count => `${count}条`,
  start: '开始整理',
  complete: '完成整理',
  next: '继续讨论线索',
  returnToSorting: '返回调整',
  tip: '想换个位置，可以随时拖回或改放。',
  cardPickHint: '点击信息卡选中后，再点击分类框放置；也可以直接拖动。',
};

export const SCENE3_BRIEFING = [
  {
    id: 'xiaoli_position_clues',
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '有些内容在说信件可能在哪里。',
  },
  {
    id: 'xiaoming_route_rules',
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '也有些在告诉我们路线该怎么走。分成两叠试试？',
  },
];

export const SCENE3_FEEDBACK = {
  first: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '第一张放好了，想调整的话随时可以改放。',
  },
  half: {
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '已经整理一半了，信息慢慢清楚起来了。',
  },
  all: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '八条都放进分类框了，可以完成整理了。',
  },
  complete: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '现在，我们可以拿着这些线索继续讨论了。',
  },
};

export const SCENE3_CARDS = [
  { id: 'exclude_sports', text: '信件不在操场和体育馆', ownerId: 'xiaoming' },
  { id: 'start_gate', text: '从校门口出发寻找信件', ownerId: 'xiaoming' },
  { id: 'exclude_classrooms', text: '信件不在上课的地方', ownerId: 'xiaoming' },
  { id: 'time_and_speed', text: '寻信限时30分（步行50米/分钟）', ownerId: 'xiaoli' },
  // 旗/星以图示直接呈现，与 3D 地图的红旗、星标标记对齐。
  { id: 'teaching_checkin', text: '寻信时需经教学楼签到', marker: 'flag', ownerId: 'xiaoli' },
  { id: 'direct_from_cafeteria', text: '信件所在地从食堂能直接到达', ownerId: 'xiaoli' },
  { id: 'minimum_checkpoints', text: '寻信路线至少经过2个打卡点', marker: 'star', ownerId: 'xiaoli' },
  { id: 'team_consent', text: '寻信路线须经所有队员同意才能提交', ownerId: 'xiaoming' },
];

export const SCENE3_CATEGORIES = [
  { id: 'letter_clues', label: '信件线索', description: '和信件位置有关' },
  { id: 'route_planning', label: '路线规划', description: '和路线怎么走有关' },
];

export const SCENE3_TARGETS = ['bank', ...SCENE3_CATEGORIES.map(category => category.id)];
