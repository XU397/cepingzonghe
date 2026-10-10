import { describe, expect, it } from 'vitest';
import {
  PAGE_MAPPING,
  getInitialPage,
  getTotalSteps,
  getNavigationMode,
  getDefaultTimers,
  getPageNumByPageId,
  PAGE_CONFIGS,
  TRACE_PAGE_CONFIGS,
  getSubPageNumByPageId,
  getPageIdBySubPageNum,
  getTracePageConfigByLegacyPageId,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  ANSWER_KEY_TO_QUESTION,
  QUESTION_TEXT_MAP,
} from '../mapping';

/**
 * HCI-CP-07 AC04 核心证据：13 个映射页、12 个显示步骤、末尾压缩规则
 * 与恢复键的既有契约（迁移前后保持不变）。
 */
describe('g7-experiment mapping legacy contract (HCI-CP-07 AC04)', () => {
  it('PAGE_MAPPING has 13 entries (1 注意事项 + 12 流程页)', () => {
    const keys = Object.keys(PAGE_MAPPING).filter(key => key !== 'default');
    expect(keys).toHaveLength(13);
    expect(keys).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13']);
  });

  it('flow trace configs cover 12 flow pages (no standalone finish page)', () => {
    expect(TRACE_PAGE_CONFIGS).toHaveLength(12);
    // 末页=page_12_solution_selection（E1 方案选择），无 page_13_task_finish
    const standardIds = TRACE_PAGE_CONFIGS.map(config => config.standardPageId);
    expect(standardIds).not.toContain('page_13_task_finish');
    expect(standardIds[standardIds.length - 1]).toBe('page_12_solution_selection');
  });

  it('totalSteps is 12 (12 display steps)', () => {
    expect(getTotalSteps()).toBe(12);
  });

  it('末尾压缩规则：Page_18 进度页码=12、Page_17=11、其余 min(parsed,12)', () => {
    expect(getPageNumByPageId('Page_18_Solution_Selection')).toBe('12');
    expect(getPageNumByPageId('Page_17_Simulation_Question_3')).toBe('11');
    expect(getPageNumByPageId('Page_01_Precautions')).toBe('1');
    expect(getPageNumByPageId('Page_14_Simulation_Intro_Exploration')).toBe('9');
  });

  it('恢复键：pageNum 1..13 → 13 个映射页；越界回落注意事项页', () => {
    expect(getInitialPage('1')).toBe('Page_01_Precautions');
    expect(getInitialPage('5')).toBe('Page_10_Hypothesis_Focus');
    expect(getInitialPage('13')).toBe('Page_18_Solution_Selection');
    expect(getInitialPage('999')).toBe('Page_01_Precautions');
    expect(getInitialPage('bogus')).toBe('Page_01_Precautions');
  });

  it('navigation mode：注意事项 hidden，其余 experiment', () => {
    expect(getNavigationMode('Page_01_Precautions')).toBe('hidden');
    expect(getNavigationMode('Page_02_Introduction')).toBe('experiment');
    expect(getNavigationMode('Page_18_Solution_Selection')).toBe('experiment');
  });

  it('默认计时器=40 分钟任务计时', () => {
    expect(getDefaultTimers()).toEqual({ task: 2400 });
  });
});

describe('g7-experiment mapping standard extensions (HCI-CP-07)', () => {
  it('PAGE_CONFIGS subPageNum 对齐 PAGE_MAPPING 键（提交页码 1..13）', () => {
    expect(PAGE_CONFIGS).toHaveLength(13);
    PAGE_CONFIGS.forEach(config => {
      expect(PAGE_MAPPING[String(config.subPageNum)]).toBe(config.pageId);
    });
    // Page_18 提交页码=13（末尾压缩只影响 Flow 进度显示，不影响提交页码）
    expect(getSubPageNumByPageId('Page_18_Solution_Selection')).toBe(13);
    expect(getSubPageNumByPageId('Page_10_Hypothesis_Focus')).toBe(5);
  });

  it('stepIndex：注意事项 0，流程页 1..12', () => {
    expect(PAGE_CONFIGS[0].stepIndex).toBe(0);
    const flowSteps = PAGE_CONFIGS.filter(c => c.stepIndex > 0).map(c => c.stepIndex);
    expect(flowSteps).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('getPageIdBySubPageNum round-trips with getSubPageNumByPageId', () => {
    PAGE_CONFIGS.forEach(config => {
      expect(getPageIdBySubPageNum(config.subPageNum)).toBe(config.pageId);
    });
  });

  it('D1 页必做 1 次实验（requiredExperimentCount=1），D2 页无必做实验', () => {
    expect(getTracePageConfigByLegacyPageId('Page_14_Simulation_Intro_Exploration')?.requiredExperimentCount).toBe(1);
    expect(getTracePageConfigByLegacyPageId('Page_15_Simulation_Question_1')?.requiredExperimentCount).toBeUndefined();
  });

  it('答案配置与旧 grade-7/mapping 对应表逐条一致（题号 1-28）', () => {
    expect(QUESTION_CODE_MAP['Q1_precautions_ack']).toBe(1);
    expect(QUESTION_CODE_MAP['Q10_solution_reason']).toBe(28);
    // 命中页键（04/14/15/16/17/01 ack）与 fallback 页键分离：
    expect(PAGE_QUESTIONS['Page_03_Dialogue_Question']).toEqual(['scientific_question']);
    expect(ANSWER_KEY_TO_QUESTION['影响因素选择:发酵时长']).toBe('Q3_factor_time');
    expect(QUESTION_TEXT_MAP['Q7_sim_q1_temperature']).toBe('问题1：发酵3小时后体积最大对应的温度');
  });
});
