---
title: page_13_task_finish confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 13
page_type: A1_FLOW
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 13
  standard_page_id: page_13_task_finish
  legacy_page_id: Page_13_Summary
  page_number: "13"
  pageDesc: 任务完成

  page_type: A1_FLOW
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/A1_FLOW.md

  l0_page_facts:
    # 代码事实：legacy Page14_Solution.jsx 的 handleNextPage 在提交成功后，
    # 若 flowContext.submoduleId === 'g7-tracking-experiment' 且有 onComplete，则调 onComplete() 触发 Flow 完成；
    # 否则 navigateToPage(13) 跳 Page13_Summary（hidden 完成页）。
    # 新模块采用 Flow 完成路径：page_12 提交成功后触发 Flow onComplete，page_13 作为任务结束边界。
    content_items: [task_finish_content_13_01]
    fields: []
    controls: []
    default_visible_content_ids: [task_finish_content_13_01]
    active_triggers: [task_finish]

  registry_mapping:
    field_ids: []
    content_ids: [task_finish_content_13_01]
    option_ids: []
    param_ids: []
    row_ids: []

  variance_report:
    level: V1
    items:
      - "主题内容替换：香蕉任务完成 → 蜂蜜黏度任务完成"
      - "完成触发路径：legacy 经 page_12(onComplete) 或 navigateToPage(13)；新模块统一走 Flow onComplete 边界"
    impact: 仅主题内容替换，A1_FLOW 任务结束边界结构不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 香蕉变黑任务完成, module_content: 蜂蜜黏度任务完成 }

  acceptance_expectations:
    - START_PAGE → (PAGE_IDLE 按全局规则采集) → TASK_FINISH(R¹)
    - TASK_FINISH 只用于任务结束页生命周期，不直接作为 L3 探究行为标签
    - trace flush 与 submission envelope 边界
    - 参考 [page13_task_finish.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page13_task_finish.json)

  user_confirmation_status: pending
  notes: 任务完成边界页，A1_FLOW。完成触发由 page_12 提交成功后的 Flow onComplete 承载（对应 legacy Page14_Solution 的 flowContext.onComplete 路径）。TASK_FINISH 是生命周期事件，不作为 L3 探究行为标签。
  implementation_source_clarification:
    - legacy 文件 `Page13_Summary.jsx` 是 legacy 模块的 fallback 完成页（当无 flowContext.onComplete 时 navigateToPage(13) 跳转），**不是**新标准子模块 page_13 trace 页的实施来源。
    - 新标准子模块 page_13 的实施参照 banana `Page14TaskCompletion.tsx`（Component goToNextPage 在最后一页触发 Flow onComplete），不参照 legacy Page13_Summary.jsx。
    - legacy Page13_Summary.jsx 将在 Change B（legacy 退役）中清理。
```
