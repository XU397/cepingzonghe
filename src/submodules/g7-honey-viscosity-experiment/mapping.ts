import type {
  SubmoduleMappingConfig,
  PageConfig as SharedPageConfig,
} from '@shared/services/submission/submoduleAdapter';

/**
 * g7-honey-viscosity-experiment mapping
 *
 * Standard submodule skeleton rebuilt from legacy `grade-7-tracking` (honey viscosity
 * experiment segment), isomorphic to banana golden reference
 * (`src/submodules/g8-banana-browning-experiment/`).
 *
 * `standardPageId` values intentionally reuse banana canonical IDs so runtime L2 trace
 * events pass the shared validator (which is bound to banana's single registry). See
 * `openspec/changes/honey-viscosity-isomorphic-submodule/design.md` Decision 2.
 */

export type PageId =
  | 'intro_notice'
  | 'honey_intro'
  | 'honey_question'
  | 'honey_factor_selection'
  | 'honey_hypothesis'
  | 'honey_design'
  | 'honey_evaluation'
  | 'honey_experiment_intro'
  | 'honey_simulation_explore'
  | 'honey_analysis_1'
  | 'honey_analysis_2'
  | 'honey_analysis_3'
  | 'honey_solution'
  | 'honey_task_finish';

export type NavigationMode = 'hidden' | 'experiment' | 'questionnaire';

export interface PageConfig {
  subPageNum: number;
  pageId: PageId;
  type: 'notice' | 'experiment';
  navigationMode: NavigationMode;
  stepIndex: number;
  pageDesc: string;
}

export type TracePageType =
  | 'HONEY_FLOW'
  | 'HONEY_TEXT_SINGLE'
  | 'HONEY_TEXT_MULTI_PARALLEL'
  | 'HONEY_TEXT_MATRIX_EVALUATION'
  | 'HONEY_INFO_SELECTION'
  | 'HONEY_SIMULATION_ONLY'
  | 'HONEY_SIMULATION_QUESTION'
  | 'HONEY_CHART_PLAN_DECISION';

export type TraceLifecycleMode = 'l2-trace';

export interface TraceQuestionBinding {
  questionId: string;
  fieldId: string;
  options: Record<string, string>;
}

export interface TracePageConfig {
  legacyPageId: PageId;
  standardPageId: string;
  pageIndex: number;
  pageType: TracePageType;
  lifecycleMode: TraceLifecycleMode;
  requiredFields: string[];
  fieldIds?: string[];
  contentIds?: string[];
  questions?: Record<string, TraceQuestionBinding>;
  experimentParams?: Record<string, string>;
  /**
   * Optional minimum cumulative experiment executions required before the D1 page can
   * proceed. Defaults to 0 (allow skipping the simulation, banana parity).
   *
   * This field is the interface prerequisite for the
   * `science-inquiry-trace-contract-v2-3-d1-required-experiment` change: that change
   * sets `requiredExperimentCount: 1` on `page_08_simulation_explore` and adds the
   * EXECUTE_EXP count branch to `Component.tsx validatePage`. This skeleton declares
   * the field but does NOT write a value for page_08 (default 0 placeholder).
   */
  requiredExperimentCount?: number;
}

export const PAGE_DESC_MAP: Record<PageId, string> = {
  intro_notice: '注意事项',
  honey_intro: '蜂蜜的奥秘',
  honey_question: '提出问题',
  honey_factor_selection: '资料阅读',
  honey_hypothesis: '假设陈述',
  honey_design: '方案设计',
  honey_evaluation: '方案评估',
  honey_experiment_intro: '开启探索之旅',
  honey_simulation_explore: '模拟实验',
  honey_analysis_1: '实验分析（1/3）',
  honey_analysis_2: '实验分析（2/3）',
  honey_analysis_3: '实验分析（3/3）',
  honey_solution: '方案选择',
  honey_task_finish: '任务完成',
};

export const PAGE_QUESTIONS: Record<PageId, string[]> = {
  intro_notice: [],
  honey_intro: [],
  honey_question: ['Q1_科学问题'],
  honey_factor_selection: ['Q2_影响因素'],
  honey_hypothesis: [],
  honey_design: ['Q3a_想法1', 'Q3b_想法2', 'Q3c_想法3'],
  honey_evaluation: [
    'Q4a_观察法优点',
    'Q4b_观察法缺点',
    'Q4c_落球法优点',
    'Q4d_落球法缺点',
    'Q4e_流速法优点',
    'Q4f_流速法缺点',
  ],
  honey_experiment_intro: [],
  honey_simulation_explore: [],
  honey_analysis_1: ['Q5_含水量下落时间最长'],
  honey_analysis_2: ['Q6_温度阈值'],
  honey_analysis_3: ['Q7_变化速度较慢含水量'],
  honey_solution: ['Q8_方案表格', 'Q8_最优方案', 'Q8_理由'],
  honey_task_finish: [],
};

export const QUESTION_CODE_MAP: Record<string, number> = {
  Q1: 1,
  Q2: 2,
  Q3a: 3,
  Q3b: 4,
  Q3c: 5,
  Q4a: 6,
  Q4b: 7,
  Q4c: 8,
  Q4d: 9,
  Q4e: 10,
  Q4f: 11,
  Q5: 12,
  Q6: 13,
  Q7: 14,
  Q8_方案表格: 15,
  Q8_最优方案: 16,
  Q8_理由: 17,
};

export const ANSWER_KEY_TO_QUESTION: Record<string, string> = {
  Q1_科学问题: 'Q1',
  Q2_影响因素: 'Q2',
  Q3a_想法1: 'Q3a',
  Q3b_想法2: 'Q3b',
  Q3c_想法3: 'Q3c',
  Q4a_观察法优点: 'Q4a',
  Q4b_观察法缺点: 'Q4b',
  Q4c_落球法优点: 'Q4c',
  Q4d_落球法缺点: 'Q4d',
  Q4e_流速法优点: 'Q4e',
  Q4f_流速法缺点: 'Q4f',
  Q5_含水量下落时间最长: 'Q5',
  Q6_温度阈值: 'Q6',
  Q7_变化速度较慢含水量: 'Q7',
  Q8_方案表格: 'Q8_方案表格',
  Q8_最优方案: 'Q8_最优方案',
  Q8_理由: 'Q8_理由',
};

export const QUESTION_TEXT_MAP: Record<string, string> = {
  Q1: '根据左侧对话，请写出接下来小明要探究的科学问题？',
  Q2: '蜂蜜变稀可能与以下哪些因素有关？',
  Q3a: '请提出比较两瓶蜂蜜黏度的方法1',
  Q3b: '请提出比较两瓶蜂蜜黏度的方法2',
  Q3c: '请提出比较两瓶蜂蜜黏度的方法3',
  Q4a: '观察法的优点',
  Q4b: '观察法的缺点',
  Q4c: '落球法的优点',
  Q4d: '落球法的缺点',
  Q4e: '流速法的优点',
  Q4f: '流速法的缺点',
  Q5: '在40℃条件下，含水量为多少时下落时间最长？',
  Q6: '含水量15%时，温度至少达到多少度才能使下落时间小于5秒？',
  Q7: '含水量为多少时下落时间随温度升高缩短但变化速度较慢？',
  Q8_方案表格: '方案选择表格',
  Q8_最优方案: '最优方案',
  Q8_理由: '请说明理由',
};

export const QUESTION_OPTIONS_MAP: Record<string, Record<string, string>> = {
  Q5: {
    A: '15%',
    B: '17%',
    C: '19%',
    D: '21%',
  },
  Q6: {
    A: '25℃',
    B: '30℃',
    C: '35℃',
    D: '40℃',
    E: '45℃',
  },
  Q7: {
    A: '15%',
    B: '17%',
    C: '19%',
    D: '21%',
  },
};

export const PAGE_CONFIGS: PageConfig[] = [
  {
    subPageNum: 1,
    pageId: 'intro_notice',
    type: 'notice',
    navigationMode: 'hidden',
    stepIndex: 0,
    pageDesc: '注意事项',
  },
  {
    subPageNum: 2,
    pageId: 'honey_intro',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 1,
    pageDesc: '蜂蜜的奥秘',
  },
  {
    subPageNum: 3,
    pageId: 'honey_question',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 2,
    pageDesc: '提出问题',
  },
  {
    subPageNum: 4,
    pageId: 'honey_factor_selection',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 3,
    pageDesc: '资料阅读',
  },
  {
    subPageNum: 5,
    pageId: 'honey_hypothesis',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 4,
    pageDesc: '假设陈述',
  },
  {
    subPageNum: 6,
    pageId: 'honey_design',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 5,
    pageDesc: '方案设计',
  },
  {
    subPageNum: 7,
    pageId: 'honey_evaluation',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 6,
    pageDesc: '方案评估',
  },
  {
    subPageNum: 8,
    pageId: 'honey_experiment_intro',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 7,
    pageDesc: '开启探索之旅',
  },
  {
    subPageNum: 9,
    pageId: 'honey_simulation_explore',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 8,
    pageDesc: '模拟实验',
  },
  {
    subPageNum: 10,
    pageId: 'honey_analysis_1',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 9,
    pageDesc: '实验分析（1/3）',
  },
  {
    subPageNum: 11,
    pageId: 'honey_analysis_2',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 10,
    pageDesc: '实验分析（2/3）',
  },
  {
    subPageNum: 12,
    pageId: 'honey_analysis_3',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 11,
    pageDesc: '实验分析（3/3）',
  },
  {
    subPageNum: 13,
    pageId: 'honey_solution',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 12,
    pageDesc: '方案选择',
  },
  {
    subPageNum: 14,
    pageId: 'honey_task_finish',
    type: 'experiment',
    navigationMode: 'experiment',
    stepIndex: 13,
    pageDesc: '任务完成',
  },
];

export const TRACE_PAGE_CONFIGS: TracePageConfig[] = [
  {
    legacyPageId: 'honey_intro',
    standardPageId: 'page_01_intro',
    pageIndex: 1,
    pageType: 'HONEY_FLOW',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['intro_content_honey'],
  },
  {
    legacyPageId: 'honey_question',
    standardPageId: 'page_02_question_generation',
    pageIndex: 2,
    pageType: 'HONEY_TEXT_SINGLE',
    lifecycleMode: 'l2-trace',
    requiredFields: ['input_question_1'],
    contentIds: [
      'dialogue_bubble_02_01',
      'dialogue_bubble_02_02',
      'dialogue_bubble_02_03',
      'dialogue_bubble_02_04',
      'dialogue_bubble_02_05',
      'dialogue_bubble_02_06',
      'dialogue_bubble_02_07',
      'dialogue_bubble_02_08',
      'dialogue_bubble_02_09',
      'instruction_text_02_01',
    ],
  },
  {
    legacyPageId: 'honey_factor_selection',
    standardPageId: 'page_03_factor_selection',
    pageIndex: 3,
    pageType: 'HONEY_INFO_SELECTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['factor_selection'],
    contentIds: [
      'resource_card_brewing',
      'resource_card_viscosity',
      'resource_card_qa',
      'resource_card_storage',
      'resource_card_adulteration',
    ],
    // honey registers option_a~f (6 candidate factors) in field_registry.honey.v2.2.json.
    // Runtime CHECKBOX_TOGGLE only emits option_a~d to stay compatible with the shared
    // validator (bound to banana registry). option_e/f validation awaits the shared
    // multi-module registry abstraction (D4 follow-up).
  },
  {
    legacyPageId: 'honey_hypothesis',
    standardPageId: 'page_04_transition',
    pageIndex: 4,
    pageType: 'HONEY_FLOW',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: [
      'hypothesis_text_1',
      'hypothesis_text_2',
      'guide_text',
      'weather_calendar',
    ],
  },
  {
    legacyPageId: 'honey_design',
    standardPageId: 'page_05_plan_generation',
    pageIndex: 5,
    pageType: 'HONEY_TEXT_MULTI_PARALLEL',
    lifecycleMode: 'l2-trace',
    requiredFields: ['input_idea_1', 'input_idea_2', 'input_idea_3'],
    contentIds: ['plan_generation_instruction'],
  },
  {
    legacyPageId: 'honey_evaluation',
    standardPageId: 'page_06_method_evaluation',
    pageIndex: 6,
    pageType: 'HONEY_TEXT_MATRIX_EVALUATION',
    lifecycleMode: 'l2-trace',
    requiredFields: [
      'method_1_advantage',
      'method_1_disadvantage',
      'method_2_advantage',
      'method_2_disadvantage',
      'method_3_advantage',
      'method_3_disadvantage',
    ],
    contentIds: ['method_material_1', 'method_material_2', 'method_material_3'],
  },
  {
    legacyPageId: 'honey_experiment_intro',
    standardPageId: 'page_07_experiment_intro',
    pageIndex: 7,
    pageType: 'HONEY_FLOW',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: [
      'transition_text_07_01',
      'character_image_07_01',
      'beaker_illustration_07_01',
    ],
  },
  {
    legacyPageId: 'honey_simulation_explore',
    standardPageId: 'page_08_simulation_explore',
    pageIndex: 8,
    pageType: 'HONEY_SIMULATION_ONLY',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['simulation_instruction_08_01'],
    experimentParams: {
      temperature: 'exp_param_temperature',
    },
    // D1 required_experiment_count (KB v2.3 §15, change science-inquiry-trace-contract-v2-3-d1-required-experiment):
    // honey page_08 requires at least 1 experiment execution before next-page submit.
    // Default 0 (allow skipping) preserved for banana and other modules.
    requiredExperimentCount: 1,
  },
  {
    legacyPageId: 'honey_analysis_1',
    standardPageId: 'page_09_experiment_question_1',
    pageIndex: 9,
    pageType: 'HONEY_SIMULATION_QUESTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['question_1_answer'],
    contentIds: ['simulation_instruction_09_01', 'question_09_01'],
    experimentParams: {
      temperature: 'exp_param_temperature',
    },
    questions: {
      Q5: {
        questionId: 'question_1',
        fieldId: 'question_1_answer',
        options: {
          A: 'option_a',
          B: 'option_b',
          C: 'option_c',
          D: 'option_d',
        },
      },
    },
  },
  {
    legacyPageId: 'honey_analysis_2',
    standardPageId: 'page_10_experiment_question_2',
    pageIndex: 10,
    pageType: 'HONEY_SIMULATION_QUESTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['question_2_answer'],
    contentIds: ['simulation_instruction_10_01', 'question_10_01'],
    experimentParams: {
      temperature: 'exp_param_temperature',
    },
    questions: {
      Q6: {
        questionId: 'question_2',
        fieldId: 'question_2_answer',
        options: {
          A: 'option_a',
          B: 'option_b',
          C: 'option_c',
          D: 'option_d',
          E: 'option_e',
        },
      },
    },
  },
  {
    legacyPageId: 'honey_analysis_3',
    standardPageId: 'page_11_experiment_question_3',
    pageIndex: 11,
    pageType: 'HONEY_SIMULATION_QUESTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['question_3_answer'],
    contentIds: ['simulation_instruction_11_01', 'question_11_01'],
    experimentParams: {
      temperature: 'exp_param_temperature',
    },
    questions: {
      Q7: {
        questionId: 'question_3',
        fieldId: 'question_3_answer',
        options: {
          A: 'option_a',
          B: 'option_b',
          C: 'option_c',
          D: 'option_d',
        },
      },
    },
  },
  {
    legacyPageId: 'honey_solution',
    standardPageId: 'page_12_solution_selection',
    pageIndex: 12,
    pageType: 'HONEY_CHART_PLAN_DECISION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['plan_table', 'reason_text'],
    fieldIds: ['chart_evidence_1', 'plan_table', 'reason_text'],
    contentIds: ['chart_evidence_12_01', 'solution_selection_instruction_12_01'],
  },
  {
    legacyPageId: 'honey_task_finish',
    standardPageId: 'page_13_task_finish',
    pageIndex: 13,
    pageType: 'HONEY_FLOW',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['task_finish_content_13_01'],
  },
];

export function getTracePageConfigByLegacyPageId(
  pageId: string
): TracePageConfig | undefined {
  return TRACE_PAGE_CONFIGS.find(config => config.legacyPageId === pageId);
}

export function getTracePageConfigByStandardPageId(
  pageId: string
): TracePageConfig | undefined {
  return TRACE_PAGE_CONFIGS.find(config => config.standardPageId === pageId);
}

export function isTraceStandardPage(pageId: string): boolean {
  return Boolean(
    getTracePageConfigByLegacyPageId(pageId) ?? getTracePageConfigByStandardPageId(pageId)
  );
}

export function getPageIdBySubPageNum(subPageNum: number): PageId {
  const config = PAGE_CONFIGS.find(item => item.subPageNum === subPageNum);
  return config?.pageId ?? PAGE_CONFIGS[0].pageId;
}

export function getSubPageNumByPageId(pageId: string): number {
  const config = PAGE_CONFIGS.find(item => item.pageId === pageId);
  return config?.subPageNum ?? 1;
}

export function getPageConfig(pageId: PageId): PageConfig | undefined {
  return PAGE_CONFIGS.find(item => item.pageId === pageId);
}

export function getAllPageIds(): PageId[] {
  return PAGE_CONFIGS.map(item => item.pageId);
}

export function getInitialPageId(subPageNum?: number): PageId {
  if (subPageNum === undefined || subPageNum <= 1) {
    return PAGE_CONFIGS[0].pageId;
  }

  const pageNum = Math.floor(subPageNum);
  const config = PAGE_CONFIGS.find(item => item.subPageNum === pageNum);
  return config?.pageId ?? PAGE_CONFIGS[PAGE_CONFIGS.length - 1].pageId;
}

export const formatAnswerValue = (questionId: string, rawValue: unknown): string => {
  if (rawValue == null) {
    return '';
  }

  const options = QUESTION_OPTIONS_MAP[questionId];

  if (!options) {
    return typeof rawValue === 'string' ? rawValue : String(rawValue);
  }

  const stringValue = typeof rawValue === 'string' ? rawValue : String(rawValue);
  let optionLabel: string | undefined = options[stringValue] ? stringValue : undefined;

  if (!optionLabel) {
    const matched = Object.entries(options).find(([, optionText]) => optionText === stringValue);
    if (matched) {
      optionLabel = matched[0];
    }
  }

  if (optionLabel) {
    return `${optionLabel}. ${options[optionLabel]}`;
  }

  return stringValue;
};

export const SUBMODULE_MAPPING_CONFIG: SubmoduleMappingConfig = {
  PAGE_CONFIGS: PAGE_CONFIGS.map(
    config =>
      ({
        pageId: config.pageId,
        subPageNum: config.subPageNum,
        title: PAGE_DESC_MAP[config.pageId] || config.pageId,
        questionKeys: PAGE_QUESTIONS[config.pageId] || [],
        type: config.type,
        navigationMode: config.navigationMode,
        stepIndex: config.stepIndex,
        pageDesc: config.pageDesc,
      }) as SharedPageConfig & {
        type: string;
        navigationMode: string;
        stepIndex: number;
        pageDesc: string;
      }
  ),
  PAGE_DESC_MAP,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  QUESTION_TEXT_MAP,
  ANSWER_KEY_TO_QUESTION,
  QUESTION_OPTIONS_MAP,
  getSubPageNumByPageId,
  getPageConfig: getPageConfig as (pageId: string) => SharedPageConfig | undefined,
  formatAnswer: formatAnswerValue,
};
