/**
 * 对话消息数据（纯数据模块——HCI-CP-10 数据纯化；HCI-CP-11 退役修订）。
 *
 * 本文件被声明（declaration.ts）经 Node 22 type-stripping 导出链消费：
 * 对话文本与头像呈现分离（角色头像 JSX 组件不进数据文件）——数据文件
 * 不引入任何组件，保证导出链可加载。运行时对话呈现由全局 DialogueChat
 * 承载（旧 components/DialoguePlayer/roleConfig.js 已随旧页 07-12 退役
 * 删除，呈现配置不再有独立副本）。
 */
export const DIALOGUE_MESSAGES = [
  { role: 'uncle', text: '@小明 你什么时候放暑假呀?' },
  { role: 'ming', text: '舅舅,我7月8号放暑假!' },
  { role: 'uncle', text: '这个假期有时间来成都看大熊猫吗?' },
  { role: 'ming', text: '好呀,我有时间!爸爸妈妈有时间陪我一起去吗?' },
  { role: 'mom', text: '没问题,我们可以选一个周末去,南充离成都不远。' },
  { role: 'dad', text: '7月27号怎么样?那天是周六,我们不用上班。' },
  { role: 'ming', text: '太好啦!那我来负责买火车票吧。' },
  { role: 'uncle', text: '记得到达站选择成都东站,那里交通方便。@小明' },
  { role: 'mom', text: '另外路上不要花太长时间,争取在18时30分前到成都东站。' },
];

export default DIALOGUE_MESSAGES;
