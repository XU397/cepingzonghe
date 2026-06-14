## Why

`science-inquiry-13page-trace-contract` 的 D1_SIMULATION_ONLY page_type_contract 当前条款是"无必填字段，允许不做实验直接下一页"，banana golden reference 的 `page08_direct_skip.json` 即直接跳过验收 case。但蜂蜜黏度科学探究模块（`g7-honey-viscosity-experiment`）的 page_08 在 legacy（`src/modules/grade-7-tracking/pages/Page10_Experiment.jsx:139,254`）要求"至少完成 1 次实验才能下一页"。按 v2.2 标准 §7，必填规则变化属 V2 结构差异。用户单页确认（2026-06-14 决策 C）选择**升级 KB canonical 标准新增可选参数**而非保留 honey 私有逻辑或放弃 legacy 业务规则。本提案给 D1 契约增加一个向后兼容的可选配置参数 `required_experiment_count`（默认 0），让 honey 的 page_08 合法保留"至少做 1 次实验"规则，同时 banana 和所有已上线模块行为不变。

本提案只处理 cp 仓库职责（D1 契约镜像同步、参数落点、honey page_08 校验、acceptance case、矩阵措辞），不替 KB/其他仓库做设计。KB canonical `science-inquiry-13page-trace-contract` 的 v2.2→v2.3 升级是 canonical 标准变更，由 KB 主 session 在 closeout 或独立 KB 维护任务中处理（confirmed-decisions.md D5）。

### Source links

- [需求简报 00-requirement-brief.md](D:/myproject/assessment-platform-kb/需求/2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment/00-requirement-brief.md)
- [cp 需求输入 repo-cp.md](D:/myproject/assessment-platform-kb/需求/2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment/repo-cp.md)
- [已确认决策台账 confirmed-decisions.md](D:/myproject/assessment-platform-kb/需求/2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment/confirmed-decisions.md)
- [page_08 page_instance_confirmation](D:/myproject/cp/docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/page_08.md)
- [当前 D1_SIMULATION_ONLY 契约](D:/myproject/cp/docs/子模块数据上报规范/page_type_contracts/D1_SIMULATION_ONLY.md)

## What Changes

- **D1 契约新增可选参数语义（镜像同步）**：cp 镜像 `docs/子模块数据上报规范/page_type_contracts/D1_SIMULATION_ONLY.md` 同步 KB canonical v2.3 的 `required_experiment_count` 参数定义（默认 0 = 允许无实验直接下一页，向后兼容；模块可声明 ≥1 强制累积最小实验执行次数）。
- **参数落点 = `TracePageConfig`（mapping.ts），不进 `rule_config.v2.2.json`**：给 `TracePageConfig` 增加可选字段 `requiredExperimentCount?: number`（缺省 = 0）。**不**修改 `rule_config.v2.2.json` schema、版本或 hash——该文件的 hash 是 START_PAGE registry literal，牵动全部 acceptance case，改动与"banana 行为/测试不变"冲突（详见 design.md Decision 1）。
- **honey page_08 校验逻辑**：honey `Component.tsx` 的 `validatePage` 对 D1 页（page_08）检查 `EXECUTE_EXP` 累积计数 ≥ `requiredExperimentCount`，未达标时返回 blocked（SUBMIT_ATTEMPT `validation_status: 'blocked'`）。计数来源 = operations 快照中的 `EXECUTE_EXP` 事件数，参照 banana `validatePage` 对 D2 页的 `hasSimulationExecute` 模式扩展。
- **banana D1 行为不变（默认值兼容验证）**：banana `mapping.ts` 的 page_08 `TracePageConfig` 不显式声明 `requiredExperimentCount`（= 默认 0），`validatePage` 对 page_08 仍走 default 分支返回 success，`page08_direct_skip.json` 测试保持通过。
- **新增 acceptance case `page08_must_execute_exp.json`**：覆盖 honey 的"未做实验 → blocked → 执行实验 → passed"路径，与 banana `page08_direct_skip.json` 并存（不删除/失效后者）。
- **page-type-event-matrix D1 SUBMIT_ATTEMPT 措辞更新**：补充 `required_experiment_count > 0` 时 blocked 场景说明，不改变 D1 行的任何 R/O/— 取值。
- **standard-sync-manifest 记录 v2.3 同步**：更新 manifest 的 trace_contract_version 镜像元数据（canonical path/anchor/hash/验证时间/verified change-id），与 KB v2.3 合并挂钩（apply 前置）。
- **不改动**：D1/D2 L2 事件集（confirmed-decisions.md D6）、其他 page_type_contract（A1/B1/B2/B3/C1/D2/E1）、rule_config.v2.2.json、field_registry、后端/admin/xspj-service（confirmed-decisions.md D5）。

## Capabilities

### New Capabilities

无。本提案是对既有 `science-inquiry-13page-trace-contract` 的能力扩展（给 D1 契约加可选参数），不引入新能力。

### Modified Capabilities

- `science-inquiry-13page-trace-contract`: D1_SIMULATION_ONLY page_type_contract 新增可选配置参数 `required_experiment_count`（默认 0，向后兼容）。新增"模块可声明 D1 页提交前必须累积的最小实验执行次数"的契约要求，并约束该参数只影响提交前校验层、不进入 MarkObject payload、不减少 L2 事件采集。

## Impact

- **本仓库职责边界**：只镜像同步 D1 契约 + 配置 honey 参数 + 实现 validatePage + 新增 acceptance case + 更新矩阵措辞 + 更新 manifest。KB canonical v2.3 文件修订由 KB 主 session 处理（confirmed-decisions.md D5）。
- **跨库实施顺序判断（见 00-requirement-brief.md §8 + repo-cp.md §5）**：
  - **propose 阶段：可并行**——本 proposal 内容依赖"将给 D1 新增可选参数"这一需求事实，不依赖 v2.3 最终措辞。本仓 propose 现已先行。
  - **apply 阶段：必须优先 KB v2.3 合并**——cp apply 前必须等 KB canonical v2.3 合并 + `00-requirement-brief.md` §12 待确认事项决议（参数名/默认值/存放位置；KB 侧修订人）。否则 cp 镜像的 D1 contract 与 KB canonical 版本不一致。
  - **并行无依赖项**：蜂蜜模块其余 12 页（11 V1 + page_03 V2-A）在独立 cp opsx change `honey-viscosity-isomorphic-submodule` 中先行实施，不依赖本需求落地；只有 page_08 依赖本需求。
- **Affected code/doc files during apply**:
  - `docs/子模块数据上报规范/page_type_contracts/D1_SIMULATION_ONLY.md`（镜像 v2.3）
  - `docs/子模块数据上报规范/page-type-event-matrix.md`（D1 SUBMIT_ATTEMPT 措辞脚注）
  - `docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page08_must_execute_exp.json`（新增）
  - `docs/standard-submodule/standard-sync-manifest.md`（v2.3 镜像行登记）
  - `docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/page_08.md`（decision_required 落地标记）
  - `src/submodules/g7-honey-viscosity-experiment/mapping.ts`（`requiredExperimentCount: 1`）
  - `src/submodules/g7-honey-viscosity-experiment/Component.tsx`（validatePage D1 分支）
  - `src/shared/services/submission/submoduleAdapter`（`TracePageConfig` 类型扩展，若 `TracePageConfig` 类型由 shared 层定义）或 banana/honey mapping 本地类型
  - 相关 `__tests__/`（acceptance/format/lint）
- **Current code facts（决策依据，见 design.md）**:
  - banana `Component.tsx:230-353` 的 `validatePage` 对 D1 页（`banana_browning_simulation_main`）走 `default` 分支返回 success（允许直接跳过）；对 D2 页通过 `hasSimulationExecute` 扫描 operations 检查 `EXECUTE_EXP` 至少 1 次——这是 honey D1 校验的直接参照模式。
  - `mapping.ts:51-62` 的 `TracePageConfig` 携带页面级规则（`requiredFields`/`experimentParams`/`questions`），是模块本地配置，不在 registry hash bond 中。
  - `rule_config.v2.2.json` 的 `ruleConfigHash` 是 START_PAGE metadata 的 7-literal registry bond 之一（`validateTraceMark.ts:154-162`），`contracts-sync.test.ts` 强制 docs↔src 字节级同步且 fixture metadata 绑定该 hash——改动它牵动全部 acceptance case 的 metadata。
- **冲突记录（对照 confirmed-decisions.md）**：
  - **D1（参数语义）无冲突**：本提案遵守 `required_experiment_count` 默认 0 = banana 现行"允许直接跳过"、向后兼容、不进 field_registry。参数名/默认值已由用户确认（待确认问题回复 2026-06-14：同意 `required_experiment_count`、同意默认 0）。
  - **D5（不改后端/admin/xspj）无冲突**：本参数是前端提交前校验参数，不进 MarkObject payload，后端不感知。
  - **D6（不减少 L2 事件）无冲突**：本提案只改提交前校验层，不改 D1/A1 L2 事件集，blocked 的 `validation_status` 已存在于 `validateTraceMark.ts:26` 的 `VALIDATION_STATUS_SET`。
  - **存放位置 vs §12 待确认**：repo-cp.md §8 把存放位置列为"propose 阶段自行判断"问题；本提案据代码事实决定落 `TracePageConfig`（不进 rule_config），理由见 design.md Decision 1。此为对 repo-cp.md §8 的回答，不是偏离 confirmed-decisions（confirmed-decisions 仅"不进 field_registry"，未强制 rule_config）。
