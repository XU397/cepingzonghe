export const HONEY_TEXT_FIELD_BY_ANSWER_KEY: Record<string, string> = {
  Q1_科学问题: 'input_question_1',
  Q3a_想法1: 'input_idea_1',
  Q3b_想法2: 'input_idea_2',
  Q3c_想法3: 'input_idea_3',
  Q4a_观察法优点: 'method_1_advantage',
  Q4b_观察法缺点: 'method_1_disadvantage',
  Q4c_落球法优点: 'method_2_advantage',
  Q4d_落球法缺点: 'method_2_disadvantage',
  Q4e_流速法优点: 'method_3_advantage',
  Q4f_流速法缺点: 'method_3_disadvantage',
  Q8_理由: 'reason_text',
};

export const HONEY_QUESTION_BY_ANSWER_KEY = {
  Q5_含水量下落时间最长: {
    questionCode: 'Q5',
    questionId: 'question_1',
    fieldId: 'question_1_answer',
    questionIndex: 1,
    totalQuestionCount: 3,
  },
  Q6_温度阈值: {
    questionCode: 'Q6',
    questionId: 'question_2',
    fieldId: 'question_2_answer',
    questionIndex: 2,
    totalQuestionCount: 3,
  },
  Q7_变化速度较慢含水量: {
    questionCode: 'Q7',
    questionId: 'question_3',
    fieldId: 'question_3_answer',
    questionIndex: 3,
    totalQuestionCount: 3,
  },
} as const;

const HONEY_OPTION_ID_BY_LABEL_PREFIX: Record<string, string> = {
  A: 'option_a',
  B: 'option_b',
  C: 'option_c',
  D: 'option_d',
  E: 'option_e',
};

export const optionIdFromOptionLabel = (label: string): string => {
  const normalized = String(label || '').trim();
  const optionId = HONEY_OPTION_ID_BY_LABEL_PREFIX[normalized.charAt(0)];
  if (optionId) {
    return optionId;
  }
  return normalized;
};
