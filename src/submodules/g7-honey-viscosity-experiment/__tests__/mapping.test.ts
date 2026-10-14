import { describe, expect, it } from 'vitest';
import { validateMappingConfig } from '@shared/services/submission/submoduleAdapter';
import {
  PAGE_CONFIGS,
  PAGE_DESC_MAP,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  QUESTION_TEXT_MAP,
  ANSWER_KEY_TO_QUESTION,
  QUESTION_OPTIONS_MAP,
  TRACE_PAGE_CONFIGS,
  getPageIdBySubPageNum,
  getSubPageNumByPageId,
  getPageConfig,
  getAllPageIds,
  getInitialPageId,
  getTracePageConfigByLegacyPageId,
  formatAnswerValue,
  SUBMODULE_MAPPING_CONFIG,
} from '../mapping';

describe('g7-honey-viscosity-experiment mapping', () => {
  it('PAGE_CONFIGS should have 14 entries ordered by subPageNum', () => {
    expect(PAGE_CONFIGS.length).toBe(14);

    PAGE_CONFIGS.forEach((config, index) => {
      expect(config.subPageNum).toBe(index + 1);
      expect(config.pageDesc).toBe(PAGE_DESC_MAP[config.pageId]);
    });
  });

  it('intro_notice is hidden and excluded from trace topology', () => {
    const notice = getPageConfig('intro_notice');
    expect(notice?.navigationMode).toBe('hidden');
    expect(notice?.stepIndex).toBe(0);
    expect(getTracePageConfigByLegacyPageId('intro_notice')).toBeUndefined();
  });

  it('pageId and subPageNum should map bidirectionally', () => {
    PAGE_CONFIGS.forEach(config => {
      expect(getPageIdBySubPageNum(config.subPageNum)).toBe(config.pageId);
      expect(getSubPageNumByPageId(config.pageId)).toBe(config.subPageNum);
      expect(getPageConfig(config.pageId)).toMatchObject({
        pageId: config.pageId,
      });
    });
  });

  it('getAllPageIds should return ordered page ids', () => {
    expect(getAllPageIds()).toEqual(PAGE_CONFIGS.map(config => config.pageId));
  });

  it('getInitialPageId should follow recovery rules', () => {
    expect(getInitialPageId()).toBe(PAGE_CONFIGS[0].pageId);
    expect(getInitialPageId(1)).toBe(PAGE_CONFIGS[0].pageId);
    // Math.floor(4.8) === 4 → subPageNum 4 → honey_factor_selection
    expect(getInitialPageId(4.8)).toBe('honey_factor_selection');
    expect(getInitialPageId(5)).toBe('honey_hypothesis');
    expect(getInitialPageId(99)).toBe(PAGE_CONFIGS[PAGE_CONFIGS.length - 1].pageId);
  });

  it('honey simulation question metadata should match the real mapping', () => {
    expect(Object.keys(PAGE_QUESTIONS)).toEqual(PAGE_CONFIGS.map(config => config.pageId));

    expect(PAGE_QUESTIONS.honey_analysis_1).toEqual(['Q5_含水量下落时间最长']);
    expect(PAGE_QUESTIONS.honey_analysis_2).toEqual(['Q6_温度阈值']);
    expect(PAGE_QUESTIONS.honey_analysis_3).toEqual(['Q7_变化速度较慢含水量']);

    expect(QUESTION_CODE_MAP).toMatchObject({
      Q5: 12,
      Q6: 13,
      Q7: 14,
    });

    expect(QUESTION_TEXT_MAP).toMatchObject({
      Q5: '在40℃条件下，含水量为多少时下落时间最长？',
      Q6: '含水量15%时，温度至少达到多少度才能使下落时间小于5秒？',
      Q7: '含水量为多少时下落时间随温度升高缩短但变化速度较慢？',
    });

    expect(ANSWER_KEY_TO_QUESTION).toMatchObject({
      Q5_含水量下落时间最长: 'Q5',
      Q6_温度阈值: 'Q6',
      Q7_变化速度较慢含水量: 'Q7',
    });

    expect(QUESTION_OPTIONS_MAP).toMatchObject({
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
    });
  });

  it('formatAnswerValue Q5 should normalize option labels and raw text', () => {
    expect(formatAnswerValue('Q5', 'A')).toBe('A. 15%');
    expect(formatAnswerValue('Q5', 'D')).toBe('D. 21%');
    expect(formatAnswerValue('Q5', '21%')).toBe('D. 21%');
  });

  it('formatAnswerValue should normalize Q6 raw option text', () => {
    expect(formatAnswerValue('Q6', '35℃')).toBe('C. 35℃');
  });

  it('formatAnswerValue unknown values should pass through', () => {
    expect(formatAnswerValue('Q5', '未知选项')).toBe('未知选项');
  });

  it('SUBMODULE_MAPPING_CONFIG should expose formatAnswerValue', () => {
    expect(SUBMODULE_MAPPING_CONFIG.formatAnswer).toBe(formatAnswerValue);
  });

  it('SUBMODULE_MAPPING_CONFIG should pass validateMappingConfig', () => {
    const result = validateMappingConfig(SUBMODULE_MAPPING_CONFIG);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('page_08 TracePageConfig declares requiredExperimentCount=1 (D1 must-execute, KB v2.3 §15)', () => {
    // D1 required_experiment_count (change science-inquiry-trace-contract-v2-3-d1-required-experiment):
    // honey page_08 declares requiredExperimentCount=1 so the student must execute at least one
    // experiment before next-page submit. The TracePageConfig interface must carry the field
    // and page_08's config must set it to 1.
    const configWithField = TRACE_PAGE_CONFIGS.find(
      item => item.standardPageId === 'page_08_simulation_explore'
    );
    expect(configWithField).toBeDefined();
    expect(configWithField?.requiredExperimentCount).toBe(1);
    expect(configWithField?.pageType).toBe('HONEY_SIMULATION_ONLY');
  });
});
