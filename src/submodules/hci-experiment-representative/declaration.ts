import type { TaskDeclaration } from '../../shared/assembly/types.ts';

/**
 * HCI 实验代表页任务声明（HCI-CP-02）。
 *
 * 本文件是实验代表页的唯一维护源：页面组装、页面事实、field/content
 * registry、合同包与目录均从该声明导出（npm run
 * export:hci-contract-package 后受 sync 测试保护）。
 *
 * 边界（票据 AC01）：
 * - 参数定义/计算/结果渲染由任务侧模型提供（models/ 目录），
 *   声明只携带 experimentModel 身份引用；
 * - 同页两个实验实例装载两个不同模型，复用同一共享实验流程
 *   （DeclarativeExperimentPanel），不是复制组件实现差异；
 * - 实验页不设置必答/必做次数约束（AC04：不新增规则）；
 * - 本模块是隔离代表页，不注册进生产 submoduleRegistry。
 */
export const HCI_EXPERIMENT_REPRESENTATIVE_TASK: TaskDeclaration = {
  moduleId: 'hci-experiment-representative',
  moduleName: 'HCI 共享实验流程代表页',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-experiment-representative',
  pages: [
    {
      pageId: 'hci_exp_simulation_page',
      pageType: 'HCI_EXPERIMENT_SIMULATION',
      order: 1,
      title: '共享实验流程代表页',
      instances: [
        {
          instanceId: 'inst_experiment_intro',
          componentId: 'hci.content.block',
          fieldId: 'experiment_intro_content',
          content: {
            title: '实验情景',
            body: '本页验证共享实验流程可装载不同任务模型：调整参数、运行实验、对比结果、重置后重新探索。两个实验相互独立，可自由操作，没有必做次数或正确性要求。',
            materials: ['exp_scenario.png'],
          },
        },
        {
          instanceId: 'inst_exp_kettle',
          componentId: 'hci.experiment.simulation',
          fieldId: 'field_exp_kettle',
          questionText: '实验一：电热水壶加热——选择档位并调节水量，观察烧开时间',
          experimentModel: { modelId: 'model.kettle-heating', modelVersion: '1.0.0' },
        },
        {
          instanceId: 'inst_exp_ramp',
          componentId: 'hci.experiment.simulation',
          fieldId: 'field_exp_ramp',
          questionText: '实验二：斜面小车下滑——调节斜面角度与小车质量，观察滑行距离',
          experimentModel: { modelId: 'model.ramp-slide', modelVersion: '1.0.0' },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_no_required_runs',
          description: '实验可自由运行与重置，无必做次数、无正确性门槛（不新增规则）',
        },
        {
          kind: 'system_feedback',
          id: 'fact_result_compare_display',
          description: '结果对比画面由系统呈现；实验事件仅在学生修改参数/运行/重置时记录',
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
    path: 'src/submodules/hci-experiment-representative/declaration.ts',
  },
};
