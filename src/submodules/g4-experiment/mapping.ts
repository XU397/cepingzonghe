import type { SubmoduleMappingConfig } from '@shared/services/submission/submoduleAdapter';
import {
  routeMileageFieldId,
  pricingCalcFieldId,
  pricingTotalFieldId,
} from '@shared/assembly/types';
import { getDeclarationPage } from './declaration';
import factorOptions from './constants/factorOptions';
import {
  DEFAULT_PAGE_ID,
  EXPERIMENT_DURATION_SECONDS,
  MAX_PAGE,
  MIN_PAGE,
  PAGE_CONFIG_MAP,
  PAGE_ID_MAP,
  VISIBLE_PAGE_COUNT,
  PAGE_CONFIGS,
} from './constants/pageConfig';

export type NavigationMode = 'hidden' | 'experiment';
export type PageId =
  | 'notices'
  | 'scenario-intro'
  | 'problem-identification'
  | 'factor-analysis'
  | 'route-analysis'
  | 'station-recommendation'
  | 'timeline-planning-tutorial'
  | 'user-solution-design'
  | 'plan-optimization'
  | 'ticket-filter'
  | 'ticket-pricing'
  | 'task-completion';

type LocalPageConfig = {
  pageId: PageId;
  subPageNum: number;
  mode: NavigationMode;
  description: string;
};

const PAGE_CONFIGS_TYPED = PAGE_CONFIGS as LocalPageConfig[];
const PAGE_CONFIG_MAP_TYPED = PAGE_CONFIG_MAP as Record<number, LocalPageConfig | undefined>;
const PAGE_ID_MAP_TYPED = PAGE_ID_MAP as Record<string, LocalPageConfig | undefined>;

// ========================================
// Question Mapping (FR-071)
// ========================================

/**
 * 问题编号映射：问题标识符 → 数字编号
 */
export const QUESTION_CODE_MAP: Record<string, number> = {
  Q1: 1, // 问题识别
  Q2: 2, // 因素分析
  Q3a: 3, // 路线1总时长
  Q3b: 4, // 路线5总时长
  Q4a: 5, // 推荐出发站
  Q4b: 6, // 推荐理由
  Q5a: 7, // 方案一
  Q5b: 8, // 方案二
  Q6a: 9, // 方案是否最优
  Q6b: 10, // 改进方案
  Q7: 11, // 选中车次
  Q8a: 12, // 推荐车次
  Q8b: 13, // 推荐理由
  Q8c: 14, // 计算过程
  Q8d: 15, // 总票价
};

/**
 * 问题文本映射：问题标识符 → 完整问题描述
 */
export const QUESTION_TEXT_MAP: Record<string, string> = {
  Q1: '问题1：根据对话，请写出小明接下来要探究的科学问题。',
  Q2: '问题2：购买火车票时需要考虑哪些因素？（可多选）',
  Q3a: '问题3a：请填写路线1的总路程（单位：千米）。',
  Q3b: '问题3b：请填写路线5的总路程（单位：千米）。',
  Q4a: '问题4a：根据路线信息，你推荐小明从哪个车站出发？',
  Q4b: '问题4b：请说明你推荐该出发站的理由。',
  Q5a: '问题5a：请给出方案一的任务安排及总用时。',
  Q5b: '问题5b：请给出方案二的任务安排及总用时。',
  Q6a: '问题6a：小明的方案是否为用时最短方案？',
  Q6b: '问题6b：若不是最优方案，请给出你的改进方案。',
  Q7: '问题7：请筛选并填写符合妈妈要求的车次。',
  Q8a: '问题8a：请推荐一个最合适的车次。',
  Q8b: '问题8b：请说明你推荐该车次的理由。',
  Q8c: '问题8c：请填写三人总票价的计算过程。',
  Q8d: '问题8d：请填写三人总票价（单位：元）。',
};

export const QUESTION_OPTIONS_MAP: Record<string, Record<string, string>> = {
  // Q2/Q4a/Q6a/Q7/Q8a 的选项标签从任务声明同源派生（HCI-CP-08 C8R2 先例，
  // HCI-CP-09 扩展 Q6a，HCI-CP-10 扩展 Q7/Q8a——页 10/11 迁移后筛选条目
  // 材料入声明）：声明条目标签变化时 DOM、事件 metadata 与最终答案格式化
  // 一致变化，不静默分叉；见 getQuestionOptions——本静态表不再维护标签副本。
};

export const INTERNAL_TO_STANDARD_KEY: Record<string, string> = {
  problemAnswer: '问题输入框',
  selectedFactors: '选中因素',
  route1: 'route1_total',
  route5: 'route5_total',
  selectedStation: '推荐出发站',
  stationReason: '推荐理由_站点',
  solution1: '方案一',
  solution2: '方案二',
  isOptimal: '方案最优',
  improvedSolution: '改进方案',
  selectedTrains: '选中车次',
  recommendedTrain: '推荐车次',
  recommendReason: '推荐理由',
  calculationProcess: '计算过程',
  totalPrice: '总票价',
};

/**
 * 答案键名 → 问题标识符映射
 */
export const ANSWER_KEY_TO_QUESTION: Record<string, string> = {
  问题输入框: 'Q1',
  选中因素: 'Q2',
  route1_total: 'Q3a',
  route5_total: 'Q3b',
  推荐出发站: 'Q4a',
  推荐理由_站点: 'Q4b',
  方案一: 'Q5a',
  方案二: 'Q5b',
  方案最优: 'Q6a',
  改进方案: 'Q6b',
  选中车次: 'Q7',
  推荐车次: 'Q8a',
  推荐理由: 'Q8b',
  计算过程: 'Q8c',
  总票价: 'Q8d',
};

/**
 * 页面描述映射
 */
export const PAGE_DESC_MAP: Record<string, string> = {
  notices: '注意事项',
  'scenario-intro': '情景导入',
  'problem-identification': '问题识别',
  'factor-analysis': '因素分析',
  'route-analysis': '路线分析',
  'station-recommendation': '出发站推荐',
  'timeline-planning-tutorial': '时间规划演示',
  'user-solution-design': '方案设计',
  'plan-optimization': '方案优化',
  'ticket-filter': '车次筛选',
  'ticket-pricing': '票价计算',
  'task-completion': '完成页',
};

/**
 * 每个页面包含的问题键
 */
export const PAGE_QUESTIONS: Record<PageId, string[]> = {
  notices: [],
  'scenario-intro': [],
  'problem-identification': ['问题输入框'],
  'factor-analysis': ['选中因素'],
  'route-analysis': ['route1_total', 'route5_total'],
  'station-recommendation': ['推荐出发站', '推荐理由_站点'],
  'timeline-planning-tutorial': [],
  'user-solution-design': ['方案一', '方案二'],
  'plan-optimization': ['方案最优', '改进方案'],
  'ticket-filter': ['选中车次'],
  'ticket-pricing': ['推荐车次', '推荐理由', '计算过程', '总票价'],
  'task-completion': [],
};

const SUBMISSION_PAGE_CONFIGS = PAGE_CONFIGS_TYPED.map(config => ({
  pageId: config.pageId,
  subPageNum: config.subPageNum,
  title: PAGE_DESC_MAP[config.pageId] || config.description,
  questionKeys: PAGE_QUESTIONS[config.pageId] || [],
  mode: config.mode,
  description: config.description,
}));

const formatSingleOptionValue = (options: Record<string, string>, raw: string): string => {
  if (['A', 'B', 'C', 'D', 'E', 'F'].includes(raw) && options[raw]) {
    return `${raw}. ${options[raw]}`;
  }

  if (options[raw]) {
    const optionText = options[raw];
    const optionLabel = Object.entries(options).find(
      ([key, value]) => key.length === 1 && value === optionText
    )?.[0];

    if (optionLabel) {
      return `${optionLabel}. ${optionText}`;
    }

    return optionText;
  }

  const matched = Object.entries(options).find(([, value]) => value === raw)?.[0];
  if (matched && matched.length === 1) {
    return `${matched}. ${raw}`;
  }

  return raw;
};

/**
 * 问题选项映射获取（HCI-CP-08 C8R2，HCI-CP-09 扩展 Q6a，HCI-CP-10 扩展
 * Q7/Q8a）：
 * - Q2/Q4a/Q6a/Q7/Q8a（迁移页答案格式化）从任务声明同源派生（调用时
 *   读取——字母键按声明选项/条目顺序生成，业务值键同步登记），声明
 *   标签变化时最终答案的 'A. xxx' 形态一致变化；
 * - 其余问题沿用静态表。
 */
const getQuestionOptions = (questionId: string): Record<string, string> | undefined => {
  if (questionId === 'Q2' || questionId === 'Q4a' || questionId === 'Q6a') {
    const target =
      questionId === 'Q2'
        ? { pageId: 'factor-analysis', instanceId: 'inst_factor_selection' }
        : questionId === 'Q4a'
          ? { pageId: 'station-recommendation', instanceId: 'inst_station_selection' }
          : { pageId: 'plan-optimization', instanceId: 'inst_plan_optimal' };
    const options =
      getDeclarationPage(target.pageId)?.instances.find(
        instance => instance.instanceId === target.instanceId
      )?.options ?? [];
    const derived: Record<string, string> = {};
    options.forEach((option, index) => {
      const letter = String.fromCharCode(65 + index);
      derived[letter] = option.label;
      derived[option.label] = option.label;
      if (questionId === 'Q2') {
        // Q2 的答案值是 factor 业务 id（state.selectedFactors 旧形态）——
        // 业务 id 键按 factorOptions 常量序与声明选项序对齐登记
        const factorId = factorOptions[index]?.id;
        if (factorId) {
          derived[factorId] = option.label;
        }
      }
    });
    if (questionId === 'Q6a') {
      // HCI-CP-09 修复轮 F3：Q6a 的答案值域固定业务值（是/否）按选项序
      // （首项=是）映射到声明当前标签——即使提交源仍携带业务值，格式化
      // 也解析到声明标签（声明变异 → 提交值随变，不再静默分叉）
      derived['是'] = options[0]?.label ?? '是';
      derived['否'] = options[1]?.label ?? '否';
    }
    return derived;
  }
  // HCI-CP-10：Q7（页 10 多选筛选）/Q8a（页 11 推荐车次单选）从声明
  // 筛选实例条目同源派生——itemId=车次号（与旧答案值同源），字母键按
  // 条目序生成（A=C769..E=D163 / A=D175,B=C751，与旧静态表一致），
  // 车次号键登记为业务值键（'D175' → 'B. D175' 格式化）
  if (questionId === 'Q7' || questionId === 'Q8a') {
    const instanceId =
      questionId === 'Q7' ? 'inst_page10_filter' : 'inst_page11_filter';
    const items =
      getDeclarationPage(questionId === 'Q7' ? 'ticket-filter' : 'ticket-pricing')
        ?.instances.find(instance => instance.instanceId === instanceId)?.filter?.items ?? [];
    const derived: Record<string, string> = {};
    items.forEach((item, index) => {
      const letter = String.fromCharCode(65 + index);
      derived[letter] = item.displayName;
      derived[item.itemId] = item.displayName;
    });
    return derived;
  }
  return QUESTION_OPTIONS_MAP[questionId];
};

/**
 * Q6a 是否最优的提交源业务值（HCI-CP-09 修复轮 F3）：从声明
 * inst_plan_optimal 选项同源派生（首项=是/次项=否的选项序语义与适配层
 * deriveOptimalMaps 一致）——Component 的 derivedAnswerSource 消费，
 * 声明标签变异时提交值随变，不再固定「是/否」字面量。
 * 回退值仅在声明异常缺失时兜底（正常运行不可达——声明经
 * validateTaskDeclaration 校验）。
 */
export const getPlanOptimalAnswerValue = (isOptimal: boolean): string => {
  const options =
    getDeclarationPage('plan-optimization')?.instances.find(
      instance => instance.instanceId === 'inst_plan_optimal'
    )?.options ?? [];
  const label = isOptimal ? options[0]?.label : options[1]?.label;
  return typeof label === 'string' && label.length > 0 ? label : isOptimal ? '是' : '否';
};

const formatAnswerValue = (questionId: string, value: unknown): string => {
  if (value === null || value === undefined || value === '') return '';

  const options = getQuestionOptions(questionId);
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    if (!options) return value.join(', ');
    return value
      .map(item => formatSingleOptionValue(options, String(item)))
      .filter(Boolean)
      .join(', ');
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  const stringValue = String(value).trim();
  if (!stringValue) return '';

  if (!options) {
    return stringValue;
  }

  return formatSingleOptionValue(options, stringValue);
};

/**
 * 子模块映射配置（供 submoduleAdapter 使用）
 */
export const SUBMODULE_MAPPING_CONFIG: SubmoduleMappingConfig = {
  PAGE_CONFIGS: SUBMISSION_PAGE_CONFIGS,
  PAGE_DESC_MAP,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  QUESTION_TEXT_MAP,
  ANSWER_KEY_TO_QUESTION,
  QUESTION_OPTIONS_MAP,
  INTERNAL_TO_STANDARD_KEY,
  getSubPageNumByPageId,
  getPageConfig: pageId => SUBMISSION_PAGE_CONFIGS.find(config => config.pageId === pageId),
  formatAnswer: formatAnswerValue,
};

/**
 * 验证映射配置的完整性 (FR-077)
 */
export function validateMappingConfig(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 检查 QUESTION_CODE_MAP 的值是否唯一
  const codes = Object.values(QUESTION_CODE_MAP);
  const uniqueCodes = new Set(codes);
  if (codes.length !== uniqueCodes.size) {
    errors.push('QUESTION_CODE_MAP contains duplicate codes');
  }

  // 检查 QUESTION_TEXT_MAP 是否覆盖所有 QUESTION_CODE_MAP 的键
  for (const key of Object.keys(QUESTION_CODE_MAP)) {
    if (!QUESTION_TEXT_MAP[key]) {
      errors.push(`QUESTION_TEXT_MAP missing key: ${key}`);
    }
  }

  // 检查 ANSWER_KEY_TO_QUESTION 的值是否都在 QUESTION_CODE_MAP 中
  for (const [answerKey, questionId] of Object.entries(ANSWER_KEY_TO_QUESTION)) {
    if (!QUESTION_CODE_MAP[questionId]) {
      errors.push(
        `ANSWER_KEY_TO_QUESTION: "${answerKey}" maps to unknown question "${questionId}"`
      );
    }
  }

  // 检查 PAGE_DESC_MAP 是否覆盖所有页面
  for (const pageId of Object.keys(PAGE_ID_MAP_TYPED)) {
    if (!PAGE_DESC_MAP[pageId]) {
      errors.push(`PAGE_DESC_MAP missing page: ${pageId}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function getInitialPage(subPageNum: string): string {
  const parsed = parseInt(subPageNum, 10);
  if (Number.isNaN(parsed)) {
    console.warn(
      `[g4-experiment] Invalid subPageNum "${subPageNum}", falling back to default page`
    );
    return DEFAULT_PAGE_ID;
  }
  if (parsed < MIN_PAGE || parsed > MAX_PAGE) {
    console.warn(
      `[g4-experiment] subPageNum ${parsed} out of range [${MIN_PAGE}, ${MAX_PAGE}], falling back to default page`
    );
    return DEFAULT_PAGE_ID;
  }
  const pageId = PAGE_CONFIG_MAP_TYPED[parsed]?.pageId;
  if (!pageId) {
    console.warn(
      `[g4-experiment] No page config for subPageNum ${parsed}, falling back to default page`
    );
    return DEFAULT_PAGE_ID;
  }
  return pageId;
}

export function getTotalSteps(): number {
  return VISIBLE_PAGE_COUNT;
}

export function getNavigationMode(pageId: string): NavigationMode {
  const entry = PAGE_ID_MAP_TYPED[pageId];
  if (!entry) {
    return 'experiment';
  }
  return entry.mode === 'hidden' ? 'hidden' : 'experiment';
}

export function getSubPageNumByPageId(pageId: string | null | undefined): number {
  if (!pageId) {
    return MIN_PAGE;
  }
  const entry = PAGE_ID_MAP_TYPED[pageId];
  if (!entry) {
    return MIN_PAGE;
  }
  return entry.subPageNum;
}

/**
 * 返回当前页面对应的可见步骤索引（用于左侧导航高亮）。
 * - hidden 页面返回 0
 * - experiment 页面从 1 开始递增
 */
export function getStepIndex(pageId: string | null | undefined): number {
  if (!pageId) {
    return 0;
  }
  const entry = PAGE_ID_MAP_TYPED[pageId];
  if (!entry || entry.mode === 'hidden') {
    return 0;
  }

  let visibleIndex = 0;
  const currentSubPageNum = entry.subPageNum;
  for (let pageNum = MIN_PAGE; pageNum <= currentSubPageNum; pageNum += 1) {
    const config = PAGE_CONFIG_MAP_TYPED[pageNum];
    if (config && config.mode !== 'hidden') {
      visibleIndex += 1;
    }
  }
  return visibleIndex;
}

export function getNextPageId(pageId: string | null | undefined): string | null {
  if (!pageId) {
    return null;
  }
  const entry = PAGE_ID_MAP_TYPED[pageId];
  if (!entry) {
    return null;
  }

  const nextSubPageNum = entry.subPageNum + 1;
  if (nextSubPageNum > MAX_PAGE) {
    return null;
  }

  const nextConfig = PAGE_CONFIG_MAP_TYPED[nextSubPageNum];
  return nextConfig?.pageId || null;
}

export function getDefaultTimers(): { task: number } {
  return { task: EXPERIMENT_DURATION_SECONDS };
}

export function getPageNumByPageId(pageId: string | null | undefined): string | null {
  if (!pageId) {
    return String(MIN_PAGE);
  }
  const entry = PAGE_ID_MAP_TYPED[pageId];
  if (!entry) {
    return String(MIN_PAGE);
  }
  return String(entry.subPageNum);
}

export const getPageConfigById = (pageId: string | null | undefined) => {
  if (!pageId) return null;
  return PAGE_ID_MAP_TYPED[pageId] || null;
};

// ========================================
// L2 Trace 页配置（HCI-CP-08：逻辑页 2-6 迁移到声明式骨架）
// ========================================

export type TraceLifecycleMode = 'l2-trace';

export interface TracePageConfig {
  /** g4 路由 pageId（与声明 pageId 同源，standardPageId 取同一值） */
  legacyPageId: PageId;
  standardPageId: string;
  pageIndex: number;
  pageType: string;
  lifecycleMode: TraceLifecycleMode;
  requiredFields: string[];
  fieldIds?: string[];
  contentIds?: string[];
}

/**
 * L2 trace 页集合（逻辑页 2-12；HCI-CP-08 迁移 2-6，HCI-CP-09 迁移 7-9，
 * HCI-CP-10 迁移 10-12 形成完整十二页）。页 1 注意事项为唯一 legacy 提交页
 * （部分迁移边界收口）。standardPageId=任务声明 pageId（g4 12 页自有族，
 * 无 13 页族标准 ID）。
 */
export const TRACE_PAGE_CONFIGS: TracePageConfig[] = [
  {
    legacyPageId: 'scenario-intro',
    standardPageId: 'scenario-intro',
    pageIndex: 1,
    pageType: 'G4_SCENARIO',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['scenario_content'],
  },
  {
    legacyPageId: 'problem-identification',
    standardPageId: 'problem-identification',
    pageIndex: 2,
    pageType: 'G4_PROBLEM_ID',
    lifecycleMode: 'l2-trace',
    requiredFields: ['input_question_1'],
    fieldIds: ['input_question_1'],
    contentIds: [
      'dialogue_msg_03_01',
      'dialogue_msg_03_02',
      'dialogue_msg_03_03',
      'dialogue_msg_03_04',
      'dialogue_msg_03_05',
      'dialogue_msg_03_06',
      'dialogue_msg_03_07',
      'dialogue_msg_03_08',
      'dialogue_msg_03_09',
    ],
  },
  {
    legacyPageId: 'factor-analysis',
    standardPageId: 'factor-analysis',
    pageIndex: 3,
    pageType: 'G4_FACTOR',
    lifecycleMode: 'l2-trace',
    requiredFields: ['factor_selection'],
    fieldIds: ['factor_selection'],
    contentIds: ['factor_prompt'],
  },
  {
    legacyPageId: 'route-analysis',
    standardPageId: 'route-analysis',
    pageIndex: 4,
    pageType: 'G4_ROUTE',
    lifecycleMode: 'l2-trace',
    requiredFields: [
      routeMileageFieldId('route_map_analysis', 'route_1'),
      routeMileageFieldId('route_map_analysis', 'route_5'),
    ],
    fieldIds: [
      routeMileageFieldId('route_map_analysis', 'route_1'),
      routeMileageFieldId('route_map_analysis', 'route_5'),
    ],
    contentIds: ['page5_instruction'],
  },
  {
    legacyPageId: 'station-recommendation',
    standardPageId: 'station-recommendation',
    pageIndex: 5,
    pageType: 'G4_STATION',
    lifecycleMode: 'l2-trace',
    requiredFields: ['station_selection', 'station_reason'],
    fieldIds: [
      'station_selection',
      'station_reason',
      routeMileageFieldId('route_map_review', 'route_1'),
    ],
    contentIds: ['page6_instruction'],
  },
  {
    legacyPageId: 'timeline-planning-tutorial',
    standardPageId: 'timeline-planning-tutorial',
    pageIndex: 6,
    pageType: 'G4_TIMELINE_TUTORIAL',
    lifecycleMode: 'l2-trace',
    // 演示页无必答（原任务规则）；演示事件族 CONTENT_ACTIVATE（学生激活）
    // / CONTENT_EXPOSE（系统呈现完成）经 content registry 校验
    requiredFields: [],
    contentIds: [
      'page7_description',
      'page7_note',
      'page7_demo_guide',
      'page7_demo_zone_label',
      // 修复轮 F4：页面标题/标签/aria 文案实例（正文同源登记）
      'page7_title',
      'page7_total_time_label',
      'page7_minutes_unit',
      'page7_demo_in_progress',
      'page7_demo_canvas_aria',
      'page7_time_input_aria',
    ],
  },
  {
    legacyPageId: 'user-solution-design',
    standardPageId: 'user-solution-design',
    pageIndex: 7,
    pageType: 'G4_SOLUTION_DESIGN',
    lifecycleMode: 'l2-trace',
    // 方案无必答（原任务规则：未放置/取消/区域外结束不阻断提交）
    requiredFields: [],
    fieldIds: ['solution_plan_one', 'solution_plan_two', 'solution_one_time', 'solution_two_time'],
    contentIds: ['page8_prompt', 'page8_task_list', 'page8_title'],
  },
  {
    legacyPageId: 'plan-optimization',
    standardPageId: 'plan-optimization',
    pageIndex: 8,
    pageType: 'G4_PLAN_OPTIMIZATION',
    lifecycleMode: 'l2-trace',
    // 无必答（原任务规则：单选未选、改进未放置均可推进；条件分支保留）
    requiredFields: [],
    fieldIds: ['plan_optimal', 'improved_plan', 'improved_time'],
    contentIds: ['page9_description', 'page9_task_list', 'page9_title', 'page9_xiaoming_aria'],
  },
  // HCI-CP-10：页 10 车票筛选（共享条件筛选多选；至少一项车次必答）
  {
    legacyPageId: 'ticket-filter',
    standardPageId: 'ticket-filter',
    pageIndex: 9,
    pageType: 'G4_TICKET_FILTER',
    lifecycleMode: 'l2-trace',
    requiredFields: ['ticket_filter_selection'],
    fieldIds: ['ticket_filter_selection'],
    contentIds: [
      'page10_title',
      'page10_intro',
      'page10_mom_hint',
      'page10_mom_avatar_alt',
      'page10_instruction',
    ],
  },
  // HCI-CP-10：页 11 车票计价（推荐车次单选+理由文本+计价键盘派生字段；
  // 四项必答——总票价按 parseInt 正整数规则）
  {
    legacyPageId: 'ticket-pricing',
    standardPageId: 'ticket-pricing',
    pageIndex: 10,
    pageType: 'G4_TICKET_PRICING',
    lifecycleMode: 'l2-trace',
    requiredFields: [
      'recommended_train_selection',
      'recommend_reason',
      pricingCalcFieldId('ticket_pricing'),
      pricingTotalFieldId('ticket_pricing'),
    ],
    fieldIds: [
      'recommended_train_selection',
      'recommend_reason',
      pricingCalcFieldId('ticket_pricing'),
      pricingTotalFieldId('ticket_pricing'),
    ],
    contentIds: [
      'page11_title',
      'page11_subtitle',
      'page11_recommend_instruction',
      'page11_calc_instruction',
    ],
  },
  // HCI-CP-10：页 12 完成页（无作答；出口经 Frame 下一步提交后 onComplete）
  {
    legacyPageId: 'task-completion',
    standardPageId: 'task-completion',
    pageIndex: 11,
    pageType: 'G4_COMPLETION',
    lifecycleMode: 'l2-trace',
    requiredFields: [],
    contentIds: ['completion_title', 'completion_message', 'completion_image_alt'],
  },
];

export function getTracePageConfigByLegacyPageId(
  pageId: string | null | undefined
): TracePageConfig | undefined {
  if (!pageId) return undefined;
  return TRACE_PAGE_CONFIGS.find(config => config.legacyPageId === pageId);
}

/**
 * blocked/timeout missing 键（G4Context getCurrentMissingFields 的中文键）
 * → L2 fieldId（HCI-CP-10，页感知）：页 6 与页 11 的「推荐理由」同名但
 * fieldId 不同（station_reason / recommend_reason），按页解析不串页。
 * 供 Component blocked SUBMIT_ATTEMPT 与 useTimeoutHandler L2 超时
 * missing_fields 共用（单一映射源）。
 */
const L2_MISSING_FIELD_BY_PAGE: Record<string, Record<string, string>> = {
  'problem-identification': { 问题输入框: 'input_question_1' },
  'factor-analysis': { 选中因素: 'factor_selection' },
  'route-analysis': {
    路线1路程: 'route_map_analysis__mileage_route_1',
    路线5路程: 'route_map_analysis__mileage_route_5',
  },
  'station-recommendation': {
    推荐出发站: 'station_selection',
    推荐理由: 'station_reason',
  },
  'ticket-filter': { 车次选择: 'ticket_filter_selection' },
  'ticket-pricing': {
    推荐车次: 'recommended_train_selection',
    推荐理由: 'recommend_reason',
    计算过程: 'ticket_pricing__calc_process',
    总票价: 'ticket_pricing__total_price',
  },
};

export function mapMissingFieldsToL2FieldIds(
  pageId: string | null | undefined,
  missing: string[]
): string[] {
  const fieldByKey = (pageId && L2_MISSING_FIELD_BY_PAGE[pageId]) || {};
  return (missing || [])
    .map(key => fieldByKey[key])
    .filter(Boolean);
}
