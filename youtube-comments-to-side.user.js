// ==UserScript==
// @name         YouTube 评论移至右侧
// @namespace    https://github.com/tampermonkey-scripts
// @version      3.5
// @description  将 YouTube 评论区移至右侧侧边栏，适配 YouTube 新版 color-version v2_0 色彩变量与统一章节/转写/提问面板，修复播放列表/课程/合辑横排布局与折叠裁切，多面板智能共存，兼容 SPA 切换、剧场模式、窄屏与直播间
// @author       Antigravity
// @match        https://www.youtube.com/*
// @match        https://youtube.com/*
// @icon         https://www.youtube.com/favicon.ico
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const LOG = '[YT-Comments-Sidebar]';
  const STYLE_ID = 'yt-comments-sidebar-v35-style';
  const WATCH_SEL = ':is(ytd-watch-flexy, ytd-watch-grid)';
  const TWO_COL_SEL = ':is(ytd-watch-flexy[is-two-columns_], ytd-watch-grid):not([fullscreen])';
  const EXPANDED_PANEL_SEL =
    'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]:not([target-id="engagement-panel-comments-section"])';

  // =========================================================================
  // 1. 样式系统：v2_0 色彩变量适配 + Flex 自适应卡片 + 双列/单列/剧场/全屏守卫
  // =========================================================================
  const CSS = `
    /* --- 隐藏右侧推荐视频（仅视频页生效） --- */
    ${WATCH_SEL} #secondary #related {
      display: none !important;
    }

    /* --- 隐藏 YouTube 原生侧边评论面板，防止与移动后的主评论冲突 --- */
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"] {
      display: none !important;
    }

    /* --- 全屏模式安全隐藏侧边栏 --- */
    ${WATCH_SEL}[fullscreen] #secondary {
      display: none !important;
    }

    /* --- 双列桌面布局增强（仅在 YouTube 判定为双列模式时生效，窄屏自动回退单列） --- */
    ${TWO_COL_SEL} #columns:is(.ytd-watch-flexy, .ytd-watch-grid) {
      display: flex !important;
      flex-direction: row !important;
    }
    ${TWO_COL_SEL} #primary:is(.ytd-watch-flexy, .ytd-watch-grid) {
      flex: 1 1 0% !important;
      min-width: 0 !important;
      max-width: none !important;
    }
    ${TWO_COL_SEL} #secondary:is(.ytd-watch-flexy, .ytd-watch-grid) {
      display: block !important;
      visibility: visible !important;
      min-width: 320px !important;
      width: var(--ytd-watch-flexy-sidebar-width, 420px) !important;
      max-width: 650px !important;
      flex: 0 0 var(--ytd-watch-flexy-sidebar-width, 420px) !important;
      padding-left: 24px !important;
      box-sizing: content-box !important;
    }
    ${WATCH_SEL} #secondary-inner {
      display: flex !important;
      flex-direction: column !important;
      visibility: visible !important;
    }

    /* --- 窄屏单列模式：保持自然上下排布，不挤压元数据区域 --- */
    ytd-watch-flexy:not([is-two-columns_]):not([fullscreen]) #secondary {
      min-width: 0 !important;
      width: auto !important;
      max-width: none !important;
      padding-left: 0 !important;
    }

    /* =====================================================================
       2. 分段区块 / Engagement Panels 通用内嵌卡片化（纯 Flex 布局，无硬编码高度扣减）
       涵盖：统一「在此视频中」面板（章节/现代转写 PAmodern_transcript_view）、
             传统章节/转写、AI 提问（PAyouchat）、课程/剧集等
       ===================================================================== */
    ${WATCH_SEL} #secondary #panels {
      width: 100% !important;
      display: flex !important;
      flex-direction: column !important;
      height: auto !important;
      min-height: 0 !important;
      max-height: none !important;
      position: relative !important;
    }

    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} {
      display: flex !important;
      flex-direction: column !important;
      position: relative !important;
      width: 100% !important;
      height: auto !important;
      max-height: var(--ytcs-panel-max-height, min(42vh, 390px)) !important;
      margin-bottom: 12px !important;
      border-radius: 12px !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
      flex: 0 0 auto !important;
    }

    /* AI 提问（PAyouchat）包含较高底部输入框，单/双面板时给予稍宽裕高度 */
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer[target-id="PAyouchat"][visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"] {
      max-height: var(--ytcs-ask-max-height, min(46vh, 430px)) !important;
    }

    /* 头部与底部（如 Ask 输入栏）自适应固有高度，避免硬编码扣减导致裁切 */
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #header,
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #footer {
      flex: 0 0 auto !important;
      position: relative !important;
      z-index: 10 !important;
    }
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #header {
      border-radius: 12px 12px 0 0 !important;
    }

    /* 面板主体自动占满剩余空间并独立滚动 */
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #content {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      max-height: none !important;
      display: flex !important;
      flex-direction: column !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
      overscroll-behavior: contain !important;
    }

    /* 新版 yt-section-list-renderer（现代转写文稿、AI 提问等）：单层滚动 + 固定底部同步按钮 */
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #content:has(> yt-section-list-renderer) {
      overflow: hidden !important;
    }
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #content > yt-section-list-renderer {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      height: auto !important;
      max-height: none !important;
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
    }
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #content > yt-section-list-renderer > .ytSectionListRendererHeader,
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #content > yt-section-list-renderer > .ytSectionListRendererSyncContainer {
      flex: 0 0 auto !important;
    }
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #content > yt-section-list-renderer > .ytSectionListRendererContents {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      max-height: none !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
      overscroll-behavior: contain !important;
    }

    /* 兼容传统章节、转写面板：解除内部强制高度限制 */
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} ytd-macro-markers-list-renderer,
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} #contents.ytd-macro-markers-list-renderer,
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} ytd-transcript-renderer,
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} #body.ytd-transcript-renderer {
      height: auto !important;
      max-height: none !important;
      overflow: visible !important;
    }

    /* 未展开的面板彻底不占空间 */
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer:not([visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]) {
      display: none !important;
      height: 0 !important;
      margin: 0 !important;
    }

    /* =====================================================================
       3. 分集区块 / 播放列表 / 课程 / 合辑（仅使用直接子代选择器，不破坏列表项横排）
       ===================================================================== */
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) {
      display: flex !important;
      flex-direction: column !important;
      position: relative !important;
      width: 100% !important;
      height: auto !important;
      max-height: var(--ytcs-playlist-max-height, min(42vh, 390px)) !important;
      margin-bottom: 12px !important;
      border-radius: 12px !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
      flex: 0 0 auto !important;
    }

    /* 仅作用直接子代 > #container，避免污染 ytd-playlist-panel-video-renderer 内部横排 #container */
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container {
      display: flex !important;
      flex-direction: column !important;
      height: auto !important;
      max-height: var(--ytcs-playlist-max-height, min(42vh, 390px)) !important;
      min-height: 0 !important;
      width: 100% !important;
      overflow: hidden !important;
    }

    /* 播放列表折叠状态：按头部自然高度展示，避免新版双行「接下来播放」被裁切 */
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist[collapsed]:not([hidden]),
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist[collapsed]:not([hidden]) > #container {
      height: auto !important;
      max-height: none !important;
    }
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist[collapsed]:not([hidden]) > #container > #items,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist[collapsed]:not([hidden]) > #container > #content-header {
      display: none !important;
    }

    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > .header,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > #content-header,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > #header-description {
      flex: 0 0 auto !important;
      position: sticky !important;
      top: 0 !important;
      z-index: 10 !important;
    }

    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > #items {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      max-height: none !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
      overscroll-behavior: contain !important;
    }

    /* 兜底保护列表项横排布局（仅直接项容器） */
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) ytd-playlist-panel-video-renderer > a > #container {
      flex-direction: row !important;
    }

    /* 隐藏非播放列表页面中残留的旧面板 */
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist[hidden] {
      display: none !important;
    }

    /* =====================================================================
       4. 主题色彩自适应（优先新版 --yt-sys-color-baseline--*，兼容旧版 --yt-spec-*）
       ===================================================================== */
    /* 浅色主题（默认） */
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL},
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) {
      background-color: var(--yt-sys-color-baseline--surface-container, var(--yt-spec-raised-background, #f9f9f9)) !important;
      color: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, #0f0f0f)) !important;
      border: 1px solid var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.1))) !important;
    }
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #header,
    ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #footer,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > .header,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > #header-description,
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved ytd-item-section-renderer#sections > #header,
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved #header.ytd-comments-header-renderer {
      background-color: var(--yt-sys-color-baseline--base-background, var(--yt-spec-base-background, #ffffff)) !important;
      color: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, #0f0f0f)) !important;
    }

    /* 深色主题（限定根节点 dark 属性，避免误命中页面局部深色子组件） */
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL},
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) {
      background-color: var(--yt-sys-color-baseline--raised-background, var(--yt-spec-raised-background, #212121)) !important;
      color: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, #f1f1f1)) !important;
      border: 1px solid var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.2))) !important;
    }
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #header,
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary #panels ${EXPANDED_PANEL_SEL} > #footer,
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > .header,
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist:not([hidden]) > #container > #header-description,
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary #comments.ytd-comments-moved ytd-item-section-renderer#sections > #header,
    :is(html[dark], ytd-app[dark]) ${WATCH_SEL} #secondary #comments.ytd-comments-moved #header.ytd-comments-header-renderer {
      background-color: var(--yt-sys-color-baseline--base-background, var(--yt-spec-base-background, #0f0f0f)) !important;
      color: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, #f1f1f1)) !important;
    }

    /* =====================================================================
       5. 移动至右侧的评论区样式及硬件加速过渡
       ===================================================================== */
    /* 尊重 YouTube 原生 hidden 属性（如直播间隐藏评论区） */
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved[hidden] {
      display: none !important;
    }

    ${TWO_COL_SEL} #secondary #comments.ytd-comments-moved:not([hidden]) {
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      position: sticky !important;
      top: 72px;
      overflow-y: auto !important;
      overflow-x: hidden !important;
      overscroll-behavior: contain !important;
      padding: 0 8px 16px 8px !important;
      box-sizing: border-box !important;
      pointer-events: auto !important;
      margin-top: 4px;
      flex: 1 1 auto !important;
      contain: layout style;
      transition: max-height 0.3s cubic-bezier(0.2, 0.9, 0.3, 1) !important;
      will-change: max-height;
    }

    /* 单列窄屏模式下评论自然展开排在下方 */
    ytd-watch-flexy:not([is-two-columns_]):not([fullscreen]) #secondary #comments.ytd-comments-moved:not([hidden]) {
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      position: static !important;
      max-height: none !important;
      overflow: visible !important;
      padding: 0 0 24px 0 !important;
    }

    /* 评论标题栏吸顶（新版容器为 ytd-item-section-renderer#sections > #header） */
    ${TWO_COL_SEL} #secondary #comments.ytd-comments-moved ytd-item-section-renderer#sections > #header,
    ${TWO_COL_SEL} #secondary #comments.ytd-comments-moved #header.ytd-comments-header-renderer {
      position: sticky !important;
      top: 0 !important;
      z-index: 10 !important;
      padding-top: 8px !important;
      padding-bottom: 8px !important;
    }

    /* 评论项宽度适应 */
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved ytd-comment-thread-renderer,
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved ytd-comments-header-renderer {
      max-width: 100% !important;
    }

    /* 优雅滚动条（兼容新版/旧版语义变量） */
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved::-webkit-scrollbar,
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer > #content::-webkit-scrollbar,
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer > #content > yt-section-list-renderer > .ytSectionListRendererContents::-webkit-scrollbar,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist > #container > #items::-webkit-scrollbar {
      width: 6px;
    }
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved::-webkit-scrollbar-track,
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer > #content::-webkit-scrollbar-track,
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer > #content > yt-section-list-renderer > .ytSectionListRendererContents::-webkit-scrollbar-track,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist > #container > #items::-webkit-scrollbar-track {
      background: transparent;
    }
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved::-webkit-scrollbar-thumb,
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer > #content::-webkit-scrollbar-thumb,
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer > #content > yt-section-list-renderer > .ytSectionListRendererContents::-webkit-scrollbar-thumb,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist > #container > #items::-webkit-scrollbar-thumb {
      background-color: var(--yt-sys-color-baseline--text-disabled, rgba(128, 128, 128, 0.45));
      border-radius: 3px;
    }
    ${WATCH_SEL} #secondary #comments.ytd-comments-moved::-webkit-scrollbar-thumb:hover,
    ${WATCH_SEL} #secondary #panels ytd-engagement-panel-section-list-renderer > #content > yt-section-list-renderer > .ytSectionListRendererContents::-webkit-scrollbar-thumb:hover,
    ${WATCH_SEL} #secondary ytd-playlist-panel-renderer#playlist > #container > #items::-webkit-scrollbar-thumb:hover {
      background-color: var(--yt-sys-color-baseline--text-secondary, rgba(128, 128, 128, 0.72));
    }

    /* miniplayer 隐藏评论 */
    ytd-miniplayer #comments {
      display: none !important;
    }
  `;

  if (!document.getElementById(STYLE_ID)) {
    if (typeof GM_addStyle === 'function') {
      const el = GM_addStyle(CSS);
      if (el && el.id === '') el.id = STYLE_ID;
    } else {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      (document.head || document.documentElement).appendChild(style);
    }
  }

  // =========================================================================
  // 6. 核心状态与观察器（精确作用域、按需启停）
  // =========================================================================
  let moved = false;
  let lastUrl = '';
  let lastVideoId = '';
  let panelsObserver = null;
  let watchAttrObserver = null;
  let descObserver = null;
  let globalObserver = null;
  let layoutRafId = null;
  let scrollRafId = null;
  let isTriggeringContinuation = false;
  let retryTimers = [];

  function isWatchPage() {
    return location.pathname === '/watch';
  }

  function getVideoIdFromUrl(urlStr) {
    try {
      return new URL(urlStr, location.origin).searchParams.get('v') || '';
    } catch (e) {
      return '';
    }
  }

  function getListIdFromUrl(urlStr) {
    try {
      return new URL(urlStr, location.origin).searchParams.get('list') || '';
    } catch (e) {
      return '';
    }
  }

  function getWatchContainer() {
    return document.querySelector('ytd-watch-flexy, ytd-watch-grid');
  }

  function clearRetryTimers() {
    for (const t of retryTimers) clearTimeout(t);
    retryTimers = [];
  }

  /**
   * 严格定位主评论区 ytd-comments#comments，严禁误选 engagement-panel 内的无 id 空节点
   */
  function findMainComments() {
    const candidates = document.querySelectorAll(
      `${WATCH_SEL} ytd-comments#comments, ytd-comments#comments`
    );
    for (const el of candidates) {
      if (!el.closest('#panels, ytd-engagement-panel-section-list-renderer, ytd-miniplayer')) {
        return el;
      }
    }
    return null;
  }

  /**
   * 仅获取顶层主评论流末尾的 continuation，严禁匹配回复（replies）内部的 continuation
   */
  function getMainCommentsContinuation(commentsEl) {
    if (!commentsEl) return null;

    const directCont = commentsEl.querySelector(
      ':scope > ytd-item-section-renderer#sections > #contents > ytd-continuation-item-renderer, #sections > #contents > ytd-continuation-item-renderer'
    );
    if (
      directCont &&
      !directCont.closest('ytd-comment-replies-renderer, yt-sub-thread, #replies, .ytSubThreadSubThreadContent')
    ) {
      return directCont;
    }

    const allConts = commentsEl.querySelectorAll('ytd-continuation-item-renderer');
    for (const c of allConts) {
      if (
        !c.closest(
          'ytd-comment-replies-renderer, yt-sub-thread, #replies, .ytSubThreadSubThreadContent, ytd-comment-view-model, ytd-comment-renderer'
        )
      ) {
        return c;
      }
    }
    return null;
  }

  /**
   * 清理任何被错误标记为 .ytd-comments-moved 的非主评论节点（如面板内空节点）
   */
  function cleanupStrayMovedNodes() {
    const movedEls = document.querySelectorAll('.ytd-comments-moved');
    for (const el of movedEls) {
      if (el.id !== 'comments') {
        el.classList.remove('ytd-comments-moved');
        el.style.removeProperty('max-height');
        el.style.removeProperty('opacity');
        el.style.removeProperty('height');
        el.style.removeProperty('position');
        const panelContent = document.querySelector(
          '#panels ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"] ytd-section-list-renderer > #contents'
        );
        if (panelContent && !panelContent.contains(el) && el.parentElement?.id === 'secondary-inner') {
          panelContent.appendChild(el);
        }
      }
    }
  }

  function ensureSecondaryVisible() {
    const secondary = document.querySelector(`${WATCH_SEL} #secondary`);
    if (!secondary) return;

    secondary.removeAttribute('hidden');
    secondary.style.removeProperty('display');
    secondary.style.removeProperty('visibility');
    secondary.style.removeProperty('opacity');

    const inner = secondary.querySelector('#secondary-inner');
    if (inner) {
      inner.removeAttribute('hidden');
      inner.style.removeProperty('display');
      inner.style.removeProperty('visibility');
    }

    const columns = document.querySelector(`${WATCH_SEL} #columns`);
    if (columns) {
      columns.removeAttribute('hidden');
    }
  }

  function triggerCommentsLoad(commentsEl) {
    if (!commentsEl || commentsEl.hasAttribute('hidden')) return;

    try {
      if (typeof commentsEl.onVisible === 'function') {
        commentsEl.onVisible();
      }
      if (typeof commentsEl.onPrescanVisible === 'function') {
        commentsEl.onPrescanVisible();
      }

      const itemSection = commentsEl.querySelector('ytd-item-section-renderer#sections');
      if (itemSection) {
        if (typeof itemSection.triggerInitialContinuations === 'function') {
          itemSection.triggerInitialContinuations();
        }
        if (typeof itemSection.onVisible === 'function') {
          itemSection.onVisible();
        }
      }

      const continuation = getMainCommentsContinuation(commentsEl);
      if (continuation) {
        if (typeof continuation.triggerContinuation === 'function') {
          continuation.triggerContinuation();
        } else if (typeof continuation.onVisible === 'function') {
          continuation.onVisible();
        }
      }
    } catch (e) {}
  }

  function findDescriptionExpander() {
    return document.querySelector(
      `${WATCH_SEL} ytd-watch-metadata #description-inline-expander, ${WATCH_SEL} #primary #description #description-inline-expander, ${WATCH_SEL} ytd-watch-metadata ytd-text-inline-expander`
    );
  }

  function isElementVisible(el) {
    if (!el || el.hasAttribute('hidden')) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  /**
   * 计算并更新评论区高度（兼顾面板并存、简介展开与吸顶态）
   */
  function updateCommentsHeight(inner, watchEl) {
    const comments = inner.querySelector('ytd-comments#comments.ytd-comments-moved');
    if (!comments || comments.hasAttribute('hidden')) return;

    comments.style.removeProperty('opacity');
    comments.style.removeProperty('height');
    comments.style.removeProperty('position');

    // 单列窄屏模式不限制评论区高度
    const isTwoCol = watchEl ? (watchEl.tagName === 'YTD-WATCH-GRID' || watchEl.hasAttribute('is-two-columns_')) : true;
    if (!isTwoCol) {
      comments.style.maxHeight = '';
      return;
    }

    const stickyTop = 72;
    const bottomPad = 16;
    const fullViewportLimit = Math.max(240, window.innerHeight - stickyTop - bottomPad);
    const commentsRect = comments.getBoundingClientRect();
    const isTheater = !!watchEl?.hasAttribute('theater');

    // 根据评论区在视口中的实际 top 计算可用高度，避免面板/播放列表下方评论被顶出屏幕底部；
    // 若评论区本身已在视口最底部附近（如剧场模式首屏下方），保留完整视口高度以便下滑浏览
    const effectiveTop = Math.max(stickyTop, commentsRect.top);
    const viewportFitHeight =
      commentsRect.top > window.innerHeight - 280
        ? fullViewportLimit
        : Math.max(240, Math.min(fullViewportLimit, window.innerHeight - effectiveTop - bottomPad));

    const expander = findDescriptionExpander();
    const desc = document.querySelector(`${WATCH_SEL} ytd-watch-metadata #description, ${WATCH_SEL} #primary #description`);
    const isDescExpanded = !!expander?.hasAttribute('is-expanded');

    if (isDescExpanded && desc && !isTheater && window.scrollY < 40) {
      const descRect = desc.getBoundingClientRect();
      const availableToDescBottom = descRect.bottom - commentsRect.top;
      const targetHeight = Math.max(viewportFitHeight, availableToDescBottom);
      comments.style.maxHeight = Math.round(targetHeight) + 'px';
    } else {
      comments.style.maxHeight = Math.round(viewportFitHeight) + 'px';
    }
  }

  /**
   * 核心布局自适应与防冲突更新
   * 动态分配所有已展开面板（含双 Engagement Panel、Ask AI、播放列表/课程）的高度预算
   */
  function updateSidebarLayout() {
    if (layoutRafId) cancelAnimationFrame(layoutRafId);
    layoutRafId = requestAnimationFrame(() => {
      layoutRafId = null;
      const watchEl = getWatchContainer();
      const isTwoCol = watchEl ? (watchEl.tagName === 'YTD-WATCH-GRID' || watchEl.hasAttribute('is-two-columns_')) : true;

      // 单列窄屏模式：YouTube 会隐藏 #secondary，需将主评论安全放回 #below 以免评论不可见
      if (!isTwoCol) {
        const mainComments = findMainComments();
        if (mainComments && mainComments.classList.contains('ytd-comments-moved')) {
          const below = document.querySelector(`${WATCH_SEL} #primary-inner #below, ${WATCH_SEL} #below`);
          if (below && !below.contains(mainComments)) {
            mainComments.classList.remove('ytd-comments-moved');
            mainComments.style.removeProperty('max-height');
            mainComments.style.removeProperty('opacity');
            mainComments.style.removeProperty('height');
            mainComments.style.removeProperty('position');
            below.appendChild(mainComments);
          }
        }
        return;
      }

      // 从单列切回双列时，将主评论重新移回右侧栏
      const mainCommentsNow = findMainComments();
      const secondary = watchEl?.querySelector('#secondary');
      if (!secondary) return;
      const inner = secondary.querySelector('#secondary-inner') || secondary;
      if (mainCommentsNow && mainCommentsNow.parentElement !== inner) {
        ensureSecondaryVisible();
        mainCommentsNow.classList.add('ytd-comments-moved');
        inner.appendChild(mainCommentsNow);
      }

      // 1. 统计所有已展开的非评论 Engagement Panel
      const expandedPanels = [...inner.querySelectorAll(`#panels ${EXPANDED_PANEL_SEL}`)];
      const hasAskPanel = expandedPanels.some(p => p.getAttribute('target-id') === 'PAyouchat');

      // 2. 检查播放列表（分集/课程/合辑）是否有效且未折叠
      const playlist = inner.querySelector('ytd-playlist-panel-renderer#playlist');
      const hasListParam = !!getListIdFromUrl(location.href);
      if (playlist && !hasListParam && !playlist.hasAttribute('hidden')) {
        const itemCount = playlist.querySelectorAll('#items > *').length;
        if (itemCount === 0) {
          playlist.setAttribute('hidden', '');
        }
      }
      const isPlaylistVisible = !!(playlist && isElementVisible(playlist));
      const isPlaylistExpanded = isPlaylistVisible && !playlist.hasAttribute('collapsed');

      // 3. 动态计算每个展开面板的最大高度（同时覆盖 2 个 Engagement Panel、播放列表+章节、3 面板等组合）
      const activeCount = expandedPanels.length + (isPlaylistExpanded ? 1 : 0);
      const collapsedPlaylistOffset = isPlaylistVisible && !isPlaylistExpanded ? 76 : 0;
      const gapBudget = Math.max(0, activeCount) * 12 + collapsedPlaylistOffset;
      const reservedForComments = activeCount >= 3 ? 220 : 280;
      const usableForPanels = Math.max(240, window.innerHeight - 72 - reservedForComments - gapBudget);

      let panelMaxH = Math.min(Math.round(window.innerHeight * 0.42), 390);
      let askMaxH = Math.min(Math.round(window.innerHeight * 0.46), 430);
      let playlistMaxH = Math.min(Math.round(window.innerHeight * 0.42), 390);

      if (activeCount >= 2) {
        inner.classList.add('has-multiple-panels');
        const perPanel = Math.max(190, Math.min(310, Math.floor(usableForPanels / activeCount)));
        if (hasAskPanel && activeCount === 2) {
          // AI 提问面板有 120px 底部输入栏，给它多分配 36px 保证建议项可见
          askMaxH = Math.min(340, Math.max(280, perPanel + 36));
          const otherH = Math.max(190, usableForPanels - askMaxH);
          panelMaxH = Math.min(300, otherH);
          playlistMaxH = Math.min(300, otherH);
        } else if (hasAskPanel) {
          askMaxH = Math.max(260, perPanel + 24);
          panelMaxH = perPanel;
          playlistMaxH = perPanel;
        } else {
          panelMaxH = perPanel;
          playlistMaxH = perPanel;
        }
      } else {
        inner.classList.remove('has-multiple-panels');
      }

      inner.classList.toggle('has-three-plus-panels', activeCount >= 3);
      inner.style.setProperty('--ytcs-panel-max-height', panelMaxH + 'px');
      inner.style.setProperty('--ytcs-ask-max-height', askMaxH + 'px');
      inner.style.setProperty('--ytcs-playlist-max-height', playlistMaxH + 'px');

      // 4. 在面板高度更新后同步计算评论区高度（等待一帧让 flex 布局落定）
      updateCommentsHeight(inner, watchEl);
      requestAnimationFrame(() => updateCommentsHeight(inner, watchEl));
    });
  }

  function onWindowScroll() {
    if (!moved || !isWatchPage() || scrollRafId) return;
    scrollRafId = requestAnimationFrame(() => {
      scrollRafId = null;
      const watchEl = getWatchContainer();
      const inner = watchEl?.querySelector('#secondary #secondary-inner') || watchEl?.querySelector('#secondary');
      if (inner) updateCommentsHeight(inner, watchEl);
    });
  }

  function setupDescriptionObserver() {
    if (descObserver) {
      descObserver.disconnect();
      descObserver = null;
    }

    const expander = findDescriptionExpander();
    if (!expander) return;

    descObserver = new MutationObserver(mutations => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.attributeName === 'is-expanded') {
          updateSidebarLayout();
          break;
        }
      }
    });

    descObserver.observe(expander, {
      attributes: true,
      attributeFilter: ['is-expanded']
    });

    if (!expander.dataset.ytcsClickBound) {
      expander.dataset.ytcsClickBound = 'true';
      expander.addEventListener('click', e => {
        const btn = e.target.closest('#expand, #collapse, tp-yt-paper-button');
        if (btn) {
          requestAnimationFrame(() => setTimeout(updateSidebarLayout, 30));
        }
      });
    }
  }

  function setupCommentsScrollListener(commentsEl) {
    if (!commentsEl || commentsEl.dataset.ytcsScrollBound === 'true') return;
    commentsEl.dataset.ytcsScrollBound = 'true';

    commentsEl.addEventListener(
      'scroll',
      () => {
        if (isTriggeringContinuation) return;

        if (commentsEl.scrollTop + commentsEl.clientHeight >= commentsEl.scrollHeight - 300) {
          const mainCont = getMainCommentsContinuation(commentsEl);
          if (mainCont) {
            isTriggeringContinuation = true;
            try {
              if (typeof mainCont.triggerContinuation === 'function') {
                mainCont.triggerContinuation();
              } else if (typeof mainCont.onVisible === 'function') {
                mainCont.onVisible();
              }
            } catch (err) {}

            setTimeout(() => {
              isTriggeringContinuation = false;
            }, 2000);
          }
        }
      },
      { passive: true }
    );
  }

  function disconnectLocalObservers() {
    if (panelsObserver) {
      panelsObserver.disconnect();
      panelsObserver = null;
    }
    if (watchAttrObserver) {
      watchAttrObserver.disconnect();
      watchAttrObserver = null;
    }
    if (descObserver) {
      descObserver.disconnect();
      descObserver = null;
    }
  }

  /**
   * 精确监听 #secondary-inner（避免全 watchContainer 子树监听被播放器/字幕/评论变动唤醒）
   */
  function setupPanelsWatcher() {
    if (panelsObserver) panelsObserver.disconnect();
    if (watchAttrObserver) watchAttrObserver.disconnect();

    const watchContainer = getWatchContainer();
    if (!watchContainer) return;

    const secondaryInner = watchContainer.querySelector('#secondary-inner') || watchContainer.querySelector('#secondary');
    if (secondaryInner) {
      panelsObserver = new MutationObserver(mutations => {
        let needsUpdate = false;
        for (const m of mutations) {
          if (m.type === 'attributes') {
            if (m.attributeName === 'visibility' || m.attributeName === 'hidden' || m.attributeName === 'collapsed') {
              needsUpdate = true;
              break;
            }
          } else if (m.type === 'childList') {
            for (const node of m.addedNodes) {
              if (node.nodeType === 1) {
                const tag = node.tagName;
                if (
                  tag === 'YTD-ENGAGEMENT-PANEL-SECTION-LIST-RENDERER' ||
                  tag === 'YTD-PLAYLIST-PANEL-RENDERER' ||
                  tag === 'YTD-COMMENTS-HEADER-RENDERER' ||
                  tag === 'YT-SECTION-LIST-RENDERER' ||
                  node.querySelector?.('ytd-engagement-panel-section-list-renderer, ytd-playlist-panel-renderer')
                ) {
                  needsUpdate = true;
                  break;
                }
              }
            }
            if (needsUpdate) break;
          }
        }

        if (needsUpdate) {
          updateSidebarLayout();
        }
      });

      panelsObserver.observe(secondaryInner, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['visibility', 'hidden', 'collapsed']
      });
    }

    // 仅监听 watch 根节点自身属性（不递归 subtree），响应双列/单列、剧场、全屏切换
    watchAttrObserver = new MutationObserver(() => {
      updateSidebarLayout();
    });
    watchAttrObserver.observe(watchContainer, {
      attributes: true,
      attributeFilter: ['theater', 'fullscreen', 'is-two-columns_', 'hidden']
    });
  }

  function moveCommentsToSidebar() {
    if (!isWatchPage()) return false;

    cleanupStrayMovedNodes();

    const comments = findMainComments();
    const secondary = document.querySelector(`${WATCH_SEL} #secondary`);
    if (!comments || !secondary) return false;

    const watchEl = getWatchContainer();
    const isTwoCol = watchEl ? (watchEl.tagName === 'YTD-WATCH-GRID' || watchEl.hasAttribute('is-two-columns_')) : true;
    const inner = secondary.querySelector('#secondary-inner') || secondary;
    const alreadyInPlace = comments.parentElement === inner;

    if (isTwoCol) {
      ensureSecondaryVisible();
      const related = secondary.querySelector('#related');
      if (related) related.style.display = 'none';
    }

    if (isTwoCol && (!alreadyInPlace || !comments.classList.contains('ytd-comments-moved'))) {
      comments.style.removeProperty('opacity');
      comments.style.removeProperty('height');
      comments.style.removeProperty('position');
      comments.classList.add('ytd-comments-moved');
      inner.appendChild(comments);
      console.log(`${LOG} ✅ 主评论区已移至右侧侧边栏`);
    }

    moved = true;
    pauseGlobalObserver();

    // 若主评论尚无内容且未被隐藏（如直播间），触发加载
    if (!comments.hasAttribute('hidden') && comments.querySelectorAll('ytd-comment-thread-renderer').length === 0) {
      triggerCommentsLoad(comments);
    }

    setupCommentsScrollListener(comments);
    setupDescriptionObserver();
    setupPanelsWatcher();
    updateSidebarLayout();

    return true;
  }

  function returnCommentsToOriginal() {
    const movedEls = document.querySelectorAll('.ytd-comments-moved');
    for (const el of movedEls) {
      el.classList.remove('ytd-comments-moved');
      el.style.removeProperty('max-height');
      el.style.removeProperty('opacity');
      el.style.removeProperty('height');
      el.style.removeProperty('position');
      if (el.id === 'comments') {
        const below = document.querySelector(
          `${WATCH_SEL} #primary-inner #below, ${WATCH_SEL} #below`
        );
        if (below && !below.contains(el)) {
          below.appendChild(el);
        }
      }
    }
    const inner = document.querySelector(`${WATCH_SEL} #secondary-inner`);
    if (inner) {
      inner.classList.remove('has-multiple-panels', 'has-three-plus-panels');
      inner.style.removeProperty('--ytcs-panel-max-height');
      inner.style.removeProperty('--ytcs-ask-max-height');
      inner.style.removeProperty('--ytcs-playlist-max-height');
    }
    moved = false;
  }

  // =========================================================================
  // 7. 全局事件监听与 SPA 路由同步（空闲休眠）
  // =========================================================================
  let debounceTimer = null;

  function resumeGlobalObserver() {
    if (globalObserver) return;
    globalObserver = new MutationObserver(() => {
      if (debounceTimer) return;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        if (isWatchPage() && !moved) {
          moveCommentsToSidebar();
        }
      }, 150);
    });
    globalObserver.observe(document.body, { childList: true, subtree: true });
  }

  function pauseGlobalObserver() {
    if (globalObserver) {
      globalObserver.disconnect();
      globalObserver = null;
    }
  }

  function scheduleWatchSync() {
    clearRetryTimers();
    for (const delay of [150, 600, 1500, 3200]) {
      retryTimers.push(
        setTimeout(() => {
          if (!isWatchPage()) return;
          if (!moved) {
            moveCommentsToSidebar();
          } else {
            // SPA 切视频后补检：若简介监听器未挂载或主评论为空则重触发
            if (!descObserver) setupDescriptionObserver();
            const comments = findMainComments();
            if (
              comments &&
              !comments.hasAttribute('hidden') &&
              comments.querySelectorAll('ytd-comment-thread-renderer').length === 0
            ) {
              triggerCommentsLoad(comments);
            }
            updateSidebarLayout();
          }
        }, delay)
      );
    }
  }

  function onDomChange(forceCheck) {
    const currentUrl = location.href;
    const currentVideoId = getVideoIdFromUrl(currentUrl);

    if (currentUrl !== lastUrl || currentVideoId !== lastVideoId || forceCheck) {
      const videoChanged = currentVideoId !== lastVideoId;
      lastUrl = currentUrl;
      lastVideoId = currentVideoId;

      if (!isWatchPage()) {
        clearRetryTimers();
        returnCommentsToOriginal();
        disconnectLocalObservers();
        pauseGlobalObserver();
        return;
      }

      if (videoChanged) {
        isTriggeringContinuation = false;
        const existing = findMainComments();
        if (existing) existing.scrollTop = 0;
      }

      console.log(`${LOG} 📺 进入视频页: ${currentUrl}`);
      moved = false;
      resumeGlobalObserver();
      moveCommentsToSidebar();
      scheduleWatchSync();
      return;
    }

    if (isWatchPage() && !moved) {
      moveCommentsToSidebar();
    }
  }

  document.addEventListener('yt-navigate-finish', () => onDomChange(false));
  document.addEventListener('yt-page-data-updated', () => {
    if (!isWatchPage()) return;
    if (!moved) {
      onDomChange(false);
    } else {
      const comments = findMainComments();
      if (comments && !comments.hasAttribute('hidden') && comments.querySelectorAll('ytd-comment-thread-renderer').length === 0) {
        triggerCommentsLoad(comments);
      }
      setupDescriptionObserver();
      updateSidebarLayout();
    }
  });

  window.addEventListener('popstate', () => setTimeout(() => onDomChange(false), 200));
  if (window.navigation && typeof window.navigation.addEventListener === 'function') {
    window.navigation.addEventListener('navigatesuccess', () => setTimeout(() => onDomChange(false), 100));
  }

  window.addEventListener(
    'resize',
    () => {
      if (moved && isWatchPage()) updateSidebarLayout();
    },
    { passive: true }
  );

  window.addEventListener('scroll', onWindowScroll, { passive: true });

  console.log(`${LOG} 🚀 脚本加载完成 (v3.5)`);
  lastUrl = location.href;
  lastVideoId = getVideoIdFromUrl(lastUrl);
  resumeGlobalObserver();
  if (isWatchPage()) {
    onDomChange(true);
  }
})();
