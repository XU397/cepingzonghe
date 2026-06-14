Source links:
- `D:\myproject\assessment-platform-kb\需求\2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment\00-requirement-brief.md`
- `D:\myproject\assessment-platform-kb\需求\2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment\confirmed-decisions.md`
- `D:\myproject\cp\docs\standard-submodule\page-confirmations\g7-honey-viscosity-experiment\` (page_01~page_13.md + README.md + migration-framework-contract.md)
- `D:\myproject\cp\src\submodules\g8-banana-browning-experiment\` (banana golden reference)
- `D:\myproject\cp\src\modules\grade-7-tracking\` (legacy source)
- `D:\myproject\cp\openspec\changes\science-inquiry-trace-contract-v2-3-d1-required-experiment\proposal.md` (D1 change 接口契约)

## 1. Mapping 与类型骨架

- [x] 1.1 新建 `src/submodules/g7-honey-viscosity-experiment/mapping.ts`：PageId（14 项）、NavigationMode、PageConfig、TracePageType、TraceLifecycleMode、TraceQuestionBinding、TracePageConfig（含 `requiredExperimentCount?: number` 可选字段）、PAGE_DESC_MAP、PAGE_QUESTIONS、QUESTION_CODE_MAP、ANSWER_KEY_TO_QUESTION、QUESTION_TEXT_MAP、QUESTION_OPTIONS_MAP、PAGE_CONFIGS（14 项）、TRACE_PAGE_CONFIGS（13 项，standardPageId 复用 banana）、SUBMODULE_MAPPING_CONFIG、helper 函数（参照 banana mapping.ts）。
- [x] 1.2 新建 `src/submodules/g7-honey-viscosity-experiment/types.ts`：AnswerDraft（submoduleId='g7-honey-viscosity-experiment', totalPages=14）、AnswerEntry、OperationLog、FlowContextData、MarkObject、PageNumberMapping、重导出 SubmoduleDefinition/SubmoduleProps（参照 banana types.ts）。
- [x] 1.3 新建 `src/submodules/g7-honey-viscosity-experiment/index.tsx`：g7HoneyViscosityExperimentSubmodule（submoduleId/displayName/version/Component/getInitialPage/getTotalSteps/getNavigationMode/getDefaultTimers，参照 banana index.tsx）。

## 2. Context 与 trace 基础设施

- [x] 2.1 新建 `src/submodules/g7-honey-viscosity-experiment/context/G7HoneyViscosityContext.tsx`：G7HoneyViscosityProvider + useG7HoneyViscosityContext（currentPageId/answerDraft/operations/logOperation/collectAnswer/clearOperations/navigateToPage/setFlowContext/setValidationError/registerTraceCollectorFlush/flushTraceCollectors/getOperationsSnapshot/getPagePrefix，参照 G8BananaBrowningContext.tsx）。
- [x] 2.2 新建 `src/submodules/g7-honey-viscosity-experiment/trace/fieldBindings.ts`：HONEY_TEXT_FIELD_BY_ANSWER_KEY（honey answer key → field_id）+ HONEY_QUESTION_BY_ANSWER_KEY（Q5/Q6/Q7 binding）+ optionIdFromOptionLabel。
- [x] 2.3 新建 `src/submodules/g7-honey-viscosity-experiment/trace/pageStartMetadata.ts`：ViewportState + getViewportState + buildPage02StartMetadata（honey 各页 metadata builder）。
- [x] 2.4 新建 `src/submodules/g7-honey-viscosity-experiment/trace/useHoneyTraceLogger.ts`：参照 useBananaTraceLogger（导入 honey context + honey mapping，createPageTraceLogger + validateTraceMark 重导出）。
- [x] 2.5 新建 `src/submodules/g7-honey-viscosity-experiment/trace/useHoneyPageIdle.ts`：参照 useBananaPageIdle（createPageIdleCollector + visibility/focus 监听）。
- [x] 2.6 新建 `src/submodules/g7-honey-viscosity-experiment/trace/useContentActivationTrace.ts`：参照 banana（content activation hover/touch 阈值）。
- [x] 2.7 新建 `src/submodules/g7-honey-viscosity-experiment/trace/useTracePageStart.ts`：参照 useTracePageStart（接 honey context/logger/idle，moduleName='7年级蜂蜜黏度科学探究'）。

## 3. Component.tsx

- [x] 3.1 新建 `src/submodules/g7-honey-viscosity-experiment/Component.tsx`：G7HoneyViscosityExperiment（顶层 Provider+Suspense）+ G7HoneyViscosityFrame（唯一 AssessmentPageFrame，timerScope='module.g7-honey-viscosity-experiment.task'）+ PageRouter（14 case lazy import）+ validatePage（switch，page_08 走 default success，**不加 D1 计数**）+ handleFrameNext（validate→submit→clearOps→navigate，L2 trace 页走 SUBMIT_ATTEMPT 标准事件）+ goToNextPage（最后一页 onComplete）+ buildSubmissionMark + submissionConfig（参照 banana Component.tsx）。

## 4. 14 页页面组件 + 样式

- [x] 4.1 新建 `pages/Page01Notice.tsx`（intro_notice，hidden，注意事项倒计时，参照 banana Page01Notice）+ styles/Page01Notice.module.css。
- [x] 4.2 新建 `pages/Page02HoneyIntro.tsx`（page_01_intro A1_FLOW，蜂蜜的奥秘背景，参照 banana Page02）+ styles。
- [x] 4.3 新建 `pages/Page03HoneyQuestion.tsx`（page_02 B1_TEXT_SINGLE，提出问题，9 对话气泡 + textarea，collectAnswer Q1_科学问题）+ styles。
- [x] 4.4 新建 `pages/Page04HoneyFactorSelection.tsx`（page_03 C1_INFO_SELECTION，资料阅读，5 资料卡 modal + 6 选项 checkbox，collectAnswer Q2_影响因素；运行时只发 option_a~d 范围 CHECKBOX_TOGGLE，option_e/f 留 TODO）+ styles。
- [x] 4.5 新建 `pages/Page05HoneyHypothesis.tsx`（page_04 A1_FLOW，假设陈述纯阅读页 D7 V1，参照 banana Page05）+ styles。
- [x] 4.6 新建 `pages/Page06HoneyDesign.tsx`（page_05 B2_TEXT_MULTI_PARALLEL，方案设计 3 并行框，collectAnswer Q3a/b/c）+ styles。
- [x] 4.7 新建 `pages/Page07HoneyEvaluation.tsx`（page_06 B3_TEXT_MATRIX_EVALUATION，方案评估 3 方法×2，collectAnswer Q4a~f）+ styles。
- [x] 4.8 新建 `pages/Page08HoneyExperimentIntro.tsx`（page_07 A1_FLOW，开启探索之旅过渡）+ styles。
- [x] 4.9 新建 `pages/Page09HoneySimulationExplore.tsx`（page_08 D1_SIMULATION_ONLY，模拟实验骨架，温度调节+4量筒+calculateFallTime，EXECUTE_EXP logOperation；**不加"至少完成1次实验"校验**）+ styles。
- [x] 4.10 新建 `pages/Page10HoneyAnalysis1.tsx`（page_09 D2，实验分析1，4 选项 radio，collectAnswer Q5）+ styles。
- [x] 4.11 新建 `pages/Page11HoneyAnalysis2.tsx`（page_10 D2，实验分析2，5 选项 radio，collectAnswer Q6）+ styles。
- [x] 4.12 新建 `pages/Page12HoneyAnalysis3.tsx`（page_11 D2，实验分析3，4 选项 radio，collectAnswer Q7）+ styles。
- [x] 4.13 新建 `pages/Page13HoneySolution.tsx`（page_12 E1_CHART_PLAN_DECISION，方案选择，折线图+动态表+理由+最佳方案，collectAnswer Q8）+ styles。
- [x] 4.14 新建 `pages/Page14HoneyTaskCompletion.tsx`（page_13 A1_FLOW，任务完成边界）+ styles。
- [x] 4.15 新建 `components/HoneySimulationPanel.tsx`（page_08 模拟实验面板，端口 calculateFallTime，参照 banana SimulationPanel）+ components 样式（如需）。

## 5. honey 本地 registry（契约文档）

- [x] 5.1 新建 `src/shared/services/submission/trace/contracts/field_registry.honey.v2.2.json`：参照 banana field_registry，page_03 options 加 option_e/f（6 个），page_06 method_slots 加 honey display_name，page_12 param_slots 加 honey display_name，page_08~11 exp_param_temperature。
- [x] 5.2 新建 `src/shared/services/submission/trace/contracts/content_registry.honey.v2.2.json`：honey content_blocks（5 资料卡 + 9 对话气泡 + 实验说明等）。
- [x] 5.3 新建 `docs/子模块数据上报规范/engineering_contracts/field_registry.honey.v2.2.json`（字节同步副本）。
- [x] 5.4 新建 `docs/子模块数据上报规范/engineering_contracts/content_registry.honey.v2.2.json`（字节同步副本）。

## 6. 导出更新

- [x] 6.1 修改 `src/submodules/index.js`：导出 honey 定义（仅 export，**不**改 registry.ts，D3）。

## 7. 测试

- [x] 7.1 新建 `__tests__/setupTests.js`（参照 banana）。
- [x] 7.2 新建 `__tests__/mapping.test.ts`：honey mapping 合规（PAGE_CONFIGS 14、TRACE_PAGE_CONFIGS 13、QUESTION_CODE_MAP、TracePageConfig 含 requiredExperimentCount 字段、page_08 不写 requiredExperimentCount 值）。
- [x] 7.3 新建 `__tests__/submission-format.test.ts`：honey 提交格式（buildMark 结构、operationList 编码、answerList）。
- [x] 7.4 新建 `__tests__/trace-acceptance.test.ts`：honey V1 页面路径过 validateTraceMark（复用 banana acceptance fixtures 同构路径）。
- [x] 7.5 新建 `__tests__/trace-config.test.ts`：honey trace 配置 + honey docs↔src registry 字节同步（honey 自有 pair）。
- [x] 7.6 新建 `__tests__/trace-hooks.test.tsx`：honey trace hooks。
- [x] 7.7 新建 `__tests__/trace-page-events.test.tsx`：honey 页面事件。

## 8. 验证

- [x] 8.1 运行 `npm run lint:submission`，全绿。
- [x] 8.2 运行 `npm run test:submission-format`，全绿。
- [x] 8.3 运行 `npm run test:submission`，全绿（含 banana 所有测试 + contracts-sync 香蕉对）。
- [x] 8.4 运行 `npm test`，全绿（含 honey __tests__）。
- [x] 8.5 确认 page_08 骨架：validatePage default success、EXECUTE_EXP 能 logOperation、TracePageConfig 有 requiredExperimentCount 可选字段、page_08 配置不写 requiredExperimentCount 值。

## 9. Archive 与回传

- [x] 9.1 `npx openspec archive honey-viscosity-isomorphic-submodule`。
- [x] 9.2 写回传 `D:\myproject\assessment-platform-kb\需求\2026-06-14-science-inquiry-trace-contract-v2-3-d1-required-experiment\repo-results\cp.md`：声明 honey 骨架已建立 + commit hash + TracePageConfig 已加 requiredExperimentCount 可选字段 + page_08 骨架就绪 + D1 change 前置 3 已满足。
