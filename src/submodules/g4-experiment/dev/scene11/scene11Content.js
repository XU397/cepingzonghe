export const SCENE11_DISPLAY = {
  sceneLabel: '场景11',
  productTitle: '寻找时光里的信件',
  location: '校园地图',
  title: '审核路线备忘录',
  sideAria: '备忘录审核与我的判断',
  taskLabel: '我的任务',
  taskText: '小丽还做了一份路线2的备忘录，请你帮她审核一下，以下哪些说法是错误的（可多选）。',
  rulesButton: '规则卡',
  rulesTitle: '规则卡',
  rulesClose: '关闭规则卡',
  cluesButton: '线索卡',
  cluesTitle: '线索卡',
  cluesClose: '关闭线索卡',
  submit: '提交审核',
  reactionNext: '逐项核对',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE11_DIALOGUE = [
  { id: 'xiaoli_memo', speakerId: 'xiaoli', name: '小丽', text: '好，那就这么定了。我把路线2的具体耗时算了一下：' },
  { id: 'xiaoming_check', speakerId: 'xiaoming', name: '小明', text: '先别急着定，我们把备忘录和路线表、规则卡、线索卡逐项核对。' },
];

export const SCENE11_REACTIONS = {
  selected: { speakerId: 'xiaoli', name: '小丽', text: '你标出了需要再核对的说法，我们把它们和备忘录、规则逐条对照。' },
  no_selection: { speakerId: 'xiaoming', name: '小明', text: '还没有标出说法也没关系，我们先把备忘录里的时间、地点和规则逐项核对。' },
};

export const SCENE11_REVIEW = [
  { id: 'xiaoming_time', speakerId: 'xiaoming', name: '小明', text: '备忘录里，步行是10.2分钟；加上签到、打卡和找信，总耗时是21.2分钟。' },
  { id: 'xiaoli_places', speakerId: 'xiaoli', name: '小丽', text: '教学楼是旗标签到点；食堂和图书馆都是星标打卡点，其中图书馆同时是找信地点。' },
  { id: 'xiaoming_rules', speakerId: 'xiaoming', name: '小明', text: '剩余时间不等于可以随意改道；跳过环节或走错路，也仍要核对全部路线规则。' },
];

export const SCENE11_HANDOFF = {
  badge: '备忘录已逐项核对',
  title: '接下来，出发前分好工',
  text: '步行、签到、打卡和找信的时间已经列清楚，路线要求仍要按规则核对。接下来，先明确三个人分别负责什么。',
  next: '开始出发前分工',
};

// 备忘录按原稿完整呈现全部明细行，不收起成只有总数；
// 表格中的 10.2 只是步行时间，总耗时 21.2 分钟仅在此处展示。
export const SCENE11_MEMO = {
  title: '路线2耗时备忘录',
  lines: [
    { id: 'route', text: '当前路线2：校门口—教学楼—食堂—图书馆' },
    { id: 'walking', text: '步行：510米 ÷ 50米/分钟 = 10.2分钟' },
    { id: 'checkin', text: '教学楼签到：3分钟' },
    { id: 'checkpoint', text: '食堂打卡：3分钟' },
    { id: 'finding', text: '找信件：5分钟' },
  ],
  total: '总时间：10.2 + 3 + 5 + 3 = 21.2分钟',
};

// 五个复选项保留原稿原文与顺序；选项内容是学生要审核的命题，原样保留、不按地图口径“修正”。
export const SCENE11_OPTIONS = [
  { id: 'option1', text: '路线2经过了3个打卡点（教学楼、食堂、图书馆）。' },
  { id: 'option2', text: '总耗时21.2分钟，没超时。' },
  { id: 'option3', text: '时间还剩余8.8分钟，我们可以去操场玩一圈再去食堂。' },
  { id: 'option4', text: '如果前面耗时太长，为了保证不超时，我们可以跳过食堂，直接去图书馆找信。' },
  { id: 'option5', text: '就算中途走错路了，只要最后到图书馆把信找到了，任务就算完成。' },
];

// 规则卡与场景7 寻信规则一致；线索卡三条与场景5 一致。默认收起，点击才展开。
export const SCENE11_RULES = [
  '从校门口出发寻找信件',
  '寻信限时30分（步行50米/分钟）',
  '寻信时需经教学楼签到（旗标记）',
  '寻信路线至少经过2个打卡点（星标记）',
  '寻信路线须经所有队员同意才能提交',
];

export const SCENE11_CLUES = [
  '信件不在操场和体育馆',
  '信件不在上课的地方',
  '信件所在地从食堂能直接到达',
];
