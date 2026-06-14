---
title: page_11_experiment_question_3 confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 11
page_type: D2_SIMULATION_QUESTION
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 11
  standard_page_id: page_11_experiment_question_3
  legacy_page_id: Page_11_Analysis3
  page_number: "11"
  pageDesc: 实验分析（3/3）

  page_type: D2_SIMULATION_QUESTION
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/D2_SIMULATION_QUESTION.md

  l0_page_facts:
    # 代码事实：legacy Page13_Analysis3.jsx 左侧实验区 + 右侧单选题。
    # 题目："含水量为多少时下落时间随温度升高缩短但变化速度较慢？" 选项 15/17/19/21%（radio group，4 选项）。
    # 三题题组结束边界。
    content_items: [simulation_instruction_11_01, question_11_01]
    fields: [question_3_answer]
    controls: [exp_panel, radio_group]
    default_visible_content_ids: [question_11_01]
    active_triggers: [set_exp_param, execute_exp, select_answer, submit]
  # 校验：selectedAnswer 非空才能下一页。

  registry_mapping:
    field_ids: [question_3_answer]
    content_ids: [simulation_instruction_11_01, question_11_01]
    option_ids: [option_a, option_b, option_c, option_d]
    param_ids: [exp_param_temperature]
    row_ids: []
    question_binding:
      question_id: question_3
      field_id: question_3_answer
      options:
        A: option_a   # 15%
        B: option_b   # 17%
        C: option_c   # 19%
        D: option_d   # 21%

  variance_report:
    level: V1
    items:
      - "主题内容替换：香蕉温度平缓题 → 蜂蜜含水量变化速度题（哪个含水量下落时间随温度变化较慢）"
      - "选项数：banana page_11 = 3（2/10/18℃）→ honey page_11 = 4（15/17/19/21%）。D2 契约不锁定选项数，属 content_registry 内容差异"
    impact: 仅主题内容替换，D2_SIMULATION_QUESTION 结构槽位不变。三题题组结束边界
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 香蕉温度平缓单选题, module_content: 蜂蜜含水量变化速度单选题 }

  acceptance_expectations:
    - START_PAGE
    - SET_EXP_PARAM / EXECUTE_EXP（可选继续实验）
    - SELECT_ANSWER(question_3_answer)，每页只报当前页当前题
    - 选择修正序列可追溯
    - SUBMIT_ATTEMPT；未答题补救
    - 参考 [page11_experiment_question.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page11_experiment_question.json)

  user_confirmation_status: pending
  notes: 模拟实验+单选题3，三题题组结束边界。代码源 Page13_Analysis3.jsx。前端只负责当前页事实。
```
