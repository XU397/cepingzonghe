# 校园寻踪 Flow 验收

场景和素材由 `src/submodules/g4-campus-experiment/scenes/` 维护。

在仓库根目录构建本地验收产物并启动预览。提交失败回归使用生产构建，因为开发模式允许提交失败后继续。

```bash
VITE_USE_MOCK=1 VITE_BASE=/ VITE_FULLSCREEN_ENABLED=0 npm run build -- --outDir test-results/g4-campus-build
VITE_USE_MOCK=1 npm run preview -- --outDir test-results/g4-campus-build --host 127.0.0.1 --port 4188 --strictPort
```

预览启动后，在另一终端执行：

```bash
ego-browser skill
bash scripts/g4-campus/run-browser-check.sh verify-flow
bash scripts/g4-campus/run-browser-check.sh verify-interactions
```

本目录的 `verify-*.mjs` 使用正式 Flow 路由，测试标签页注入模拟账号、逻辑页恢复、提交和完成响应。共用浏览器配置的脚本请依次运行，避免同一来源下的会话键相互覆盖。带截图的脚本把结果写入 `test-screenshots/g4-campus/`。

状态机和提交回归可用 `npm run test:g4-campus`。更新源素材后运行 `node scripts/g4-campus/optimize-assets.mjs`。
