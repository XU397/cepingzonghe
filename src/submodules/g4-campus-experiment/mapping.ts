/**
 * g4-campus-experiment（四年级校园寻踪-交互）mapping 配置。
 *
 * 14 个逻辑页（cover + scene-01..12 + scene-14-ending）与 Q1~Q12 答案映射。
 * 选项文本与既有场景内容（src/submodules/g4-experiment/dev 各 sceneNN 内容文件）
 * 同源引用：场景文案变化时答案格式化随之变化，不维护副本。
 */

import type { SubmoduleMappingConfig, PageConfig as SharedPageConfig } from '@shared/services/submission/submoduleAdapter';
import { SCENE1_OPTIONS } from '../g4-experiment/dev/scene01/scene01Content';
import { RESPONSE } from '../g4-experiment/dev/scene02/scene02Content';
import { SCENE3_CARDS } from '../g4-experiment/dev/scene03/scene03Content';
import { SCENE4_OPTIONS } from '../g4-experiment/dev/scene04/scene04Content';
import { SCENE6_PLACES } from '../g4-experiment/dev/scene06/scene06Content';
import { SCENE7_ROUTES } from '../g4-experiment/dev/scene07/scene07Data';
import { SCENE9_OPTIONS } from '../g4-experiment/dev/scene09/scene09Content';
import { SCENE10_OPTIONS } from '../g4-experiment/dev/scene10/scene10Content';
import { SCENE11_OPTIONS } from '../g4-experiment/dev/scene11/scene11Content';
import { SCENE12_MEMBERS, SCENE12_TASKS } from '../g4-experiment/dev/scene12/scene12Content';
import {
  DEFAULT_PAGE_ID,
  EXPERIMENT_DURATION_SECONDS,
  LocalPageConfig,
  MAX_PAGE,
  MIN_PAGE,
  NavigationMode,
  PageId,
  PAGE_CONFIGS,
  PAGE_CONFIG_MAP,
  PAGE_ID_MAP,
  VISIBLE_PAGE_COUNT,
} from './constants/pageConfig';

export type { NavigationMode, PageId };
export { PAGE_CONFIGS } from './constants/pageConfig';

// ========================================
// 单选题选项（字母序与页面选项顺序一致）
// ========================================

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const buildLetterOptions = <T extends { id: string; text: string }>(options: T[]) =>
  options.reduce<Record<string, string>>((map, option, index) => {
    map[LETTERS[index]] = option.text;
    map[option.id] = option.text;
    return map;
  }, {});

/** 单选题选项映射：Q1/Q2/Q4/Q6a/Q7b/Q9/Q10/Q11（Q11 多选）。 */
export const QUESTION_OPTIONS_MAP: Record<string, Record<string, string>> = {
  Q1: buildLetterOptions(SCENE1_OPTIONS),
  Q2: buildLetterOptions(RESPONSE.options),
  Q4: buildLetterOptions(SCENE4_OPTIONS),
  Q6a: buildLetterOptions(SCENE6_PLACES.map(place => ({ id: place.id, text: place.name }))),
  Q7b: buildLetterOptions(SCENE7_ROUTES.map(route => ({ id: route.id, text: route.label }))),
  Q9: buildLetterOptions(SCENE9_OPTIONS),
  Q10: buildLetterOptions(SCENE10_OPTIONS),
  Q11: buildLetterOptions(SCENE11_OPTIONS),
};

// ========================================
// 规范化常量（submission-spec §8）
// ========================================

export const PAGE_DESC_MAP: Record<PageId, string> = Object.fromEntries(
  PAGE_CONFIGS.map(config => [config.pageId, config.pageDesc]),
) as Record<PageId, string>;

/**
 * 每个页面的问题列表（答案键名，与场景 onAnswerChange 上报的键一致）。
 */
export const PAGE_QUESTIONS: Record<PageId, string[]> = {
  cover: [],
  'scene-01': ['captain_action'],
  'scene-02': ['team_response'],
  'scene-03': ['letter_clues_cards', 'route_planning_cards'],
  'scene-04': ['understanding_choice'],
  'scene-05': ['reply_xiaoming'],
  'scene-06': ['inferred_place', 'inferred_reason'],
  'scene-07': ['route_judgments', 'best_route', 'best_route_reason'],
  'scene-08': ['discussion_reply'],
  'scene-09': ['contingency_choice'],
  'scene-10': ['route1_proposal_reply'],
  'scene-11': ['memo_errors'],
  'scene-12': ['task_assignments'],
  'scene-14-ending': [],
};

/** 问题编码映射（唯一递增 code）。 */
export const QUESTION_CODE_MAP: Record<string, number> = {
  Q1: 1,
  Q2: 2,
  Q3a: 3,
  Q3b: 4,
  Q4: 5,
  Q5: 6,
  Q6a: 7,
  Q6b: 8,
  Q7a: 9,
  Q7b: 10,
  Q7c: 11,
  Q8: 12,
  Q9: 13,
  Q10: 14,
  Q11: 15,
  Q12: 16,
};

/** 答案键名 → 问题标识符。 */
export const ANSWER_KEY_TO_QUESTION: Record<string, string> = {
  captain_action: 'Q1',
  team_response: 'Q2',
  letter_clues_cards: 'Q3a',
  route_planning_cards: 'Q3b',
  understanding_choice: 'Q4',
  reply_xiaoming: 'Q5',
  inferred_place: 'Q6a',
  inferred_reason: 'Q6b',
  route_judgments: 'Q7a',
  best_route: 'Q7b',
  best_route_reason: 'Q7c',
  discussion_reply: 'Q8',
  contingency_choice: 'Q9',
  route1_proposal_reply: 'Q10',
  memo_errors: 'Q11',
  task_assignments: 'Q12',
};

/** 问题完整文本（用于 answerList.targetElement，提交层自动补 P 前缀）。 */
export const QUESTION_TEXT_MAP: Record<string, string> = {
  Q1: '问题1：选择队长接下来要怎么做',
  Q2: '问题2：看到队友的资料后，你会怎么说？',
  Q3a: '问题3a：归入“信件线索”的信息卡',
  Q3b: '问题3b：归入“路线规划”的信息卡',
  Q4: '问题4：小明和小丽的理解不一样，你觉得该怎么办？',
  Q5: '问题5：你会怎么跟小明说，让他明白自己的理解可能不对？',
  Q6a: '问题6a：你认为信件最可能在哪？',
  Q6b: '问题6b：请写出你认为信件在该位置的理由。',
  Q7a: '问题7a：五条寻信路线的规则符合性判断',
  Q7b: '问题7b：你认为哪条路线最好？',
  Q7c: '问题7c：说说你选择该路线的理由。',
  Q8: '问题8：小明想走路线2拿水，小丽想走路线3看展览。你会怎么说？',
  Q9: '问题9：如果当天食堂人太多挤不进去打卡，你会如何回应小丽？',
  Q10: '问题10：小明想改走路线1，你怎么说？',
  Q11: '问题11：小丽的路线2备忘录中，哪些说法是错误的？（可多选）',
  Q12: '问题12：请将三项任务分配给最适合的队员。',
};

/** 内部答案键与标准化键同名（场景上报键即标准键），保留映射以满足规范导出。 */
export const INTERNAL_TO_STANDARD_KEY: Record<string, string> = Object.fromEntries(
  Object.keys(ANSWER_KEY_TO_QUESTION).map(key => [key, key]),
);

// ========================================
// 答案格式化（submission-spec §5）
// ========================================

const formatSingleOption = (questionId: string, raw: unknown): string => {
  const options = QUESTION_OPTIONS_MAP[questionId];
  if (!options) return String(raw);
  const value = String(raw);
  if (LETTERS.includes(value) && options[value]) {
    return `${value}. ${options[value]}`;
  }
  const text = options[value];
  if (text) {
    const letter = LETTERS.find(key => options[key] === text);
    return letter ? `${letter}. ${text}` : text;
  }
  return value;
};

const formatCardList = (raw: unknown): string => {
  if (!Array.isArray(raw) || raw.length === 0) return '';
  const entries = raw
    .map(cardId => {
      const index = SCENE3_CARDS.findIndex(card => card.id === cardId);
      return index >= 0 ? `${index + 1}. ${SCENE3_CARDS[index].text}` : null;
    })
    .filter((entry): entry is string => Boolean(entry));
  return entries.join(', ');
};

const formatRouteJudgments = (raw: unknown): string => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return '';
  const judgments = raw as Record<string, unknown>;
  const entries = SCENE7_ROUTES.map(route => {
    const judgment = judgments[route.id];
    if (judgment !== 'fit' && judgment !== 'unfit') return null;
    return `${route.label}: ${judgment === 'fit' ? '符合' : '不符合'}`;
  }).filter((entry): entry is string => Boolean(entry));
  return entries.join(', ');
};

const formatTaskAssignments = (raw: unknown): string => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return '';
  const assignments = raw as Record<string, unknown>;
  const memberNameById = Object.fromEntries(SCENE12_MEMBERS.map(member => [member.id, member.name]));
  const entries = SCENE12_TASKS.map(task => {
    const memberId = assignments[task.id];
    if (typeof memberId !== 'string' || !memberNameById[memberId]) return null;
    return `${task.label}: ${memberNameById[memberId]}`;
  }).filter((entry): entry is string => Boolean(entry));
  return entries.join(', ');
};

/**
 * 答案格式化：
 * - 单选（Q1/Q2/Q4/Q6a/Q7b/Q9/Q10）：`"<字母>. <选项文本>"`；
 * - 多选（Q11）：逗号分隔 `"<字母>. <选项文本>, ..."`；
 * - 分类（Q3a/Q3b）：归入该类别的信息卡列表 `"1. <卡片文本>, ..."`；
 * - 路线判断（Q7a）：`"路线1: 不符合, 路线2: 符合, ..."`；
 * - 任务分配（Q12）：`"任务A: 小明, ..."`（仅已连线项）；
 * - 文本（Q5/Q6b/Q7c/Q8）：trim 后原样，空文本返回 ''（不入列）。
 */
export function formatAnswer(questionId: string, rawValue: unknown): string {
  if (rawValue === null || rawValue === undefined) return '';
  if (Array.isArray(rawValue)) {
    if (rawValue.length === 0) return '';
    if (questionId === 'Q3a' || questionId === 'Q3b') return formatCardList(rawValue);
    return rawValue
      .map(item => formatSingleOption(questionId, item))
      .filter(Boolean)
      .join(', ');
  }
  if (questionId === 'Q3a' || questionId === 'Q3b') {
    return formatCardList(Array.isArray(rawValue) ? rawValue : [rawValue]);
  }
  if (questionId === 'Q7a') return formatRouteJudgments(rawValue);
  if (questionId === 'Q12') return formatTaskAssignments(rawValue);
  const stringValue = typeof rawValue === 'object' ? '' : String(rawValue).trim();
  if (!stringValue) return '';
  if (QUESTION_OPTIONS_MAP[questionId]) {
    return formatSingleOption(questionId, stringValue);
  }
  return stringValue;
}

// ========================================
// 页面导航辅助（CMI 接口）
// ========================================

const TYPED_PAGE_CONFIGS = PAGE_CONFIGS as LocalPageConfig[];
const TYPED_PAGE_CONFIG_MAP = PAGE_CONFIG_MAP as Record<number, LocalPageConfig | undefined>;
const TYPED_PAGE_ID_MAP = PAGE_ID_MAP as Record<string, LocalPageConfig | undefined>;

export function getInitialPage(subPageNum: string): PageId {
  const parsed = parseInt(String(subPageNum), 10);
  if (Number.isNaN(parsed)) return DEFAULT_PAGE_ID;
  if (parsed < MIN_PAGE || parsed > MAX_PAGE) return DEFAULT_PAGE_ID;
  return TYPED_PAGE_CONFIG_MAP[parsed]?.pageId ?? DEFAULT_PAGE_ID;
}

export function getTotalSteps(): number {
  return VISIBLE_PAGE_COUNT;
}

export function getNavigationMode(pageId: string): NavigationMode {
  const entry = TYPED_PAGE_ID_MAP[pageId];
  if (!entry) return 'experiment';
  return entry.navigationMode === 'hidden' ? 'hidden' : 'experiment';
}

export function getSubPageNumByPageId(pageId: string | null | undefined): number {
  if (!pageId) return MIN_PAGE;
  return TYPED_PAGE_ID_MAP[pageId]?.subPageNum ?? MIN_PAGE;
}

export function getNextPageId(pageId: string | null | undefined): PageId | null {
  if (!pageId) return null;
  const entry = TYPED_PAGE_ID_MAP[pageId];
  if (!entry) return null;
  const next = TYPED_PAGE_CONFIG_MAP[entry.subPageNum + 1];
  return next?.pageId ?? null;
}

export function getDefaultTimers(): { task: number } {
  return { task: EXPERIMENT_DURATION_SECONDS };
}

export function getPageNumByPageId(pageId: string | null | undefined): string {
  if (!pageId) return String(MIN_PAGE);
  return String(TYPED_PAGE_ID_MAP[pageId]?.subPageNum ?? MIN_PAGE);
}

export function getPageConfigById(pageId: string | null | undefined): LocalPageConfig | null {
  if (!pageId) return null;
  return TYPED_PAGE_ID_MAP[pageId] ?? null;
}

// ========================================
// SUBMODULE_MAPPING_CONFIG（submoduleAdapter 消费）
// ========================================

const SUBMISSION_PAGE_CONFIGS: SharedPageConfig[] = TYPED_PAGE_CONFIGS.map(config => ({
  pageId: config.pageId,
  subPageNum: config.subPageNum,
  title: PAGE_DESC_MAP[config.pageId],
  questionKeys: PAGE_QUESTIONS[config.pageId],
}));

export const SUBMODULE_MAPPING_CONFIG: SubmoduleMappingConfig = {
  PAGE_CONFIGS: SUBMISSION_PAGE_CONFIGS,
  PAGE_DESC_MAP,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  QUESTION_TEXT_MAP,
  ANSWER_KEY_TO_QUESTION,
  getSubPageNumByPageId,
  QUESTION_OPTIONS_MAP,
  INTERNAL_TO_STANDARD_KEY,
  getPageConfig: pageId => SUBMISSION_PAGE_CONFIGS.find(config => config.pageId === pageId),
  formatAnswer,
};

/**
 * 验证映射配置的完整性（submission-spec §9.2）。
 */
export function validateMappingConfig(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const codes = Object.values(QUESTION_CODE_MAP);
  if (codes.length !== new Set(codes).size) {
    errors.push('QUESTION_CODE_MAP contains duplicate codes');
  }

  for (const key of Object.keys(QUESTION_CODE_MAP)) {
    if (!QUESTION_TEXT_MAP[key]) {
      errors.push(`QUESTION_TEXT_MAP missing key: ${key}`);
    }
  }

  for (const [answerKey, questionId] of Object.entries(ANSWER_KEY_TO_QUESTION)) {
    if (!QUESTION_CODE_MAP[questionId]) {
      errors.push(`ANSWER_KEY_TO_QUESTION: "${answerKey}" maps to unknown question "${questionId}"`);
    }
  }

  for (const pageId of Object.keys(TYPED_PAGE_ID_MAP)) {
    if (!PAGE_DESC_MAP[pageId as PageId]) {
      errors.push(`PAGE_DESC_MAP missing page: ${pageId}`);
    }
  }

  return { valid: errors.length === 0, errors };
}
