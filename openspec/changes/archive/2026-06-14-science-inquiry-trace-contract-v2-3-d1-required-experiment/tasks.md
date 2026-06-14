# Implementation Tasks

> **✅ APPLIED & ARCHIVED (2026-06-14)** — 全部任务已在 commit `204f069`（实施）+ `5aee4e5`（archive）完成。下方 `[ ]` checkbox 保留为 propose 阶段原始状态（未逐个翻 `[x]`，以保留任务文本的可读性）；实际完成证据见 commits + `repo-results/cp.md` + page_08.md `status: approved`。实施审查（code review）结论 APPROVE，无 Critical/Important，详见 design Decision 9。
>
> 测试说明：纯逻辑测试全绿（mapping 12/12、trace-acceptance 4/4）；render/e2e 测试受**预先存在的** vmThreads pool 环境问题（`act production build` / `node:` 解析）阻断，已在基线 b039186 验证非本 change 引入。环境修复属独立 change 范围。

> **apply 前置条件状态（2026-06-14，方案审查后全部满足）**：
> 1. ✅ KB canonical `science-inquiry-13page-trace-contract` v2.3 已合并（commit `3960c59`）。canonical anchor `d1-simulation-only`、content hash `sha256:df665a5c86458dec6bb982119902687812bfe9befd484a4ccbbfa470a63ca1e2`、section lines 289-314 / 2958 bytes。镜像策略 = 方案 A（整合镜像，非字节级），见 design Decision 6 + task 1.2。
> 2. ✅ `00-requirement-brief.md` §12 五项待确认事项已全部决议。
> 3. ✅ honey 子模块骨架（`src/submodules/g7-honey-viscosity-experiment/`）已建立（commits edf0dfe + 69c94c5 + b039186，557/557 测试全绿；三注入点经核实就位）。
> 4. ✅ 方案审查通过（APPROVE-WITH-MINOR-FIXES），2 BLOCKER + 5 MINOR 已修订（见 design Decision 9）。
>
> **三个前置 + 审查全部满足，可进入 apply。** KB v2.3 与 cp propose 技术决策零冲突（参数语义/默认值/落点/blocked 枚举/L2 事件集全部一致）；KB §7/§14 已加 V2 差异闭环条款，利好 honey page_08 confirmation。

## 1. KB v2.3 镜像同步（apply 前置：KB v2.3 合并后）

> ⚠️ **镜像策略 = 方案 A（整合镜像，非字节级）**（design.md Decision 6 裁决，方案审查 BLOCKER-2 决议）。理由：cp 的 `D1_SIMULATION_ONLY.md` 是独立 page_type_contract 文档（frontmatter + 七段：页面族/字段角色/必采 L2 事件/可选 L2 事件/registry 约束/验收模式/实例页），KB v2.3 的 `### D1_SIMULATION_ONLY` 是 §15 下扁平三块子节（适用页面/可选参数/必采事件集），**结构不同源**。强行字节镜像（方案 B）会破坏 cp 文档结构。方案 A 把 KB 子节核心内容**整合**进 cp 对应段落，manifest 标 `summary-with-version`，local_content_hash 单独计算（≠ canonical）。

- [ ] 1.1 读取 KB canonical `D:\myproject\assessment-platform-kb\标准\子模块构建标准\science-inquiry-13page-trace-contract-v2.3.md`（KB commit `3960c59`）的 `### D1_SIMULATION_ONLY` 子节（lines 289-314，2958 bytes，canonical anchor `d1-simulation-only`，canonical content hash `sha256:df665a5c86458dec6bb982119902687812bfe9befd484a4ccbbfa470a63ca1e2`）。提取参数定义核心内容：参数名/类型/默认值/语义、`>0` 时 blocked 校验行为、参数边界四条、运行时落点中立声明、V2 闭环条款。
- [ ] 1.2 [方案 A 整合镜像] 镜像同步到 cp `docs/子模块数据上报规范/page_type_contracts/D1_SIMULATION_ONLY.md`，**整合**而非替换原有七段结构：
  - frontmatter：`version: v2.2` → `v2.3`、`last_verified` 更新为 2026-06-14、`source_refs` 追加 KB v2.3 路径。
  - **保留**既有七段结构（页面族/字段角色/必采 L2 事件/可选 L2 事件/registry 约束/验收模式/实例页）不动。
  - 在"字段角色"段后（或"验收模式"段前）**新增一段「可选参数（v2.3）：`required_experiment_count`」**，整合 KB 子节的参数定义核心（参数名/类型/默认值 0=允许直接跳过语义/`>0` 时 blocked 校验/参数边界四条：不进 payload、不减少 L2 事件、不进 field_registry/rule_config、不改其他 page_type）。
  - 在"V2 差异提示"段（文末）**追加** KB v2.3 的 V2 闭环条款："当某同构模块的 D1 页要求'至少完成 N 次实验才能下一页'（N≥1）时，模块通过声明 `required_experiment_count=N` 合法保留该业务规则；该必填规则差异由本可选参数在标准内闭环，不再判 V2 阻断实施（KB v2.3 §7/§15）。"
  - 在"验收模式"段**追加**一句指向新增的 `page08_must_execute_exp.json` case（与既有 `page08_direct_skip.json` 并存）。
- [ ] 1.3 [方案 A hash 计算] cp 镜像完成后，用 manifest 的 `hash_algorithm`（`heading-section-utf8-lf-v1`）计算 cp 文件新增「可选参数（v2.3）」段的 local_content_hash（定位该段 heading 行至下一同级 heading 前）。**预期 ≠ canonical**（方案 A 结构不同源，不强求字节一致）。manifest 该镜像行 mirror_policy 标 `summary-with-version`，local_anchor 指向 cp 文件新增段的 heading（如 `可选参数v23-required_experiment_count`）。canonical_content_hash 仍记 KB 的 `sha256:df665a5c...`（canonical 侧），local_content_hash 记 cp 侧计算值。

## 2. 文档同步：矩阵 + manifest + page_08 确认包

- [ ] 2.1 更新 `docs/子模块数据上报规范/page-type-event-matrix.md`：D1 行 `SUBMIT_ATTEMPT` 单元格保持 `R`，在脚注区补一条说明——当 `required_experiment_count > 0` 且未达标时 `validation_status='blocked'`，达标或 `=0` 时 `='success'`；不改 D1 行任何 R/O/— 取值，不动其他 page_type 列（design.md Decision 5）。
- [ ] 2.2 [方案 A manifest] 更新 `docs/standard-submodule/standard-sync-manifest.md`：**新增** `trace_contracts_v2_3_canonical` 镜像行，回填 KB manifest 已提供的 canonical 字段——`canonical_path=标准/子模块构建标准/science-inquiry-13page-trace-contract-v2.3.md`、`canonical_anchor=d1-simulation-only`、`canonical_heading='### D1_SIMULATION_ONLY'`、`canonical_commit=3960c59`、`canonical_content_hash=sha256:df665a5c86458dec6bb982119902687812bfe9befd484a4ccbbfa470a63ca1e2`、`canonical_section_range=lines 289-314`、`canonical_section_byte_length=2958`、`mirror_policy=summary-with-version`（**方案 A**：cp 镜像是语义整合而非字节复制，结构不同源）、`verified_by_change_id=2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment`。`local_path=docs/子模块数据上报规范/page_type_contracts/D1_SIMULATION_ONLY.md`、`local_anchor`/`local_content_hash` 在 task 1.3 计算 cp 新增段后回填（预期 ≠ canonical）。**保留**既有 `trace_contracts_v2_2_canonical` 镜像行不动（v2.2 contracts 文件未变，Decision 1 不动 rule_config，v2.2 行仍有效）。
- [ ] 2.3 更新 `docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/page_08.md`：将 `decision_required.user_decision` 的 C 选项落地标记为"已由 KB v2.3 落地"，`acceptance_expectations` 的"[V2 待决策]"占位替换为指向 `page08_must_execute_exp.json` 的明确预期；`user_confirmation_status` 保持 pending 直到代码实施完成。

## 3. honey mapping.ts：声明 page_08 参数（honey 骨架已就绪，注入点确认）

> honey 骨架状态（commit edf0dfe）：`TracePageConfig` 接口**已声明** `requiredExperimentCount?: number` 可选字段（mapping.ts:84，注释点名本 change）；`TRACE_PAGE_CONFIGS` 的 page_08 配置项（mapping.ts:426-440，`legacyPageId='honey_simulation_explore'`、`standardPageId='page_08_simulation_explore'`、`pageType='D1_SIMULATION_ONLY'`、`experimentParams={temperature:'exp_param_temperature'}`）**已就位但未声明** `requiredExperimentCount`（占位默认 0）。本阶段只需在 page_08 配置项加一行。

- [ ] 3.1 [骨架已完成] `TracePageConfig.requiredExperimentCount?: number` 字段已由 honey 骨架 change 声明（mapping.ts:84），本 change 无需重复声明。仅需确认该字段注释指向本 change-id。
- [ ] 3.2 在 honey `TRACE_PAGE_CONFIGS` 的 page_08 配置项（`legacyPageId='honey_simulation_explore'`，mapping.ts:426-440）加一行 `requiredExperimentCount: 1`，替换原占位注释。其他页面（尤其 banana 的 page_08 `banana_browning_simulation_main`）保持不声明该字段（= 默认 0）。
- [ ] 3.3 确认 honey page_08 的 `experimentParams: { temperature: 'exp_param_temperature' }` 已声明（接口契约已核实，骨架就位）；不需改动。

## 4. honey Component.tsx：validatePage D1 分支（honey 骨架已就绪，注入点确认）

> honey 骨架状态（commit edf0dfe）：`validatePage` 的 switch 对 `honey_simulation_explore`（page_08）当前走 `default → buildValidationSuccess()`（Component.tsx:356-357），无 D1 计数。本阶段在 default 分支前插入 `case 'honey_simulation_explore'`。`SIMULATION_EXECUTE_EVENT`/`hasSimulationExecute` 已就位（Component.tsx:100/239-241）。

- [ ] 4.1 在 honey `validatePage` 的 switch 增加 `case 'honey_simulation_explore'` 分支（**在 default 之前**）。读取 `getTracePageConfigByLegacyPageId('honey_simulation_explore')?.requiredExperimentCount`（缺省 0），从 `validationContext.operations` 统计 `EXECUTE_EXP` 事件数（参照 banana `Component.tsx:239-241` 的 `hasSimulationExecute`，但把 `.some` 扩展为 `.filter(op => op.eventType === 'EXECUTE_EXP').length >= requiredExperimentCount`，以便后续 N>1 可配置）。
- [ ] 4.2 当 `requiredExperimentCount > 0` 且 `EXECUTE_EXP` 计数 < 阈值时，返回 `buildValidationFailure('required_fields_missing', '请先完成实验', [])`——**missing 数组留空**（不要复刻 D2 把 EXECUTE_EXP 塞进 missing 的写法；EXECUTE_EXP 是事件不是 field，`mapBlockedMissingFieldsForL2` 会因找不到 fieldId 而 continue 跳过，功能不坏但属语义噪音。D1 页 fieldIds 为空，missing 留空最干净）。达标或阈值为 0 时返回 success（保持骨架 default 行为，design.md Decision 2）。
- [ ] 4.3 确认 honey `handleFrameNext` 的 blocked L2 发射路径（`frameTraceLogger.submitAttempt({ validationStatus: 'blocked', ... })`，参照 banana Component.tsx:565-575）对新 case 生效——`mapBlockedMissingFieldsForL2` 对 D1 页（无 requiredFields、fieldIds 为空）返回空 `missing_fields` 数组（allowedFields 集合为空，所有 missing 被 continue 跳过）。blocked 用现有 `'blocked'` 取值，不新增枚举（design.md Decision 3）。
- [ ] 4.4 确认 page_08 在"未做实验"时点击下一步被 validatePage 失败阻断（机制：AssessmentPageFrame 的下一页按钮**始终可点**，点击后 `handleFrameNext` 调 validatePage，失败时 `setValidationError('请先完成实验')` 显示红字 + 返回 false 阻止导航——**不是按钮 disabled**，新框架不做 disabled）。页面文件 `Page09HoneySimulationExplore.tsx:65` 的 `traceLogger?.executeExp()` 触发 EXECUTE_EXP logOperation 进 context operations（接口契约已核实，无需改页面）。

## 5. acceptance case：新增 page08_must_execute_exp.json

> ⚠️ **Registry 架构约束（honey 骨架 session 裁决 Registry 选项 1）**：运行时 `contracts.ts` 全局绑定 banana 单一 registry，`validateTraceMark.ts:154-162` 的 `CANONICAL_METADATA_LITERALS` 硬编码 banana 7-literal，`assertStartPageMetadataLiterals` 会拒掉任何非 banana hash。因此本 acceptance case 的 `START_PAGE.metadata` **必须复用 banana 的 hash**（即 `page08_direct_skip.json:23-31` 的同一组字面量），**不能用** honey 本地 registry（`field_registry.honey.v2.2.json` / `content_registry.honey.v2.2.json`）的 hash——后者运行时不接入校验。honey 与 banana 共用 standardPageId `page_08_simulation_explore`，banana registry 已覆盖该页。

- [ ] 5.1 新增 `docs/子模块数据上报规范/engineering_contracts/acceptance_cases/page08_must_execute_exp.json`，结构参照 `page08_direct_skip.json`：`page_id=page_08_simulation_explore`、`page_type=D1_SIMULATION_ONLY`、`START_PAGE.metadata` **逐字复用 `page08_direct_skip.json:23-31` 的 banana 7-literal**（`field_registry_version=science-inquiry-field-registry-v2.2` + `field_registry_hash=74dd8696...be64ce` + `content_registry_version=science-inquiry-content-registry-banana-v2.2` + `content_registry_hash=2460fbe2...97d35` + `schema_version=science-inquiry-trace-v2.2` + `rule_config_version=rule-config-v2.2` + `rule_config_hash=c29da898...d5d83`）。
- [ ] 5.2 operationList 覆盖路径：`START_PAGE` → 未做实验 → `SUBMIT_ATTEMPT`（`validation_status='blocked'`，`metadata.missing_fields=[]`，`metadata.submit_trigger='next_button'`）→ `SET_EXP_PARAM(exp_param_temperature)`（带 `param_id`+`param_name`）→ `EXECUTE_EXP`（带 `exp_run_id`，如 `${temperature}C_run`）→ `SUBMIT_ATTEMPT`（`validation_status='success'`，`metadata.missing_fields=[]`）。strategyFlags 含 `MUST_EXECUTE_EXP`（区别于 banana 的 `NO_EXP_DIRECT_NEXT`）。
- [ ] 5.3 验证 banana 的 `page08_direct_skip.json` **未被删除或修改**，其 metadata 仍绑定当前 rule_config_hash（不受本变更影响）。
- [ ] 5.4 确认新 case 不触发 `validateTraceMark` 的 registry 校验失败（page_id `page_08_simulation_explore` 在 banana field_registry 中存在；blocked SUBMIT_ATTEMPT 的 validation_status 在 `VALIDATION_STATUS_SET` 内）。

## 6. 测试：先改既有骨架测试（BLOCKER），再加新测试

> ⚠️ **BLOCKER（apply 前置）**：honey 骨架 change（commit edf0dfe/b039186）在 `__tests__/` 写了**占位测试**，断言"page_08 允许直接跳过"，且注释自承"The D1 change will flip this to blocked"。本 change apply（`requiredExperimentCount: 1` + validatePage 计数分支）后这些断言必然变红。**必须先改既有测试，再加新测试**，否则边加边红。

- [ ] 6.1 [BLOCKER-既有测试] 修改 `src/submodules/g7-honey-viscosity-experiment/__tests__/submission-format.test.ts:228-234`：将 `expect(page08Config?.requiredExperimentCount).toBeUndefined()` 改为 `toBe(1)`，并把测试名从 "page_08 skeleton allows direct skip" 改为反映 must-execute 语义（如 "page_08 declares requiredExperimentCount=1"）。
- [ ] 6.2 [BLOCKER-既有测试] 修改 `src/submodules/g7-honey-viscosity-experiment/__tests__/submission-format.test.ts:236-273`（e2e L2 流水线测试）：原断言 `validation_status).toBe('success')` + `submitSpy).toHaveBeenCalledTimes(1)` 在 page_08 无 EXECUTE_EXP 时会失败。改为"未做实验 → blocked + submitSpy 未调用（toHaveBeenCalledTimes(0)）+ validationError 显示"路径，并新增一条"做完实验 → success + submitSpy 调用"的 e2e（参照 banana Component.tsx:545-670 的 handleFrameNext L2 发射）。
- [ ] 6.3 [BLOCKER-既有测试] 修改 `src/submodules/g7-honey-viscosity-experiment/__tests__/mapping.test.ts:134-143`：将 `toBeUndefined()` 改为 `toBe(1)`（与 6.1 同源）。
- [ ] 6.4 [既有测试-注释] 在 `src/submodules/g7-honey-viscosity-experiment/__tests__/trace-acceptance.test.ts:79-115`（honey D1 page_08 direct-skip validator 兼容性测试）加注释：说明此测试用 banana `page08_direct_skip.json` fixture 验证 banana registry 覆盖 page_08_simulation_explore，**不代表 honey 运行时允许 direct-skip**（honey 的 must-execute 行为由 submission-format.test.ts 覆盖）。该测试**不会断红**（它直接喂 validator，不经过 validatePage），仅加注释澄清语义，不改断言。
- [ ] 6.5 [新测试] honey validatePage 单元测试：`requiredExperimentCount=1` 时未做实验返回失败（blocked）、做 1 次返回 success；缺省/`0` 时未做实验返回 success（默认值兼容）。断言 honey page_08 的 TRACE_PAGE_CONFIGS `pageType` 仍为 `D1_SIMULATION_ONLY`（验证 D6"不减少 L2 事件集"——pageType 不变即事件契约不变）。
- [ ] 6.6 [新测试] honey submission-format 测试覆盖 page_08 blocked + passed 两种 SUBMIT_ATTEMPT 的 MarkObject 格式；断言 `required_experiment_count` **不出现**在 `answerList`/`operationList` payload（spec Scenario: 参数不进入 payload）；断言 blocked/passed 两次 SUBMIT_ATTEMPT 的 operationList 仍含 START_PAGE/SET_EXP_PARAM/EXECUTE_EXP/SUBMIT_ATTEMPT（验证 D6"不减少 D1 必采 L2 事件集"，spec Scenario: 参数不减少事件集）。
- [ ] 6.7 运行 `npm run lint:submission`（提交规范检查）。
- [ ] 6.8 运行 `npm run test:submission-format`（提交格式验证）。
- [ ] 6.9 运行 `npm run test:submission`（完整提交测试套件）。
- [ ] 6.10 运行 `npm test`（全量，确认 banana 现有测试全绿——尤其 `contracts-sync.test.ts`、`page08_direct_skip.json` 相关断言、banana `trace-acceptance.test.ts`）。

## 7. 回传 + 归档

- [ ] 7.1 在 KB 需求包 `需求/2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment/repo-results/cp.md` **追加**（不覆盖）新段落"D1 change apply 完成"：archive path、commit hash、实际完成内容（镜像/矩阵/manifest/mapping/Component/acceptance）、测试结果（557+ 新增测试全绿）、对 KB canonical 的对齐说明、建议主 session 更新的长期知识（标准/区、manifest）。保留既有"honey 骨架完成"段落不动（同一需求包单文件多 change 记录，主 session closeout 时一目了然）。
- [ ] 7.2 将 `docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/page_08.md` 的 `user_confirmation_status` 从 `pending` 改为 `approved`（D1 参数已落地，V2 差异已由 v2.3 §15 闭环）；`revision_history` 追加一条本 change-id 的落地记录。
- [ ] 7.3 运行 `/opsx:archive` 归档本 change（commit hash 记录后）。
- [ ] 7.4 对照 `repo-cp.md` §9 行为级验收标准 + confirmed-decisions D1/D5/D6 逐项 mini-checklist 确认：
  - (a) [D1] 参数默认 0、banana page_08 不声明 requiredExperimentCount、banana 测试全绿
  - (b) [D1] 参数不进 field_registry（落 TracePageConfig）、不进 rule_config（hash 不变）
  - (c) [D5] 无 backend/admin/xspj 文件改动；参数不进 MarkObject payload（task 6.6 断言）
  - (d) [D6] D1 pageType 不变、L2 必采事件集不变（task 6.5/6.6 断言）；A1_FLOW 事件契约不受影响
  - (e) cp 镜像与 KB canonical v2.3 语义一致（方案 A 整合镜像，非字节级）
  - (f) manifest 记录 v2.3 + hash + verified change-id
  - (g) honey page_08 blocked/passed 行为正确（task 6.5/6.6）
  - (h) 新增 acceptance case 覆盖 must-execute 路径（task 5）
  - (i) 三命令通过（task 6.7/6.8/6.9）+ npm test 全绿（task 6.10）

## 验证命令（必须全部通过，见 AGENTS.md）

```bash
npm run lint:submission
npm run test:submission-format
npm run test:submission
npm test
```
