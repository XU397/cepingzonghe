import { describe, expect, it } from 'vitest';
import {
  G7_BUN_TASK_DECLARATION,
  G7_BUN_DECLARATION_PAGE_CONFIGS,
  getDeclarationPageByStandardPageId,
} from '../declaration';
import { TRACE_PAGE_CONFIGS } from '../mapping';
import { VOLUME_DATA, TEMPERATURES } from '../models';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';
import fieldRegistryJson from '../generated/field-registry.json';
import { simulationTableData } from '../../../utils/simulationData';

/**
 * HCI-CP-07 声明保真测试：13 页拓扑、选项/题干/正文与旧实现一致、
 * 模型数据逐格对齐 simulationTableData（AC01/AC02）。
 */

const instanceCountByComponent = (componentId: string) =>
  G7_BUN_TASK_DECLARATION.pages.reduce(
    (count, page) => count + page.instances.filter(inst => inst.componentId === componentId).length,
    0
  );

const getInstance = (standardPageId: string, instanceId: string) =>
  getDeclarationPageByStandardPageId(standardPageId)?.instances.find(
    inst => inst.instanceId === instanceId
  );

describe('g7-experiment declaration topology (AC01/AC04)', () => {
  it('13 pages with ascending order and stable pageIds', () => {
    expect(G7_BUN_TASK_DECLARATION.pages).toHaveLength(13);
    G7_BUN_TASK_DECLARATION.pages.forEach((page, index) => {
      expect(page.order).toBe(index + 1);
    });
    expect(G7_BUN_TASK_DECLARATION.pages[0].pageId).toBe('intro_notice');
    expect(G7_BUN_TASK_DECLARATION.pages[12].pageId).toBe('page_12_solution_selection');
    // 无独立完成页（末页=方案选择内容页=任务出口）
    expect(G7_BUN_TASK_DECLARATION.moduleId).toBe('g7-experiment');
  });

  it('页码绑定=13 页 subPageNum 1..13（Page_18 提交页码 13）', () => {
    expect(G7_BUN_DECLARATION_PAGE_CONFIGS).toHaveLength(13);
    expect(G7_BUN_DECLARATION_PAGE_CONFIGS[0]).toEqual({ pageId: 'intro_notice', subPageNum: 1, stepIndex: 0 });
    expect(G7_BUN_DECLARATION_PAGE_CONFIGS[12]).toEqual({
      pageId: 'page_12_solution_selection',
      subPageNum: 13,
      stepIndex: 12,
    });
  });

  it('组件实例登记（登记口径）：content×29（HCI-CP-14 增 inst_plan_table）/ text×11 / multi×1 / single×3 / experiment×4', () => {
    expect(instanceCountByComponent('hci.content.block')).toBe(29);
    expect(instanceCountByComponent('hci.text.input')).toBe(11);
    expect(instanceCountByComponent('hci.choice.multi')).toBe(1);
    expect(instanceCountByComponent('hci.choice.single')).toBe(3);
    expect(instanceCountByComponent('hci.experiment.simulation')).toBe(4);
  });

  it('trace 页配置与声明页同源（12 流程页 standardPageId 全部在声明中）', () => {
    TRACE_PAGE_CONFIGS.forEach(config => {
      const page = getDeclarationPageByStandardPageId(config.standardPageId);
      expect(page, config.standardPageId).toBeTruthy();
    });
  });
});

describe('g7-experiment declaration content fidelity (AC02)', () => {
  it('因素选择 6 选项（发酵时长/酵母用量/发酵温度/白糖用量/揉面力度/食用油用量）', () => {
    const factor = getInstance('page_03_factor_selection', 'inst_factor_selection');
    expect(factor?.options?.map(o => o.label)).toEqual([
      '发酵时长',
      '酵母用量',
      '发酵温度',
      '白糖用量',
      '揉面力度',
      '食用油用量',
    ]);
  });

  it('Q1/Q2/Q3 选项与旧页面逐项对齐（5/8/5 项）', () => {
    const q1 = getInstance('page_09_experiment_question_1', 'question_1');
    expect(q1?.options?.map(o => o.label)).toEqual(['20°C', '25°C', '30°C', '35°C', '40°C']);
    const q2 = getInstance('page_10_experiment_question_2', 'question_2');
    expect(q2?.options?.map(o => o.label)).toEqual([
      '1小时', '2小时', '3小时', '4小时', '5小时', '6小时', '7小时', '8小时',
    ]);
    const q3 = getInstance('page_11_experiment_question_3', 'question_3');
    expect(q3?.options?.map(o => o.label)).toEqual(['20°C', '25°C', '30°C', '35°C', '40°C']);
  });

  it('题干=旧页面呈现文本逐字（含原文空格）', () => {
    expect(getInstance('page_02_question_generation', 'inst_input_question_1')?.questionText).toBe(
      '根据左侧对话，请写出接下来小明要探究的科学问题？'
    );
    expect(getInstance('page_09_experiment_question_1', 'question_1')?.questionText).toBe(
      '问题1: 通过模拟实验表明，发酵3小时后， 在下列哪个温度条件下，面团发酵后的体积最大？'
    );
    expect(getInstance('page_10_experiment_question_2', 'question_2')?.questionText).toBe(
      '问题2: 通过模拟实验表明，在 35°C 时，面团需要多长时间，能够发酵到95ml？'
    );
    expect(getInstance('page_11_experiment_question_3', 'question_3')?.questionText).toBe(
      '问题3: 通过模拟实验表明，在下列哪个温度下，发酵一直在进行，但比较缓慢？'
    );
  });

  it('对话正文 10 条（"|" 分隔）与旧 dialogueMessages 逐条一致', () => {
    const body = getInstance('page_02_question_generation', 'inst_chat_dialogue')?.content?.body || '';
    const lines = body.split('|');
    expect(lines).toHaveLength(10);
    expect(lines[0]).toBe('爸爸妈妈，我发现我蒸的馒头和你们做的不一样，不香又有点软，不够有嚼劲。');
    expect(lines[3]).toBe('第一次做已经很棒了！可能是面团过度发酵了。你掰开馒头，里面是不是有很多大孔？');
    expect(lines[9]).toBe('这可不好说，我都是凭经验，你可以去查查。');
  });

  it('文本呈现约束逐实例（Q1 200/想法 300×3/理由多行 3 行）', () => {
    expect(getInstance('page_02_question_generation', 'inst_input_question_1')?.presentation).toEqual({
      multiline: true,
      rows: 4,
      maxLength: 200,
    });
    (['inst_input_idea_1', 'inst_input_idea_2', 'inst_input_idea_3'] as const).forEach(id => {
      expect(getInstance('page_05_plan_generation', id)?.presentation).toEqual({
        multiline: true,
        maxLength: 300,
      });
    });
    expect(getInstance('page_12_solution_selection', 'inst_reason_text')?.presentation).toEqual({
      multiline: true,
      rows: 3,
    });
  });

  it('实验模型引用=蒸馒头专属（model.bun-fermentation@1.0.0，runLabel=计时开始）', () => {
    const explore = getInstance('page_08_simulation_explore', 'bun_fermentation');
    expect(explore?.experimentModel).toEqual({ modelId: 'model.bun-fermentation', modelVersion: '1.0.0' });
    expect(explore?.presentation?.runLabel).toBe('计时开始');
  });

  it('模型体积表与 simulationTableData 逐格一致（40 格）', () => {
    let checked = 0;
    Object.keys(simulationTableData.volumeData).forEach(timeKey => {
      const time = Number(timeKey);
      TEMPERATURES.forEach(temp => {
        expect(VOLUME_DATA[time]?.[temp]).toBe(simulationTableData.volumeData[timeKey][temp]);
        checked += 1;
      });
    });
    expect(checked).toBeGreaterThanOrEqual(40);
  });

  it('科学结论抽查（AC02 依据点）', () => {
    // 3 小时 25°C 体积最大（105ml）——Q1 答案依据
    expect(VOLUME_DATA[3][25]).toBe(105);
    // 35°C 发酵到 95ml 需 3 小时（Q2 依据：3h=95）
    expect(VOLUME_DATA[3][35]).toBe(95);
    // 20°C 持续缓慢增长（Q3 依据）
    expect(VOLUME_DATA[8][20]).toBe(115);
    // 40°C 几乎不发酵（70→74）
    expect(VOLUME_DATA[8][40]).toBe(74);
  });
});

describe('g7-experiment generated artifacts identity', () => {
  it('generated 身份与声明版本一致（HCI-CP-14 起为 1.3.1，registry 补 plan_table；此前 1.3.0 页型改名 / 1.2.0 canonical 对齐 Jackson 非 BMP 转义）', () => {
    expect(G7_BUN_TASK_DECLARATION.declarationVersion).toBe('1.3.1');
    expect(runtimeArtifacts.declarationVersion).toBe('1.3.1');
    expect(runtimeArtifacts.moduleId).toBe('g7-experiment');
    expect(runtimeArtifacts.fieldRegistryVersion).toBe('g7-experiment-field-registry-1.3.1');
    expect(runtimeArtifacts.contentRegistryVersion).toBe('g7-experiment-content-registry-1.3.1');
  });
});

describe('g7-experiment HCI-CP-14 page_12 plan_table registry 补声明（BE-11 发现 3）', () => {
  // 运行时事实（CP-13 真实落库 te_CP13BUN_hc_mark page_num=113）：方案页
  // 事件流发射 ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW（field_id=
  // plan_table，target_id=page_12_solution_row_*）——共享 logger 的
  // dynamicTable 采集字段。1.3.0 及此前 registry 漏收该字段，backend
  // validateRegistryIdentifiers 对未声明 field_id fail-closed
  // （HCI_UNKNOWN_REGISTRY_IDENTIFIER，BE-11 bun 1.13 行 FAILED）。
  // banana/honey 同位页均声明 plan_table（inst_plan_table）。
  it('page_12_solution_selection 声明 inst_plan_table 实例（fieldId=plan_table，对齐 banana/honey 同位形态）', () => {
    const instance = getInstance('page_12_solution_selection', 'inst_plan_table');
    expect(instance?.fieldId).toBe('plan_table');
    expect(instance?.componentId).toBe('hci.content.block');
  });

  it('generated field-registry 的 page_12 fields 含 plan_table（backend 同源口径：声明缺失→fatal）', () => {
    const field = (fieldRegistryJson.pages as Record<string, any>).page_12_solution_selection.fields.plan_table;
    expect(field).toBeTruthy();
    expect(field.instance_id).toBe('inst_plan_table');
    expect(field.field_role).toBe('content_block');
  });

  it('运行时发射字段集合 ⊆ registry 声明（page_12：ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW 的 field_id=plan_table + solution_reason）', () => {
    const declared = Object.keys(
      (fieldRegistryJson.pages as Record<string, any>).page_12_solution_selection.fields
    );
    // 运行时实际发射的 field_id 集合（Page13SolutionSelection + 共享
    // dynamicTable logger；与 BE-11 cross-repo-findings 运行时 mark 一致）
    const emittedFieldIds = ['plan_table', 'solution_reason'];
    emittedFieldIds.forEach(fieldId => {
      expect(declared, `emitted field_id "${fieldId}" must be declared`).toContain(fieldId);
    });
  });
});
