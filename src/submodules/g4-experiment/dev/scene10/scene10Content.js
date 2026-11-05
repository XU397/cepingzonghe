export const SCENE10_DISPLAY = {
  sceneLabel: '场景10',
  productTitle: '寻找时光里的信件',
  location: '校园地图',
  title: '面对新的路线建议',
  sideAria: '当前对白与我的回应',
  taskLabel: '我的任务',
  taskText: '小明想改走路线1，你怎么说？',
  respond: '这样说',
  reactionNext: '继续',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE10_DIALOGUE = [
  { id: 'captain_confirmed', speakerId: 'captain', name: '你·队长', text: '好的，那就确定走路线2，路线3是备选啦！' },
  { id: 'xiaoming_route1', speakerId: 'xiaoming', name: '小明', text: '等等，要不还是走路线1吧，近才是王道！' },
];

export const SCENE10_OPTIONS = [
  { id: 'option1', text: '小明说得对，250米更近，走路线1吧。' },
  { id: 'option2', text: '那我们分头行动吧，最后在终点集合。' },
  { id: 'option3', text: '我也不确定，要不问问老师？' },
  { id: 'option4', text: '不行，路线1违规，路线2虽然远，但合规没超时。' },
];

export const SCENE10_REACTIONS = {
  option1: { speakerId: 'xiaoli', name: '小丽', text: '路线1确实更近，但地图和路线表显示它只有1个星标打卡点，不够规则要求的2个，我们还得对照规则。' },
  option2: { speakerId: 'xiaoming', name: '小明', text: '分头行动还要安排签到、打卡和集合，先把共同路线核对清楚吧。' },
  option3: { speakerId: 'xiaoli', name: '小丽', text: '可以请老师帮我们确认规则；先根据已有数据把路线1和路线2核对清楚。' },
  option4: { speakerId: 'xiaoli', name: '小丽', text: '路线1的打卡点确实不够；路线2的具体安排还要继续在备忘录里核对。' },
  no_selection: { speakerId: 'captain', name: '你·队长', text: '先不急着改线，看看路线1和路线2的数据差异再决定。' },
};

// 图书馆已计入星标打卡点：路线1仅1个星标不满足规则；收束只进入备忘录核对，不新增“路线2已经合规”的结论。
export const SCENE10_HANDOFF = {
  badge: '先核对，再改线',
  title: '继续核对路线2的具体安排',
  text: '路线1只有1个星标打卡点，不满足至少2个打卡点的规则，不能只因为距离近就替换当前方案。接下来，检查路线2的耗时备忘录。',
  next: '审核路线备忘录',
};
