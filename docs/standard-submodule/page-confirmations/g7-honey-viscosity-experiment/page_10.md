---
title: page_10_experiment_question_2 confirmation
type: page_instance_confirmation
status: pending
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 10
page_type: D2_SIMULATION_QUESTION
variance_level: V1
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 10
  standard_page_id: page_10_experiment_question_2
  legacy_page_id: Page_10_Analysis2
  page_number: "10"
  pageDesc: 实验分析（2/3）

  page_type: D2_SIMULATION_QUESTION
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/D2_SIMULATION_QUESTION.md

  l0_page_facts:
    # 代码事实：legacy Page12_Analysis2.jsx 左侧实验区 + 右侧单选题。
    # 题目："含水量15%时，温度至少达到多少度才能使下落时间小于5秒？" 选项 25/30/35/40/45℃（radio group，5 选项）。
    content_items: [simulation_instruction_10_01, question_10_01]
    fields: [question_2_answer]
    controls: [exp_panel, radio_group]
    default_visible_content_ids: [question_10_01]
    active_triggers: [set_exp_param, execute_exp, select_answer, submit]
  # 校验：selectedAnswer 非空才能下一页。

  registry_mapping:
    field_ids: [question_2_answer]
    content_ids: [simulation_instruction_10_01, question_10_01]
    option_ids: [option_a, option_b, option_c, option_d, option_e]
    param_ids: [exp_param_temperature]
    row_ids: []
    question_binding:
      question_id: question_2
      field_id: question_2_answer
      options:
        A: option_a   # 25℃
        B: option_b   # 30℃
        C: option_c   # 35℃
        D: option_d   # 40℃
        E: option_e   # 45℃

  variance_report:
    level: V1
    items:
      - "主题内容替换：香蕉常温储存品种题 → 蜂蜜温度阈值题（含水量15%下落时间<5秒的最小温度）"
      - "选项数：banana page_10 = 2（海南/菲律宾）→ honey page_10 = 5（25/30/35/40/45℃）。D2 契约不锁定选项数，属 content_registry 内容差异"
    impact: 仅主题内容替换，D2_SIMULATION_QUESTION 结构槽位不变
    requires_user_decision: false

  theme_substitutions:
    - { standard_content: 香蕉常温储存品种单选题, module_content: 蜂蜜温度阈值单选题 }

  acceptance_expectations:
    - START_PAGE
    - SET_EXP_PARAM / EXECUTE_EXP（可选继续实验）
    - SELECT_ANSWER(question_2_answer)，每页只报当前页当前题
    - 选择修正序列可追溯
    - SUBMIT_ATTEMPT；未答题补救
    - 参考 [page10_experiment_question.json](../../../子模块数据上报规范/engineering_contracts/acceptance_cases/page10_experiment_question.json)

  user_confirmation_status: pending
  notes: 模拟实验+单选题2。代码源 Page12_Analysis2.jsx。题号、选项、content_id 独立于 page_09。
```
