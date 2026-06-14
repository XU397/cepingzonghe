---
title: honey-viscosity 13-page instance confirmations (isomorphic to banana)
type: documentation
status: draft
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
contract_version: v2.2
construction_mode: standard-submodule-rebuild-from-legacy
legacy_source_module: grade-7-tracking
---

# g7-honey-viscosity-experiment 迁移准入包（banana 同构）

本目录是蜂蜜黏度科学探究子模块的**迁移准入包**，包含两层文档：

- **13 页 `page_instance_confirmation`**（`page_01.md` ~ `page_13.md`）：每页的 page_type 绑定 + registry 映射 + V 分级 + 确认状态。
- **框架职责剥离契约**（`migration-framework-contract.md`）：legacy → 标准子模块的框架职责剥离工程契约，防止双框架冲突。

模块以 banana golden reference (`g8-banana-browning-experiment`) 为同构目标，从 legacy 模块 `grade-7-tracking`（蜂蜜黏度实验部分）迁移重建为 Standard 子模块。

> 本目录为 **草案**。每页 `user_confirmation_status` 初始为 `pending`，经用户逐页/批量 approve 后改为 `approved`。未 approved 的页面不得进入代码实现（v2.2 标准 §6.2 阻断规则）。`migration-framework-contract.md` 同样需用户确认后方可作为实施约束。

## 共性声明

| 字段 | 值 |
|------|----|
| module_id | `g7-honey-viscosity-experiment`（新建，本轮不注册，由用户手工注册后端） |
| construction_mode | Standard 子模块重建（从 legacy `grade-7-tracking` 迁移） |
| contract_version | v2.2 |
| standard | `science-inquiry-13page-trace-contract-v2.2`（KB canonical） |
| profile | `science-inquiry-experiment-profile-v1.0` |
| golden reference | `src/submodules/g8-banana-browning-experiment/`（commit `327e164f...`） |
| legacy 内容来源 | `src/modules/grade-7-tracking/`（实验部分 12 页 + Summary） |
| field_registry | `src/shared/services/submission/trace/contracts/field_registry.v2.2.json`（结构槽位复用 banana） |
| content_registry | **待生成** `content_registry.honey-viscosity.v2.2.json`（实施阶段产物） |
| rule_config | `rule-config-v2.2` |
| cp 自检 | START_PAGE 7-literal registry hash bond + `validateTraceMark.ts` |

## 文档层级（三层，不可互相替代）

| 层级 | 文件 | 管什么 |
|------|------|--------|
| 类型级 | `docs/子模块数据上报规范/page_type_contracts/*.md`（8 份，已有） | page_type 可复用契约（拓扑/字段角色/必采事件） |
| 实例级 | 本目录 `page_01.md` ~ `page_13.md`（13 份） | 每页 page_type 绑定 + registry 映射 + V 分级 + 确认状态 |
| **模块级** | 本目录 [`migration-framework-contract.md`](migration-framework-contract.md) | **legacy → 标准子模块的框架职责剥离工程契约**（防止双框架冲突） |

> **重要**：只审查 13 个页面内容不足以保证迁移正确。legacy 页面把框架（PageLayout、下一页按钮、提交逻辑、计时器、校验）和内容耦合在一起，标准子模块架构里这些框架职责由 Component.tsx 统一承载。直接复制 legacy JSX 会造成双框架冲突（两个下一页按钮、双重提交、导航不同步、legacy 动作名混入 operationList 不过 schema 校验等）。`migration-framework-contract.md` 提供 12 项职责剥离清单 + TrackingContext API 替代映射 + 每页迁移验收检查，是迁移实施的必备约束。

## 同构性结论

蜂蜜黏度属于 science-inquiry 13 页同构任务。13 页全部可映射到现有 8 种 `page_type_contract`，**无需升级 KB 标准，无需新增 page_type**。

**V 分级汇总（经外部独立审查修正，2026-06-14）：**

| V 级 | 页面 | 数量 | 说明 |
|------|------|------|------|
| V1（主题配置差异） | page_01, page_02, page_04, page_05, page_06, page_07, page_09, page_10, page_11, page_12, page_13 | **11 页** | 仅主题内容/选项文案替换，结构槽位与 banana 一致，可批量审核 |
| **V2（结构差异）** | **page_03**, **page_08** | **2 页** | 必须单页确认后才能实施；见下方"V2 阻断页" |
| V3（标准破坏性差异） | — | 0 页 | 无 |

### V2 阻断页（决策已定，2026-06-14）

- **page_03（C1_INFO_SELECTION）**：选项数 6 vs banana 4。决策 = **A 扩展 honey 模块 field_registry**，注册 option_a~f 6 个 candidate_factor。C1 page_type_contract 不变。详见 [page_03.md](page_03.md) `decision_required`。
- **page_08（D1_SIMULATION_ONLY）**：必填校验规则变化——legacy 要求"至少完成 1 次实验才能下一页"，D1 contract 允许"无实验直接下一页"。决策 = **C 申请 KB 标准例外**（D1 增加 required_experiment_count 参数）。**需 KB change-id 升级标准，cp opsx 暂停等待 KB 决议**。详见 [page_08.md](page_08.md) `decision_required`。

> **V2-2 决策的下游影响**：page_08 选 C 意味着 cp 仓库不能独立完成 page_08 实施——必须先在 KB 侧发起标准升级（新增 D1 的 required_experiment_count 参数），cp opsx 作为该跨库 change-id 的 cp 承接方。
>
> **KB 跨库需求包已按 `$kb-requirement-capture` 标准流程创建**（2026-06-14）：`D:\myproject\assessment-platform-kb\需求\2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment\`。包含 `00-requirement-brief.md`、`confirmed-decisions.md`、`repo-cp.md`、`handoff-prompts.md`、`return-prompts.md`、`repo-results/README.md`。该需求提议 v2.2 → v2.3 升级（新增可选参数 `required_experiment_count`，默认 0 = banana 现行行为，向后兼容；honey 设 1）。
>
> **KB 需求包仍待人工确认**（见 `00-requirement-brief.md` §12）：确认后才进入 KB 侧 canonical 标准修订。KB 决议落地前 page_08 不得进入代码实现；其余 12 页（11 V1 + page_03）可先行。

### 用户范围澄清声明（2026-06-14，已确认）

用户在 V2-2 决策时补充声明：

> "一些过渡页，以及这个只有试验的页面，可以全面放宽，因为目前为止后续的分析，不分析这几页的轨迹数据。"

**涉及页面（推测）**：A1_FLOW 过渡/进入/完成页（page_01、page_04、page_07、page_13）+ D1 纯模拟实验页（page_08）。

**用户确认的解读（2026-06-14，选项 a）**：此"放宽"**仅指必填校验层面**（如 page_08 的"至少完成1次实验"规则），**不涉及减少 L2 轨迹事件采集**。"后续不分析"作为分析端（L3/L4）决策，由后端选择性使用页面轨迹实现，不在前端采集端减少事件。

**因此本准入包的处理（已锁定）**：

1. **page_08 的必填校验放宽**：通过 V2-2 决策 C（KB 标准例外）正式处理，需 KB 跨库 change-id 升级 D1 增加 `required_experiment_count` 参数。详见 [page_08.md](page_08.md)。
2. **过渡页（page_01/04/07/13）的 L2 事件契约保持 A1_FLOW 标准不变**：START_PAGE + SUBMIT_ATTEMPT 必采，PAGE_IDLE 全局采集。不因"后续不分析"而减少事件。
3. **理由**：v2.2 标准的 L0/L1/L2 是客观事实捕获，不因"后续是否分析"而改变。page_type_contract 必采事件不采集会导致 MarkObject 不过 schema 校验、submission 失败。"后续不分析"通过后端忽略这些页轨迹实现，不在前端减少采集。

> **修正记录**：先前版本曾将 13 页全部判 V1，外部独立审查指出 page_03（C1 line 62 V2 提示）和 page_08（必填规则变化，v2.2 §7 V2 规则）应判 V2，已采纳修正。同时修正了 page_03 option_id 和 page_12 param_id 的主题语义 ID → 结构槽位 ID（详见各页 `revision_history`）。V2 决策已于 2026-06-14 由用户确认（page_03=A，page_08=C）。范围澄清声明确认为 (a) 仅校验层放宽。

同构判断基于对 legacy 13 页源码的逐页核对（见每页 `notes` 的代码事实引用）。

> **工作量修正说明**：V1/V2 是"page_type 契约匹配 + 主题内容替换/结构差异"的分级，不改变迁移工程量量级。迁移工程量因框架职责剥离而显著大于纯内容替换——每页需做 8-12 项职责剥离转换（删 PageLayout/footer/button/submit/navigate/校验/timer/lifecycle log，替换为 collectAnswer + trace collector），Component.tsx 需承载 10 项模块级逻辑，trace/ 目录需建立 6 个文件。详见 `migration-framework-contract.md` §7。这不是"改文案"级工作，是"重建标准子模块"级工作。

## 14 PAGE_CONFIGS vs 13 trace 页

新模块沿用 banana 的 14 PAGE_CONFIGS 设计：`intro_notice`（注意事项，subPageNum=1）**不计入 13 页 trace 拓扑**，采用 `hidden` 导航模式，不加载子模块计时器。13 页 trace 从 `page_01_intro`（subPageNum=2，pageIndex=1）起。

注意事项页对应 legacy `Page01_Notice.jsx`（不在 Flow 实验范围内），如需记录另建 `page_00_notice.md`（`out_of_trace_topology: true`）。

## 13 页索引

| pageIndex | 文件 | standard_page_id | page_type | V-level | status | legacy 来源 |
|-----------|------|------------------|-----------|---------|--------|------------|
| 1 | [page_01.md](page_01.md) | `page_01_intro` | A1_FLOW | V1 | pending | Page02_Intro「蜂蜜的奥秘」 |
| 2 | [page_02.md](page_02.md) | `page_02_question_generation` | B1_TEXT_SINGLE | V1 | pending | Page03_Question「提出问题」 |
| 3 | [page_03.md](page_03.md) | `page_03_factor_selection` | C1_INFO_SELECTION | **V2** ⚠️ | pending | Page04_Resource「资料阅读」(5卡+6选项) |
| 4 | [page_04.md](page_04.md) | `page_04_transition` | A1_FLOW | V1 | pending | Page06_Hypothesis「假设陈述」(纯阅读) |
| 5 | [page_05.md](page_05.md) | `page_05_plan_generation` | B2_TEXT_MULTI_PARALLEL | V1 | pending | Page07_Design「方案设计」(3并行框) |
| 6 | [page_06.md](page_06.md) | `page_06_method_evaluation` | B3_TEXT_MATRIX_EVALUATION | V1 | pending | Page08_Evaluation「方案评估」(3方法×2) |
| 7 | [page_07.md](page_07.md) | `page_07_experiment_intro` | A1_FLOW | V1 | pending | Page09_Transition「开启探索之旅」 |
| 8 | [page_08.md](page_08.md) | `page_08_simulation_explore` | D1_SIMULATION_ONLY | **V2** ⚠️ | pending | Page10_Experiment「模拟实验」 |
| 9 | [page_09.md](page_09.md) | `page_09_experiment_question_1` | D2_SIMULATION_QUESTION | V1 | pending | Page11_Analysis1「实验分析1」(单选) |
| 10 | [page_10.md](page_10.md) | `page_10_experiment_question_2` | D2_SIMULATION_QUESTION | V1 | pending | Page12_Analysis2「实验分析2」(单选) |
| 11 | [page_11.md](page_11.md) | `page_11_experiment_question_3` | D2_SIMULATION_QUESTION | V1 | pending | Page13_Analysis3「实验分析3」(单选) |
| 12 | [page_12.md](page_12.md) | `page_12_solution_selection` | E1_CHART_PLAN_DECISION | V1 | pending | Page14_Solution「方案选择」 |
| 13 | [page_13.md](page_13.md) | `page_13_task_finish` | A1_FLOW | V1 | pending | (任务完成边界) |

**当前状态汇总**：13 页全部 `pending`（未经用户 approve）。其中 2 页（page_03、page_08）为 **V2 阻断页**，需用户单页确认解法后才能 approve；其余 11 页为 V1，可批量审核。详见上方"同构性结论"的 V 分级汇总。

> **legacy 文件名错位说明**：legacy 页面文件名（如 `Page02_Intro`、`Page06_Hypothesis`）的数字编号与 `config.js` 的 `PAGE_MAPPING` stepIndex 不一致（如 `Page02_Intro` 实际是 stepIndex 1）。本表以 `PAGE_MAPPING` 的 stepIndex 为准映射，新模块用标准 `page_NN_*` 命名。此错位不影响 V 分级，属迁移实施细节。

## 行为差异登记（如实记录，不静默对齐）

以下差异已在对应页确认包的 `variance_report.items` 中登记，按 V 分级规则处理：

1. **page_08 (D1_SIMULATION_ONLY) — V2**：legacy `Page10_Experiment` 要求"至少完成一次实验才能下一页"（`experimentHistory.length === 0` 时禁用 next）。banana D1 契约允许"无实验直接下一页"。这是必填校验规则变化，按 v2.2 §7 属 **V2 结构差异**（先前误判 V1，外部审查 P0-3 修正）。解法待用户单页确认（详见 page_08.md `decision_required`）。
2. **page_03 (C1_INFO_SELECTION) — V2**：选项数 6 vs banana 4。C1 contract line 62 明确"选项数量不同属 V2"。先前误判 V1（外部审查 P1-4 修正）。option_id 已改为结构槽位 ID（option_a~f）。解法待用户单页确认（详见 page_03.md `decision_required`）。
3. **page_04 (A1_FLOW) — V1**：legacy 假设陈述页含 hover 日志（`handleMouseEnter/Leave`），banana A1_FLOW 过渡页无 hover 交互。属可选事件差异，记入 V1 items。

## 主题替换清单（汇总，详见各页 theme_substitutions）

| 类别 | banana 主题 | honey 主题 |
|------|-------------|------------|
| 任务背景 | 香蕉变黑 | 蜂蜜黏度/变稀 |
| 实验变量 | 储存天数（单变量） | 温度（单变量调节，含水量 4 档固定展示） |
| 实验方法 | 图像法/网格法/称重法 | 观察法/落球法/流速法 |
| 模拟对象 | 香蕉品种 × 温度 | 含水量 × 温度（落球时间） |
| 方案表参数 | 品种 + 温度 | 温度 + 含水量 |
| 资料卡内容 | 香蕉相关 5 卡 | 蜂蜜相关 5 卡（酿造/黏度/问答/储存/掺假） |
| 资料阅读选项数 | 4（option_a~d） | 6（含水量/湿度/搅拌/发酵/倾倒/杂质） |
| 实验分析题 | 香蕉变黑时间/品种/温度 | 含水量/温度阈值/变化速度 |

## 批量审核说明

13 页均为 V1（主题配置差异），可按 [`page-type-event-matrix.md`](../../../子模块数据上报规范/page-type-event-matrix.md) 的 R 单元格批量核对 acceptance_expectations。每页文件列出该页具体的 registry 映射与验收路径，作为审计证据。

## 范围声明（Out of Scope）

本迁移准入包**不**包含以下内容，留待实施 change 处理：
- `content_registry.honey-viscosity.v2.2.json` 的生成（实施阶段）。
- legacy `grade-7-tracking` / `g7-tracking-experiment` 的退役清理（独立 Change B）。
- 新 module 在 `registry.ts` 的注册（用户手工）。
- shared trace hooks/collectors 的抽象（本轮不做，Q11 确认）。
- 后端 / admin / xspj-service 改动（本轮不做）。

## 进入实施的 Definition of Ready（更新版）

进入代码实施前，必须满足：

- [ ] 11 页 V1 page_instance_confirmation 的 `user_confirmation_status: approved`（可批量 approve）。
- [ ] page_03（V2，决策 A）的 page_instance_confirmation `approved`。
- [ ] **page_08（V2，决策 C）的特殊处理**：因选择"申请 KB 标准例外"，需先在 KB 侧发起跨库 change-id（建议 `2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment`），KB 决议落地后 cp opsx 作为承接方实施。**KB 决议落地前 page_08 不得进入代码实现**；但其余 12 页（V1×11 + page_03）可先行。
- [ ] `migration-framework-contract.md` 经用户确认（`user_confirmation_status: approved`）。
- [ ] Field Registry / Content Registry / rule_config / acceptance cases 的来源和版本已记录。
- [ ] cp 对事件 schema 和 registry hash 的自检方式已明确。
