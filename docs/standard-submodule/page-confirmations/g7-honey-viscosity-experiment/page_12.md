---
title: page_12_solution_selection confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 12
page_type: E1_CHART_PLAN_DECISION
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 12
  standard_page_id: page_12_solution_selection
  legacy_page_id: Page_12_Solution
  page_number: "12"
  pageDesc: 方案选择

  page_type: E1_CHART_PLAN_DECISION
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/E1_CHART_PLAN_DECISION.md

  l0_page_facts:
    # 代码事实：legacy Page14_Solution.jsx 含：
    # - 左侧 LineChart 折线图（温度×含水量×落球时间关系）
    # - 右侧动态方案表（用户 ADD_ROW/DELETE_ROW，每行温度下拉+含水量下拉+最佳方案星标）
    # - 理由 textarea（minChar=4，maxLength=500）
    # - 单选最佳方案（handleToggleBest，只能 1 行标 best）
    content_items: [chart_evidence_12_01, solution_selection_instruction_12_01]
    fields: [chart_evidence_1, plan_table, reason_text]
    controls: [chart, dynamic_table, text_input, star_toggle]
    default_visible_content_ids: [chart_evidence_12_01, solution_selection_instruction_12_01]
    active_triggers: [chart_hover, chart_focus, chart_blur, data_point_focus, data_point_blur, add_row, delete_row, set_plan_param, select_best, focus, text_change, blur, submit]
  # 校验：canSubmit = 至少 1 行温度+含水量都填 + reason_text.trim().length >= 4。

  registry_mapping:
    field_ids: [chart_evidence_1, plan_table, reason_text]
    content_ids: [chart_evidence_12_01, solution_selection_instruction_12_01]
    option_ids: []
    param_ids: [plan_param_1, plan_param_2]
    row_ids: []  # 运行时动态生成，无静态值
    param_slots:
      plan_param_1: { display_name_by_module: { honey: 温度 }, options: [25, 30, 35, 40, 45] }
      plan_param_2: { display_name_by_module: { honey: 含水量 }, options: [15, 17, 19, 21] }
  # param_id 使用结构性 ID（plan_param_1/2），符合 E1 contract line 33 约定：
  # "plan_param_1（banana display: 品种）、plan_param_2（banana display: 温度）。主题词只在 display_name_by_module，不进 field_id/param_id"。
  # honey 的主题词（温度/含水量）进 display_name_by_module.honey + content_registry。

  variance_report:
    level: V1
    items:
      - "主题内容替换：香蕉品种+温度方案表 → 蜂蜜温度+含水量方案表"
      - "param display_name 替换：banana plan_param_1 display=品种 → honey display=温度；banana plan_param_2 display=温度 → honey display=含水量。param_id 结构槽位（plan_param_1/2）不变，仅 display_name_by_module 和 options 值替换"
      - "图表内容：香蕉变黑折线图 → 蜂蜜落球时间折线图（1 张，与 banana 一致）"
    impact: 仅主题内容与 param display 语义替换，E1_CHART_PLAN_DECISION 结构槽位（图表+动态表+理由+最佳方案+2 param_slots）不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 香蕉品种×温度方案选择, module_content: 蜂蜜温度×含水量方案选择 }
    - { standard_content: plan_param_1 display=品种, module_content: plan_param_1 display=温度 }
    - { standard_content: plan_param_2 display=温度, module_content: plan_param_2 display=含水量 }

  acceptance_expectations:
    - CHART_HOVER(chart_evidence_1, hover_ms≥阈值, data_snapshot)
    - ADD_ROW / DELETE_ROW on plan_table，row_id 唯一
    - SET_PLAN_PARAM(plan_param_temperature / plan_param_water_content)
    - reason_text 的 TEXT_FOCUS → TEXT_CHANGE → TEXT_BLUR
    - SELECT_BEST（单选最佳方案星标）
    - SUBMIT_ATTEMPT；plan_table + reason_text 必填校验
    - 参考 [page12_solution_selection.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page12_solution_selection.json)

  user_confirmation_status: pending
  notes: 图表证据 + 动态方案表 + 理由文本。代码源 Page14_Solution.jsx。V1 修正（外部审查 P1-5）：param_id 从主题语义 ID（plan_param_temperature/water_content）改为结构槽位 ID（plan_param_1/2），符合 E1 contract line 33 约定；主题词（温度/含水量）进 display_name_by_module.honey + content_registry，不进 param_id。field_id 不含主题词。动态行运行时生成，row_id 无静态值（与 banana 一致）。
```
