---
title: page_05_plan_generation confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 5
page_type: B2_TEXT_MULTI_PARALLEL
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 5
  standard_page_id: page_05_plan_generation
  legacy_page_id: Page_05_Design
  page_number: "5"
  pageDesc: 方案设计

  page_type: B2_TEXT_MULTI_PARALLEL
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/B2_TEXT_MULTI_PARALLEL.md

  l0_page_facts:
    # 代码事实：legacy Page07_Design.jsx 含 3 个并行 textarea（idea1/idea2/idea3），每个 maxLength=300，minChar=2。
    content_items: [plan_generation_instruction]
    fields: [input_idea_1, input_idea_2, input_idea_3]
    controls: [text_input, text_input, text_input]
    default_visible_content_ids: [plan_generation_instruction]
    active_triggers: [focus, text_change, blur, submit]
  # 校验：3 个框均 trim().length >= MIN_CHAR_COUNT(2) 才能下一页。

  registry_mapping:
    field_ids: [input_idea_1, input_idea_2, input_idea_3]
    content_ids: [plan_generation_instruction]
    option_ids: []
    param_ids: []
    row_ids: []

  variance_report:
    level: V1
    items:
      - "主题内容替换：测量黑变比例的想法 → 比较两瓶蜂蜜黏度的方法（观察/落球/流速）"
    impact: 仅主题内容替换，B2_TEXT_MULTI_PARALLEL 结构槽位（3 并行输入框）不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 测量香蕉黑变比例的想法, module_content: 比较蜂蜜黏度的方法 }

  acceptance_expectations:
    - START_PAGE(initial_visible=[plan_generation_instruction])
    - 每个框 TEXT_FOCUS → TEXT_CHANGE → TEXT_BLUR
    - 跨框切换 metadata 带 field_id 变化
    - SUBMIT_ATTEMPT；3 必填字段校验 + 空提交补救
    - 参考 [page05_multi_idea_generation.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page05_multi_idea_generation.json)

  user_confirmation_status: pending
  notes: 3 并行输入框方案生成页。代码源 Page07_Design.jsx。结构与 banana 完全一致。
```
