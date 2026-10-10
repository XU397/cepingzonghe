import type { ComponentDeclaration, TaskDeclaration } from '../types';

/** 测试夹具：四类基础组件 + 单页任务声明（合同包与任务校验器共用） */
export const fixtureComponents: ComponentDeclaration[] = [
  {
    componentId: 'hci.content.block',
    componentKind: 'content',
    version: '1.0.0',
    displayName: '内容呈现块',
    description: '内容',
    configKeys: ['content.body'],
    valueStructure: '无答案值',
    events: [{ eventType: 'CONTENT_EXPOSE', whenToEmit: '挂载', actor: 'system' }],
    collectionBoundary: '仅边界事件',
  },
  {
    componentId: 'hci.choice.single',
    componentKind: 'single_choice',
    version: '1.0.0',
    displayName: '单选组',
    description: '单选',
    configKeys: ['options'],
    valueStructure: 'optionId',
    events: [{ eventType: 'SELECT_ANSWER', whenToEmit: '点击选项', actor: 'student' }],
    collectionBoundary: '每次有效点击一条',
  },
  {
    componentId: 'hci.choice.multi',
    componentKind: 'multi_choice',
    version: '1.0.0',
    displayName: '多选组',
    description: '多选',
    configKeys: ['options'],
    valueStructure: 'optionId 数组',
    events: [{ eventType: 'CHECKBOX_TOGGLE', whenToEmit: '勾选/取消', actor: 'student' }],
    collectionBoundary: '每次勾选/取消一条',
  },
  {
    componentId: 'hci.text.input',
    componentKind: 'text_input',
    version: '1.0.0',
    displayName: '文本输入',
    description: '文本',
    configKeys: ['placeholder'],
    valueStructure: 'string',
    events: [{ eventType: 'TEXT_FOCUS', whenToEmit: '聚焦', actor: 'student' }],
    collectionBoundary: '合并粒度',
  },
];

export const fixtureTask: TaskDeclaration = {
  moduleId: 'hci-export-test',
  moduleName: '导出测试模块',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-export-test-family',
  pages: [
    {
      pageId: 'export_test_page',
      pageType: 'HCI_EXPORT_TEST_PAGE',
      order: 1,
      title: '导出测试页',
      instances: [
        {
          instanceId: 'inst_content',
          componentId: 'hci.content.block',
          fieldId: 'intro_content',
          content: {
            title: '情景',
            body: '请阅读以下材料完成作答。',
            materials: ['material_intro.png'],
          },
        },
        {
          instanceId: 'inst_single',
          componentId: 'hci.choice.single',
          fieldId: 'field_single',
          questionText: '选择一个答案',
          required: true,
          options: [
            { optionId: 'option_a', label: '甲' },
            { optionId: 'option_b', label: '乙' },
          ],
        },
        {
          instanceId: 'inst_multi',
          componentId: 'hci.choice.multi',
          fieldId: 'field_multi',
          questionText: '选择多个因素',
          options: [
            { optionId: 'option_a', label: '温度' },
            { optionId: 'option_b', label: '湿度' },
          ],
        },
        {
          instanceId: 'inst_text_1',
          componentId: 'hci.text.input',
          fieldId: 'field_text_1',
          questionText: '想法一',
          required: true,
        },
        {
          instanceId: 'inst_text_2',
          componentId: 'hci.text.input',
          fieldId: 'field_text_2',
          questionText: '想法二',
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_require_text1',
          description: '想法一必答',
          sourceInstanceId: 'inst_text_1',
        },
      ],
    },
  ],
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' },
  ],
  source: { repo: 'cp', path: 'src/submodules/hci-export-test/declaration.ts' },
};

export const fixturePageNumberBindings = [
  { pageId: 'export_test_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.01' },
];
