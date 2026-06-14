## ADDED Requirements

### Requirement: D1 Required Experiment Count Parameter

`D1_SIMULATION_ONLY` page_type_contract MUST 支持一个可选配置参数 `required_experiment_count`，声明 D1 页提交前必须累积的最小 `EXECUTE_EXP` 实验执行次数。该参数 MUST 默认值 0，等价于"允许无实验直接下一页"的现行语义，保证 banana golden reference 及所有未显式声明该参数的模块行为不变。

参数 MUST 存放在模块本地的页面级配置（`TracePageConfig`），SHALL NOT 进入 `rule_config.v2.2.json`（该文件 hash 是 START_PAGE registry literal，改动牵动全部 acceptance case 的 metadata），SHALL NOT 进入 `field_registry`（field_registry 只表达结构槽位语义）。该参数 MUST 只影响提交前校验层，SHALL NOT 进入 MarkObject payload，SHALL NOT 改变 D1 的必采 L2 事件集（`START_PAGE` / `SET_EXP_PARAM` / `EXECUTE_EXP` / `SUBMIT_ATTEMPT` / `PAGE_IDLE`），SHALL NOT 改变任何其他 page_type_contract。

当 `required_experiment_count > 0` 且当前 operations 快照中 `EXECUTE_EXP` 事件计数 < 该值时，提交校验 MUST 返回失败（`validation_status: 'blocked'`），并阻止导航到下一页；当计数 ≥ 该值时 MUST 通过。`blocked` 必须使用 `validateTraceMark.ts` 已有的 `VALIDATION_STATUS_SET`（`success` / `blocked` / `auto` / `timeout` / `none`）取值，SHALL NOT 引入新的 validation_status 枚举。

#### Scenario: 默认值 0 保持 banana 直接跳过行为

- **WHEN** 某 D1 页的 `TracePageConfig` 未声明 `required_experiment_count` 或声明为 0
- **THEN** 即使学生未做任何实验，`validatePage` MUST 返回 success
- **AND** banana 的 `page08_direct_skip.json` acceptance case MUST 保持通过
- **AND** 该页 SUBMIT_ATTEMPT 的 `validation_status` MUST 为 `success`

#### Scenario: honey page_08 配置 1 时未做实验被阻断

- **WHEN** honey 的 page_08（`page_08_simulation_explore`）配置 `required_experiment_count: 1`
- **AND** 学生未执行任何实验（operations 快照中 `EXECUTE_EXP` 计数为 0）
- **THEN** 点击下一步时 `validatePage` MUST 返回失败
- **AND** SUBMIT_ATTEMPT 的 `validation_status` MUST 为 `blocked`
- **AND** 导航 MUST 被阻止，不进入下一页
- **AND** MUST 向学生提示需先完成实验

#### Scenario: honey page_08 完成实验后通过

- **WHEN** honey 的 page_08 配置 `required_experiment_count: 1`
- **AND** 学生已执行至少 1 次实验（operations 快照中 `EXECUTE_EXP` 计数 ≥ 1）
- **THEN** 点击下一步时 `validatePage` MUST 返回 success
- **AND** SUBMIT_ATTEMPT 的 `validation_status` MUST 为 `success`
- **AND** 导航正常进入下一页

#### Scenario: 参数不进入 MarkObject payload

- **WHEN** 审查任意 D1 页提交的 MarkObject `operationList` 与 `answerList`
- **THEN** `required_experiment_count` MUST NOT 作为字段出现在 `answerList`
- **AND** MUST NOT 作为事件 value/metadata 字段出现在 `operationList`（除非该值属于通用 flow_context 透传）
- **AND** 后端 MUST NOT 被要求感知该参数（confirmed-decisions.md D5）

#### Scenario: 参数不减少 D1 必采 L2 事件

- **WHEN** honey page_08 配置 `required_experiment_count: 1`
- **THEN** D1 页的必采 L2 事件集 MUST 保持不变（`START_PAGE` / `SET_EXP_PARAM` / `EXECUTE_EXP` / `SUBMIT_ATTEMPT` / `PAGE_IDLE`）
- **AND** SHALL NOT 删除或弱化 D1 的任何必采事件（confirmed-decisions.md D6）
- **AND** 过渡页（A1_FLOW）的事件契约 MUST 不受本参数影响

#### Scenario: 新增 acceptance case 覆盖 must-execute 路径

- **WHEN** honey page_08 配置 `required_experiment_count: 1`
- **THEN** MUST 存在与 banana `page08_direct_skip.json` 并存的 acceptance case（如 `page08_must_execute_exp.json`）
- **AND** 该 case MUST 覆盖"未做实验 → blocked → 执行实验 → passed"路径
- **AND** banana 的 `page08_direct_skip.json` MUST NOT 被删除或失效
