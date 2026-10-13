import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  PAGE_CONFIGS,
  TRACE_PAGE_CONFIGS,
  getPageConfig,
  getTracePageConfigByLegacyPageId,
  getTracePageConfigByStandardPageId,
  isTraceStandardPage,
} from '../mapping';

const readContract = (baseDir: string, fileName: string) =>
  readFileSync(resolve(process.cwd(), baseDir, fileName), 'utf8');

describe('g7 honey trace page config', () => {
  it('keeps PAGE_CONFIGS stable with 14 entries and exactly 13 L2 trace pages', () => {
    expect(PAGE_CONFIGS).toHaveLength(14);
    expect(TRACE_PAGE_CONFIGS).toHaveLength(13);
    expect(isTraceStandardPage('page_01_intro')).toBe(true);
    expect(isTraceStandardPage('intro_notice')).toBe(false);
    expect(getTracePageConfigByLegacyPageId('intro_notice')).toBeUndefined();
  });

  it('maps every L2 trace page back to an existing legacy page', () => {
    TRACE_PAGE_CONFIGS.forEach((config, index) => {
      expect(config.pageIndex).toBe(index + 1);
      expect(getPageConfig(config.legacyPageId)).toBeDefined();
      expect(getTracePageConfigByLegacyPageId(config.legacyPageId)).toBe(config);
      expect(getTracePageConfigByStandardPageId(config.standardPageId)).toBe(config);
      expect(config.lifecycleMode).toBe('l2-trace');
      // HCI-CP-13：页型名自 KB canonical 拓扑名改为 HONEY_<拓扑语义>（非保留，BE-02 保留集零交集）
      expect(config.pageType).toMatch(/^HONEY_[A-Z][A-Z0-9_]*$/);
    });
  });

  it('uses canonical banana standardPageIds in the required order (runtime hash reuse)', () => {
    // honey standardPageId reuses banana canonical IDs so runtime L2 trace passes the shared
    // validator (bound to banana registry). See design.md Decision 2.
    expect(TRACE_PAGE_CONFIGS.map(config => config.standardPageId)).toEqual([
      'page_01_intro',
      'page_02_question_generation',
      'page_03_factor_selection',
      'page_04_transition',
      'page_05_plan_generation',
      'page_06_method_evaluation',
      'page_07_experiment_intro',
      'page_08_simulation_explore',
      'page_09_experiment_question_1',
      'page_10_experiment_question_2',
      'page_11_experiment_question_3',
      'page_12_solution_selection',
      'page_13_task_finish',
    ]);
  });

  it('binds critical fields, questions, content, and experiment params', () => {
    expect(getTracePageConfigByLegacyPageId('honey_question')?.requiredFields).toEqual([
      'input_question_1',
    ]);
    expect(getTracePageConfigByLegacyPageId('honey_factor_selection')?.requiredFields).toEqual([
      'factor_selection',
    ]);
    expect(getTracePageConfigByLegacyPageId('honey_design')?.requiredFields).toEqual([
      'input_idea_1',
      'input_idea_2',
      'input_idea_3',
    ]);
    expect(getTracePageConfigByLegacyPageId('honey_analysis_1')?.questions).toEqual({
      Q5: {
        questionId: 'question_1',
        fieldId: 'question_1_answer',
        options: { A: 'option_a', B: 'option_b', C: 'option_c', D: 'option_d' },
      },
    });
    expect(getTracePageConfigByLegacyPageId('honey_analysis_2')?.questions).toEqual({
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
    });
    expect(getTracePageConfigByLegacyPageId('honey_analysis_3')?.questions).toEqual({
      Q7: {
        questionId: 'question_3',
        fieldId: 'question_3_answer',
        options: { A: 'option_a', B: 'option_b', C: 'option_c', D: 'option_d' },
      },
    });

    // D1 simulation page + D2 analysis pages all use exp_param_temperature.
    [
      'honey_simulation_explore',
      'honey_analysis_1',
      'honey_analysis_2',
      'honey_analysis_3',
    ].forEach(pageId => {
      expect(getTracePageConfigByLegacyPageId(pageId)?.experimentParams).toEqual({
        temperature: 'exp_param_temperature',
      });
    });

    expect(getTracePageConfigByLegacyPageId('honey_solution')?.requiredFields).toEqual([
      'plan_table',
      'reason_text',
    ]);
    expect(getTracePageConfigByLegacyPageId('honey_solution')?.fieldIds).toEqual([
      'chart_evidence_1',
      'plan_table',
      'reason_text',
    ]);
  });

  it('page_08 simulation_explore is D1_SIMULATION_ONLY with requiredExperimentCount=1（HCI-CP-06 声明同源取代旧 skeleton 断言）', () => {
    // 旧 skeleton 断言（requiredExperimentCount 为 undefined）在 D1 变更落地
    // mapping+Component 后即失配（基线已知失败）。HCI-CP-06 迁移后按真实
    // 配置取代：蜂蜜 D1 页必做 1 次实验（KB v2.3 §15，蜂蜜任务自有规则；
    // banana 为 0 可跳过）。声明的 fact_required_experiment_count 与此一致
    // （declaration.test.ts 断言）。
    const page08 = getTracePageConfigByLegacyPageId('honey_simulation_explore');
    expect(page08?.pageType).toBe('HONEY_SIMULATION_ONLY');
    expect(page08?.requiredFields).toEqual([]);
    expect(page08?.requiredExperimentCount).toBe(1);
  });

  it('keeps honey local registry docs byte-for-byte synced with runtime contracts', () => {
    // honey field/content registry are local contract documents (not bound to runtime validator).
    // They still must stay in sync between docs and src mirrors.
    const honeyContracts: Array<[string, string]> = [
      ['field_registry.honey.v2.2.json', 'field_registry.honey.v2.2.json'],
      ['content_registry.honey.v2.2.json', 'content_registry.honey.v2.2.json'],
    ];

    honeyContracts.forEach(([fileName]) => {
      const docsContract = readContract(
        'docs/子模块数据上报规范/engineering_contracts',
        fileName
      );
      const runtimeContract = readContract(
        'src/shared/services/submission/trace/contracts',
        fileName
      );
      expect(runtimeContract).toBe(docsContract);
    });
  });
});
