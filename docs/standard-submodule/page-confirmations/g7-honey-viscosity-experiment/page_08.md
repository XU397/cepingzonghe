---
title: page_08_simulation_explore confirmation
type: page_instance_confirmation
status: approved
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
page_index: 8
page_type: D1_SIMULATION_ONLY
variance_level: V2-closed
requires_user_decision: false
revision_history:
  - { date: 2026-06-14, from: V1, to: V2, reason: "必填校验规则变化（至少完成1次实验 vs D1 允许直接跳过），按 v2.2 §7 属 V2 结构差异。外部审查 P0-3 修正" }
  - { date: 2026-06-14, from: V2, to: V2-closed, reason: "V2 差异由 KB v2.3 §15 required_experiment_count 参数闭环（change 2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment apply 落地）。honey page_08 声明 required_experiment_count=1，acceptance case page08_must_execute_exp.json 已新增" }
---

```yaml
page_confirmation:
  module_id: g7-honey-viscosity-experiment
  page_index: 8
  standard_page_id: page_08_simulation_explore
  legacy_page_id: Page_08_Experiment
  page_number: "8"
  pageDesc: 模拟实验

  page_type: D1_SIMULATION_ONLY
  page_type_contract_ref: ../../../子模块数据上报规范/page_type_contracts/D1_SIMULATION_ONLY.md

  l0_page_facts:
    # 代码事实：legacy Page10_Experiment.jsx 集成 IntegratedExperimentPanel。
    # 实验变量：温度可调（5 档 25/30/35/40/45℃），含水量固定 4 个量筒（15/17/19/21%）同时展示。
    # 学生只调节温度 1 个变量，得到 4 个含水量对应的下落时间。等同 banana 单变量（days）结构。
    content_items: [simulation_instruction_08_01]
    fields: []
    controls: [exp_panel, temperature_control, beaker_selector, timer_display]
    default_visible_content_ids: [simulation_instruction_08_01]
    active_triggers: [set_exp_param, execute_exp, reset_exp, submit]
  # 物理模型：calculateFallTime(waterContent, temperature)。

  registry_mapping:
    field_ids: []
    content_ids: [simulation_instruction_08_01]
    option_ids: []
    param_ids: [exp_param_temperature]
    row_ids: []
    param_slots:
      exp_param_temperature: { display: 温度, range: [25, 30, 35, 40, 45] }
    # 含水量 4 档（15/17/19/21%）为固定展示，不作为可调 param，进入 content/配置。

  variance_report:
    level: V2-closed
    items:
      - "主题内容替换：香蕉品种×温度 → 蜂蜜含水量(固定4档)×温度(可调5档)"
      - "实验变量语义：banana 单变量 days → honey 单变量 temperature。结构一致（学生调 1 个变量）"
      - "[V2 主因] 必填校验规则变化：legacy Page10_Experiment 要求 experimentHistory.length>0 才能下一页（至少完成 1 次实验，按钮 disabled 直到完成）；D1 契约明确'无必填字段，允许不做实验直接下一页'（D1_SIMULATION_ONLY.md:19,53；对应 banana acceptance case page08_direct_skip.json）。按 v2.2 §7'必填规则变化=V2'，此为结构差异"
    impact: 单变量实验结构槽位与 banana D1 一致，但必填校验规则不同。V2 差异已由 KB v2.3 §15 required_experiment_count 参数闭环（honey page_08 声明 =1），不再阻断实施。
    requires_user_decision: false
  decision_required:
    question_id: page_08_d1_required_experiment_rule
    question: page_08 的 D2 必填校验规则如何处理？
    options:
      - id: A_keep_legacy_rule
        label: "保留 honey 业务规则（至少完成 1 次实验才能下一页）"
        implication: "D1 acceptance case page08_direct_skip.json 对 honey 不适用；需为 honey 生成 page08_must_execute_exp.json acceptance case；field_registry 给 honey 模块加 required-experiment 例外标记"
      - id: B_align_d1_standard
        label: "对齐 D1 标准（允许无实验直接下一页）"
        implication: "改变 legacy 业务行为，需产品确认是否接受学生不做实验就跳过；不产生 acceptance 偏差"
      - id: C_request_standard_exception
        label: "向 KB 申请 D1 标准例外/扩展（required_experiment_count 参数）"
        implication: "需 KB change-id 升级标准；cp opsx 暂停等待 KB 决议"
    user_decision: C_request_standard_exception
    confirmed_at: 2026-06-14
    confirmed_by: user
    blocks_implementation: false  # 决策已定；页面整体 approve 状态仍 pending
    user_note: "用户补充声明：过渡页和只有试验的页面（如本 D1 页）可全面放宽，因为后续分析不分析这几页的轨迹数据。该声明涉及范围超出本页，记录在 module README 的 scope-clarification"

  theme_substitutions:
    - { standard_content: 香蕉品种×温度模拟, module_content: 蜂蜜含水量×温度落球模拟 }

  acceptance_expectations:
    - START_PAGE
    - SET_EXP_PARAM(exp_param_temperature)
    - EXECUTE_EXP（计时开始 → 落球 → 记录下落时间）
    - RESET_EXP 可选
    - SUBMIT_ATTEMPT
    - "honey page_08 声明 required_experiment_count=1（KB v2.3 §15 闭环）。banana 的 page08_direct_skip.json 对 honey 不适用（那是 required_experiment_count=0 的 case）；honey 必做实验路径由新增的 page08_must_execute_exp.json 覆盖：未做实验 → SUBMIT_ATTEMPT validation_status=blocked → 执行实验 → SUBMIT_ATTEMPT validation_status=success。"

  user_confirmation_status: approved
  notes: 单变量(温度)纯模拟实验页。代码源 Page10_Experiment.jsx（handleNextPage:139 的 experimentHistory.length===0 return；按钮 disabled:254）。⚠️ V2 修正（外部审查 P0-3）：必填校验规则变化（至少完成1次实验 vs D1 允许直接跳过）按 v2.2 §7 属 V2 结构差异，先前误判为 V1 已纠正。V2 差异已由 KB v2.3 §15 required_experiment_count 参数闭环（change 2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment apply 落地：honey mapping.ts 声明 requiredExperimentCount=1，Component.tsx validatePage 加 D1 计数分支，acceptance case page08_must_execute_exp.json 新增）。user_confirmation_status 从 pending 改为 approved。
```
