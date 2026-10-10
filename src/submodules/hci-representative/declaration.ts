import type { TaskDeclaration } from '../../shared/assembly/types.ts';

/**
 * HCI 代表交互页任务声明（HCI-CP-01）。
 *
 * 本文件是代表页的唯一维护源：页面组装、页面事实、field/content
 * registry、合同包与目录均从该声明导出（npm run
 * export:hci-contract-package 后受 sync 测试保护）。
 *
 * 注意：
 * - 稳定逻辑页 ID `hci_rep_interactive_page` 与提交页码（mapping 生成
 *   的 1.01）是不同字段；
 * - 本模块是隔离代表页，不注册进生产 submoduleRegistry；
 * - 两份同类文本输入以不同 instanceId/fieldId 声明，验证同页同类
 *   组件不串值。
 */
export const HCI_REPRESENTATIVE_TASK: TaskDeclaration = {
  moduleId: 'hci-representative-page',
  moduleName: 'HCI 基础交互代表页',
  // 版本纪要（同版本发布身份不可变，内容变化必须升版）：
  // - 1.0.0 → 1.1.0：合同升 v1.1.0（actor 映射/拖拽配对/实验必填表）+
  //   manifest 记录完整实例配置（F7）+ inst_text_2 initialText 恢复演示（F8）
  // - 1.1.0 → 1.2.0（R2-1）：contractRefs 修正为与随包合同正文一致的
  //   hci-common-l2-contract@1.1.0（原误留 1.0.0，旧文件已删除）
  declarationVersion: '1.2.0',
  taskFamily: 'hci-representative',
  pages: [
    {
      pageId: 'hci_rep_interactive_page',
      pageType: 'HCI_REPRESENTATIVE_INTERACTIVE',
      order: 1,
      title: '基础交互代表页',
      instances: [
        {
          instanceId: 'inst_intro_content',
          componentId: 'hci.content.block',
          fieldId: 'intro_content',
          content: {
            title: '任务情景',
            body: '小明需要整理一份测评样本清单。请阅读材料，完成本页的三个问题：先选择一个整理方式，再勾选需要考虑的因素，最后分两点说明你的理由。',
            materials: ['rep_scenario.png'],
          },
        },
        {
          instanceId: 'inst_single',
          componentId: 'hci.choice.single',
          fieldId: 'field_single',
          questionText: '问题1：你认为最合适的整理方式是哪一种？',
          required: true,
          options: [
            { optionId: 'option_a', label: '按时间顺序整理' },
            { optionId: 'option_b', label: '按类别整理' },
            { optionId: 'option_c', label: '按重要程度整理' },
          ],
        },
        {
          instanceId: 'inst_multi',
          componentId: 'hci.choice.multi',
          fieldId: 'field_multi',
          questionText: '问题2：整理时需要考虑哪些因素？（多选）',
          required: false,
          options: [
            { optionId: 'option_a', label: '样本数量' },
            { optionId: 'option_b', label: '采集时间' },
            { optionId: 'option_c', label: '来源地区' },
            { optionId: 'option_d', label: '保存条件' },
          ],
        },
        {
          instanceId: 'inst_text_1',
          componentId: 'hci.text.input',
          fieldId: 'field_reason_1',
          questionText: '问题3：请说明你的理由（要点一）',
          required: true,
          placeholder: '输入第一点理由',
        },
        {
          instanceId: 'inst_text_2',
          componentId: 'hci.text.input',
          fieldId: 'field_reason_2',
          questionText: '问题3：请说明你的理由（要点二）',
          required: false,
          placeholder: '输入第二点理由（选填）',
          // 恢复场景演示（F8）：未编辑的恢复值进入提交状态，
          // 且恢复初始化不产生任何学生操作 trace 事件
          initialText: '（已恢复）上一场次的理由二草稿',
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必填项（问题1与问题3要点一）完成后才能进入下一页',
        },
        {
          kind: 'system_feedback',
          id: 'fact_blocked_feedback',
          description: '验证未通过时页面提示缺失项，并记录 SUBMIT_ATTEMPT(blocked)',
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
    path: 'src/submodules/hci-representative/declaration.ts',
  },
};
