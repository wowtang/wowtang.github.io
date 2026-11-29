/* ============================================================
   评论管理后台 · 全组件提取器 v2（一次跑完，自动下载 JSON）
   ------------------------------------------------------------
   用法：登录后打开评论管理页 → F12 → Console → 整段粘贴 → 回车
   产出：cm-ui-full-<时间>.json（自动下载）

   相比 v1 补的六件事：
   1. 全站作用域（外壳 + 四个子页 + 弹层 + 抽屉），不再只采 .tk-admin-container
   2. 明/暗两套主题各采一遍（含令牌实际取值）
   3. 隐藏元素（display:none / 0 尺寸）照样采，标 vis:false——配置概览、
      详情弹层、二级菜单这类「没打开时看不见」的组件才是漏采重灾区
   4. 交互态：自定义下拉展开、多选展开、详情弹层打开、移动抽屉打开
   5. 规则溯源：遍历 document.styleSheets，报出每个元素「哪条规则赢了」
      （含 !important、媒体条件、样式表来源）——蓝色按钮/被覆盖的圆角
      这类问题直接给答案，不用猜
   6. 变量溯源：每个 CSS 变量在哪条规则里被重定义，暴露覆盖链
   ============================================================ */
(async () => {
  'use strict';

  /* ── 0. 工具 ─────────────────────────────────────────── */
  const T0 = performance.now();
  const S = ms => new Promise(r => setTimeout(r, ms));
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  // 统一颜色写法：去掉逗号/括号内多余空格，但保留 color(srgb ...) 的内部空格
  const cl = c => String(c || '').trim().replace(/\s*,\s*/g, ',')
    .replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  const clsOf = e => typeof e.className === 'string' ? e.className.trim() : '';
  const tag = e => e.tagName ? e.tagName.toLowerCase() : '?';
  const R = n => Math.round(n);
  const pk = e => !e ? 'null' : tag(e) + (e.id ? '#' + e.id : '') + (clsOf(e) ? '.' + clsOf(e).split(/\s+/).slice(0, 4).join('.') : '');
  const box = e => { const r = e.getBoundingClientRect(); return R(r.width) + 'x' + R(r.height) + '@' + R(r.left) + ',' + R(r.top); };
  const shown = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0 && r.width > 0 && r.height > 0; };
  const theme = () => document.documentElement.getAttribute('data-theme') || 'light';
  const setTheme = t => document.documentElement.setAttribute('data-theme', t);

  const STY = e => {
    const s = getComputedStyle(e);
    return {
      bg: cl(s.backgroundColor), fg: cl(s.color), bd: cl(s.borderColor), bw: s.borderWidth,
      br: s.borderRadius, fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight,
      ff: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
      p: cl(s.padding), m: cl(s.margin), d: s.display, pos: s.position, z: s.zIndex,
      ov: cl(s.overflow), gap: s.gap, gtc: s.gridTemplateColumns === 'none' ? '' : s.gridTemplateColumns,
      sh: s.boxShadow === 'none' ? '' : cl(s.boxShadow).slice(0, 48)
    };
  };

  /* ── 1. 规则索引 ─────────────────────────────────────── */
  let RULES = null;
  function ruleIndex() {
    if (RULES) return RULES;
    const out = []; let inline = 0;
    for (const sh of document.styleSheets) {
      let rs = null;
      try { rs = sh.cssRules; } catch (e) {
        out.push({ sel: '（跨域样式表，无法读取）', href: sh.href || '?', media: '', css: '', imp: false, skip: true });
        continue;
      }
      if (!rs) continue;
      const href = sh.href ? decodeURIComponent(sh.href.split('/').pop()) : 'inline#' + (++inline);
      (function walk(list, media) {
        for (const r of list) {
          if (r.cssRules && r.selectorText === undefined) {
            const cond = r.conditionText || (r.media && r.media.mediaText) || '';
            walk(r.cssRules, (media ? media + ' && ' : '') + cond);
            continue;
          }
          if (r.selectorText && r.style && r.style.length) {
            const css = r.style.cssText;
            const parts = [];
            for (const raw of r.selectorText.split(',')) {
              const p = raw.trim();
              if (!p || STATE_RE.test(p)) continue;
              const p2 = p.replace(/::?(before|after|first-line|first-letter|placeholder|selection|marker)\b/g, '');
              if (!p2) continue;
              parts.push([p2, p, specOf(p)]);
            }
            if (!parts.length) continue;
            out.push({ parts, href, media: media || '', css, imp: css.indexOf('!important') > -1 });
          }
        }
      })(rs, '');
    }
    RULES = out;
    return out;
  }

  function specOf(sel) {
    const s = sel.replace(/::(before|after|first-line|first-letter|placeholder|selection|marker)/g, '');
    const a = (s.match(/#[\w-]+/g) || []).length;
    const b = (s.match(/\.[\w-]+/g) || []).length + (s.match(/\[[^\]]*\]/g) || []).length +
      (s.match(/:(?!:)[\w-]+/g) || []).length;
    const c = (s.match(/(^|[\s>+~,(])([a-zA-Z][\w-]*)/g) || []).length;
    return a * 10000 + b * 100 + c;
  }

  const STATE_RE = /:(hover|active|focus|focus-within|focus-visible|visited|link|target|checked|disabled|open)\b/;
  function matchSel(el, rule) {
    for (const part of rule.parts) {
      try { if (el.matches(part[0])) return part; } catch (e) { }
    }
    return null;
  }

  let MATCH_CACHE = new WeakMap();
  function matched(el) {
    const cached = MATCH_CACHE.get(el);
    if (cached) return cached;
    const rs = ruleIndex(); const hits = [];
    for (let i = 0; i < rs.length; i++) {
      const r = rs[i]; if (r.skip) continue;
      const m = matchSel(el, r);
      if (!m) continue;
      hits.push({ sel: m[1], href: r.href, media: r.media, imp: r.imp, sp: m[2], css: r.css, order: i });
    }
    MATCH_CACHE.set(el, hits);
    return hits;
  }

  const PROPS = ['color', 'background-color', 'background', 'background-image', 'border-radius',
    'border-color', 'border-width', 'border-style', 'font-size', 'font-weight', 'font-family',
    'line-height', 'height', 'min-height', 'max-width', 'width', 'padding', 'margin',
    'display', 'grid-template-columns', 'gap', 'letter-spacing', 'text-transform', 'opacity', 'transition'];

  function prov(el, hits) {
    const eff = {};
    for (const p of PROPS) {
      let best = null;
      const re = new RegExp('(?:^|;)\\s*' + p.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&') + '\\s*:([^;]+)', 'i');
      for (const h of hits) {
        const mm = h.css.match(re); if (!mm) continue;
        const w = (h.imp ? 1e12 : 0) + h.sp * 1e5 + h.order;
        if (!best || w >= best.w) best = { w, val: mm[1].trim(), sel: h.sel, href: h.href, imp: h.imp, media: h.media };
      }
      if (best) eff[p] = best.val + (best.imp ? ' !important' : '') + ' ← ' + best.sel +
        (best.media ? ' @' + best.media : '') + ' [' + best.href + ']';
    }
    // 继承来源：自身没设 color/font-size 时，往上找最近一个设了它的祖先
    const inh = {};
    for (const p of ['color', 'font-size', 'font-family', 'line-height']) {
      if (eff[p]) continue;
      let n = el.parentElement, d = 0;
      while (n && d < 9) {
        const hs = matched(n);
        let best = null;
        const re = new RegExp('(?:^|;)\\s*' + p + '\\s*:([^;]+)', 'i');
        for (const h of hs) {
          const mm = h.css.match(re); if (!mm) continue;
          const w = (h.imp ? 1e12 : 0) + h.sp * 1e5 + h.order;
          if (!best || w >= best.w) best = { w, val: mm[1].trim(), sel: h.sel };
        }
        if (best) { inh[p] = best.val + ' ← ' + best.sel + ' [' + pk(n) + ', 上溯 ' + d + ' 层]'; break; }
        n = n.parentElement; d++;
      }
      if (!inh[p]) inh[p] = '（未在 9 层祖先内找到显式声明，最终值 = ' + getComputedStyle(el).getPropertyValue(p).trim() + '）';
    }
    return {
      命中规则数: hits.length,
      命中规则: hits.slice(0, 10).map(h => h.sel + ' :: ' + h.css.slice(0, 110) + (h.media ? ' @' + h.media : '')),
      生效声明: eff,
      继承来源: inh
    };
  }

  function varProv(name) {
    const rs = ruleIndex(); const out = [];
    const re = new RegExp('(?:^|;)\\s*' + name.replace(/-/g, '\\-') + '\\s*:([^;]+)');
    for (const r of rs) {
      if (r.skip) continue;
      const m = r.css.match(re);
      if (m) out.push({ sel: r.sel, val: m[1].trim(), media: r.media, href: r.href });
    }
    return out;
  }

  /* ── 2. 采集原子 ─────────────────────────────────────── */
  const OWN = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();

  function tree(el, depth, maxD, acc, cap) {
    if (!el || el.nodeType !== 1 || depth > maxD || acc.length > cap) return;
    acc.push({
      d: depth, t: tag(el), c: clsOf(el), id: el.id || '', x: box(el), vis: shown(el), n: el.children.length,
      st: STY(el),
      a: [...el.attributes].filter(a => !/^(class|id|style|d)$/.test(a.name))
        .map(a => a.name + '=' + String(a.value).slice(0, 28)),
      txt: OWN(el).slice(0, 36)
    });
    for (const c of el.children) tree(c, depth + 1, maxD, acc, cap);
  }

  function classDict(root) {
    const map = {};
    for (const e of qa('*', root)) {
      const c = clsOf(e); if (!c) continue;
      const k = c.split(/\s+/).slice(0, 3).join(' ');
      if (!map[k]) {
        map[k] = { n: 0, tag: tag(e), vis: shown(e), x: box(e), st: STY(e),
          txt: (e.textContent || '').trim().slice(0, 20), where: [] };
      }
      map[k].n++;
      if (map[k].where.length < 3 && map[k].n > 1) map[k].where.push(box(e));
    }
    return map;
  }

  function pseudo(root) {
    const out = {};
    for (const e of qa('*', root)) {
      for (const pe of ['::before', '::after']) {
        const s = getComputedStyle(e, pe);
        if (!s || s.content === 'none' || s.content === 'normal') continue;
        const k = pk(e) + pe;
        if (out[k]) continue;
        out[k] = { content: s.content.slice(0, 24), w: s.width, h: s.height,
          bg: cl(s.backgroundColor), pos: s.position, inset: cl(s.inset).slice(0, 24) };
      }
    }
    return out;
  }

  function controls(root) {
    const o = {};
    const SEL = 'button,select,textarea,input,a[href],[role="button"],.tk-button,.el-button,' +
      '[class*="tk-input"],[class*="el-switch"],[class*="ios-toggle"],[class*="custom-select"],[class*="custom-multiselect"]';
    for (const e of qa(SEL, root)) {
      const k = pk(e), r = e.getBoundingClientRect();
      var _v = shown(e);
      if (!o[k]) {
        o[k] = { n: 0, vis: _v, x: box(e), st: STY(e),
          t: (e.textContent || '').trim().slice(0, 16),
          val: String(e.value || '').slice(0, 24),
          ph: e.getAttribute('placeholder') || '',
          ty: e.getAttribute('type') || '',
          aria: e.getAttribute('aria-label') || '',
          tabi: e.getAttribute('tabindex') || '',
          hit: R(Math.max(r.width, 0)) + 'x' + R(Math.max(r.height, 0)) };
      }
      o[k].n++;
      // 一页里同一个选择器常有多个实例（折叠分组里的都是 0×0），
      // 只记第一个会拿到隐藏实例；让可见实例覆盖它
      if (_v && !o[k].vis) { o[k].vis = true; o[k].x = box(e); o[k].st = STY(e); }
    }
    return o;
  }

  /* ── 3. 体检 ─────────────────────────────────────────── */
  const LUM = c => { const m = String(c || '').match(/[\d.]+/g); if (!m || m.length < 3) return null;
    const [r, g, b] = m.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
    return .2126 * r + .7152 * g + .0722 * b; };
  const bgOf = e => { let n = e;
    while (n && n !== document.documentElement) {
      const c = cl(getComputedStyle(n).backgroundColor);
      if (c && c !== 'rgba(0,0,0,0)' && c !== 'transparent') {
        const m = c.match(/[\d.]+/g);
        if (!m || m.length < 4 || +m[3] > .5) return c;
      }
      n = n.parentElement;
    } return 'rgb(255,255,255)'; };
  const CR = (a, b) => { const l1 = LUM(a), l2 = LUM(b); if (l1 == null || l2 == null) return null;
    const h = Math.max(l1, l2), o = Math.min(l1, l2); return +((h + .05) / (o + .05)).toFixed(2); };

  const BLUE = ['rgb(64,158,255)', 'rgb(25,137,250)', 'rgb(64,158,255)'];

  function audit(root) {
    const blue = [], nearWhite = [], small = [], lowCr = [], tiny = [], overflow = [], noName = [];
    const seen = new Set();
    for (const e of qa('*', root)) {
      const vis = shown(e); if (!vis) continue;
      const k = pk(e), s = getComputedStyle(e), bg = cl(s.backgroundColor), fg = cl(s.color);
      const r = e.getBoundingClientRect();
      if ((BLUE.includes(bg) || BLUE.includes(fg)) && blue.length < 24) blue.push(k + '  bg=' + bg + '  "' + (e.textContent || '').trim().slice(0, 8) + '"');
      if (bg === 'rgb(255,255,255)' && e.children.length < 10 && nearWhite.length < 16 && !seen.has('w' + k)) {
        seen.add('w' + k); nearWhite.push(k);
      }
      const isBtn = e.tagName === 'BUTTON' || e.tagName === 'A' || e.getAttribute('role') === 'button';
      if (isBtn && (r.width < 44 || r.height < 44) && small.length < 16) small.push(k + '  ' + box(e));
      if (isBtn && !(e.textContent || '').trim() && !e.getAttribute('aria-label') && !e.getAttribute('title') &&
        noName.length < 10) noName.push(k + '  ' + box(e));
      const fs = parseFloat(s.fontSize);
      if (fs < 11 && (e.textContent || '').trim() && tiny.length < 12) tiny.push(k + '  ' + fs + 'px');
      if (e.scrollWidth - e.clientWidth > 2 && s.overflowX !== 'auto' && s.overflowX !== 'scroll' &&
        overflow.length < 12 && e.clientWidth > 0) overflow.push(k + '  ' + e.scrollWidth + '>' + e.clientWidth);
    }
    for (const e of qa('*', root)) {
      if (lowCr.length >= 18) break;
      if (e.childElementCount || !(e.textContent || '').trim()) continue;
      if ((e.textContent || '').trim().length > 60) continue;
      const s = getComputedStyle(e), fs = parseFloat(s.fontSize);
      if (fs >= 18 || !shown(e)) continue;
      const v = CR(cl(s.color), bgOf(e));
      if (v !== null && v < 4.5) {
        const key = pk(e) + s.color + fs; if (seen.has(key)) continue; seen.add(key);
        lowCr.push(pk(e) + '  ' + cl(s.color) + '/' + fs + 'px = ' + v + ':1  "' + (e.textContent || '').trim().slice(0, 8) + '"');
      }
    }
    return { 蓝色: blue, 纯白底: nearWhite, 触控偏小: small, 低对比: lowCr, 小于11px: tiny, 横向溢出: overflow, 无名称按钮: noName };
  }

  /* ── 4. 快照 ─────────────────────────────────────────── */
  function snapshot(root, cap, full) {
    if (!root) return null;
    const o = {
      根: pk(root), 可见: shown(root),
      节点数: root.querySelectorAll('*').length,
      盒: box(root),
      类字典: classDict(root),
      控件: controls(root),
      体检: audit(root)
    };
    if (full !== false) {
      const t = []; tree(root, 0, 6, t, cap || 900);
      o.树 = t;
      o.伪元素 = pseudo(root);
    }
    return o;
  }

  /* ── 5. 组件清单 ─────────────────────────────────────── */
  const INVENTORY = [
    ['外壳', '.app-layout'], ['侧栏', '#sidebar'], ['侧栏遮罩', '#sidebarOverlay'],
    ['品牌区', '.sidebar-brand'], ['导航分组', '.nav-group'], ['分组标签', '.nav-group-label'],
    ['导航项', '.nav-item'], ['导航徽标', '.nav-item .badge'],
    ['二级菜单', '.nav-submenu'], ['二级项', '.nav-sub-item'],
    ['侧栏底状态卡', '.sidebar-footer'], ['状态卡标签', '.s-label'], ['状态卡值', '.s-value'],
    ['顶栏', '.topbar'], ['汉堡按钮', '#menuToggle'], ['面包屑', '.breadcrumb'],
    ['图标按钮', '.icon-btn'], ['用户区', '.topbar-user'], ['用户头像', '.avatar'],
    ['内容滚动区', '.content-scroll'], ['内容内层', '.content-inner'],
    ['页头', '.page-head'], ['工作区', '.workspace'],
    ['登录卡', '#customLogin'], ['登录卡体', '.custom-login-card'], ['登录输入组', '.custom-input-group'],
    ['登录按钮', '#customLoginBtn'], ['登录错误条', '#loginError'], ['加载器', '#loginLoader'],
    ['配置概览', '#configOverview'], ['概览卡', '.config-card'], ['概览卡图标', '.config-card-icon'],
    ['评论挂载点', '#tcomment'], ['twikoo 根', '.twikoo'],
    ['配置分组', '.tk-admin-config-group'], ['配置组标题', '.tk-admin-config-group-title'],
    ['配置行', '.tk-admin-config-item'],
    ['配置短标题', '.tk-config-short-title'], ['配置标签(2.x无此类)', '.tk-admin-config-label'],
    ['配置输入', '.tk-admin-config-input'], ['配置变量名', '.tk-admin-config-title'],
    ['配置描述', '.tk-admin-config-desc'],
    ['自定义下拉', '.custom-select'], ['下拉浮层', '.custom-select-dropdown'], ['下拉选项', '.custom-select-option'],
    ['多选', '.custom-multiselect'], ['多选标签', '.custom-multiselect-tag'],
    ['开关', '.ios-toggle'], ['开关圆钮', '.ios-toggle-thumb'],
    ['导入卡', '.tk-admin-import'], ['导出卡', '.tk-admin-export'], ['警告条', '.tk-admin-warn'],
    ['导入动作行', '.tk-admin-import-actions'],
    ['评论筛选', '.tk-admin-comment-filter'], ['评论项', '.tk-admin-comment-item'],
    ['评论元信息', '.tk-admin-comment-meta'], ['评论操作', '.tk-admin-actions'],
    ['分页', '.tk-pagination'], ['空态', '.tk-search-empty'],
    ['详情弹层', '#detailOverlay'], ['弹层主体', '.detail-modal'], ['弹层正文', '#detailBody'],
    ['弹层标签', '.detail-label'], ['弹层关闭', '#detailClose'], ['复制按钮', '#detailCopyBtn']
  ];

  function componentList() {
    const out = [];
    for (const [name, sel] of INVENTORY) {
      let els = [];
      try { els = qa(sel); } catch (e) { continue; }
      const e = els[0];
      const rec = { 名: name, 选择器: sel, 数量: els.length };
      if (!e) { rec.存在 = false; out.push(rec); continue; }
      rec.存在 = true;
      rec.可见 = shown(e);
      rec.盒 = box(e);
      rec.样式 = STY(e);
      rec.文本 = (e.textContent || '').trim().slice(0, 40);
      rec.子类名 = [...e.children].slice(0, 8).map(c => clsOf(c) || tag(c));
      if (els.length > 1) rec.样本盒 = els.slice(1, 4).map(box);
      out.push(rec);
    }
    return out;
  }

  /* ── 5.5 规则溯源（按页面） ──────────────────────────── */
  function provPage(root, cap) {
    if (!root) return null;
    const seen = new Set(), out = {};
    for (const e of qa('*', root)) {
      if (Object.keys(out).length >= cap) break;
      if (!shown(e)) continue;
      const c = clsOf(e); if (!c) continue;
      const k0 = c.split(/\s+/).slice(0, 2).join(' ');
      if (seen.has(k0)) continue; seen.add(k0);
      const k = pk(e);
      if (out[k]) continue;
      out[k] = prov(e, matched(e));
    }
    return out;
  }

  /* ── 6. 交互态（按页面分别触发） ──────────────────────── */
  const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

  async function trySelects() {
    const res = {};
    // 分组默认折叠，里面的下拉是 0×0，点不动也测不出遮挡；先全展开
    const closed = qa('#twikoo details').filter(d => !d.open);
    closed.forEach(d => { d.open = true; });
    await S(320);
    const sel = qa('.custom-select').filter(shown)[0] || null;
    if (!sel) { res.下拉开 = { 说明: '本页没有可见的 .custom-select' }; }
    else {
      sel.click(); await S(280);
      const dd = q('.custom-select-dropdown');
      res.下拉开 = dd && shown(dd) ? {
        打开: true, 盒: box(dd), 项数: qa('.custom-select-option').length,
        样式: STY(dd),
        超出视口: dd.getBoundingClientRect().bottom > innerHeight ? '溢出底部' : '正常',
        被裁: (() => { let n = dd.parentElement, d = 0;
          while (n && d < 6) { const s2 = getComputedStyle(n);
            if (/hidden|clip/.test(s2.overflowY + s2.overflowX)) return '祖先 ' + pk(n) + ' 设了 overflow:' + s2.overflow;
            n = n.parentElement; d++; } return '无'; })(),
        体检: audit(dd)
      } : { 打开: false, 说明: '点了 .custom-select 但浮层未出现或不可见' };
      esc(); await S(200);
      if (dd && shown(q('.custom-select-dropdown'))) { document.body.click(); await S(160); }
    }
    const ms = q('.custom-multiselect');
    if (ms) {
      ms.click(); await S(280);
      const d2 = q('.custom-select-dropdown');
      res.多选开 = d2 && shown(d2) ? { 打开: true, 盒: box(d2), 项数: qa('.custom-select-option').length, 样式: STY(d2), 体检: audit(d2) } : { 打开: false };
      esc(); await S(180);
    }
    closed.forEach(d => { d.open = false; });
    return res;
  }

  async function tryDetail() {
    const btn = q('.tk-detail-btn');
    const ov = q('#detailOverlay');
    if (!btn) return { 详情弹层: { 说明: '本页没有 .tk-detail-btn（需在评论管理页且评论已加载）' } };
    btn.click(); await S(380);
    const open = ov && shown(ov);
    const res = open ? {
      打开: true, 盒: box(ov),
      主体: q('.detail-modal') ? box(q('.detail-modal')) : null,
      样式: STY(ov),
      标题: q('#detailTitle') ? q('#detailTitle').textContent.trim() : '',
      正文字数: q('#detailBody') ? q('#detailBody').textContent.trim().length : 0,
      正文前段: q('#detailBody') ? q('#detailBody').textContent.trim().slice(0, 60) : '',
      体检: audit(ov)
    } : { 打开: false, 说明: '点了详情按钮但 #detailOverlay 未显示 —— Vue 3 数据源没接上，或按钮没绑事件' };
    if (open) { const c = q('#detailClose'); if (c) c.click(); else esc(); await S(240); }
    return { 详情弹层: res };
  }

  async function tryDrawer() {
    const mt = q('#menuToggle');
    if (!mt || !shown(mt)) return { 抽屉: { 说明: '汉堡按钮不可见（桌面宽屏）；把窗口拉窄到 <1024px 再跑一次才能采到' } };
    const before = q('#sidebar') ? box(q('#sidebar')) : null;
    mt.click(); await S(360);
    const sb = q('#sidebar'), ov2 = q('#sidebarOverlay');
    const res = {
      打开: sb ? (clsOf(sb).indexOf('open') > -1 || box(sb) !== before) : false,
      展开前: before, 展开后: sb ? box(sb) : null,
      aria: mt.getAttribute('aria-expanded'),
      遮罩: ov2 ? { 显示: shown(ov2), 透明度: getComputedStyle(ov2).opacity, 背景: cl(getComputedStyle(ov2).backgroundColor) } : null
    };
    mt.click(); await S(260);
    return { 抽屉: res };
  }

  /* ── 7. 主流程 ───────────────────────────────────────── */
  if (!document.body.classList.contains('logged-in') && q('#customLogin') && shown(q('#customLogin'))) {
    console.warn('%c未登录：只能采到登录卡。请先登录再跑。', 'color:#cc785c;font-weight:700');
  }

  const nav = t => document.querySelector('.nav-item[data-tab="' + t + '"]');
  const SEEN = new Set();
  const TABS = [['comments', '评论管理'], ['config', '配置中心'], ['import', '数据导入'], ['export', '数据导出']];
  const TOKENS = ['--primary', '--primary-active', '--canvas', '--surface-card', '--surface-soft', '--ink',
    '--hairline', '--bg', '--fg', '--fg-muted', '--muted-soft', '--panel', '--panel-hover', '--line', '--field',
    '--field-line', '--coral-fill', '--on-coral', '--link', '--scroll-thumb', '--r-sm', '--r-md', '--r-lg',
    '--t-2xs', '--t-sm', '--t-md', '--sp-sm', '--sp-md', '--sp-lg', '--sidebar-w'];

  const OUT = {
    meta: {
      时间: new Date().toLocaleString(), 地址: location.href,
      视口: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio,
      初始主题: theme(), 登录: document.body.classList.contains('logged-in'),
      引擎: (window.twikoo && window.twikoo.version) || '?',
      有令牌: !!localStorage.getItem('twikoo-access-token'),
      样式表: [...document.styleSheets].map(s => s.href ? decodeURIComponent(s.href.split('/').pop()) : 'inline')
    },
    外壳: {},
    主题: {},
    页面: [],
    交互态: {},
    变量溯源: {},
    Vue: null,
    摘要: {}
  };

  const origTheme = theme();

  // 7.0 外壳（当前主题，只采一次结构）
  const shell = snapshot(q('.app-layout'), 1100);
  OUT.外壳 = {
    侧栏: q('#sidebar') ? box(q('#sidebar')) : null,
    顶栏: q('.topbar') ? box(q('.topbar')) : null,
    滚动: (() => { const e = q('.content-scroll'); if (!e) return null;
      const a = e.scrollTop; e.scrollTop = a + 200; const b = e.scrollTop; e.scrollTop = a;
      return { 可滚: b > a, 视高: R(e.getBoundingClientRect().height), 内容高: e.scrollHeight,
        overflowY: cl(getComputedStyle(e).overflowY),
        mainMinH: q('.main-area') ? getComputedStyle(q('.main-area')).minHeight : null }; })(),
    横向溢出: document.documentElement.scrollWidth - innerWidth,
    快照: shell
  };
  OUT.外壳.组件 = componentList();

  // 7.1 双主题 × 四页面
  for (const th of ['light', 'dark']) {
    setTheme(th);
    MATCH_CACHE = new WeakMap();
    await S(360);
    OUT.主题[th] = {
      令牌实值: TOKENS.reduce((a, k) => (a[k] = getComputedStyle(document.documentElement).getPropertyValue(k).trim(), a), {}),
      页面: []
    };
    for (const [tab, name] of TABS) {
      if (nav(tab)) nav(tab).click();
      await S(1250);
      const page = { tab, 名: name };
      let dets = null, prevOpen = null;
      if (tab === 'config') {
        const cards = qa('.config-card');
        page.概览卡 = cards.map(c => (c.querySelector('.config-card-title') || c).textContent.trim());
        if (document.body.classList.contains('config-overview-mode') && cards.length) { cards[0].click(); await S(1250); }

        // 2.x 把配置分组渲染成 <details>：折叠状态下里面的控件全是 0×0，
        // 直接采会得到「开关/多选/下拉均不存在」的假结论。先全部展开。
        dets = qa('#twikoo details, details.tk-admin-config-group');
        prevOpen = dets.map(d => d.open);
        dets.forEach(d => { d.open = true; });
        await S(420);
        page.分组展开数 = dets.length;

        page.分组 = qa('.tk-admin-config-group').map(g => ({
          题: (q('.tk-admin-config-group-title', g) || { textContent: '' }).textContent.trim(),
          展开: g.open === true,
          行数: g.querySelectorAll('.tk-admin-config-item').length,
          样例行: qa('.tk-admin-config-item', g).slice(0, 3).map(it => ({
            变量: (q('.tk-admin-config-title', it) || { textContent: '' }).textContent.trim(),
            短标题: (q('.tk-config-short-title', it) || { textContent: '' }).textContent.trim(),
            控件类型: [...(q('.tk-admin-config-input', it) || it).querySelectorAll('input,select,textarea,.ios-toggle,.custom-select,.custom-multiselect,.el-switch')].map(pk).slice(0, 3),
            列: getComputedStyle(it).gridTemplateColumns
          }))
        }));
      }
      if (tab === 'import' || tab === 'export') {
        page.原生控件 = {
          文件域: qa('input[type=file]').map(e => pk(e) + ' ' + box(e)),
          下拉: qa('select').map(e => pk(e) + ' ' + box(e)),
          文本域: qa('textarea').map(e => pk(e) + ' ' + box(e))
        };
      }
      const scope2 = q('.content-scroll') || q('#tcomment') || document.body;
      // 暗色只差颜色，结构完全一致：只采类字典 + 体检，树留一份省一半体积
      page.快照 = snapshot(scope2, 900, th === 'light');
      if (th === 'light') page.规则溯源 = provPage(scope2, 42);
      if (dets) { dets.forEach((d, i) => { d.open = prevOpen[i]; }); await S(160); }
      for (const [, sel] of INVENTORY) {
        if (SEEN.has(sel)) continue;
        try { if (qa(sel).length) SEEN.add(sel); } catch (e) { }
      }
      OUT.主题[th].页面.push(page);
    }
  }
  setTheme(origTheme);
  await S(200);

  // 7.2 外壳规则溯源（侧栏 / 顶栏 / 图标按钮这类不在页内容区的组件）
  const provShell = provPage(q('.app-layout'), 36);
  OUT.规则溯源 = {
    说明: '按「!important > 特异性 > 文档序」判定谁赢；命中规则列出全部相关选择器与样式表来源',
    外壳: provShell
  };

  OUT.变量溯源 = {
    '--primary': varProv('--primary'),
    '--r-md': varProv('--r-md'),
    '--panel': varProv('--panel'),
    '--bg': varProv('--bg')
  };

  // 7.3 交互态：评论页（详情 + 抽屉）→ 配置页（下拉 + 多选）
  OUT.交互态 = {};
  if (nav('comments')) nav('comments').click(); await S(1300);
  Object.assign(OUT.交互态, await tryDetail());
  Object.assign(OUT.交互态, await tryDrawer());
  if (nav('config')) nav('config').click(); await S(1300);
  if (document.body.classList.contains('config-overview-mode')) {
    const c0 = q('.config-card');
    if (c0) { c0.click(); await S(1300); }
  }
  Object.assign(OUT.交互态, await trySelects());

  // 7.4 Vue 组件树
  OUT.Vue = (() => {
    // 2.x 的挂载点是 #tcomment（createApp().mount('#tcomment')），
    // #twikoo 只是它下面的一层子树，_vnode 自然为 undefined
    const root = q('#tcomment') || q('.twikoo') || q('#twikoo');
    if (!root) return { err: '找不到 twikoo 根节点' };
    const app = (root._vnode && root._vnode.component) ||
      (root.__vue_app__ && (root.__vue_app__._instance || (root.__vue_app__._container && root.__vue_app__._container._vnode && root.__vue_app__._container._vnode.component)));
    const o = {
      挂载点: pk(root),
      __vue__: !!root.__vue__, 有vnode: !!root._vnode, 有app: !!app,
      网络捕获评论数: Array.isArray(window.__cmComments) ? window.__cmComments.length : 0,
      网络捕获字段: Array.isArray(window.__cmComments) && window.__cmComments[0] ? Object.keys(window.__cmComments[0]).slice(0, 36) : null,
      根setupState键数: app && app.setupState ? Object.keys(app.setupState).length : -1,
      链: []
    };
    const seen = new Set();
    (function w(i, d) {
      if (!i || d > 8 || o.链.length > 60 || seen.has(i)) return; seen.add(i);
      const st = i.setupState || {}, ks = Object.keys(st);
      o.链.push({
        组件: (i.type && (i.type.__name || i.type.name)) || '?', 深度: d,
        可疑键: ks.filter(k => /comment|filter|config|settings|admin|count|list/i.test(k)),
        键数: ks.length,
        评论数: Array.isArray(st.comments) ? st.comments.length : null,
        评论字段: Array.isArray(st.comments) && st.comments[0] ? Object.keys(st.comments[0]).slice(0, 40) : null,
        首条字段: Array.isArray(st.comments) && st.comments[0] && st.comments[0].id ? String(st.comments[0].id).slice(0, 12) : null
      });
      (function v(n) { if (!n) return;
        if (n.component) w(n.component, d + 1);
        if (Array.isArray(n.children)) n.children.forEach(v);
        if (Array.isArray(n.dynamicChildren)) n.dynamicChildren.forEach(v); })(i.subTree);
    })(app, 0);
    return o;
  })();

  if (nav('comments')) nav('comments').click();

  // 7.5 摘要
  const allBlue = new Set(), allCr = new Set(), allTiny = new Set(), allSmall = new Set();
  for (const th of Object.values(OUT.主题))
    for (const p of th.页面) {
      const a = p.快照 && p.快照.体检; if (!a) continue;
      a.蓝色.forEach(x => allBlue.add(x)); a.低对比.forEach(x => allCr.add(x));
      a.小于11px.forEach(x => allTiny.add(x)); a.触控偏小.forEach(x => allSmall.add(x));
    }
  OUT.摘要 = {
    蓝色残留: allBlue.size, 低对比: allCr.size, 小于11px: allTiny.size, 触控偏小: allSmall.size,
    全程未出现的组件: INVENTORY.filter(([, sel]) => !SEEN.has(sel)).map(([n]) => n),
    出现过的组件数: SEEN.size,
    页面数: OUT.主题.light ? OUT.主题.light.页面.length : 0,
    耗时秒: +((performance.now() - T0) / 1000).toFixed(1),
    规则总数: ruleIndex().length
  };

  // 7.6 导出
  const json = JSON.stringify(OUT);
  const kb = Math.round(json.length / 1024);
  const name = 'cm-ui-full-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + '.json';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 6000);
  window.__DIAG = OUT;

  console.log('%c已导出 ' + name + '（' + kb + 'KB，用时 ' + OUT.摘要.耗时秒 + 's）', 'color:#cc785c;font-weight:700;font-size:13px');
  console.table(OUT.摘要);
  console.log('完整对象：window.__DIAG');
  if (kb < 700) { try { copy(json); console.log('已同时复制到剪贴板'); } catch (e) { } }
  else console.log('体积较大（' + kb + 'KB），未复制到剪贴板，请用下载的 JSON 文件。');
  return '完成：' + name + '（' + kb + 'KB）';
})();
