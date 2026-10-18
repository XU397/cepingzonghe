# HCI科学探究监测平台 - 设计系统规范

> 版本: 1.0  
> 更新日期: 2026-02-11  
> 适用范围: 小学4年级 & 初中7年级科学探究测评模块

---

## 1. 设计概述

### 1.1 项目定位

HCI科学探究监测平台是一个面向小学生的交互式科学测评系统，通过游戏化的互动实验评估学生的科学探究能力。

### 1.2 用户画像

- **小学4年级学生**: 9-10岁，注意力集中时间约15-20分钟，偏好鲜艳色彩和动画效果
- **初中7年级学生**: 12-13岁，具备基础逻辑思维能力，偏好简洁现代的界面

### 1.3 设计理念

**"Playful Learning"** - 在玩中学，通过卡通友好的视觉设计降低测评焦虑，提升参与感。

---

## 2. 色彩系统

### 2.1 主色调 (Primary Colors)

基于现有 flow 架构的 cartoon 色彩体系，采用明亮活泼的卡通配色：

| Token                 | 色值      | 用途      | 使用场景                             |
| --------------------- | --------- | --------- | ------------------------------------ |
| `--cartoon-primary`   | `#59c1ff` | 主品牌色  | 主要按钮、选中状态、强调元素         |
| `--cartoon-secondary` | `#ffce6b` | 辅助色    | 次要按钮、高亮、标签                 |
| `--cartoon-green`     | `#67d5b5` | 成功/正面 | 正确答案、完成状态、确认按钮         |
| `--cartoon-red`       | `#ff8a80` | 错误/警告 | 错误提示、删除操作、警示信息         |
| `--cartoon-dark`      | `#2d5b8e` | 深色标题  | 页面标题、重要文本、深色背景上的文字 |

### 2.2 功能色扩展

| Token             | 色值      | 用途               |
| ----------------- | --------- | ------------------ |
| `--color-info`    | `#1976d2` | 信息提示、链接     |
| `--color-warning` | `#ff9800` | 警告信息、注意事项 |
| `--color-success` | `#4caf50` | 成功状态、进度完成 |
| `--color-error`   | `#d32f2f` | 错误状态、验证失败 |

### 2.3 中性色 (Neutral Colors)

| Token                | 色值      | 用途               |
| -------------------- | --------- | ------------------ |
| `--text-primary`     | `#333333` | 主要文本           |
| `--text-secondary`   | `#666666` | 次要文本、说明文字 |
| `--text-tertiary`    | `#999999` | 占位符、禁用文本   |
| `--border-light`     | `#e3eaf3` | 浅色边框、分割线   |
| `--border-medium`    | `#cfd8dc` | 中等边框           |
| `--background-main`  | `#f5f5f5` | 主背景色           |
| `--background-card`  | `#ffffff` | 卡片背景           |
| `--background-frame` | `#f5f7fb` | Frame 容器背景     |

### 2.4 背景渐变

```css
/* 页面主背景 - 柔和的蓝紫渐变 */
--bg-gradient-start: #667eea;
--bg-gradient-end: #764ba2;

/* 实际使用 */
background: linear-gradient(135deg, var(--bg-gradient-start) 0%, var(--bg-gradient-end) 100%);
```

### 2.5 色彩使用原则

#### 2.5.1 对比度要求

- **正文文字与背景**: 最小对比度 4.5:1
- **大号文字 (18px+)**: 最小对比度 3:1
- **交互元素**: 必须有明显的视觉区分

#### 2.5.2 色彩语义

- **蓝色系**: 主要操作、品牌识别、信息传达
- **黄色/橙色**: 注意、提示、高亮
- **绿色**: 成功、确认、正面反馈
- **红色**: 错误、警告、负面反馈

#### 2.5.3 避免的做法

- ❌ 仅用颜色传达信息（必须配合图标或文字）
- ❌ 过多鲜艳色彩堆砌（最多3种主色）
- ❌ 低对比度文字（如浅灰文字配白色背景）

---

## 3. 布局系统

### 3.1 Frame 容器架构

基于 flow 架构的整体布局规范：

```
┌─────────────────────────────────────────────────────────┐
│                    Page Frame (1280×750)                │
│  ┌──────────┬─────────────────────────────────────────┐ │
│  │          │                                         │ │
│  │  Sidebar │          内容区域 (Content Area)         │ │
│  │ (100px)  │          - 子模块内容呈现区              │ │
│  │          │          - 最大宽度: 1180px              │ │
│  │          │                                         │ │
│  └──────────┴─────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

### 3.2 尺寸规范

| 元素           | 尺寸              | 说明               |
| -------------- | ----------------- | ------------------ |
| Frame 容器     | 1280×750px        | 主内容区域固定尺寸 |
| 侧边栏宽度     | 100px             | 步骤导航/模块导航  |
| 内容区域内边距 | 20-40px           | 根据内容密度调整   |
| 内容区最大宽度 | 1180px            | 内容容器最大宽度   |
| Frame 圆角     | 18-20px           | 容器圆角           |
| Frame 边框     | 3px solid #ffd93d | 金黄色边框         |

### 3.3 间距系统 (Spacing)

基于 4px 网格系统：

| Token         | 值   | 用途               |
| ------------- | ---- | ------------------ |
| `--space-xs`  | 4px  | 图标间距、紧凑元素 |
| `--space-sm`  | 8px  | 组件内部间距       |
| `--space-md`  | 16px | 组件间间距         |
| `--space-lg`  | 24px | 区块间距           |
| `--space-xl`  | 32px | 大区块分隔         |
| `--space-2xl` | 48px | 页面级间距         |

### 3.4 阴影系统

```css
/* Frame 容器阴影 */
--frame-shadow: 0 20px 50px rgba(255, 193, 7, 0.2);

/* 卡片阴影 - 轻 */
--shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.08);

/* 卡片阴影 - 中 */
--shadow-md: 0 4px 16px rgba(0, 0, 0, 0.1);

/* 卡片阴影 - 重 */
--shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.12);

/* 按钮阴影 */
--button-shadow: 0 8px 20px rgba(89, 193, 255, 0.35);
```

### 3.5 响应式断点

虽然主要面向桌面端 (1280×720+)，但需保证基础响应式：

| 断点    | 宽度        | 适配说明               |
| ------- | ----------- | ---------------------- |
| Desktop | ≥1280px     | 标准布局               |
| Laptop  | 1024-1279px | 紧凑布局，侧边栏可折叠 |
| Tablet  | 768-1023px  | 堆叠布局，触摸优化     |

---

## 4. 字体系统

### 4.1 字体选择

**中文优先**: 系统默认中文字体栈

```css
/* 标题字体 */
--font-heading:
  -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
  'Microsoft YaHei', sans-serif;

/* 正文字体 */
--font-body:
  -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
  'Microsoft YaHei', sans-serif;

/* 英文装饰字体 (可选) */
--font-display: 'Baloo 2', 'Comic Neue', cursive;
```

### 4.2 字号规范

| 层级     | 大小    | 行高 | 字重 | 用途               |
| -------- | ------- | ---- | ---- | ------------------ |
| 页面标题 | 28-32px | 1.3  | 700  | 页面主标题         |
| 区块标题 | 22-24px | 1.4  | 600  | 区块标题、卡片标题 |
| 小标题   | 18-20px | 1.4  | 600  | 子标题、步骤标题   |
| 正文大   | 16px    | 1.6  | 400  | 重要正文           |
| 正文     | 14px    | 1.6  | 400  | 默认正文           |
| 辅助文字 | 12px    | 1.5  | 400  | 说明、标签         |
| 最小文字 | 11px    | 1.4  | 400  | 注释、时间戳       |

### 4.3 字体颜色

| 用途     | 颜色      | 场景             |
| -------- | --------- | ---------------- |
| 主要文本 | `#333333` | 正文、标题       |
| 次要文本 | `#666666` | 说明、描述       |
| 辅助文本 | `#999999` | 占位符、禁用     |
| 链接文本 | `#1976d2` | 可点击链接       |
| 反白文本 | `#ffffff` | 深色背景上的文字 |

---

## 5. 组件规范

### 5.1 按钮 (Button)

#### 主要按钮 (Primary Button)

```css
.button-primary {
  background: var(--cartoon-primary, #59c1ff);
  color: white;
  border: none;
  border-radius: 14px;
  padding: 14px 32px;
  font-size: 16px;
  font-weight: 600;
  box-shadow: 0 8px 20px rgba(89, 193, 255, 0.35);
  transition: all 0.2s ease;
  cursor: pointer;
}

.button-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 24px rgba(89, 193, 255, 0.45);
}

.button-primary:active {
  transform: translateY(0);
}

.button-primary:disabled {
  background: #cfd8dc;
  box-shadow: none;
  cursor: not-allowed;
}
```

#### 次要按钮 (Secondary Button)

```css
.button-secondary {
  background: white;
  color: var(--cartoon-primary, #59c1ff);
  border: 2px solid var(--cartoon-primary, #59c1ff);
  border-radius: 14px;
  padding: 12px 30px;
  font-size: 16px;
  font-weight: 600;
  transition: all 0.2s ease;
  cursor: pointer;
}

.button-secondary:hover {
  background: rgba(89, 193, 255, 0.1);
}
```

#### 成功/确认按钮

```css
.button-success {
  background: var(--cartoon-green, #67d5b5);
  color: white;
  border-radius: 14px;
  box-shadow: 0 8px 20px rgba(103, 213, 181, 0.35);
}
```

#### 警告/删除按钮

```css
.button-danger {
  background: var(--cartoon-red, #ff8a80);
  color: white;
  border-radius: 14px;
  box-shadow: 0 8px 20px rgba(255, 138, 128, 0.35);
}
```

### 5.2 卡片 (Card)

```css
.card {
  background: var(--card-background, #ffffff);
  border-radius: 18px;
  padding: 24px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  border: 1px solid var(--border-light, #e3eaf3);
}

.card-interactive {
  cursor: pointer;
  transition: all 0.2s ease;
}

.card-interactive:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
```

### 5.3 输入框 (Input)

```css
.input {
  border: 2px solid var(--border-light, #e3eaf3);
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 16px;
  background: white;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.input:focus {
  border-color: var(--cartoon-primary, #59c1ff);
  outline: none;
  box-shadow: 0 0 0 3px rgba(89, 193, 255, 0.2);
}

.input-error {
  border-color: var(--color-error, #d32f2f);
}

.input-error:focus {
  box-shadow: 0 0 0 3px rgba(211, 47, 47, 0.2);
}
```

### 5.4 标签/徽章 (Badge)

```css
.badge {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.badge-primary {
  background: rgba(89, 193, 255, 0.15);
  color: var(--cartoon-dark, #2d5b8e);
}

.badge-success {
  background: rgba(103, 213, 181, 0.15);
  color: #2e7d32;
}

.badge-warning {
  background: rgba(255, 206, 107, 0.2);
  color: #e65100;
}
```

---

## 6. 交互规范

### 6.1 动画与过渡

| 类型     | 时长      | 缓动函数                     | 用途               |
| -------- | --------- | ---------------------------- | ------------------ |
| 微交互   | 150ms     | ease-out                     | 按钮悬停、颜色变化 |
| 标准过渡 | 200ms     | ease                         | 卡片悬停、展开收起 |
| 页面切换 | 300ms     | ease-in-out                  | 页面转场、模态框   |
| 复杂动画 | 400-500ms | cubic-bezier(0.4, 0, 0.2, 1) | 引导动画、庆祝效果 |

### 6.2 悬停状态

- **按钮**: 上移 2px，阴影加深
- **卡片**: 上移 4px，阴影扩散
- **链接**: 颜色加深，可选下划线
- **输入框**: 边框颜色变为主色

### 6.3 聚焦状态 (Focus)

```css
/* 聚焦环 - 符合可访问性标准 */
:focus-visible {
  outline: 3px solid var(--cartoon-primary, #59c1ff);
  outline-offset: 2px;
}

/* 输入框聚焦 */
input:focus,
textarea:focus,
select:focus {
  border-color: var(--cartoon-primary, #59c1ff);
  box-shadow: 0 0 0 3px rgba(89, 193, 255, 0.2);
}
```

### 6.4 触摸目标

- **最小触摸区域**: 44×44px
- **推荐触摸区域**: 48×48px
- **按钮间距**: 最小 8px

---

## 7. 可访问性 (Accessibility)

### 7.1 色彩可访问性

- 所有文字与背景对比度 ≥ 4.5:1
- 不只使用颜色传达信息（配合图标、文字）
- 提供高对比度模式支持

### 7.2 键盘导航

- 所有交互元素可通过 Tab 键访问
- 焦点顺序符合视觉顺序
- 提供可见的焦点指示器

### 7.3 屏幕阅读器

- 图片必须提供 alt 文本
- 按钮使用 aria-label（特别是图标按钮）
- 错误信息使用 role="alert"
- 表单控件关联 label

### 7.4 动画偏好

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 8. 内容呈现规范

### 8.1 文本内容

- **小学4年级**: 使用简单句子，避免复杂术语
- **初中7年级**: 可适当使用专业词汇，但需解释
- **行长度**: 每行 45-75 个字符（中文约 20-35 字）
- **段落长度**: 控制在 3-4 行以内

### 8.2 图片与图标

- **图标库**: 使用 Lucide 或 Heroicons（SVG）
- **图标尺寸**: 默认 24×24px（按钮），20×20px（内联）
- **图片比例**: 常用 16:9, 4:3, 1:1
- **图片格式**: 优先使用 SVG，照片使用 WebP

### 8.3 表单设计

- **标签位置**: 上方或左侧对齐
- **输入框高度**: 44-48px（触摸友好）
- **错误提示**: 实时验证，即时反馈
- **必填标记**: 使用红色星号 \* 标注

---

## 9. 模块特定规范

### 9.1 4年级模块 (g4-experiment)

**特点**: 更活泼、更卡通化

- 使用更大的圆角 (20-24px)
- 更多动画效果
- 图标尺寸更大 (28-32px)
- 按钮更醒目

### 9.2 7年级模块 (grade-7-tracking / g8-mikania / g8-pv-sand)

**特点**: 稍微收敛，更现代

- 标准圆角 (16-18px)
- 动画更克制
- 标准图标尺寸 (20-24px)
- 更专业的数据可视化

### 9.3 通用子模块规范

所有子模块必须遵循：

- Frame 容器内的布局约束
- 共享的提交按钮样式
- 统一的错误提示样式
- 一致的加载状态

---

## 10. CSS 变量参考

### 10.1 完整变量表

```css
:root {
  /* 主色调 */
  --cartoon-primary: #59c1ff;
  --cartoon-secondary: #ffce6b;
  --cartoon-green: #67d5b5;
  --cartoon-red: #ff8a80;
  --cartoon-dark: #2d5b8e;
  --cartoon-light: #e6f7ff;

  /* 功能色 */
  --color-info: #1976d2;
  --color-success: #4caf50;
  --color-warning: #ff9800;
  --color-error: #d32f2f;

  /* 中性色 */
  --text-primary: #333333;
  --text-secondary: #666666;
  --text-tertiary: #999999;
  --border-light: #e3eaf3;
  --border-medium: #cfd8dc;
  --background-main: #f5f5f5;
  --background-card: #ffffff;
  --background-frame: #f5f7fb;

  /* 布局 */
  --frame-max-width: 1280px;
  --frame-height: 750px;
  --frame-border-color: #ffd93d;
  --frame-border-width: 3px;
  --frame-border-radius: 20px;
  --frame-shadow: 0 20px 50px rgba(255, 193, 7, 0.2);
  --nav-width: 100px;

  /* 间距 */
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;
  --space-2xl: 48px;

  /* 阴影 */
  --shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.08);
  --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.12);
  --button-shadow: 0 8px 20px rgba(89, 193, 255, 0.35);

  /* 字体 */
  --font-heading:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei', sans-serif;
  --font-body:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei', sans-serif;

  /* 圆角 */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 18px;
  --radius-xl: 24px;
  --radius-full: 999px;

  /* 过渡 */
  --transition-fast: 150ms ease;
  --transition-normal: 200ms ease;
  --transition-slow: 300ms ease;
}
```

---

## 11. 设计检查清单

### 11.1 交付前检查

#### 视觉质量

- [ ] 未使用 emoji 作为图标
- [ ] 所有图标来自一致的图标集
- [ ] 悬停状态不引起布局偏移
- [ ] 使用主题色直接，而非 var() 包装

#### 交互

- [ ] 所有可点击元素有 cursor-pointer
- [ ] 悬停状态有明显视觉反馈
- [ ] 过渡动画平滑 (150-300ms)
- [ ] 聚焦状态可见（键盘导航）

#### 色彩与对比度

- [ ] 正文文字对比度 ≥ 4.5:1
- [ ] 玻璃/透明元素在亮色模式下可见
- [ ] 边框在两种模式下可见
- [ ] 测试亮色和暗色模式

#### 布局

- [ ] 浮动元素与边缘有适当间距
- [ ] 无内容被固定导航栏遮挡
- [ ] 响应式适配 1280px、1440px
- [ ] 移动端无横向滚动

#### 可访问性

- [ ] 所有图片有 alt 文本
- [ ] 表单输入有关联 label
- [ ] 颜色不是唯一的指示器
- [ ] 尊重 prefers-reduced-motion

---

## 12. 参考资源

### 12.1 现有实现参考

- `src/shared/styles/page-frame.css` - Frame 容器样式
- `src/submodules/g8-mikania-experiment/styles/variables.css` - CSS 变量定义
- `src/modules/grade-7-tracking/styles/` - 模块样式参考

### 12.2 相关文档

- [ui-ux-pro-max Skill](https://skills.sh/nextlevelbuilder/ui-ux-pro-max-skill) - 设计指南来源
- [WCAG 2.1](https://www.w3.org/WAI/WCAG21/quickref/) - 可访问性标准

---

## 13. 更新日志

| 版本 | 日期       | 更新内容                                                  |
| ---- | ---------- | --------------------------------------------------------- |
| 1.0  | 2026-02-11 | 初始版本，整合现有 flow 架构色彩与 ui-ux-pro-max 设计指南 |

---

## 附录: 快速参考卡

### 颜色速查

```
主色:    #59c1ff (蓝)
辅助:    #ffce6b (黄)
成功:    #67d5b5 (绿)
错误:    #ff8a80 (红)
标题:    #2d5b8e (深蓝)
文本:    #333333 (黑)
边框:    #e3eaf3 (浅灰)
背景:    #f5f5f5 (灰白)
```

### 间距速查

```
4px  - 图标间距
8px  - 组件内部
16px - 组件之间
24px - 区块间距
32px - 大区块
48px - 页面级
```

### 圆角速查

```
8px  - 小元素 (标签、输入框)
12px - 中等 (按钮)
18px - 大元素 (卡片)
24px - 超大 (模态框)
999px - 胶囊形
```

## 香蕉变黑子模块的局部外观

- 方向（用户确认，2026-10-15）：以原版截图为基线做审美优化，保留橙黄风格、教学素材、页面结构和测评规则。
- 外观由 `src/submodules/g8-banana-browning-experiment/styles/InteractiveFields.module.css` 和该模块页面/实验 CSS Modules 管理；共享组件继续管理值、采集与操作流程。
- 共享交互的可选 `classNames` 是具名呈现入口；未传时使用共享默认样式。不通过全局选择器或 `!important` 覆盖其他模块。
- 实验先展示两种产地、三种温度的六个条件，底部依次放重置、天数步进器和开始实验；六条件保持同等视觉权重。
- 开始实验沿用橙色主按钮；步进和重置沿用灰蓝色，焦点和禁用状态必须可辨。
- 文本输入按任务用途安排：想法卡提供大面积独立输入区，优缺点输入与三组材料对齐；字数显示使用声明中的既有上限。
- 绿色勾选仅表示已有填写，不表示答案正确或已经提交；当前编辑焦点仍用橙色表达。
- 单选、多选保留可见原生标记，整行标签可点；选中同时通过标记、边框和底色表达。
- 较矮桌面视口为固定计时器和下一步按钮留出空间，题干、输入和字数提示不得被遮挡。
- 学生阅读优先：主要正文和操作说明使用 18–20px，作答内容使用 20px；较矮视口通过滚动承载长内容，不缩小文字来塞入一屏。
- 仅强调阅读动作、作答要求与记录要求，不用强调色暗示题目答案；原有题干和教学内容保持完整。
- 实验说明中的加减、开始实验和重置使用与真实控件同源的 CSS 示意，保持颜色和符号对应。说明示意不可点击、不可聚焦，不产生重复操作或采集事件。
- 优缺点评估在 1280×800、1440×900 桌面视口中一屏显示三组材料和六个输入框；保持正文与输入字号，通过间距和图片区弹性高度分配空间，输入框不得越过右边界或落到下一步按钮下方。
- 样板页面：`Page09BananaBrowningSimulationMain`、`Page10SimulationQuestion1`、`Page06BananaBrowningDesign` 和 `Page07BananaBrowningEvaluation`。

## 蜂蜜黏度子模块的局部外观

- 方向（用户确认，2026-10-15）：沿用香蕉模块已确认的可读性与操作对应标准，保留蜂蜜蓝绿配色、金黄色量筒、原题内容、教学素材和流程。
- 主要正文与实验说明至少 18px，作答文字 20px；天气日历与图表坐标等密集标注至少 16px，字数提示 14px。蜂蜜对话正文使用 18px，由模块设置共享对话组件的可选字号变量。
- 蜂蜜外观由本模块 `InteractiveFields.module.css`、`ExperimentPresentation.module.css` 及页面 CSS Modules 管理，状态、收集与提交沿用共享实现。
- 实验面板保留四量筒和绿色计时条，下方按重置、温度步进器、计时开始排列；说明中的加减、计时开始、重置和时间框使用同源 CSS 的非交互示意。
- 保留蜂蜜的运行锁：落球期间温度、开始和重置均不可操作；解锁后重置只清结果、保留已选温度。此项与香蕉任务存在原有差异。
- 1280×800、1440×900 下，方案设计三输入区和方法评估六输入框优先一屏完整显示，并与固定下一步留出空间；通过弹性图示高度、移除重复套框与重复指令分配空间，不缩小作答文字。
- 重点强调阅读动作、作答要求和记录要求，不给候选答案追加暗示；绿色填写勾选只表示已填。资料阅读六选项完整保留。
- 方案图表完整展示四条曲线与坐标轴；彩色线条保留，图例文字用深色，避免浅黄色标签难读。

## 蒸馒头子模块的局部外观

- 方向（用户确认，2026-10-16）：沿用香蕉与蜂蜜已确认的标准，保留蓝绿风格、原题内容和面团教学素材；主要正文及操作说明 18–20px，作答 20px，重要阅读与作答要求突出。
- 外观由蒸馒头模块的 CSS Modules 及共享组件已有的具名呈现入口管理，不改变其他模块的样式或数据契约。
- 方案设计三个独立输入区与方法评估六个输入框在 1280×800、1440×900 下一屏完整展示；通过三列、弹性图片和留白分配空间，不缩小文字，字数与必答规则沿用原声明。
- 实验保留五种温度、初始 70ml 和 1–8 小时参数域；底部按重置、时间步进、计时开始排列，黄色加减、蓝色开始、红色重置与浅黄色体积读数沿用原控件配色，并在说明中使用同源 CSS 的非交互标记。
- 保留 1500ms 运行锁和重置回 1 小时的任务差异。读数沿用原模型即时展示本次结果的行为，膨胀演示期间显示状态说明，避免把目标读数误解为动画的实时值。
- 六因素与五份资料完整保留，阅读引导与选项操作说明不遗漏；假设比较卡中的温度与时间分别成行。五条原图表曲线、数据和任务末页出口不变。
- 三条方案与表头完整同屏，第四条及更多只在表格区域内滚动，表头固定；新增按钮放在表格标题旁。新增行不改变左侧图表高度，理由框保持完整可见；较长答案在输入框内滚动，保持原有值与上限（用户确认，2026-10-16）。

## 四年级火车购票的路线沙盘

- 方向（用户确认，2026-10-18）：采用 A「轻立体交通沙盘」，路线分析与出发站推荐共用同一套地图画面，保留原题、五条路线、各段距离、给定总里程、必填与正数规则。
- 外观由四年级模块的 `G4RouteCanvas`、`SandboxVehicle` 和 `RouteSandbox.module.css` 管理。共享 `DeclarativeRouteMap` 的可选 `presentation.renderCanvas` 仅提供只读地图材料；路线按钮、里程输入、快照、采集和提交仍由共享机制管理。未提供该呈现入口时保持共享默认画面。
- 车站、住宅及小车使用已确认原型的透明图片；南充北站为正面，南充站为独立三分之四视角。道路、地点与距离文字、标注引线均使用 SVG，不能将生图中的连线或数字当作题目数据。
- 路线选择在左侧纵向排列；路程表内嵌右上空白区域。地名 21px、分段距离 19px、表格 18px、输入 19px，通过间距和图像尺度适配桌面，不缩小正文或作答字。
- 按用户确认将两页沙盘高度各增加 32px；固定下一步可接近或覆盖少量背景，但不能遮挡距离数字、车辆、读数表及作答区。
- 每个距离标签用同色细虚线连接对应彩色路段，避免避碰后被误认为灰色支路的读数。标签与车站、表格及行驶车辆相互避让。
- 小巴使用八方向图片，SVG 沿原路线定位并按切线选择朝向；约 6.8 秒循环仅帮助跟踪路线，不表达真实速度或行程时间。再次查看同一路线保留原 SELECT_ANSWER 记录，并重新演示；填写里程不重启动画。
- 暂停与播放只影响画面，不改变答案或生成动画事件。减少动态效果时默认暂停；提交锁定时控件与动画一起锁定，卸载和隐藏页面时清理动画。
- 方案实施只调整两个地图页面的必要间距与栏宽；原页面指令、推荐选项、理由框、字段 ID、声明版本、恢复键及数据采集标准不变。

## 登录页的局部外观

- 方向（用户确认，2026-10-18）：采用“登录页-01 / 02 升级 · 一起走进探索”，保留机构蓝色页眉、左侧探索场景、右侧登录区，使用统一的双栏画布；本轮只优化桌面，暂不扩展手机布局。
- 机构标志是原有品牌资产，不使用生图重绘；探索插画由生图模型生成，项目素材为 `src/assets/images/login-exploration-book.png`，配图不承担表单、标题或业务状态。
- 外观由 `src/styles/LoginPage.module.css` 管理，只在登录页根节点内设置变量与样式，不修改全局页面样式。样板入口为 `src/pages/LoginPage.jsx`。
- 账号及密码输入使用 20px，字段标签与说明使用 18px，错误提示使用 16px；按钮与输入框高度至少 56px，保留清晰的键盘焦点和等待状态。
- 平台高亮标题、主标题、副标题、登录框标题、Logo 类型与位置继续由原后台配置控制，不将示例文案写死。长文本完整换行，不省略或缩小字号；空副标题不占位。
- 保留原账号密码校验、后台及环境变量免密开关、免密提交策略、60 秒限流、登录成功回调与 Session cookie 请求；错误与等待状态不得清空学生已输入的内容。

### 四年级行动安排：彩色木质教具（2026-10-18）

- 沿用已确认的C方向：木框、深色嵌板和浅色编号牌；活动条只显示1—5，不显示刻度或轨道名称。活动名称、原题和时长仍由原声明提供，拖动时显示名称。
- 每分钟仍为40px，五项总宽40/400/80/80/240px；素材、跟手、吸附预览、放置、演示和只读评估均采用52px条高，禁止缩放条块来容纳页面。
- 两套方案同页纵向排列，顶部共用一组活动条；各方案保留原实例、摆放区、重置和总用时输入，不能以切换方案隐藏其中一套。操作及采集沿用共享编排板，不复制私有拖拽实现。
- 共享编排板新增可选呈现几何、吸附预览和横向可滚动容器；默认布局、整分钟吸附、重复/重叠、移回移除、取消/区域外结局、指针归属与提交收尾保持原契约。木质外观只在g4 CSS Modules中生效。
- 系统演示先摆放，再模拟聚焦、光标和1→19逐位输入；重播先清空，切页停止动画。不将系统演示记为学生文本输入或拖拽。
- 四年级不再覆盖共享的750px标准高度，仅用max-height限制矮屏可用空间；内容由框内区域承载，不撑高外框。主要文字保持18—20px，输入和下一步避免互相遮挡。
- 题目声明、活动时长、MarkObject、采集registry/合同、作答必填规则及原有截图/提交入口保持不变。共用活动条沿用现有来源/目标实例字段记录真实落点；历史双素材夹具保留，另加共用素材的真实交互夹具。
- 行动安排三页移除重复叠加的框内底部留白，保持标准外框和文字、木条尺寸；在1280×800、1366×768、1440×900下完整呈现内容，不出现框架滚动条，不靠隐藏溢出来截断内容。
