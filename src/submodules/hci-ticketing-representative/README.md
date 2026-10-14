# hci-ticketing-representative（HCI-CP-04 购票代表页，隔离验证）

四年级火车购票三个公共机制的配置接入代表页（隔离模块，**不注册**进
`src/submodules/registry.ts`，不影响生产 Flow 路由；g4 源模块迁移归 CP-08+）。

## 组成

- `declaration.ts`：任务声明唯一维护源。站点/路线/分段里程（g4 routeData）、
  5 车次表与筛选条件材料（g4 trainSchedules/Page10）、计价规则（g4 Page11）
  原样进入声明配置；必答规则沿用 g4 提交约束。
- `mapping.ts`：逻辑页 `hci_ticketing_page` ↔ 提交页码 `1.01` 绑定。
- `Component.tsx`：AssessmentPageFrame + usePageSubmission（l2-trace）统一
  提交链；trace 元数据与任务校验器消费 `generated/` 同源产物；提交等待
  窗口锁定（CP-03 F3 模式）；blocked 提交留痕（actor=student）。
- `pages/TicketingRepresentativeBody.tsx`：按声明渲染
  DeclarativeRouteMap / DeclarativeConditionFilter（×2）/ DeclarativePricingKeyboard。
- `generated/`：合同包导出的运行时副本（提交进仓，sync 测试防漂移）。
- `fixtures/`：真实组件操作 fixture + manifest（防漂移 + UPDATE 单一成功路径）。

## 机制与合同（hci-common-l2-contract v1.1.0，未升版）

| 机制 | 组件 | 事件族 | 快照 |
|---|---|---|---|
| 地图路线 | `hci.map.route@1.0.0` | SELECT_ANSWER（改选链）+ TEXT_*（派生里程字段 `<fieldId>__mileage_<routeId>`） | `{selectedRouteId, mileages}` |
| 条件筛选 | `hci.filter.condition@1.1.0` | multiple（默认）：CHECKBOX_TOGGLE（整组前后快照）；single（本页推荐车次实例，g4 Page11 语义）：SELECT_ANSWER（替换/重复点击保持） | `{selectedItemIds}`（single 至多一项） |
| 计价键盘 | `hci.pricing.keyboard@1.0.0` | TEXT_*（派生字段 `<fieldId>__calc_process` / `<fieldId>__total_price`；键盘无 composition，总价输入保留 IME 语义；flush 后续写以新会话收尾全文） | `{calculationProcess, totalPrice}` |

零新事件族：三个机制全部消费合同既有事件（SELECT_ANSWER/CHECKBOX_TOGGLE/
TEXT_*），新增 metadata 键（source_instance_id/item_label/checked）在 v1.1.0
metadata 开放集内。

## 导出与再生成

- `npm run build` 后必须重跑 `npm run export:hci-contract-package`
  （vite build 清空 dist/；导出确定性，bundleHash 复现）。
- fixture 再生成：`HCI_UPDATE_FIXTURES=1 npx vitest run
  src/submodules/hci-ticketing-representative/__tests__/operationFixtures.test.tsx`
  （UPDATE 模式单一成功路径：全部生成+校验通过才写盘并刷 manifest）。
