export const SCENE7_DISPLAY = {
  sceneLabel: '场景7',
  productTitle: '寻找时光里的信件',
  location: '校园地图',
  mapChip: '校园地图',
  judgeTitle: '比较寻信路线',
  tutorialTitle: '先熟悉地图操作',
  choiceTitle: '我的选择',
  reviewTitle: '一起核对路线',
  intro: '原来，信件在图书馆！接下来要规划去图书馆的路线！',
  taskNote:
    '你的任务：对照左侧5条路线，从校门口出发，在地图上依次点击沿途建筑。每完整走完一条路线，数据会自动填入表格，再判断它是否符合规则。',
  tutorialBadge: '操作教学 · 不计入结果',
  tutorialSteps: [
    {
      title: '第1步：从校门口出发',
      text: '校门口是起点。点击地图上发光的「教学楼」，点亮第一段路。',
    },
    {
      title: '第2步：继续选择相邻地点',
      text: '到达教学楼后，继续点击发光的「图书馆」，走完这条练习路线。',
    },
    {
      title: '练习完成',
      text: '正式任务中，完整走完一条路线后，距离、时间、签到和打卡点会自动填入表格。',
    },
  ],
  tutorialResetNote: '如果点错了，可以点击「重选路线」重新开始；它只清除当前地图上的路线，不会清除已经完成的路线数据。',
  tutorialSkip: '跳过教学',
  tutorialStart: '开始比较五条路线',
  tutorialRestart: '再练一次',
  tutorialReset: '重新练习',
  helpButton: '操作提示',
  helpTitle: '地图操作提示',
  helpSteps: [
    '从校门口出发，对照左侧路线，依次点击沿途的相邻建筑。',
    '每完整走完一条路线，数据会自动填入下方表格。',
    '点错可点击「重选路线」；已经填写的路线数据不会清除。',
  ],
  routeStatusLabel: '当前路线',
  routeStatusInitial: '请对照左侧路线，点击下一处相邻建筑。',
  routeStatusContinue: '继续点击相邻地点，完整走完后自动记录。',
  routeStatusComplete: '这条路线已记录，可以继续走下一条。',
  routeStatusInvalid: '这条走法不在小丽的5条路线中，请对照路线列表，或点击「重选路线」。',
  rulesButton: '寻信规则',
  rulesTitle: '寻信规则',
  routeListHeading: '小丽：我规划了5条路线',
  mapHint: '从校门口出发，对照左侧路线依次点击沿途建筑；每完整走完一条路线，数据会自动填入下方表格。',
  judgeCount: judged => `已判断 ${judged}/5`,
  allJudgedCta: '选出一条你认为最好的路线',
  choiceHeading: '你认为哪条路线最好？',
  chosenLabel: '你选择的路线：',
  reasonHeading: '说说你的理由',
  reasonPlaceholder: '写下你的理由……',
  submitChoice: '提交我的想法',
  pendingLabel: '待查看',
  fitLabel: '符合',
  unfitLabel: '不符合',
  columns: ['路线', '距离（米）', '时间（分）', '签到', '打卡点', '我的判断'],
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE7_DIALOGUE = [
  { id: 'xiaoli_routes', speakerId: 'xiaoli', name: '小丽', text: '我规划了5条路线。' },
  { id: 'captain_compare', speakerId: 'captain', name: '你·队长', text: '我们先在地图上逐条走一走，再对照寻信规则判断。' },
];

export const SCENE7_REVIEW = [
  { id: 'xiaoli_facts', speakerId: 'xiaoli', name: '小丽', text: '现在五条路线的距离、时间、签到和打卡点都列清楚了。' },
  { id: 'xiaoming_focus', speakerId: 'xiaoming', name: '小明', text: '接下来听听路线2和路线3的具体考虑：一个经过食堂，一个经过实验楼。' },
];

export const SCENE7_HANDOFF = {
  badge: '路线数据已核对',
  title: '下一步：一起商量路线',
  text: '路线比较有了数据依据。接下来，听听小明和小丽对路线2、路线3分别有什么考虑。',
  next: '一起商量路线',
};

export const SCENE7_RULES = [
  '从校门口出发寻找信件',
  '寻信限时30分（步行50米/分钟）',
  '寻信需经教学楼签到（旗标记）',
  '寻信路线至少经过2个打卡点（星标记）',
  '寻信路线须经所有队员同意才能提交',
];
