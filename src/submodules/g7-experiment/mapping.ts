import type { PageMapping } from '../../shared/utils/pageMapping.ts';
import {
  getTargetPageIdFromPageNum,
  getTotalPages,
  getPageNumFromPageId,
} from '../../shared/utils/pageMapping.ts';

/**
 * 7年级蒸馒头实验 - 页码映射
 * 将子页码映射到页面 ID
 */

/**
 * 页码映射表
 * 子页码（后端返回）=> 页面 ID（内部使用）
 * 使用共享工具时务必提供 default，确保越界/缺失回落到注意事项页
 */
export const PAGE_MAPPING: PageMapping = {
  default: 'Page_01_Precautions',
  '1': 'Page_01_Precautions', // 注意事项
  '2': 'Page_02_Introduction',
  '3': 'Page_03_Dialogue_Question',
  '4': 'Page_04_Material_Reading_Factor_Selection',
  '5': 'Page_10_Hypothesis_Focus',
  '6': 'Page_11_Solution_Design_Measurement_Ideas',
  '7': 'Page_12_Solution_Evaluation_Measurement_Critique',
  '8': 'Page_13_Transition_To_Simulation',
  '9': 'Page_14_Simulation_Intro_Exploration',
  '10': 'Page_15_Simulation_Question_1',
  '11': 'Page_16_Simulation_Question_2',
  '12': 'Page_17_Simulation_Question_3',
  // �?12 作为收�?�页（Page_18_Solution_Selection），不再单独呈现 P19 结束页
  '13': 'Page_18_Solution_Selection',
};

/**
 * 根据子页码获取初始页面 ID
 */
export function getInitialPage(subPageNum: string): string {
  // C7R3：'14' 为旧链路兼容旧进度条目（旧 pageNumToPageId '14' →
  // Page_18_Solution_Selection，回落到内容页而非结束视图）——恢复语义
  // 与旧实际行为一致
  if (subPageNum === '14') {
    return 'Page_18_Solution_Selection';
  }
  return getTargetPageIdFromPageNum(subPageNum, PAGE_MAPPING);
}

/**
 * 获取总步数
 */
export function getTotalSteps(): number {
  return 12;
}

/**
 * 获取导航模式
 * - 注意事项页（Page_01_Precautions）为导航隐藏模式 hidden
 * - 其他页面均为 experiment 模式
 */
export function getNavigationMode(pageId: string): 'experiment' | 'questionnaire' | 'hidden' {
  if (pageId === 'Page_01_Precautions') {
    return 'hidden';
  }
  return 'experiment';
}

/**
 * 获取默认计时器配置
 */
export function getDefaultTimers(): { task?: number; questionnaire?: number } {
  return {
    task: 40 * 60, // 40分钟
  };
}

/**
 * 根据页面ID获取对应的子页码
 */
export function getPageNumByPageId(pageId: string | null | undefined): string | null {
  if (!pageId) {
    return null;
  }
  // 映射压缩：将末尾两页收敛为总步数 12，避免出现第13页的结束视图
  if (pageId === 'Page_18_Solution_Selection') {
    return '12';
  }
  if (pageId === 'Page_17_Simulation_Question_3') {
    return '11';
  }
  const resolved = getPageNumFromPageId(pageId, PAGE_MAPPING);
  if (!resolved) return null;
  const parsed = parseInt(resolved, 10);
  return String(Math.min(parsed, 12));
}

// =============================================================================
// HCI-CP-07 Standard 迁移新增导出（蒸馒头完整任务迁入声明式组装）。
// 上述既有导出（PAGE_MAPPING/getInitialPage/getTotalSteps/getNavigationMode/
// getDefaultTimers/getPageNumByPageId）保持不变：13 个映射页、12 个显示
// 步骤与末尾压缩规则（Page_18 → pageNum 12、P19 结束视图不呈现）是既有契约。
// =============================================================================

import type { SubmoduleMappingConfig } from '@shared/services/submission/submoduleAdapter';

export type PageId =
  | 'Page_01_Precautions'
  | 'Page_02_Introduction'
  | 'Page_03_Dialogue_Question'
  | 'Page_04_Material_Reading_Factor_Selection'
  | 'Page_10_Hypothesis_Focus'
  | 'Page_11_Solution_Design_Measurement_Ideas'
  | 'Page_12_Solution_Evaluation_Measurement_Critique'
  | 'Page_13_Transition_To_Simulation'
  | 'Page_14_Simulation_Intro_Exploration'
  | 'Page_15_Simulation_Question_1'
  | 'Page_16_Simulation_Question_2'
  | 'Page_17_Simulation_Question_3'
  | 'Page_18_Solution_Selection';

export interface PageConfig {
  subPageNum: number;
  pageId: PageId;
  type: 'notice' | 'experiment';
  navigationMode: 'hidden' | 'experiment';
  stepIndex: number;
  pageDesc: string;
}

/**
 * 13 个映射页配置（subPageNum 与 PAGE_MAPPING 键一致：注意事项 1 +
 * 12 个流程页 2..13）。提交页码（复合页码第二段）取 subPageNum——
 * 与旧 Grade7Wrapper 从 pageInfoMapping.number 派生的提交页码一致
 * （Page_18 提交页码为 13；导航显示与 Flow 进度另由 12 步压缩规则
 * 承担：totalSteps=12、getPageNumByPageId(Page_18)='12'）。
 */
export const PAGE_CONFIGS: PageConfig[] = [
  { subPageNum: 1, pageId: 'Page_01_Precautions', type: 'notice', navigationMode: 'hidden', stepIndex: 0, pageDesc: '注意事项' },
  { subPageNum: 2, pageId: 'Page_02_Introduction', type: 'experiment', navigationMode: 'experiment', stepIndex: 1, pageDesc: '第一题' },
  { subPageNum: 3, pageId: 'Page_03_Dialogue_Question', type: 'experiment', navigationMode: 'experiment', stepIndex: 2, pageDesc: '第二题' },
  { subPageNum: 4, pageId: 'Page_04_Material_Reading_Factor_Selection', type: 'experiment', navigationMode: 'experiment', stepIndex: 3, pageDesc: '第三题' },
  { subPageNum: 5, pageId: 'Page_10_Hypothesis_Focus', type: 'experiment', navigationMode: 'experiment', stepIndex: 4, pageDesc: '第四题' },
  { subPageNum: 6, pageId: 'Page_11_Solution_Design_Measurement_Ideas', type: 'experiment', navigationMode: 'experiment', stepIndex: 5, pageDesc: '第五题' },
  { subPageNum: 7, pageId: 'Page_12_Solution_Evaluation_Measurement_Critique', type: 'experiment', navigationMode: 'experiment', stepIndex: 6, pageDesc: '第六题' },
  { subPageNum: 8, pageId: 'Page_13_Transition_To_Simulation', type: 'experiment', navigationMode: 'experiment', stepIndex: 7, pageDesc: '第七题' },
  { subPageNum: 9, pageId: 'Page_14_Simulation_Intro_Exploration', type: 'experiment', navigationMode: 'experiment', stepIndex: 8, pageDesc: '第八题' },
  { subPageNum: 10, pageId: 'Page_15_Simulation_Question_1', type: 'experiment', navigationMode: 'experiment', stepIndex: 9, pageDesc: '第九题' },
  { subPageNum: 11, pageId: 'Page_16_Simulation_Question_2', type: 'experiment', navigationMode: 'experiment', stepIndex: 10, pageDesc: '第十题' },
  { subPageNum: 12, pageId: 'Page_17_Simulation_Question_3', type: 'experiment', navigationMode: 'experiment', stepIndex: 11, pageDesc: '第十一题' },
  { subPageNum: 13, pageId: 'Page_18_Solution_Selection', type: 'experiment', navigationMode: 'experiment', stepIndex: 12, pageDesc: '第十二题' },
];

export type TraceLifecycleMode = 'l2-trace';

export interface TracePageConfig {
  legacyPageId: PageId;
  standardPageId: string;
  pageIndex: number;
  pageType: string;
  lifecycleMode: TraceLifecycleMode;
  requiredFields: string[];
  contentIds: string[];
  /** D1 自由实验页必做实验次数（KB v2.3 §15；蒸馒头 Page_14 必做 1 次） */
  requiredExperimentCount?: number;
}

/**
 * 12 个流程页的 L2 trace 配置（注意事项页为 legacy 计时器/复选框页，
 * 无 L2 logger）。standardPageId 对齐 KB canonical 13 页族；蒸馒头
 * 拓扑差异：page_12_solution_selection 是末页兼任务出口（提交成功即
 * Flow 999），没有独立的 task_finish 页——不得按 banana/honey 的
 * 14 页拓扑补一个纯完成页。
 */
export const TRACE_PAGE_CONFIGS: TracePageConfig[] = [
  {
    legacyPageId: 'Page_02_Introduction',
    standardPageId: 'page_01_intro',
    pageIndex: 1,
    pageType: 'BUN_FLOW',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['intro_content_bun'],
  },
  {
    legacyPageId: 'Page_03_Dialogue_Question',
    standardPageId: 'page_02_question_generation',
    pageIndex: 2,
    pageType: 'BUN_TEXT_SINGLE',
    lifecycleMode: 'l2-trace',
    requiredFields: ['input_question_1'],
    contentIds: ['chat_dialogue_bun', 'question_02_01'],
  },
  {
    legacyPageId: 'Page_04_Material_Reading_Factor_Selection',
    standardPageId: 'page_03_factor_selection',
    pageIndex: 3,
    pageType: 'BUN_INFO_SELECTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['factor_selection'],
    contentIds: [
      'reading_instruction_bun',
      'resource_card_process',
      'resource_card_principle',
      'resource_card_techniques',
      'resource_card_discussion',
      'resource_card_yeast_dosage',
    ],
  },
  {
    legacyPageId: 'Page_10_Hypothesis_Focus',
    standardPageId: 'page_04_transition',
    pageIndex: 4,
    pageType: 'BUN_FLOW',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: [
      'hypothesis_narrative_bun',
      'hypothesis_card_mama',
      'hypothesis_card_xiaoming',
      'hypothesis_closing_bun',
    ],
  },
  {
    legacyPageId: 'Page_11_Solution_Design_Measurement_Ideas',
    standardPageId: 'page_05_plan_generation',
    pageIndex: 5,
    pageType: 'BUN_TEXT_MULTI_PARALLEL',
    lifecycleMode: 'l2-trace',
    requiredFields: ['input_idea_1', 'input_idea_2', 'input_idea_3'],
    contentIds: ['design_instruction_bun'],
  },
  {
    legacyPageId: 'Page_12_Solution_Evaluation_Measurement_Critique',
    standardPageId: 'page_06_method_evaluation',
    pageIndex: 6,
    pageType: 'BUN_TEXT_MATRIX_EVALUATION',
    lifecycleMode: 'l2-trace',
    requiredFields: [
      'method_1_advantage',
      'method_1_disadvantage',
      'method_2_advantage',
      'method_2_disadvantage',
      'method_3_advantage',
      'method_3_disadvantage',
    ],
    contentIds: [
      'evaluation_instruction_bun',
      'method_card_marking',
      'method_card_water_displacement',
      'method_card_beaker',
    ],
  },
  {
    legacyPageId: 'Page_13_Transition_To_Simulation',
    standardPageId: 'page_07_experiment_intro',
    pageIndex: 7,
    pageType: 'BUN_FLOW',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['experiment_intro_bubble_bun', 'experiment_intro_narrative_bun'],
  },
  {
    legacyPageId: 'Page_14_Simulation_Intro_Exploration',
    standardPageId: 'page_08_simulation_explore',
    pageIndex: 8,
    pageType: 'BUN_SIMULATION_ONLY',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['simulation_steps_bun', 'simulation_operation_guide_bun'],
    requiredExperimentCount: 1,
  },
  {
    legacyPageId: 'Page_15_Simulation_Question_1',
    standardPageId: 'page_09_experiment_question_1',
    pageIndex: 9,
    pageType: 'BUN_SIMULATION_QUESTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['question_1'],
    contentIds: ['question_09_01'],
  },
  {
    legacyPageId: 'Page_16_Simulation_Question_2',
    standardPageId: 'page_10_experiment_question_2',
    pageIndex: 10,
    pageType: 'BUN_SIMULATION_QUESTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['question_2'],
    contentIds: ['question_10_01'],
  },
  {
    legacyPageId: 'Page_17_Simulation_Question_3',
    standardPageId: 'page_11_experiment_question_3',
    pageIndex: 11,
    pageType: 'BUN_SIMULATION_QUESTION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['question_3'],
    contentIds: ['question_11_01'],
  },
  {
    legacyPageId: 'Page_18_Solution_Selection',
    standardPageId: 'page_12_solution_selection',
    pageIndex: 12,
    pageType: 'BUN_CHART_PLAN_DECISION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['solution_combinations', 'best_solutions', 'solution_reason'],
    contentIds: ['solution_instruction_bun', 'plan_table_instruction_bun', 'solution_chart_bun'],
  },
];

export function getTracePageConfigByLegacyPageId(pageId: string): TracePageConfig | undefined {
  return TRACE_PAGE_CONFIGS.find(config => config.legacyPageId === pageId);
}

export function getTracePageConfigByStandardPageId(standardPageId: string): TracePageConfig | undefined {
  return TRACE_PAGE_CONFIGS.find(config => config.standardPageId === standardPageId);
}

export function isTraceStandardPage(pageId: string): boolean {
  return TRACE_PAGE_CONFIGS.some(config => config.standardPageId === pageId);
}

export function getPageConfig(pageId: string): PageConfig | undefined {
  return PAGE_CONFIGS.find(item => item.pageId === pageId);
}

export function getSubPageNumByPageId(pageId: string): number {
  const config = getPageConfig(pageId);
  return config?.subPageNum ?? 1;
}

export function getPageIdBySubPageNum(subPageNum: number): PageId {
  const config = PAGE_CONFIGS.find(item => item.subPageNum === subPageNum);
  return config?.pageId ?? PAGE_CONFIGS[0].pageId;
}

export function getAllPageIds(): PageId[] {
  return PAGE_CONFIGS.map(item => item.pageId);
}

export const PAGE_DESC_MAP: Record<PageId, string> = PAGE_CONFIGS.reduce(
  (acc, config) => {
    acc[config.pageId] = config.pageDesc;
    return acc;
  },
  {} as Record<PageId, string>
);

/**
 * 答案配置（answerList 语义等价的唯一源）：
 * PAGE_QUESTIONS/ANSWER_KEY_TO_QUESTION/QUESTION_CODE_MAP/QUESTION_TEXT_MAP
 * 与旧 src/modules/grade-7/mapping.ts 的对应表逐条一致（题号编码 1-28、
 * 题干文本原样）——collectAnswers 命中页（01/04/14/15/16/17）产生与
 * 迁移前相同的 code/targetElement；未命中页（03/11/12/18 的页面提交键
 * 不在 PAGE_QUESTIONS）走原样 fallback（collectAnswersFromConfig 空输出
 * 时按页面 collectAnswer 键原样输出，code=index+1），与旧
 * normalizeAnswersForSubmission 的整页二选一语义一致。
 */
export const PAGE_QUESTIONS: Record<PageId, string[]> = {
  Page_01_Precautions: ['确认：已阅读并同意注意事项？', 'reading_duration'],
  Page_02_Introduction: [],
  Page_03_Dialogue_Question: ['scientific_question'],
  Page_04_Material_Reading_Factor_Selection: [
    '影响因素选择:发酵时长',
    '影响因素选择:酵母用量',
    '影响因素选择:发酵温度',
    '影响因素选择:白糖用量',
    '影响因素选择:揉面力度',
    '影响因素选择:食用油用量',
  ],
  Page_10_Hypothesis_Focus: [],
  Page_11_Solution_Design_Measurement_Ideas: [
    'measurement_idea_1',
    'measurement_idea_2',
    'measurement_idea_3',
  ],
  Page_12_Solution_Evaluation_Measurement_Critique: [
    'measurement_method_1_advantage',
    'measurement_method_1_disadvantage',
    'measurement_method_2_advantage',
    'measurement_method_2_disadvantage',
    'measurement_method_3_advantage',
    'measurement_method_3_disadvantage',
  ],
  Page_13_Transition_To_Simulation: [],
  Page_14_Simulation_Intro_Exploration: ['模拟发酵时长选择'],
  Page_15_Simulation_Question_1: ['发酵3小时后体积最大的温度', '模拟发酵时长选择_Q1'],
  Page_16_Simulation_Question_2: ['35°C时发酵到95ml所需时间', '模拟发酵时长选择_Q2'],
  Page_17_Simulation_Question_3: ['发酵缓慢的温度', '模拟发酵时长选择_Q3'],
  Page_18_Solution_Selection: ['solution_combinations', 'best_solutions', 'solution_reason'],
};

export const QUESTION_CODE_MAP: Record<string, number> = {
  Q1_precautions_ack: 1,
  Q1_reading_duration: 2,
  Q2_scientific_question: 3,
  Q3_factor_time: 4,
  Q3_factor_yeast: 5,
  Q3_factor_temp: 6,
  Q3_factor_sugar: 7,
  Q3_factor_kneading: 8,
  Q3_factor_oil: 9,
  Q4_measurement_idea_1: 10,
  Q4_measurement_idea_2: 11,
  Q4_measurement_idea_3: 12,
  Q5_method1_advantage: 13,
  Q5_method1_disadvantage: 14,
  Q5_method2_advantage: 15,
  Q5_method2_disadvantage: 16,
  Q5_method3_advantage: 17,
  Q5_method3_disadvantage: 18,
  Q6_sim_intro_duration: 19,
  Q7_sim_q1_temperature: 20,
  Q7_sim_q1_duration: 21,
  Q8_sim_q2_time: 22,
  Q8_sim_q2_duration: 23,
  Q9_sim_q3_temperature: 24,
  Q9_sim_q3_duration: 25,
  Q10_solution_combinations: 26,
  Q10_solution_best: 27,
  Q10_solution_reason: 28,
};

export const ANSWER_KEY_TO_QUESTION: Record<string, string> = {
  '确认：已阅读并同意注意事项？': 'Q1_precautions_ack',
  reading_duration: 'Q1_reading_duration',
  scientific_question: 'Q2_scientific_question',
  '影响因素选择:发酵时长': 'Q3_factor_time',
  '影响因素选择:酵母用量': 'Q3_factor_yeast',
  '影响因素选择:发酵温度': 'Q3_factor_temp',
  '影响因素选择:白糖用量': 'Q3_factor_sugar',
  '影响因素选择:揉面力度': 'Q3_factor_kneading',
  '影响因素选择:食用油用量': 'Q3_factor_oil',
  measurement_idea_1: 'Q4_measurement_idea_1',
  measurement_idea_2: 'Q4_measurement_idea_2',
  measurement_idea_3: 'Q4_measurement_idea_3',
  measurement_method_1_advantage: 'Q5_method1_advantage',
  measurement_method_1_disadvantage: 'Q5_method1_disadvantage',
  measurement_method_2_advantage: 'Q5_method2_advantage',
  measurement_method_2_disadvantage: 'Q5_method2_disadvantage',
  measurement_method_3_advantage: 'Q5_method3_advantage',
  measurement_method_3_disadvantage: 'Q5_method3_disadvantage',
  模拟发酵时长选择: 'Q6_sim_intro_duration',
  发酵3小时后体积最大的温度: 'Q7_sim_q1_temperature',
  模拟发酵时长选择_Q1: 'Q7_sim_q1_duration',
  '35°C时发酵到95ml所需时间': 'Q8_sim_q2_time',
  模拟发酵时长选择_Q2: 'Q8_sim_q2_duration',
  发酵缓慢的温度: 'Q9_sim_q3_temperature',
  模拟发酵时长选择_Q3: 'Q9_sim_q3_duration',
  solution_combinations: 'Q10_solution_combinations',
  best_solutions: 'Q10_solution_best',
  solution_reason: 'Q10_solution_reason',
};

export const QUESTION_TEXT_MAP: Record<string, string> = {
  Q1_precautions_ack: '确认：已阅读并同意注意事项？',
  Q1_reading_duration: '阅读注意事项所用时长（秒）',
  Q2_scientific_question: '根据左侧对话，请写出接下来小明要探究的科学问题？',
  Q3_factor_time: '面团过度发酵可能与哪些因素有关？选项：发酵时长',
  Q3_factor_yeast: '面团过度发酵可能与哪些因素有关？选项：酵母用量',
  Q3_factor_temp: '面团过度发酵可能与哪些因素有关？选项：发酵温度',
  Q3_factor_sugar: '面团过度发酵可能与哪些因素有关？选项：白糖用量',
  Q3_factor_kneading: '面团过度发酵可能与哪些因素有关？选项：揉面力度',
  Q3_factor_oil: '面团过度发酵可能与哪些因素有关？选项：食用油用量',
  Q4_measurement_idea_1: '测量面团发酵后体积的方法构思1',
  Q4_measurement_idea_2: '测量面团发酵后体积的方法构思2',
  Q4_measurement_idea_3: '测量面团发酵后体积的方法构思3',
  Q5_method1_advantage: '方法一（标记法）的优点',
  Q5_method1_disadvantage: '方法一（标记法）的缺点',
  Q5_method2_advantage: '方法二（排水法）的优点',
  Q5_method2_disadvantage: '方法二（排水法）的缺点',
  Q5_method3_advantage: '方法三（烧杯法）的优点',
  Q5_method3_disadvantage: '方法三（烧杯法）的缺点',
  Q6_sim_intro_duration: '模拟实验体验中选择的发酵时长',
  Q7_sim_q1_temperature: '问题1：发酵3小时后体积最大对应的温度',
  Q7_sim_q1_duration: '问题1：提交时的发酵时长选择',
  Q8_sim_q2_time: '问题2：35°C 时发酵到 95ml 需要的时间',
  Q8_sim_q2_duration: '问题2：提交时的发酵时长选择',
  Q9_sim_q3_temperature: '问题3：发酵持续但缓慢的温度',
  Q9_sim_q3_duration: '问题3：提交时的发酵时长选择',
  Q10_solution_combinations: '面团膨胀到1.5倍时的温度-时间组合',
  Q10_solution_best: '标记的最优温度-时间组合',
  Q10_solution_reason: '选择最佳组合的理由',
};

const formatAnswerValue = (value: unknown): string => {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

export const SUBMODULE_MAPPING_CONFIG: SubmoduleMappingConfig = {
  PAGE_CONFIGS: PAGE_CONFIGS.map(config => ({
    pageId: config.pageId,
    title: config.pageDesc,
    subPageNum: config.subPageNum,
    questionKeys: PAGE_QUESTIONS[config.pageId] || [],
    isExperimentPage: true,
  })),
  PAGE_DESC_MAP,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  QUESTION_TEXT_MAP,
  ANSWER_KEY_TO_QUESTION,
  getSubPageNumByPageId,
  getPageConfig,
  formatAnswer: (_questionId: string, rawValue: unknown) => formatAnswerValue(rawValue),
};
