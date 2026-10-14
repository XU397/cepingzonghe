# HCI 四模块定义与教育语境草稿发布说明（HCI-CP-11）

- 需求：2026-10-07-hci-submodule-standardization-refactor；规格承接 AC06/AC07/AC08
- 覆盖模块：g8-banana-browning-experiment（香蕉变黑）、g7-honey-viscosity-experiment（蜂蜜黏度）、
  g7-experiment（蒸馒头）、g4-experiment（四年级火车购票）
- 本说明面向发布/运维与语境工作区维护人；正式启用（含生产数据库执行迁移、菜单授权）另行安排，
  本文不构成启用授权。

## 1. 发布产物与生成命令

标准发布管线（一条命令；修复轮 F1 顺序：**export（同步 generated 运行时身份）→ build →
export（补齐被 build 清空的 dist 定义包）→ 一致性断言**。旧顺序 build→export 会先用旧
运行时身份编译浏览器资产、再导出新定义包——资产固化旧 hash、导出新 hash 且 EXIT 0
掩盖错位；现由管线末尾一致性断言拦截：dist==runtime 身份 + 生产消费 generated 的模块
当前 bundleHash 必须出现在 dist/assets/*.js）：

```bash
npm run release:hci-contract-package   # = export → build → export → 一致性断言（scripts/release-hci-contract-package.ts）
```

产物：`dist/hci-contract-package/<moduleId>/`（package-manifest + component-catalog + task-manifest +
page-facts + field-registry + content-registry + 合同副本）；运行时副本写入
`src/submodules/<module>/generated/`（随仓提交，sync 测试防漂移）。

四模块当前发布身份（同一次构建实算；七冻结复现值见票报告；HCI-CP-13
三科学探究族包升版改非保留页型名，历史值见括注）：

| 模块 | declarationVersion | bundleHash（前 16 位） |
|---|---|---|
| g8-banana-browning-experiment | 1.3.0 | 95ac2fdffa67e2d9…（HCI-CP-13 升版：pageType 改 BANANA_<拓扑语义> 非保留名+banana 日志器补 registryMetadata；历史 1.2.0/bf438fc518ca6dab） |
| g7-honey-viscosity-experiment | 1.5.0 | 8c474ed6427624a3…（HCI-CP-13 升版：pageType 改 HONEY_<拓扑语义> 非保留名；历史 1.4.0/a792b4fd9f58640f） |
| g7-experiment | 1.3.0 | 22b206ac2a1d2cf2…（HCI-CP-11 曾因 canonical 序列化对齐 backend Jackson 2.12 升版；HCI-CP-13 再升版：pageType 改 BUN_<拓扑语义> 非保留名；历史 1.2.0/8b2572f1ecbfcba4） |
| g4-experiment | 1.2.0 | 3f6c2bbab8031442…（HCI-CP-13 零变化：G4_* 页型本就非保留） |

HCI-CP-13 背景：三科学探究族包此前复用 BE-02 冻结保留集
（backend HciStage1Algorithm.java:36-41 SCIENCE_INQUIRY_TOPOLOGIES，
`A1_FLOW`…`E1_CHART_PLAN_DECISION`）的 KB canonical 拓扑名，真实页在
HCI Stage1 全部 ALGORITHM_PAGE_MISMATCH（BE-08 发现 1）；用户 2026-10-13
终裁选项 A：CP 升版包改非保留名，BE-02 保留名契约不动。门禁测试
`src/shared/assembly/__tests__/scienceInquiryReservedPageTypeGate.test.ts`
锁定三包 declaration/mapping/registry 三面与保留集零交集。

合同：hci_common_l2_contract.v1.1.0（sha256 e70b13bb…，冻结字节）。

版本纪律：同 moduleId+declarationVersion 下内容变化会被导出守卫拒绝（非零退出、零写入）；
内容变化必须升版 declarationVersion 后重导出。四模块定义变更（组件声明/页面组装）经重新导出后，
目录、逐页事实、bundleHash 自动联动（变异传播测试 definitionMutationPropagation 证明），
无需人工另写展示正文。

## 2. 导入与一致性检查（人工更新时间窗内执行）

1. **定义包**：对每个模块执行 `POST /trace/hci-definitions/packages/import`（manifest 全文 + 其余
   产物原文；hash 全链校验失败即整体拒绝、零写入），随后 `POST /trace/hci-definitions/packages/{id}/enable`
   人工启用。重放同版本同内容返回 ALREADY_IMPORTED（幂等）；同版本不同内容返回
   HCI_PACKAGE_VERSION_CONFLICT（须发布新版本号）。
2. **教育语境草稿**：`npm run build:education-drafts` 生成请求体（contentHash 按 C05 §6 配方），
   经 mapping 预查 `basisStatus=CURRENT` 后逐页导入 `POST /trace/page-task-contexts/hci-drafts/import`。
   重复导入 → DUPLICATE 零写入；与人工编辑冲突 → IMPORT_CONFLICT（affectedFields，零写入），
   由人工在工作区裁决后重导入。
3. **一致性检查**：导入后抽查 `GET /trace/hci-definitions/packages/{id}`（产物逐 hash 清单）与
   `GET /trace/hci-definitions/tasks/{moduleId}/pages/{pageId}`（逐页组装/事实携带 source.bundleHash），
   与本仓 generated/task-contract-artifacts.json 的 bundleHash 逐字核对。
4. **发布确认**：语境正文由人工在唯一工作区确认发布（既有 workspace/publish，含完整性门禁与
   版本/hash/历史引用）。导入只写 DRAFT——**导入成功不等于教研签审**。

## 3. 人工更新时间窗

- 定义导入/启用与草稿导入只应在**无进行中施测**的维护窗执行（导入≠启用；启用切换影响新执行的
  任务定义解析与兼容身份轴）。
- 启用新版本包会使工作区 assembly 兼容轴变化：旧 current/compatible 语境不再命中（保留为历史/
  需复核，可按 version+hash 冻结读取），需按新身份重生成草稿并人工确认后形成新正式版本。
- 建议顺序：停新施测 → 导入定义包 → 启用 → 导入草稿 → 人工确认发布 → 恢复施测。

## 4. 回退

- **应用前端**：回退 cp 发布（旧 dist）即可；合同包为纯静态产物。
- **定义包**：backend 支持重新启用旧版本包（模块内唯一启用位切换，previousEnabledPackageId 记录）；
  已导入包行不删除。assembly 轴随启用包变化回移，旧兼容身份可重新命中既有正式语境。
- **语境草稿**：未发布草稿可由人工在工作区废弃/编辑重导；已发布正式内容按既有历史版本机制保留
  （version+hash 冻结读取），回退=重新确认发布旧版本内容，不删除历史。
- **数据库**：backend sql/114、sql/115 各带 rollback 脚本；回退仅适用于未启用/无消费依赖的窗口，
  建议连同代码回退一起安排（详见各自契约 §schema delta 与回退）。

## 5. 新施测边界（明确不做的事）

- 新标准只面向**新施测**；历史原始记录与已发布结果可查，无批量转换、无重算。
- 无批次/学生级的自动版本绑定：batchCode 只是既有工作区的来源参数（受控预选，提供 flow 绑定与
  权威页集），不是新标准与批次的版本路由；同一逻辑页在同一工作区只有一份草稿/正式内容/历史。
- 无任意旧环境重建承诺：定义包与语境的可用性以“已导入+已启用+兼容轴命中”为准；任意旧环境
  （缺表/缺包/版本缺口）下不承诺可重建，查询按 fail-closed 诊断（HCI_* / PAGE_TASK_CONTEXT_* 错误码）。
- 教育语境正文不经构建发布：构建产物只含定义/事实/合同；草稿只在受控导入后进入工作区 DRAFT，
  人工确认后才成为正式语境。

## 6. 旧实现退役登记（HCI-CP-11）

- g4 旧页 Page07-Page12 源文件（6 个 .jsx）及其专属孤儿组件（TicketFilterTable、VirtualKeyboard、
  TrainScheduleTable、DialoguePlayer、PhoneSimulator、MapInteractive、TaskBlockDnd 及拖拽/磁吸/
  对话播放 hooks）已删除：生产路由在 CP-08..10 已全部切换到声明式骨架，删除前逐项核对零生产引用；
  对应 .module.css 由新包装页继续消费故保留。
- 红线模块取证测试 g4LegacyTimelineRisk（hci-timeline-representative，5 例）一并退役：其使命是
  保存旧 g4 时间线缺陷形态证据（CP-03 AC06），新实现已由共享时间线组件+CP-09/10 fixtures+回归
  承接；历史结论以 CP-03/09/10 结果报告为准。
- 迁移保真断言从“对照旧页源码”改为“声明字面值钉死”（declaration.test.ts）：旧页删除后，逐字
  值断言（toEqual/toBe 字面量）继续锁定任务身份；证据链（迁移时逐字对照）留档于 CP-08..10 报告。
