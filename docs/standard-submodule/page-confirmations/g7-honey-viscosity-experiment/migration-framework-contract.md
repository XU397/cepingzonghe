---
title: honey-viscosity 框架职责剥离契约（legacy → 标准子模块迁移）
type: migration-contract
status: pending-user-confirmation
user_confirmation_status: pending
blocks_implementation: true
last_verified: 2026-06-14
module_id: g7-honey-viscosity-experiment
construction_mode: standard-submodule-rebuild-from-legacy
legacy_source_module: grade-7-tracking
applies_to: 13 trace pages + intro_notice
revision_history:
  - { date: 2026-06-14, change: "外部审查 P0-2：补充 user_confirmation_status 阻断字段；审查 P2-6：§8 checklist 补全 onComplete 残留/getFlowContext/collectAnswer N/A/hash bond 校验命令" }
---

> **实施阻断声明**：本契约 `user_confirmation_status: pending`。与 13 页 page_instance_confirmation 一样，未经用户确认（approve）不得作为实施约束生效，也不得进入代码实现。确认后改为 `approved` 并记录 confirmed_at。

# 框架职责剥离契约

> **本文件是模块级迁移工程契约**，不是 page_type_contract（类型级，已有 8 份），也不是 page_instance_confirmation（页面级，已有 13 份）。它约束"如何把 legacy 页面转换成标准页面组件"，防止双框架冲突。
>
> **适用范围**：`g7-honey-viscosity-experiment` 全部 13 trace 页 + intro_notice。每页迁移时必须逐项核对本文的剥离清单。
>
> **⚠️ 已通用化为 KB canonical 标准**：本文 §2 的 12 项剥离清单已被 KB canonical `submodule-implementation-process-v1.0` §5 通用化为标准条目（适用于所有迁移场景，不再仅限 honey）。本文保留为 honey 实例。新迁移项目应直接参照 KB canonical §5，本文仅作参考。

## 1. 问题根源：两套架构的框架职责划分根本不同

### 1.1 legacy 架构（`grade-7-tracking`）：框架职责"下沉"到页面

```
legacy 页面（如 Page03_Question.jsx）
├── 自己渲染 <PageLayout>（= AssessmentPageFrame 的薄封装，设 hideNextButton）
├── 自己渲染 footer + 自己的"下一页"按钮（样式/文案/位置页面自定）
├── 自己调 handleNextClick → buildMarkObject → submitPageData
├── 自己处理校验（如 trim().length === 0 → alert）
└── 自己 navigateToPage(N)
```

每个 legacy 页面是一个"完整的微应用"，自带布局、按钮、提交、校验、导航。框架外壳（PageLayout/AssessmentPageFrame）只提供导航栏和计时器，nextButton 被强制隐藏（`hideNextButton`）。

代码事实：`src/modules/grade-7-tracking/components/layout/PageLayout.jsx:51` 设 `hideNextButton`，所以框架的"下一页"按钮不显示，每页自己画 footer button。

### 1.2 标准子模块架构（banana golden reference）：框架职责"上提"到 Component

```
Component.tsx（G8BananaBrowningFrame）
├── 渲染唯一一个 <AssessmentPageFrame>（带 nextButton、onNext=handleFrameNext）
│     ├── 框架的"下一步"按钮始终存在（非 hidden 页）
│     ├── onNext = handleFrameNext：validatePage → submit → clearOperations → goToNextPage
│     ├── submission config：buildMark / lifecycleMode / traceValidator
│     └── 计时器 / 导航栏 / 错误提示栏（footerSlot）
└── children = <PageRouter>（页面只渲染内容）
      └── Page03BananaMystery.tsx：只有对话气泡 + textarea + collectAnswer
            ❌ 不渲染按钮  ❌ 不调提交  ❌ 不调 navigateToPage  ❌ 不写校验逻辑
```

页面是"纯内容组件"，所有框架职责由 Component.tsx 统一承载。

代码事实：`src/submodules/g8-banana-browning-experiment/Component.tsx:686-714` 唯一 AssessmentPageFrame，`handleFrameNext`（545-670）统一 validate+submit+navigate；页面组件如 `Page03BananaMystery.tsx` 只调 `collectAnswer` 更新 context。

### 1.3 直接复制 legacy JSX 的后果（双框架冲突）

若迁移时只复制 legacy 页面 JSX，会出现：

| 冲突点 | legacy 页面自带 | 标准框架也提供 | 后果 |
|--------|----------------|---------------|------|
| 下一页按钮 | 页面 footer 自带 `<button>下一页</button>` | Component 框架自带 nextButton | 两个下一页按钮同时出现 |
| 提交逻辑 | 页面 `handleNextClick` → `buildMarkObject` → `submitPageData` | Component `handleFrameNext` → `buildSubmissionMark` → `submit` | 双重提交 / 提交路径分裂 |
| 页面导航 | 页面 `navigateToPage(N)` | Component `goToNextPage()`（基于 PAGE_CONFIGS） | 导航不同步 / 跳错页 |
| 校验 | 页面内联 `if (trim().length===0) alert(...)` | Component `validatePage()` + `setValidationError` | 校验重复或冲突，alert vs 框架错误栏 |
| 操作日志 | 页面 `logOperation({action:'文本域输入'})`（legacy 动作名） | trace collectors → L2 标准事件 | legacy 动作名混入 operationList，不过 schema 校验 |
| 计时器 | 页面 `startTaskTimer()` | Component 通过 `timerScope` 自动管理 | 计时器重复启动或失控 |
| 布局外壳 | 页面包 `<PageLayout>` | Component 包 `<AssessmentPageFrame>` | 布局嵌套两层 / 样式错乱 |
| **完成边界** | legacy 页面（如 Page14_Solution）调 `userContext.getFlowContext().onComplete()` 直接触发 Flow 完成 | Component `goToNextPage()` 在最后一页统一调 `flowContext.onComplete()` | 完成边界双重触发 / Flow 提前结束 / progress 状态错乱 |
| **context 状态源** | legacy 页面同时访问 `useTrackingContext()` 和 `userContext` 两个状态源 | 唯一的子模块 Provider Context（如 HoneyViscosityProvider） | 状态双源 / 答案丢失 / 提交时取到旧值 |

## 2. 框架职责剥离清单（每页迁移必做的转换）

**每页迁移时必须按下表逐项转换。该清单是迁移工程契约，违反任一项都会导致双框架冲突。**

| # | 职责 | legacy 页面做法 | 标准子模块做法 | 迁移动作 |
|---|------|----------------|---------------|---------|
| 1 | 布局外壳 | 页面包 `<PageLayout showNavigation showTimer>` | Component 唯一 `<AssessmentPageFrame>` | **删除**页面内 `<PageLayout>` 包裹，页面根元素改为纯内容容器 |
| 2 | 下一页按钮 | 页面 footer 自带 `<button onClick={handleNextClick}>下一页</button>` | Component 框架自带 nextButton（onNext=handleFrameNext） | **删除**页面内 footer + button（包括"提交中..."/disabled 文案逻辑） |
| 3 | 提交触发 | 页面 `handleNextClick` → `buildMarkObject(desc)` → `submitPageData(mark)` | Component `handleFrameNext` 统一 validate → submit → clearOperations → goToNextPage | **删除**页面提交逻辑；页面改为通过 `collectAnswer` 把答案写入 context，提交由框架统一执行 |
| 4 | 导航 | 页面 `navigateToPage(N)`（硬编码下一页号） | Component `goToNextPage()`（基于 PAGE_CONFIGS 顺序） | **删除**页面所有 `navigateToPage` 调用 |
| 5 | 校验 | 页面内联 `if (value.trim().length===0) { alert(...); return; }` | Component `validatePage(pageId, answers)` 的 switch case | **删除**页面内联校验；在 Component 的 `validatePage` 函数里为该 pageId 添加 case（用 honey 的 answer key） |
| 6 | 操作日志 | `logOperation({action:'文本域输入', target:'实验想法输入框1', value:...})`（legacy 中文动作名） | trace collectors（`createTextEventCollector` 等）→ L2 标准事件（TEXT_FOCUS/CHANGE/BLUR 等） | **替换**为对应 page_type 的 trace collector；禁止保留 legacy 动作名（会被 validateTraceMark 的 LEGACY_EVENT_TYPES 黑名单拒绝） |
| 7 | 答案收集 | `buildMarkObject({answerList:[{targetElement:'question_input', value:text}]})` | `collectAnswer({targetElement:'Q1_科学问题', value:text})` 更新 context；Component 的 `buildAnswerList` 走 SUBMODULE_MAPPING_CONFIG | **替换**为 collectAnswer；answer key 对齐 mapping.ts 的 QUESTION_CODE_MAP |
| 8 | 计时器启动 | 页面 `startTaskTimer()`（如 Page02_Intro mount 时） | Component 通过 AssessmentPageFrame 的 `timerScope="module.<id>.task"` 自动管理 | **删除**页面 `startTaskTimer` 调用 |
| 9 | 页面进入/退出日志 | `useEffect` 手动 `logOperation({action:'page_enter'})` / `page_exit` | L2 页：Component 框架的 trace START_PAGE + PAGE_IDLE collector；legacy 页：框架 `autoRecordLifecycle` | **删除**页面手动生命周期日志；L2 事件由 Component 的 traceLogger 统一发射 |
| 10 | CSS 框架样式 | 含 `.pageContainer / .footer / .btnPrimary / .header / .badge` 等布局样式 | 框架样式由 AssessmentPageFrame 提供；页面只保留内容区样式 | **剥离**布局/footer/button 样式；只保留内容区（标题/卡片/输入控件）样式 |
| 11 | 数据提交格式 | legacy answerList 直拼 `targetElement` 字符串 | 标准 `buildAnswerList` 走 `collectAnswers(config, answers, SUBMODULE_MAPPING_CONFIG)` | answer key 必须在 mapping.ts 的 `PAGE_QUESTIONS` / `ANSWER_KEY_TO_QUESTION` 注册 |
| 12 | header badge（页码角标） | 页面内 `<div className={badge}>N</div>` 显示题号 | 框架 LeftStepperNav 显示进度；页码角标作为内容元素保留与否取决于页面设计 | **可选保留**作为内容装饰；不作为导航/进度真相源（真相源是框架 stepper） |

## 3. legacy TrackingContext API → 标准子模块替代品映射

legacy 页面通过 `useTrackingContext()` 拿到的方法，在标准子模块里都有对应替代。迁移时按下表替换：

| legacy `useTrackingContext()` 方法 | 标准子模块替代（banana Context API） | 用途 | 备注 |
|------------------------------------|-------------------------------------|------|------|
| `logOperation({action, target, value})` | trace collectors + `registerTraceCollectorFlush` | 操作日志 | legacy 动作名（如 `'文本域输入'`）必须换成 L2 标准事件 |
| `collectAnswer({targetElement, value})` | `collectAnswer({targetElement, value})`（banana Context 同名） | 答案收集 | API 相同，但 targetElement 必须用 honey mapping.ts 注册的 answer key |
| `buildMarkObject(pageNum, desc, {answerList})` + `submitPageData(mark)` | Component `buildSubmissionMark()` + 框架 `submit()` | 提交 | 页面不直接调；由 Component handleFrameNext 统一执行 |
| `navigateToPage(N)` | Component `goToNextPage()`（页面不直接调） | 导航 | 页面删除此调用 |
| `clearOperations()` | Component `handleFrameNext` 内自动调 | 清空操作 | 页面不直接调 |
| `session.currentPage` | Context `currentPageId` | 当前页 | 用于页面内部条件渲染（如显示当前题号） |
| `startTaskTimer()` | 框架 `timerScope` 自动管理 | 计时器启动 | 页面删除此调用 |
| `setValidationError(msg)` | Context `setValidationError(msg)`（banana Context 同名） | 校验错误显示 | API 相同，框架 footerSlot 会显示 |
| `userContext.getFlowContext()` | Component 从 props `flowContext` 取 | Flow 上下文 | 页面不直接访问；由 Component 注入 trace |
| `answers`（已收集答案） | Context `answerDraft.pageAnswers[currentPageId]` | 已收集答案 | 用于恢复输入框值（如返回该页时） |

## 4. Component.tsx 必须承载的模块级逻辑（非页面级）

以下逻辑迁移后**不在任何单页**，而在新建模块的 `Component.tsx`（参照 banana Component.tsx 结构）。这是"上提"的核心：

| Component.tsx 职责 | banana 参考位置 | honey 实施要点 |
|--------------------|----------------|---------------|
| 唯一 `<AssessmentPageFrame>` 渲染 | Component.tsx:686-714 | timerScope = `module.g7-honey-viscosity-experiment.task`；navTitle/showTimer 按 navigationMode |
| `<PageRouter>` switch（currentPageId → 页面组件） | Component.tsx:48-83 | 14 个 case（intro_notice + 13 trace 页），lazy import |
| `validatePage(pageId, answers)` switch | Component.tsx:230-354 | 为每个有必填校验的页加 case，用 honey answer key（如 `Q1_科学问题`、`Q3a_想法1`...）。**page_08 的"至少完成 1 次实验"校验**保持 legacy 行为（经 Q7 确认） |
| `handleFrameNext`（validate → submit → clearOps → navigate） | Component.tsx:545-670 | L2 trace 页走 SUBMIT_ATTEMPT 标准事件；onNext 接给 AssessmentPageFrame |
| `buildSubmissionMark`（pageNumber/pageDesc/operationList/answerList） | Component.tsx:472-494 | pageNumber 用 encodeCompositePageNum(stepIndex, subPageNum) |
| `buildAnswerList`（走 SUBMODULE_MAPPING_CONFIG） | Component.tsx:466-470 | collectAnswersFromConfig(currentPageId, answers, SUBMODULE_MAPPING_CONFIG) |
| `submissionConfig`（buildMark/lifecycleMode/traceValidator） | Component.tsx:496-528 | isL2TracePage → lifecycleMode='l2-trace'，traceValidator=validateTraceMark |
| `goToNextPage`（基于 PAGE_CONFIGS 顺序 + onComplete） | Component.tsx:530-543 | 最后一页调 flowContext.onComplete() |
| traceLogger 接线（useBananaTraceLogger 等价物） | Component.tsx:412-416 | honey 版 traceLogger（pageStartMetadata/fieldBindings/useHoneyTraceLogger） |
| Provider 包裹（G8BananaBrowningProvider 等价物） | Component.tsx:717-760 | HoneyViscosityProvider（initialPageId/options/flowContext） |

## 5. trace 基础设施（honey 专用，参照 banana `trace/` 目录）

banana 的 `trace/` 目录是 trace 事件的工程实现，honey 需建立对应文件（**本轮不抽象 shared hooks，Q11 确认；按 banana 结构复制后改主题绑定**）：

| banana trace 文件 | 职责 | honey 对应文件（实施阶段创建） |
|-------------------|------|-------------------------------|
| `trace/fieldBindings.ts` | answer key ↔ field_id / question binding 映射 | `trace/fieldBindings.ts`（honey answer key → field_id） |
| `trace/pageStartMetadata.ts` | 每页 START_PAGE 的 7-literal registry metadata builder | `trace/pageStartMetadata.ts`（honey 各页 metadata） |
| `trace/useBananaTraceLogger.ts` | traceLogger（emit/chatScroll/textFocus/contentActivate/pageIdle/submitAttempt） | `trace/useHoneyTraceLogger.ts`（API 相同，主题绑定改 honey） |
| `trace/useBananaPageIdle.ts` | PAGE_IDLE collector（可见+聚焦+无有效交互超阈值） | `trace/useHoneyPageIdle.ts` |
| `trace/useContentActivationTrace.ts` | CONTENT_ACTIVATE collector（主动内容激活） | `trace/useHoneyContentActivationTrace.ts`（page_02 对话气泡用） |
| `trace/useTracePageStart.ts` | START_PAGE 发射 hook | `trace/useHoneyTracePageStart.ts` |

> **重要**：这些 trace 文件是"参照 banana 复制 + 改主题绑定"，不是 shared 抽象。Q11 明确本轮不抽象 shared trace hooks。honey 与 banana 各自维护一份，后续模块多了再考虑提取（带 banana + honey 双回归测试）。

## 6. mapping.ts 必须承载的配置（参照 banana mapping.ts）

新建 `src/submodules/g7-honey-viscosity-experiment/mapping.ts`，参照 banana 结构，主题内容替换为 honey：

| banana mapping 导出 | honey 对应 | 实施要点 |
|--------------------|-----------|---------|
| `PageId` union（14 项） | honey `PageId`（14 项，honey legacy page id） | 用 honey 的 pageId（如 `honey_intro`、`hypothesis_statement`...） |
| `PAGE_DESC_MAP` | honey 描述映射 | 蜂蜜的奥秘/提出问题/资料阅读/假设陈述/方案设计/方案评估/过渡/模拟实验/实验分析1-3/方案选择/任务完成 |
| `PAGE_QUESTIONS` | honey 题目映射 | Q1-Q7 + Q8（方案表/最优/理由），answer key 用 honey 语义 |
| `QUESTION_CODE_MAP` / `ANSWER_KEY_TO_QUESTION` | honey 题号映射 | Q1=1... 顺序对齐 banana |
| `QUESTION_TEXT_MAP` / `QUESTION_OPTIONS_MAP` | honey 题干与选项 | 蜂蜜主题题干；选项数按确认包（page_09=4, page_10=5, page_11=4） |
| `PAGE_CONFIGS`（14 项） | honey 页配置 | intro_notice hidden + 13 experiment；stepIndex 0-13 |
| `TRACE_PAGE_CONFIGS`（13 项） | honey trace 配置 | 与 banana 同构：standardPageId/pageType/requiredFields/contentIds/experimentParams/questions |
| `SUBMODULE_MAPPING_CONFIG` | honey 聚合配置 | 喂给 submoduleAdapter |
| helper 函数（getTracePageConfigByLegacyPageId 等） | honey 同名 helper | 直接复制 banana 实现 |

## 7. 迁移工作量修正说明（如实记录）

**13 页全部 V1 的结论针对的是"页面内容同构性"（page_type 契约匹配），不改变 V 分级。但迁移工程量因框架职责剥离而显著大于纯内容替换**：

- 每页需做 §2 清单的 8-12 项职责剥离转换（删 PageLayout/footer/button/submit/navigate/校验/timer/lifecycle log，替换为 collectAnswer + trace collector）。
- Component.tsx 需承载 §4 的 10 项模块级逻辑（validatePage switch、handleFrameNext、buildSubmissionMark、PageRouter 等）。
- trace/ 目录需建立 §5 的 6 个文件（参照 banana 复制 + 改主题）。
- mapping.ts 需承载 §6 的全部配置。

**因此 V1 = "page_type 契约匹配 + 主题内容替换"，但实施工作量 ≈ "复制 banana 骨架 + 逐页剥离 legacy 框架职责 + 替换主题绑定 + 生成 content_registry"**。这不是"改文案"级别的工作，是"重建标准子模块"级别的工作。

这一点不影响 page_instance_confirmation 的 V 分级（V 管的是契约匹配），但影响 opsx change 的 task 拆分和工时预估。

## 8. 迁移验收检查（每页迁移完成后核对）

每页迁移完成后，必须确认：

- [ ] 页面组件**不**渲染 `<PageLayout>` 或 `<AssessmentPageFrame>`。
- [ ] 页面组件**不**渲染 footer / 下一页按钮。
- [ ] 页面组件**不**调用 `submitPageData` / `buildMarkObject` / `navigateToPage` / `startTaskTimer` / `clearOperations`。
- [ ] 页面组件**不**调用 `userContext.getFlowContext()` / `flowContext.onComplete()`（完成边界由 Component `goToNextPage()` 在最后一页统一承载）。
- [ ] 页面组件**不**直接访问 Provider/context 之外的 flow 状态源（避免 context 双源）。
- [ ] 页面组件**不**包含 `logOperation({action:'文本域输入'...})` 等 legacy 动作名（已换 trace collector）。
- [ ] 页面组件**不**包含内联 `if (trim===0) alert()` 校验（已移到 Component validatePage）。
- [ ] 有答案/实验产物的页面通过 `collectAnswer` 写入 context；**无答案页**（A1_FLOW 纯阅读/过渡/完成页）`collectAnswer` 不适用（N/A），不强制调用。
- [ ] 页面组件的 trace 事件通过 traceLogger / collector 发射，走 L2 标准事件。
- [ ] Component.tsx 的 `validatePage` switch 含该页 case（无字段的 A1_FLOW 页无需 case）。
- [ ] mapping.ts 的 `PAGE_QUESTIONS` / `TRACE_PAGE_CONFIGS` 含该页绑定（A1_FLOW 页 requiredFields 为空数组）。
- [ ] 该页生成的 `operationList` 通过 `event_schema.v2.2.json` 校验（无 legacy 动作名）。校验命令：`npm run test:submission-format`（运行 `tests/submission/*.schema.*` 校验）。
- [ ] 该页 `START_PAGE.value.metadata` 含 7-literal registry hash bond。校验方式：每页 START_PAGE 事件的 `value.metadata` 必须含 `module_id`、`standard_page_id`、`page_type`、`field_ids`（数组）、`content_ids`（数组）、`option_ids`（数组）、`param_ids`（数组）共 7 个 literal，作为与 field_registry/content_registry 的哈希绑定。校验命令：`npm run test:submission`（含 trace-acceptance 测试），banana 等价测试见 `src/submodules/g8-banana-browning-experiment/__tests__/trace-acceptance.test.ts`。
- [ ] 无字段的 A1_FLOW 页（page_01/04/07/13）的 7-literal 中 `field_ids`/`option_ids`/`param_ids` 为空数组 `[]`，但 7 个 key 必须存在（不能缺 key）。

## 9. 与 13 页确认包的关系

| 文档层级 | 文件 | 管什么 |
|---------|------|--------|
| 类型级 | `docs/子模块数据上报规范/page_type_contracts/*.md`（8 份） | page_type 可复用契约（拓扑/字段角色/必采事件） |
| 实例级 | `docs/standard-submodule/page-confirmations/g7-honey-viscosity-experiment/page_NN.md`（13 份） | 每页的 page_type 绑定 + registry 映射 + V 分级 + 确认状态 |
| **模块级（本文件）** | `migration-framework-contract.md` | **legacy → 标准子模块的框架职责剥离工程契约** |

三者层级不同、不可互相替代。13 页确认包回答"这页是什么 page_type、V 几级、registry 怎么映射"；本文件回答"迁移时这页的 legacy 框架职责怎么剥离、用什么标准 API 替代"。

## 10. Out of Scope

本契约**不**包含：
- `content_registry.honey-viscosity.v2.2.json` 的生成（实施阶段）。
- legacy `grade-7-tracking` / `g7-tracking-experiment` 的退役清理（独立 Change B）。
- shared trace hooks/collectors 的抽象（Q11 确认不做）。
- 后端 / admin / xspj-service 改动。
- 新 module 在 `registry.ts` 的注册（用户手工）。
