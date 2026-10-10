import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { buildTaskFieldRegistry } from '@shared/assembly/export/taskRegistry';
import { sha256SyncUtf8 } from '@shared/utils/sha256Sync';
import { routeMileageFieldId } from '@shared/assembly/types';
import { PAGE_CONFIGS } from '../constants/pageConfig';
import { ROUTES, STATIONS } from '../constants/routeData';
import factorOptions from '../constants/factorOptions';
import { NOTICE_ITEMS, NOTICE_CHECKBOX_LABEL } from '../constants/noticesContent';
import { DIALOGUE_MESSAGES } from '../constants/dialogueMessages';
import { G4_TASK_DECLARATION, G4_L2_TRACE_PAGE_IDS } from '../declaration';

/**
 * 四年级任务声明（HCI-CP-08）：12 页身份接缝 + 逻辑页 1-6 实例配置。
 * 材料保真断言直接对 g4 既有常量逐字对照（AC01 可验证形态）。
 */

const findPage = (pageId: string) =>
  G4_TASK_DECLARATION.pages.find(page => page.pageId === pageId)!;

describe('g4 任务声明：结构校验与页身份接缝（AC03）', () => {
  it('通过 validateTaskDeclaration', () => {
    const result = validateTaskDeclaration(
      G4_TASK_DECLARATION,
      BUILTIN_COMPONENT_DECLARATIONS
    );
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('12 页与 mapping PAGE_CONFIGS 逐项对齐（pageId 序列 + order=subPageNum + title）', () => {
    expect(G4_TASK_DECLARATION.pages.map(page => page.pageId)).toEqual(
      PAGE_CONFIGS.map(config => config.pageId)
    );
    G4_TASK_DECLARATION.pages.forEach(page => {
      const config = PAGE_CONFIGS.find(item => item.pageId === page.pageId)!;
      expect(page.order).toBe(config.subPageNum);
    });
  });

  it('taskFamily 与版本身份', () => {
    expect(G4_TASK_DECLARATION.moduleId).toBe('g4-experiment');
    expect(G4_TASK_DECLARATION.taskFamily).toBe('train_ticket_purchase_12page');
    expect(G4_TASK_DECLARATION.declarationVersion).toBe('1.0.0');
    expect(G4_TASK_DECLARATION.contractRefs).toEqual([
      {
        contractId: 'hci-common-l2-contract',
        version: '1.1.0',
        relationship: 'consumes',
      },
    ]);
  });

  it('L2 迁移页集合 = 逻辑页 2-6；页 1/7-12 为 legacy/未迁移页', () => {
    expect(G4_L2_TRACE_PAGE_IDS).toEqual([
      'scenario-intro',
      'problem-identification',
      'factor-analysis',
      'route-analysis',
      'station-recommendation',
    ]);
    // 页 7-12 登记身份但无实例（CP-09/10 接缝）
    [
      'timeline-planning-tutorial',
      'user-solution-design',
      'plan-optimization',
      'ticket-filter',
      'ticket-pricing',
      'task-completion',
    ].forEach(pageId => {
      const page = findPage(pageId);
      expect(page.instances).toEqual([]);
      expect(
        page.facts.some(fact => fact.id.startsWith('fact_pending_migration'))
      ).toBe(true);
    });
  });
});

describe('g4 任务声明：材料保真（AC01，对 g4 常量逐字对照）', () => {
  it('页 1 注意事项：5 条正文 + 勾选文案逐字入声明（含 40 分钟插值占位符）', () => {
    const page = findPage('notices');
    const contents = page.instances.filter(
      inst => inst.componentId === 'hci.content.block'
    );
    expect(contents).toHaveLength(6);
    NOTICE_ITEMS.forEach((item, index) => {
      const body = contents[index]?.content?.body ?? '';
      const expected = item.text.replace('40', '{taskDurationMinutes}');
      expect(body).toBe(expected);
    });
    expect(contents[5]?.content?.body).toBe(NOTICE_CHECKBOX_LABEL);
  });

  it('页 2 情景：正文逐字入声明（旧页面呈现文本锚定）', () => {
    const page = findPage('scenario-intro');
    const intro = page.instances.find(inst => inst.fieldId === 'scenario_content');
    expect(intro?.content?.body).toBe(
      '小明一家住在四川省南充市。暑假快来了,住在成都的舅舅邀请小明一家到那里做客。请你帮小明一起规划出行方案吧!'
    );
  });

  it('页 3 问题识别：对话 9 条（role+正文）逐字入声明；题干=页面呈现文本', () => {
    const page = findPage('problem-identification');
    const dialogueInstances = page.instances.filter(inst =>
      inst.fieldId.startsWith('dialogue_msg_03_')
    );
    expect(dialogueInstances).toHaveLength(DIALOGUE_MESSAGES.length);
    DIALOGUE_MESSAGES.forEach((message, index) => {
      expect(dialogueInstances[index]?.content?.title).toBe(message.role);
      expect(dialogueInstances[index]?.content?.body).toBe(message.text);
    });
    const question = page.instances.find(inst => inst.fieldId === 'input_question_1');
    expect(question?.questionText).toBe('根据左侧对话，请写出接下来小明要探究的科学问题？');
    // 旧 textarea 呈现规则：多行 4 行、200 字上限（presentation 进任务身份）
    expect(question?.presentation).toEqual({ multiline: true, rows: 4, maxLength: 200 });
  });

  it('页 4 因素分析：6 选项 id/label 逐项对齐 factorOptions；提示文案逐字', () => {
    const page = findPage('factor-analysis');
    const factor = page.instances.find(inst => inst.fieldId === 'factor_selection')!;
    // optionId 用标准 option_a..f 形态（展示 'A. xxx' 前缀）；factor 业务 id
    // 转换在适配层（回写 state.selectedFactors 旧形态）
    expect(factor.options).toEqual(
      factorOptions.map((option, index) => ({
        optionId: `option_${String.fromCharCode(97 + index)}`,
        label: option.label,
      }))
    );
    const prompt = page.instances.find(inst => inst.fieldId === 'factor_prompt')!;
    expect(prompt.content?.body).toContain('为解决上述问题,请问小明在购票时需要考虑以下哪些因素?');
  });

  it('页 5 地图：站点/路线材料逐字段对齐 routeData（坐标/分段/全程/可编辑）', () => {
    const page = findPage('route-analysis');
    const map = page.instances.find(inst => inst.fieldId === 'route_map_analysis')!;
    const { stations, routes } = map.routeMap!;
    expect(stations).toEqual(
      STATIONS.map(station => ({
        stationId: station.id,
        name: station.name,
        x: station.x,
        y: station.y,
        ...(station.isCore ? { isCore: true } : {}),
      }))
    );
    expect(routes).toEqual(
      ROUTES.map(route => ({
        routeId: `route_${route.id}`,
        name: route.name,
        color: route.color,
        path: route.path,
        segments: route.segments,
        totalDistance: route.totalDistance,
        ...(route.isEditable ? { mileageEditable: true } : {}),
      }))
    );
  });

  it('页 6 出发站结论：单选 2 选项（站名 label）+理由文本+只读地图', () => {
    const page = findPage('station-recommendation');
    const station = page.instances.find(inst => inst.fieldId === 'station_selection')!;
    expect(station.options).toEqual([
      { optionId: 'option_a', label: '南充北站' },
      { optionId: 'option_b', label: '南充站' },
    ]);
    const reason = page.instances.find(inst => inst.fieldId === 'station_reason')!;
    expect(reason.questionText).toBe('推荐理由');
    expect(reason.presentation).toEqual({ multiline: true, rows: 4 });
    const map = page.instances.find(inst => inst.fieldId === 'route_map_review')!;
    expect(map.routeMap!.routes.every(route => !route.mileageEditable)).toBe(true);
  });
});

describe('g4 运行时 registry（从声明同源构建）', () => {
  it('field registry 覆盖 L2 页关键字段（文本/选择/地图/派生里程）', () => {
    const registry = buildTaskFieldRegistry(
      G4_TASK_DECLARATION,
      BUILTIN_COMPONENT_DECLARATIONS,
      sha256SyncUtf8
    );
    expect(registry.registry_version).toBe('g4-experiment-field-registry-1.0.0');
    expect(registry.module_id).toBe('g4-experiment');

    const problem = registry.pages['problem-identification'];
    expect(problem.fields.input_question_1.field_role).toBe('text_input');
    const factor = registry.pages['factor-analysis'];
    expect(factor.fields.factor_selection.field_role).toBe('checkbox_group');
    expect(Object.keys(factor.fields.factor_selection.options || {})).toEqual(
      factorOptions.map((_, index) => `option_${String.fromCharCode(97 + index)}`)
    );
    const routePage = registry.pages['route-analysis'];
    expect(
      routePage.fields[routeMileageFieldId('route_map_analysis', 'route_1')].field_role
    ).toBe('route_mileage_input');
    expect(
      routePage.fields[routeMileageFieldId('route_map_analysis', 'route_5')].field_role
    ).toBe('route_mileage_input');
    const stationPage = registry.pages['station-recommendation'];
    expect(stationPage.fields.station_selection.options?.option_a.label).toBe(
      '南充北站'
    );
  });

  it('registry hash 稳定（同声明重建逐字节一致）', () => {
    const a = buildTaskFieldRegistry(
      G4_TASK_DECLARATION,
      BUILTIN_COMPONENT_DECLARATIONS,
      sha256SyncUtf8
    );
    const b = buildTaskFieldRegistry(
      G4_TASK_DECLARATION,
      BUILTIN_COMPONENT_DECLARATIONS,
      sha256SyncUtf8
    );
    expect(a.registry_hash).toBe(b.registry_hash);
    expect(a.registry_hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('正文同源（源码级无第二源断言，CP-07 C7R2 纪律）', () => {
  const readPageSource = (fileName: string) =>
    readFileSync(
      resolve(process.cwd(), 'src/submodules/g4-experiment/pages', fileName),
      'utf-8'
    );

  it('页 2 情景正文只在声明（页面源码不含正文特征字面量）', () => {
    expect(readPageSource('Page02_ScenarioIntro.jsx')).not.toContain('小明一家住在四川省南充市');
  });

  it('页 3 题干与对话正文只在声明（页面源码不含特征字面量）', () => {
    const source = readPageSource('Page03_ProblemId.jsx');
    expect(source).not.toContain('根据左侧对话，请写出接下来小明要探究的科学问题');
    expect(source).not.toContain('@小明 你什么时候放暑假呀?');
  });

  it('页 5 说明两段只在声明', () => {
    expect(readPageSource('Page05_RouteAnalysis.jsx')).not.toContain('买火车票首先要考虑出发站');
  });

  it('页 6 叙述与提示只在声明', () => {
    const source = readPageSource('Page06_StationRec.jsx');
    expect(source).not.toContain('小明也正确算出了');
    expect(source).not.toContain('重新查看路线哦');
  });

  it('页 1 注意事项正文只在声明（页面渲染经声明解析）', () => {
    const source = readPageSource('Page01_Notices.jsx');
    expect(source).not.toContain('本次交互课堂总时长约40分钟');
    expect(source).not.toContain('火车票购买任务');
  });
});

describe('部分迁移边界（AC03/AC04：不暴露缺页新模块）', () => {
  it('g4-experiment 不在合同包导出清单（MODULE_EXPORTS）——完整导出归 CP-09/10 后', () => {
    const exportScript = readFileSync(
      resolve(process.cwd(), 'scripts/export-hci-contract-package.ts'),
      'utf-8'
    );
    expect(exportScript).not.toContain("moduleId: 'g4-experiment'");
    expect(exportScript).not.toContain('G4_TASK_DECLARATION');
  });

  it('生产注册表未新增模块（沿用 g4-experiment 既有注册；源码无第二注册）', () => {
    const registry = readFileSync(
      resolve(process.cwd(), 'src/submodules/registry.ts'),
      'utf-8'
    );
    expect(registry).toContain("import('./g4-experiment')");
    // 未注册任何 g4 迁移专用新模块
    expect(registry).not.toContain('g4-experiment-v2');
    expect(registry).not.toContain('g4-declarative');
  });
});
