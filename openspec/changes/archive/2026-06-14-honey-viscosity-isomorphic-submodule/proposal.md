## Why

蜂蜜黏度科学探究模块（`g7-honey-viscosity-experiment`）需要从 legacy `grade-7-tracking`（蜂蜜黏度实验部分）迁移重建为 Standard 子模块，以 banana golden reference（`src/submodules/g8-banana-browning-experiment/`）为同构目标。迁移准入包（`docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/`）已完成 13 页 `page_instance_confirmation`：11 页 V1（主题配置差异）+ page_03 V2（C1 选项数 6 vs banana 4，决策 A 扩展 honey 模块 field_registry）+ page_08 V2（D1 必填校验规则变化，决策 C 申请 KB 标准例外）。本提案建立 honey 标准化子模块**骨架**（mapping + Component + Provider + 14 页 + trace + 本地 registry + 测试），让其余 12 页（11 V1 + page_03）先行落地，并给 page_08 建立可被 D1 change 接续的骨架接口。

本提案**只建 honey 模块本地文件骨架**，不含 page_08 的 D1 `required_experiment_count` 参数逻辑——该逻辑由已存在的独立 change `openspec/changes/science-inquiry-trace-contract-v2-3-d1-required-experiment/` 处理（本 change 是它的前置 3）。本提案也不退役 legacy `grade-7-tracking`（独立 Change B），不修订 KB canonical 标准（KB 主 session 职责），不改 banana runtime 任何文件（D4 golden reference 稳定性），不抽象 shared trace 层（D4）。

### Source links

- [KB 跨库需求包 00-requirement-brief.md](D:/myproject/assessment-platform-kb/需求/2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment/00-requirement-brief.md)
- [已确认决策台账 confirmed-decisions.md](D:/myproject/assessment-platform-kb/需求/2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment/confirmed-decisions.md)
- [honey 13 页迁移准入包 README](D:/myproject/cp/docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/README.md)
- [框架职责剥离契约 migration-framework-contract.md](D:/myproject/cp/docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/migration-framework-contract.md)
- [banana golden reference mapping.ts](D:/myproject/cp/src/submodules/g8-banana-browning-experiment/mapping.ts)
- [banana golden reference Component.tsx](D:/myproject/cp/src/submodules/g8-banana-browning-experiment/Component.tsx)
- [D1 接口契约 change（page_08 后续）](D:/myproject/cp/openspec/changes/science-inquiry-trace-contract-v2-3-d1-required-experiment/proposal.md)

## What Changes

- **新建 honey 标准子模块目录** `src/submodules/g7-honey-viscosity-experiment/`，结构同构 banana：`index.tsx`、`Component.tsx`、`mapping.ts`、`types.ts`、`context/G7HoneyViscosityContext.tsx`、`trace/*`（6 个文件，参照 banana 改主题绑定）、`pages/Page01~Page14*.tsx`（14 页 = intro_notice + 13 trace 页）、`styles/*.module.css`、`__tests__/*`（6 个测试 + setupTests）。
- **mapping.ts**：honey `PageId`（14 项）、`TracePageConfig` 接口（参照 banana + **新增可选字段 `requiredExperimentCount?: number`**，缺省 0，满足 D1 change 前置 3 的接口要求）、`PAGE_CONFIGS`（14 项）、`TRACE_PAGE_CONFIGS`（13 项，`standardPageId` 复用 banana 标准 ID）、`SUBMODULE_MAPPING_CONFIG`、honey 题号映射（Q1~Q8）。
- **Component.tsx**：参照 banana——`G7HoneyViscosityProvider` + `G7HoneyViscosityFrame` + `PageRouter` + `validatePage`（page_08 走 `default` 分支返回 success，**不加任何 D1 计数逻辑**）+ `handleFrameNext`（START_PAGE/SUBMIT_ATTEMPT L2 发射、blocked L2 路径、flow_context 注入）。timerScope = `module.g7-honey-viscosity-experiment.task`。
- **page_08 物理模型**：从 legacy `src/modules/grade-7-tracking/utils/physicsModel.js` 端口 `calculateFallTime(waterContent, temperature)`（4×5 数据表：含水量 [15,17,19,21%] × 温度 [25,30,35,40,45℃]）。学生调温度 1 个变量→得 4 个下落时间。**不**复刻 legacy "至少完成1次实验" 校验（留 D1 change）。page_08 页面文件存在、能渲染模拟实验面板、EXECUTE_EXP 能 logOperation 进 context。
- **honey 自有 registry（本地契约文档）**：`field_registry.honey.v2.2.json` + `content_registry.honey.v2.2.json`（src + docs 字节同步副本）。参照 banana 扩展主题：page_03 options 加 option_e/f（6 选项）、page_06 method display_name 加 honey、page_12 param display_name 加 honey、page_08~11 exp_param_temperature。**不接入运行时 `validateTraceMark`**（留 TODO 指向 D4 后续抽象 shared registry 层）——运行时 trace 走共享 logger，`standardPageId` + hash 复用 banana 的，确保 11 个 V1 页 + page_03（option_a~d 子集）路径过 `validateTraceMark`。
- **导出 honey 定义但不自动注册**：更新 `src/submodules/index.js` 导出 honey 定义；**不**改 `src/submodules/registry.ts`（D3：用户后端手工注册）。
- **honey `__tests__/`**：mapping.test.ts、submission-format.test.ts、trace-acceptance.test.ts（覆盖 V1 页面路径）、trace-config.test.ts（含 honey docs↔src registry 同步）、trace-hooks.test.tsx、trace-page-events.test.tsx。参照 banana 套件改主题。
- **明确排除（不在本 change）**：
  - ❌ page_08 的 D1 `required_experiment_count` 计数逻辑（D1 change 的活）
  - ❌ legacy `grade-7-tracking` / `g7-tracking-experiment` 退役（独立 Change B）
  - ❌ banana runtime trace hooks 任何改动（D4）
  - ❌ abstract shared trace 层 / multi-module registry（D4）
  - ❌ KB canonical 标准修订 / 后端 / admin / xspj-service
  - ❌ `contracts-sync.test.ts` 的 CONTRACT_FILES 扩展（honey registry 作为本地契约存在，sync 测试本轮不强制覆盖 honey pair，避免动 banana 测试）

## Capabilities

### New Capabilities

无。本提案建立 honey 模块本地骨架文件，不引入新能力。honey 复用既有 `science-inquiry-13page-trace-contract` 的 8 种 page_type 拓扑和 L2 事件集（13 页全部映射到现有 page_type，0 个 V3 标准破坏性差异）。

### Modified Capabilities

- `science-inquiry-13page-trace-contract`: 新增 honey 模块实例绑定（13 页 page_type 拓扑 + V 分级 + registry 映射）。`TracePageConfig` 接口新增可选字段 `requiredExperimentCount?: number`（缺省 0）作为 D1 change 的接口前置；本 change 仅声明字段，不在 page_08 写值、不加 D1 计数逻辑。

## Impact

- **本仓库职责边界**：只建 honey 模块本地骨架文件 + honey 本地 registry 契约文档 + 测试。不改 shared trace 层（contracts.ts/validateTraceMark.ts/logger.ts）、不改 banana 任何 runtime 文件、不改 registry.ts、不删 legacy 文件、不改 KB/后端/admin/xspj。
- **D1 change 前置关系**：本 change 是 `science-inquiry-trace-contract-v2-3-d1-required-experiment` 的前置 3（honey 骨架就绪）。本 change apply 后，D1 change 可落地 page_08 的 `requiredExperimentCount: 1` + validatePage 计数分支。
- **Registry 架构裁决（用户确认，选项 1）**：本骨架只建 honey 模块本地文件，**不接 L2 校验**。honey 自有 registry 作为本地契约文档存在（docs↔src 同步），不接入运行时 validateTraceMark。运行时 trace 走共享 logger，standardPageId + hash 复用 banana 的。page_03 运行时只发 option_a~d 范围的 CHECKBOX_TOGGLE（与共享 validator 兼容）；option_e/f 仅在 honey 本地 registry 文档登记。page_03 的 option_e/f 完整 L2 校验留待 D4 后续抽象 shared registry 层时接续（本 change 在 honey 本地 registry 文件 + design.md 留 TODO）。
- **Affected code/doc files during apply**:
  - 新建 `src/submodules/g7-honey-viscosity-experiment/`（index.tsx、Component.tsx、mapping.ts、types.ts、context/、trace/、pages/、styles/、__tests__/）
  - 新建 `src/shared/services/submission/trace/contracts/field_registry.honey.v2.2.json` + `content_registry.honey.v2.2.json`
  - 新建 `docs/子模块数据上报规范/engineering_contracts/field_registry.honey.v2.2.json` + `content_registry.honey.v2.2.json`（字节同步副本）
  - 修改 `src/submodules/index.js`（导出 honey 定义）
- **不改动**：`src/submodules/registry.ts`、`src/shared/services/submission/trace/contracts.ts`、`src/shared/services/submission/trace/logger.ts`、`src/shared/services/submission/trace/validators/validateTraceMark.ts`、`src/shared/services/submission/trace/__tests__/contracts-sync.test.ts`、banana 任何文件、legacy 任何文件。
- **冲突记录（对照 confirmed-decisions.md）**：
  - **D3（submodule_id 与迁移模式）无冲突**：新建 `g7-honey-viscosity-experiment` Standard 子模块，不在 registry.ts 注册，不删 legacy。
  - **D2（page_03 V2 选项数）部分落地**：honey 本地 field_registry 注册 option_a~f（6 选项）；但运行时 validateTraceMark 仍读 banana registry（只 option_a~d），option_e/f 的运行时校验留待 D4 后续。本 change 在 design.md 记录此部分落地的范围限制。
  - **D4（不抽象 shared trace）无冲突**：honey trace/ 参照 banana 复制 + 改主题绑定，不提取共享层；honey 本地 registry 不接入共享 validator。
  - **D7（page_04 = A1_FLOW V1）无冲突**：page_04 走 A1_FLOW 简单替换，纯阅读页。
  - **D8（page_09/10/11 = D2 V1）无冲突**：三页走 D2 简单替换，radio 单选题。
