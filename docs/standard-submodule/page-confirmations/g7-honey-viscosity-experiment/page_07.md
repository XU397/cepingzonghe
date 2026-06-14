---
title: page_07_experiment_intro confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 7
page_type: A1_FLOW
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 7
  standard_page_id: page_07_experiment_intro
  legacy_page_id: Page_07_Transition
  page_number: "7"
  pageDesc: 开启探索之旅

  page_type: A1_FLOW
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/A1_FLOW.md

  l0_page_facts:
    # 代码事实：legacy Page09_Transition.jsx 无输入控件。小明图片 + 对话气泡（落球法测量黏度）+ 引导文字 + 量筒 SVG 图示 + 下一页按钮。
    # handleStartExperiment 实际就是点"下一页"，canGoNext 恒 true（无必填校验）。
    content_items: [transition_text_07_01, character_image_07_01, beaker_illustration_07_01]
    fields: []
    controls: []
    default_visible_content_ids: [transition_text_07_01, character_image_07_01, beaker_illustration_07_01]
    active_triggers: [click_next]

  registry_mapping:
    field_ids: []
    content_ids: [transition_text_07_01, character_image_07_01, beaker_illustration_07_01]
    option_ids: []
    param_ids: []
    row_ids: []

  variance_report:
    level: V1
    items:
      - "主题内容替换：banana 实验前过渡 → honey 落球法实验介绍（小明+量筒图示）"
    impact: 仅主题内容替换，A1_FLOW 结构槽位（无字段、过渡+提交边界）不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 实验前阶段过渡, module_content: 落球法测量黏度实验介绍 }

  acceptance_expectations:
    - START_PAGE → (PAGE_IDLE 按全局规则采集) → SUBMIT_ATTEMPT
    - 无 TEXT/SELECT_ANSWER/EXECUTE_EXP 事件（A1_FLOW 无字段）
    - 参考 [page07_experiment_intro.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page07_experiment_intro.json)

  user_confirmation_status: pending
  notes: 实验前过渡页，A1_FLOW 无字段。代码源 Page09_Transition.jsx。
```
