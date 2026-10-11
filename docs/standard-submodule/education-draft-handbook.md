# HCI 教育语境草稿开发指引（四模块）

- 需求：2026-10-07-hci-submodule-standardization-refactor（票据 HCI-CP-11）
- 适用对象：开发期 Agent（为本仓 HCI 模块准备教育语境草稿）与语境工作区维护人
- 相关契约：backend `docs/api/2026-10-10-hci-page-context-draft-import-api-contract.md`（C05，HCI-BE-07 交付）；本文不自拟第二套接口

## 1. 分层纪律（正文同源）

| 内容 | 唯一源 | 禁止事项 |
|---|---|---|
| 教研文字（八字段） | `education-drafts/modules/<moduleId>.json` | 不在别处维护第二份正文；技术 ID 不冒充教研文字 |
| 任务/页面/组件定义 | 各模块 `declaration.ts` + `generated/`（导出后提交） | 草稿文件不手写版本/bundleHash（构建器同源注入） |
| 系统事实（页面材料/约束/反馈） | 定义包 page-facts（经 BE-01 导入） | 不在草稿正文里复述系统事实冒充人工语境 |
| 发布产物 | `npm run release:hci-contract-package`（export→build→export→一致性断言一条命令，修复轮 F1 顺序） | 不手工按旧顺序 build→export（资产会用旧运行时身份编译，一致性断言将非零拦截）；不在 build 后单独跑 export 以免 dist 被后续 build 清空（vite build 清空 dist/） |

教育草稿**不进入构建产物**：vite 构建与合同包导出不读取 `education-drafts/`（守护测试
`scripts/__tests__/educationDrafts.test.ts` 断言导出链与 vite 配置零引用、草稿文本不出现在合同包产物中）。

## 2. 八项教育字段（C05 固定字段名）

`taskObjective`（任务目标）、`curriculumAnchor`（课程依据）、`expectedStrategies`（合理策略）、
`commonDifficulties`（常见困难）、`possibleBehaviors`（可能行为表现）、`alternativeExplanations`
（替代解释）、`forbiddenInferences`（禁止推断）、`observableEvidenceHints`（可观察证据提示）。

撰写要求：

1. **依据声明撰写**：每页草稿注明 `basis`（该页正文/材料/题干来自声明何处），八字段内容必须能
   追溯到该页实际任务内容，不写脱离任务的泛化说教。
2. **教育视角，不是技术清单**：描述学生“做什么、难在哪、看什么证据”，不是事件/字段枚举；
   技术编号样式（`state_`、`feat_`、`ev:`、`ctx:` 前缀+至少一个类字符，**任意位置、大小写
   不敏感**）与禁止词（因果/诊断/干预，**小写化子串匹配**）会被 BE-07 canonical 校验拒绝，
   构建期守护测试同样拦截（豁免：`forbiddenInferences` 可否定语境引用禁止词，技术编号仍拦）。
   多条困难/策略**逐项独立成数组元素**——多条塞同一字符串会留下转义/分隔符残留，构建期
   `assertNoEscapeResidue` 直接非零退出。
3. **可观察证据提示**指向页面实际可产生的行为记录（作答/实验运行/勾选/拖拽/浏览材料等），
   为 Stage1 标签解释与教研复核提供锚点；不预言标签值。
4. **禁止推断**明确写出“不得由 X 推断 Y”，替代解释给出与能力缺陷等价的其它解释
   （如“读题慢不等于不会”）。
5. 列表字段逐项为一条；文本字段 trim、列表丢空项在 hash 配方中自动归一化，但源文件应保持整洁。

## 3. 草稿构建与 hash 配方

```bash
npm run build:education-drafts
```

- 输入 `education-drafts/modules/*.json`；校验：页集合与声明完全一致（缺/多即非零退出）、
  字段齐全、无技术编号样式、身份与 `generated/task-contract-artifacts.json` 一致。
- 输出 `education-drafts/import-requests/<moduleId>/<pageId>.json`（gitignored，可再生）+
  `manifest.json`（模块身份与逐页 contentHash 清单）。
- `contentHash` 按 C05 §6 配方计算（与 backend `PageTaskContextHashService` **字符串路径**
  writeValueAsString+UTF-8 逐字节一致；非 BMP 字符保留实际字符——与定义包 canonical 的
  bytes 路径口径不同，修复轮 F2 隔离实证）：
  归一化 → 二键信封 `{"canonicalRuleVersion":"page_task_context_import_content_v1","payload":…}`
  → 递归键升序 → Jackson 序列化（UTF-8；控制字符 `\u`+四位**大写**十六进制；非 ASCII 原样）
  → SHA-256。配方实现 `scripts/lib/pageContextImportHash.ts`，两个 backend 固化 digest 常量
  （7b50055f…/99b01eca…）在守护测试中逐字节复现；小写十六进制口径会得到不同 digest（负对照在案）。

## 4. 导入流程（受控入口，仅唯一语境工作区）

草稿进入工作区**只走 BE-07 已验收接口**，本仓不建在线生成服务：

1. （前置）定义包已按任务身份导入并启用：`POST /trace/hci-definitions/packages/import` +
   `POST /trace/hci-definitions/packages/{id}/enable`（权限 `trace:tagging:manage`）。
2. 预查映射与基础状态：`GET /trace/page-task-contexts/hci-drafts/mapping?batchCode=…&moduleId=…&pageId=…&declarationVersion=…&bundleHash=…`
   —— `basisStatus` 必须为 `CURRENT`（STALE=启用包已前进需按新版本重生成草稿；NOT_ENABLED=先启用包）。
3. 首次导入（无草稿）省略 `expectedDraftContentHash`；再次导入前先读工作区拿 `draftContentHash`
   作 CAS 基线：`POST /trace/page-task-contexts/hci-drafts/import`（权限 `trace:pageTaskContext:manage`）。
4. 重复导入同内容 → `DUPLICATE` 零写入；人工编辑后导入不同内容 → `IMPORT_CONFLICT`
   （`affectedFields[]`，零写入，不覆盖人工内容）；此时由人工在工作区裁决，不由导入方强推。
5. 人工确认发布走既有 `POST /trace/page-task-contexts/workspace/publish`（非导入工具的动作）。
   导入只写 DRAFT；未发布草稿不进入正式分析。

修改任务的修订流：页面定义变化（升版重导出+启用新包）后，assembly 兼容轴变化使旧 current/compatible
不再命中；按新身份重新生成草稿并导入，兼容的既有正式内容自动成为修订起点（种子），人工偏离字段受保护。

## 5. 材料浏览规则口径（hci.material.review，交接 BE-02）

banana/蜂蜜等资料阅读页的“浏览材料”行为（资料卡弹层打开/关闭、聊天滚动等）当前在共享合同中属于
CONTENT_ACTIVATE/OPEN_MODAL/CLOSE_MODAL/CHAT_SCROLL 等事件族。BE-02 已登记
（repo-results/HCI-BE-02.md §7.1）：**材料浏览规则未接入 HCI Stage1 引擎**，四模块真实包接入
香蕉/蜂蜜材料页时需按 `hci.material.review` 增量规则版本扩展（规则集已版本化，扩展升版即可）并补
真实 fixture 回归。该扩展在 backend 仓（BE-02 责任域），本仓只交付口径：

- 覆盖页面：banana page_03_factor_selection（资料卡五张+弹层）、page_02 对话滚动；
  蜂蜜 page_03_factor_selection（五张资料卡）；蒸馒头 page_03_factor_selection。
- 语义边界：系统曝光（CONTENT_EXPOSE，actor=system）不产生学生浏览标签；学生主动打开/关闭
  资料卡（OPEN_MODAL/CLOSE_MODAL、CONTENT_ACTIVATE，actor=student）与对话滚动
  （CHAT_SCROLL）是浏览行为的证据源；“未打开某资料卡”是合法观察结果，不推断未阅读。
- 四模块定义包已把这些事件随 field/content registry 与页面事实导出（材料清单在 page-facts materials），
  backend 侧规则扩展后即可按同源身份消费，无需本仓再改。

## 6. 新增页面/模块时的草稿清单

1. 声明完成并通过 `npm run release:hci-contract-package`（升版纪律：同版本内容漂移会被守卫拒绝）。
2. 在 `education-drafts/modules/<moduleId>.json` 增加对应页条目（ pageTitle/basis/八字段），
   或新模块则建文件并在 `scripts/lib/educationDrafts.ts` 的 `EDUCATION_DRAFT_MODULES` 登记。
3. `npm run build:education-drafts` 通过（页集合校验）；跑
   `npx vitest run scripts/__tests__/educationDrafts.test.ts`。
4. 按 §4 导入；报告记录目标页身份、定义兼容依据与来源（source.generator/reference）。
