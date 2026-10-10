import type { TaskDeclaration } from '@shared/assembly/types.ts';
import { ROUTES, STATIONS } from './constants/routeData';
import factorOptions from './constants/factorOptions';
import { NOTICE_ITEMS, NOTICE_CHECKBOX_LABEL } from './constants/noticesContent';
import { DIALOGUE_MESSAGES } from './constants/dialogueMessages';

/**
 * 四年级火车购票任务声明（HCI-CP-08，部分迁移票）。
 *
 * 本文件是 g4-experiment 的同源组装配置唯一维护源（页身份接缝）：
 * - 12 个逻辑页身份与 mapping PAGE_CONFIGS 同源对齐（pageId=旧路由
 *   pageId、order=提交 subPageNum）——CP-09/10 在同一声明上继续补页
 *   7-12 的实例配置，不另起第二份页身份源；
 * - 本票只迁移逻辑页 1-6（页 1 注意事项保持 legacy 提交、正文入声明
 *   同源渲染；页 2-6 换声明式骨架 + L2 trace）；页 7-12 登记身份但
 *   instances 为空，仍由旧 PageRouter 实现承载（保留原行为可达）；
 * - 本票不导出合同包（MODULE_EXPORTS 不含 g4-experiment）：部分迁移
 *   声明不得作为对用户缺页的新模块暴露给合同消费方；完整声明导出
 *   归 CP-09/10 完成后。运行时任务级 registry 从本声明同源构建
 *   （trace/taskRegistries.ts），与导出产物共用同一构建函数。
 *
 * 迁移纪律（票据 AC01/AC02）：
 * - 题干、素材、页序与必答规则原样保留（材料保真断言见
 *   __tests__/declaration.test.ts，对 g4 既有常量逐字对照）；
 * - 地图站点/路线/分段里程/全程里程取自 constants/routeData（原值）；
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

/** L2 trace 迁移页（逻辑页 2-6）；页 1 注意事项与页 7-12 为 legacy 页 */
export const G4_L2_TRACE_PAGE_IDS = [
  'scenario-intro',
  'problem-identification',
  'factor-analysis',
  'route-analysis',
  'station-recommendation',
] as const;

export const G4_L2_TRACE_PAGE_ID_SET = new Set<string>(G4_L2_TRACE_PAGE_IDS);

/** 未迁移页（CP-09/10 范围）：登记身份 + 显式接缝事实 */
const pendingMigrationFact = (order: number) => ({
  kind: 'constraint' as const,
  id: `fact_pending_migration_page_${order}`,
  description:
    '未迁移页（HCI-CP-09/10 范围）：保留旧 PageRouter 实现与既有提交行为；本声明仅登记页身份（页序/提交映射接缝），实例配置待后续迁移票补齐。',
});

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

export const G4_TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g4-experiment',
  moduleName: '4年级火车购票-交互',
  declarationVersion: '1.0.0',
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
    // 逻辑页 7-12：未迁移页（CP-09/10 范围）——仅登记页身份接缝
    {
      pageId: 'timeline-planning-tutorial',
      pageType: 'G4_TIMELINE_TUTORIAL',
      order: 7,
      title: '时间规划演示',
      instances: [],
      facts: [pendingMigrationFact(7)],
    },
    {
      pageId: 'user-solution-design',
      pageType: 'G4_SOLUTION_DESIGN',
      order: 8,
      title: '方案设计',
      instances: [],
      facts: [pendingMigrationFact(8)],
    },
    {
      pageId: 'plan-optimization',
      pageType: 'G4_PLAN_OPTIMIZATION',
      order: 9,
      title: '方案评估',
      instances: [],
      facts: [pendingMigrationFact(9)],
    },
    {
      pageId: 'ticket-filter',
      pageType: 'G4_TICKET_FILTER',
      order: 10,
      title: '车票筛选',
      instances: [],
      facts: [pendingMigrationFact(10)],
    },
    {
      pageId: 'ticket-pricing',
      pageType: 'G4_TICKET_PRICING',
      order: 11,
      title: '车票计价',
      instances: [],
      facts: [pendingMigrationFact(11)],
    },
    {
      pageId: 'task-completion',
      pageType: 'G4_COMPLETION',
      order: 12,
      title: '完成页',
      instances: [],
      facts: [pendingMigrationFact(12)],
    },
  ],
};

export function getDeclarationPage(pageId: string) {
  return G4_TASK_DECLARATION.pages.find(page => page.pageId === pageId);
}

export default G4_TASK_DECLARATION;
