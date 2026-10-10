import type { ComponentDeclaration } from './types.ts';

/**
 * HCI 公共交互组件的权威声明清单（白盒目录与合同包的唯一维护源）。
 *
 * 新增可复用组件时在此登记声明；白盒目录、field/content registry
 * 与合同包均从本清单导出，禁止在别处维护第二份展示正文。
 */
export const BUILTIN_COMPONENT_DECLARATIONS: ComponentDeclaration[] = [
  {
    componentId: 'hci.content.block',
    componentKind: 'content',
    version: '1.0.0',
    displayName: '内容呈现块',
    description:
      '呈现任务说明、情景材料或资料正文。系统呈现与学生操作通过事件 actor 元数据区分：曝光为系统驱动（CONTENT_EXPOSE，actor=system），学生主动展开/激活才记 CONTENT_ACTIVATE（actor=student）。',
    configKeys: ['content.title', 'content.body', 'content.materials'],
    valueStructure: '无答案值；content_id 定位到内容块，素材进入页面事实 materials。',
    events: [
      {
        eventType: 'CONTENT_EXPOSE',
        whenToEmit: '内容块挂载并进入可见状态时',
        actor: 'system',
        valueShape: { content_id: '内容块稳定 ID' },
      },
      {
        eventType: 'CONTENT_ACTIVATE',
        whenToEmit: '学生主动展开/激活内容时',
        actor: 'student',
        valueShape: { content_id: '内容块稳定 ID' },
      },
    ],
    collectionBoundary:
      '仅记录曝光与主动激活边界，不记录滚动/悬停等原始信号；默认可见不冒充主动关注证据。',
  },
  {
    componentId: 'hci.choice.single',
    componentKind: 'single_choice',
    version: '1.0.0',
    displayName: '单选组',
    description:
      '互斥选项组。改选时以 value_before 记录先前选项、value_after 记录新选项，保留修改过程；最终答案取提交时选中项。',
    configKeys: ['options', 'questionText', 'required'],
    valueStructure:
      '值为稳定 optionId；answerList 文案格式化为 "<选项ID>. <选项文本>"（由 mapping.formatAnswer 完成）。',
    events: [
      {
        eventType: 'SELECT_ANSWER',
        whenToEmit: '学生点击任一选项时（含改选）',
        actor: 'student',
        valueShape: {
          question_id: '字段绑定的题目 ID',
          option_id: '新选中选项 ID',
          value_before: '先前选中 optionId（首次为 null）',
          value_after: '新选中 optionId',
        },
      },
    ],
    collectionBoundary: '每次有效点击记一条；合法重复抑制沿用提交层语义，不吞并有意义的改选。',
  },
  {
    componentId: 'hci.choice.multi',
    componentKind: 'multi_choice',
    version: '1.0.0',
    displayName: '多选组',
    description:
      '独立勾选项集合。勾选与取消都记录 CHECKBOX_TOGGLE；value_before/value_after 为整组已选 optionId 快照，保证取消过程可追溯。',
    configKeys: ['options', 'questionText', 'required'],
    valueStructure:
      '值为已选 optionId 数组；answerList 文案格式化为逗号分隔的 "<选项ID>. <选项文本>"。',
    events: [
      {
        eventType: 'CHECKBOX_TOGGLE',
        whenToEmit: '学生勾选或取消任一选项时',
        actor: 'student',
        valueShape: {
          question_id: '字段绑定的题目 ID',
          option_id: '被切换选项 ID',
          value_before: '切换前整组已选 ID 快照',
          value_after: '切换后整组已选 ID 快照',
        },
      },
    ],
    collectionBoundary: '每次勾选/取消记一条；不把取消解释为主动放弃或操作错误。',
  },
  {
    componentId: 'hci.text.input',
    componentKind: 'text_input',
    version: '1.0.0',
    displayName: '文本输入',
    description:
      '受控文本输入，内部复用既有 createTextEventCollector：输入法 composition 期间不落 TEXT_CHANGE，按 debounce/字符增量合并，blur/submit/dispose 补齐收尾。',
    configKeys: ['placeholder', 'questionText', 'required', 'initialText'],
    valueStructure: '值为字符串全文；最终答案取提交时文本。',
    events: [
      {
        eventType: 'TEXT_FOCUS',
        whenToEmit: '聚焦时',
        actor: 'student',
        valueShape: { field_id: '字段 ID', value_before: '聚焦前文本' },
      },
      {
        eventType: 'TEXT_CHANGE',
        whenToEmit: '按合并粒度（debounce/字符增量）落盘时',
        actor: 'student',
        valueShape: {
          field_id: '字段 ID',
          value_before: '上次已上报文本',
          value_after: '当前文本（以元数据 char_count_after 表达）',
        },
      },
      {
        eventType: 'TEXT_BLUR',
        whenToEmit: '失焦或提交/销毁收尾时',
        actor: 'student',
        valueShape: { field_id: '字段 ID', value_before: '聚焦前文本', value_after: '最终文本' },
      },
    ],
    collectionBoundary:
      '合并粒度采集，不逐字上报；composition 输入中不产生中间事件；blur/submit/dispose 均触发收尾 flush。',
  },
  {
    componentId: 'hci.experiment.simulation',
    componentKind: 'experiment',
    version: '1.0.0',
    displayName: '共享实验流程',
    description:
      '可装载任务实验模型的共享操作流程：任务提供参数定义、计算与结果渲染（task-provided），本组件只编排"修改参数 → 运行 → 比较结果 → 重置"的操作与采集，不复制任务计算模型。内部复用既有 createExperimentEventCollector 保留确认过的重复运行抑制。',
    configKeys: ['experimentModel', 'questionText'],
    valueStructure:
      '值为该实例的实验状态快照 { paramValues, runs, resetCount }；运行记录含 runIndex/expRunId/params/result，与 EXECUTE_EXP 的 param_snapshot/result_snapshot/run_seq 一一对应。不产出 answerList 答案。',
    events: [
      {
        eventType: 'SET_EXP_PARAM',
        whenToEmit: '学生修改任一实验参数且取值实际变化时',
        actor: 'student',
        valueShape: {
          param_id: '参数稳定 ID',
          param_name: '参数名',
          value_before: '修改前取值（首次为 null）',
          value_after: '修改后取值',
        },
      },
      {
        eventType: 'EXECUTE_EXP',
        whenToEmit: '学生点击运行且未被重复运行抑制时',
        actor: 'student',
        valueShape: {
          exp_run_id: '本次运行 ID（实例内按 run_seq 递增）',
        },
      },
      {
        eventType: 'RESET_EXP',
        whenToEmit: '学生点击重置时',
        actor: 'student',
        valueShape: {},
      },
    ],
    collectionBoundary:
      '相同参数在 expRunDebounceMs 抑制窗口内的重复运行不产生新 EXECUTE_EXP（已确认的防双击抑制）；重置把重置前参数状态保留在 param_snapshot_before_reset；系统呈现（初始状态/结果画面）不产生实验事件，不冒充学生操作；禁止逐帧记录。',
  },
  {
    componentId: 'hci.timeline.plan-board',
    componentKind: 'timeline_plan',
    version: '1.0.0',
    displayName: '共享时间线方案编排板',
    description:
      '把可拖拽活动条安排到一套时间线方案里的共享编排板：任务通过 timeline 配置提供活动集合（含时长）与并行轨道集合（沿用既有任务规则，组件不重新设计测评），本组件只负责拖放编排、结构与采集。一个实例 = 一套独立方案；多次拖拽、位置调整、移回调色板与重置均只作用于本实例。',
    configKeys: ['timeline.items', 'timeline.tracks', 'questionText'],
    valueStructure:
      '值为该实例的结构化方案快照 { placements, relationships }：placement 含 placementId/itemId/trackId/startMinute/durationMinutes（位置与时长），relationships 派生同轨道先后（serial）与跨轨道时间重叠（parallel）事实；最终 answerList 与画面来自同一快照。',
    events: [
      {
        eventType: 'DRAG_START',
        whenToEmit: '学生开始拖拽活动条（调色板或已放置条）时',
        actor: 'student',
        valueShape: {
          drag_id: '本次拖拽尝试的稳定配对 ID（与 DRAG_END 配对）',
          item_id: '活动稳定 ID（来自 timeline.items 配置）',
          value_before: '拖拽开始前本方案的结构化快照',
        },
      },
      {
        eventType: 'DRAG_END',
        whenToEmit:
          '拖拽结束时无论结局如何都发出：落入本方案轨道（含位置调整与移回调色板）为 complete，调色板条未放置放回为 cancel，落在任何有效区域之外为 outside_target',
        actor: 'student',
        valueShape: {
          drag_id: '与 DRAG_START 配对',
          drag_outcome: 'complete | cancel | outside_target',
          target_instance_id: 'complete 结局下被修改的方案实例 ID',
          drop_zone_id: 'outside_target 结局的实际落点区域 ID',
          value_before: '拖拽开始前的结构化快照',
          value_after: '拖拽结束后的结构化快照（cancel/outside_target 不改变方案）',
        },
      },
    ],
    collectionBoundary:
      '每次尝试以 DRAG_START + DRAG_END 成对记录（drag_id 配对）；禁止逐帧 pointer/mousemove 记录；不把取消解释为主动放弃或操作错误；未放置（cancel/outside_target）不改变答案也不丢弃尝试事实；连续再次开始拖拽不被防抖吞掉。',
  },
];

const BUILTIN_COMPONENT_BY_ID = new Map(
  BUILTIN_COMPONENT_DECLARATIONS.map(component => [component.componentId, component])
);

export function getBuiltinComponentDeclaration(
  componentId: string
): ComponentDeclaration | undefined {
  return BUILTIN_COMPONENT_BY_ID.get(componentId);
}
