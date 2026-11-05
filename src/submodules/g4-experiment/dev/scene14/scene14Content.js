export const SCENE14_DISPLAY = {
  productTitle: '寻找时光里的信件',
  location: '图书馆',
  stageLabel: '尾声',
  title: '时光里的来信',
  story: '你们小组分工合作，最终顺利到达图书馆，在书架后发现了一个旧铁盒……',
  openButton: '打开这封信',
  skipButton: '跳过动画',
  fallbackButton: '直接阅读信件',
  videoUnavailableNotice: '动画暂时无法播放，可以直接阅读信件。',
  letterTitle: '一封来自第一届毕业生的信',
  readButton: '读完这封信',
  completeButton: '完成任务',
  completeTitle: '寻信之旅完成',
  completeNote: '你们一起找到并读完了时光里的信件。看地图、算时间、互相提醒，都成为今天最真实的纪念。',
  restart: '重新体验',
  storageUnavailable: '本机暂时无法保存进度，请勿刷新页面。',
};

export const SCENE14_DISCOVERY_DIALOGUE = [
  { id: 'xiaoming_arrival', speakerId: 'xiaoming', name: '小明', text: '终于到图书馆了，我们按分工再一起找找看。' },
  { id: 'xiaoli_box', speakerId: 'xiaoli', name: '小丽', text: '书架后面有个旧铁盒，我们一起打开看看吧。' },
];

export const SCENE14_CLOSING_DIALOGUE = [
  { id: 'xiaoming_together', speakerId: 'xiaoming', name: '小明', text: '信里说得对，一起把地图、规则和时间核对清楚，比一个人赶路更可靠。' },
  { id: 'xiaoli_memory', speakerId: 'xiaoli', name: '小丽', text: '这封信是学长学姐的纪念，也是我们三个人今天合作的纪念。' },
];

// 信件完整原文：标题、称呼、四段正文与落款全部为页面真实文字；
// 第三段中的关键句保持加粗，并保留其在原段落中的位置与完整上下文。
export const SCENE14_LETTER = {
  salutation: '亲爱的学弟学妹们：',
  paragraphs: [
    {
      id: 'p1',
      parts: [{ text: '你们好！祝贺你们顺利完成了这次任务，找到了这封信。' }],
    },
    {
      id: 'p2',
      parts: [
        { text: '写这封信时我们即将毕业。当年初入校园时，我们也和你们一样拿着地图摸索，在“走哪条路更快”和“必须遵守规则”之间纠结过。' },
      ],
    },
    {
      id: 'p3',
      parts: [
        { text: '现在你们应该明白了：最快的路不一定是对的，' },
        { text: '一个人跑得再快，也不如三个人一起把规则理清楚、把时间算明白', bold: true },
        { text: '。很高兴看到你们在这个过程中，没有因为分歧而争吵，而是学会了看地图、算时间、互相提醒。' },
      ],
    },
    {
      id: 'p4',
      parts: [{ text: '希望这封信能成为你们今天最真实的纪念。' }],
    },
  ],
  closing: '—— 你们的学长学姐',
};
