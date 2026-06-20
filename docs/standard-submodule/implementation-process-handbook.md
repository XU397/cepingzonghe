---
title: 子模块实施流程手册（cp frontend mirror）
type: documentation
status: verified
source: design
last_verified: 2026-06-17
standard_id: submodule-implementation-process
standard_version: v2.0
canonical_source:
  owner: assessment-platform-kb
  path: 'D:\myproject\assessment-platform-kb\标准\子模块构建标准\submodule-implementation-process-v2.0.md'
source_refs:
  - 'D:\myproject\assessment-platform-kb\标准\子模块构建标准\submodule-implementation-process-v2.0.md'
  - 'D:\myproject\assessment-platform-kb\标准\子模块构建标准\README.md'
---

# 子模块实施流程手册

> **本文件是 KB canonical `submodule-implementation-process-v2.0` 的 cp 前端实施 mirror。canonical 标准在 `标准/子模块构建标准/submodule-implementation-process-v2.0.md`，本文件仅做摘要 + cp 本地路径交叉引用。冲突时以 KB canonical 为准。**

## 为什么有这份手册

2026-06 蜂蜜黏度子模块迁移暴露了 5 个系统性根因（视觉无验收、无逐页对照、可运行性不在闸口、行为偏离无对照、资产无清单），导致迁移后 16 个 commit 补齐视觉/行为/资产。v2.0 把教训固化为**可执行流水线**——用户先产出规格书，agent 按 Phase 0-4 执行，每个 Phase 有死门槛。

## 流水线总览（5 步）

```
用户准备 → Phase 0 理解全貌 → Phase 1 搭建框架 → Phase 2 逐页填充 → Phase 3 数据校验 → Phase 4 走查收尾
```

每个 Phase 有**死门槛**——达不到不进下一步。详见 KB canonical v2.0 §2-§4。

## 用户准备：子模块规格书

**开工前，用户必须先产出一份子模块规格书**（KB canonical §1 模板），包含：
- 页面清单与拓扑（多少页、每页什么 page_type、什么内容、什么布局）
- 可视化组件清单（哪些 SVG/图表/动画/对话组件、来源）
- 静态资产清单（哪些 PNG/SVG、来源路径）
- 主题色覆盖表（对默认 token 的覆盖）
- **逐页内容规格**（每页详细到布局区块、内容文本、SVG/插图、输入控件、校验规则）
- 行为规格（每页 validatePage 规则）

没有规格书，agent 只能猜——猜错就是返工。

## 默认视觉 Token

KB canonical v2.0 §8 提供从 banana/honey 提取的完整 CSS 变量 token 表（配色/字号/间距/圆角/阴影/布局比例）。默认值 = banana 琥珀色系，子模块通过覆盖 `--module-*` 变量切换主题色。

## 迁移特有步骤

迁移 legacy 子模块时，Phase 2 额外需要：框架职责剥离 12 项转换（§9.1）+ 逐页行为对齐对照（§9.2）。

## 详细规范

完整规范见 KB canonical：`标准/子模块构建标准/submodule-implementation-process-v2.0.md`（§1-§9 含规格书模板、Phase 死门槛、token 表、迁移步骤）。
