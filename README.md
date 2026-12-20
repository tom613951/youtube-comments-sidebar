# YouTube Comments to Sidebar

[![Version](https://img.shields.io/badge/version-3.5-blue.svg)](./youtube-comments-to-side.user.js)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Tampermonkey%20%7C%20Violentmonkey-orange.svg)](#前置要求)

适用于 Tampermonkey / Violentmonkey 的 YouTube 侧边栏评论区脚本。将视频下方评论区重排至右侧，兼容分集列表、分段章节、字幕转写与深浅双色主题。

---

## 功能特性

- **评论区侧置**：隐藏右侧推荐视频信息流，将完整原生评论区挂载至侧边栏，支持随视窗自适应高度与独立滚动。
- **分段与分集原生兼容**：
  - 兼容新版统一「在此视频中」面板（章节 / `PAmodern_transcript_view` 现代转写文稿）、传统章节/转写与 AI 提问面板（`PAyouchat`），采用纯 Flex 自适应高度与单层滚动容器，避免头部或底部输入栏被裁切。
  - 兼容播放列表、课程与合辑（Playlists / Courses / Mix），仅对直接子代 `#container` 应用排版，完整保留列表项横排布局与折叠后的自然头部高度。
- **多面板并存排版**：统一统计所有已展开的 Engagement Panel 与未折叠播放列表，在双面板及三面板并存时动态分配高度预算，为 `PAyouchat` 预留可用内容空间，并按评论区实际视口位置计算高度。
- **主题自适应**：优先读取 YouTube `color-version=v2_0` 的 `--yt-sys-color-baseline--*` 语义变量并回退至 `--yt-spec-*`，准确适配浅色、深色主题与吸顶评论标题栏（`ytd-item-section-renderer#sections > #header`）。
- **硬件加速动效**：视频简介（详情）展开与折叠时，侧边栏高度采用 CSS `cubic-bezier(0.2, 0.9, 0.3, 1)` 过渡。
- **主评论精准挂载与分页隔离**：严格限定迁移 `#panels` 外部的 `ytd-comments#comments`，避免 SPA 切换或冷加载时误抓侧边评论面板空节点；分页延续（Continuation）查询仅针对顶层主评论流，排除子回复节点并设置 2 秒节流锁。
- **响应式与模式守卫**：全屏播放时隐藏侧边栏；直播间尊重原生 `hidden` 状态不占位；窄屏单列模式下自动将评论放回 `#below` 避免随 `#secondary` 隐藏，拉宽回到双列后自动恢复侧置；剧场模式首屏下方保留完整视口高度。
- **布局隔离与低能耗**：评论容器应用 `contain: layout style`；仅监听 `#secondary-inner` 与 watch 根节点状态属性，挂载完成后休眠全局观察器。

---

## 运行流程

```mermaid
flowchart TD
    A[页面导航事件 yt-navigate-finish] --> B{是否为视频页}
    B -- 否 --> C[清理 DOM 状态并休眠观察器]
    B -- 是 --> D[唤醒全局观察器]
    D --> E[展开右侧栏容器 #secondary]
    E --> F[评论区挂载至 #secondary-inner]
    F --> G[休眠高频 MutationObserver]
    G --> H[触发评论区可见性与首次流加载]
    H --> I[动态布局仲裁: 章节/合辑/评论]
    I --> J{多面板并存检测}
    J -- 双面板及以上展开 --> K[动态紧凑布局: 按数量分配高度预算 + 单层滚动]
    J -- 单面板或无 --> L[标准布局: Flex 自适应高度 + 单层滚动]
    K --> M[简介展开联动: CSS Transition 硬件加速]
    L --> M
    M --> N[评论滚动监听: 仅查询顶层 Continuation + 2s 节流锁]
```

---

## 安装使用

### 前置要求
安装以下任意一款浏览器脚本管理器：
- Tampermonkey
- Violentmonkey
- Greasemonkey

### 安装方式
- 直接安装：[安装最新版本 (Raw)](https://raw.githubusercontent.com/tom613951/youtube-comments-sidebar/main/youtube-comments-to-side.user.js)
- 手动安装：复制 [youtube-comments-to-side.user.js](./youtube-comments-to-side.user.js) 源码至脚本管理器新建脚本中保存。

---

## 开源协议

本项目采用 [MIT License](LICENSE) 协议开源。
