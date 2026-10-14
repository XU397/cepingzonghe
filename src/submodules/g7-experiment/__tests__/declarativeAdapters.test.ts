import { describe, expect, it } from 'vitest';
import {
  ANSWER_KEY_BY_INSTANCE_ID,
  FACTOR_ANSWER_KEY_BY_OPTION_ID,
  collectAnswerValueFromInstanceValue,
  restoreInstanceValueFromAnswers,
  lastRunHoursFromExperimentSnapshot,
} from '../declarative/adapters';

/**
 * HCI-CP-07 适配层测试：答案值转换（共享组件值 → collectAnswer 旧值
 * 形态，answerList 语义等价）与恢复解析（零事件）。
 */
describe('bun adapters: single choice value conversion (answerList equivalence)', () => {
  it('question_1 option_25 → 25°C（旧提交 `${value}°C`）', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_09_experiment_question_1', 'question_1', 'option_25')
    ).toBe('25°C');
  });

  it('question_2 option_3 → 3小时', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_10_experiment_question_2', 'question_2', 'option_3')
    ).toBe('3小时');
  });

  it('question_3 option_20 → 20°C', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_11_experiment_question_3', 'question_3', 'option_20')
    ).toBe('20°C');
  });

  it('未注册选项返回 undefined（fail-closed）', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_09_experiment_question_1', 'question_1', 'option_99')
    ).toBeUndefined();
  });
});

describe('bun adapters: text and experiment value conversion', () => {
  it('文本实例原样（科学问题/想法/方法/理由）', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_02_question_generation', 'inst_input_question_1', '温度如何影响发酵')
    ).toBe('温度如何影响发酵');
  });

  it('实验快照：最后运行 3 小时 → "3小时"（时长答案）', () => {
    const snapshot = {
      params: { 发酵时长: 3 },
      runs: [{ params: { 发酵时长: 3 } }],
    };
    expect(lastRunHoursFromExperimentSnapshot(snapshot)).toBe(3);
    expect(
      collectAnswerValueFromInstanceValue('page_08_simulation_explore', 'bun_fermentation', snapshot)
    ).toBe('3小时');
  });

  it('实验无运行 → undefined（时长答案不写）', () => {
    expect(lastRunHoursFromExperimentSnapshot({ params: { 发酵时长: 3 }, runs: [] })).toBeUndefined();
    expect(
      collectAnswerValueFromInstanceValue('page_08_simulation_explore', 'bun_fermentation', { runs: [] })
    ).toBeUndefined();
  });

  it('factor_selection 单值路径返回 undefined（由 Provider 逐键拆解）', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_03_factor_selection', 'inst_factor_selection', ['option_time'])
    ).toBeUndefined();
  });

  it('因素 6 键映射（optionId → 影响因素选择:X）', () => {
    expect(Object.keys(FACTOR_ANSWER_KEY_BY_OPTION_ID)).toHaveLength(6);
    expect(FACTOR_ANSWER_KEY_BY_OPTION_ID['option_yeast']).toBe('影响因素选择:酵母用量');
    expect(FACTOR_ANSWER_KEY_BY_OPTION_ID['option_oil']).toBe('影响因素选择:食用油用量');
  });
});

describe('bun adapters: restore parsing (zero events)', () => {
  it('单选旧值 → optionId（含容错形态）', () => {
    expect(
      restoreInstanceValueFromAnswers('page_09_experiment_question_1', 'question_1', {
        '发酵3小时后体积最大的温度': '25°C',
      })
    ).toBe('option_25');
    expect(
      restoreInstanceValueFromAnswers('page_10_experiment_question_2', 'question_2', {
        '35°C时发酵到95ml所需时间': '3小时',
      })
    ).toBe('option_3');
  });

  it('因素多选：已选键 → optionId[]', () => {
    const restored = restoreInstanceValueFromAnswers('page_03_factor_selection', 'inst_factor_selection', {
      '影响因素选择:发酵时长': '发酵时长',
      '影响因素选择:揉面力度': '揉面力度',
    }) as string[];
    expect(restored.sort()).toEqual(['option_kneading', 'option_time'].sort());
  });

  it('文本恢复原样；空值恢复空串', () => {
    expect(
      restoreInstanceValueFromAnswers('page_02_question_generation', 'inst_input_question_1', {
        科学问题: '为什么馒头会过度发酵',
      })
    ).toBe('为什么馒头会过度发酵');
    expect(
      restoreInstanceValueFromAnswers('page_02_question_generation', 'inst_input_question_1', {})
    ).toBe('');
  });

  it('实验运行状态不恢复（undefined，刷新后回零与迁移前一致）', () => {
    expect(
      restoreInstanceValueFromAnswers('page_08_simulation_explore', 'bun_fermentation', {
        模拟发酵时长选择: '3小时',
      })
    ).toBeUndefined();
  });

  it('答案键绑定表覆盖 12 个交互实例', () => {
    expect(Object.keys(ANSWER_KEY_BY_INSTANCE_ID)).toHaveLength(18);
  });
});
