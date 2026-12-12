# G7 Experiment Submodule（7年级蒸馒头，HCI-CP-07 Standard 迁移）

蒸馒头完整任务已从旧 Grade7Wrapper（PageRouter 链）迁入 Standard 声明式组装。

## 文件结构

```
g7-experiment/
├── index.tsx              # 子模块定义（既有导出形态）
├── Component.tsx          # Standard 提交管线（L2 trace + answerList 二选一语义 + 末页任务出口）
├── mapping.ts             # 既有映射契约（13 映射页/12 步/末尾压缩）+ Standard 扩展导出
├── declaration.ts         # 13 页任务声明，维护题干、资料、作答约束与素材引用
├── assets/                # 发酵后的面团、三种测量方法和制作流程图集
├── types.ts               # 模块类型
├── context/G7BunContext.tsx       # 模块上下文（页面路由/答案分桶/操作序列/trace 通道）
├── declarative/                   # 组装适配层（值转换/恢复/flush 桥接/实验锁壳）
├── models/                        # 蒸馒头发酵模型（时长 1-8h + 五恒温箱量筒体积表）
├── pages/                         # 13 页
├── components/BunLineChart.tsx    # SVG 折线图（方案选择页）
├── trace/                         # registry 注入 logger/START_PAGE/捕获缝隙
├── generated/                     # 导出产物（sync 防漂移）
├── fixtures/                      # 真实组件操作 fixtures + manifest
└── __tests__/                     # 迁移回归全套
```

## 关键契约（AC04）

- 13 个映射页 = 1 注意事项 + 12 流程页；提交页码 1.01..1.13
  （Page_18 提交页码 1.13）。
- 12 个显示步骤（totalSteps=12）；Flow 进度上报走末尾压缩
  （getPageNumByPageId：Page_18→'12'，P19 结束视图不呈现）。
- 末页 Page_18_Solution_Selection 是方案选择内容页兼任务出口：
  必答（表格/💡/理由）提交成功即 flowContext.onComplete()（Flow 999），
  不是纯完成页。
- 恢复键：后端 pageNum 1..13 经 PAGE_MAPPING 定位（'14' 兼容回落
  Page_18；越界回落注意事项页）。

## 桌面界面 1.4.0

内容区沿用[已确认的原型](../../../docs/g7-bun-ui-prototype/README.md)。页面通过平台框架计时和向前翻页。群聊允许重播和上翻，资料的已读标记与测量方法的放大图都不作为翻页条件。第 5 步的三个想法各需 2 至 300 字，第 6 步的六项评价都需填写。末页点击温度可突出一条曲线，第四个方案起只滚动表格。

实验可在浏览器开发者工具中检查 `[data-bun-3d-state]`。支持 WebGL 2 时加载 3D，无法创建上下文或渲染失败时使用 SVG。两种视图使用相同的体积数据。

本版更新了声明中的说明及素材。发布时需使用 `g7-experiment@1.4.0` 对应的任务包和注册表。离线原型的模拟账户、预览链接和演示计时不参与正式运行。
