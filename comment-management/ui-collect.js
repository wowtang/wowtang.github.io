/* ══════════════════════════════════════════════════════════════════════════════
   评论管理后台 · UI 全量采集（只读）
   用途：为「彻底重构 UI」提供事实底稿。分 10 段，可整段粘、也可逐条调。

   ── 怎么用 ────────────────────────────────────────────────────────────────
   ① 双击 output/comment-management/index.html
   ② 输密码登录 → 侧栏点「评论管理」→ 等评论列表出来（不要停在登录卡）
   ③ F12 → Console → 粘贴本文件整段 → 回车
   ④ 按 UIC.help() 看菜单，逐条执行；最后 UIC.c10() 导出 JSON

   ── 只读承诺 ──────────────────────────────────────────────────────────────
   · 不写 localStorage / sessionStorage
   · 不点提交、不点保存、不点删除、不发任何写请求
   · 不 dispatch 任何会改数据的合成事件
   · 唯一会改界面的是 c9()：逐个切视图再切回原处，不碰任何配置值
     （切换期间会拦截 <a href> 默认跳转，一旦发现 location 变了立即中止）
   · 唯一的写文件是 c10() 的下载动作

   ── 全局命名 ──────────────────────────────────────────────────────────────
   window.UIC.data.*     各段结果累积处
   window.UIC.c1 … c10   各段入口
   window.UIC.all()      按顺序全跑（c9 是异步的，all 会等它）
   ══════════════════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  /* ══ 0 基础设施 ══════════════════════════════════════════════════════════ */
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const $ = (s, r) => (r || document).querySelector(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cl = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 40);
  const rd = v => Math.round((v || 0) * 10) / 10;
  const px = v => (v === '' || v == null ? '' : String(v));
  const cs = el => getComputedStyle(el);
  const rect = el => el.getBoundingClientRect();

  /* 元素短路径：div.sidebar#sidebar@252x922 —— 用于所有清单里的定位 */
  const path = el => {
    if (!el || el.nodeType !== 1) return '?';
    const r = rect(el);
    const c = typeof el.className === 'string' ? cl(el.className, 34).split(' ').slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : '')
      + '@' + rd(r.width) + 'x' + rd(r.height);
  };

  /* 判断元素是否真的可见：display/visibility/opacity/尺寸四关 */
  const shown = el => {
    if (!el || !el.isConnected) return false;
    const s = cs(el), r = rect(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.01 && r.width > 0 && r.height > 0;
  };

  /* 状态类白名单：项目里出现过的所有状态命名，用于 c5 一致性审计 */
  const STATE_CLS = [
    'active', 'open', 'expanded', 'show', 'hidden', 'selected', 'disabled', 'checked',
    'copied', 'offline', 'error', 'loading', 'is-active', 'is-disabled', 'is-open',
    '__active', '__show', 'logged-in', 'config-overview-mode', 'body-single-config',
    'login-transitioning', 'long-content', 'boolean-config'
  ];

  /* 组件字典：来自 index.html 自定义 CSS 的 70 个类 + Twikoo 关键类
     role 说明该组件在当前实现里的定位，重构时据此决定替换/复用/删除 */
  const COMPONENTS = [
    // 外壳
    ['app-layout', 'shell', '整体布局容器（flex）'],
    ['sidebar', 'shell', '左侧导航栏 252px 固定'],
    ['sidebar-overlay', 'shell', '移动端抽屉遮罩'],
    ['main-area', 'shell', '右侧主区（flex column）'],
    ['topbar', 'shell', '顶栏 58px'],
    ['content-scroll', 'shell', '内容滚动容器'],
    ['content-inner', 'shell', '内容最大宽 1060px'],
    ['page-head', 'shell', '页标题 + 描述'],
    ['workspace', 'shell', '工作区（登录卡/概览卡/Twikoo 三态共存）'],
    // 侧栏
    ['sidebar-brand', 'nav', '品牌区'],
    ['brand-logo', 'nav', '品牌图标'],
    ['brand-text', 'nav', '品牌文字'],
    ['sidebar-nav', 'nav', '导航滚动区'],
    ['nav-group', 'nav', '导航分组'],
    ['nav-group-label', 'nav', '分组小标题（10.5px，对比度 3.67）'],
    ['nav-item', 'nav', '一级导航项（data-tab / data-action）'],
    ['nav-expandable', 'nav', '可展开的一级项（配置中心）'],
    ['nav-submenu', 'nav', '二级菜单容器'],
    ['nav-sub-item', 'nav', '配置分组项（data-config）'],
    ['badge', 'nav', '导航徽标'],
    ['sidebar-footer', 'nav', '侧栏底部'],
    ['status-card', 'nav', '引擎状态卡'],
    ['status-dot', 'nav', '状态圆点'],
    // 顶栏
    ['breadcrumb', 'topbar', '面包屑'],
    ['crumb', 'topbar', '面包屑节点'],
    ['sep', 'topbar', '面包屑分隔符'],
    ['menu-toggle', 'topbar', '移动端菜单按钮'],
    ['icon-btn', 'topbar', '图标按钮'],
    ['topbar-user', 'topbar', '用户区'],
    ['avatar', 'topbar', '头像字母块'],
    ['uname', 'topbar', '用户名'],
    // 登录
    ['custom-login', 'login', '自定义登录卡（登录后仍留在 DOM）'],
    ['custom-login-card', 'login', '登录卡内层'],
    ['custom-login-icon', 'login', '登录图标'],
    ['custom-login-title', 'login', '登录标题'],
    ['custom-login-subtitle', 'login', '登录副标题'],
    ['custom-login-error', 'login', '错误提示'],
    ['custom-input-group', 'login', '输入框组'],
    ['custom-input', 'login', '输入框'],
    ['custom-checkbox', 'login', '自定义复选框'],
    ['checkmark', 'login', '复选框勾选块'],
    ['custom-login-btn', 'login', '登录按钮'],
    ['login-loader', 'login', '登录过渡动画'],
    ['loader-icon', 'login', '动画图标'],
    ['loader-spinner', 'login', '动画环'],
    ['loader-text', 'login', '动画文案'],
    // 概览
    ['config-overview', 'overview', '6 卡概览页'],
    ['config-card', 'overview', '概览卡（硬编码 6 份）'],
    ['config-card-icon', 'overview', '卡图标'],
    ['config-card-body', 'overview', '卡正文'],
    ['config-card-title', 'overview', '卡标题'],
    ['config-card-desc', 'overview', '卡描述'],
    ['config-card-arrow', 'overview', '卡右箭头'],
    // 详情弹层
    ['detail-overlay', 'dialog', '评论详情遮罩'],
    ['detail-modal', 'dialog', '详情弹窗'],
    ['detail-header', 'dialog', '弹窗头'],
    ['detail-copy-btn', 'dialog', '复制信息按钮（11.5px，对比度 4.35）'],
    ['detail-close', 'dialog', '关闭按钮'],
    ['detail-body', 'dialog', '弹窗正文'],
    ['detail-section-title', 'dialog', '分区标题'],
    ['detail-field', 'dialog', '字段行'],
    ['detail-label', 'dialog', '字段名'],
    ['detail-value', 'dialog', '字段值（mono/content 变体）'],
    ['detail-badge', 'dialog', '字段徽标'],
    // 表单增强件
    ['custom-select', 'control', '替换原生 select 的自定义下拉'],
    ['custom-select-input', 'control', '下拉显示框'],
    ['custom-select-arrow', 'control', '下拉箭头'],
    ['custom-select-dropdown', 'control', '下拉面板'],
    ['custom-select-search', 'control', '下拉搜索框'],
    ['custom-select-option', 'control', '下拉选项'],
    ['custom-select-empty', 'control', '无匹配提示'],
    ['custom-multiselect', 'control', '多选标签组'],
    ['custom-multiselect-tag', 'control', '多选标签'],
    ['ios-toggle', 'control', 'iOS 风格开关'],
    ['ios-toggle-thumb', 'control', '开关滑块'],
    // Twikoo 原生（不可改源码，只能覆盖）
    ['.tk-admin', 'twikoo', '官方面板根'],
    ['.tk-admin-config-item', 'twikoo', '配置行（4 列 grid）'],
    ['.tk-admin-config-group', 'twikoo', '配置分组 details'],
    ['.tk-admin-config-actions', 'twikoo', '保存区'],
    ['.tk-admin-config-email-test', 'twikoo', '邮件测试'],
    ['.tk-admin-comment-item', 'twikoo', '评论行'],
    ['.tk-admin-actions', 'twikoo', '行操作组'],
    ['.tk-button', 'twikoo', '按钮'],
    ['.tk-input__inner', 'twikoo', '输入框内层'],
    ['.tk-tab', 'twikoo', '官方 tab（A 端被 display:none）'],
    ['.tk-pagination-pager', 'twikoo', '分页器']
  ];

  const UIC = {
    data: {}, meta: { at: new Date().toISOString(), ua: navigator.userAgent },
    $$, $, sleep, cl, rd, shown, path, cs, rect
  };

  /* 样式表标签：三处（c2 / c7 / 主表识别）必须完全一致，否则来源比对会错位 */
  const sheetLabel = (node, i) => node.tagName === 'STYLE'
    ? 'style#' + (i + 1)
    : 'link#' + (i + 1) + '·' + cl((node.getAttribute('href') || '').split('/').pop(), 22);

  /* 主令牌表 = 定义了 --coral 的那张。不写死表号：head 里 FontAwesome 的 <link> 排在前，
     表号会随引入顺序漂移（实测自研 CSS 是 style#2，不是 style#1） */
  const detectMainSheet = () => {
    if (UIC._mainSrc) return UIC._mainSrc;
    let found = null;
    $$('link[rel=stylesheet], style').forEach((node, i) => {
      if (found) return;
      try {
        const walk = rules => {
          for (const r of rules) {
            if (found) return;
            try {
              if (r.cssRules && r.cssRules.length && !r.selectorText) { walk(r.cssRules); continue; }
              if (r.style && r.style.getPropertyValue && r.style.getPropertyValue('--coral')) {
                found = sheetLabel(node, i); return;
              }
            } catch (e) { }
          }
        };
        if (node.sheet) walk(node.sheet.cssRules);
      } catch (e) { }
    });
    UIC._mainSrc = found || '(未找到定义 --coral 的样式表)';
    return UIC._mainSrc;
  };

  /* ══ 1 环境与视口基线 ════════════════════════════════════════════════════ */
  UIC.c1 = function c1() {
    const de = document.documentElement;
    const body = document.body;
    /* 字体是否真存在：document.fonts.check 对「未定义的字体族」也返回 true（会静默回退），
       所以改用 canvas 测宽比对——回退到 monospace 时宽度相同即判定「没有这个字体」 */
    const fontReal = fam => {
      try {
        const c = document.createElement('canvas').getContext('2d');
        const probe = 'mmmmmmmmmmlli 中文字体测试 WWWW';
        c.font = '72px monospace';
        const base = c.measureText(probe).width;
        c.font = '72px "' + fam + '", monospace';
        const test = c.measureText(probe).width;
        return Math.abs(test - base) > 0.6;
      } catch (e) { return null; }
    };
    const out = {
      时间: new Date().toLocaleString('zh-CN'),
      URL: location.href,
      标题: document.title,
      视口: innerWidth + '×' + innerHeight,                     // 断点判断基准
      屏幕: screen.width + '×' + screen.height,
      DPR: devicePixelRatio,                                     // 1 或 1.75 会让 1px 线变虚
      滚动条宽: innerWidth - de.clientWidth,
      文档高: de.scrollHeight,
      横向溢出: Math.max(0, de.scrollWidth - de.clientWidth),
      主题: de.getAttribute('data-theme') || '(无 data-theme)',
      主题偏好: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      body类: body.className || '(空)',
      语言: de.lang || '(未声明)',
      已登录: body.classList.contains('logged-in'),
      引擎就绪: !!window.twikoo,
      引擎版本: (window.twikoo && window.twikoo.version) || '(未暴露)',
      字体是否真存在: {
        'Styrene B（正文首选）': fontReal('Styrene B'),
        'Tiempos Text（衬线首选）': fontReal('Tiempos Text'),
        'SF Mono（等宽首选）': fontReal('SF Mono'),
        'PingFang SC（中文回退）': fontReal('PingFang SC')
      },
      实际正文栈: cs(body).fontFamily.slice(0, 90),
      节点总数: de.querySelectorAll('*').length,
      样式表数: document.styleSheets.length
    };
    UIC.data.c1 = out;
    console.table(out);
    const miss = Object.entries(out.字体是否真存在).filter(([, v]) => v === false).map(([k]) => k);
    if (miss.length) {
      console.log('%c字体缺失：' + miss.join('、') + ' —— 设计里写了但本机没有，实际渲染走的是回退栈。'
        + '重构时要么自带 woff2，要么把首选字体改成真实存在的（否则字号/字重都得按回退字体调）',
        'color:#c60;font-weight:bold');
    }
    console.log('%c预期：视口 = 当前窗口；横向溢出应为 0；已登录 true；引擎就绪 true', 'color:#0a7d5a');
    return out;
  };

  /* ══ 2 设计令牌：逐表盘点 / 定义来源 / 引用 / 死代码表 ═══════════════════ */
  UIC.c2 = function c2() {
    const rootCS = cs(document.documentElement);
    const defs = [], refs = {}, sheets = [];
    let ruleCount = 0, crossOrigin = 0;

    const collect = (rules, src) => {
      for (const r of rules) {
        try {
          if (r.cssRules && r.cssRules.length && !r.selectorText) { collect(r.cssRules, src); continue; }
          ruleCount++;
          /* 只认「根作用域」上的自定义属性声明，避免把组件内的局部变量算成令牌 */
          if (r.selectorText && /^(:root|html|\[data-theme)/i.test(r.selectorText.trim())) {
            for (let i = 0; i < r.style.length; i++) {
              const p = r.style[i];
              if (p.startsWith('--')) defs.push({ name: p, value: cl(r.style.getPropertyValue(p), 44), src: src });
            }
          }
          const t = r.cssText || '';
          const m = t.match(/var\(\s*--[a-z0-9-]+/gi) || [];
          m.forEach(x => { const k = x.replace(/var\(\s*/, ''); refs[k] = (refs[k] || 0) + 1; });
        } catch (e) { /* 单条规则读不到就跳过 */ }
      }
    };

    $$('link[rel=stylesheet], style').forEach((node, i) => {
      const label = sheetLabel(node, i);
      let readable = 0;
      const before = defs.length;
      try {
        const sh = node.sheet;
        if (sh) { collect(sh.cssRules, label); readable = 1; }
      } catch (e) { readable = 0; }
      if (!readable) crossOrigin++;
      sheets.push({ 表: label, 可读: readable, 本表定义: defs.length - before });
    });

    /* 同名变量被多张表定义 → 后者覆盖前者，属真冲突（项目令牌被外部表重定义，主题会串色）。
       注意：同一张表内定义多次是 light/dark 双份（:root + [data-theme=dark]），属正常，不计入 */
    const dupMap = {};
    defs.forEach(d => { (dupMap[d.name] = dupMap[d.name] || []).push(d); });
    const multiVal = Object.entries(dupMap).filter(([, v]) => v.length > 1);
    const redefined = multiVal
      .filter(([, v]) => new Set(v.map(x => x.src)).size > 1)
      .map(([k, v]) => ({ 令牌: k, 定义次数: v.length, 各方定义: v.map(x => x.src + '=' + x.value).join('  |  ') }));
    const themedOk = multiVal.length - redefined.length;   // 表内 light/dark 双份，正常

    /* 同名变量后者覆盖前者（层叠语义），保留最终生效的来源 */
    const byName = new Map();
    defs.forEach(d => byName.set(d.name, d));
    const rows = [...byName.values()].map(d => {
      const n = refs[d.name] || 0;
      return {
        令牌: d.name,
        生效值: cl(rootCS.getPropertyValue(d.name) || d.value, 40),
        定义于: d.src,
        引用: n,
        状态: n === 0 ? '闲置' : (n < 2 ? '少用' : '在用')
      };
    }).sort((a, b) => a.引用 - b.引用 || a.令牌.localeCompare(b.令牌));

    /* 按表聚合：一张表里 0 引用的变量多 → 整段是外部设计系统残留，可整段删 */
    const agg = {};
    rows.forEach(r => {
      const a = agg[r.定义于] = agg[r.定义于] || { 定义: 0, 零引用: 0 };
      a.定义++; if (!r.引用) a.零引用++;
    });
    const tableSummary = Object.entries(agg).map(([k, v]) => ({
      表: k, 定义: v.定义, 零引用: v.零引用,
      结论: v.零引用 === 0 ? '全在用'
        : (v.零引用 === v.定义 ? '整表零引用 → 可整段删'
          : (v.零引用 / v.定义 > 0.8 ? '八成零引用 → 疑似外部设计系统残留' : '部分可删'))
    })).sort((a, b) => b.定义 - a.定义);

    const idle = rows.filter(r => r.状态 === '闲置');
    const deadTables = tableSummary.filter(t => /可整段删|疑似外部/.test(t.结论));
    const mainSrc = detectMainSheet();
    const mainRows = rows.filter(r => r.定义于 === mainSrc);
    const out = {
      主令牌表: mainSrc,
      令牌数: rows.length,
      主表令牌数: mainRows.length,
      样式表数: sheets.length,
      读不到的样式表: crossOrigin,
      疑死样段: deadTables.map(t => t.表 + '（' + t.定义 + ' 个定义 / ' + t.零引用 + ' 个零引用）'),
      按表汇总: tableSummary,
      重复定义: redefined,
      表内双份数: themedOk,
      闲置: idle.map(r => r.令牌),
      明细: rows
    };
    UIC.data.c2 = out;
    console.table(tableSummary);
    console.table(mainRows);
    if (redefined.length) {
      console.log('%c⚠ 跨表同名令牌 ' + redefined.length + ' 组（后者覆盖前者，主题会串色）：', 'color:#c60;font-weight:bold');
      console.table(redefined.slice(0, 20));
    } else {
      console.log('%c✓ 无跨表令牌冲突（' + themedOk + ' 组表内双份属 light/dark 正常定义）', 'color:#0a0');
    }
    if (deadTables.length) {
      console.log('%c⚠ 疑似外部设计系统残留：' + deadTables.map(t => t.表).join('、')
        + ' —— 这些段定义了 ' + deadTables.reduce((s, t) => s + t.定义, 0) + ' 个变量，绝大部分零引用。'
        + '重构第一步就是把它们整段删掉，否则「令牌 451 个」这种噪音会淹没真正的 '
        + mainRows.length + ' 个', 'color:#c60;font-weight:bold');
    }
    console.log('%c本项目自有令牌 =「' + mainSrc + '」里的 ' + mainRows.length + ' 个。'
      + '判读：① 表汇总里定义数 > 100 且零引用率 > 80% 的 → 整段删；'
      + '② 主表里「少用」（引用 1 次）的 → 合并或删；'
      + (crossOrigin ? '③ 有 ' + crossOrigin + ' 张表读不到（跨域 CDN），其变量引用数会偏低，别据此误删' : ''),
      'color:#0a7d5a');
    return out;
  };

  /* ══ 3 DOM 层级树 ════════════════════════════════════════════════════════ */
  UIC.c3 = function c3(maxDepth) {
    const D = maxDepth || 9;
    const lines = [], flat = [];
    const skip = /^(SCRIPT|STYLE|LINK|META|NOSCRIPT|SVG|PATH|DEFS|G)$/;
    const walk = (el, d, parentIdx) => {
      if (d > D) return;
      const kids = Array.from(el.children).filter(c => !skip.test(c.tagName));
      const r = rect(el), s = cs(el);
      const own = path(el);
      const hidden = s.display === 'none' ? ' [none]' : (s.visibility === 'hidden' ? ' [hidden]' : '');
      const idx = flat.length;
      flat.push({ d, own, parent: parentIdx, kids: kids.length, w: rd(r.width), h: rd(r.height),
        display: s.display, position: s.position, overflow: s.overflow });
      if (d > 0 || el === document.body) {
        lines.push('  '.repeat(d) + '├─ ' + own + (kids.length ? ' (' + kids.length + ')' : '') + hidden);
      }
      kids.forEach(k => walk(k, d + 1, idx));
    };
    walk(document.body, 0, -1);
    UIC.data.c3 = { 行数: lines.length, 树: lines, 平铺: flat };
    console.log(lines.join('\n'));
    console.log('%c共 ' + lines.length + ' 行（深度上限 ' + D + '）。'
      + '[none] = display:none，A 端登录卡与 .tk-tabs 都属于这类：仍在 DOM、占 0 尺寸、'
      + '会被按尺寸过滤的检查漏掉 —— 重构时应从 DOM 移除而不是只 display:none', 'color:#0a7d5a');
    return UIC.data.c3;
  };

  /* ══ 4 组件清单：实例数 / 尺寸 / 是否唯一 / 未知类名 ═════════════════════ */
  UIC.c4 = function c4() {
    const list = COMPONENTS.map(([sel, role, desc]) => {
      const q = sel.startsWith('.') ? sel : '.' + sel;
      let els = [];
      try { els = $$(q); } catch (e) { }
      const vis = els.filter(shown);
      const ws = vis.map(e => rect(e).width), hs = vis.map(e => rect(e).height);
      return {
        选择器: q, 角色: role, 说明: desc,
        实例: els.length, 可见: vis.length,
        宽: ws.length ? rd(Math.min(...ws)) + '–' + rd(Math.max(...ws)) : '-',
        高: hs.length ? rd(Math.min(...hs)) + '–' + rd(Math.max(...hs)) : '-',
        唯一: els.length === 1 ? '是' : (els.length === 0 ? '缺失' : '否')
      };
    });
    /* 4.2 未知类名：DOM 里出现但字典没收录的 class（找漏掉的一次性组件/拼写错误） */
    const known = new Set(COMPONENTS.map(c => c[0].replace(/^\./, '')));
    const tokenCount = {};
    $$('body *').forEach(el => {
      if (typeof el.className !== 'string') return;
      el.className.split(/\s+/).filter(Boolean).forEach(t => {
        if (known.has(t)) return;
        if (/^(fa-|tk-|el-|is-|has-)/.test(t)) return;   // 图标库 / Twikoo / ElementUI / 状态类另计
        tokenCount[t] = (tokenCount[t] || 0) + 1;
      });
    });
    const unknown = Object.entries(tokenCount).sort((a, b) => b[1] - a[1]).slice(0, 40);
    UIC.data.c4 = { 组件: list, 未知类名: unknown };
    console.table(list);
    if (unknown.length) {
      console.log('%c字典外的类名 ' + unknown.length + ' 个（可能是漏登记的一次性组件）：', 'color:#c60');
      console.table(unknown.map(([k, v]) => ({ 类名: k, 出现: v })));
    }
    console.log('%c预期：「可见」= 0 的组件是当前视图用不到的（如 config-card 只在概览页）；'
      + '「唯一=否」且实例数 = 硬编码份数（config-card 应为 6、nav-item 应为 13）→ '
      + '这些是重构时最该数据化的部分', 'color:#0a7d5a');
    return UIC.data.c4;
  };

  /* ══ 5 状态矩阵：同类组件的状态命名与实样式 ══════════════════════════════ */
  UIC.c5 = function c5() {
    const rows = [];
    STATE_CLS.forEach(st => {
      const els = $$('.' + CSS.escape(st));
      if (!els.length) return;
      els.slice(0, 6).forEach(el => {
        const s = cs(el);
        rows.push({
          状态类: st, 元素: path(el),
          标签: cl(el.textContent, 18) || '(无文字)',
          可见: shown(el) ? 1 : 0,
          颜色: s.color, 背景: s.backgroundColor,
          边框: s.borderTopWidth + ' ' + s.borderTopStyle + ' ' + s.borderTopColor,
          透明度: s.opacity, 变换: s.transform === 'none' ? '' : cl(s.transform, 22)
        });
      });
    });
    /* 5.2 同类组件状态一致性：nav-item 有 active，config-card 有没有？detail 用 active 还是 show？ */
    const naming = {};
    STATE_CLS.forEach(st => {
      const n = $$('.' + CSS.escape(st)).length;
      if (n) naming[st] = n;
    });
    const conflict = [];
    [['nav-item', 'active'], ['nav-sub-item', 'active'], ['config-card', 'active'],
    ['detail-overlay', 'active'], ['custom-select', 'open'], ['nav-submenu', 'open']]
      .forEach(([comp, st]) => {
        const total = $$('.' + comp).length;
        const on = $$('.' + comp + '.' + st).length;
        if (total) conflict.push({ 组件: comp, 期望状态类: st, 实例: total, 当前命中: on });
      });
    UIC.data.c5 = { 明细: rows, 状态类统计: naming, 一致性: conflict };
    console.table(rows.slice(0, 40));
    console.log('%c状态类分布：' + JSON.stringify(naming), 'color:#0a0');
    console.table(conflict);
    console.log('%c预期：active/open/show 三类命名混用是可接受的，但同一组件族必须统一 —— '
      + '若 nav-item 用 active、nav-sub-item 也用 active、config-card 却用别的，重构成 '
      + 'data-state="on|off" 单一约定', 'color:#0a7d5a');
    return UIC.data.c5;
  };

  /* ══ 6 规范违规扫描：内联样式 / 裸值 / 层级 / 可访问性 / 触控 ═══════════ */
  UIC.c6 = function c6() {
    /* 6.1 内联 style */
    const inline = $$('[style]').filter(el => !/^(SCRIPT|LINK|META)$/.test(el.tagName))
      .map(el => ({ 元素: path(el), 样式: cl(el.getAttribute('style'), 60) }));
    /* 6.2 !important 使用点（CSSOM 里） */
    const imp = [];
    const scan = rules => {
      for (const r of rules) {
        try {
          if (r.cssRules && r.cssRules.length && !r.selectorText) { scan(r.cssRules); continue; }
          const t = r.cssText || '';
          if (t.includes('!important')) imp.push(cl(r.selectorText || r.media && ('@media ' + r.media.mediaText), 60));
        } catch (e) { }
      }
    };
    for (const sh of $$('link[rel=stylesheet], style')) {
      try { if (sh.sheet) scan(sh.sheet.cssRules); } catch (e) { }
    }
    /* 6.3 z-index 层级表 */
    const z = [];
    $$('body *').forEach(el => {
      const v = cs(el).zIndex;
      if (v !== 'auto' && v !== '0') z.push({ z: +v, 元素: path(el) });
    });
    z.sort((a, b) => b.z - a.z);
    /* 6.4 可见元素里的裸色值（不走 var 的 hex/rgb） */
    const rawColor = {};
    $$('body *').filter(shown).slice(0, 900).forEach(el => {
      const s = cs(el);
      ['color', 'backgroundColor', 'borderTopColor'].forEach(k => {
        const v = s[k];
        if (!v || v === 'rgba(0, 0, 0, 0)') return;
        if (/^rgba?\(/.test(v) || /^rgb\(/.test(v)) { rawColor[v] = (rawColor[v] || 0) + 1; }
      });
    });
    /* 6.5 触控目标 < 44×44 */
    const small = [];
    $$('button, a[href], [role=button], .nav-item, .nav-sub-item, .config-card, .icon-btn, .tk-button')
      .filter(shown).forEach(el => {
        const r = rect(el);
        if (r.width < 44 || r.height < 44) small.push({ 元素: path(el), 尺寸: rd(r.width) + '×' + rd(r.height), 文字: cl(el.textContent, 12) });
      });
    /* 6.6 可聚焦但无可访问名 */
    const focusables = $$('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').filter(shown);
    const noName = focusables.filter(el => {
      const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.value || '').trim();
      const labelled = el.id && $('label[for="' + CSS.escape(el.id) + '"]');
      return !name && !labelled;
    }).map(el => path(el));
    /* 6.7 重复 id */
    const idMap = {};
    $$('[id]').forEach(el => { idMap[el.id] = (idMap[el.id] || 0) + 1; });
    const dupId = Object.entries(idMap).filter(([, n]) => n > 1);
    /* 6.8 文本溢出（scrollWidth 超 clientWidth 且被裁） */
    const clipped = $$('body *').filter(el => {
      const s = cs(el);
      return el.scrollWidth > el.clientWidth + 2 && (s.overflowX === 'hidden' || s.overflowX === 'clip')
        && cl(el.textContent, 1) && !/tk-avatar/.test(el.className);
    }).slice(0, 20).map(el => ({ 元素: path(el), 文本: cl(el.textContent, 30), 溢出: (el.scrollWidth - el.clientWidth) + 'px' }));

    const out = {
      内联样式: inline, 内联数: inline.length,
      important: { 数: imp.length, 选择器: imp.slice(0, 30) },
      z层级: z.slice(0, 25),
      裸色值: { 去重后: Object.keys(rawColor).length, 频次: Object.entries(rawColor).sort((a, b) => b[1] - a[1]).slice(0, 25) },
      触控过小: small,
      可聚焦: focusables.length, 无名称: noName,
      重复id: dupId, 文本被裁: clipped
    };
    UIC.data.c6 = out;
    console.log('%c内联 style ' + inline.length + ' 处 ｜ !important ' + imp.length + ' 处 ｜ 裸色值 '
      + Object.keys(rawColor).length + ' 个 ｜ z-index 层级 ' + z.length + ' 个 ｜ 触控 <44 ' + small.length
      + ' 个 ｜ 可聚焦 ' + focusables.length + ' 个（无名称 ' + noName.length + '）｜ 重复 id ' + dupId.length,
      'font-weight:bold');
    console.table(inline.slice(0, 15));
    console.table(z.slice(0, 15));
    console.table(small.slice(0, 20));
    console.log('%c预期：内联 style 应 < 10（当前 HTML 里 33 处，多为 style="display:none" 与 nav-submenu 的 position）；'
      + 'z-index 应成阶梯（100/200/1000/2000），出现 9999 说明补丁叠补丁；'
      + '触控 <44 在桌面端可容忍，但重构目标是移动端全部 ≥44', 'color:#0a7d5a');
    return out;
  };

  /* ══ 7 响应式：断点 / 宽度链 / 溢出源 ════════════════════════════════════ */
  UIC.c7 = function c7() {
    /* 7.1 CSSOM 里所有媒体查询，带来源表 —— 否则分不清哪些断点是自己写的、哪些是 Twikoo/图标库带的 */
    const mq = [];
    const scan = (rules, src) => {
      for (const r of rules) {
        try {
          if (r.type === CSSRule.MEDIA_RULE) {
            mq.push({ 断点: r.media.mediaText, 规则数: r.cssRules.length, 来源: src });
            scan(r.cssRules, src);
          } else if (r.cssRules && r.cssRules.length && !r.selectorText) scan(r.cssRules, src);
        } catch (e) { }
      }
    };
    $$('link[rel=stylesheet], style').forEach((node, i) => {
      const label = sheetLabel(node, i);
      try { if (node.sheet) scan(node.sheet.cssRules, label); } catch (e) { }
    });
    /* 同断点合并来源，便于一眼看出「这条是谁写的」 */
    const mqMerged = [];
    mq.forEach(m => {
      const hit = mqMerged.find(x => x.断点 === m.断点);
      if (hit) { hit.规则数 += m.规则数; if (!hit.来源.includes(m.来源)) hit.来源 += ' + ' + m.来源; }
      else mqMerged.push({ 断点: m.断点, 规则数: m.规则数, 来源: m.来源 });
    });
    /* 7.2 常见档位的命中状态（不改视口，只问 matchMedia） */
    const probes = [375, 480, 600, 768, 1024, 1280, 1440];
    const hit = probes.map(w => ({
      宽度: w,
      当前是否适用这个宽度: innerWidth <= w ? '是' : '否',
      'max-width 命中': matchMedia('(max-width:' + w + 'px)').matches,
      'min-width 命中': matchMedia('(min-width:' + w + 'px)').matches
    }));
    /* 7.3 宽度链：从 body 逐层找谁把宽度撑破 */
    const chain = [];
    let el = document.body;
    const seen = new Set();
    while (el && chain.length < 24 && !seen.has(el)) {
      seen.add(el);
      const r = rect(el);
      chain.push({ 元素: path(el), 宽: rd(r.width), scroll宽: el.scrollWidth, 溢: Math.max(0, el.scrollWidth - el.clientWidth) });
      const worst = Array.from(el.children).sort((a, b) => rect(b).width - rect(a).width)[0];
      if (!worst || rect(worst).width < 1) break;
      el = worst;
    }
    /* 7.4 会被 768 断点改写的元素（用于换视口后重点复核） */
    const at768 = $$('.sidebar, .topbar, .content-scroll, .breadcrumb, .page-head, .tk-admin-config-item')
      .map(el => ({ 元素: path(el), 宽: rd(rect(el).width), 列: cs(el).gridTemplateColumns.slice(0, 40) }));

    /* 7.5 内层横向溢出：documentElement 不增长 ≠ 没溢出。
       overflow-y:auto 会把 overflow-x 计算成 auto，溢出被内层容器吃掉，
       页面看不到滚动条，但内容其实已经被挤/裁（800 档就栽在这里）。 */
    const inner = [];
    $$('body *').forEach(el => {
      const s = cs(el);
      if (s.overflowX !== 'auto' && s.overflowX !== 'scroll') return;
      const d = el.scrollWidth - el.clientWidth;
      if (d > 1) inner.push({ 元素: path(el), overflowX: s.overflowX, client: el.clientWidth, scroll: el.scrollWidth, 溢: d });
    });
    /* 7.6 栅格超宽：解析出的列宽总和 > 容器宽 → 必有列被压到 0。
       这是「描述列消失」这类静默故障的唯一可测信号。 */
    const gridOver = $$('.tk-admin-config-item').filter(shown).map(el => {
      const t = cs(el).gridTemplateColumns;
      if (!t || t === 'none') return null;
      const tracks = t.split(/\s+/).map(v => parseFloat(v)).filter(v => !isNaN(v));
      const gap = parseFloat(cs(el).columnGap) || 0;
      const need = tracks.reduce((a, b) => a + b, 0) + gap * Math.max(0, tracks.length - 1);
      const client = el.clientWidth;
      return { 元素: path(el).slice(0, 40), 容器: client, 需要: Math.round(need), 缺: Math.max(0, el.scrollWidth - client), 零宽列: tracks.filter(v => v < 1).length, 列: t };
    }).filter(x => x && (x.缺 > 0 || x.零宽列 > 0));

    /* 自研表 = 定义了 --coral 的那张（c2 已算过则复用缓存） */
    const mainSrc = detectMainSheet();
    const isSelf = src => src.split(' + ').indexOf(mainSrc) > -1;
    const selfMQ = mqMerged.filter(m => isSelf(m.来源));
    const out = {
      媒体查询: mqMerged,
      自研断点: selfMQ.map(m => m.断点),
      外部断点: mqMerged.filter(m => !isSelf(m.来源)).map(m => m.断点),
      档位命中: hit,
      宽度链: chain,
      断点敏感元素: at768,
      内层横溢: inner,
      栅格超宽: gridOver,
      当前档位: innerWidth <= 768 ? '移动（≤768）' : innerWidth <= 1024 ? '平板（769–1024）' : '桌面（>1024）'
    };
    UIC.data.c7 = out;
    console.table(mqMerged);
    console.table(hit);
    console.table(chain);
    console.log('%c自研断点：' + (selfMQ.map(m => m.断点).join(' / ') || '无')
      + ' ｜ 外部断点（Twikoo / 图标库自带，不归你管）：' + (out.外部断点.join(' / ') || '无'),
      'color:#0a0');
    if (inner.length) {
      console.log('%c⚠ 内层横向溢出 ' + inner.length + ' 处（整页没有横向滚动条，但内容已被挤）：', 'color:#c60;font-weight:bold');
      console.table(inner.slice(0, 8));
    }
    if (gridOver.length) {
      console.log('%c⚠ 配置行栅格超宽 ' + gridOver.length + ' 行 —— 解析出的列宽总和大于容器，'
        + '必有列被压成 0（描述列整段消失）：', 'color:#c60;font-weight:bold');
      console.table(gridOver.slice(0, 6));
    }
    console.log('%c预期：自研断点只有 (max-width: 768px) 一条 —— 这是移动端问题的根因：'
      + '769–1024 的平板区间没有任何规则，252px 侧栏把内容压到 475px。'
      + '⚠ 判读顺序：先看「栅格超宽」有没有值（有值 = 列被压没了），再看「内层横溢」，'
      + '最后才看宽度链 —— 只看 documentElement 的 scrollWidth 会漏掉被内边距吸收的溢出。'
      + '换视口：DevTools → Ctrl+Shift+M → 依次 375 / 768 / 800 / 1024 / 1440，每档重跑 c7()',
      'color:#0a7d5a');
    return out;
  };

  /* ══ 8 交互一致性：可点击面 / 焦点序 / 语义 ══════════════════════════════ */
  UIC.c8 = function c8() {
    /* 8.1 可点击面清单 */
    const clickables = $$('button, a[href], [role=button], [onclick], .nav-item, .nav-sub-item, .config-card, .custom-select-input')
      .filter(shown).map(el => {
        const r = rect(el);
        return {
          元素: path(el),
          文字: cl(el.textContent, 16),
          原生控件: /^(BUTTON|A|INPUT)$/.test(el.tagName) ? '是' : '否',
          类型: el.getAttribute('type') || (el.tagName === 'A' ? 'link' : ''),
          aria: el.getAttribute('aria-label') || el.getAttribute('aria-expanded') || '',
          title: el.getAttribute('title') || '',
          tabindex: el.getAttribute('tabindex') || '',
          尺寸: rd(r.width) + '×' + rd(r.height),
          光标: cs(el).cursor
        };
      });
    /* 8.2 焦点顺序（DOM 序，仅可见 + 可聚焦） */
    const seq = $$('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')
      .filter(shown).map((el, i) => ({ 序: i + 1, 元素: path(el), 文字: cl(el.textContent || el.value, 14) }));
    /* 8.3 弹层语义 */
    const dlg = $('.detail-overlay');
    const dlgInfo = dlg ? {
      存在: 1,
      role: dlg.getAttribute('role') || '(缺 role=dialog)',
      ariaModal: dlg.getAttribute('aria-modal') || '(缺 aria-modal)',
      有标签: !!dlg.getAttribute('aria-label') || !!dlg.getAttribute('aria-labelledby'),
      打开态类: dlg.className,
      焦点是否在弹层内: dlg.contains(document.activeElement)
    } : { 存在: 0 };
    /* 8.4 事件绑定：getEventListeners 仅 DevTools Console 可用 */
    let evt = { 可用: typeof getEventListeners === 'function' };
    if (evt.可用) {
      const targets = ['.sidebar', '.nav-item', '.config-card', '.custom-select-input', '.detail-overlay', '.detail-close'];
      evt.明细 = targets.map(t => {
        const el = $(t);
        if (!el) return { 目标: t, 监听: '未找到元素' };
        const l = getEventListeners(el);
        return { 目标: t, 监听: Object.keys(l).map(k => k + '×' + l[k].length).join(' ') || '无' };
      });
    }
    /* 8.5 表单控件语义 */
    const forms = $$('input, select, textarea').filter(shown).map(el => ({
      元素: path(el), type: el.type || el.tagName.toLowerCase(),
      name: el.name || '', id: el.id || '',
      有label: (el.id && $('label[for="' + CSS.escape(el.id) + '"]')) ? 1 : 0,
      有placeholder: el.placeholder ? 1 : 0,
      有aria: el.getAttribute('aria-label') ? 1 : 0
    }));
    const out = { 可点击: clickables, 焦点序: seq, 弹层: dlgInfo, 事件: evt, 表单控件: forms };
    UIC.data.c8 = out;
    console.table(clickables.slice(0, 30));
    console.table(evt.明细 || []);
    console.log('%c弹层语义：' + JSON.stringify(dlgInfo), 'color:#0a0');
    console.log('%c预期：可点击面里「原生控件=否」的应只保留 nav-item / nav-sub-item / config-card 三类'
      + '（它们承载路由，需补 role=button + tabindex=0 + Enter/Space 键处理）；'
      + '弹层缺 role=dialog / aria-modal 是最常见的无障碍缺口', 'color:#0a7d5a');
    return out;
  };

  /* ══ 9 视图遍历：逐个切页采集（会切界面，不改数据） ═══════════════════════
     这一步正是上一轮 check-both.js 漏掉的部分：只在初始页采过一次。
     这里逐个点 nav → 等渲染 → 采 → 最后切回原视图。 */
  UIC.c9 = async function c9() {
    const views = [];
    $$('.nav-item[data-tab]').forEach(el => views.push({ kind: 'tab', key: el.dataset.tab, el }));
    $$('.nav-sub-item[data-config]').forEach(el => views.push({ kind: 'config', key: el.dataset.config, el }));
    if (!views.length) {
      console.warn('没有可切视图（.nav-item[data-tab] / .nav-sub-item[data-config] 都没找到）');
      return [];
    }
    const startActive = $$('.nav-item.active, .nav-sub-item.active')[0];
    const href0 = location.href;
    const guard = e => { const a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (a) e.preventDefault(); };
    document.addEventListener('click', guard, true);

    const rows = [];
    for (const v of views) {
      try {
        v.el.click();
        await sleep(520);                                  // 等 Twikoo 重渲染
        if (location.href !== href0) { rows.push({ 视图: v.key, 错误: '页面被导航，已中止' }); break; }
        const cfgItems = $$('.tk-admin-config-item').filter(shown);
        const cmtItems = $$('.tk-admin-comment-item').filter(shown);
        /* 关键：逐视图量栅格是否超出容器。整页 scrollWidth 看不出来，
           但「描述列被压成 0」会稳定地表现为 缺 > 0 且 零宽列 > 0。 */
        let 列缺 = 0, 零宽列 = 0;
        const probe = cfgItems[0];
        if (probe) {
          const t = cs(probe).gridTemplateColumns || '';
          const tracks = t.split(/\s+/).map(x => parseFloat(x)).filter(x => !isNaN(x));
          const gap = parseFloat(cs(probe).columnGap) || 0;
          const need = tracks.reduce((a, b) => a + b, 0) + gap * Math.max(0, tracks.length - 1);
          /* 用 scrollWidth 实测差，而不是 need−client：末列若被 overflow:hidden 截断，
             need−client 会高估（实测 800 档 need−client=46，真实溢出 33） */
          列缺 = Math.max(0, probe.scrollWidth - probe.clientWidth);
          零宽列 = tracks.filter(x => x < 1).length;
          列需 = Math.round(need);
        }
        rows.push({
          视图: v.kind + ':' + v.key,
          标题: cl(($('#pageTitle') || {}).textContent, 22),
          面包屑: cl(($('#crumbCurrent') || {}).textContent, 16),
          配置行: cfgItems.length,
          评论行: cmtItems.length,
          可见配置组: $$('.tk-admin-config-group').filter(shown).length,
          首行控件: cfgItems[0] ? cl(cfgItems[0].textContent, 26) : '',
          面板宽: rd((rect($('.tk-admin') || document.body)).width),
          横向溢出: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
          栅格缺: 列缺,
          列需: 列需,
          零宽列: 零宽列,
          视口内可见节点: $$('body *').filter(shown).length
        });
      } catch (e) {
        rows.push({ 视图: v.key, 错误: String(e).slice(0, 60) });
      }
    }
    document.removeEventListener('click', guard, true);
    if (startActive) { try { startActive.click(); await sleep(320); } catch (e) { } }

    UIC.data.c9 = rows;
    console.table(rows);
    console.log('%c共切 ' + rows.length + ' 个视图并已切回原处。预期：配置类视图各 3–23 行、'
      + '评论视图 5 行、栅格缺恒为 0；若某视图「配置行 = 0」而它本该有配置，说明该分组渲染失败或选择器失效；'
      + '若「栅格缺 > 0」或「零宽列 > 0」→ 该视图有列被压成 0 宽度（描述列会整段消失）',
      'color:#0a7d5a');
    return rows;
  };

  /* ══ 10 汇总导出 ═════════════════════════════════════════════════════════ */
  UIC.c10 = function c10() {
    const pack = {
      采集时间: new Date().toISOString(),
      页面: location.href,
      视口: innerWidth + '×' + innerHeight,
      数据: UIC.data,
      说明: 'UI 重构前的事实底稿；由 ui-collect.js 只读采集'
    };
    const json = JSON.stringify(pack, null, 1);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ui-audit-' + innerWidth + 'x' + innerHeight + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { console.warn('下载失败，可用 copy(__UIC_JSON) 手动复制', e); }
    window.__UIC = pack;
    window.__UIC_JSON = json;
    const done = Object.keys(UIC.data).sort();
    console.log('%c已导出。已采集段落：' + done.join(' / ') + '（共 ' + (json.length / 1024).toFixed(1) + ' KB）',
      'background:#0a7d5a;color:#fff;padding:3px 8px;border-radius:4px');
    const miss = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9'].filter(k => !UIC.data[k]);
    if (miss.length) console.warn('尚未执行的段：' + miss.join(' / ') + ' —— 缺段不影响已采部分，但方案会缺对应维度');
    return pack;
  };

  /* ══ all：顺序全跑（c9 会切界面，放最后） ════════════════════════════════
     单段失败不阻断后续：某段抛错只记进 UIC.errors，c9 与导出照常执行。
     否则 c1..c8 里任意一处 null 引用就会让整轮白跑、连 JSON 都拿不到。 */
  UIC.errors = [];
  UIC.all = async function all() {
    const t0 = Date.now();
    const steps = [
      ['c1', () => UIC.c1()],
      ['c2', () => UIC.c2()],
      ['c3', () => UIC.c3(9)],
      ['c4', () => UIC.c4()],
      ['c5', () => UIC.c5()],
      ['c6', () => UIC.c6()],
      ['c7', () => UIC.c7()],
      ['c8', () => UIC.c8()],
      ['c9', () => UIC.c9()]           // 异步，单独 await
    ];
    console.log('%c开始全量采集（约 6 秒，期间界面会闪一下）…', 'color:#0a7d5a;font-weight:bold');
    for (const [name, run] of steps) {
      try {
        await run();
      } catch (e) {
        UIC.errors.push({ 段: name, 错误: String(e && e.message || e).slice(0, 200) });
        console.warn('  ✗ ' + name + ' 失败：' + (e && e.message || e) + ' —— 已跳过，继续下一段');
      }
    }
    if (UIC.errors.length) {
      /* 写进 UIC.data 再导出，否则下载的 JSON 里看不到失败段 */
      UIC.data['失败段'] = UIC.errors;
      console.log('%c⚠ 有 ' + UIC.errors.length + ' 段失败（其余已采到并导出）：', 'color:#c60;font-weight:bold');
      console.table(UIC.errors);
    }
    const pack = UIC.c10();
    console.log('%c全量完成，耗时 ' + ((Date.now() - t0) / 1000).toFixed(1) + 's', 'color:#0a7d5a');
    return pack;
  };

  UIC.help = function help() {
    console.table([
      { 命令: 'UIC.c1()', 采什么: '环境与视口基线（DPR / 主题 / 字体是否真加载 / 横向溢出）', 改界面: '否' },
      { 命令: 'UIC.c2()', 采什么: '设计令牌：定义值 / 引用次数 / 闲置清单', 改界面: '否' },
      { 命令: 'UIC.c3(9)', 采什么: 'DOM 层级树（深度 9，含尺寸与 display）', 改界面: '否' },
      { 命令: 'UIC.c4()', 采什么: '组件字典命中情况 + 字典外类名', 改界面: '否' },
      { 命令: 'UIC.c5()', 采什么: '状态类矩阵与同类组件状态命名一致性', 改界面: '否' },
      { 命令: 'UIC.c6()', 采什么: '内联样式 / !important / z-index / 裸色值 / 触控 44 / 无障碍', 改界面: '否' },
      { 命令: 'UIC.c7()', 采什么: '断点清单 / 档位命中 / 宽度链 / 溢出源', 改界面: '否' },
      { 命令: 'UIC.c8()', 采什么: '可点击面 / 焦点顺序 / 弹层语义 / 表单语义', 改界面: '否' },
      { 命令: 'UIC.c9()', 采什么: '逐个切 10 个视图（4 tab + 6 配置分组），记录各页配置行/评论行/溢出', 改界面: '是（切视图，自动切回）' },
      { 命令: 'UIC.c10()', 采什么: '合并以上全部 → 下载 ui-audit-<视口>.json', 改界面: '否（下载文件）' },
      { 命令: 'UIC.all()', 采什么: '按顺序全跑（含 c9），最后自动导出', 改界面: '是（同 c9）' }
    ]);
    console.log('%c建议：一般情况直接 UIC.all() 即可（约 6 秒，自动导出，单段失败不中断）；'
      + '只有想分步看某一段时才单独跑 c1→c2→c4。'
      + '在 375 / 768 / 1024 / 1440 四档各跑一次 all()，才能拿到真实的响应式表现',
      'color:#0a7d5a;font-size:13px');
  };

  window.UIC = UIC;
  console.log('%cUI 采集器已装载\n%c· UIC.help()  看命令清单\n· UIC.all()   一键全跑并导出\n'
    + '· 先登录、进「评论管理」、确认列表已出现再跑',
    'background:#0a7d5a;color:#fff;padding:4px 10px;border-radius:4px;font-weight:bold',
    'color:#666');
})();
