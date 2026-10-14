import { describe, expect, it, vi } from 'vitest';
import type { PageTraceLogger } from '@shared/services/submission/trace/logger';
import {
  adaptAssemblyTraceLogger,
  collectAnswerValueFromInstanceValue,
  restoreInstanceValueFromAnswers,
} from '../declarative/adapters';

/**
 * HCI-CP-05 S2：banana 适配层。
 *
 * 共享交互组件（SingleChoice/MultiChoice/TextInput/ExperimentPanel）按
 * 共享标准发出事件与值；banana 是 Stage1 回归基线，事件的可注册字段
 * （question_id/option_id/field_id）、target 定位与既有 metadata 语义
 * 必须与迁移前一致。本适配层在 banana 模块内做"共享标准 → banana
 * 迁移前语义"的装饰，不修改共享组件。
 */

const baseLogger = {
  emit: vi.fn(),
  selectAnswer: vi.fn(),
  textFocus: vi.fn(),
  textChange: vi.fn(),
  textBlur: vi.fn(),
  setExpParam: vi.fn(),
  executeExp: vi.fn(),
  resetExp: vi.fn(),
} as unknown as PageTraceLogger;

const pageContext = { standardPageId: 'page_09_experiment_question_1' };

describe('adaptAssemblyTraceLogger：SELECT_ANSWER 语义等价（D2 页）', () => {
  it('targetId 改写为 <questionId>_<optionId>，并补 questionIndex/totalQuestionCount', () => {
    const adapter = adaptAssemblyTraceLogger(baseLogger, pageContext);
    adapter.selectAnswer({
      questionId: 'question_1',
      optionId: 'option_d',
      optionText: '12天',
      valueBefore: null,
      targetId: 'question_1',
    });

    expect(baseLogger.selectAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        questionId: 'question_1',
        optionId: 'option_d',
        optionText: '12天',
        valueBefore: null,
        targetId: 'question_1_option_d',
        questionIndex: 1,
        totalQuestionCount: 3,
      })
    );
  });

  it('共享组件附带的 actor 元数据透传保留', () => {
    const adapter = adaptAssemblyTraceLogger(baseLogger, pageContext);
    adapter.selectAnswer({
      questionId: 'question_1',
      optionId: 'option_a',
      optionText: '3天',
      valueBefore: 'option_d',
      targetId: 'question_1',
      metadata: { actor: 'student' },
    });

    expect(baseLogger.selectAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { actor: 'student' },
        questionIndex: 1,
        totalQuestionCount: 3,
      })
    );
  });

  it('Q6/Q7 分别映射 questionIndex 2/3', () => {
    const ctx2 = { standardPageId: 'page_10_experiment_question_2' };
    const ctx3 = { standardPageId: 'page_11_experiment_question_3' };
    adaptAssemblyTraceLogger(baseLogger, ctx2).selectAnswer({
      questionId: 'question_2',
      optionId: 'option_b',
      targetId: 'question_2',
    });
    adaptAssemblyTraceLogger(baseLogger, ctx3).selectAnswer({
      questionId: 'question_3',
      optionId: 'option_a',
      targetId: 'question_3',
    });

    expect(baseLogger.selectAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ questionId: 'question_2', questionIndex: 2, totalQuestionCount: 3 })
    );
    expect(baseLogger.selectAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ questionId: 'question_3', questionIndex: 3, totalQuestionCount: 3 })
    );
  });
});

describe('adaptAssemblyTraceLogger：TEXT 事件 metadata 保真', () => {
  it('textFocus/textChange/textBlur 补 source_answer_key（Q1 页）', () => {
    const ctx = { standardPageId: 'page_02_question_generation' };
    const adapter = adaptAssemblyTraceLogger(baseLogger, ctx);

    adapter.textFocus('input_question_1', '');
    adapter.textChange('input_question_1', '', '为什么');
    adapter.textBlur('input_question_1', '', '为什么');

    expect(baseLogger.textFocus).toHaveBeenCalledWith(
      'input_question_1',
      '',
      expect.objectContaining({ source_answer_key: 'Q1_科学问题' })
    );
    expect(baseLogger.textChange).toHaveBeenCalledWith(
      'input_question_1',
      '',
      '为什么',
      expect.objectContaining({ source_answer_key: 'Q1_科学问题' })
    );
    expect(baseLogger.textBlur).toHaveBeenCalledWith(
      'input_question_1',
      '',
      '为什么',
      expect.objectContaining({ source_answer_key: 'Q1_科学问题' })
    );
  });

  it('Q3/Q4 文本补 source_answer_key 与 field_label', () => {
    const ctx = { standardPageId: 'page_05_plan_generation' };
    const adapter = adaptAssemblyTraceLogger(baseLogger, ctx);

    adapter.textBlur('input_idea_2', '', '拍照对比');
    expect(baseLogger.textBlur).toHaveBeenCalledWith(
      'input_idea_2',
      '',
      '拍照对比',
      expect.objectContaining({ source_answer_key: 'Q3b_想法2', field_label: '想法2' })
    );
  });

  it('Q8 理由补 source_answer_key', () => {
    const ctx = { standardPageId: 'page_12_solution_selection' };
    const adapter = adaptAssemblyTraceLogger(baseLogger, ctx);
    adapter.textBlur('reason_text', '', '10℃海南12天黑变23%');
    expect(baseLogger.textBlur).toHaveBeenCalledWith(
      'reason_text',
      '',
      '10℃海南12天黑变23%',
      expect.objectContaining({ source_answer_key: 'Q8_理由' })
    );
  });

  it('未绑定的文本字段透传（不补 banana metadata）', () => {
    const adapter = adaptAssemblyTraceLogger(baseLogger, pageContext);
    adapter.textFocus('unknown_field', '');
    expect(baseLogger.textFocus).toHaveBeenCalledWith('unknown_field', '');
  });
});

describe('adaptAssemblyTraceLogger：CHECKBOX_TOGGLE metadata 保真（Page04）', () => {
  it('factor_selection 的勾选事件补 source_ui_id/selected_labels/selected_count', () => {
    const ctx = { standardPageId: 'page_03_factor_selection' };
    const adapter = adaptAssemblyTraceLogger(baseLogger, ctx);

    adapter.emit(
      'CHECKBOX_TOGGLE',
      {
        field_id: 'factor_selection',
        question_id: 'factor_selection',
        option_id: 'option_a',
        value_before: [],
        value_after: ['option_a'],
      },
      {
        targetId: 'factor_selection_option_a',
        targetType: 'checkbox',
        metadata: { actor: 'student', option_label: '环境温度', checked: true },
      }
    );

    expect(baseLogger.emit).toHaveBeenCalledWith(
      'CHECKBOX_TOGGLE',
      expect.objectContaining({ option_id: 'option_a', value_after: ['option_a'] }),
      expect.objectContaining({
        targetId: 'factor_selection_option_a',
        metadata: expect.objectContaining({
          actor: 'student',
          option_label: '环境温度',
          checked: true,
          source_ui_id: 'factor_option_1',
          selected_labels: ['环境温度'],
          selected_count: 1,
        }),
      })
    );
  });

  it('取消勾选同样补齐整组快照元数据', () => {
    const ctx = { standardPageId: 'page_03_factor_selection' };
    const adapter = adaptAssemblyTraceLogger(baseLogger, ctx);

    adapter.emit(
      'CHECKBOX_TOGGLE',
      {
        field_id: 'factor_selection',
        option_id: 'option_d',
        value_before: ['option_a', 'option_d'],
        value_after: ['option_a'],
      },
      {
        targetId: 'factor_selection_option_d',
        targetType: 'checkbox',
        metadata: { actor: 'student', option_label: '香蕉品种', checked: false },
      }
    );

    expect(baseLogger.emit).toHaveBeenCalledWith(
      'CHECKBOX_TOGGLE',
      expect.anything(),
      expect.objectContaining({
        metadata: expect.objectContaining({
          source_ui_id: 'factor_option_4',
          selected_labels: ['环境温度'],
          selected_count: 1,
        }),
      })
    );
  });

  it('其他 CHECKBOX_TOGGLE（非 factor_selection）不改写', () => {
    const adapter = adaptAssemblyTraceLogger(baseLogger, pageContext);
    adapter.emit(
      'CHECKBOX_TOGGLE',
      { field_id: 'other', option_id: 'option_a', value_before: [], value_after: ['option_a'] },
      { targetId: 'other_option_a', targetType: 'checkbox', metadata: { actor: 'student' } }
    );
    expect(baseLogger.emit).toHaveBeenCalledWith(
      'CHECKBOX_TOGGLE',
      expect.anything(),
      expect.objectContaining({ metadata: { actor: 'student' } })
    );
  });
});

describe('答案值转换（answerList 语义等价）', () => {
  it('single：optionId 转换为选项文案（collectAnswer value=text）', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_09_experiment_question_1', 'question_1', 'option_d')
    ).toBe('12天');
    expect(
      collectAnswerValueFromInstanceValue('page_10_experiment_question_2', 'question_2', 'option_b')
    ).toBe('菲律宾香蕉');
    expect(
      collectAnswerValueFromInstanceValue('page_11_experiment_question_3', 'question_3', 'option_c')
    ).toBe('18℃');
  });

  it('multi：optionId 数组按选中顺序转为 label 逗号串', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_03_factor_selection', 'inst_factor_selection', [
        'option_d',
        'option_a',
      ])
    ).toBe('香蕉品种,环境温度');
  });

  it('text：字符串直传', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_02_question_generation', 'inst_input_question_1', '为什么香蕉变黑')
    ).toBe('为什么香蕉变黑');
  });

  it('未绑定实例返回 undefined（不产生答案）', () => {
    expect(
      collectAnswerValueFromInstanceValue('page_08_simulation_explore', 'banana_browning', { days: 6 })
    ).toBeUndefined();
  });
});

describe('恢复解析（跨页/刷新后回到页面）', () => {
  it('Q1 恢复为文本初始值', () => {
    expect(
      restoreInstanceValueFromAnswers('page_02_question_generation', 'inst_input_question_1', {
        Q1_科学问题: '香蕉为什么变黑',
      })
    ).toBe('香蕉为什么变黑');
  });

  it('Q2 以 label 或 factor id 形态恢复为 optionId 数组（与旧 parseSavedFactorIds 一致）', () => {
    expect(
      restoreInstanceValueFromAnswers('page_03_factor_selection', 'inst_factor_selection', {
        Q2_影响因素: '环境温度,香蕉品种',
      })
    ).toEqual(['option_a', 'option_d']);
    expect(
      restoreInstanceValueFromAnswers('page_03_factor_selection', 'inst_factor_selection', {
        Q2_影响因素: 'factor_option_1',
      })
    ).toEqual(['option_a']);
  });

  it('Q5-Q7 以选项文案恢复为 optionId', () => {
    expect(
      restoreInstanceValueFromAnswers('page_09_experiment_question_1', 'question_1', {
        Q5_海南香蕉变黑时间: '12天',
      })
    ).toBe('option_d');
    expect(
      restoreInstanceValueFromAnswers('page_09_experiment_question_1', 'question_1', {
        Q5_海南香蕉变黑时间: 'D. 12天',
      })
    ).toBe('option_d');
    expect(
      restoreInstanceValueFromAnswers('page_10_experiment_question_2', 'question_2', {
        Q6_常温储存品种: '菲律宾香蕉',
      })
    ).toBe('option_b');
  });

  it('无效答案恢复为空（不猜测）', () => {
    expect(
      restoreInstanceValueFromAnswers('page_09_experiment_question_1', 'question_1', {
        Q5_海南香蕉变黑时间: '不存在的选项',
      })
    ).toBe('');
    expect(
      restoreInstanceValueFromAnswers('page_03_factor_selection', 'inst_factor_selection', {})
    ).toEqual([]);
  });

  it('Q3/Q4 文本按答案键恢复', () => {
    expect(
      restoreInstanceValueFromAnswers('page_05_plan_generation', 'inst_input_idea_2', {
        Q3b_想法2: '网格覆盖统计',
      })
    ).toBe('网格覆盖统计');
    expect(
      restoreInstanceValueFromAnswers('page_06_method_evaluation', 'inst_method_3_advantage', {
        Q4e_称重法优点: '工具简单',
      })
    ).toBe('工具简单');
  });
});
