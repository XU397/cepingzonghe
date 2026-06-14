# Design: honey-viscosity-isomorphic-submodule

本设计文档记录 honey 标准子模块骨架的实现决策，基于 banana golden reference 代码事实 + 13 页迁移准入包 + confirmed-decisions.md。

## 决策总览

| # | 决策 | 关键约束 |
|---|------|----------|
| D1 | `TracePageConfig` 落 honey `mapping.ts` 本地，加 `requiredExperimentCount?: number` 可选字段 | 满足 D1 change 前置 3 接口；不在 page_08 写值 |
| D2 | honey `standardPageId` + registry hash 复用 banana 的，遵守 D4 不抽象 shared 层 | 共享 logger/validator 全局绑定 banana 单一 registry |
| D3 | page_08 `validatePage` 走 default 分支返回 success（骨架） | 不加 D1 计数逻辑 |
| D4 | honey 自有 registry 作为本地契约文档存在，不接入运行时 validateTraceMark | 用户裁决选项 1 |
| D5 | 13 页 pageId 映射 + theme 替换清单（honey 蜂蜜黏度主题） | 同构 banana 结构槽位 |
| D6 | page_08 物理模型端口 legacy `calculateFallTime(waterContent, temperature)` | 4×5 数据表，温度单变量 |
| D7 | 14 PAGE_CONFIGS（intro_notice hidden + 13 experiment），timerScope = `module.g7-honey-viscosity-experiment.task` | 同构 banana |

## Decision 1: TracePageConfig 落 mapping.ts 本地，加 requiredExperimentCount 可选字段

**代码事实**：banana `mapping.ts:51-62` 的 `TracePageConfig` 接口是模块本地定义（不在 shared `submoduleAdapter/types.ts`）。banana 的 `TracePageConfig` 携带 `legacyPageId`/`standardPageId`/`pageIndex`/`pageType`/`lifecycleMode`/`requiredFields`/`fieldIds?`/`contentIds?`/`questions?`/`experimentParams?`。这些字段是模块本地配置，不在 registry hash bond 中。

**决策**：honey `mapping.ts` 的 `TracePageConfig` 接口参照 banana + 新增可选字段 `requiredExperimentCount?: number`（缺省 0）。这是 D1 change 的接口前置——D1 change 会在 page_08 的 TracePageConfig 条目写 `requiredExperimentCount: 1`，并在 Component.tsx 的 validatePage 加计数分支。

**本 change 范围**：
- 声明 `requiredExperimentCount?: number` 可选字段（接口层）。
- page_08 的 `TRACE_PAGE_CONFIGS` 条目 **不写** `requiredExperimentCount` 的值（默认 0 占位）。
- Component.tsx 的 validatePage 对 page_08 走 default 分支返回 success（与 banana 一致）。

**理由**：D1 change 的 proposal 明确要求"honey mapping.ts 的 TracePageConfig 接口必须有 requiredExperimentCount?: number 可选字段"作为前置 3。本 change 声明字段即满足该接口；具体值和计数逻辑由 D1 change 后续落地。

## Decision 2: standardPageId + registry hash 复用 banana，遵守 D4 不抽象 shared 层

**代码事实（架构冲突根源）**：
- `src/shared/services/submission/trace/contracts.ts:1-4` 全局只导入 banana 的 `field_registry.v2.2.json` + `content_registry.banana.v2.2.json`。
- 该文件导出全局常量 `FIELD_REGISTRY_HASH`/`CONTENT_REGISTRY_HASH`/`RULE_CONFIG_HASH`（来自 banana registry）。
- `src/shared/services/submission/trace/logger.ts:113-124` 的 `createPageTraceLogger` 把这些 banana hash 注入**每个** START_PAGE 事件。
- `src/shared/services/submission/trace/validators/validateTraceMark.ts:154-162` 的 `CANONICAL_METADATA_LITERALS` 强制每个 START_PAGE 的 7-literal 必须等于 banana 的 hash。
- 同 validator 的 `getTraceRegistryPage`（:184-185）用 banana registry 校验所有 `page_id`/`field_id`/`option_id`（page_03_factor_selection 只注册 option_a~d）。

**冲突**：D2 决策要求 honey 自有 field_registry（page_03 注册 option_a~f）。但运行时 validator 用 banana 单一 registry，honey 的 option_e/f CHECKBOX_TOGGLE 会被拒绝。

**用户裁决（选项 1）**：本骨架只建 honey 模块本地文件，不接 L2 校验。

**落地**：
1. honey `mapping.ts` 的 `TRACE_PAGE_CONFIGS` 的 `standardPageId` 全部复用 banana 标准 ID（`page_01_intro` ... `page_13_task_finish`）。这样 honey 的 START_PAGE `page_id` 在 banana registry 中存在，过 validator。
2. honey 运行时 trace 走共享 logger（`createPageTraceLogger`），START_PAGE 的 7-literal hash 自动复用 banana 的。无需改 contracts.ts/logger.ts/validator.ts。
3. 11 个 V1 页面（A1_FLOW/B1/B2/B3/D2/E1，选项数 ≤ banana）的 acceptance 路径可过 validateTraceMark。page_03 的 CHECKBOX_TOGGLE 运行时只发 option_a~d 范围（与共享 validator 兼容）。
4. honey 自有 `field_registry.honey.v2.2.json` + `content_registry.honey.v2.2.json` 作为**本地契约文档**存在（记录 honey 的 6 选项、honey content_blocks），docs↔src 字节同步。**不接入运行时 validateTraceMark**。
5. page_03 的 option_e/f 完整 L2 校验 + honey 自有 hash 的运行时切换留待 D4 后续抽象 shared registry 层时接续（本 change 在 honey 本地 registry 文件 + 本 design 留 TODO）。

**边界**：不修改 contracts.ts/logger.ts/validateTraceMark.ts/contracts-sync.test.ts/banana 任何 runtime 文件（D4 + 边界红线）。

## Decision 3: page_08 validatePage 走 default 分支返回 success（骨架）

**代码事实**：banana `Component.tsx:230-353` 的 `validatePage` 对 D1 页（`banana_browning_simulation_main`）走 `default` 分支返回 success（允许直接跳过）。对 D2 页通过 `hasSimulationExecute` 扫描 operations 检查 `EXECUTE_EXP` 至少 1 次。

**决策**：honey `Component.tsx` 的 `validatePage` 对 page_08（`honey_simulation_explore`）走 default 分支返回 success，**不加任何 D1 计数逻辑**。D1 change 会在本骨架的 default 分支前插入计数比较分支（检查 `EXECUTE_EXP` 累积计数 ≥ `requiredExperimentCount`）。

**理由**：本 change 只建骨架。page_08 的"至少完成1次实验"业务规则是 D1 change 的活，依赖 `required_experiment_count` 参数（KB v2.3 升级）。本 change 声明字段接口但不实现计数逻辑，让 D1 change 在骨架就绪后落地。

**page_08 骨架要求（满足 D1 change 前置 3）**：
- page_08 页面文件 `pages/Page09HoneySimulationExplore.tsx`（注：subPageNum=9 对应 trace pageIndex=8）存在且能渲染模拟实验面板（温度调节 + 4 量筒展示）。
- EXECUTE_EXP 事件能正常 logOperation 进 context operations（D1 change 的计数来源）。
- validatePage 的 default 分支返回 success（D1 change 插入分支的注入点）。

## Decision 4: honey 自有 registry 作为本地契约文档，不接入运行时 validateTraceMark

**决策**：新建 `field_registry.honey.v2.2.json` + `content_registry.honey.v2.2.json`（src + docs 字节同步）。参照 banana 扩展主题：
- `field_registry.honey.v2.2.json`：
  - page_03_factor_selection.fields.factor_selection.options 注册 option_a~f（6 个，option_role: candidate_factor）。
  - page_06_method_evaluation.method_slots.display_name_by_module 加 `honey_viscosity: 观察法/落球法/流速法`。
  - page_12_solution_selection.param_slots.display_name_by_module 加 `honey_viscosity: 温度/含水量`（plan_param_1=温度，plan_param_2=含水量）。
  - 其余页面结构槽位与 banana 一致（field_id 不含主题词）。
- `content_registry.honey.v2.2.json`：
  - page_03 content_blocks: 5 资料卡（resource_card_brewing/viscosity/qa/storage/adulteration）。
  - page_02 content_blocks: 9 对话气泡（dialogue_bubble_02_01~09）+ instruction_text_02_01。
  - page_07/08 content_blocks: 实验说明。
  - 其余页面 content 与 banana 同构，主题词替换为蜂蜜。

**registry_hash 计算**：honey registry 的 `registry_hash` 字段用与 banana 相同的算法（基于 registry 内容的 SHA-256）。但本 change 不要求 honey hash 接入运行时（D2 裁决），所以 honey hash 值仅作为本地契约文档的完整性标识。

**TODO（留待 D4 后续 change）**：当抽象 shared registry 层支持多模块时，contracts.ts 改为按 submoduleId 加载对应 registry，logger.ts/validator.ts 接收 per-module hash，honey page_03 的 option_e/f 完整 L2 校验接通。本 change 不做此抽象。

## Decision 5: 13 页 pageId 映射 + theme 替换清单

**honey PageId（14 项，参照 banana 命名风格）**：

| subPageNum | honey pageId (legacyPageId) | standardPageId | page_type | V 级 | honey pageDesc |
|---|---|---|---|---|---|
| 1 | `intro_notice` | — | hidden | — | 注意事项 |
| 2 | `honey_intro` | page_01_intro | A1_FLOW | V1 | 蜂蜜的奥秘 |
| 3 | `honey_question` | page_02_question_generation | B1_TEXT_SINGLE | V1 | 提出问题 |
| 4 | `honey_factor_selection` | page_03_factor_selection | C1_INFO_SELECTION | V2 | 资料阅读 |
| 5 | `honey_hypothesis` | page_04_transition | A1_FLOW | V1 | 假设陈述 |
| 6 | `honey_design` | page_05_plan_generation | B2_TEXT_MULTI_PARALLEL | V1 | 方案设计 |
| 7 | `honey_evaluation` | page_06_method_evaluation | B3_TEXT_MATRIX_EVALUATION | V1 | 方案评估 |
| 8 | `honey_experiment_intro` | page_07_experiment_intro | A1_FLOW | V1 | 开启探索之旅 |
| 9 | `honey_simulation_explore` | page_08_simulation_explore | D1_SIMULATION_ONLY | V2 | 模拟实验 |
| 10 | `honey_analysis_1` | page_09_experiment_question_1 | D2_SIMULATION_QUESTION | V1 | 实验分析（1/3） |
| 11 | `honey_analysis_2` | page_10_experiment_question_2 | D2_SIMULATION_QUESTION | V1 | 实验分析（2/3） |
| 12 | `honey_analysis_3` | page_11_experiment_question_3 | D2_SIMULATION_QUESTION | V1 | 实验分析（3/3） |
| 13 | `honey_solution` | page_12_solution_selection | E1_CHART_PLAN_DECISION | V1 | 方案选择 |
| 14 | `honey_task_finish` | page_13_task_finish | A1_FLOW | V1 | 任务完成 |

**honey 题号映射（QUESTION_CODE_MAP）**：
- Q1=1 → `Q1_科学问题`（page_02 B1）
- Q2=2 → `Q2_影响因素`（page_03 C1，6 选项 factor_selection）
- Q3a=3, Q3b=4, Q3c=5 → `Q3a_想法1/2/3`（page_05 B2，3 并行框：比较蜂蜜黏度的方法）
- Q4a=6..Q4f=11 → `Q4a~f_方法优缺点`（page_06 B3，3 方法×2：观察法/落球法/流速法）
- Q5=12 → `Q5_含水量下落时间最长`（page_09 D2，4 选项 15/17/19/21%）
- Q6=13 → `Q6_温度阈值`（page_10 D2，5 选项 25/30/35/40/45℃）
- Q7=14 → `Q7_变化速度较慢含水量`（page_11 D2，4 选项 15/17/19/21%）
- Q8_方案表格=15, Q8_最优方案=16, Q8_理由=17（page_12 E1，温度+含水量方案表）

**theme 替换清单（banana → honey）**：
| 类别 | banana | honey |
|---|---|---|
| 任务背景 | 香蕉变黑 | 蜂蜜黏度/变稀（小明买蜂蜜存放后变稀） |
| 实验变量 | 储存天数（days） | 温度（temperature，5 档可调） |
| 含水量 | — | 4 档固定展示（15/17/19/21%） |
| 实验方法 | 图像法/网格法/称重法 | 观察法/落球法/流速法 |
| 模拟对象 | 香蕉品种 × 温度 | 含水量 × 温度（落球时间） |
| 方案表参数 | plan_param_1=品种, plan_param_2=温度 | plan_param_1=温度, plan_param_2=含水量 |
| 资料卡 | 香蕉相关 5 卡 | 蜂蜜相关 5 卡（酿造/黏度/问答/储存/掺假） |
| page_03 选项 | 4（option_a~d） | 6（option_a~f：含水量/湿度/搅拌/发酵/倾倒/杂质） |
| 实验分析题 | 香蕉变黑时间/品种/温度 | 含水量/温度阈值/变化速度 |

## Decision 6: page_08 物理模型端口 calculateFallTime

**代码事实**：legacy `src/modules/grade-7-tracking/utils/physicsModel.js` 的 `calculateFallTime(waterContent, temperature)` 基于 4×5 数据表（含水量 [15,17,19,21%] × 温度 [25,30,35,40,45℃]）返回小球下落时间（秒）。数据表来自 7 年级追踪测评需求文档的实验数据。

**决策**：在 honey `components/HoneySimulationPanel.tsx`（或 page_08 页面内）端口 `calculateFallTime`。学生只调温度 1 个变量（5 档），得到当前温度下 4 个含水量对应的 4 个下落时间。含水量 4 档固定展示（4 个量筒），不作为可调 param。

**关键点**：
- `exp_param_temperature` 是 page_08 的唯一可调实验参数（mapping.ts 的 `experimentParams: { temperature: 'exp_param_temperature' }`）。
- 含水量 4 档（15/17/19/21%）进入 content/配置，不进 experimentParams。
- SET_EXP_PARAM(exp_param_temperature) + EXECUTE_EXP 事件走共享 logger（参照 banana SimulationPanel）。
- **不**复刻 legacy `Page10_Experiment.jsx:139,254` 的"至少完成1次实验"校验（留 D1 change）。

## Decision 7: 14 PAGE_CONFIGS + timerScope

**决策**：honey `PAGE_CONFIGS` 14 项（intro_notice hidden + 13 experiment），同构 banana。`intro_notice`（subPageNum=1）不计入 13 页 trace 拓扑，hidden 导航模式，不加载子模块计时器。13 trace 页从 `honey_intro`（subPageNum=2，stepIndex=1）起。

**timerScope**：`module.g7-honey-viscosity-experiment.task`（参照 banana `module.g8-banana-browning-experiment.task`）。任务计时 40 分钟（参照 legacy `EXPERIMENT_DURATION = 40 * 60`）。

**Component.tsx 结构**（参照 banana）：
- `G7HoneyViscosityExperiment`（顶层，Provider 包裹 + Suspense）
- `G7HoneyViscosityFrame`（唯一 `<AssessmentPageFrame>` + PageRouter + handleFrameNext）
- `PageRouter`（switch currentPageId → 14 个页面组件，lazy import）
- `validatePage`（switch pageId，page_08 走 default success）
- `handleFrameNext`（validate → submit → clearOps → goToNextPage，L2 trace 页走 SUBMIT_ATTEMPT 标准事件）

## 框架职责剥离（参照 migration-framework-contract.md）

每页迁移时遵守 12 项职责剥离清单（删 PageLayout/footer/button/submit/navigate/校验/timer/lifecycle log，替换为 collectAnswer + trace collector）。页面组件是"纯内容组件"，所有框架职责由 Component.tsx 统一承载。详见 `migration-framework-contract.md` §2。

## 测试策略

- `mapping.test.ts`：honey mapping 合规（PAGE_CONFIGS 14 项、TRACE_PAGE_CONFIGS 13 项、QUESTION_CODE_MAP 完整、TracePageConfig 含 requiredExperimentCount 字段）。
- `submission-format.test.ts`：honey 提交格式（buildMark 结构、operationList 编码连续、answerList 走 SUBMODULE_MAPPING_CONFIG）。
- `trace-acceptance.test.ts`：honey V1 页面路径过 validateTraceMark（复用 banana acceptance fixtures 的同构路径，因 standardPageId 复用）。
- `trace-config.test.ts`：honey trace 配置 + honey docs↔src registry 字节同步（honey 自有 pair，不动 banana CONTRACT_FILES）。
- `trace-hooks.test.tsx`：honey trace hooks（useHoneyTraceLogger/useHoneyPageIdle）。
- `trace-page-events.test.tsx`：honey 页面事件（START_PAGE/SUBMIT_ATTEMPT/PAGE_IDLE）。

## 验证命令

```bash
npm run lint:submission
npm run test:submission-format
npm run test:submission
npm test
```

特别关注：banana 所有现有测试保持通过（D4 golden reference 稳定性）；contracts-sync.test.ts 保持香蕉对同步通过（不扩展 CONTRACT_FILES）；honey `__tests__/` 全绿。
