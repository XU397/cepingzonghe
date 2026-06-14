## MODIFIED Requirements

### Requirement: 13-Page Topology Mapping

科学探究 13 页同构任务 MUST 按以下标准拓扑映射到 page_type：Page01→`A1_FLOW`，Page02→`B1_TEXT_SINGLE`，Page03→`C1_INFO_SELECTION`，Page04→`A1_FLOW`，Page05→`B2_TEXT_MULTI_PARALLEL`，Page06→`B3_TEXT_MATRIX_EVALUATION`，Page07→`A1_FLOW`，Page08→`D1_SIMULATION_ONLY`，Page09→`D2_SIMULATION_QUESTION`，Page10→`D2_SIMULATION_QUESTION`，Page11→`D2_SIMULATION_QUESTION`，Page12→`E1_CHART_PLAN_DECISION`，Page13→`A1_FLOW`。

注意事项页 / 说明页（如 banana 的 `intro_notice`）SHALL NOT 计入 13 页 trace 拓扑；该类页面 MUST 以 `hidden` 导航模式承载，不加载 Flow 全局倒计时组件。

本变更新增约束：每个新建同构模块（如 `g7-honey-viscosity-experiment`）MUST 在自身 `mapping.ts` 的 `TRACE_PAGE_CONFIGS` 中声明 13 页 trace 拓扑，`standardPageId` 复用既有 canonical 标准 ID（`page_01_intro` ... `page_13_task_finish`），`pageType` 与标准拓扑一致或显式记录 V2/V3 差异。模块本地 `TracePageConfig` 接口 MAY 携带可选字段 `requiredExperimentCount?: number`（缺省 0）作为 D1 页提交前实验累积计数的声明位（具体语义由 `science-inquiry-trace-contract-v2-3-d1-required-experiment` change 落地）。

#### Scenario: honey 模块 13 页全覆盖且 standardPageId 复用 canonical

- **WHEN** 审查 `src/submodules/g7-honey-viscosity-experiment/mapping.ts` 的 `TRACE_PAGE_CONFIGS`
- **THEN** 13 个条目 MUST 全部存在（pageIndex 1~13）
- **AND** 每个条目的 `standardPageId` MUST 等于 canonical 标准 ID（`page_01_intro` ... `page_13_task_finish`）
- **AND** 每个条目的 `pageType` MUST 与标准拓扑一致
- **AND** `TracePageConfig` 接口 MUST 含可选字段 `requiredExperimentCount?: number`

#### Scenario: honey 注意事项页不计入 trace 拓扑

- **WHEN** 审查 honey 的 `PAGE_CONFIGS`
- **THEN** `intro_notice`（subPageNum=1）MUST 以 `navigationMode: 'hidden'` 承载
- **AND** MUST NOT 出现在 `TRACE_PAGE_CONFIGS` 中
- **AND** MUST NOT 加载子模块计时器

#### Scenario: page_08 骨架 validatePage 走 default success（D1 change 前置）

- **WHEN** 本 change（honey-viscosity-isomorphic-submodule）的 `Component.tsx` 对 page_08（`honey_simulation_explore`）执行 `validatePage`
- **THEN** validatePage MUST 走 `default` 分支返回 success
- **AND** SHALL NOT 包含任何"至少完成 N 次实验"的计数逻辑（D1 change 的职责）
- **AND** page_08 的 `TRACE_PAGE_CONFIGS` 条目 SHALL NOT 写 `requiredExperimentCount` 的值（默认 0 占位）

#### Scenario: page_08 页面文件可渲染且 EXECUTE_EXP 可 logOperation

- **WHEN** 进入 honey page_08 页面
- **THEN** 模拟实验面板 MUST 能渲染（温度调节 5 档 + 4 量筒固定展示）
- **AND** 学生调温度 + 执行实验时 MUST 通过 traceLogger 发 SET_EXP_PARAM(exp_param_temperature) + EXECUTE_EXP 事件进 context operations
- **AND** EXECUTE_EXP 累积计数 MUST 可被后续 D1 change 的 validatePage 分支读取

### Requirement: Module Instance Binding (Layer 3)

每个 science-inquiry 13 页同构模块 MUST 拥有一份模块实例绑定文档，记录该模块的 13 页 page_type 归属、registry 映射、V 分级、主题替换清单。模块实例绑定 MUST 基于该模块的 13 份 `page_instance_confirmation`（用户 approved 后）+ `migration-framework-contract.md`（框架职责剥离契约）。

本变更新增 honey 模块（`g7-honey-viscosity-experiment`）的实例绑定：honey 从 legacy `grade-7-tracking`（蜂蜜黏度实验部分）迁移重建为 Standard 子模块，以 banana golden reference 为同构目标。honey 13 页 V 分级：11 页 V1（page_01/02/04/05/06/07/09/10/11/12/13）+ page_03 V2（C1 选项数 6 vs banana 4，决策 A 扩展 honey 本地 field_registry）+ page_08 V2（D1 必填校验规则变化，决策 C 申请 KB 标准例外）。

#### Scenario: honey 模块实例绑定记录主题替换

- **WHEN** 审查 honey 模块的 page_instance_confirmation 集合
- **THEN** theme 替换 MUST 覆盖：香蕉变黑→蜂蜜黏度/变稀、储存天数→温度（5 档可调）、图像/网格/称重法→观察/落球/流速法、香蕉品种×温度→含水量(4档)×温度
- **AND** honey 本地 `field_registry.honey.v2.2.json` MUST 在 page_03 注册 option_a~f（6 个 candidate_factor）
- **AND** option_id MUST 使用结构性 ID（option_a~f），主题词（含水量/湿度/搅拌/发酵/倾倒/杂质）进 display_name + content_registry

#### Scenario: honey 运行时 trace 复用 banana standardPageId 与 hash

- **WHEN** honey 模块的 L2 trace 事件通过共享 `createPageTraceLogger` 发射
- **THEN** START_PAGE 的 `page_id` MUST 等于 banana canonical standardPageId（在 banana field/content registry 中存在）
- **AND** START_PAGE 的 7-literal registry hash MUST 复用 banana 的全局 hash（由 `contracts.ts` 提供）
- **AND** honey 自有 `field_registry.honey.v2.2.json` / `content_registry.honey.v2.2.json` 作为本地契约文档存在，SHALL NOT 接入运行时 `validateTraceMark`（留待 D4 后续抽象 shared registry 层）

#### Scenario: honey 不在 registry.ts 自动注册

- **WHEN** 本 change 的代码改动审查
- **THEN** `src/submodules/registry.ts` SHALL NOT 注册 `g7-honey-viscosity-experiment`
- **AND** `src/submodules/index.js` MAY 导出 honey 定义供手工注册使用
- **AND** legacy `grade-7-tracking` / `g7-tracking-experiment` 文件 SHALL NOT 被删除（退役是独立 Change B）
