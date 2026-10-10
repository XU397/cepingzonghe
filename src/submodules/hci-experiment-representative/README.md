# hci-experiment-representative（隔离实验代表页，HCI-CP-02）

共享实验流程（DeclarativeExperimentPanel）装载两个不同任务模型的隔离
验证页。**未注册进 `src/submodules/registry.ts`**，不影响生产 Flow 路由。

## 边界

- 任务侧（本模块 `models/`）：参数定义、计算（纯函数）、结果画面——
  通过 `ExperimentModel` 接口注入共享流程；
- 共享侧（`src/shared/`）：实验操作编排与 L2 采集
  （SET_EXP_PARAM / EXECUTE_EXP / RESET_EXP，hci-common-l2-contract v1.1.0）；
- 实验页无必答/必做次数约束（不新增规则）；不产出 answerList 答案。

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

页面提供 `buildMark` 兜底与 `showTimer` 开关（默认关闭）。真实计时页
的计时器归生产模块（CP-03+）；共享超时自动提交路径
（appendL2TimeoutOperations，显式 actor=system）由
`__tests__/experimentRepresentativePage.test.tsx` 在计时语境下集成验证。
