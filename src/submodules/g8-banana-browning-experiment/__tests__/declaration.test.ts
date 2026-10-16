import { describe, expect, it } from 'vitest';
import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import {
  G8_BANANA_TASK_DECLARATION,
  BANANA_DECLARATION_PAGE_CONFIGS,
  getDeclarationPageByStandardPageId,
} from '../declaration';
import { resolveExperimentModel } from '../models';
import {
  PAGE_CONFIGS,
  QUESTION_OPTIONS_MAP,
  TRACE_PAGE_CONFIGS,
  getTracePageConfigByStandardPageId,
} from '../mapping';

/**
 * HCI-CP-05 S1：banana 任务声明（同源配置唯一源）。
 *
 * 声明是首个真实模块迁移的组装定义：页面、字段、选项、素材与实验
 * 模型身份均从本声明导出；页面实现消费声明渲染（共享组件+banana
 * 专有部件），不再在页面内各自维护题干/选项常量。
 */

const componentById = new Map(BUILTIN_COMPONENT_DECLARATIONS.map(c => [c.componentId, c]));

describe('banana 任务声明结构（S1）', () => {
  it('通过 validateTaskDeclaration 结构校验', () => {
    const result = validateTaskDeclaration(G8_BANANA_TASK_DECLARATION, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('声明覆盖 14 个映射页：1 注意事项 + 13 科学探究流程页（含独立完成页）', () => {
    expect(G8_BANANA_TASK_DECLARATION.pages).toHaveLength(14);

    const pageIds = G8_BANANA_TASK_DECLARATION.pages.map(page => page.pageId);
    expect(pageIds[0]).toBe('intro_notice');
    // 13 个流程页的 pageId 与 TRACE_PAGE_CONFIGS 的 standardPageId 一一对应
    const standardPageIds = TRACE_PAGE_CONFIGS.map(config => config.standardPageId);
    expect(pageIds.slice(1)).toEqual(standardPageIds);
    expect(pageIds).toContain('page_13_task_finish');

    // order 从 1 起且严格递增
    const orders = G8_BANANA_TASK_DECLARATION.pages.map(page => page.order);
    expect(orders).toEqual(Array.from({ length: 14 }, (_, index) => index + 1));
  });

  it('13 个流程页 page_type=BANANA_<拓扑语义>（HCI-CP-13 非保留名；TRACE_PAGE_CONFIGS 同源）', () => {
    for (const config of TRACE_PAGE_CONFIGS) {
      const page = getDeclarationPageByStandardPageId(config.standardPageId);
      expect(page, config.standardPageId).toBeDefined();
      expect(page!.pageType).toBe(config.pageType);
    }
  });

  it('页码绑定与 banana mapping PAGE_CONFIGS 对齐（standardPageId↔legacyPageId）', () => {
    expect(BANANA_DECLARATION_PAGE_CONFIGS).toHaveLength(14);

    for (const binding of BANANA_DECLARATION_PAGE_CONFIGS) {
      const traceConfig = getTracePageConfigByStandardPageId(binding.pageId);
      const legacyPageId = binding.pageId === 'intro_notice' ? 'intro_notice' : traceConfig!.legacyPageId;
      const mappingConfig = PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
      expect(mappingConfig, legacyPageId).toBeDefined();
      expect(binding.subPageNum).toBe(mappingConfig!.subPageNum);
      expect(binding.stepIndex).toBe(mappingConfig!.stepIndex);
    }

    // 注意事项页为第 1 页；独立完成页为第 14 页
    const notice = BANANA_DECLARATION_PAGE_CONFIGS.find(p => p.pageId === 'intro_notice');
    const finish = BANANA_DECLARATION_PAGE_CONFIGS.find(p => p.pageId === 'page_13_task_finish');
    expect(notice!.subPageNum).toBe(1);
    expect(finish!.subPageNum).toBe(14);
  });
});

describe('banana 声明交互实例与选项保真（AC01/AC02）', () => {
  const findInstance = (pageId: string, instanceId: string) => {
    const page = getDeclarationPageByStandardPageId(pageId);
    return page?.instances.find(inst => inst.instanceId === instanceId);
  };

  it('page_02_question_generation：科学问题为文本实例（fieldId=input_question_1）', () => {
    const instance = findInstance('page_02_question_generation', 'inst_input_question_1');
    expect(instance).toBeDefined();
    expect(instance!.fieldId).toBe('input_question_1');
    expect(componentById.get(instance!.componentId)!.componentKind).toBe('text_input');
    expect(instance!.placeholder).toBe('请在此处输入你的回答。');
  });

  it('page_03_factor_selection：因素选择为多选实例且选项保真', () => {
    const instance = findInstance('page_03_factor_selection', 'inst_factor_selection');
    expect(instance).toBeDefined();
    expect(instance!.fieldId).toBe('factor_selection');
    expect(componentById.get(instance!.componentId)!.componentKind).toBe('multi_choice');
    expect(instance!.options).toEqual([
      { optionId: 'option_a', label: '环境温度' },
      { optionId: 'option_b', label: '环境湿度' },
      { optionId: 'option_c', label: '香蕉形状' },
      { optionId: 'option_d', label: '香蕉品种' },
      { optionId: 'option_e', label: '磕碰损伤' },
      { optionId: 'option_f', label: '香蕉甜度' },
    ]);
    // 资料卡内容身份进入声明（旧 contentIds 同源）
    const page = getDeclarationPageByStandardPageId('page_03_factor_selection');
    const materialIds = page!.instances
      .filter(inst => componentById.get(inst.componentId)!.componentKind === 'content')
      .map(inst => inst.fieldId);
    expect(materialIds).toEqual([
      'factor_card_1',
      'factor_card_2',
      'factor_card_3',
      'factor_card_4',
      'factor_card_5',
      'reading_instruction',
    ]);
  });

  it('page_05_plan_generation：三个想法文本实例字段独立', () => {
    const page = getDeclarationPageByStandardPageId('page_05_plan_generation');
    const ideaInstances = page!.instances.filter(
      inst => componentById.get(inst.componentId)!.componentKind === 'text_input'
    );
    expect(ideaInstances.map(inst => inst.fieldId)).toEqual([
      'input_idea_1',
      'input_idea_2',
      'input_idea_3',
    ]);
    expect(new Set(ideaInstances.map(inst => inst.instanceId)).size).toBe(3);
  });

  it('page_06_method_evaluation：六个优缺点文本实例字段独立', () => {
    const page = getDeclarationPageByStandardPageId('page_06_method_evaluation');
    const textInstances = page!.instances.filter(
      inst => componentById.get(inst.componentId)!.componentKind === 'text_input'
    );
    expect(textInstances.map(inst => inst.fieldId)).toEqual([
      'method_1_advantage',
      'method_1_disadvantage',
      'method_2_advantage',
      'method_2_disadvantage',
      'method_3_advantage',
      'method_3_disadvantage',
    ]);
    // 三份方法材料进入声明（旧 contentIds 同源）
    const materialIds = page!.instances
      .filter(inst => componentById.get(inst.componentId)!.componentKind === 'content')
      .map(inst => inst.fieldId);
    expect(materialIds).toEqual([
      'method_evaluation_instruction',
      'method_material_1',
      'method_material_2',
      'method_material_3',
    ]);
  });

  it('page_08 与三个实验问题页装载 banana 专属实验模型', () => {
    const experimentPages = [
      'page_08_simulation_explore',
      'page_09_experiment_question_1',
      'page_10_experiment_question_2',
      'page_11_experiment_question_3',
    ];
    for (const pageId of experimentPages) {
      const page = getDeclarationPageByStandardPageId(pageId);
      const experimentInstance = page!.instances.find(
        inst => componentById.get(inst.componentId)!.componentKind === 'experiment'
      );
      expect(experimentInstance, pageId).toBeDefined();
      expect(experimentInstance!.instanceId).toBe('banana_browning');
      expect(experimentInstance!.experimentModel).toEqual({
        modelId: 'model.banana-browning',
        modelVersion: '1.0.0',
      });
    }
  });

  it('三个实验问题页的单选实例选项与 mapping QUESTION_OPTIONS_MAP 保真对齐', () => {
    const cases: Array<{ pageId: string; fieldId: string; questionCode: string; questionIndex: number }> = [
      { pageId: 'page_09_experiment_question_1', fieldId: 'question_1', questionCode: 'Q5', questionIndex: 1 },
      { pageId: 'page_10_experiment_question_2', fieldId: 'question_2', questionCode: 'Q6', questionIndex: 2 },
      { pageId: 'page_11_experiment_question_3', fieldId: 'question_3', questionCode: 'Q7', questionIndex: 3 },
    ];

    for (const testCase of cases) {
      const page = getDeclarationPageByStandardPageId(testCase.pageId);
      const instance = page!.instances.find(
        inst => componentById.get(inst.componentId)!.componentKind === 'single_choice'
      );
      expect(instance, testCase.pageId).toBeDefined();
      expect(instance!.fieldId).toBe(testCase.fieldId);
      expect(instance!.instanceId).toBe(testCase.fieldId);

      const expected = QUESTION_OPTIONS_MAP[testCase.questionCode];
      expect(
        instance!.options!.map(option => [option.optionId, option.label])
      ).toEqual(Object.entries(expected).map(([label, text]) => [`option_${label.toLowerCase()}`, text]));
      expect(instance!.questionText).toContain(String(testCase.questionIndex));
    }
  });

  it('page_12_solution_selection：理由为文本实例且方案表格/图表为专有内容身份', () => {
    const instance = findInstance('page_12_solution_selection', 'inst_reason_text');
    expect(instance).toBeDefined();
    expect(instance!.fieldId).toBe('reason_text');
    expect(componentById.get(instance!.componentId)!.componentKind).toBe('text_input');

    const page = getDeclarationPageByStandardPageId('page_12_solution_selection');
    const contentIds = page!.instances
      .filter(inst => componentById.get(inst.componentId)!.componentKind === 'content')
      .map(inst => inst.fieldId);
    expect(contentIds).toEqual(['chart_note_12_01', 'solution_selection_instruction', 'plan_table']);
  });

  it('页面事实记录任务规则：必答字段与实验次数规则不新增', () => {
    const designPage = getDeclarationPageByStandardPageId('page_05_plan_generation');
    const requiredFact = designPage!.facts.find(fact => fact.id === 'fact_required_fields');
    expect(requiredFact).toBeDefined();
    expect(requiredFact!.description).toContain('input_idea_1');
    expect(requiredFact!.description).toContain('input_idea_3');

    const simulationPage = getDeclarationPageByStandardPageId('page_08_simulation_explore');
    const runsFact = simulationPage!.facts.find(fact => fact.id === 'fact_no_required_runs');
    expect(runsFact).toBeDefined();
    expect(runsFact!.description).toContain('无必做次数');
  });
});

describe('banana 专属实验模型（AC02：原参数与结果为基线）', () => {
  it('模型可解析且参数域为原天数档位（0-15 天，步进 3）', () => {
    const model = resolveExperimentModel('model.banana-browning');
    expect(model.modelVersion).toBe('1.0.0');
    expect(model.params).toHaveLength(1);
    const days = model.params[0];
    expect(days.paramId).toBe('exp_param_days');
    expect(days.paramName).toBe('days');
    expect(days.domain).toEqual({ kind: 'range', min: 0, max: 15, step: 3, unit: '天' });
    expect(days.initialValue).toBe(0);
  });

  it('compute 返回原 RESULT_TABLE 基线（抽查关键科学结论点）', () => {
    const model = resolveExperimentModel('model.banana-browning');
    // 2℃ 海南：6 天 0.35 / 12 天完全变黑（Q5 依据）
    const day6 = model.compute({ days: 6 }) as { day: number; results: Array<{ origin: string; temperature: string; browning: number }> };
    expect(day6.day).toBe(6);
    const hainan2At6 = day6.results.find(r => r.origin === '海南' && r.temperature === '2℃');
    expect(hainan2At6!.browning).toBe(0.35);
    const phil2At6 = day6.results.find(r => r.origin === '菲律宾' && r.temperature === '2℃');
    expect(phil2At6!.browning).toBe(0.65);

    const day12 = model.compute({ days: 12 }) as typeof day6;
    const hainan2At12 = day12.results.find(r => r.origin === '海南' && r.temperature === '2℃');
    expect(hainan2At12!.browning).toBe(1);
    // 10℃ 海南 12 天 0.23 / 18℃ 海南 12 天 0.4（黑变不超过 30% 的方案依据）
    const hainan10At12 = day12.results.find(r => r.origin === '海南' && r.temperature === '10℃');
    const hainan18At12 = day12.results.find(r => r.origin === '海南' && r.temperature === '18℃');
    expect(hainan10At12!.browning).toBe(0.23);
    expect(hainan18At12!.browning).toBe(0.4);

    const day0 = model.compute({ days: 0 }) as typeof day6;
    expect(day0.results.every(r => r.browning === 0)).toBe(true);
  });

  it('六个条件卡（品种×温度）与原 CONDITIONS 一致', () => {
    const model = resolveExperimentModel('model.banana-browning');
    const day15 = model.compute({ days: 15 }) as { results: Array<{ origin: string; temperature: string }> };
    expect(day15.results.map(r => `${r.origin}-${r.temperature}`)).toEqual([
      '海南-2℃',
      '海南-10℃',
      '海南-18℃',
      '菲律宾-2℃',
      '菲律宾-10℃',
      '菲律宾-18℃',
    ]);
  });

  it('未知 modelId 显式失败（fail-closed）', () => {
    expect(() => resolveExperimentModel('model.unknown')).toThrow(/未知实验模型/);
  });
});
