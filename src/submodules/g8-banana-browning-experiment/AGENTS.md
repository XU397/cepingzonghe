# G8 BANANA BROWNING SUBMODULE KNOWLEDGE BASE

## CONVENTIONS

- 页面元数据统一维护在 `mapping.ts`。
- 仅通过 `AssessmentPageFrame` 走提交流程。
- 页面交互日志统一通过 context 的 `logOperation` 记录，页面组件不得直连提交 API。

## ANTI-PATTERNS

- 在页面组件里手写 pageNumber 或 target prefix。
- 直接调用 `/stu/saveHcMark`。
- 用页面局部不稳定函数替换 context 的 stable `logOperation`。
