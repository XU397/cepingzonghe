import { getDeclarationPageByStandardPageId } from '../declaration';

/**
 * 蒸馒头适配层（HCI-CP-07）。
 *
 * 与 banana 适配层的差异（如实披露，与蜂蜜同口径）：蒸馒头旧链路页面
 * 从未发出 TEXT / SELECT_ANSWER / CHECKBOX_TOGGLE / 实验合同事件（旧
 * 事件为 legacy 小写 input_x / simulation_x 形态）——共享组件的标准
 * 事件形态（actor=student、source_instance_id、target=fieldId/paramId）
 * 即蒸馒头迁移后的 Stage1 基线，无需 trace 装饰。本文件承担：
 * - 答案值转换：共享组件值（optionId / optionId[] / string / 实验
 *   运行快照）转换为 collectAnswer 的迁移前取值——answerList 语义
 *   等价（命中映射页产生旧 code/targetElement，fallback 页按页面
 *   collectAnswer 键原样输出）；
 * - 恢复：answers（答案键形态）解析回共享组件值（零事件）。
 */

/** instanceId → 蒸馒头答案键（共享组件值 → collectAnswer 答案路径） */
export const ANSWER_KEY_BY_INSTANCE_ID: Record<string, string> = {
  inst_input_question_1: '科学问题',
  inst_input_idea_1: '测量想法_1',
  inst_input_idea_2: '测量想法_2',
  inst_input_idea_3: '测量想法_3',
  inst_method_1_advantage: '测量方法_1_优点',
  inst_method_1_disadvantage: '测量方法_1_缺点',
  inst_method_2_advantage: '测量方法_2_优点',
  inst_method_2_disadvantage: '测量方法_2_缺点',
  inst_method_3_advantage: '测量方法_3_优点',
  inst_method_3_disadvantage: '测量方法_3_缺点',
  question_1: '发酵3小时后体积最大的温度',
  question_2: '35°C时发酵到95ml所需时间',
  question_3: '发酵缓慢的温度',
  inst_reason_text: '方案理由',
  bun_fermentation: '模拟发酵时长选择',
  bun_fermentation_q1: '模拟发酵时长选择_Q1',
  bun_fermentation_q2: '模拟发酵时长选择_Q2',
  bun_fermentation_q3: '模拟发酵时长选择_Q3',
};

const SINGLE_CHOICE_INSTANCE_IDS = new Set(['question_1', 'question_2', 'question_3']);
const EXPERIMENT_INSTANCE_IDS = new Set([
  'bun_fermentation',
  'bun_fermentation_q1',
  'bun_fermentation_q2',
  'bun_fermentation_q3',
]);
export const FACTOR_SELECTION_INSTANCE_ID = 'inst_factor_selection';

/** 因素多选：选项 → 旧逐因素答案键（'影响因素选择:发酵时长' 等 6 键） */
export const FACTOR_ANSWER_KEY_BY_OPTION_ID: Record<string, string> = {
  option_time: '影响因素选择:发酵时长',
  option_yeast: '影响因素选择:酵母用量',
  option_temp: '影响因素选择:发酵温度',
  option_sugar: '影响因素选择:白糖用量',
  option_kneading: '影响因素选择:揉面力度',
  option_oil: '影响因素选择:食用油用量',
};

const optionLabelById = (standardPageId: string, instanceId: string, optionId: string): string | undefined =>
  getDeclarationPageByStandardPageId(standardPageId)?.instances
    .find(inst => inst.instanceId === instanceId)
    ?.options?.find(option => option.optionId === optionId)?.label;

const isRegisteredOption = (standardPageId: string, instanceId: string, optionId: string): boolean =>
  optionLabelById(standardPageId, instanceId, optionId) !== undefined;

/** 单选 optionId → 旧提交值（question_1/3：'20°C'；question_2：'5小时'） */
const singleChoiceAnswerValue = (
  standardPageId: string,
  instanceId: string,
  optionId: string
): string | undefined => {
  const label = optionLabelById(standardPageId, instanceId, optionId);
  if (!label) {
    return undefined;
  }
  // 选项 label 即旧页面提交值形态（'20°C' / '5小时'，与旧 radio 提交一致）
  return label;
};

/** 单选旧值 → optionId（恢复） */
const optionIdBySingleChoiceValue = (
  standardPageId: string,
  instanceId: string,
  saved: string
): string => {
  const page = getDeclarationPageByStandardPageId(standardPageId);
  const instance = page?.instances.find(inst => inst.instanceId === instanceId);
  const direct = instance?.options?.find(option => option.label === saved)?.optionId;
  if (direct) {
    return direct;
  }
  // 容错：'20°C'/'20℃'/'20' → option_20
  const numeric = saved.replace(/[°℃]?\s*[Cc]?$/, '').replace('小时', '').trim();
  if (/^\d+(\.5)?$/.test(numeric)) {
    const candidate = `option_${numeric}`;
    if (instance?.options?.some(option => option.optionId === candidate)) {
      return candidate;
    }
  }
  return '';
};

/** 实验值域快照形态（DeclarativeExperimentPanel 写入） */
interface BunExperimentSnapshot {
  params?: Record<string, unknown>;
  runs?: Array<{ params?: Record<string, unknown> }>;
  resetCount?: number;
}

/** 实验快照 → 最后一次运行的发酵时长答案值（'3小时'；无运行为 undefined） */
export function lastRunHoursFromExperimentSnapshot(value: unknown): number | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  const runs = (value as BunExperimentSnapshot).runs;
  if (!Array.isArray(runs) || runs.length === 0) {
    return undefined;
  }
  const lastRun = runs[runs.length - 1];
  const hours = Number(lastRun?.params?.['发酵时长']);
  return Number.isFinite(hours) ? hours : undefined;
}

/** 共享组件值 → collectAnswer 取值（answerList 语义等价）；未绑定实例返回 undefined */
export function collectAnswerValueFromInstanceValue(
  standardPageId: string,
  instanceId: string,
  value: unknown
): unknown {
  if (SINGLE_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (typeof value !== 'string' || !value.startsWith('option_')) {
      return undefined;
    }
    return isRegisteredOption(standardPageId, instanceId, value)
      ? singleChoiceAnswerValue(standardPageId, instanceId, value)
      : undefined;
  }
  if (EXPERIMENT_INSTANCE_IDS.has(instanceId)) {
    const hours = lastRunHoursFromExperimentSnapshot(value);
    return hours === undefined ? undefined : `${hours}小时`;
  }
  // factor_selection 由 Provider 特判逐键拆解，不在此处返回单值
  if (instanceId === FACTOR_SELECTION_INSTANCE_ID) {
    return undefined;
  }
  return typeof value === 'string' ? value : undefined;
}

/** 蒸馒头 answers（答案键形态）→ 共享组件初始值（恢复，无事件） */
export function restoreInstanceValueFromAnswers(
  standardPageId: string,
  instanceId: string,
  answers: Record<string, unknown>
): unknown {
  if (instanceId === FACTOR_SELECTION_INSTANCE_ID) {
    // 6 键中已存在的（非 undefined/空）→ 对应 optionId
    return Object.entries(FACTOR_ANSWER_KEY_BY_OPTION_ID)
      .filter(([, answerKey]) => {
        const saved = answers[answerKey];
        return saved !== undefined && saved !== null && saved !== '';
      })
      .map(([optionId]) => optionId);
  }

  const answerKey = ANSWER_KEY_BY_INSTANCE_ID[instanceId];
  if (!answerKey) {
    return undefined;
  }
  const saved = answers[answerKey];

  if (SINGLE_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (typeof saved !== 'string' || !saved) {
      return '';
    }
    return optionIdBySingleChoiceValue(standardPageId, instanceId, saved);
  }

  // 实验运行状态不恢复（与迁移前刷新后实验回零一致）
  if (EXPERIMENT_INSTANCE_IDS.has(instanceId)) {
    return undefined;
  }

  return typeof saved === 'string' ? saved : '';
}
