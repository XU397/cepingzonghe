export const SCENE9_DISPLAY = {
  sceneLabel: '场景9',
  productTitle: '寻找时光里的信件',
  location: '校园地图',
  title: '提前想好怎么办',
  sideAria: '当前对白与我的回应',
  taskLabel: '我的任务',
  taskText: '你会如何回应小丽？',
  respond: '这样说',
  reactionNext: '继续',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE9_DIALOGUE = [
  { id: 'captain_route2', speakerId: 'captain', name: '你·队长', text: '好的，那就走路线2。可是如果当天食堂人太多，根本挤不进去打卡怎么办？' },
  { id: 'xiaoli_relax', speakerId: 'xiaoli', name: '小丽', text: '不会吧？别想太多，咱们边走边看！' },
];

// 四个单选项保留原稿原文与顺序；初始无预选，可改选，选择只表达态度、不分对错。
export const SCENE9_OPTIONS = [
  { id: 'option1', text: '小丽说得对，别想太多，直接出发。' },
  { id: 'option2', text: '我们再多想几条路线，把所有情况都考虑到。' },
  { id: 'option3', text: '建议提前定好备选方案：路线2走不通就走路线3。' },
  { id: 'option4', text: '遇到问题再说吧，到时我决定走哪条路。' },
];

export const SCENE9_REACTIONS = {
  option1: { speakerId: 'xiaoli', name: '小丽', text: '可以直接出发，不过食堂挤不进去时，我们仍要知道接下来往哪走。' },
  option2: { speakerId: 'xiaoming', name: '小明', text: '要考虑情况，但不用把每条路都重新规划；先给最可能的意外准备备选。' },
  option3: { speakerId: 'xiaoli', name: '小丽', text: '这个办法很清楚：路线2走不通，我们就知道可以改走路线3。' },
  option4: { speakerId: 'xiaoming', name: '小明', text: '临时再决定可能要花更多时间，不如现在先说好一个备选。' },
  no_selection: { speakerId: 'captain', name: '你·队长', text: '还没想好也没关系，我们先把最容易遇到的食堂拥挤情况想清楚。' },
};

export const SCENE9_HANDOFF = {
  badge: '意外情况有了约定',
  title: '路线2为主，路线3备选',
  text: '如果食堂拥挤、无法完成打卡，就按约定改走路线3。接下来，再看看伙伴有没有新的建议。',
  next: '继续商量路线',
};
