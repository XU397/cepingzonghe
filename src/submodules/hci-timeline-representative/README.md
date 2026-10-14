# hci-timeline-representative（隔离时间线代表页，HCI-CP-03）

共享时间线方案编排板（DeclarativeTimelinePlanBoard）装载两套独立方案
（方案一/方案二）的隔离验证页。**未注册进 `src/submodules/registry.ts`**，
不影响生产 Flow 路由。

## 边界

- 任务侧（本模块 `declaration.ts` 的 `timeline` 配置）：五项活动身份/文案/
  时长与并行轨道规则，直接取自 g4 火车购票既有任务规则（1/10/2/2/6 分钟），
  不重新设计测评、不做规则解释；
- 共享侧（`src/shared/`）：拖放编排与 L2 采集（DRAG_START/DRAG_END 四结局
  配对，hci-common-l2-contract v1.1.0 拖拽边界）；
- 方案无必答/必放约束（不新增规则）：未放置、取消与区域外结束不改变答案、
  不阻断提交，尝试事实保留在操作记录。

## 答案一致性

两方案的 answerList 值 = AssemblyPageProvider 值快照
（`{placements, relationships}` 结构化方案），与画面渲染同一状态源；
placement 含 placementId/itemId/trackId/startMinute/durationMinutes，
relationships 派生 serial/parallel/overlapping/disjoint 事实（不解释规则）。

## 产物与同步

- `declaration.ts` 是唯一维护源；`generated/` 由
  `npm run export:hci-contract-package`（多模块循环）导出，
  sync 测试防漂移；
- `npm run build` 会清空 dist/，导出命令需在 build 之后重跑；
- 合同字节以 EOL 归一化（CRLF→LF）读取，发布身份与检出形态无关。

## 捕获缝隙（仅测试/fixture 捕获用）

`Component` 的 `traceClock` / `traceIdFactory` / `submitAttemptIdFactory`
可注入固定时钟与 ID 工厂，使真实组件交互的提交产物可字节复现
（fixtures 生成与防漂移测试依赖它们）。默认为真实时钟与随机 ID。

## 超时路径

页面提供 `buildMark` 兜底（真实计时页语境）；共享编排板在拖拽进行中
遇到提交收尾（flush）或卸载时以 cancel 补齐 DRAG_END，保证提交内配对
完整。本页无计时器语境（g4 Page08/09 亦无计时），真实计时页端到端归
后续迁移票。
