import type { TaskDeclaration } from '@shared/assembly/types.ts';
import { ROUTES, STATIONS } from './constants/routeData.js';
import factorOptions from './constants/factorOptions.js';
import TASK_BLOCKS from './constants/taskBlocks.js';
import { NOTICE_ITEMS, NOTICE_CHECKBOX_LABEL } from './constants/noticesContent.js';
import { DIALOGUE_MESSAGES } from './constants/dialogueMessages.js';
import { TRAIN_SCHEDULES } from './constants/trainSchedules.js';
import { PAGE_CONFIGS } from './constants/pageConfig.js';

/**
 * 四年级火车购票任务声明（HCI-CP-08 建骨架，HCI-CP-09 补页 7-9，
 * HCI-CP-10 补页 10-12 形成完整十二页并接入正式导出）。
 *
 * 本文件是 g4-experiment 的同源组装配置唯一维护源：
 * - 12 个逻辑页身份与 mapping PAGE_CONFIGS 同源对齐（pageId=旧路由
 *   pageId、order=提交 subPageNum）；
 * - CP-08 迁移逻辑页 1-6；CP-09 补页 7-9；本票（CP-10）补页 10-12
 *   实例（车票筛选/车票计价/完成页）并升 declarationVersion 1.2.0
 *   （整模块十二页完成，实质内容变化）；
 * - 正式导出接入（本票交付）：本模块进入导出命令 MODULE_EXPORTS，
 *   随包发布任务清单/页面事实/registry（generated/ 提交进仓）。导出链
 *   为 Node 22 type-stripping：常量 import 一律带真实扩展名（.js），
 *   对话文本与头像呈现已数据纯化（dialogueMessages.js 纯数据）；
 * - 运行时任务级 registry 继续从本声明同源构建（trace/taskRegistries.ts），
 *   与导出产物共用同一构建函数（身份语义一致）。
 *
 * 迁移纪律（票据 AC01/AC02）：
 * - 题干、素材、页序与必答规则原样保留（材料保真断言见
 *   __tests__/declaration.test.ts，对 g4 既有常量/旧页面正文逐字对照）；
 * - 时间线五项活动/时长与两轨道（主线/并行线）原样取自 g4 既有任务
 *   配置（constants/taskBlocks）；车次表/筛选条件原样取自
 *   constants/trainSchedules，本声明不重新设计测评；
 * - 呈现约束（多行/行数/字数上限）进 presentation（CP-05 F3 纪律：
 *   任务内容变更必须升 declarationVersion 并可被诊断）。
 *
 * taskFamily：g4 为 12 页购票任务（非科学探究 13 页族），页面类型
 * 使用本任务族自有 pageType 枚举（G4_*）。
 */
const G4_TASK_DECLARATION_SOURCE = {
  repo: 'cp',
  path: 'src/submodules/g4-experiment/declaration.ts',
} as const;

/** L2 trace 迁移页（逻辑页 2-12，HCI-CP-10 补页 10-12）；页 1 注意事项为唯一 legacy 页 */
export const G4_L2_TRACE_PAGE_IDS = [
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
] as const;

export const G4_L2_TRACE_PAGE_ID_SET = new Set<string>(G4_L2_TRACE_PAGE_IDS);

/**
 * 时间线五项活动（原值取自 constants/taskBlocks：洗水壶1/烧热水10/灌水2/
 * 整理背包2/吃早饭6 分钟）——页 7 演示、页 8 双方案与页 9 改进方案共用
 * 同一活动集合（单一维护源；itemId 沿用旧 TASK_BLOCKS 的 task-1..5，
 * 与旧 TASK_DROP 事件的 taskId 连续）。
 */
export const G4_TIMELINE_ITEMS = TASK_BLOCKS.map((block, index) => ({
  itemId: block.id,
  label: block.label,
  durationMinutes: block.duration,
  orderIndex: index + 1,
}));

/** 时间线两轨道：主线（串行）/并行线（跨轨道时间重叠=并行） */
export const G4_TIMELINE_TRACKS = [
  { trackId: 'track_main', label: '主线' },
  { trackId: 'track_sub', label: '并行线' },
] as const;

const g4TimelineConfig = () => ({
  items: G4_TIMELINE_ITEMS.map(item => ({ ...item })),
  tracks: G4_TIMELINE_TRACKS.map(track => ({ ...track })),
});

/** 页 7-9 任务列表正文（旧页面五段彩色任务条文本，'|' 分节） */
const TIMELINE_TASK_ITEM_SECTIONS = [
  '① 洗水壶（1分钟）',
  '② 用水壶烧热水（10分钟）',
  '③ 灌水到保温杯（2分钟）',
  '④ 整理背包（2分钟）',
  '⑤ 吃早饭（6分钟）',
];

/** 页 7-9 页面标题正文（旧页面 h1 逐字；HCI-CP-09 修复轮 F4 入声明） */
const PAGE_HEADER_TITLE_TEXT = '火车购票：出发时间';

/** 地图站点材料（原值取自 constants/routeData） */
const mapStations = STATIONS.map(station => ({
  stationId: station.id,
  name: station.name,
  x: station.x,
  y: station.y,
  ...(station.isCore ? { isCore: true } : {}),
}));

/** 地图路线材料（原值取自 constants/routeData；routeId 用字符串形态） */
const mapRoutes = ROUTES.map(route => ({
  routeId: `route_${route.id}`,
  name: route.name,
  color: route.color,
  path: route.path,
  segments: route.segments,
  totalDistance: route.totalDistance,
  ...(route.isEditable ? { mileageEditable: true } : {}),
}));

/** 页 6 只读复查地图：全部路线不可编辑（表格仅展示 totalDistance） */
const reviewMapRoutes = mapRoutes.map(route => ({
  ...route,
  mileageEditable: false,
}));

/**
 * 车票筛选表格材料（原值取自 constants/trainSchedules；HCI-CP-10）：
 * 列头/列展示值沿用旧 TicketFilterTable——出发→到达合并展示、
 * 票价「N元」、余票 0 显示「无」（材料保真断言见 declaration.test）。
 */
const trainFilterColumns = [
  { columnId: 'train_no', label: '车次' },
  { columnId: 'depart_arrive', label: '出发时间(到达时间)' },
  { columnId: 'duration', label: '乘车时长' },
  { columnId: 'first_class', label: '一等座票价(剩余票数)' },
  { columnId: 'second_class', label: '二等座票价(剩余票数)' },
];

const seatsText = (seats: number) => (seats > 0 ? `${seats}张` : '无');

/** 车次条目（itemId=车次号——与旧 state.selectedTrains/recommendedTrain 答案值同源，无转换层） */
const trainFilterItem = (train: (typeof TRAIN_SCHEDULES)[number]) => ({
  itemId: train.trainNo,
  displayName: train.trainNo,
  columnValues: {
    train_no: train.trainNo,
    depart_arrive: `${train.departure} → ${train.arrival}`,
    duration: train.duration,
    first_class: `${train.adultPrice}元 (${seatsText(train.adultSeats)})`,
    second_class: `${train.studentPrice}元 (${seatsText(train.studentSeats)})`,
  },
});

/** 页 10 全表 5 车次（旧 Page10 TRAIN_SCHEDULES 原样，多选） */
const page10FilterItems = TRAIN_SCHEDULES.map(trainFilterItem);

/** 页 11 推荐表 2 车次（旧 Page11 FILTERED_TRAINS：D175/C751，单选） */
const page11FilterItems = TRAIN_SCHEDULES.filter(
  train => train.trainNo === 'D175' || train.trainNo === 'C751'
).map(trainFilterItem);

export const G4_TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g4-experiment',
  moduleName: '4年级火车购票-交互',
  declarationVersion: '1.2.0',
  taskFamily: 'train_ticket_purchase_12page',
  contractRefs: [
    {
      contractId: 'hci-common-l2-contract',
      version: '1.1.0',
      relationship: 'consumes',
    },
  ],
  source: G4_TASK_DECLARATION_SOURCE,
  pages: [
    // 逻辑页 1：注意事项（legacy 提交页：40s 倒计时 + 勾选；正文同源声明渲染）
    {
      pageId: 'notices',
      pageType: 'G4_NOTICE',
      order: 1,
      title: '注意事项',
      instances: NOTICE_ITEMS.map((item, index) => ({
        instanceId: `inst_notice_item_${index + 1}`,
        componentId: 'hci.content.block',
        fieldId: `notice_item_${index + 1}`,
        content: {
          body: item.text.replace('40', '{taskDurationMinutes}'),
        },
      })).concat([
        {
          instanceId: 'inst_notice_checkbox',
          componentId: 'hci.content.block',
          fieldId: 'notice_checkbox',
          content: {
            body: NOTICE_CHECKBOX_LABEL,
          },
        },
      ]),
      facts: [
        {
          kind: 'constraint',
          id: 'fact_notice_countdown',
          description: '注意事项 40 秒倒计时结束后才可勾选确认；倒计时未结束时勾选与进入下一页均被阻断',
        },
        {
          kind: 'constraint',
          id: 'fact_notice_confirm_required',
          description: '须勾选"我已阅读并理解火车购票注意事项"且倒计时结束方可进入任务',
        },
      ],
    },
    // 逻辑页 2：情景介绍（L2 页：登记性正文 + START_PAGE）
    {
      pageId: 'scenario-intro',
      pageType: 'G4_SCENARIO',
      order: 2,
      title: '情景介绍',
      instances: [
        {
          instanceId: 'inst_scenario_content',
          componentId: 'hci.content.block',
          fieldId: 'scenario_content',
          content: {
            body: '小明一家住在四川省南充市。暑假快来了,住在成都的舅舅邀请小明一家到那里做客。请你帮小明一起规划出行方案吧!',
          },
        },
      ],
      facts: [
        {
          kind: 'system_feedback',
          id: 'fact_scenario_free_advance',
          description: '情景介绍页为自由推进页，无必答项',
        },
      ],
    },
    // 逻辑页 3：问题识别（L2 页：对话 9 条 + 文本作答 200 字多行）
    {
      pageId: 'problem-identification',
      pageType: 'G4_PROBLEM_ID',
      order: 3,
      title: '问题识别',
      instances: DIALOGUE_MESSAGES.map((message, index) => ({
        instanceId: `inst_dialogue_msg_${index + 1}`,
        componentId: 'hci.content.block',
        fieldId: `dialogue_msg_03_${String(index + 1).padStart(2, '0')}`,
        content: {
          title: message.role,
          body: message.text,
        },
      })).concat([
        {
          instanceId: 'inst_input_question_1',
          componentId: 'hci.text.input',
          fieldId: 'input_question_1',
          questionText: '根据左侧对话，请写出接下来小明要探究的科学问题？',
          required: true,
          placeholder: '请在此处输入你的回答...',
          presentation: { multiline: true, rows: 4, maxLength: 200 },
        },
      ]),
      facts: [
        {
          kind: 'constraint',
          id: 'fact_problem_required',
          description: '科学问题必答（非空）方可进入下一页',
        },
      ],
    },
    // 逻辑页 4：因素分析（L2 页：6 选项多选 + 背景素材图）
    {
      pageId: 'factor-analysis',
      pageType: 'G4_FACTOR',
      order: 4,
      title: '因素分析',
      instances: [
        {
          instanceId: 'inst_factor_prompt',
          componentId: 'hci.content.block',
          fieldId: 'factor_prompt',
          content: {
            body: '为解决上述问题,请问小明在购票时需要考虑以下哪些因素?|单击选择你认为正确的选项，再次单击可取消选择（可多选） 。',
          },
        },
        {
          instanceId: 'inst_factor_selection',
          componentId: 'hci.choice.multi',
          fieldId: 'factor_selection',
          questionText: '为解决上述问题,请问小明在购票时需要考虑以下哪些因素?',
          required: true,
          // optionId 用标准 option_a..f 形态（共享组件展示为 'A. xxx' 字母
          // 前缀，与旧页面多选布局一致）；factor 业务 id 的转换在适配层
          //（adapters FACTOR_OPTION_BY_ID，回写 state.selectedFactors 保持
          // 旧答案键形态）
          options: factorOptions.map((option, index) => ({
            optionId: `option_${String.fromCharCode(97 + index)}`,
            label: option.label,
          })),
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'factor_analysis_bg_image',
          description: '因素分析场景图（g4_03_bg.jpg）为页面素材，图片由页面 import 渲染',
        },
        {
          kind: 'constraint',
          id: 'fact_factor_required',
          description: '至少选择一项因素方可进入下一页',
        },
      ],
    },
    // 逻辑页 5：出发站交互（L2 页：地图路线选择 + 里程 1/5 填写）
    {
      pageId: 'route-analysis',
      pageType: 'G4_ROUTE',
      order: 5,
      title: '出发站交互',
      instances: [
        {
          instanceId: 'inst_page5_instruction',
          componentId: 'hci.content.block',
          fieldId: 'page5_instruction',
          content: {
            body: '买火车票首先要考虑出发站。小明家附近有2个火车站：南充站和南充北站。|小明家到这2个火车站共有5条路线。请依次点击左下图【路线】按钮，查看这5条路线，计算【路线1】和【路线5】的路程，并将结果填在右侧表格相应的空格内。',
          },
        },
        {
          instanceId: 'inst_route_map_analysis',
          componentId: 'hci.map.route',
          fieldId: 'route_map_analysis',
          questionText:
            '依次点击【路线】按钮查看 5 条路线，计算【路线1】和【路线5】的路程并填入表格',
          routeMap: {
            stations: mapStations,
            routes: mapRoutes,
          },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_route_mileage_required',
          description: '路线1与路线5的里程必填且为正数方可进入下一页',
        },
        {
          kind: 'material',
          id: 'fact_route_map_material',
          description: '10 个站点、5 条路线、分段里程与全程里程为任务材料（原 routeData）',
        },
      ],
    },
    // 逻辑页 6：出发站结论（L2 页：出发站单选 + 推荐理由 + 只读地图复查）
    {
      pageId: 'station-recommendation',
      pageType: 'G4_STATION',
      order: 6,
      title: '出发站结论',
      instances: [
        {
          instanceId: 'inst_page6_instruction',
          componentId: 'hci.content.block',
          fieldId: 'page6_instruction',
          content: {
            body: '小明也正确算出了【路线1】和【路线5】的路程，右表是他的计算结果。你建议小明选择哪个车站作为出发站？|可点击下方路线按钮，重新查看路线哦！',
          },
        },
        {
          instanceId: 'inst_station_selection',
          componentId: 'hci.choice.single',
          fieldId: 'station_selection',
          questionText: '你建议小明选择哪个车站作为出发站？',
          required: true,
          // optionId 用标准 option_a/b 形态（'A. 南充北站' 展示）；
          // 站名（旧答案值形态）转换在适配层
          options: [
            { optionId: 'option_a', label: '南充北站' },
            { optionId: 'option_b', label: '南充站' },
          ],
        },
        {
          instanceId: 'inst_station_reason',
          componentId: 'hci.text.input',
          fieldId: 'station_reason',
          questionText: '推荐理由',
          required: true,
          placeholder: '说明你选择该出发站的理由',
          presentation: { multiline: true, rows: 4 },
        },
        {
          instanceId: 'inst_route_map_review',
          componentId: 'hci.map.route',
          fieldId: 'route_map_review',
          questionText: '重新查看路线（复查地图，表格为各路线全程里程）',
          routeMap: {
            stations: mapStations,
            routes: reviewMapRoutes,
          },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_station_required',
          description: '须选择推荐出发站并填写推荐理由方可进入下一页',
        },
      ],
    },
    // 逻辑页 7：拖拽演示（L2 页：系统演示区 + CONTENT_ACTIVATE/EXPOSE
    // 采集——演示播放为学生激活（actor=student）、演示完成为系统呈现
    // （actor=system），学生拖拽只发生在页 8/9（DRAG_* 事件族））
    {
      pageId: 'timeline-planning-tutorial',
      pageType: 'G4_TIMELINE_TUTORIAL',
      order: 7,
      title: '时间规划演示',
      instances: [
        {
          instanceId: 'inst_page7_description',
          componentId: 'hci.content.block',
          fieldId: 'page7_description',
          content: {
            body: [
              '小明还要思考从家出发的时间。起床后，他要完成以下5件事：',
              ...TIMELINE_TASK_ITEM_SECTIONS,
              '。',
            ].join('|'),
          },
        },
        {
          instanceId: 'inst_page7_note',
          componentId: 'hci.content.block',
          fieldId: 'page7_note',
          content: {
            body: '【注】以下5个长方条分别代表上述①-⑤事件，其长度与事件所用时间对应，可拖动至作答区域完成方案设计。',
          },
        },
        {
          instanceId: 'inst_page7_demo_guide',
          componentId: 'hci.content.block',
          fieldId: 'page7_demo_guide',
          content: {
            body: '请点击|播放演示|查看操作动画。动画表示：小明按①、②、⑤、③顺序依次完成4件事，在完成②的同时完成④，总用时为19分钟。',
          },
        },
        {
          instanceId: 'inst_page7_demo_zone_label',
          componentId: 'hci.content.block',
          fieldId: 'page7_demo_zone_label',
          content: {
            body: '时间安排区（请拖入此处）',
          },
        },
        // 修复轮 F4：页面标题/总用时标签/单位/演示中文案/aria 标签入声明
        //（正文同源红线——页面源码不再维护第二份副本；旧页面逐字材料）
        {
          instanceId: 'inst_page7_title',
          componentId: 'hci.content.block',
          fieldId: 'page7_title',
          content: {
            body: PAGE_HEADER_TITLE_TEXT,
          },
        },
        {
          instanceId: 'inst_page7_total_time_label',
          componentId: 'hci.content.block',
          fieldId: 'page7_total_time_label',
          content: {
            body: '总用时：',
          },
        },
        {
          instanceId: 'inst_page7_minutes_unit',
          componentId: 'hci.content.block',
          fieldId: 'page7_minutes_unit',
          content: {
            body: '分钟',
          },
        },
        {
          instanceId: 'inst_page7_demo_in_progress',
          componentId: 'hci.content.block',
          fieldId: 'page7_demo_in_progress',
          content: {
            body: '演示中...',
          },
        },
        {
          instanceId: 'inst_page7_demo_canvas_aria',
          componentId: 'hci.content.block',
          fieldId: 'page7_demo_canvas_aria',
          content: {
            body: '任务条拖拽演示',
          },
        },
        {
          instanceId: 'inst_page7_time_input_aria',
          componentId: 'hci.content.block',
          fieldId: 'page7_time_input_aria',
          content: {
            body: '总用时输入框',
          },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_page7_demo_items',
          description:
            '演示与方案设计共用的五项活动材料：洗水壶1分钟/烧热水10分钟/灌水2分钟/整理背包2分钟/吃早饭6分钟（原 taskBlocks 配置，长度与用时对应）',
        },
        {
          kind: 'actionable_object',
          id: 'fact_page7_demo_play_button',
          description:
            '「播放演示」按钮：学生点击后播放系统演示动画（小明按①②⑤③串行、②同时④并行的示例安排），演示区画布对学生只读不可拖拽',
        },
        {
          kind: 'system_feedback',
          id: 'fact_page7_demo_completion',
          description:
            '演示完成时系统在演示区总用时输入框呈现示例总用时 19 分钟（系统呈现，非学生作答）；本页无必答项',
        },
      ],
    },
    // 逻辑页 8：方案设计（L2 页：两套独立时间线方案 + 各自总用时输入；
    // 方案无必答（原任务规则），未放置/取消/区域外结束不阻断提交）
    {
      pageId: 'user-solution-design',
      pageType: 'G4_SOLUTION_DESIGN',
      order: 8,
      title: '方案设计',
      instances: [
        {
          instanceId: 'inst_page8_prompt',
          componentId: 'hci.content.block',
          fieldId: 'page8_prompt',
          content: {
            body: '请你拖动长方条，帮小明设计两种不同的事情安排方案吧。',
          },
        },
        // 修复轮 F4：页面标题入声明（旧页面 h1 逐字）
        {
          instanceId: 'inst_page8_title',
          componentId: 'hci.content.block',
          fieldId: 'page8_title',
          content: {
            body: PAGE_HEADER_TITLE_TEXT,
          },
        },
        {
          instanceId: 'inst_page8_task_list',
          componentId: 'hci.content.block',
          fieldId: 'page8_task_list',
          content: {
            body: TIMELINE_TASK_ITEM_SECTIONS.join('|'),
          },
        },
        {
          instanceId: 'inst_solution_plan_one',
          componentId: 'hci.timeline.plan_board',
          fieldId: 'solution_plan_one',
          questionText: '方案一（请拖入此处）',
          timeline: g4TimelineConfig(),
        },
        {
          instanceId: 'inst_solution_plan_two',
          componentId: 'hci.timeline.plan_board',
          fieldId: 'solution_plan_two',
          questionText: '方案二（请拖入此处）',
          timeline: g4TimelineConfig(),
        },
        {
          instanceId: 'inst_solution_one_time',
          componentId: 'hci.text.input',
          fieldId: 'solution_one_time',
          questionText: '总用时',
          // 旧输入规则：至多 3 位（原 slice(0,3) 的浏览器级约束形态）
          presentation: { maxLength: 3 },
        },
        {
          instanceId: 'inst_solution_two_time',
          componentId: 'hci.text.input',
          fieldId: 'solution_two_time',
          questionText: '总用时',
          presentation: { maxLength: 3 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_page8_two_plans',
          description:
            '两套方案为两个独立实例：放置、位置调整、移回调色板与重置均只作用于本方案，互不串用',
        },
        {
          kind: 'constraint',
          id: 'fact_page8_no_required',
          description:
            '方案无必答约束（原任务规则）：未放置、取消与区域外结束不阻断提交，尝试事实保留在操作记录中',
        },
        {
          kind: 'actionable_object',
          id: 'fact_page8_time_input',
          description: '每套方案各有一个总用时输入（至多 3 位），随方案一起进入结构化答案',
        },
      ],
    },
    // 逻辑页 9：方案评估（L2 页：小明方案只读展示 + 是否最优单选（条件
    // 分支保留：选“否”才显示改进方案区）+ 改进方案编排板与总用时）
    {
      pageId: 'plan-optimization',
      pageType: 'G4_PLAN_OPTIMIZATION',
      order: 9,
      title: '方案评估',
      instances: [
        {
          instanceId: 'inst_page9_description',
          componentId: 'hci.content.block',
          fieldId: 'page9_description',
          content: {
            body: '如下图，小明也提出了一种安排方案。',
          },
        },
        // 修复轮 F4：页面标题与只读展示区 aria 标签入声明（旧页面逐字材料）
        {
          instanceId: 'inst_page9_title',
          componentId: 'hci.content.block',
          fieldId: 'page9_title',
          content: {
            body: PAGE_HEADER_TITLE_TEXT,
          },
        },
        {
          instanceId: 'inst_page9_xiaoming_aria',
          componentId: 'hci.content.block',
          fieldId: 'page9_xiaoming_aria',
          content: {
            body: '小明的方案展示',
          },
        },
        {
          instanceId: 'inst_page9_task_list',
          componentId: 'hci.content.block',
          fieldId: 'page9_task_list',
          content: {
            body: TIMELINE_TASK_ITEM_SECTIONS.join('|'),
          },
        },
        {
          instanceId: 'inst_plan_optimal',
          componentId: 'hci.choice.single',
          fieldId: 'plan_optimal',
          questionText: '请问小明的方案是否是用时最短的方案？',
          // 非必答（原任务规则：未选可推进；条件分支不改为统一必答）
          options: [
            { optionId: 'option_a', label: '是' },
            { optionId: 'option_b', label: '否' },
          ],
        },
        {
          instanceId: 'inst_improved_plan',
          componentId: 'hci.timeline.plan_board',
          fieldId: 'improved_plan',
          questionText: '改进方案（请拖入此处）',
          timeline: g4TimelineConfig(),
        },
        {
          instanceId: 'inst_improved_time',
          componentId: 'hci.text.input',
          fieldId: 'improved_time',
          questionText: '总用时',
          presentation: { maxLength: 3 },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_page9_xiaoming_plan',
          description:
            '小明的方案为只读展示材料：主线依次④整理背包、①洗水壶、②烧热水，并行线在②时段⑤吃早饭，示例总用时 15 分钟（不可交互）',
        },
        {
          kind: 'constraint',
          id: 'fact_page9_conditional_improvement',
          description:
            '改进方案区按原条件分支显示：仅当“是否最优”选择“否”时出现改进方案编排板与总用时输入；选择“是”时该分支不进入（不删除分支、不改为统一必答）',
        },
        {
          kind: 'constraint',
          id: 'fact_page9_no_required',
          description: '本页无必答项（原任务规则）：单选未选、改进方案未放置均可推进',
        },
      ],
    },
    // 逻辑页 10：车票筛选（L2 页，HCI-CP-10：共享条件筛选多选实例——
    // 点亮/取消星标为 CHECKBOX_TOGGLE 整组快照；筛选判断是被测行为，
    // 组件不计算哪些车次符合条件）
    {
      pageId: 'ticket-filter',
      pageType: 'G4_TICKET_FILTER',
      order: 10,
      title: '车票筛选',
      instances: [
        // 修复轮 F4 同款纪律：页面标题入声明（旧页面 h1 逐字）
        {
          instanceId: 'inst_page10_title',
          componentId: 'hci.content.block',
          fieldId: 'page10_title',
          content: {
            body: '火车购票：车票选择',
          },
        },
        {
          instanceId: 'inst_page10_intro',
          componentId: 'hci.content.block',
          fieldId: 'page10_intro',
          content: {
            body: '小明最终决定选择出发时间在11时后、乘车时长在2小时内的火车。以下是可供选择的5辆列车信息。',
          },
        },
        {
          instanceId: 'inst_page10_mom_hint',
          componentId: 'hci.content.block',
          fieldId: 'page10_mom_hint',
          // '|' 分节：提示头 + 妈妈两条提醒（页面分节渲染）
          content: {
            body: '此外，妈妈提醒小明买车票还要考虑：|1、3张车票为同一车次；|2、到达时间在18时30分前。',
          },
        },
        {
          instanceId: 'inst_page10_mom_avatar_alt',
          componentId: 'hci.content.block',
          fieldId: 'page10_mom_avatar_alt',
          content: {
            body: '妈妈',
          },
        },
        {
          instanceId: 'inst_page10_instruction',
          componentId: 'hci.content.block',
          fieldId: 'page10_instruction',
          // '|' 分节渲染：高亮段 + 星标图标插段（第 4 节前渲染星形 SVG）
          content: {
            body: '请从上面的列车表中选出|符合妈妈需求的车次|（可多选），单击点亮车次前的|，再次单击可取消选择。',
          },
        },
        {
          instanceId: 'inst_page10_filter',
          componentId: 'hci.filter.condition',
          fieldId: 'ticket_filter_selection',
          required: true,
          questionText: '请从列车表中选出符合妈妈需求的车次（可多选）',
          filter: {
            columns: trainFilterColumns,
            items: page10FilterItems,
            // 修复轮 F2：星标 aria 文案显式入声明（呈现随任务身份，不再
            // 隐式消费共享组件默认值——共享默认保留供其他模块）
            selectAriaLabel: '选择条目 {itemId}',
            unselectAriaLabel: '取消选择条目 {itemId}',
            selectionColumnAriaLabel: '选择',
          },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_page10_train_table',
          description:
            '车次表为任务材料（原 trainSchedules 5 车次）：车次/出发-到达/乘车时长/一等座（成人）票价与余票/二等座（学生）票价与余票，余票 0 显示「无」',
          sourceInstanceId: 'inst_page10_filter',
        },
        {
          kind: 'material',
          id: 'fact_page10_conditions',
          description:
            '筛选条件材料：小明约束（出发时间在11时后、乘车时长在2小时内）与妈妈提醒（3张车票为同一车次、到达时间在18时30分前）——哪些车次符合由学生判断，页面不计算匹配',
        },
        {
          kind: 'constraint',
          id: 'fact_page10_selection_required',
          description: '至少点亮一个车次方可进入下一页（取消可再点亮，整组快照留痕）',
          sourceInstanceId: 'inst_page10_filter',
        },
      ],
    },
    // 逻辑页 11：车票计价（L2 页，HCI-CP-10：推荐车次单选实例（替换/
    // 重复点击保持，无取消路径）+ 推荐理由文本 + 共享计价键盘——原键盘
    // 布局与「按键追加、回车换行、无退格」规则原样，总票价正整数为
    // 任务提交规则）
    {
      pageId: 'ticket-pricing',
      pageType: 'G4_TICKET_PRICING',
      order: 11,
      title: '车票计价',
      instances: [
        {
          instanceId: 'inst_page11_title',
          componentId: 'hci.content.block',
          fieldId: 'page11_title',
          content: {
            body: '火车购票：车票选择',
          },
        },
        {
          instanceId: 'inst_page11_subtitle',
          componentId: 'hci.content.block',
          fieldId: 'page11_subtitle',
          content: {
            body: '以下是符合小明和妈妈要求的列车信息。',
          },
        },
        {
          instanceId: 'inst_page11_recommend_instruction',
          componentId: 'hci.content.block',
          fieldId: 'page11_recommend_instruction',
          // '|' 分节渲染：星标图标插段（第 2 节后渲染星形 SVG）
          content: {
            body: '根据表格信息，为小明推荐一个你认为合适的车次，点亮车次前的|，并在方框内说明理由。',
          },
        },
        {
          instanceId: 'inst_page11_calc_instruction',
          componentId: 'hci.content.block',
          fieldId: 'page11_calc_instruction',
          // '|' 分节渲染：回车图标插段（↵ 为按钮字形，非正文文本）
          content: {
            body: '选好方案后，请计算三人总票价。爸爸妈妈为全价成人票，小明为半价儿童票。请利用右侧键盘输入数字和运算符号，在方框内列出计算过程（按|↵|可换行），并自行计算结果。',
          },
        },
        {
          instanceId: 'inst_page11_filter',
          componentId: 'hci.filter.condition',
          fieldId: 'recommended_train_selection',
          required: true,
          questionText: '为小明推荐一个合适的车次',
          filter: {
            columns: trainFilterColumns,
            items: page11FilterItems,
            selectionMode: 'single',
            // 修复轮 F2：星标 aria 文案显式入声明（single 模式无取消路径，
            // 只消费点亮模板；呈现随任务身份）
            selectAriaLabel: '选择条目 {itemId}',
            selectionColumnAriaLabel: '选择',
          },
        },
        {
          instanceId: 'inst_page11_recommend_reason',
          componentId: 'hci.text.input',
          fieldId: 'recommend_reason',
          questionText: '推荐理由',
          required: true,
          placeholder: '请在此处输入你的回答。',
          presentation: { multiline: true, rows: 2 },
        },
        {
          instanceId: 'inst_page11_pricing',
          componentId: 'hci.pricing.keyboard',
          fieldId: 'ticket_pricing',
          questionText: '三人总票价',
          // 修复轮 F2：总价标签/单位/按键 aria/占位文本显式入声明（呈现随
          // 任务身份，不再隐式消费共享组件默认值——共享默认保留供其他模块；
          // 文案与旧页面一致：「总票价（元）」「按键 N」）
          pricing: {
            totalLabel: '总票价',
            unitLabel: '元',
            keyAriaLabel: '按键 {key}',
            calcPlaceholder: '请在此处输入你的回答。',
          },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_page11_filtered_trains',
          description:
            '推荐表为符合小明和妈妈要求的 2 车次（D175/C751，原 Page11 过滤材料）；推荐车次为单值——选另一车次替换、重复点击保持，无取消路径',
          sourceInstanceId: 'inst_page11_filter',
        },
        {
          kind: 'constraint',
          id: 'fact_page11_required_fields',
          description:
            '须推荐车次、填写推荐理由、列出计算过程并填写正整数总票价方可进入下一页（总票价按 parseInt 语义解析）',
        },
        {
          kind: 'actionable_object',
          id: 'fact_page11_pricing_keyboard',
          description:
            '计价键盘为原 g4 布局（0-9、+ - × ÷、.、=、↵）：按键追加字符、回车换行、无退格/清除/去重——修正路径为回车另起一行或直接编辑总票价输入框',
          sourceInstanceId: 'inst_page11_pricing',
        },
      ],
    },
    // 逻辑页 12：完成页（L2 页，HCI-CP-10：完成出口经 Frame 下一步统一
    // 提交后触发 flowContext.onComplete（Flow 999/计时器重置/切换在 Flow
    // 框架统一机制）；本页无作答）
    {
      pageId: 'task-completion',
      pageType: 'G4_COMPLETION',
      order: 12,
      title: '完成页',
      instances: [
        {
          instanceId: 'inst_completion_title',
          componentId: 'hci.content.block',
          fieldId: 'completion_title',
          content: {
            body: '任务完成！',
          },
        },
        {
          instanceId: 'inst_completion_message',
          componentId: 'hci.content.block',
          fieldId: 'completion_message',
          content: {
            body: '感谢你帮助小明完成了火车票购买，预祝小明一家在成都度过一个美好假期！',
          },
        },
        {
          instanceId: 'inst_completion_image_alt',
          componentId: 'hci.content.block',
          fieldId: 'completion_image_alt',
          content: {
            body: '小明一家在成都旅游',
          },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_completion_image',
          description: '完成页展示图（G4_Page11.jpg）为页面素材，图片由页面 import 渲染',
        },
        {
          kind: 'system_feedback',
          id: 'fact_completion_exit',
          description:
            '完成出口：点击 Frame「下一步」提交本页（无作答）后触发统一完成机制（flowContext.onComplete → Flow 设置 999 进度、重置计时器并切换）；本页无必答项',
        },
      ],
    },
  ],
};

export function getDeclarationPage(pageId: string) {
  return G4_TASK_DECLARATION.pages.find(page => page.pageId === pageId);
}

/**
 * 导出页码绑定（HCI-CP-10 正式导出接入）：从本声明页序 + mapping
 * PAGE_CONFIGS 同源派生（单一维护源，缺绑定即抛错——banana/honey/蒸馒头
 * 先例）。stepIndex 语义=模块内视图（第一段=页序，manifest 页码
 * N.NN=encodeCompositePageNum(N, subPageNum)，N=order）；与运行时提交
 * 页码（第一段=Flow stepIndex+1）为两个既有口径（CP-07 已登记）。
 */
export interface G4DeclarationPageConfig {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
}

export const G4_DECLARATION_PAGE_CONFIGS: G4DeclarationPageConfig[] =
  G4_TASK_DECLARATION.pages.map(page => {
    const mappingConfig = PAGE_CONFIGS.find(config => config.pageId === page.pageId);
    if (!mappingConfig) {
      throw new Error(
        `[g4-experiment] 声明页 ${page.pageId} 缺少 mapping 页码绑定`
      );
    }
    return {
      pageId: page.pageId,
      subPageNum: mappingConfig.subPageNum,
      stepIndex: mappingConfig.subPageNum - 1,
    };
  });

export default G4_TASK_DECLARATION;
