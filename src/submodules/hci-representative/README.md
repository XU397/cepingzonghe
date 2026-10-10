# hci-representative（隔离代表页，非生产子模块）

本目录是需求 `2026-10-07-hci-submodule-standardization-refactor` 票据
HCI-CP-01 的交付物：用公共交互组件 + 稳定实例声明组装的可运行代表页。

**本模块不注册进 `src/submodules/registry.ts`**（未接入生产 Flow 路由）；
验证通过直接渲染 `Component.tsx` 的组件测试完成，不触碰真实后端。

## 结构

- `declaration.ts`：任务/页面/实例声明（唯一维护源）。稳定逻辑页 ID
  `hci_rep_interactive_page` 与提交页码（mapping 生成 `1.01`）是不同字段。
- `mapping.ts`：提交页码/页序配置（`SUBMODULE_MAPPING_CONFIG`）。
- `Component.tsx`：AssessmentPageFrame + usePageSubmission（l2-trace 模式）
  统一提交接线；trace 元数据与任务校验器消费 generated/ 同源产物。
- `pages/RepresentativePageBody.tsx`：按声明渲染公共组件实例。
- `generated/`：`npm run export:hci-contract-package` 的运行时副本
  （registry 与字面量 hash），由 sync 测试保护，**不要手改**。

## 生成命令

```bash
npm run export:hci-contract-package
```

声明变更后必须重跑该命令，否则
`src/shared/assembly/__tests__/representativeContractPackageSync.test.ts`
会以同版本漂移失败。

注意：`npm run build`（vite）会清空 `dist/`，因此合同包导出需要在
build 之后重跑；导出是确定性输出（相同声明得到相同 bundleHash），
重跑即恢复。`generated/` 运行时副本不受 build 影响。
