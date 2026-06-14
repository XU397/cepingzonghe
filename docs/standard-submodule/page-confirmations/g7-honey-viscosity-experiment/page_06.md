---
title: page_06_method_evaluation confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 6
page_type: B3_TEXT_MATRIX_EVALUATION
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 6
  standard_page_id: page_06_method_evaluation
  legacy_page_id: Page_06_Evaluation
  page_number: "6"
  pageDesc: 方案评估

  page_type: B3_TEXT_MATRIX_EVALUATION
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/B3_TEXT_MATRIX_EVALUATION.md

  l0_page_facts:
    # 代码事实：legacy Page08_Evaluation.jsx 含 3 方法（observation/ballFall/flowRate）× 优缺点 = 6 个 textarea。
    # MIN_FILLED_FIELDS=6，canNavigate 要求 filledFieldsCount === 6（全填）。
    content_items: [method_material_1, method_material_2, method_material_3]
    fields:
      [method_1_advantage, method_1_disadvantage, method_2_advantage, method_2_disadvantage, method_3_advantage, method_3_disadvantage]
    controls: [text_input, text_input, text_input, text_input, text_input, text_input, method_card, method_card, method_card]
    default_visible_content_ids: [method_material_1, method_material_2, method_material_3]
    active_triggers: [focus, text_change, blur, submit]
  # method_slot: 1/2/3；evaluation_side: advantage/disadvantage。结构槽位与 banana 完全一致。

  registry_mapping:
    field_ids:
      [method_1_advantage, method_1_disadvantage, method_2_advantage, method_2_disadvantage, method_3_advantage, method_3_disadvantage]
    content_ids: [method_material_1, method_material_2, method_material_3]
    option_ids: []
    param_ids: []
    row_ids: []

  variance_report:
    level: V1
    items:
      - "主题内容替换：3 种香蕉黑变测量方法（图像/网格/称重）→ 3 种蜂蜜黏度比较方法（观察法/落球法/流速法）"
    impact: 仅主题内容替换，B3_TEXT_MATRIX_EVALUATION 结构槽位（3方法×2优缺点=6 field）不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 图像法/网格法/称重法, module_content: 观察法/落球法/流速法 }

  acceptance_expectations:
    - START_PAGE(initial_visible=[method_material_1/2/3])
    - 每个框 TEXT_FOCUS → TEXT_CHANGE → TEXT_BLUR，带 method_slot + evaluation_side metadata
    - 跨方法/跨优缺点切换可追溯
    - SUBMIT_ATTEMPT；6 必填字段校验 + 空提交补救
    - 参考 [page06_method_evaluation.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page06_method_evaluation.json)

  user_confirmation_status: pending
  notes: 3 方法 × 优缺点评价页。代码源 Page08_Evaluation.jsx。method_slot/evaluation_side 不含主题词，结构槽位与 banana 一致。
```
