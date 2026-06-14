---
title: page_09_experiment_question_1 confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 9
page_type: D2_SIMULATION_QUESTION
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 9
  standard_page_id: page_09_experiment_question_1
  legacy_page_id: Page_09_Analysis1
  page_number: "9"
  pageDesc: 实验分析（1/3）

  page_type: D2_SIMULATION_QUESTION
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/D2_SIMULATION_QUESTION.md

  l0_page_facts:
    # 代码事实：legacy Page11_Analysis1.jsx 左侧 IntegratedExperimentPanel（继续实验）+ 右侧单选题。
    # 题目："在40℃条件下，含水量为多少时下落时间最长？" 选项 15%/17%/19%/21%（radio group，4 选项）。
    content_items: [simulation_instruction_09_01, question_09_01]
    fields: [question_1_answer]
    controls: [exp_panel, radio_group]
    default_visible_content_ids: [question_09_01]
    active_triggers: [set_exp_param, execute_exp, select_answer, submit]
  # 校验：selectedAnswer 非空才能下一页。实验与作答分离，每页只报当前页当前题。

  registry_mapping:
    field_ids: [question_1_answer]
    content_ids: [simulation_instruction_09_01, question_09_01]
    option_ids: [option_a, option_b, option_c, option_d]
    param_ids: [exp_param_temperature]
    row_ids: []
    question_binding:
      question_id: question_1
      field_id: question_1_answer
      options:
        A: option_a   # 15%
        B: option_b   # 17%
        C: option_c   # 19%
        D: option_d   # 21%

  variance_report:
    level: V1
    items:
      - "主题内容替换：香蕉变黑时间题 → 蜂蜜含水量与下落时间题（40℃ 下哪个含水量下落时间最长）"
      - "选项数：banana page_09 = 5（3/6/9/12/15天）→ honey page_09 = 4（15/17/19/21%）。D2 契约不锁定选项数，属 content_registry 内容差异"
    impact: 仅主题内容替换，D2_SIMULATION_QUESTION 结构槽位（实验区+当前页单选题）不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 香蕉变黑时间单选题, module_content: 蜂蜜含水量下落时间单选题 }

  acceptance_expectations:
    - START_PAGE
    - SET_EXP_PARAM / EXECUTE_EXP（左侧实验区，可选继续实验）
    - SELECT_ANSWER(question_1_answer)，每页只报当前页当前题
    - 选择修正序列可追溯
    - SUBMIT_ATTEMPT；未答题补救
    - 参考 [page09_experiment_question.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page09_experiment_question.json)

  user_confirmation_status: pending
  notes: 模拟实验+单选题1。代码源 Page11_Analysis1.jsx。先前曾因标题"实验分析"误判为 V3（推测开放文本分析），经代码核查修正：此页是 radio 单选题，与 banana D2 同构。选项数 4 vs banana 5 是 content_registry 内容差异。
```
