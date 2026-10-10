import { getDeclarationPageByStandardPageId } from '../declaration';

/**
 * 蜂蜜适配层（HCI-CP-06）。
 *
 * 与 banana 适配层的差异（如实披露）：蜂蜜骨架迁移前页面只 collectAnswer，
 * 从未发出 TEXT_FOCUS/TEXT_CHANGE/TEXT_BLUR/SELECT_ANSWER/CHECKBOX_TOGGLE
 * 事件，也没有 banana 那样
 * 的旧 target 定位/元数据约定——共享组件的标准事件形态（actor=student、
 * source_instance_id、target=instanceId 或 fieldId）即蜂蜜迁移后的
 * Stage1 基线，无需 trace 装饰。本文件承担：
 * - 答案值转换：共享组件值（optionId / optionId[] / string）转换为
 *   collectAnswer 的迁移前取值（单选=字母码；多选=optionId 逗号串；
 *   文本=原样），保证 answerList 语义等价；
 * - 恢复：answers（answer key 形态）解析回共享组件值（零事件）。
 */

/** instanceId → 蜂蜜答案键（共享组件值 → collectAnswer 答案路径） */
export const ANSWER_KEY_BY_INSTANCE_ID: Record<string, string> = {
  inst_input_question_1: 'Q1_科学问题',
  inst_factor_selection: 'Q2_影响因素',
  inst_input_idea_1: 'Q3a_想法1',
  inst_input_idea_2: 'Q3b_想法2',
  inst_input_idea_3: 'Q3c_想法3',
  inst_method_1_advantage: 'Q4a_观察法优点',
  inst_method_1_disadvantage: 'Q4b_观察法缺点',
  inst_method_2_advantage: 'Q4c_落球法优点',
  inst_method_2_disadvantage: 'Q4d_落球法缺点',
  inst_method_3_advantage: 'Q4e_流速法优点',
  inst_method_3_disadvantage: 'Q4f_流速法缺点',
  question_1: 'Q5_含水量下落时间最长',
  question_2: 'Q6_温度阈值',
  question_3: 'Q7_变化速度较慢含水量',
  inst_reason_text: 'Q8_理由',
};

const SINGLE_CHOICE_INSTANCE_IDS = new Set(['question_1', 'question_2', 'question_3']);
const MULTI_CHOICE_INSTANCE_IDS = new Set(['inst_factor_selection']);

/** 单选 optionId → 旧字母码（迁移前 radio value=题号字母；formatAnswerValue 据此生成 "C. 19%"） */
const letterByOptionId = (optionId: string): string =>
  optionId.replace(/^option_/, '').toUpperCase();

const optionLabelById = (standardPageId: string, instanceId: string, optionId: string): string | undefined =>
  getDeclarationPageByStandardPageId(standardPageId)?.instances
    .find(inst => inst.instanceId === instanceId)
    ?.options?.find(option => option.optionId === optionId)?.label;

const optionIdByLabel = (standardPageId: string, instanceId: string, label: string): string | undefined =>
  getDeclarationPageByStandardPageId(standardPageId)?.instances
    .find(inst => inst.instanceId === instanceId)
    ?.options?.find(option => option.label === label)?.optionId;

const isRegisteredOption = (standardPageId: string, instanceId: string, optionId: string): boolean =>
  optionLabelById(standardPageId, instanceId, optionId) !== undefined;

/** 共享组件值 → collectAnswer 取值（answerList 语义等价）；未绑定实例返回 undefined */
export function collectAnswerValueFromInstanceValue(
  standardPageId: string,
  instanceId: string,
  value: unknown
): unknown {
  if (!(instanceId in ANSWER_KEY_BY_INSTANCE_ID)) {
    return undefined;
  }
  if (SINGLE_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (typeof value !== 'string' || !/^option_[a-f]$/.test(value)) {
      return undefined;
    }
    return isRegisteredOption(standardPageId, instanceId, value)
      ? letterByOptionId(value)
      : undefined;
  }
  if (MULTI_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (!Array.isArray(value)) {
      return undefined;
    }
    // 迁移前存储形态=optionId 逗号串（collectAnswer 直接 join），仅收注册选项
    return value
      .filter(
        (optionId): optionId is string =>
          typeof optionId === 'string' && isRegisteredOption(standardPageId, instanceId, optionId)
      )
      .join(',');
  }
  return typeof value === 'string' ? value : undefined;
}

/** 蜂蜜 answers（答案键形态）→ 共享组件初始值（恢复，无事件） */
export function restoreInstanceValueFromAnswers(
  standardPageId: string,
  instanceId: string,
  answers: Record<string, unknown>
): unknown {
  const answerKey = ANSWER_KEY_BY_INSTANCE_ID[instanceId];
  if (!answerKey) {
    return undefined;
  }
  const saved = answers[answerKey];

  if (SINGLE_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (typeof saved !== 'string' || !saved) {
      return '';
    }
    // 迁移前存储形态=字母码（radio value）；容错接受选项文案与带前缀文案
    if (/^[A-F]$/.test(saved)) {
      const direct = `option_${saved.toLowerCase()}`;
      return isRegisteredOption(standardPageId, instanceId, direct) ? direct : '';
    }
    const stripped = saved.replace(/^[A-F]\.\s*/, '');
    return optionIdByLabel(standardPageId, instanceId, stripped) ?? '';
  }

  if (MULTI_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (typeof saved !== 'string' || !saved) {
      return [];
    }
    return saved
      .split(',')
      .map(entry => entry.trim())
      .filter(Boolean);
  }

  return typeof saved === 'string' ? saved : '';
}
