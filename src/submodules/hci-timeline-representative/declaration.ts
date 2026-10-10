import type { TaskDeclaration } from '../../shared/assembly/types.ts';

/**
 * HCI 时间线方案代表页任务声明（HCI-CP-03）。
 *
 * 本文件是时间线代表页的唯一维护源：页面组装、页面事实、field/content
 * registry、合同包与目录均从该声明导出（npm run
 * export:hci-contract-package 后受 sync 测试保护）。
 *
 * 边界（票据 AC01）：
 * - 五项活动与时长、两条并行轨道规则直接取自 g4 火车购票既有任务配置
 *   （洗水壶 1 分钟 / 烧热水 10 分钟 / 灌水 2 分钟 / 整理背包 2 分钟 /
 *   吃早饭 6 分钟），本票不重新设计测评、不做规则解释；
 * - 同页两个方案实例复用同一共享时间线编排板（DeclarativeTimelinePlanBoard），
 *   两套方案状态互不串用；
 * - 方案无必答约束（不新增规则）：未放置、取消与区域外结束均不阻断提交，
 *   尝试事实保留在操作记录中；
 * - 本模块是隔离代表页，不注册进生产 submoduleRegistry。
 */
export const HCI_TIMELINE_REPRESENTATIVE_TASK: TaskDeclaration = {
  moduleId: 'hci-timeline-representative',
  moduleName: 'HCI 时间线方案代表页',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-timeline-representative',
  pages: [
    {
      pageId: 'hci_timeline_plan_page',
      pageType: 'HCI_TIMELINE_PLAN_DESIGN',
      order: 1,
      title: '时间线方案代表页',
      instances: [
        {
          instanceId: 'inst_timeline_intro',
          componentId: 'hci.content.block',
          fieldId: 'timeline_intro_content',
          content: {
            title: '任务情景',
            body: '出发前有五件事要安排：洗水壶、烧热水、灌水到保温杯、整理背包、吃早饭。请把活动条拖入两套方案的时间线：同一条线上按时间先后串行安排，两条线之间时间重叠即为并行。两套方案相互独立，可随时调整或重置。',
            materials: ['timeline_scenario.png'],
          },
        },
        {
          instanceId: 'inst_plan_one',
          componentId: 'hci.timeline.plan-board',
          fieldId: 'field_plan_one',
          questionText: '方案一：请拖动活动条安排出发前的准备',
          timeline: {
            items: [
              {
                itemId: 'task_wash_kettle',
                label: '洗水壶',
                durationMinutes: 1,
                orderIndex: 1,
              },
              {
                itemId: 'task_boil_water',
                label: '烧热水',
                durationMinutes: 10,
                orderIndex: 2,
              },
              {
                itemId: 'task_fill_thermos',
                label: '灌水到保温杯',
                durationMinutes: 2,
                orderIndex: 3,
              },
              {
                itemId: 'task_pack_bag',
                label: '整理背包',
                durationMinutes: 2,
                orderIndex: 4,
              },
              {
                itemId: 'task_breakfast',
                label: '吃早饭',
                durationMinutes: 6,
                orderIndex: 5,
              },
            ],
            tracks: [
              { trackId: 'track_main', label: '主线' },
              { trackId: 'track_sub', label: '并行线' },
            ],
          },
        },
        {
          instanceId: 'inst_plan_two',
          componentId: 'hci.timeline.plan-board',
          fieldId: 'field_plan_two',
          questionText: '方案二：请拖动活动条安排另一套出发准备',
          timeline: {
            items: [
              {
                itemId: 'task_wash_kettle',
                label: '洗水壶',
                durationMinutes: 1,
                orderIndex: 1,
              },
              {
                itemId: 'task_boil_water',
                label: '烧热水',
                durationMinutes: 10,
                orderIndex: 2,
              },
              {
                itemId: 'task_fill_thermos',
                label: '灌水到保温杯',
                durationMinutes: 2,
                orderIndex: 3,
              },
              {
                itemId: 'task_pack_bag',
                label: '整理背包',
                durationMinutes: 2,
                orderIndex: 4,
              },
              {
                itemId: 'task_breakfast',
                label: '吃早饭',
                durationMinutes: 6,
                orderIndex: 5,
              },
            ],
            tracks: [
              { trackId: 'track_main', label: '主线' },
              { trackId: 'track_sub', label: '并行线' },
            ],
          },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_task_rule_durations',
          description:
            '五项活动时长为任务规则配置（洗水壶1分钟/烧热水10分钟/灌水2分钟/整理背包2分钟/吃早饭6分钟），组件不得重新设计或改写',
          sourceInstanceId: 'inst_plan_one',
        },
        {
          kind: 'constraint',
          id: 'fact_no_required_placement',
          description:
            '两套方案均无必答/必放约束：未放置、取消与区域外结束不改变答案也不阻断提交，尝试事实保留在操作记录',
        },
        {
          kind: 'actionable_object',
          id: 'fact_drag_items',
          description: '可拖拽对象为五项活动条（palette 拿起、方案轨道放置、可调整与移回）',
          sourceInstanceId: 'inst_plan_one',
        },
        {
          kind: 'system_feedback',
          id: 'fact_serial_parallel_display',
          description:
            '串行/并行关系为放置结构的事实呈现（同轨道先后=串行，跨轨道时间重叠=并行），前端不做规则解释',
        },
      ],
    },
  ],
  contractRefs: [
    {
      contractId: 'hci-common-l2-contract',
      version: '1.1.0',
      relationship: 'inherits',
    },
  ],
  source: {
    repo: 'cp',
    path: 'src/submodules/hci-timeline-representative/declaration.ts',
  },
};
