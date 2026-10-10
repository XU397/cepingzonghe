import type { PageTraceLogger } from '@shared/services/submission/trace/logger';
import { getDeclarationPageByStandardPageId } from '../declaration';

/**
 * banana 适配层（HCI-CP-05）。
 *
 * 职责：把共享交互组件的"标准事件/值语义"装饰为 banana 迁移前的
 * Stage1 回归基线语义——共享组件零改动，等价映射全部落在 banana
 * 模块内：
 * - SELECT_ANSWER：target 定位改写为 <questionId>_<optionId>（迁移前
 *   targetId/targetElement 形态），补 questionIndex/totalQuestionCount；
 * - TEXT_*：补 banana 既有 metadata（source_answer_key / field_label）；
 * - CHECKBOX_TOGGLE（factor_selection）：补 source_ui_id /
 *   selected_labels / selected_count（整组已选快照的元数据）；
 * - 答案值：共享组件值（optionId / optionId[] / string）转换为
 *   collectAnswer 的迁移前取值（选项文案 / label 逗号串 / 文本）；
 * - 恢复：answers（answer key 形态）解析回共享组件值。
 */

export interface BananaTracePageContext {
  standardPageId: string;
}

/** D2 页单选：questionId → 题序元数据（迁移前 question_index/total_question_count） */
const QUESTION_INDEX_BY_FIELD_ID: Record<string, { questionIndex: number; totalQuestionCount: number }> = {
  question_1: { questionIndex: 1, totalQuestionCount: 3 },
  question_2: { questionIndex: 2, totalQuestionCount: 3 },
  question_3: { questionIndex: 3, totalQuestionCount: 3 },
};

/** 文本字段 → banana 答案键（TEXT_* metadata.source_answer_key） */
const ANSWER_KEY_BY_TEXT_FIELD_ID: Record<string, string> = {
  input_question_1: 'Q1_科学问题',
  input_idea_1: 'Q3a_想法1',
  input_idea_2: 'Q3b_想法2',
  input_idea_3: 'Q3c_想法3',
  method_1_advantage: 'Q4a_图像法优点',
  method_1_disadvantage: 'Q4b_图像法缺点',
  method_2_advantage: 'Q4c_网格法优点',
  method_2_disadvantage: 'Q4d_网格法缺点',
  method_3_advantage: 'Q4e_称重法优点',
  method_3_disadvantage: 'Q4f_称重法缺点',
  reason_text: 'Q8_理由',
};

/** 文本字段 → 展示标签（Q3/Q4 的 field_label；Q1/Q8 迁移前无该键） */
const FIELD_LABEL_BY_TEXT_FIELD_ID: Record<string, string> = {
  input_idea_1: '想法1',
  input_idea_2: '想法2',
  input_idea_3: '想法3',
  method_1_advantage: '图像法优点',
  method_1_disadvantage: '图像法缺点',
  method_2_advantage: '网格法优点',
  method_2_disadvantage: '网格法缺点',
  method_3_advantage: '称重法优点',
  method_3_disadvantage: '称重法缺点',
};

/** Page04 因素选择：optionId → 旧 UI 稳定 id 与 label（metadata 补齐源） */
interface FactorOptionMeta {
  sourceUiId: string;
  label: string;
}

const FACTOR_OPTION_META_BY_OPTION_ID: Record<string, FactorOptionMeta> = {
  option_a: { sourceUiId: 'factor_option_1', label: '环境温度' },
  option_b: { sourceUiId: 'factor_option_2', label: '环境湿度' },
  option_c: { sourceUiId: 'factor_option_3', label: '香蕉形状' },
  option_d: { sourceUiId: 'factor_option_4', label: '香蕉品种' },
};

const FACTOR_LABEL_BY_OPTION_ID: Record<string, string> = Object.fromEntries(
  Object.entries(FACTOR_OPTION_META_BY_OPTION_ID).map(([optionId, meta]) => [optionId, meta.label])
);

/** instanceId → 答案键（共享组件值 → collectAnswer 答案路径） */
export const ANSWER_KEY_BY_INSTANCE_ID: Record<string, string> = {
  inst_input_question_1: 'Q1_科学问题',
  inst_factor_selection: 'Q2_影响因素',
  inst_input_idea_1: 'Q3a_想法1',
  inst_input_idea_2: 'Q3b_想法2',
  inst_input_idea_3: 'Q3c_想法3',
  inst_method_1_advantage: 'Q4a_图像法优点',
  inst_method_1_disadvantage: 'Q4b_图像法缺点',
  inst_method_2_advantage: 'Q4c_网格法优点',
  inst_method_2_disadvantage: 'Q4d_网格法缺点',
  inst_method_3_advantage: 'Q4e_称重法优点',
  inst_method_3_disadvantage: 'Q4f_称重法缺点',
  question_1: 'Q5_海南香蕉变黑时间',
  question_2: 'Q6_常温储存品种',
  question_3: 'Q7_平缓温度',
  inst_reason_text: 'Q8_理由',
};

/** 单选实例：instanceId → 声明选项（值转换与恢复共用） */
const SINGLE_CHOICE_INSTANCE_IDS = new Set(['question_1', 'question_2', 'question_3']);
const MULTI_CHOICE_INSTANCE_IDS = new Set(['inst_factor_selection']);

const optionLabelById = (standardPageId: string, instanceId: string, optionId: string): string | undefined =>
  getDeclarationPageByStandardPageId(standardPageId)?.instances
    .find(inst => inst.instanceId === instanceId)
    ?.options?.find(option => option.optionId === optionId)?.label;

const optionIdByLabel = (standardPageId: string, instanceId: string, label: string): string | undefined =>
  getDeclarationPageByStandardPageId(standardPageId)?.instances
    .find(inst => inst.instanceId === instanceId)
    ?.options?.find(option => option.label === label)?.optionId;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

const buildTextExtra = (fieldId: string): Record<string, unknown> | undefined => {
  const answerKey = ANSWER_KEY_BY_TEXT_FIELD_ID[fieldId];
  if (!answerKey) {
    return undefined;
  }
  const fieldLabel = FIELD_LABEL_BY_TEXT_FIELD_ID[fieldId];
  return { source_answer_key: answerKey, ...(fieldLabel ? { field_label: fieldLabel } : {}) };
};

export function adaptAssemblyTraceLogger(
  logger: PageTraceLogger,
  pageContext: BananaTracePageContext
): PageTraceLogger {
  const passThrough = <T extends unknown[]>(method: (...args: T) => unknown, ...args: T) => method(...args);

  return {
    ...logger,
    selectAnswer(options) {
      const indexMeta = QUESTION_INDEX_BY_FIELD_ID[options.questionId];
      return logger.selectAnswer({
        ...options,
        targetId: `${options.questionId}_${options.optionId}`,
        ...(indexMeta ? { questionIndex: indexMeta.questionIndex, totalQuestionCount: indexMeta.totalQuestionCount } : {}),
      });
    },
    textFocus(fieldId, valueBefore, metadata) {
      const extra = buildTextExtra(fieldId);
      if (!extra) {
        return passThrough(logger.textFocus.bind(logger), fieldId, valueBefore, ...(metadata === undefined ? [] : [metadata]));
      }
      return logger.textFocus(fieldId, valueBefore, { ...(metadata || {}), ...extra });
    },
    textChange(fieldId, valueBefore, valueAfter, metadata) {
      const extra = buildTextExtra(fieldId);
      if (!extra) {
        return passThrough(logger.textChange.bind(logger), fieldId, valueBefore, valueAfter, ...(metadata === undefined ? [] : [metadata]));
      }
      return logger.textChange(fieldId, valueBefore, valueAfter, { ...(metadata || {}), ...extra });
    },
    textBlur(fieldId, valueBefore, valueAfter, metadata) {
      const extra = buildTextExtra(fieldId);
      if (!extra) {
        return passThrough(logger.textBlur.bind(logger), fieldId, valueBefore, valueAfter, ...(metadata === undefined ? [] : [metadata]));
      }
      return logger.textBlur(fieldId, valueBefore, valueAfter, { ...(metadata || {}), ...extra });
    },
    emit(type, patch, emitOptions) {
      if (type === 'CHECKBOX_TOGGLE' && isRecord(patch) && patch.field_id === 'factor_selection') {
        const optionId = typeof patch.option_id === 'string' ? patch.option_id : undefined;
        const factorMeta = optionId ? FACTOR_OPTION_META_BY_OPTION_ID[optionId] : undefined;
        const selectedLabels = Array.isArray(patch.value_after)
          ? patch.value_after.map(id => FACTOR_LABEL_BY_OPTION_ID[String(id)]).filter(Boolean)
          : [];
        return logger.emit(type, patch, {
          ...emitOptions,
          // 兼容口径（C2R1）：恢复迁移前 target 定位 factor_selection_<optionId>
          // （共享组件默认 instanceId 前缀 inst_factor_selection_<optionId>，
          // Stage1/消费者按旧定位消费——不宣称两形态等价，直接对齐旧值）
          targetId: optionId ? `factor_selection_${optionId}` : emitOptions.targetId,
          metadata: {
            ...(emitOptions.metadata || {}),
            ...(factorMeta ? { source_ui_id: factorMeta.sourceUiId } : {}),
            selected_labels: selectedLabels,
            selected_count: selectedLabels.length,
          },
        });
      }
      return logger.emit(type, patch, emitOptions);
    },
  };
}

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
    if (typeof value !== 'string' || !value) {
      return undefined;
    }
    return optionLabelById(standardPageId, instanceId, value);
  }
  if (MULTI_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (!Array.isArray(value)) {
      return undefined;
    }
    return value
      .map(optionId => optionLabelById(standardPageId, instanceId, String(optionId)))
      .filter((label): label is string => Boolean(label))
      .join(',');
  }
  return typeof value === 'string' ? value : undefined;
}

/** banana answers（答案键形态）→ 共享组件初始值（恢复，无事件） */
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
    // 直接 optionId、选项文案（"12天"）或带标签文案（"D. 12天"）三种形态
    const direct = optionIdByLabel(standardPageId, instanceId, saved);
    if (direct) {
      return direct;
    }
    const labeled = optionIdByLabel(standardPageId, instanceId, saved.replace(/^[A-E]\.\s*/, ''));
    return labeled ?? '';
  }

  if (MULTI_CHOICE_INSTANCE_IDS.has(instanceId)) {
    if (typeof saved !== 'string' || !saved) {
      return [];
    }
    return saved
      .split(',')
      .map(entry => entry.trim())
      .map(entry => {
        const byLabel = optionIdByLabel(standardPageId, instanceId, entry);
        if (byLabel) {
          return byLabel;
        }
        const meta = Object.entries(FACTOR_OPTION_META_BY_OPTION_ID).find(
          ([, factorMeta]) => factorMeta.sourceUiId === entry
        );
        return meta ? meta[0] : undefined;
      })
      .filter((optionId): optionId is string => Boolean(optionId));
  }

  return typeof saved === 'string' ? saved : '';
}
