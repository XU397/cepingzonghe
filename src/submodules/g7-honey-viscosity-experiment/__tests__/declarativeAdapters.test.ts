import { describe, expect, it } from 'vitest';
import {
  ANSWER_KEY_BY_INSTANCE_ID,
  collectAnswerValueFromInstanceValue,
  restoreInstanceValueFromAnswers,
} from '../declarative/adapters';

/**
 * HCI-CP-06 S2：蜂蜜适配层（答案值转换 + 恢复解析）。
 *
 * 与 banana 适配层的差异（如实披露）：蜂蜜骨架迁移前从未发出
 * TEXT_FOCUS/TEXT_CHANGE/TEXT_BLUR/SELECT_ANSWER/CHECKBOX_TOGGLE
 * 事件（页面只 collectAnswer），
 * 因此没有"迁移前事件语义"需要装饰——共享组件的标准事件形态即
 * 蜂蜜的 Stage1 基线；适配层只承担答案值双向转换（answerList 语义
 * 等价）与恢复解析。
 */

describe('蜂蜜答案值转换（answerList 语义等价）', () => {
  it('文本实例：字符串透传', () => {
    expect(collectAnswerValueFromInstanceValue('page_02_question_generation', 'inst_input_question_1', '蜂蜜为什么会变稀')).toBe('蜂蜜为什么会变稀');
    expect(collectAnswerValueFromInstanceValue('page_05_plan_generation', 'inst_input_idea_2', '落球法')).toBe('落球法');
  });

  it('单选实例：共享 optionId → 蜂蜜旧字母码（answerList 经 formatAnswer 得 "C. 19%"）', () => {
    expect(collectAnswerValueFromInstanceValue('page_09_experiment_question_1', 'question_1', 'option_c')).toBe('C');
    expect(collectAnswerValueFromInstanceValue('page_10_experiment_question_2', 'question_2', 'option_e')).toBe('E');
    expect(collectAnswerValueFromInstanceValue('page_11_experiment_question_3', 'question_3', 'option_a')).toBe('A');
  });

  it('多选实例：共享 optionId[] → 蜂蜜旧逗号串（option_a,option_c 形态）', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_03_factor_selection', 'inst_factor_selection', ['option_a', 'option_c'])
    ).toBe('option_a,option_c');
    expect(
      collectAnswerValueFromInstanceValue('page_03_factor_selection', 'inst_factor_selection', [])
    ).toBe('');
  });

  it('未绑定实例返回 undefined（实验/内容位不回写答案路径）', () => {
    expect(collectAnswerValueFromInstanceValue('page_08_simulation_explore', 'honey_viscosity', { runs: [] })).toBeUndefined();
    expect(collectAnswerValueFromInstanceValue('page_03_factor_selection', 'inst_reading_instruction', undefined)).toBeUndefined();
  });

  it('非法值形态返回 undefined（不写脏答案）', () => {
    expect(collectAnswerValueFromInstanceValue('page_09_experiment_question_1', 'question_1', '')).toBeUndefined();
    expect(collectAnswerValueFromInstanceValue('page_09_experiment_question_1', 'question_1', 42)).toBeUndefined();
    expect(collectAnswerValueFromInstanceValue('page_03_factor_selection', 'inst_factor_selection', 'option_a')).toBeUndefined();
  });
});

describe('蜂蜜恢复解析（answers → 共享组件值，零事件）', () => {
  it('文本恢复：字符串透传，无值回空串', () => {
    expect(restoreInstanceValueFromAnswers('page_02_question_generation', 'inst_input_question_1', { Q1_科学问题: 'saved' })).toBe('saved');
    expect(restoreInstanceValueFromAnswers('page_02_question_generation', 'inst_input_question_1', {})).toBe('');
  });

  it('单选恢复：字母码 → optionId；兼容选项文案形态', () => {
    expect(restoreInstanceValueFromAnswers('page_09_experiment_question_1', 'question_1', { Q5_含水量下落时间最长: 'C' })).toBe('option_c');
    // 容错：旧存储若出现文案或带前缀文案也能恢复
    expect(restoreInstanceValueFromAnswers('page_10_experiment_question_2', 'question_2', { Q6_温度阈值: '35℃' })).toBe('option_c');
    expect(restoreInstanceValueFromAnswers('page_11_experiment_question_3', 'question_3', { Q7_变化速度较慢含水量: 'D. 21%' })).toBe('option_d');
    expect(restoreInstanceValueFromAnswers('page_09_experiment_question_1', 'question_1', {})).toBe('');
  });

  it('多选恢复：逗号串 → optionId[]', () => {
    expect(
      restoreInstanceValueFromAnswers('page_03_factor_selection', 'inst_factor_selection', { Q2_影响因素: 'option_a,option_c' })
    ).toEqual(['option_a', 'option_c']);
    // 蜂蜜 6 选项全量可恢复（option_e/f 不被裁剪——与 banana 4 选项注册表不串用）
    expect(
      restoreInstanceValueFromAnswers('page_03_factor_selection', 'inst_factor_selection', { Q2_影响因素: 'option_e,option_f' })
    ).toEqual(['option_e', 'option_f']);
    expect(restoreInstanceValueFromAnswers('page_03_factor_selection', 'inst_factor_selection', {})).toEqual([]);
  });
});

describe('实例→答案键绑定完整性', () => {
  it('全部交互实例（11 文本 + 1 多选 + 3 单选）都有答案键', () => {
    expect(Object.keys(ANSWER_KEY_BY_INSTANCE_ID).sort()).toEqual([
      'inst_factor_selection',
      'inst_input_idea_1',
      'inst_input_idea_2',
      'inst_input_idea_3',
      'inst_input_question_1',
      'inst_method_1_advantage',
      'inst_method_1_disadvantage',
      'inst_method_2_advantage',
      'inst_method_2_disadvantage',
      'inst_method_3_advantage',
      'inst_method_3_disadvantage',
      'inst_reason_text',
      'question_1',
      'question_2',
      'question_3',
    ]);
  });
});
