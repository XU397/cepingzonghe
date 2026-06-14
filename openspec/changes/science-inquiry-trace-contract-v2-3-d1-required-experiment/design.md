## Context

本需求给 `D1_SIMULATION_ONLY` page_type_contract 增加一个向后兼容的可选参数 `required_experiment_count`，源于蜂蜜黏度科学探究模块（`g7-honey-viscosity-experiment`）page_08 的 V2 差异：legacy `Page10_Experiment.jsx:139,254` 要求"至少完成 1 次实验才能下一页"，而 D1 契约当前是"允许无实验直接下一页"。用户单页确认选 C（申请 KB 标准例外）。

cp 仓库是 KB canonical 的唯一镜像和消费方。本提案只决定 cp 侧技术路线（参数落点、validatePage 实现、acceptance case、矩阵措辞、manifest 同步），不替 KB/其他仓库做设计。

当前代码事实（决策依据）：

- **banana `Component.tsx:230-353`**：`validatePage` 对 D1 页（`banana_browning_simulation_main`）走 `default` 分支返回 success（允许直接跳过）；对 D2 页通过 `hasSimulationExecute`（`operations.some(op => op.eventType === 'EXECUTE_EXP')`）扫描 operations 检查 `EXECUTE_EXP` 至少 1 次——这是 honey D1 校验的直接参照模式。
- **`mapping.ts:51-62` `TracePageConfig`**：携带页面级规则（`requiredFields` / `experimentParams` / `questions`），是模块本地配置，不在 registry hash bond 中。
- **`rule_config.v2.2.json`**：全局阈值文件，其 `ruleConfigHash`（`c29da89...`）是 `START_PAGE` metadata 的 7-literal registry bond 之一（`validateTraceMark.ts:154-162`）。`contracts-sync.test.ts:51` 强制 docs↔src 字节级同步，且每个 acceptance case 的 `START_PAGE.metadata.rule_config_hash` 绑定该值（如 `page08_direct_skip.json:30`、`page02_question_generation.json`）。
- **`validateTraceMark.ts:26`**：`VALIDATION_STATUS_SET = { success, blocked, auto, timeout, none }`——`blocked` 已存在，无需新增枚举。

确认决策对照（confirmed-decisions.md）：D1 参数语义、D5 不改后端、D6 不减少 L2 事件——本设计均遵守，无静默偏离（详见末尾冲突审计）。

## Goals / Non-Goals

**Goals:**

- 给 D1_SIMULATION_ONLY 契约增加可选参数 `required_experiment_count`（默认 0，向后兼容），让 honey page_08 合法保留"至少做 1 次实验"业务规则。
- 保持 banana golden reference 和所有已上线模块行为不变（默认值兼容）。
- honey page_08 校验逻辑参照 banana D2 的 `hasSimulationExecute` 模式，不引入新抽象层。
- 镜像同步 KB canonical v2.3 到 cp，并在 manifest 登记。

**Non-Goals:**

- 不改 banana 运行时行为或测试（confirmed-decisions.md D1 向后兼容约束）。
- 不改 `rule_config.v2.2.json` 的 schema/版本/hash。
- 不改 D1/D2 必采 L2 事件集（D6），不改其他 page_type_contract（A1/B1/B2/B3/C1/D2/E1）。
- 不改后端/admin/xspj-service（D5），参数不进 MarkObject payload。
- 不抽象 shared trace hooks/collectors（D4）。
- 不实施蜂蜜模块其余 12 页（在独立 opsx change `honey-viscosity-isomorphic-submodule` 中先行）。
- 不在本提案内做 KB canonical 文件修订（KB 主 session 职责）。
- 不改 `page08_direct_skip.json`（banana 直接跳过 case 保持通过）。

## Decisions

### Decision 1: 参数落点 = `TracePageConfig`（mapping.ts），不进 `rule_config.v2.2.json`

**选择**：给 `TracePageConfig` 增加可选字段 `requiredExperimentCount?: number`（缺省 = 0）。banana 的 page_08 不声明该字段（= 0），honey 的 page_08 声明 `requiredExperimentCount: 1`。

**为什么不是 `rule_config.v2.2.json`**：
- `rule_config.v2.2.json` 是全局工程阈值文件（textDebounceMs / thinkGapMs / expRunDebounceMs / pageIdleThresholdMs 等），语义是"跨模块通用的工程阈值"，而 `required_experiment_count` 是**模块/页面级业务规则**，语义不匹配。
- `ruleConfigHash` 是 `START_PAGE` metadata 的 7-literal registry bond（`validateTraceMark.ts:154-162`、`contracts-sync.test.ts:64-80`）。改动它必须：(1) 升级 rule-config 版本号；(2) 重算 hash；(3) 更新**所有** acceptance case（`page08_direct_skip.json`、`page02_question_generation.json`、`page02_page_idle.json` 等全部 fixture）的 `START_PAGE.metadata.rule_config_hash` + `rule_config_version`；(4) 更新 `contracts.ts` 常量。这直接违反"banana 现有测试全绿 / 行为不变"（D1 向后兼容约束），是高代价高耦合改动。

**为什么不是 `field_registry.v2.2.json`**：confirmed-decisions.md D1 明确"参数不进 field_registry（field_registry 只表达结构槽位语义）"。

**为什么不是 SUBMODULE_MAPPING_CONFIG 顶层**：`SUBMODULE_MAPPING_CONFIG`（`mapping.ts:552`）是页面提交管线（`collectAnswers` / `formatAnswer` / `PAGE_CONFIGS`）的配置容器，是输出导向的；页面级 trace 校验规则属 `TracePageConfig` 域，与其语义同族（`requiredFields` / `experimentParams` / `questions`）。

**为什么不是独立 TracePageConfig 类型扩展到 shared 层**：当前 `TracePageConfig` 类型由各模块 mapping.ts 本地定义（banana 在 `mapping.ts:51`）。`requiredExperimentCount` 是 D1 专属可选槽位，放本地类型即可；若未来 shared 层统一 `TracePageConfig` 类型（作为 honey/banana 提取 shared trace hooks 的一部分，受 D4 推迟约束），再迁移。本提案不强制 banana 改类型（banana 不声明该字段即可，TS 可选字段兼容）。

**备选方案被否理由**：见上四点。

### Decision 2: validatePage 校验逻辑参照 banana D2 的 `hasSimulationExecute` 扩展为计数比较

**选择**：honey `Component.tsx` 的 `validatePage` 增加 D1 页分支：从 `TracePageConfig.requiredExperimentCount` 取阈值（缺省 0），从 operations 快照统计 `EXECUTE_EXP` 事件数，`count < threshold` 时返回 blocked。

**参照模式**：banana `Component.tsx:239-241` `hasSimulationExecute`（`operations.some(op => op.eventType === 'EXECUTE_EXP')`）已实现"至少 1 次"的存在性检查。honey 只需把 `.some(...)` 改为计数 `.filter(...).length >= requiredExperimentCount`，并把阈值从 D2 的硬编码 1 提升为 `TracePageConfig.requiredExperimentCount` 配置项。

**计数来源 = operations 快照**：与 banana 一致，从 `handleFrameNext` 已注入的 `currentOperationsForSubmission`（`Component.tsx:556-559`）取。`EXECUTE_EXP` 事件由 honey 的 trace logger 在学生执行实验时 `logOperation` 写入 context operations，`validatePage` 通过 `validationContext.operations` 读取。不引入新的状态源。

**banana 不受影响**：banana `validatePage` 的 D1 页（`banana_browning_simulation_main`）继续走 `default` 分支返回 success，无需改动；banana mapping 不声明 `requiredExperimentCount`。D2 页（`simulation_question_1/2/3`）的 `EXECUTE_EXP` 检查保持原样。

**备选方案被否理由**：
- ❌ 在 trace logger 层拦截（不让 blocked 的 SUBMIT_ATTEMPT 生成）：会绕过 `handleFrameNext:565-575` 已有的 L2 blocked 路径（`frameTraceLogger.submitAttempt({ validationStatus: 'blocked', ... })`），该路径是 blocked 的标准实现，应复用。
- ❌ 把计数硬编码进 honey Component：失去参数化能力，且与 D1 契约"可选参数"语义不符。

### Decision 3: `blocked` 复用现有 `VALIDATION_STATUS_SET`，不新增枚举

**选择**：`validateTraceMark.ts:26` 的 `VALIDATION_STATUS_SET` 已含 `blocked`。honey page_08 的 blocked SUBMIT_ATTEMPT 直接用 `'blocked'`，无需改 schema/event_schema.v2.2.json/validateTraceMark.ts。

**为什么**：banana `Component.tsx:566-574` 已有完整的 blocked L2 发射路径（`frameTraceLogger.submitAttempt({ validationStatus: 'blocked', missingFields, targetId, submitTrigger })`），honey 复用同一 `submitAttempt` trace logger 方法即可。blocked 场景的 SUBMIT_ATTEMPT 在矩阵中本就是 D1 的 R 必采单元格，不引入新事件类型。

### Decision 4: acceptance case `page08_must_execute_exp.json` 与 `page08_direct_skip.json` 并存

**选择**：新增 honey 专属 acceptance case `page08_must_execute_exp.json`（放 `docs/子模块数据上报规范/engineering_contracts/acceptance_cases/`），覆盖"未做实验 → blocked SUBMIT_ATTEMPT → 执行实验 → passed SUBMIT_ATTEMPT"路径。banana 的 `page08_direct_skip.json` **不删除、不修改**（它是 banana 默认值 0 的验收证据，也是 honey 之外其他模块的参照）。

**为什么并存**：两个 case 验证不同配置（`required_experiment_count=0` vs `=1`）下的合法路径，互不替代。`page08_direct_skip.json` 的 metadata 仍绑定当前 rule_config_hash，不受本变更影响（Decision 1 不动 rule_config）。

**page_id 区分**：`page08_direct_skip.json` 的 `page_id` 是 `page_08_simulation_explore`（banana 实例），honey 的 case 使用同一 `standard_page_id`（page_type_contract 是类型级，不绑主题）但通过 operations 内容（温度参数而非 days）体现 honey 主题。

### Decision 5: page-type-event-matrix D1 SUBMIT_ATTEMPT 仅加脚注，不改 R/O/— 取值

**选择**：矩阵 D1 行的 `SUBMIT_ATTEMPT` 单元格保持 `R`（必采），在脚注区补充说明：当 `required_experiment_count > 0` 且未达标时，该 SUBMIT_ATTEMPT 的 `validation_status` 为 `blocked`；达标或 `required_experiment_count=0` 时为 `success`。不改变 D1 行任何事件的 R/O/— 取值，不影响其他 page_type 列。

**为什么只加脚注**：矩阵的 R/O/— 表达"是否必采"，blocked/success 是 SUBMIT_ATTEMPT 的 value 字段取值（在 event_schema.v2.2.json 和 `VALIDATION_STATUS_SET` 中定义），不属于矩阵层。脚注补充把"必采但可 blocked"的语义说清楚，避免误读为"D1 必采 = 必须 success"。

### Decision 6: standard-sync-manifest 登记 v2.3 镜像行（方案 A 整合镜像，KB v2.3 已合并 commit 3960c59）

**镜像策略 = 方案 A（整合镜像，summary-with-version）**（方案审查 BLOCKER-2 决议，用户 2026-06-14 确认）：

**选择**：cp 的 `D1_SIMULATION_ONLY.md` 是独立 page_type_contract 文档（frontmatter + 七段：页面族/字段角色/必采 L2 事件/可选 L2 事件/registry 约束/验收模式/实例页），KB v2.3 的 `### D1_SIMULATION_ONLY` 是 §15 下扁平三块子节（适用页面/可选参数/必采事件集），**结构不同源**。方案 A 把 KB 子节核心内容（参数定义 + 边界四条 + 落点中立 + V2 闭环）**整合**进 cp 文件对应段落（新增「可选参数（v2.3）」段 + 补「V2 差异提示」段 + 补「验收模式」段指向新 case），frontmatter version 改 v2.3，**保留**既有七段结构。**不**强求 local_content_hash 与 canonical 一致（结构不同源，方案 A 接受 hash 不同）。

**manifest 镜像行**：新增 `trace_contracts_v2_3_canonical` 行——`canonical_*` 字段用 KB manifest 已回填的值（`canonical_commit=3960c59`、`canonical_content_hash=sha256:df665a5c86458dec6bb982119902687812bfe9befd484a4ccbbfa470a63ca1e2`、`canonical_anchor=d1-simulation-only`、`canonical_section_range=lines 289-314`、`canonical_section_byte_length=2958`）；`mirror_policy=summary-with-version`（**方案 A**，非 implementation-local）；`local_path=docs/子模块数据上报规范/page_type_contracts/D1_SIMULATION_ONLY.md`、`local_anchor`/`local_content_hash` 在 task 1.3 计算 cp 新增「可选参数（v2.3）」段后回填（预期 ≠ canonical，记录 cp 侧实际 hash）。**保留**既有 `trace_contracts_v2_2_canonical` 行不动（v2.2 contracts 文件未变）。

**为什么方案 A 而非方案 B（字节级镜像）**：
- cp 文档是给人读的实现手册（七段结构清晰），KB 子节是标准契约（扁平）。强行字节一致（方案 B）会让 cp 文档出现"以自己 page_type 命名的嵌套子标题"怪结构（`D1_SIMULATION_ONLY.md` 里再嵌一个 `### D1_SIMULATION_ONLY`）。
- 方案 B 要求每次 KB 微调都 cp 字节对齐，维护负担大且易漂移。
- `summary-with-version` 是 VAULT_RULES 为"结构不同源的镜像"设计的策略，语义准确（cp 是 KB 的语义摘要 + 版本标记）。
- KB v2.3 的权威性由 `canonical_*` 字段 + `verified_by_change_id` 保证，不依赖 cp 与 canonical 字节一致。

**为什么用 KB 已回填的字段**：KB 主 session 已在 commit `3960c59` 落地 v2.3 + manifest，并提供完整 canonical 元数据。cp 侧只需镜像 + 回填 local 字段，不再有 pending 占位符。

### Decision 7: Registry 架构裁决（honey 骨架 session 选项 1）对本 change 的影响

**背景**：honey 骨架 change（commit edf0dfe）实施时，由用户决策采用 **Registry 选项 1**——运行时 `src/shared/services/submission/trace/contracts.ts` **全局绑定 banana 单一 registry**（只 import `field_registry.v2.2.json` + `content_registry.banana.v2.2.json`），`validateTraceMark.ts:154-162` 的 `CANONICAL_METADATA_LITERALS` 硬编码 banana 7-literal，`assertStartPageMetadataLiterals` 拒掉任何非 banana hash。honey 自有 registry（`field_registry.honey.v2.2.json` / `content_registry.honey.v2.2.json`）只作为本地契约文档存在，**不接入运行时 validateTraceMark**。多模块 registry 抽象推迟到 D4 后续 change。

**对 acceptance case `page08_must_execute_exp.json` 的影响**：
- 该 case 的 `START_PAGE.metadata` **必须逐字复用 banana 7-literal**（即 `page08_direct_skip.json:23-31` 的同一组字面量：`field_registry_hash=74dd8696...be64ce`、`content_registry_hash=2460fbe2...97d35` 等）。
- **不能**用 honey 本地 registry 的 hash——否则 `validateTraceMark` 的 `assertStartPageMetadataLiterals` 直接判失败。
- 这是合法的：honey 与 banana 共用 standardPageId `page_08_simulation_explore`（honey mapping.ts:428 复用 banana canonical），banana registry 已覆盖该页（`field_registry.v2.2.json` 含 `page_08_simulation_explore`），所以 `getTraceRegistryPage('page_08_simulation_explore')` 能命中 banana registry 页条目。

**对 honey page_08 运行时行为的影响**：无。honey page_08 的 trace logger 共用 banana 全局 registry hash（通过共享 logger 注入），运行时 `EXECUTE_EXP` / `SET_EXP_PARAM(exp_param_temperature)` 事件经 `validateTraceMark` 校验时用 banana registry。`exp_param_temperature` 是 honey 专属 param_id，banana field_registry 的 page_08 槽位允许任意 param_id（banana 用 `days → exp_param_days`，结构槽位语义，不绑定主题词），所以 honey 的 `exp_param_temperature` 不会触发 registry 校验失败。

**与 D5（不改后端）的关系**：Registry 选项 1 是前端运行时架构选择，不引入后端感知。本 change 遵守。

**备选方案被否理由**：
- ❌ 在本 change 升级 contracts.ts 改为多模块 registry：超出本 change 范围（本 change 只管 D1 参数），属 D4 抽象层职责，需 banana + honey 双回归测试，单独 change 处理。
- ❌ 给 acceptance case 用 honey hash：直接被 `assertStartPageMetadataLiterals` 拒掉，case 无法通过 validateTraceMark。

### Decision 8: validatePage D1 分支实现细节（honey 骨架注入点已核实）

**honey 骨架注入点状态（commit edf0dfe，subagent 已核实）**：
- `mapping.ts:63-85` `TracePageConfig` 接口**已声明** `requiredExperimentCount?: number` 可选字段（注释点名本 change）。
- `mapping.ts:426-440` page_08 配置项（`legacyPageId='honey_simulation_explore'`、`standardPageId='page_08_simulation_explore'`、`experimentParams={temperature:'exp_param_temperature'}`）**未声明** requiredExperimentCount（占位默认 0）。
- `Component.tsx:230-358` `validatePage` 的 switch **无** `case 'honey_simulation_explore'`，page_08 走 `default → buildValidationSuccess()`（Component.tsx:356-357，注释明确禁止 skeleton 加该分支）。
- `Component.tsx:100` `SIMULATION_EXECUTE_EVENT='EXECUTE_EXP'` 常量、`:239-241` `hasSimulationExecute` 辅助已就位（当前只服务 D2 页 honey_analysis_1/2/3）。
- `pages/Page09HoneySimulationExplore.tsx:65` `traceLogger?.executeExp()` 触发 EXECUTE_EXP logOperation。

**本 change 的落地动作**：
1. mapping.ts:426-440 的 page_08 配置项加一行 `requiredExperimentCount: 1`（替换占位注释）。
2. Component.tsx validatePage 的 switch 在 default 前插入 `case 'honey_simulation_explore'`：读 `getTracePageConfigByLegacyPageId('honey_simulation_explore')?.requiredExperimentCount ?? 0`，统计 `operations.filter(op => op.eventType === 'EXECUTE_EXP').length`，`count < threshold`（threshold>0）时返回 `buildValidationFailure('required_fields_missing', '请先完成实验', [])`，否则 success。
3. 用 `.filter().length >= threshold` 而非 banana 的 `.some()`（hardcode 1）——为 N>1 可配置留扩展位（KB v2.3 参数定义是"最小执行次数"，N 可任意）。
4. `handleFrameNext` 的 blocked L2 发射路径（Component.tsx 参照 banana :565-575）对新 case 生效；`mapBlockedMissingFieldsForL2` 对 D1 页（无 requiredFields）返回空 `missing_fields`（不要误把 EXECUTE_EXP 映射成不存在的 fieldId——D1 的 fieldIds 为空）。

**为什么不改页面文件**：Page09HoneySimulationExplore.tsx 的 executeExp 触发已就位（接口契约 3），本 change 只改校验层。UI 上"未做实验时按钮 disabled"由 validatePage 返回失败驱动（AssessmentPageFrame 根据 onNext 返回 false + validationError 提示），无需页面侧额外逻辑。

**banana 不受影响**：banana validatePage 的 D1 页（`banana_browning_simulation_main`）继续走 default success，banana mapping 不声明 requiredExperimentCount。banana 的 D2 页 EXECUTE_EXP 检查保持原样（`.some()`）。

## Risks / Trade-offs

- **[Risk ✅ resolved] KB v2.3 最终措辞与 cp 镜像假设的 `required_experiment_count` 不一致** → 已解除：KB v2.3 已合并（commit `3960c59`），主 session 反馈第 8 节明确"参数语义层面零差异"，cp spec.md scenarios 可直接采用。
- **[Risk ✅ resolved] honey Component.tsx 尚不存在** → 已解除：honey 骨架 change（commit `edf0dfe`）已建立 `src/submodules/g7-honey-viscosity-experiment/`，含 mapping.ts（TracePageConfig 已声明 requiredExperimentCount?: number）+ Component.tsx（validatePage 对 page_08 走 default success）+ 14 页组件 + trace/ + __tests__/（557/557 测试全绿）。subagent 已核实三个注入点就位。
- **[Risk] honey `TracePageConfig` 类型与 banana 本地类型重复** → 接受：honey 已参照 banana 复制 mapping.ts 类型定义（D4 不抽象 shared 层），并加 `requiredExperimentCount?` 可选字段；这是 D4 明确接受的重复，不视为缺陷。
- **[Risk ✅ resolved] acceptance case `page08_must_execute_exp.json` 的 START_PAGE metadata 需绑定当前 registry hash** → 已解除并细化为 Decision 7：Registry 选项 1（运行时全局绑 banana），该 case 的 metadata **必须用 banana 7-literal**（逐字复用 `page08_direct_skip.json:23-31`），不能用 honey hash（否则被 `assertStartPageMetadataLiterals` 拒掉）。honey 与 banana 共用 standardPageId `page_08_simulation_explore`，banana registry 已覆盖。
- **[Risk] `mapBlockedMissingFieldsForL2` 对 D1 页（无 requiredFields）可能误映射** → 缓解：D1 的 `fieldIds` 为空，`mapBlockedMissingFieldsForL2`（参照 banana Component.tsx:144-181）的 allowedFields 集合为空，所有 missing field 会被 `continue` 跳过，最终返回空数组；apply 时单元测试覆盖此路径（task 6.1）。
- **[Trade-off] 参数放 TracePageConfig 而非 rule_config，导致 KB v2.3 标准需同时描述"语义参数（契约层）"和"工程阈值（rule_config 层）"两类配置** → 可接受：这两类本就不同源，本提案反而强化了 cp 配置分层（页面级业务规则 vs 全局工程阈值）。KB v2.3 已认可此分层（"运行时落点：标准只声明契约语义，不规定存放位置，实现仓库可用 TracePageConfig 承载"）。

## 冲突审计（对照 confirmed-decisions.md，无静默偏离）

| 决策项 | confirmed-decisions.md 要求 | 本设计处理 | 冲突？ |
|--------|------------------------------|------------|--------|
| **D1 参数语义** | 名称 `required_experiment_count`（待确认）；默认 0 = banana 现行"允许直接跳过"；向后兼容；不进 field_registry | 名称已用户确认；默认 0；banana 不声明该字段；落 TracePageConfig 不进 field_registry | 无冲突 |
| **D5 不改后端/admin/xspj** | 参数不进后端 schema；后端只存原始上报 | 参数不进 MarkObject payload（spec Scenario: 参数不进入 payload）；本提案无 backend/admin/xspj 文件变更 | 无冲突 |
| **D6 不减少 L2 事件** | 过渡页/实验页放宽仅限校验层；A1_FLOW 事件契约不变；L0/L1/L2 不因"后续是否分析"改变 | 本提案只改提交前校验层；D1 必采 L2 事件集不变；blocked 复用现有 `VALIDATION_STATUS_SET` | 无冲突 |
| **D2 page_03 扩展 field_registry** | 此决策属蜂蜜模块 change，不在本 KB 需求范围 | 本提案不涉及 page_03 | 无冲突（范围外） |
| **D3 submodule_id 与迁移模式** | 新建 `g7-honey-viscosity-experiment`；不在 registry.ts 自动注册 | 本提案假设 honey 子模块骨架由 `honey-viscosity-isomorphic-submodule` change 建立；page_08 配置在此基础上加参数 | 无冲突 |
| **D4 不抽象 shared trace hooks** | honey trace/ 参照 banana 复制+改主题，不提取共享层 | 本提案 validatePage 参照 banana D2 模式复制扩展，不提取共享层 | 无冲突 |
| **参数存放位置（§12 待确认）** | repo-cp.md §8 列为"propose 阶段自行判断"问题 | 本设计据代码事实决定落 TracePageConfig（Decision 1），是对 §8 的回答；confirmed-decisions 只约束"不进 field_registry"，未强制 rule_config | 无冲突（属 propose 自主判断范围） |

**与 00-requirement-brief.md §12 待确认事项的对照**：用户 2026-06-14 回复已确认 (1) 同意 v2.2→v2.3 升级、(2) 同意参数名 `required_experiment_count`、(3) 同意默认值 0、(4) 同意存放位置由 cp propose 决定（本设计 Decision 1 落 TracePageConfig）、(5) KB 侧修订人由主 agent 处理。这些确认解除 apply 阻塞的前四项；第五项（KB 修订人）由主 session 协调，不影响 cp propose。

### Decision 9: 方案审查结论与修订（2026-06-14，apply 前置已全部满足）

**审查结论**：APPROVE-WITH-MINOR-FIXES。独立方案审查 agent 实际读文件验证了核心技术决策（Decision 1/2/3/7/8、KB hash `df665a5c`、banana 7-literal、honey 骨架注入点 mapping.ts:84/427-440 + Component.tsx:230-359 + Page09:65、Registry 选项 1 传导），**全部属实**。2 个 BLOCKER + 5 个 MINOR 已修订：

- **BLOCKER-1（既有骨架测试会断红）→ 已修订**：honey 骨架 session 在 `__tests__/submission-format.test.ts:228-273` + `mapping.test.ts:134-143` 写了占位测试断言"page_08 允许直接跳过"（注释自承"The D1 change will flip this to blocked"）。tasks.md 阶段 6 已新增 task 6.1/6.2/6.3 显式列出三个断红点的改法（toBeUndefined→toBe(1)、success→blocked+submitSpy 未调用），并强调"先改既有测试再加新测试"。`trace-acceptance.test.ts:79-115` 不会断红（直接喂 validator，不经过 validatePage），task 6.4 仅加注释澄清语义。
- **BLOCKER-2（镜像策略破坏 cp 文档结构）→ 已修订为方案 A**：cp `D1_SIMULATION_ONLY.md` 是独立七段文档，KB v2.3 `### D1_SIMULATION_ONLY` 是 §15 扁平三块子节，结构不同源。tasks.md task 1.2/1.3 + design Decision 6 已细化方案 A（整合进 cp 对应段落，新增「可选参数（v2.3）」段 + 补 V2 闭环条款 + 补验收指向；mirror_policy=summary-with-version；local_content_hash 单独计算，≠ canonical；保留既有 trace_contracts_v2_2_canonical 行）。用户 2026-06-14 确认选 A。
- **MINOR-1（missing 数组语义噪音）→ 已修订**：task 4.2 改为 missing 数组留空，不复刻 D2 把 EXECUTE_EXP 塞进 missing。
- **MINOR-2（按钮 disabled 措辞）→ 已修订**：task 4.4 改为"validatePage 失败 + setValidationError 红字 + 返回 false 阻止导航"，明确新框架不做 disabled。
- **MINOR-3（mapping.test.ts 同样断红）→ 已并入 BLOCKER-1**：task 6.3。
- **MINOR-4（v2.2 manifest 行处理）→ 已修订**：task 2.2 补"保留既有 trace_contracts_v2_2_canonical 行不动"。
- **MINOR-5（repo-results 回写覆盖/追加）→ 已修订**：task 7.1 明示追加段落，保留骨架完成记录。
- **D6 测试断言（B5 发现"不减少 L2 事件集"缺显式断言）→ 已修订**：task 6.5/6.6 新增断言 pageType 仍为 D1_SIMULATION_ONLY + operationList 含全部必采事件。
- **page_08.md confirmation status（E2 发现归档前未改 approved）→ 已修订**：新增 task 7.2 将 user_confirmation_status pending→approved + revision_history 追加。

**审查未发现的额外问题**：无。范围合规（A1/A2/A3）、事实正确性（B1-B5）、镜像同步（C1/C2 已转 BLOCKER-2 修订）、测试策略（D1-D3）、遗漏（E1-E3）、一致性（F1-F3）均通过或已修订。

## Migration Plan

**apply 前置条件状态（2026-06-14 更新，方案审查后）**：
1. ✅ KB canonical `science-inquiry-13page-trace-contract` v2.3 已合并（commit `3960c59`，含 `required_experiment_count` 参数定义 + `### D1_SIMULATION_ONLY` 子节 + §15 可选参数段 + §7/§14 V2 闭环条款）。
2. ✅ `00-requirement-brief.md` §12 五项待确认事项已全部决议（参数名/默认值/存放位置已确认；KB 修订人已落地）。
3. ✅ honey 子模块骨架（`src/submodules/g7-honey-viscosity-experiment/`）已由 `honey-viscosity-isomorphic-submodule` change 建立（commits edf0dfe + 69c94c5 + b039186，557/557 测试全绿；TracePageConfig 已声明 requiredExperimentCount?、validatePage page_08 走 default success 占位、Page09HoneySimulationExplore.tsx 能触发 EXECUTE_EXP——三注入点经 subagent 独立核实）。
4. ✅ 方案审查通过（APPROVE-WITH-MINOR-FIXES），2 BLOCKER + 5 MINOR 已修订（见 Decision 9）。

**三个前置 + 审查全部满足，可进入 apply。**

**apply 顺序（KB v2.3 合并后）**：
1. 镜像同步 KB v2.3 → cp `D1_SIMULATION_ONLY.md`，更新 manifest 镜像行（hash/验证时间/verified change-id）。
2. 更新 page-type-event-matrix D1 SUBMIT_ATTEMPT 脚注。
3. 扩展 honey mapping.ts `TracePageConfig` 加 `requiredExperimentCount?: number`，page_08 声明 `requiredExperimentCount: 1`。
4. honey Component.tsx validatePage 加 D1 分支（计数比较）。
5. 新增 `page08_must_execute_exp.json` acceptance case。
6. 更新 page_08.md page_instance_confirmation 的 decision_required 落地标记。
7. 运行验证命令（见 tasks.md）。

**Rollback**：本变更是向后兼容扩展（默认值 0），rollback 只需 revert honey mapping 的 `requiredExperimentCount: 1` 声明（回到默认 0），不影响 banana 和其他模块。镜像/矩阵/acceptance 文档 revert 后无运行时副作用。

## Open Questions

- **OQ-1 ✅ RESOLVED (2026-06-14)**：honey 子模块骨架已由 `honey-viscosity-isomorphic-submodule` change 建立（commits edf0dfe + 69c94c5 + b039186，557/557 测试全绿）。subagent 已核实三个接口注入点全部就位：① mapping.ts TracePageConfig 声明 requiredExperimentCount?: number；② page_08 配置占位默认 0；③ validatePage 对 page_08 走 default success。本 change 可直接 apply，无需重构 honey 骨架。
- **OQ-2 ✅ RESOLVED (2026-06-14 via Registry 选项 1)**：honey 骨架 session 采用 Registry 选项 1——运行时全局绑 banana registry，honey 自有 registry 只做本地契约文档、不接入 validateTraceMark。因此 `page08_must_execute_exp.json` 的 START_PAGE.metadata **用 banana 7-literal**（逐字复用 page08_direct_skip.json:23-31），不需要也不应该用 honey registry hash。honey 与 banana 共用 standardPageId `page_08_simulation_explore`，banana registry 已覆盖。详见 Decision 7。
- **OQ-3 ✅ RESOLVED (2026-06-14)**：KB v2.3 已落地（commit `3960c59`）。D1 契约明确声明「运行时落点：本标准只声明契约语义，不规定运行时存放位置；实现仓库可在模块本地的页面级配置（如 cp 的 `TracePageConfig`）中承载」。KB 把 `TracePageConfig` 作为举例认可——**强化了 cp design Decision 1**，无需调整。KB v2.3 canonical anchor `d1-simulation-only`、content hash `sha256:df665a5c86458dec6bb982119902687812bfe9befd484a4ccbbfa470a63ca1e2`、section lines 289-314 / 2958 bytes。apply 时 cp 镜像整个 `### D1_SIMULATION_ONLY` 子节（含「适用页面」「可选参数」「D1 必采 L2 事件集」三块），manifest 镜像行用 KB manifest 的 anchor/hash/commit。KB 另新增 §7/§14 V2 差异闭环条款（利好 honey page_08 confirmation 标记）。
