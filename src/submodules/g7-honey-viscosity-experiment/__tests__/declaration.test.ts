import { describe, expect, it } from 'vitest';
import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import {
  G7_HONEY_TASK_DECLARATION,
  HONEY_DECLARATION_PAGE_CONFIGS,
  getDeclarationPageByStandardPageId,
} from '../declaration';
import { resolveExperimentModel } from '../models';
import {
  PAGE_CONFIGS,
  QUESTION_OPTIONS_MAP,
  QUESTION_TEXT_MAP,
  TRACE_PAGE_CONFIGS,
  getTracePageConfigByStandardPageId,
} from '../mapping';

/**
 * HCI-CP-06 S1：蜂蜜黏度任务声明（同源配置唯一源）。
 *
 * 声明是蜂蜜模块迁移的组装定义：页面、字段、选项、素材与实验模型
 * 身份均从本声明导出；页面实现消费声明渲染（共享组件+蜂蜜专有部件），
 * 不再在页面内各自维护题干/选项常量。
 *
 * 蜂蜜与 banana 的任务差异（AC02/AC04 逐项锁定）：
 * - 因素选择 6 个候选因素（banana 为 4 个）；
 * - Q1/Q4 文本无字数上限（banana Q1 为 200）；
 * - D1 自由实验页必做 1 次实验（banana 为 0，可跳过）；
 * - D2 分析页只必答选择（实验可选观察）；
 * - 实验参数为温度（25-45℃ 步进 5），结果为四量筒落球时间。
 */

const componentById = new Map(BUILTIN_COMPONENT_DECLARATIONS.map(c => [c.componentId, c]));

describe('蜂蜜任务声明结构（S1）', () => {
  it('通过 validateTaskDeclaration 结构校验', () => {
    const result = validateTaskDeclaration(G7_HONEY_TASK_DECLARATION, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('声明覆盖 14 个映射页：1 注意事项 + 13 科学探究流程页（含独立完成页）', () => {
    expect(G7_HONEY_TASK_DECLARATION.pages).toHaveLength(14);

    const pageIds = G7_HONEY_TASK_DECLARATION.pages.map(page => page.pageId);
    expect(pageIds[0]).toBe('intro_notice');
    // 13 个流程页的 pageId 与 TRACE_PAGE_CONFIGS 的 standardPageId 一一对应
    const standardPageIds = TRACE_PAGE_CONFIGS.map(config => config.standardPageId);
    expect(pageIds.slice(1)).toEqual(standardPageIds);
    expect(pageIds).toContain('page_13_task_finish');

    // order 从 1 起且严格递增
    const orders = G7_HONEY_TASK_DECLARATION.pages.map(page => page.order);
    expect(orders).toEqual(Array.from({ length: 14 }, (_, index) => index + 1));
  });

  it('moduleId/任务族与合同引用', () => {
    expect(G7_HONEY_TASK_DECLARATION.moduleId).toBe('g7-honey-viscosity-experiment');
    expect(G7_HONEY_TASK_DECLARATION.moduleName).toBe('7年级蜂蜜黏度科学探究');
    expect(G7_HONEY_TASK_DECLARATION.declarationVersion).toBe('1.5.1'); // HCI-CP-14 补重置/再运行场景事实（此前 1.5.0 页型改名）
    expect(G7_HONEY_TASK_DECLARATION.taskFamily).toBe('science_inquiry_13page');
    expect(G7_HONEY_TASK_DECLARATION.contractRefs).toEqual([
      { contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' },
    ]);
  });

  it('13 个流程页 page_type=HONEY_<拓扑语义>（HCI-CP-13 非保留名；TRACE_PAGE_CONFIGS 同源）', () => {
    for (const config of TRACE_PAGE_CONFIGS) {
      const page = getDeclarationPageByStandardPageId(config.standardPageId);
      expect(page, config.standardPageId).toBeDefined();
      expect(page!.pageType).toBe(config.pageType);
    }
  });

  it('页码绑定与蜂蜜 mapping PAGE_CONFIGS 对齐（standardPageId↔legacyPageId）', () => {
    expect(HONEY_DECLARATION_PAGE_CONFIGS).toHaveLength(14);

    for (const binding of HONEY_DECLARATION_PAGE_CONFIGS) {
      const traceConfig = getTracePageConfigByStandardPageId(binding.pageId);
      const legacyPageId = binding.pageId === 'intro_notice' ? 'intro_notice' : traceConfig!.legacyPageId;
      const mappingConfig = PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
      expect(mappingConfig, legacyPageId).toBeDefined();
      expect(binding.subPageNum).toBe(mappingConfig!.subPageNum);
      expect(binding.stepIndex).toBe(mappingConfig!.stepIndex);
    }

    // 注意事项页为第 1 页；独立完成页为第 14 页
    const notice = HONEY_DECLARATION_PAGE_CONFIGS.find(p => p.pageId === 'intro_notice');
    const finish = HONEY_DECLARATION_PAGE_CONFIGS.find(p => p.pageId === 'page_13_task_finish');
    expect(notice!.subPageNum).toBe(1);
    expect(finish!.subPageNum).toBe(14);
  });
});

describe('蜂蜜声明交互实例与选项保真（AC01/AC02）', () => {
  const findInstance = (pageId: string, instanceId: string) => {
    const page = getDeclarationPageByStandardPageId(pageId);
    return page?.instances.find(inst => inst.instanceId === instanceId);
  };

  it('page_02_question_generation：科学问题为文本实例（fieldId=input_question_1，多行无字数上限=蜂蜜原规则）', () => {
    const instance = findInstance('page_02_question_generation', 'inst_input_question_1');
    expect(instance).toBeDefined();
    expect(instance!.fieldId).toBe('input_question_1');
    expect(componentById.get(instance!.componentId)!.componentKind).toBe('text_input');
    expect(instance!.questionText).toBe(QUESTION_TEXT_MAP.Q1);
    expect(instance!.placeholder).toBe('请在此处输入你的回答...');
    expect(instance!.presentation).toEqual({ multiline: true, rows: 4 });
  });

  it('page_03_factor_selection：因素选择为多选实例且 6 个候选因素保真（AC04：与 banana 4 选项不串用）', () => {
    const instance = findInstance('page_03_factor_selection', 'inst_factor_selection');
    expect(instance).toBeDefined();
    expect(instance!.fieldId).toBe('factor_selection');
    expect(componentById.get(instance!.componentId)!.componentKind).toBe('multi_choice');
    expect(instance!.options).toEqual([
      { optionId: 'option_a', label: '含水量' },
      { optionId: 'option_b', label: '环境湿度' },
      { optionId: 'option_c', label: '人为搅拌' },
      { optionId: 'option_d', label: '微生物发酵' },
      { optionId: 'option_e', label: '倾倒速度' },
      { optionId: 'option_f', label: '掺入杂质' },
    ]);
    // 五条资料卡内容身份进入声明（旧 contentIds 同源，含蜂蜜专属素材）
    const page = getDeclarationPageByStandardPageId('page_03_factor_selection');
    const materialIds = page!.instances
      .filter(inst => componentById.get(inst.componentId)!.componentKind === 'content')
      .map(inst => inst.fieldId);
    expect(materialIds).toEqual([
      'resource_card_brewing',
      'resource_card_viscosity',
      'resource_card_qa',
      'resource_card_storage',
      'resource_card_adulteration',
      'reading_instruction',
    ]);
  });

  it('page_05_plan_generation：三个想法文本实例字段独立（300 字上限=蜂蜜原规则）', () => {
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
    for (const instance of ideaInstances) {
      expect(instance.presentation).toEqual({ multiline: true, maxLength: 300 });
    }
  });

  it('page_06_method_evaluation：六个优缺点文本实例字段独立（多行无字数上限=蜂蜜原规则）', () => {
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
    // 蜂蜜专属三方法材料（观察法/落球法/流速法）进入声明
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

  it('page_08 与三个分析页装载蜂蜜专属实验模型（instanceId=honey_viscosity）', () => {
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
      expect(experimentInstance!.instanceId).toBe('honey_viscosity');
      expect(experimentInstance!.experimentModel).toEqual({
        modelId: 'model.honey-viscosity',
        modelVersion: '1.0.0',
      });
      // 蜂蜜原运行按钮文案进声明（呈现层任务内容，变更须升版）
      expect(experimentInstance!.presentation).toEqual({ runLabel: '计时开始' });
    }
  });

  it('三个分析页的单选实例选项与 mapping QUESTION_OPTIONS_MAP 保真对齐', () => {
    const cases: Array<{ pageId: string; fieldId: string; questionCode: string }> = [
      { pageId: 'page_09_experiment_question_1', fieldId: 'question_1', questionCode: 'Q5' },
      { pageId: 'page_10_experiment_question_2', fieldId: 'question_2', questionCode: 'Q6' },
      { pageId: 'page_11_experiment_question_3', fieldId: 'question_3', questionCode: 'Q7' },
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
    }
  });

  it('page_12_solution_selection：理由为文本实例（500 字上限=蜂蜜原规则）且图表/方案表格为专有内容身份', () => {
    const instance = findInstance('page_12_solution_selection', 'inst_reason_text');
    expect(instance).toBeDefined();
    expect(instance!.fieldId).toBe('reason_text');
    expect(componentById.get(instance!.componentId)!.componentKind).toBe('text_input');
    expect(instance!.presentation).toEqual({ multiline: true, rows: 2, maxLength: 500 });

    const page = getDeclarationPageByStandardPageId('page_12_solution_selection');
    const contentIds = page!.instances
      .filter(inst => componentById.get(inst.componentId)!.componentKind === 'content')
      .map(inst => inst.fieldId);
    // chart_evidence_1 进入声明（CHART_HOVER 的 chart_id 注册源）；
    // 理由输入的操作说明（至少4个字）同源声明（R3-1 纪律）
    expect(contentIds).toEqual([
      'chart_evidence_1',
      'solution_selection_instruction_12_01',
      'plan_table',
      'plan_table_instruction',
      'reason_instruction',
    ]);
  });

  it('页面事实记录任务规则：D1 必做 1 次实验、D2 只必答选择（蜂蜜自有规则，不新增）', () => {
    const simulationPage = getDeclarationPageByStandardPageId('page_08_simulation_explore');
    const runsFact = simulationPage!.facts.find(fact => fact.id === 'fact_required_experiment_count');
    expect(runsFact).toBeDefined();
    expect(runsFact!.description).toContain('1 次实验');

    const analysisPage = getDeclarationPageByStandardPageId('page_09_experiment_question_1');
    const requiredFact = analysisPage!.facts.find(fact => fact.id === 'fact_required_fields');
    expect(requiredFact).toBeDefined();
    expect(requiredFact!.description).toContain('question_1');
    expect(requiredFact!.description).toContain('可选');

    const designPage = getDeclarationPageByStandardPageId('page_05_plan_generation');
    const designFact = designPage!.facts.find(fact => fact.id === 'fact_required_fields');
    expect(designFact!.description).toContain('input_idea_1');
    expect(designFact!.description).toContain('input_idea_3');
  });

  it('C6R1：对话完整正文与表格操作说明进入声明（页面同源消费的唯一源）', () => {
    const chat = findInstance('page_02_question_generation', 'inst_chat_dialogue');
    expect(chat?.content?.body?.split('|')).toHaveLength(9);
    expect(chat?.content?.body).toContain('蜂蜜是要避光保存的');
    expect(chat?.content?.body?.endsWith('好的！')).toBe(true);

    const tableHint = findInstance('page_12_solution_selection', 'inst_plan_table_instruction');
    expect(tableHint?.content?.body).toBe('点击"新增"按钮可以添加多个方案，点击"删除"按钮可以删去该方案');
  });

  it('注意事项正文进入声明（{taskDurationMinutes} 占位符，不写死分钟数）', () => {
    const page = getDeclarationPageByStandardPageId('intro_notice');
    const bodies = page!.instances
      .filter(inst => componentById.get(inst.componentId)!.componentKind === 'content')
      .map(inst => inst.content!.body);
    expect(bodies).toHaveLength(4);
    expect(bodies.join('\n')).toContain('{taskDurationMinutes}');
    expect(bodies.join('\n')).toContain('蜂蜜黏度');
    expect(bodies.join('\n')).toContain('不要在准备不足时提前进入下一页');
  });
});

describe('HCI-CP-14 page_08 重置/再运行场景事实（CP-13 F-S1 补齐）', () => {
  // CP-13 终审 F-S1：真实重跑 1.09 链仅单次执行（EXECUTE_EXP=1/
  // RESET_EXP=0/SET_EXP_PARAM=0），重置+再运行场景未在包内容中——本票
  // 在 page_08（D1 必做实验页）补场景事件定义（升版 1.5.1），并由
  // cp14 重跑工具链真实覆盖（DB mark 含 RESET_EXP 链）。
  it('page_08_simulation_explore 声明 fact_reset_rerun_scenario（actionable_object，含 RESET_EXP 链形态）', () => {
    const page = getDeclarationPageByStandardPageId('page_08_simulation_explore');
    const fact = page?.facts.find(f => f.id === 'fact_reset_rerun_scenario');
    expect(fact).toBeDefined();
    expect(fact!.kind).toBe('actionable_object');
    expect(fact!.sourceInstanceId).toBe('honey_viscosity');
    expect(fact!.description).toContain('RESET_EXP');
    expect(fact!.description).toContain('run_seq');
  });

  it('场景事实与既有单次执行语义并存（required_experiment_count=1 门槛不变）', () => {
    const page = getDeclarationPageByStandardPageId('page_08_simulation_explore');
    const constraint = page?.facts.find(f => f.id === 'fact_required_experiment_count');
    expect(constraint?.description).toContain('EXECUTE_EXP 计数 ≥ 1');
  });
});

describe('蜂蜜专属实验模型（AC02/AC04：原参数与结果为基线，不串用香蕉定义）', () => {
  it('模型可解析且参数域为原温度档位（25-45℃，步进 5）', () => {
    const model = resolveExperimentModel('model.honey-viscosity');
    expect(model.modelVersion).toBe('1.0.0');
    expect(model.displayName).toBe('蜂蜜黏度模拟实验');
    expect(model.params).toHaveLength(1);
    const temperature = model.params[0];
    expect(temperature.paramId).toBe('exp_param_temperature');
    expect(temperature.paramName).toBe('温度');
    expect(temperature.domain).toEqual({ kind: 'range', min: 25, max: 45, step: 5, unit: '℃' });
    expect(temperature.initialValue).toBe(25);
  });

  it('compute 返回原 FALL_TIME_DATA 基线（抽查关键科学结论点=Q5/Q6/Q7 依据）', () => {
    const model = resolveExperimentModel('model.honey-viscosity');
    // Q5 依据：40℃ 下含水量 15% 下落时间最长（16.5→2.7→... 15% 恒最慢）
    const at40 = model.compute({ 温度: 40 }) as {
      water_content_options: number[];
      temperature: number;
      fall_times: number[];
    };
    expect(at40.temperature).toBe(40);
    expect(at40.water_content_options).toEqual([15, 17, 19, 21]);
    expect(at40.fall_times).toEqual([2.7, 1.1, 0.6, 0.4]);
    expect(Math.max(...at40.fall_times)).toBe(at40.fall_times[0]);

    // Q6 依据：含水量 15% 时 45℃ 首次小于 5 秒（25℃16.5 / 30℃8.6 / 35℃4.8 / 40℃2.7）
    const at35 = model.compute({ 温度: 35 }) as typeof at40;
    const at45 = model.compute({ 温度: 45 }) as typeof at40;
    expect(at35.fall_times[0]).toBe(4.8);
    expect(at45.fall_times[0]).toBe(1.6);

    // Q7 依据：25℃ 全档与 45℃ 全档（变化速度较慢=17%）
    expect(at45.fall_times).toEqual([1.6, 0.7, 0.4, 0.3]);
  });

  it('compute 输出结构 = 旧 EXECUTE_EXP metadata 形态（result_snapshot 语义等价）', () => {
    const model = resolveExperimentModel('model.honey-viscosity');
    const result = model.compute({ 温度: 25 }) as Record<string, unknown>;
    expect(Object.keys(result)).toEqual(['water_content_options', 'temperature', 'fall_times']);
    expect(result.fall_times).toEqual([16.5, 5.7, 2.9, 1.5]);
  });

  it('未知 modelId 显式失败（fail-closed）', () => {
    expect(() => resolveExperimentModel('model.unknown')).toThrow(/未知实验模型/);
  });
});
