---
title: page_02_question_generation confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 2
page_type: B1_TEXT_SINGLE
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 2
  standard_page_id: page_02_question_generation
  legacy_page_id: Page_02_Question
  page_number: "2"
  pageDesc: 提出问题

  page_type: B1_TEXT_SINGLE
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/B1_TEXT_SINGLE.md

  l0_page_facts:
    content_items:
      # legacy Page03_Question.jsx 含 9 条对话气泡 + 1 任务描述指令
      [dialogue_bubble_02_01, dialogue_bubble_02_02, dialogue_bubble_02_03, dialogue_bubble_02_04, dialogue_bubble_02_05, dialogue_bubble_02_06, dialogue_bubble_02_07, dialogue_bubble_02_08, dialogue_bubble_02_09, instruction_text_02_01]
    fields: [input_question_1]
    controls: [text_input, chat_scroll_region]
    default_visible_content_ids: [instruction_text_02_01, dialogue_bubble_02_01]
    active_triggers: [focus, text_change, blur, scroll, submit]
  # 代码事实：legacy 含 DialogueChat 对话动画（9 条小明/爸爸对话，autoPlay）+ 右侧 textarea 单输入。
  # 输入框校验：questionText.trim().length > 0 才能下一页。

  registry_mapping:
    field_ids: [input_question_1]
    content_ids:
      [dialogue_bubble_02_01, dialogue_bubble_02_02, dialogue_bubble_02_03, dialogue_bubble_02_04, dialogue_bubble_02_05, dialogue_bubble_02_06, dialogue_bubble_02_07, dialogue_bubble_02_08, dialogue_bubble_02_09, instruction_text_02_01]
    option_ids: []
    param_ids: []
    row_ids: []

  variance_report:
    level: V1
    items:
      - "主题内容替换：香蕉变黑对话 → 蜂蜜黏度对话（小明和爸爸讨论蜂蜜变稀）"
      - "对话气泡数：banana 5 条 → honey 9 条（content_registry 内容差异，B1 契约不锁定气泡数）"
    impact: 仅主题内容替换，B1_TEXT_SINGLE 结构槽位（单字段输入 + 对话滚动 + 提交补救）不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 香蕉变黑对话气泡, module_content: 蜂蜜黏度对话气泡（小明/爸爸） }

  acceptance_expectations:
    - START_PAGE(initial_visible=[instruction_text_02_01, dialogue_bubble_02_01])
    - CHAT_SCROLL / CONTENT_EXPOSE 看对话材料
    - TEXT_FOCUS → TEXT_CHANGE → TEXT_BLUR on input_question_1
    - SUBMIT_ATTEMPT；空提交补救路径 PAGE_IDLE(after_blocked_submit)
    - 参考 [page02_question_generation.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page02_question_generation.json) 与 [page02_page_idle.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page02_page_idle.json)

  user_confirmation_status: pending
  notes: 单输入文本生成页。代码源 Page03_Question.jsx（legacy 文件名错位：文件名 Page03 但 config stepIndex=2）。对话气泡 9 条 vs banana 5 条是 content_registry 内容差异。
```
