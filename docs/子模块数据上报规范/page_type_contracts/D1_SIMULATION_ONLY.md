---
title: page_type_contract D1_SIMULATION_ONLY
type: documentation
status: draft
source: design
last_verified: 2026-06-14
contract_id: page_type_contract
page_type: D1_SIMULATION_ONLY
canonical_source: cp-code
version: v2.3
standard_page_ids:
  - page_08_simulation_explore
source_refs:
  - 'D:/myproject/assessment-platform-kb/标准/子模块构建标准/science-inquiry-13page-trace-contract-v2.3.md'
  - 'D:/myproject/assessment-platform-kb/需求/2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment/00-requirement-brief.md'
---

# page_type_contract: D1_SIMULATION_ONLY

## 页面族

纯模拟实验页。学生设置实验参数、执行实验、重置；**无必填字段**，默认允许不做实验直接下一页（v2.3：模块可通过可选参数 `required_experiment_count` 声明提交前必须累积的最小实验执行次数，见下「可选参数」段）。

## 字段角色（field_role）

`D1_SIMULATION_ONLY` 页面 `required_fields: []`，`fields: {}`（见 `field_registry.v2.2.json` → `page_08_simulation_explore`）。实验参数通过 `experimentParams`（banana: `days: exp_param_days`）而非输入字段承载。

**禁止 `SELECT_ANSWER`**：D1 页不承载选择题（draft §6；Page08 禁止 `SELECT_ANSWER`）。若有选择题，应归入 D2。

## 可选参数（v2.3）：`required_experiment_count`

> 镜像自 KB canonical `science-inquiry-13page-trace-contract-v2.3.md` §15 `### D1_SIMULATION_ONLY` 子节（commit `3960c59`，canonical anchor `d1-simulation-only`）。本段是语义整合镜像（方案 A），非字节级复制——cp 文档保留既有七段结构，KB 子节核心内容整合于此。manifest 该镜像行 mirror_policy = `summary-with-version`。

`D1_SIMULATION_ONLY` page_type_contract 支持一个可选配置参数 `required_experiment_count`。

- **参数名**：`required_experiment_count`。
- **类型**：integer（非负）。
- **默认值**：`0`。
- **语义**：声明该 D1 页在下一页提交前必须累积的最小 `EXECUTE_EXP` 实验执行次数。计数来源是当前 operations 快照中的 `EXECUTE_EXP` 事件数（与 banana golden reference 的实验执行统计口径一致）。
- **默认值 `0` = 现行"允许无实验直接下一页"语义**：所有未显式声明该参数、或声明为 `0` 的模块行为完全不变。banana golden reference 的 `page08_direct_skip.json` 验收 case 继续通过，不被删除或失效。
- **`> 0` 时的提交前校验行为**：当 `required_experiment_count > 0` 且当前 operations 快照中 `EXECUTE_EXP` 事件计数 `<` 该值时，提交前校验失败，`SUBMIT_ATTEMPT` 的 `validation_status` 取 `blocked`，并阻止导航到下一页；当计数 `>=` 该值，或 `required_experiment_count == 0` 时，`SUBMIT_ATTEMPT` 的 `validation_status` 取 `success`。`blocked` 复用既有 `validation_status` 枚举（`success` / `blocked` / `auto` / `timeout` / `none`），本参数不引入新的枚举值。
- **参数边界（必须遵守的约束）**：
  - 该参数**只影响提交前校验层**；**不进入 MarkObject payload**（`operationList` / `answerList` 均不携带该值），存储后端不感知该参数。
  - 该参数**不减少 D1 必采 L2 事件集**（`START_PAGE` / `SET_EXP_PARAM` / `EXECUTE_EXP` / `SUBMIT_ATTEMPT` / `PAGE_IDLE` 仍按 §9 必采）；过渡页（A1_FLOW）的事件契约不受影响。
  - 该参数**不进入 `field_registry`**（`field_registry` 只表达结构槽位语义），也不进入全局工程阈值文件（如 `rule_config`，其 hash 是 START_PAGE registry literal，改动牵动全部 acceptance case 的 metadata）。
  - 该参数**不改变任何其他 page_type_contract**（A1 / B1 / B2 / B3 / C1 / D2 / E1）。
- **运行时落点**：本标准只声明"模块可声明此可选参数"这一契约语义，不规定运行时存放位置。实现仓库可在模块本地的页面级配置（如 cp 的 `TracePageConfig`）中承载该参数。
- **V2 差异闭环**：当某同构模块的 D1 页要求"至少完成 N 次实验才能下一页"（N ≥ 1）时，模块通过声明 `required_experiment_count = N` 合法保留该业务规则；按 §7，该必填规则差异由本可选参数在标准内闭环，不再判 V2 阻断实施。

## 必采 L2 事件

| 事件 | 说明 |
|------|------|
| `START_PAGE` | 实验区初始状态。 |
| `SET_EXP_PARAM` | 设置实验参数（如 `exp_param_days`）；metadata 带 `param_id` + `param_name`。 |
| `EXECUTE_EXP` | 执行实验；metadata 带 `exp_run_id`。`expRunDebounceMs`(1000) 抑制相同参数重复执行。 |
| `SUBMIT_ATTEMPT` | 下一页触发。`validation_status` 取值：`required_experiment_count == 0` 或 `EXECUTE_EXP` 计数 `>=` 该值时为 `success`；`required_experiment_count > 0` 且计数 `<` 该值时为 `blocked`（学生需先完成实验）。 |
| `PAGE_IDLE` | 实验观察期间、参数犹豫期间。 |

## 可选 L2 事件

| 事件 | 适用场景 |
|------|---------|
| `RESET_EXP` | 重置实验；metadata 带 `param_snapshot_before_reset` + `reset_count`。**可选**——D1 允许无实验直接下一页，重置非必采路径。 |
| `PAGE_HIDDEN` / `PAGE_VISIBLE` | 通用。 |

**禁止事件**：`SELECT_ANSWER`（D1 无选择题）。

## registry 约束

- `field_registry`：D1 页 `required_fields: []`；实验参数通过 `experimentParams` 映射（如 `days → exp_param_days`）。
- `usePriorExp: true`（rule_config）：Page09-11 可读取 Page08 的实验上下文。即 D1 的实验结果可被后续 D2 页消费。

## 验收模式

- acceptance case 应覆盖：设参→执行→观察→重置→再执行序列、直接跳过（不实验直接下一页）路径、必做实验（`required_experiment_count > 0` 时未做实验→blocked→执行→passed）路径。
- `page08_direct_skip.json` 是直接跳过的标准验收 case（对应 `required_experiment_count == 0`，banana golden reference）。
- `page08_must_execute_exp.json` 是必做实验的标准验收 case（对应 `required_experiment_count > 0`，honey 默认 `=1`）。
- 验证 `EXECUTE_EXP` 的 `exp_run_id` 唯一性 + 去抖生效。

## 实例页

- Page08 `page_08_simulation_explore`：banana 实例，实验参数 `days`，`required_experiment_count` 默认 `0`（允许直接跳过）。
- honey 实例：实验参数 `temperature`（`exp_param_temperature`），`required_experiment_count = 1`（至少完成 1 次实验才能下一页）。

**V2 差异提示**：若某模块的实验参数数量或类型与 banana 不同（如蜂蜜黏度有温度+湿度两参数），属 V2 结构差异，需扩展 `experimentParams`。当某模块的 D1 页要求"至少完成 N 次实验才能下一页"（N ≥ 1）时，通过声明 `required_experiment_count = N` 合法保留该业务规则（KB v2.3 §7/§15 闭环），不再判 V2 阻断实施。
