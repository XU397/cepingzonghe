---
title: page_03_factor_selection confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 3
page_type: C1_INFO_SELECTION
variance_level: V2
requires_user_decision: true
revision_history:
  - { date: 2026-06-14, from: V1, to: V2, reason: "选项数 6 vs banana 4；C1 contract line 62 明确'选项数量不同属 V2 结构差异'。先前按 V1 内容差异处理不合规，外部审查 P1-4 修正。同时修正 option_id 主题语义→结构槽位 ID" }
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 3
  standard_page_id: page_03_factor_selection
  legacy_page_id: Page_03_Resource
  page_number: "3"
  pageDesc: 资料阅读

  page_type: C1_INFO_SELECTION
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/C1_INFO_SELECTION.md

  l0_page_facts:
    # 代码事实：legacy Page04_Resource.jsx 含 5 个资料卡按钮（brewing/viscosity/qa/storage/adulteration）
    # + modal 打开关闭 + 6 个 checkbox 选项多选。
    content_items:
      [resource_card_brewing, resource_card_viscosity, resource_card_qa, resource_card_storage, resource_card_adulteration]
    fields: [factor_selection]
    controls: [checkbox_group, modal]
    default_visible_content_ids: []
    active_triggers: [open_modal, close_modal, checkbox_toggle, submit]
  # 校验：selectedOptions.length > 0 才能下一页（多选，至少 1 项）。

  registry_mapping:
    field_ids: [factor_selection]
    content_ids:
      [resource_card_brewing, resource_card_viscosity, resource_card_qa, resource_card_storage, resource_card_adulteration]
    option_ids: [option_a, option_b, option_c, option_d, option_e, option_f]
    option_label_by_module:
      option_a: { display_name: 含水量, legacy_key: water_content }
      option_b: { display_name: 环境湿度, legacy_key: humidity }
      option_c: { display_name: 搅拌方式, legacy_key: stirring }
      option_d: { display_name: 发酵程度, legacy_key: fermentation }
      option_e: { display_name: 倾倒速度, legacy_key: pour_speed }
      option_f: { display_name: 杂质含量, legacy_key: impurities }
    param_ids: []
    row_ids: []
  # option_id 使用结构性 ID（option_a~f），符合 C1 contract line 25 约定。
  # 主题词（含水量/湿度等）只进 option_label_by_module.display_name + content_registry，不进 option_id。

  variance_report:
    level: V2
    items:
      - "主题内容替换：香蕉相关 5 资料卡 → 蜂蜜相关 5 资料卡（酿造/黏度/问答/储存/掺假）"
      - "[V2 主因] 选项数：banana 4（option_a~d）→ honey 6（option_a~f）。C1 contract line 62 明确'选项数量与 banana 不同属 V2 结构差异'，先前按 V1 内容差异处理不合规，现修正为 V2"
    impact: C1_INFO_SELECTION 页面族槽位（资料卡 modal + checkbox 多选 + 提交补救）不变，但选项数扩展为 6，field_registry 需为 honey 模块注册 6 个 option_*（option_role: candidate_factor）
    requires_user_decision: true
  decision_required:
    question_id: page_03_c1_six_options_registry
    question: honey page_03 的 6 选项如何在 field_registry 承载？
    options:
      - id: A_extend_field_registry
        label: "扩展 honey 模块的 field_registry，注册 option_a~f 6 个 candidate_factor"
        implication: "registry 层面支持；C1 page_type_contract 不变；选项数差异作为 per-module registry 扩展"
      - id: B_request_contract_change
        label: "升级 C1 contract 限定选项数范围或新增 multi-variant 选项族"
        implication: "需 KB change-id 升级标准；cp opsx 暂停等待"
    user_decision: A_extend_field_registry
    confirmed_at: 2026-06-14
    confirmed_by: user
    blocks_implementation: false  # 决策已定；页面整体 approve 状态仍 pending

  theme_substitutions:
    - { standard_content: 香蕉相关资料卡 5 张, module_content: 蜂蜜相关资料卡 5 张 }
    - { standard_content: 影响因素选项 4 个, module_content: 影响因素选项 6 个（温度/湿度/搅拌/发酵/倾倒/杂质），option_id 用 option_a~f 结构槽位 }

  acceptance_expectations:
    - START_PAGE
    - OPEN_MODAL / CLOSE_MODAL 查看资料卡（5 张）
    - CHECKBOX_TOGGLE 勾选/取消（含修正序列，6 选项）
    - SUBMIT_ATTEMPT；空提交补救（至少选 1 项）
    - 参考 [page03_factor_selection.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page03_factor_selection.json)

  user_confirmation_status: pending
  notes: 5 资料卡 + factor_selection 多选（6 选项）。代码源 Page04_Resource.jsx。V2 修正（外部审查 P1-4）：选项数 6 vs banana 4 按 C1 contract line 62 属 V2 结构差异，先前误判 V1 已纠正；option_id 已从主题语义 ID（option_temperature 等）改为结构槽位 ID（option_a~f），主题词进 option_label_by_module.display_name + content_registry。decision_required 未定前阻断该页实施。
```
