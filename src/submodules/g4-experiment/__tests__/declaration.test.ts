import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { buildTaskFieldRegistry } from '@shared/assembly/export/taskRegistry';
import { sha256SyncUtf8 } from '@shared/utils/sha256Sync';
import { routeMileageFieldId } from '@shared/assembly/types';
import { PAGE_CONFIGS } from '../constants/pageConfig.js';
import { TRAIN_SCHEDULES } from '../constants/trainSchedules.js';
import { ROUTES, STATIONS } from '../constants/routeData';
import factorOptions from '../constants/factorOptions';
import TASK_BLOCKS from '../constants/taskBlocks';
import { NOTICE_ITEMS, NOTICE_CHECKBOX_LABEL } from '../constants/noticesContent';
import { DIALOGUE_MESSAGES } from '../constants/dialogueMessages';
import {
  G4_TASK_DECLARATION,
  G4_L2_TRACE_PAGE_IDS,
  G4_TIMELINE_ITEMS,
  G4_TIMELINE_TRACKS,
} from '../declaration';

/**
 * 四年级任务声明（HCI-CP-08 建骨架，HCI-CP-09 补页 7-9，HCI-CP-10 补页
 * 10-12 形成完整十二页）：12 页实例配置 + 正式导出接入。材料保真断言
 * 直接对 g4 既有常量与旧页面正文逐字对照（AC01 可验证形态）。
 */

const findPage = (pageId: string) =>
  G4_TASK_DECLARATION.pages.find(page => page.pageId === pageId)!;

const readLegacyPageSource = (fileName: string) =>
  readFileSync(
    resolve(process.cwd(), 'src/submodules/g4-experiment/pages', fileName),
    'utf-8'
  );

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

  it('taskFamily 与版本身份（CP-10 补页 10-12 实例 → 升版 1.2.0）', () => {
    expect(G4_TASK_DECLARATION.moduleId).toBe('g4-experiment');
    expect(G4_TASK_DECLARATION.taskFamily).toBe('train_ticket_purchase_12page');
    expect(G4_TASK_DECLARATION.declarationVersion).toBe('1.2.0');
    expect(G4_TASK_DECLARATION.contractRefs).toEqual([
      {
        contractId: 'hci-common-l2-contract',
        version: '1.1.0',
        relationship: 'consumes',
      },
    ]);
  });

  it('L2 迁移页集合 = 逻辑页 2-12（CP-10 补页 10-12）；页 1 注意事项为唯一 legacy 页', () => {
    expect(G4_L2_TRACE_PAGE_IDS).toEqual([
      'scenario-intro',
      'problem-identification',
      'factor-analysis',
      'route-analysis',
      'station-recommendation',
      'timeline-planning-tutorial',
      'user-solution-design',
      'plan-optimization',
      'ticket-filter',
      'ticket-pricing',
      'task-completion',
    ]);
    // 全部 L2 页有实例（页 10-12 由 CP-10 补齐），无 pending 接缝事实残留
    G4_TASK_DECLARATION.pages
      .filter(page => page.pageId !== 'notices')
      .forEach(page => {
        expect(page.instances.length).toBeGreaterThan(0);
        expect(page.facts.some(fact => fact.id.startsWith('fact_pending_migration'))).toBe(
          false
        );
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

describe('g4 任务声明：页 7-9 材料保真（AC01/AC02，对 g4 常量与旧页面正文逐字对照）', () => {
  it('时间线活动集合/轨道原值对齐 taskBlocks（五项活动、时长、itemId 连续）', () => {
    expect(G4_TIMELINE_ITEMS).toEqual(
      TASK_BLOCKS.map((block, index) => ({
        itemId: block.id,
        label: block.label,
        durationMinutes: block.duration,
        orderIndex: index + 1,
      }))
    );
    expect(G4_TIMELINE_ITEMS.map(item => item.durationMinutes)).toEqual([1, 10, 2, 2, 6]);
    expect(G4_TIMELINE_TRACKS.map(track => track.trackId)).toEqual([
      'track_main',
      'track_sub',
    ]);
  });

  it('页 7 拖拽演示：描述/注释/演示说明/演示区标签逐字为旧页面正文', () => {
    const page = findPage('timeline-planning-tutorial');
    const legacySource = readLegacyPageSource('Page07_TimelineTutorial.jsx');
    const description = page.instances.find(inst => inst.fieldId === 'page7_description')!;
    expect(description.content!.body.split('|')).toEqual([
      '小明还要思考从家出发的时间。起床后，他要完成以下5件事：',
      '① 洗水壶（1分钟）',
      '② 用水壶烧热水（10分钟）',
      '③ 灌水到保温杯（2分钟）',
      '④ 整理背包（2分钟）',
      '⑤ 吃早饭（6分钟）',
      '。',
    ]);
    // 每段正文都能在旧页面源码中逐字找到（无重写、无删改）
    description.content!.body.split('|').forEach(section => {
      if (section.length > 0) {
        expect(legacySource).toContain(section);
      }
    });
    const note = page.instances.find(inst => inst.fieldId === 'page7_note')!;
    expect(note.content!.body).toBe(
      '【注】以下5个长方条分别代表上述①-⑤事件，其长度与事件所用时间对应，可拖动至作答区域完成方案设计。'
    );
    expect(legacySource).toContain('【注】以下5个长方条');
    const guide = page.instances.find(inst => inst.fieldId === 'page7_demo_guide')!;
    expect(guide.content!.body.split('|')).toEqual([
      '请点击',
      '播放演示',
      '查看操作动画。动画表示：小明按①、②、⑤、③顺序依次完成4件事，在完成②的同时完成④，总用时为19分钟。',
    ]);
    expect(legacySource).toContain(
      '动画表示：小明按①、②、⑤、③顺序依次完成4件事，在完成②的同时完成④，总用时为19分钟。'
    );
    const zoneLabel = page.instances.find(
      inst => inst.fieldId === 'page7_demo_zone_label'
    )!;
    expect(zoneLabel.content!.body).toBe('时间安排区（请拖入此处）');
    // 演示示例总用时数值与声明正文一致锚定（页面常量 19 不得分叉）
    const tutorialPageSource = readLegacyPageSource('TimelineTutorialPage.jsx');
    expect(tutorialPageSource).toContain("DEMO_TOTAL_MINUTES = '19'");
    expect(guide.content!.body).toContain('总用时为19分钟');
  });

  it('页 8 方案设计：提示语逐字为旧页面正文；两方案实例同配置', () => {
    const page = findPage('user-solution-design');
    const legacySource = readLegacyPageSource('Page08_SolutionDesign.jsx');
    const prompt = page.instances.find(inst => inst.fieldId === 'page8_prompt')!;
    expect(prompt.content!.body).toBe('请你拖动长方条，帮小明设计两种不同的事情安排方案吧。');
    expect(legacySource).toContain('请你拖动长方条，帮小明设计两种不同的事情安排方案吧。');
    const taskList = page.instances.find(inst => inst.fieldId === 'page8_task_list')!;
    expect(taskList.content!.body).toBe(
      '① 洗水壶（1分钟）|② 用水壶烧热水（10分钟）|③ 灌水到保温杯（2分钟）|④ 整理背包（2分钟）|⑤ 吃早饭（6分钟）'
    );
    taskList.content!.body.split('|').forEach(section => {
      expect(legacySource).toContain(section);
    });
    const planOne = page.instances.find(inst => inst.instanceId === 'inst_solution_plan_one')!;
    const planTwo = page.instances.find(inst => inst.instanceId === 'inst_solution_plan_two')!;
    expect(planOne.questionText).toBe('方案一（请拖入此处）');
    expect(planTwo.questionText).toBe('方案二（请拖入此处）');
    expect(planOne.timeline).toEqual({
      items: G4_TIMELINE_ITEMS.map(item => ({ ...item })),
      tracks: G4_TIMELINE_TRACKS.map(track => ({ ...track })),
    });
    expect(planTwo.timeline).toEqual(planOne.timeline);
    const timeOne = page.instances.find(inst => inst.fieldId === 'solution_one_time')!;
    expect(timeOne.presentation).toEqual({ maxLength: 3 });
    expect(page.instances.find(inst => inst.fieldId === 'solution_two_time')!.presentation).toEqual(
      { maxLength: 3 }
    );
  });

  it('页 9 方案评估：描述/是否最优选项/改进方案实例（条件分支不删）', () => {
    const page = findPage('plan-optimization');
    const legacySource = readLegacyPageSource('Page09_PlanOptimize.jsx');
    const description = page.instances.find(inst => inst.fieldId === 'page9_description')!;
    expect(description.content!.body).toBe('如下图，小明也提出了一种安排方案。');
    expect(legacySource).toContain('如下图，小明也提出了一种安排方案。');
    const optimal = page.instances.find(inst => inst.instanceId === 'inst_plan_optimal')!;
    expect(optimal.questionText).toBe('请问小明的方案是否是用时最短的方案？');
    expect(optimal.options).toEqual([
      { optionId: 'option_a', label: '是' },
      { optionId: 'option_b', label: '否' },
    ]);
    expect(optimal.required).toBeUndefined();
    const improved = page.instances.find(inst => inst.instanceId === 'inst_improved_plan')!;
    expect(improved.questionText).toBe('改进方案（请拖入此处）');
    expect(improved.timeline).toEqual({
      items: G4_TIMELINE_ITEMS.map(item => ({ ...item })),
      tracks: G4_TIMELINE_TRACKS.map(track => ({ ...track })),
    });
    // 小明方案示例总用时数值锚定（页面常量 15 与只读展示一致）
    const optimizePageSource = readLegacyPageSource('PlanOptimizePage.jsx');
    expect(optimizePageSource).toContain("XIAOMING_TOTAL_MINUTES = '15'");
    const xiaomingFact = page.facts.find(fact => fact.id === 'fact_page9_xiaoming_plan');
    expect(xiaomingFact?.description).toContain('15 分钟');
  });

  it('修复轮 F4：页 7-9 标题/标签/aria 文案实例逐字为旧页面正文（材料保真）', () => {
    // 三页标题同文（旧页面 h1 逐字）
    ['timeline-planning-tutorial', 'user-solution-design', 'plan-optimization'].forEach(
      pageId => {
        const page = findPage(pageId);
        const title = page.instances.find(inst =>
          inst.fieldId.endsWith('_title')
        )!;
        expect(title.content!.body).toBe('火车购票：出发时间');
        const legacyFile = {
          'timeline-planning-tutorial': 'Page07_TimelineTutorial.jsx',
          'user-solution-design': 'Page08_SolutionDesign.jsx',
          'plan-optimization': 'Page09_PlanOptimize.jsx',
        }[pageId]!;
        expect(readLegacyPageSource(legacyFile)).toContain('火车购票：出发时间');
      }
    );
    // 页 7 演示区标签组（旧 Page07 逐字）
    const page7 = findPage('timeline-planning-tutorial');
    const bodyOf = (fieldId: string) =>
      page7.instances.find(inst => inst.fieldId === fieldId)!.content!.body;
    expect(bodyOf('page7_total_time_label')).toBe('总用时：');
    expect(bodyOf('page7_minutes_unit')).toBe('分钟');
    expect(bodyOf('page7_demo_in_progress')).toBe('演示中...');
    expect(bodyOf('page7_demo_canvas_aria')).toBe('任务条拖拽演示');
    expect(bodyOf('page7_time_input_aria')).toBe('总用时输入框');
    const legacy7 = readLegacyPageSource('Page07_TimelineTutorial.jsx');
    [
      '总用时：',
      '分钟',
      '演示中...',
      '任务条拖拽演示',
      '总用时输入框',
    ].forEach(text => {
      expect(legacy7).toContain(text);
    });
    // 页 9 只读展示区 aria（旧 Page09 逐字）
    const page9 = findPage('plan-optimization');
    expect(
      page9.instances.find(inst => inst.fieldId === 'page9_xiaoming_aria')!.content!.body
    ).toBe('小明的方案展示');
    expect(readLegacyPageSource('Page09_PlanOptimize.jsx')).toContain('小明的方案展示');
  });
});

describe('g4 任务声明：页 10-12 材料保真（HCI-CP-10，对 trainSchedules 常量与旧页面正文逐字对照）', () => {
  const seatsText = (seats: number) => (seats > 0 ? `${seats}张` : '无');
  const expectedItemColumnValues = (train: (typeof TRAIN_SCHEDULES)[number]) => ({
    train_no: train.trainNo,
    depart_arrive: `${train.departure} → ${train.arrival}`,
    duration: train.duration,
    first_class: `${train.adultPrice}元 (${seatsText(train.adultSeats)})`,
    second_class: `${train.studentPrice}元 (${seatsText(train.studentSeats)})`,
  });

  it('页 10 车票筛选：5 车次条目逐字段对齐 trainSchedules（含余票 0 显示「无」）；正文逐字为旧页面源码', () => {
    const page = findPage('ticket-filter');
    const legacySource = readLegacyPageSource('Page10_TicketFilter.jsx');
    const filter = page.instances.find(inst => inst.instanceId === 'inst_page10_filter')!;
    expect(filter.componentId).toBe('hci.filter.condition');
    expect(filter.required).toBe(true);
    // multiple（默认，页 10 多选语义——未显式携带 selectionMode）
    expect(filter.filter?.selectionMode).toBeUndefined();
    expect(filter.filter?.items).toEqual(
      TRAIN_SCHEDULES.map(train => ({
        itemId: train.trainNo,
        displayName: train.trainNo,
        columnValues: expectedItemColumnValues(train),
      }))
    );
    // 余票 0 显示「无」的语义锚定（C769 学生票 0 张）
    expect(filter.filter?.items[0]?.columnValues.second_class).toBe('60元 (无)');
    expect(filter.filter?.items[3]?.columnValues.first_class).toBe('96元 (1张)');
    // 修复轮 F2：星标 aria 文案显式入声明（呈现随任务身份；未声明时共享
    // 组件默认值才会生效——此处锁定 g4 实例已脱离共享默认源）
    expect(filter.filter?.selectAriaLabel).toBe('选择条目 {itemId}');
    expect(filter.filter?.unselectAriaLabel).toBe('取消选择条目 {itemId}');
    expect(filter.filter?.selectionColumnAriaLabel).toBe('选择');
    // 正文逐字对照（每段都能在旧页面源码逐字找到）
    const bodyOf = (fieldId: string) =>
      page.instances.find(inst => inst.fieldId === fieldId)!.content!.body;
    expect(bodyOf('page10_title')).toBe('火车购票：车票选择');
    expect(bodyOf('page10_intro')).toBe(
      '小明最终决定选择出发时间在11时后、乘车时长在2小时内的火车。以下是可供选择的5辆列车信息。'
    );
    expect(bodyOf('page10_mom_hint').split('|')).toEqual([
      '此外，妈妈提醒小明买车票还要考虑：',
      '1、3张车票为同一车次；',
      '2、到达时间在18时30分前。',
    ]);
    expect(bodyOf('page10_instruction').split('|')).toEqual([
      '请从上面的列车表中选出',
      '符合妈妈需求的车次',
      '（可多选），单击点亮车次前的',
      '，再次单击可取消选择。',
    ]);
    [...bodyOf('page10_intro').split('|'),
      ...bodyOf('page10_mom_hint').split('|'),
      ...bodyOf('page10_instruction').split('|'),
      bodyOf('page10_title'),
    ].forEach(section => {
      if (section.length > 0) {
        expect(legacySource).toContain(section);
      }
    });
    // 妈妈 头像 alt/name 逐字
    expect(bodyOf('page10_mom_avatar_alt')).toBe('妈妈');
  });

  it('页 11 车票计价：推荐表 2 车次（D175/C751）单选语义；理由/计价实例呈现约束；正文逐字为旧页面源码', () => {
    const page = findPage('ticket-pricing');
    const legacySource = readLegacyPageSource('Page11_TicketPricing.jsx');
    const filter = page.instances.find(inst => inst.instanceId === 'inst_page11_filter')!;
    expect(filter.filter?.selectionMode).toBe('single');
    // 修复轮 F2：星标 aria 文案显式入声明（single 无取消路径，不声明取消模板）
    expect(filter.filter?.selectAriaLabel).toBe('选择条目 {itemId}');
    expect(filter.filter?.unselectAriaLabel).toBeUndefined();
    expect(filter.filter?.selectionColumnAriaLabel).toBe('选择');
    expect(filter.filter?.items).toEqual(
      TRAIN_SCHEDULES.filter(
        train => train.trainNo === 'D175' || train.trainNo === 'C751'
      ).map(train => ({
        itemId: train.trainNo,
        displayName: train.trainNo,
        columnValues: expectedItemColumnValues(train),
      }))
    );
    const reason = page.instances.find(
      inst => inst.instanceId === 'inst_page11_recommend_reason'
    )!;
    expect(reason.componentId).toBe('hci.text.input');
    expect(reason.required).toBe(true);
    expect(reason.placeholder).toBe('请在此处输入你的回答。');
    // 旧 textarea 规则：多行 2 行（presentation 进任务身份）
    expect(reason.presentation).toEqual({ multiline: true, rows: 2 });
    const pricing = page.instances.find(inst => inst.instanceId === 'inst_page11_pricing')!;
    expect(pricing.componentId).toBe('hci.pricing.keyboard');
    // 修复轮 F2：总价标签/单位/按键 aria/占位文本显式入声明（布局仍未覆盖
    // ——默认=g4 原键盘布局，CP-04 组件钉死；文案呈现随任务身份）
    expect(pricing.pricing).toEqual({
      totalLabel: '总票价',
      unitLabel: '元',
      keyAriaLabel: '按键 {key}',
      calcPlaceholder: '请在此处输入你的回答。',
    });
    // 正文逐字对照
    const bodyOf = (fieldId: string) =>
      page.instances.find(inst => inst.fieldId === fieldId)!.content!.body;
    expect(bodyOf('page11_title')).toBe('火车购票：车票选择');
    expect(bodyOf('page11_subtitle')).toBe('以下是符合小明和妈妈要求的列车信息。');
    expect(bodyOf('page11_recommend_instruction').split('|')).toEqual([
      '根据表格信息，为小明推荐一个你认为合适的车次，点亮车次前的',
      '，并在方框内说明理由。',
    ]);
    expect(bodyOf('page11_calc_instruction').split('|')).toEqual([
      '选好方案后，请计算三人总票价。爸爸妈妈为全价成人票，小明为半价儿童票。请利用右侧键盘输入数字和运算符号，在方框内列出计算过程（按',
      '↵',
      '可换行），并自行计算结果。',
    ]);
    [...bodyOf('page11_subtitle').split('|'),
      ...bodyOf('page11_recommend_instruction').split('|'),
      ...bodyOf('page11_calc_instruction').split('|'),
      bodyOf('page11_title'),
    ].forEach(section => {
      if (section.length > 0) {
        expect(legacySource).toContain(section);
      }
    });
  });

  it('页 12 完成页：标题/致谢语/图片 aria 逐字为旧页面正文；完成出口事实登记', () => {
    const page = findPage('task-completion');
    const legacySource = readLegacyPageSource('Page12_Completion.jsx');
    const bodyOf = (fieldId: string) =>
      page.instances.find(inst => inst.fieldId === fieldId)!.content!.body;
    expect(bodyOf('completion_title')).toBe('任务完成！');
    expect(bodyOf('completion_message')).toBe(
      '感谢你帮助小明完成了火车票购买，预祝小明一家在成都度过一个美好假期！'
    );
    expect(bodyOf('completion_image_alt')).toBe('小明一家在成都旅游');
    [bodyOf('completion_title'), bodyOf('completion_message'), bodyOf('completion_image_alt')].forEach(
      section => {
        expect(legacySource).toContain(section);
      }
    );
    const exitFact = page.facts.find(fact => fact.id === 'fact_completion_exit');
    expect(exitFact?.description).toContain('999');
  });

  it('mapping TRACE_PAGE_CONFIGS 覆盖页 10-12（页型/必答/派生计价字段）', async () => {
    const { TRACE_PAGE_CONFIGS } = await import('../mapping');
    const filterConfig = TRACE_PAGE_CONFIGS.find(config => config.legacyPageId === 'ticket-filter')!;
    expect(filterConfig.standardPageId).toBe('ticket-filter');
    expect(filterConfig.pageType).toBe('G4_TICKET_FILTER');
    expect(filterConfig.requiredFields).toEqual(['ticket_filter_selection']);
    const pricingConfig = TRACE_PAGE_CONFIGS.find(
      config => config.legacyPageId === 'ticket-pricing'
    )!;
    expect(pricingConfig.requiredFields).toEqual([
      'recommended_train_selection',
      'recommend_reason',
      'ticket_pricing__calc_process',
      'ticket_pricing__total_price',
    ]);
    const completionConfig = TRACE_PAGE_CONFIGS.find(
      config => config.legacyPageId === 'task-completion'
    )!;
    expect(completionConfig.requiredFields).toEqual([]);
  });

  it('Q7/Q8a 答案格式化选项从声明同源派生（字母键=条目序、车次号键=业务值）', async () => {
    const mappingModule = await import('../mapping');
    // 经 SUBMODULE_MAPPING_CONFIG.formatAnswer 间接验证（getQuestionOptions 为模块私有）
    expect(
      mappingModule.SUBMODULE_MAPPING_CONFIG.formatAnswer('Q7', ['D175', 'C751'])
    ).toBe('B. D175, C. C751');
    expect(mappingModule.SUBMODULE_MAPPING_CONFIG.formatAnswer('Q7', 'C769')).toBe('A. C769');
    expect(mappingModule.SUBMODULE_MAPPING_CONFIG.formatAnswer('Q8a', 'D175')).toBe('A. D175');
    expect(mappingModule.SUBMODULE_MAPPING_CONFIG.formatAnswer('Q8a', 'C751')).toBe('B. C751');
    // 静态表不再维护 Q7/Q8a 标签副本（无第二源）
    expect(mappingModule.QUESTION_OPTIONS_MAP.Q7).toBeUndefined();
    expect(mappingModule.QUESTION_OPTIONS_MAP.Q8a).toBeUndefined();
  });
});

describe('g4 运行时 registry（从声明同源构建）', () => {
  it('field registry 覆盖 L2 页关键字段（文本/选择/地图/派生里程/时间线方案）', () => {
    const registry = buildTaskFieldRegistry(
      G4_TASK_DECLARATION,
      BUILTIN_COMPONENT_DECLARATIONS,
      sha256SyncUtf8
    );
    expect(registry.registry_version).toBe('g4-experiment-field-registry-1.2.0');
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
    // HCI-CP-09：页 8/9 时间线方案与输入字段进入 registry
    const solutionPage = registry.pages['user-solution-design'];
    expect(solutionPage.fields.solution_plan_one.field_role).toBe('timeline_plan_board');
    expect(solutionPage.fields.solution_plan_two.field_role).toBe('timeline_plan_board');
    expect(solutionPage.fields.solution_one_time.field_role).toBe('text_input');
    const planPage = registry.pages['plan-optimization'];
    expect(planPage.fields.plan_optimal.field_role).toBe('radio_group');
    expect(planPage.fields.plan_optimal.options?.option_a.label).toBe('是');
    expect(planPage.fields.improved_plan.field_role).toBe('timeline_plan_board');
    // HCI-CP-10：页 10/11 筛选/计价字段进入 registry（条目=车次号；计价
    // 派生子字段 ticket_pricing__calc_process/__total_price）
    const filterPage = registry.pages['ticket-filter'];
    expect(filterPage.fields.ticket_filter_selection.field_role).toBe('condition_filter');
    expect(Object.keys(filterPage.fields.ticket_filter_selection.options || {})).toEqual(
      TRAIN_SCHEDULES.map(train => train.trainNo)
    );
    const pricingPage = registry.pages['ticket-pricing'];
    expect(
      pricingPage.fields.recommended_train_selection.field_role
    ).toBe('condition_filter');
    expect(pricingPage.fields.recommended_train_selection.options?.D175.label).toBe('D175');
    expect(pricingPage.fields['ticket_pricing__calc_process'].field_role).toBe(
      'pricing_calc_input'
    );
    expect(pricingPage.fields['ticket_pricing__total_price'].field_role).toBe(
      'pricing_total_input'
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

  it('页 7 演示正文只在声明（新页面源码不含正文特征字面量）', () => {
    const source = readPageSource('TimelineTutorialPage.jsx');
    expect(source).not.toContain('小明还要思考从家出发的时间');
    expect(source).not.toContain('以下5个长方条分别代表');
    expect(source).not.toContain('小明按①、②、⑤、③顺序依次完成4件事');
    expect(source).not.toContain('时间安排区（请拖入此处）');
    expect(source).not.toContain('总用时为19分钟');
    // 修复轮 F4：标题/总用时/单位/演示中/aria 标签不再有第二源
    expect(source).not.toContain('火车购票：出发时间');
    expect(source).not.toContain('总用时：');
    expect(source).not.toContain('分钟');
    expect(source).not.toContain('演示中...');
    expect(source).not.toContain('任务条拖拽演示');
    expect(source).not.toContain('总用时输入框');
  });

  it('页 8 提示语与任务清单只在声明', () => {
    const source = readPageSource('SolutionDesignPage.jsx');
    expect(source).not.toContain('请你拖动长方条');
    expect(source).not.toContain('用水壶烧热水');
    expect(source).not.toContain('吃早饭');
    // 修复轮 F4：标题不再有第二源
    expect(source).not.toContain('火车购票：出发时间');
  });

  it('页 9 描述与是否最优题干只在声明', () => {
    const source = readPageSource('PlanOptimizePage.jsx');
    expect(source).not.toContain('如下图，小明也提出了一种安排方案');
    expect(source).not.toContain('是否是用时最短的方案');
    expect(source).not.toContain('灌水到保温杯');
    // 修复轮 F4：标题与只读展示区 aria 标签不再有第二源
    expect(source).not.toContain('火车购票：出发时间');
    expect(source).not.toContain('小明的方案展示');
  });

  it('页 10 筛选正文只在声明（新页面源码不含正文特征字面量）', () => {
    const source = readPageSource('TicketFilterPage.jsx');
    expect(source).not.toContain('小明最终决定选择出发时间在11时后');
    expect(source).not.toContain('此外，妈妈提醒小明买车票还要考虑');
    expect(source).not.toContain('3张车票为同一车次');
    expect(source).not.toContain('到达时间在18时30分前');
    expect(source).not.toContain('符合妈妈需求的车次');
    expect(source).not.toContain('再次单击可取消选择');
    // 标题不再有第二源
    expect(source).not.toContain('火车购票：车票选择');
    // 修复轮 F3：妈妈头像 alt 不再有第二源（回灌硬编码字面量即红——
    // 头像 alt/name 唯一源自声明 inst_page10_mom_avatar_alt）
    expect(source).toContain('alt={momAvatarAlt}');
    expect(source).not.toContain('alt="妈妈"');
    expect(source).not.toContain("alt={'妈妈'}");
  });

  it('页 11 计价正文只在声明（新页面源码不含正文特征字面量）', () => {
    const source = readPageSource('TicketPricingPage.jsx');
    expect(source).not.toContain('以下是符合小明和妈妈要求的列车信息');
    expect(source).not.toContain('根据表格信息，为小明推荐一个你认为合适的车次');
    expect(source).not.toContain('并在方框内说明理由');
    expect(source).not.toContain('爸爸妈妈为全价成人票，小明为半价儿童票');
    expect(source).not.toContain('在方框内列出计算过程');
    expect(source).not.toContain('可换行），并自行计算结果');
    expect(source).not.toContain('火车购票：车票选择');
  });

  it('页 12 完成页正文只在声明（新页面源码不含正文特征字面量）', () => {
    const source = readPageSource('TaskCompletionPage.jsx');
    expect(source).not.toContain('任务完成！');
    expect(source).not.toContain('感谢你帮助小明完成了火车票购买');
    expect(source).not.toContain('小明一家在成都旅游');
    // 修复轮 F3（同类图片 alt）：完成页图片 alt 唯一源自声明，回灌字面量即红
    expect(source).toContain('alt={imageAlt}');
    expect(source).not.toContain('alt="小明一家在成都旅游"');
  });
});

describe('正式导出接入（AC05/AC07：十二页完整模块进入合同包导出）', () => {
  it('g4-experiment 已在合同包导出清单（MODULE_EXPORTS）——HCI-CP-10 十二页完整导出', () => {
    const exportScript = readFileSync(
      resolve(process.cwd(), 'scripts/export-hci-contract-package.ts'),
      'utf-8'
    );
    expect(exportScript).toContain('G4_TASK_DECLARATION');
    expect(exportScript).toContain(
      "src/submodules/g4-experiment/generated/task-contract-artifacts.json"
    );
  });

  it('导出页码绑定从声明页序+mapping 同源派生（12 绑定；stepIndex=页序-1 模块内视图）', async () => {
    const { G4_DECLARATION_PAGE_CONFIGS } = await import('../declaration');
    expect(G4_DECLARATION_PAGE_CONFIGS).toHaveLength(12);
    G4_DECLARATION_PAGE_CONFIGS.forEach(config => {
      const mappingConfig = PAGE_CONFIGS.find(item => item.pageId === config.pageId);
      expect(mappingConfig).toBeDefined();
      expect(config.subPageNum).toBe(mappingConfig!.subPageNum);
      expect(config.stepIndex).toBe(mappingConfig!.subPageNum - 1);
    });
  });

  it('运行时构建 registry 与导出产物 registry 身份一致（同函数同声明源）', async () => {
    const { g4FieldRegistry, g4ContentRegistry } = await import('../trace/taskRegistries');
    const committedField = JSON.parse(
      readFileSync(
        resolve(process.cwd(), 'src/submodules/g4-experiment/generated/field-registry.json'),
        'utf-8'
      )
    );
    const committedContent = JSON.parse(
      readFileSync(
        resolve(process.cwd(), 'src/submodules/g4-experiment/generated/content-registry.json'),
        'utf-8'
      )
    );
    expect(committedField.registry_hash).toBe(g4FieldRegistry.registry_hash);
    expect(committedContent.registry_hash).toBe(g4ContentRegistry.registry_hash);
    expect(committedField.registry_version).toBe('g4-experiment-field-registry-1.2.0');
    expect(committedContent.registry_version).toBe('g4-experiment-content-registry-1.2.0');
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
