// 场景1以“校门口会合”为开场：先完成人物对话，再呈现选择与任务。
export const SCENE1_DISPLAY = {
  productTitle: '寻找时光里的信件',
  location: '校门口',
  sceneLabel: '场景1',
  title: '校门口，三人会合',
  responseHeading: '你的回应',
  responseHint: '选择队长接下来要怎么做',
  respond: '这样做',
  reactionNext: '继续',
  next: '查看队友的资料',
  noticeMissingSelection: '先选择一句回应',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE1_DIALOGUE = [
  {
    id: 'xiaoming_arrival',
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '队长，校长说给我们每个人都留了资料。',
  },
  {
    id: 'xiaoli_cards',
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '我这边有一张资料卡，不过还没来得及仔细看。',
  },
  {
    id: 'captain_map',
    speakerId: 'captain',
    speaker: '你',
    text: '我拿到的是校园地图。',
  },
  {
    id: 'xiaoming_question',
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '那我们接下来先做什么？',
  },
];

export const SCENE1_OPTIONS = [
  { id: 'study_map_first', text: '我先来研究地图，推出信件位置后告诉小明和小丽' },
  { id: 'ask_and_pool_materials', text: '先询问小明和小丽手里的资料，汇总后再决定' },
  { id: 'decide_route_alone', text: '我有地图，我定好路线后告诉小明和小丽' },
  { id: 'wait_for_teammates', text: '我先等小明和小丽主动把拿到的资料告诉我' },
];

// 每种选择都获得符合情境的伙伴回应；不判对错，也不把某一种选择标成标准答案。
export const SCENE1_REACTIONS = {
  study_map_first: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '好，你先看看地图。需要我们一起核对线索时，随时叫我。',
  },
  ask_and_pool_materials: {
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '好，我把资料卡打开，我们一起看。',
  },
  decide_route_alone: {
    speakerId: 'xiaoli',
    speaker: '小丽',
    text: '好，等你整理好路线，我们再一起核对一遍。',
  },
  wait_for_teammates: {
    speakerId: 'xiaoming',
    speaker: '小明',
    text: '我正好带着资料卡，等下就给大家看看。',
  },
};

export const SCENE1_TASK = {
  badge: '校长的委托',
  title: '寻找时光里的信件',
  note: '和小明、小丽一起，找到藏在校园里的时光胶囊。',
  steps: ['推理信件位置', '规划寻信路线', '找到信件'],
};

// 原始任务卡文案继续保留，供任务揭示与内容审计使用。
export const SCENE1_CARDS = [
  {
    id: 'infer_location',
    header: '任务卡',
    title: '推理位置',
    body: '根据线索分析信息，判断信件的隐藏位置',
  },
  {
    id: 'plan_route',
    header: '任务卡',
    title: '规划路线',
    body: '设计路线，找到信件',
  },
];

export const SCENE1_QUESTION = '为完成本次任务，校长给你、小明和小丽发了不同的资料。你拿到了校园地图。你认为接下来应该先做什么？';
