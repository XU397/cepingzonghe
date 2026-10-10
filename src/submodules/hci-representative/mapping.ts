import type { SubmoduleMappingConfig } from '@shared/services/submission/submoduleAdapter';
import { HCI_REPRESENTATIVE_TASK } from './declaration.ts';

/**
 * HCI 代表页 mapping：提交页码/页序的单一真相源。
 *
 * 逻辑页 ID（hci_rep_interactive_page）来自任务声明；提交页码
 * 由 encodeCompositePageNum(stepIndex + 1, subPageNum) 生成（1.01），
 * 两者是不同字段（AC02）。
 */
export type PageId = 'hci_rep_interactive_page';

export const PAGE_DESC_MAP: Record<PageId, string> = {
  hci_rep_interactive_page: '基础交互代表页',
};

const answerKeysByInstance: Record<string, string> = {
  inst_single: 'Q1_整理方式',
  inst_multi: 'Q2_考虑因素',
  inst_text_1: 'Q3a_理由一',
  inst_text_2: 'Q3b_理由二',
};

export const PAGE_QUESTIONS: Record<PageId, string[]> = {
  hci_rep_interactive_page: [
    'Q1_整理方式',
    'Q2_考虑因素',
    'Q3a_理由一',
    'Q3b_理由二',
  ],
};

export const QUESTION_CODE_MAP: Record<string, number> = {
  Q1: 1,
  Q2: 2,
  Q3a: 3,
  Q3b: 4,
};

export const ANSWER_KEY_TO_QUESTION: Record<string, string> = {
  Q1_整理方式: 'Q1',
  Q2_考虑因素: 'Q2',
  Q3a_理由一: 'Q3a',
  Q3b_理由二: 'Q3b',
};

export const QUESTION_TEXT_MAP: Record<string, string> = {
  Q1: '问题1：你认为最合适的整理方式是哪一种？',
  Q2: '问题2：整理时需要考虑哪些因素？（多选）',
  Q3a: '问题3：请说明你的理由（要点一）',
  Q3b: '问题3：请说明你的理由（要点二）',
};

export const ANSWER_KEY_BY_INSTANCE = answerKeysByInstance;

export const PAGE_CONFIGS = [
  {
    pageId: 'hci_rep_interactive_page' as PageId,
    subPageNum: 1,
    title: PAGE_DESC_MAP.hci_rep_interactive_page,
    questionKeys: PAGE_QUESTIONS.hci_rep_interactive_page,
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 0,
    pageDesc: PAGE_DESC_MAP.hci_rep_interactive_page,
  },
];

export function getSubPageNumByPageId(pageId: string): number {
  const config = PAGE_CONFIGS.find(item => item.pageId === pageId);
  return config?.subPageNum ?? 1;
}

export function getTaskDeclaration() {
  return HCI_REPRESENTATIVE_TASK;
}

export const SUBMODULE_MAPPING_CONFIG: SubmoduleMappingConfig = {
  PAGE_CONFIGS,
  PAGE_DESC_MAP,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  QUESTION_TEXT_MAP,
  ANSWER_KEY_TO_QUESTION,
  getSubPageNumByPageId,
  formatAnswer: (questionId: string, rawValue: unknown): string => {
    if (rawValue == null) {
      return '';
    }
    const instance = HCI_REPRESENTATIVE_TASK.pages[0].instances.find(
      item => item.fieldId === questionId
    );
    const options = instance?.options;
    if (!options) {
      return typeof rawValue === 'string' ? rawValue : String(rawValue);
    }
    const optionByLabel = new Map(options.map(option => [option.label, option]));
    const formatOption = (optionId: string) => {
      const option = options.find(item => item.optionId === optionId);
      if (!option) {
        return String(rawValue);
      }
      const letter = option.optionId.replace(/^option_/, '').toUpperCase();
      return `${letter}. ${option.label}`;
    };
    if (Array.isArray(rawValue)) {
      return rawValue.map(id => formatOption(String(id))).join(', ');
    }
    if (typeof rawValue === 'string' && optionByLabel.has(rawValue)) {
      const option = optionByLabel.get(rawValue)!;
      return `${option.optionId.replace(/^option_/, '').toUpperCase()}. ${option.label}`;
    }
    return formatOption(String(rawValue));
  },
};
