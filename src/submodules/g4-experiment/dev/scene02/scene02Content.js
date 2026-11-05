export const COVER = {
  badge: '校门口 · 集结',
  title: '寻找时光里的信件',
  storyLabel: '故事',
  prologueLabel: '序幕',
  storyText: '校庆日快到了，校长在校园里藏起了一个“时光胶囊”。',
  prologueText: '胶囊里装着往届毕业生写给同学们的信。今天，你和小明、小丽约在校门口，准备一起找到它。',
  startStory: '开始故事',
  meetTeam: '和队友会合',
  characters: [
    { id: 'xiaoming', name: '小明' },
    { id: 'captain', name: '你 · 队长' },
    { id: 'xiaoli', name: '小丽' },
  ],
};

export const DISPLAY = {
  productTitle: '寻找时光里的信件',
  sceneLabel: '场景2',
  location: '校门口',
  title: '两张资料卡',
};

const OPENING_FIRST_LINES = {
  study_map_first: {
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '地图先放在你这儿。我们也把资料卡打开，方便随时对照。',
  },
  ask_and_pool_materials: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '两张卡都打开了，我们按顺序看。',
  },
  decide_route_alone: {
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '你先看路线，我和小丽把资料卡打开，需要核对时就能一起看。',
  },
  wait_for_teammates: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '我把资料卡打开，我们一起看看上面写了什么。',
  },
};

export const SCENE2_OPENING_LINE_COUNT = 2;

export function getScene2Opening(scene1ResponseId) {
  const first = OPENING_FIRST_LINES[scene1ResponseId] ?? OPENING_FIRST_LINES.ask_and_pool_materials;
  const secondSpeaker = first.speakerId === 'xiaoming'
    ? { speakerId: 'xiaoli', speaker: '小丽' }
    : { speakerId: 'xiaoming', speaker: '小明' };
  return [
    { ...first, id: `opening_${scene1ResponseId ?? 'default'}` },
    {
      ...secondSpeaker,
      id: 'opening_read_both',
      text: '每张卡有4条信息，看完以后，我们再一起决定怎么整理。',
    },
  ];
}

export const MATERIALS = [
  {
    id: 'xiaoming_materials',
    ownerId: 'xiaoming',
    owner: '小明',
    title: '小明的资料卡',
    items: [
      { id: 'xiaoming_excluded_sports', text: '信件不在操场和体育馆' },
      { id: 'xiaoming_start_gate', text: '从校门口出发寻找信件' },
      { id: 'xiaoming_excluded_classrooms', text: '信件不在上课的地方' },
      { id: 'xiaoming_team_consent', text: '寻信路线须经所有队员同意才能提交' },
    ],
  },
  {
    id: 'xiaoli_materials',
    ownerId: 'xiaoli',
    owner: '小丽',
    title: '小丽的资料卡',
    items: [
      { id: 'xiaoli_time_and_speed', text: '寻信限时30分（步行50米/分钟）' },
      { id: 'xiaoli_teaching_checkin', text: '寻信时需经教学楼签到（旗标记）' },
      { id: 'xiaoli_direct_from_canteen', text: '信件所在地从食堂能直接到达' },
      { id: 'xiaoli_minimum_checkpoints', text: '寻信路线至少经过2个打卡点（星标记）' },
    ],
  },
];

export const RESPONSE = {
  prompt: '看到队友的资料后，你会怎么说？',
  options: [
    { id: 'study_map_alone', text: '你们自己先分析资料，我先去研究地图。' },
    { id: 'organize_information', text: '信息有点乱，咱们先把信息分分类。' },
    { id: 'take_both_cards', text: '把两张卡都给我，我来统一看。' },
    { id: 'follow_teammates', text: '你们看完告诉我信在哪，我跟着走就行。' },
  ],
};

export const SCENE2_REACTIONS = {
  study_map_alone: {
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '可以。我们先把资料整理好，你对照地图时会更方便。',
  },
  organize_information: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '好，把信件线索和路线规则分开，信息就清楚多了。',
  },
  take_both_cards: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '你来牵头吧。我们把信息理清楚，避免后面看漏。',
  },
  follow_teammates: {
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '那我们先一起把资料理清，再告诉你哪些能帮忙找信。',
  },
};

export const SCENE2_HANDOFF = {
  badge: '下一步',
  title: '把资料整理清楚',
  note: '把两张卡上的信息分开整理，后面查地图时就更清楚了。',
};

export const UI_TEXT = {
  openMaterials: '翻开资料卡',
  toResponse: '商量怎么整理',
  enlargeMaterials: '返回资料卡',
  respond: '这样说',
  reactionNext: '继续',
  next: '一起整理信息',
  missingResponse: '先选一个回应',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
  responseTitle: '你的回应',
  noMaterialsRead: '先翻开一张资料卡，看看里面写了什么。',
  oneMaterialRead: '一张卡已经看完了，再翻开另一张。',
  bothMaterialsRead: '两张卡都看完了，一起商量怎么整理吧。',
};
