# cp 学生测评前端

React + Vite；Legacy 模块路由和 Flow/子模块运行时并存。版本、脚本和环境项以项目配置为准。

## 工作方式

- 默认用中文说明结果、业务影响和下一步。小修复直接做；复杂或跨仓任务依据已确认范围、验收和依赖推进，按需使用 spec、票据及 DAG。
- 已授权的实现、隔离环境验证和修复持续到验收条件满足；仅在缺失信息改变业务含义、范围或权限时提问。保留其他任务的修改。
- 共享数据库写入、用户服务启停、对外发布须有对应授权；本地检查失败由当前任务处理并如实记录限制。
- 委派遵循用户指定 agent/model，同一工作区一个实施者，主控核验结果。当前已确认票据和 CI 门禁继续有效。
- 当前采用 Matt Pocock 工作流；DAG 用于已批准的依赖图。旧 OpenSpec 是历史资料，仅在用户明确选择时恢复该流程。

## 关键约束

- 路由与会话入口在 `src/app/AppShell.jsx`、`src/context/AppContext.jsx`；Flow 路由保留现有 StrictMode 分支差异，登录使用 session cookie，请求保留 `credentials: include`，401 走统一会话失效处理。
- 页面通过 `AssessmentPageFrame` / `usePageSubmission` 提交，不直调 `/stu/saveHcMark`。页码由 `pageMapping` 生成，Flow 使用 `<stepIndex>.<subPageNum>`；保留 `page_enter → next_click/auto_submit → page_exit` 和 `flow_context`。
- Flow 完成标志为 `999`，完成/切换时保留 timer reset；信息展示页不加载全局倒计时。问卷说明页 `Page_20_Questionnaire_Intro` 使用 hidden 导航并隐藏子模块计时器，`Page_21_Curiosity_Questions` 才开始显示。
- 新子模块使用 Standard 模式；Legacy Wrapper 仅用于旧模块迁移。mapping 管页面元数据，context 管稳定 logOperation，Component 串联 validate → submit → clearOperations → navigate/complete。
- 新子模块保持对已有模块零侵入；生产测评只向前导航。提交使用 FormData（batchCode、examNo、mark=JSON.stringify(mark)）；页码编码以现有 helper 和契约为准，保留补零规则。
- 计时器 scope 为 `flow::<flowId>::<submoduleId>::<stepIndex>::<type>`；会话心跳通过 Flow progress endpoint。保留已有 session/storage 恢复键；凭据不进日志。
- 源码 UTF-8 无 BOM；新组件用 CSS Modules。WSL2 测试沿用 vmThreads，其他环境按当前测试配置执行。
- 公共能力放 `src/shared/`；模块私有代码不跨模块直接引用。保留 Legacy URL、恢复页和问卷/实验分界契约。
- 涉及提交的变更，保留 `lint:submission`、`test:submission-format`、`test:submission` 及适用 CI 阻断门禁；不因通用 lint 可警告而绕过 submission guard。

## 按任务读取

- 新建子模块，或修改 L0/L1 建模、L2 轨迹、MarkObject、mapping、registry、上报夹具：先读 [标准同步协议](docs/agents/submodule-governance.md)、`docs/standard-submodule/standard-sync-manifest.md` 及其 KB canonical 标准。标准语义不在 cp 文档单方面改写。
- 提交格式：`docs/submission-spec.md`；历史偏差：`docs/submission-legacy-deviations.md`；构建实现：`docs/submodule-page-build-process.md` 和 `docs/submodule-build-workflow.md`。
- 架构决策：`docs/ARCHITECTURE.md`、`docs/DECISIONS.md` 和相关 `docs/project_notes/decisions.md`；已知故障：按症状查 `docs/project_notes/bugs.md`。配置先核实当前文件，任务不要求时不例行写工作日志。
- 跨仓接口、数据或标准变化：读 [跨仓协作](docs/agents/cross-repo.md)。长期 KB 写入需授权。
- 共享逻辑、公共接口、跨模块或重构：改动前读 [GitNexus 规则](docs/agents/gitnexus.md)；先核对实际仓库索引身份，旧索引名为 `cepingzonghe`。
