# 跨仓协作

共享 KB：`D:/myproject/assessment-platform-kb`。跨仓任务先读 `00-index.md`、`VAULT_RULES.md` 和当前需求入口，再按任务读取相关架构、API、术语及排错材料。

- 各仓共用 `需求/YYYY-MM-DD-kebab-case-title/`，复用已有 spec、票据和契约，明确各仓职责、API/数据所有权、依赖和验收。已有材料足够时不另造同义文档。
- 按已授权 spec/票据实施，结果写到票据指定的 `repo-results/`，记录实际版本、验证、跨仓影响和剩余事项。保留已有路径及历史里程碑映射。
- 知识库提供导航；当前代码、schema、API、测试和运行行为用于核实事实。发现与已批准业务契约不符时记录差异，不能据现状静默改写应有语义。
- 默认只写 `inbox/` 或当前 `需求/<change-id>/`；长期知识区更新需要明确授权。归档遵循 KB 权限与 closeout 规则。
- Obsidian 运行时优先 CLI 检索，显式指定 `vault="assessment-platform-kb"` 和 `path=`；批量编辑可直接用文件系统。CLI 不在 PATH 时使用 `D:/Program Files/Obsidian/Obsidian.exe`。
