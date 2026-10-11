import { UncleAvatar, MingAvatar, MomAvatar, DadAvatar } from './DialogueAvatars';

/**
 * 对话角色呈现配置（HCI-CP-10 数据纯化：自 constants/dialogueMessages.js
 * 迁入呈现层）。角色头像（JSX 组件）、对齐与气泡配色是对话**呈现**，
 * 不随对话正文数据进入声明导出链——数据与呈现分离后运行时行为零变化。
 */
export const ROLE_CONFIG = {
  uncle: { name: '舅舅', align: 'left', bubbleColor: 'var(--g4-bubble-blue)', avatar: UncleAvatar },
  mom: { name: '妈妈', align: 'left', bubbleColor: 'var(--g4-bubble-blue)', avatar: MomAvatar },
  dad: { name: '爸爸', align: 'left', bubbleColor: 'var(--g4-bubble-blue)', avatar: DadAvatar },
  ming: { name: '小明', align: 'right', bubbleColor: 'var(--g4-bubble-orange)', avatar: MingAvatar },
};

export default ROLE_CONFIG;
