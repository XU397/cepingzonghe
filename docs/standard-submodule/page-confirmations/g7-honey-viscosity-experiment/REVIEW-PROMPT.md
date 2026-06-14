# 蜂蜜黏度子模块迁移准入包 — 审查提示词

> 把下面整段内容（从"---审查提示词开始---"到"---审查提示词结束---"）复制给另一个 agent。
> 该 agent 需要能读取本地文件系统（D:\myproject\cp 和 D:\myproject\assessment-platform-kb）。

---审查提示词开始---

# 任务：审查蜂蜜黏度子模块迁移准入包

你是一名独立审查员。你的任务是审查一个"科学探究 13 页同构子模块"的迁移准入包，判断它是否达到了进入代码实施的 Definition of Ready（DoR）。

**重要：你是审查员，不是实施者。本轮不要修改任何代码或文档，只输出审查结论。**

---

## 1. 背景与上下文

### 1.1 项目

- 代码库：`D:\myproject\cp`，React 18 + Vite 学生端测评前端。
- 支持"标准 Flow 子模块"架构：子模块内部只渲染内容，框架（布局/导航栏/计时器/下一页按钮/提交逻辑/校验）由共享的 `Component.tsx` + `AssessmentPageFrame` 统一承载。
- 知识库（KB）：`D:\myproject\assessment-platform-kb`，是跨库 canonical 标准源。

### 1.2 本次审查的对象

一个名为 **`g7-honey-viscosity-experiment`（蜂蜜黏度科学探究）** 的标准子模块迁移准入包。它要从 legacy 模块 `grade-7-tracking`（蜂蜜黏度实验部分）迁移重建为一个 banana 同构的标准子模块。

准入包位于：`D:\myproject\cp\docs\standard-submodule\page-confirmations\g7-honey-viscosity-experiment\`

准入包是一个**三层文档结构**：
- **类型级**（已有，不在审查范围）：`docs/子模块数据上报规范/page_type_contracts/` 下 8 份 page_type_contract。
- **实例级**（审查对象 1）：本目录 `page_01.md` ~ `page_13.md`，13 份 page_instance_confirmation。
- **模块级**（审查对象 2）：本目录 `migration-framework-contract.md`，框架职责剥离契约。
- 另有 `README.md` 作为入口。

### 1.3 规范依据

准入包声称遵循 KB canonical 标准 **`science-inquiry-13page-trace-contract-v2.2`**。该标准的核心门禁规则：

- 进入代码实施前，13 页 `page_instance_confirmation` 必须全部 `user_confirmation_status: approved`。
- V2/V3 差异必须先沟通/升级标准，不得静默实施。
- `page_type_contract` 是复用单元；`page_instance_confirmation` 是逐页确认和实施阻断载体。
- 每页必须写 `variance_report.level`（V0/V1/V2/V3），无差异也写 V0。
- 差异分级：
  - V0 = 无差异（仅可批量审核）
  - V1 = 主题配置差异（选项文案/图表数据不同，结构槽位不变，可批量审核）
  - V2 = 结构差异（字段数/选项数/参数数/布局/必填规则变化，必须单页沟通）
  - V3 = 标准破坏性差异（页面数量/顺序改变、事件字典不足、需新 page_type，暂停实施+升级标准）
- cp 前端只产 L0/L1/L2 客观事实和 MarkObject/operationList，不产 L3/L4/HMM/评分/能力判断。

### 1.4 参照基准（golden reference）

banana 子模块 `g8-banana-browning-experiment` 是 golden reference：
- 代码：`D:\myproject\cp\src\submodules\g8-banana-browning-experiment\`
- 它的 13 页确认包（全部 V0，已 approved）：`D:\myproject\cp\docs\standard-submodule\page-confirmations\g8-banana-browning-experiment\`
- 蜂蜜准入包应该与 banana 在 page_type 拓扑上一一对应。

### 1.5 legacy 内容来源

蜂蜜的实验内容当前在 legacy 模块 `grade-7-tracking`（`D:\myproject\cp\src\modules\grade-7-tracking\`），是**非标准架构**（框架职责下沉到每个页面）。蜂蜜迁移要重建为标准架构（框架职责上提到 Component.tsx）。

---

## 2. 已锁定的决策（你可以质疑，但需说明理由）

前期对话已锁定了以下决策。审查时你可以对任一项提出异议，但必须给出基于代码事实或标准的理由：

1. **submodule_id = `g7-honey-viscosity-experiment`**（新建，不在 `registry.ts` 注册，由用户后端手工注册）。
2. **迁移模式 = Standard 子模块重建（b-i）**，不是 Legacy Wrapper 加固。
3. **13 页全部判 V1**（主题内容替换，结构槽位与 banana 一致）。
4. **无需升级 KB 标准**，13 页都能映射到现有 8 种 page_type_contract。
5. **page_03 选项数 6 vs banana 4 → 判 V1**（C1 契约不锁定选项数，属 content_registry 内容差异，经用户确认）。
6. **page_08 必填校验差异**：legacy 要求"至少完成 1 次实验才能下一页"，banana D1 允许"无实验直接下一页"。这是行为差异，非结构差异，保持 legacy 行为（经用户确认）。
7. **shared trace hooks/collectors 本轮不抽象**，honey 与 banana 各维护一份。

### 2.1 审查员应特别核对的两个"误判修正"

前期生成准入包时发生过两次误判，已在文档中修正。审查员应重点核对修正是否正确：

- **page_04**：曾因 legacy 标题"假设陈述"误判为 V3（推测有文本输入控件）。后经读 legacy 源码 `Page06_Hypothesis.jsx` 修正为 V1——该页无任何输入控件（无 input/textarea/select），是纯阅读页（假设文本 + 天气日历 + hover 日志 + 下一页），等同 banana 的 A1_FLOW 过渡页。**审查员应读 legacy 源码核实"无输入控件"这一事实**。
- **page_09/10/11**：曾因 legacy 标题"实验分析"误判为 V3（推测开放文本分析）。后经读 legacy 源码修正为 V1——这三页是 radio 单选题（选项离散），与 banana D2 同构。**审查员应读 legacy 源码核实"单选题"这一事实**。

---

## 3. 你的审查任务

### 3.1 必读文件清单（按顺序读）

**第一批 — KB canonical 标准（只读，是审查依据）：**
1. `D:\myproject\assessment-platform-kb\标准\子模块构建标准\README.md`
2. `D:\myproject\assessment-platform-kb\标准\子模块构建标准\science-inquiry-13page-trace-contract-v2.2.md`（**核心**，重点读 §5 标准页面拓扑、§6 两层确认模型、§7 差异分级、§12 DoR、§13 DoD）
3. `D:\myproject\assessment-platform-kb\标准\子模块构建标准\science-inquiry-experiment-profile-v1.0.md`

**第二批 — banana golden reference（对照基准）：**
4. `D:\myproject\cp\docs\standard-submodule\page-confirmations\g8-banana-browning-experiment\README.md`
5. `D:\myproject\cp\docs\standard-submodule\page-confirmations\g8-banana-browning-experiment\page_02.md`（B1 范例）
6. `D:\myproject\cp\docs\standard-submodule\page-confirmations\g8-banana-browning-experiment\page_12.md`（E1 范例）
7. `D:\myproject\cp\src\submodules\g8-banana-browning-experiment\mapping.ts`（page_type/page_id/requiredFields 配置真相源）
8. `D:\myproject\cp\src\submodules\g8-banana-browning-experiment\Component.tsx`（标准架构框架职责上提的范例）
9. `D:\myproject\cp\src\shared\ui\PageFrame\AssessmentPageFrame.jsx`（共享框架，重点读 props 和 handleNext）

**第三批 — honey 准入包（审查对象）：**
10. `D:\myproject\cp\docs\standard-submodule\page-confirmations\g7-honey-viscosity-experiment\README.md`
11. `D:\myproject\cp\docs\standard-submodule\page-confirmations\g7-honey-viscosity-experiment\migration-framework-contract.md`（**重点审查**）
12. `D:\myproject\cp\docs\standard-submodule\page-confirmations\g7-honey-viscosity-experiment\page_01.md` ~ `page_13.md`（13 份）

**第四批 — legacy 源码（核对代码事实）：**
13. `D:\myproject\cp\src\modules\grade-7-tracking\config.js`（PAGE_MAPPING 真相源）
14. `D:\myproject\cp\src\modules\grade-7-tracking\components\layout\PageLayout.jsx`（legacy 框架外壳，注意 `hideNextButton`）
15. 13 个 legacy 页面源码（用于核对每页确认包的 l0_page_facts 是否属实）：
    - `Page02_Intro.jsx`（对应 page_01）
    - `Page03_Question.jsx`（对应 page_02）
    - `Page04_Resource.jsx`（对应 page_03）
    - `Page06_Hypothesis.jsx`（对应 page_04，**误判修正关键页**）
    - `Page07_Design.jsx`（对应 page_05）
    - `Page08_Evaluation.jsx`（对应 page_06）
    - `Page09_Transition.jsx`（对应 page_07）
    - `Page10_Experiment.jsx`（对应 page_08，**必填差异关键页**）
    - `Page11_Analysis1.jsx`（对应 page_09，**误判修正关键页**）
    - `Page12_Analysis2.jsx`（对应 page_10）
    - `Page13_Analysis3.jsx`（对应 page_11）
    - `Page14_Solution.jsx`（对应 page_12）
    - （page_13 任务完成边界，legacy 无独立文件，由 Page14_Solution 的 onComplete 触发）

> 提示：legacy 文件名与 config stepIndex 错位（如 `Page02_Intro` 实际是 stepIndex 1）。以 `config.js` 的 PAGE_MAPPING 为准映射，不要被文件名数字误导。

### 3.2 审查维度与检查项

#### 维度 A：V 分级准确性（最关键）

对 13 页每一页，核对：
- A1. 该页的 `page_type` 是否与 banana 对应标准页位一致？（参照标准 v2.2 §5 的 13 页拓扑表 + banana mapping.ts）
- A2. `variance_report.level: V1` 是否站得住脚？即：页面拓扑、字段数、事件字典、验收与 page_type_contract 是否真的只差主题内容？
- A3. 是否存在被错判为 V1 但实际是 V2/V3 的情况？（重点查字段数、选项数、参数数、必填规则的实质变化）
- A4. page_03 的"选项数 6 vs banana 4 判 V1"是否合理？（C1 契约是否真的不锁定选项数？读 `page_type_contracts/C1_INFO_SELECTION.md` 核实）
- A5. page_04 的"假设陈述页判 V1"是否合理？（读 legacy `Page06_Hypothesis.jsx` 核实"无输入控件"）
- A6. page_09/10/11 的"单选题判 V1"是否合理？（读 legacy `Page11_Analysis1.jsx` 核实"radio 单选"）

#### 维度 B：框架职责剥离契约的完整性

读 `migration-framework-contract.md`，核对：
- B1. §1.3 的"双框架冲突 7 项后果表"是否覆盖了真实风险？有无遗漏？
- B2. §2 的"12 项职责剥离清单"是否完整？对照 legacy `PageLayout.jsx`（`hideNextButton`）和 `AssessmentPageFrame.jsx` 的实际 props，有无遗漏的职责项？
- B3. §3 的"TrackingContext API 替代映射"是否准确？对照 legacy 页面实际调用的 `useTrackingContext()` 方法，有无漏掉的方法？
- B4. §4 的"Component.tsx 模块级逻辑 10 项"是否覆盖了 banana Component.tsx 的实际职责？（读 banana Component.tsx 核对）
- B5. §5 的"trace 基础设施 6 文件"是否与 banana `trace/` 目录一一对应？（列 banana `trace/` 目录核实）
- B6. §8 的"每页迁移验收检查 11 项 checkbox"是否可操作、可验证？有无模糊项？

#### 维度 C：代码事实的正确性

对每页确认包的 `l0_page_facts`，核对：
- C1. `content_items` / `fields` / `controls` / `active_triggers` 是否与 legacy 源码的实际控件一致？
- C2. `registry_mapping` 的 field_ids / content_ids / option_ids / param_ids 是否合理？（honey 还没生成 content_registry，所以这里是草案映射，重点看是否与 legacy 控件一一对应）
- C3. 每页 `notes` 引用的代码源文件名是否正确？
- C4. page_08 的"至少完成 1 次实验"校验事实是否准确登记？（读 `Page10_Experiment.jsx` 第 ~140 行核实）

#### 维度 D：与 KB 标准的一致性

- D1. 准入包是否满足 v2.2 标准 §12 Definition of Ready 的全部条件？
- D2. 准入包是否有静默扩大/缩小标准范围的行为？（标准要求：不生成 L3/L4/HMM/评分；不改后端/admin；不静默升级标准）
- D3. 准入包的 page_type 命名是否用代码 canonical（`B2_TEXT_MULTI_PARALLEL` 等），而非 KB 草案旧名（`B2_TEXT_MULTI`）？

#### 维度 E：范围边界的清晰度

- E1. README 的 Out of Scope 是否清晰？（content_registry 生成 / legacy 退役 / shared 抽象 / 后端 admin 改动）
- E2. legacy 退役（Change B）是否与本轮（Change A）清晰分离？
- E3. intro_notice（注意事项页，不计入 13 页）的处理是否正确？

#### 维度 F：一致性

- F1. 13 页的 page_type 序列是否与 v2.2 标准 §5 的标准拓扑一致？（A1,B1,C1,A1,B2,B3,A1,D1,D2,D2,D2,E1,A1）
- F2. 13 页的 standard_page_id 命名是否与 banana 一致？
- F3. README 的 13 页索引表与各页文件内容是否一致？

### 3.3 输出格式

请按以下结构输出审查结论（用中文）：

```
# 蜂蜜黏度迁移准入包审查结论

## 总体判定
[APPROVED / APPROVED-WITH-CONDITIONS / NEEDS-REVISION / BLOCKED]
一句话理由。

## 维度 A：V 分级
[逐页结论。对每页给 ✅/⚠️/❌ + 一句话。重点说明 page_03/04/08/09 的核对结果。]
- 是否存在应升为 V2/V3 的页？具体是哪页、为什么？

## 维度 B：框架职责剥离契约
[B1-B6 逐项结论]
- 12 项剥离清单是否有遗漏？具体缺什么？

## 维度 C：代码事实
[C1-C4 逐项结论，列出发现的任何与 legacy 源码不符的 l0_page_facts]

## 维度 D：KB 标准一致性
[D1-D3 逐项结论]

## 维度 E：范围边界
[E1-E3 逐项结论]

## 维度 F：一致性
[F1-F3 逐项结论]

## 必须修正的问题（按优先级）
1. [P0/P1/P2] [问题描述] [应改为] [涉及文件]
2. ...

## 可选改进建议
1. ...

## 进入实施的 DoR 判定
[满足 / 不满足。若不满足，列出缺口。]
```

### 3.4 审查纪律

- **以代码为准**：当文档与 legacy/banana 源码冲突时，以源码为准，并在审查结论中指出文档错误。
- **以 KB canonical 标准为准**：当 cp 本地文档与 KB 标准冲突时，以 KB 为准（但 cp 文档可能记录了已知的同步缺口，需辨别）。
- **不静默放行**：如果你认为某页 V 分级错误，必须明确指出，不得"差不多就过"。
- **不扩大范围**：审查只针对准入包的 13 页 + 框架契约，不要求实施者解决 Out of Scope 的问题。
- **不修改任何文件**：你是审查员，发现问题只记录，不改文档/代码。

---审查提示词结束---

## 使用说明

1. 复制上面"---审查提示词开始---"到"---审查提示词结束---"之间的全部内容。
2. 粘贴给另一个 agent（需要能读 `D:\myproject\cp` 和 `D:\myproject\assessment-platform-kb` 文件系统）。
3. 该 agent 会按"第一批→第四批"顺序读文件，然后按 6 个维度（A-F）输出审查结论。
4. 审查结论会给出 APPROVED / APPROVED-WITH-CONDITIONS / NEEDS-REVISION / BLOCKED 之一，并列出必须修正的问题。

### 提示词设计要点

- **顺序读取**：先 KB 标准（依据）→ banana（基准）→ honey（对象）→ legacy（核对源），让审查员先建立"什么是对的"再判断"审查对象对不对"。
- **6 个维度**：V 分级（最关键）/ 框架契约（你这次新增的重点）/ 代码事实 / KB 一致性 / 范围边界 / 内部一致性。
- **特别标注误判修正页**：page_04/08/09 是前期容易出错的关键页，明确要求审查员读源码核实。
- **明确输出格式**：固定结构便于你比对多个审查员的结论。
- **审查纪律**：强调"以代码为准""不静默放行""不修改文件"，避免审查员擅自改文档或过度宽松。
