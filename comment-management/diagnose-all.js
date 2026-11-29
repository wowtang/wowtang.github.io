/* ============================================================
   评论管理后台 · 全组件提取器（一次跑完，自动下载 JSON）
   用法：登录后打开评论管理页 → F12 → Console → 整段粘贴 → 回车
   产出：cm-ui-dump-<时间>.json（自动下载）+ 控制台摘要
   覆盖：评论管理 / 配置中心（逐组点开）/ 数据导入 / 数据导出 + 外壳
   依据：Twikoo 2.0.18 的 tk-* 结构（不是旧版 el-*）
   ============================================================ */
(async () => {
  const S = ms => new Promise(r => setTimeout(r, ms));
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const cl = c => (c || '').replace(/\s+/g, '');
  const cls = e => typeof e.className === 'string' ? e.className.trim() : '';
  const tag = e => e.tagName.toLowerCase();
  const pk = e => tag(e) + (e.id ? '#' + e.id : '') + (cls(e) ? '.' + cls(e).split(/\s+/).slice(0, 5).join('.') : '');
  const box = e => { const r = e.getBoundingClientRect();
    return Math.round(r.width) + 'x' + Math.round(r.height) + '@' + Math.round(r.left) + ',' + Math.round(r.top); };
  const BLUE = 'rgb(64,158,255)';

  function sty(e) {
    const s = getComputedStyle(e);
    return { bg: cl(s.backgroundColor), fg: cl(s.color), bd: cl(s.borderColor), bw: s.borderWidth,
      br: s.borderRadius, fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, ff: s.fontFamily.split(',')[0].replace(/"/g, ''),
      p: cl(s.padding), m: cl(s.margin), d: s.display, pos: s.position, z: s.zIndex, ov: cl(s.overflow),
      sh: s.boxShadow === 'none' ? '' : cl(s.boxShadow).slice(0, 60) };
  }

  function tree(el, depth, maxD, acc) {
    if (!el || depth > maxD || acc.length > 900) return;
    if (el.nodeType !== 1) return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height && depth > 0) return;
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
    acc.push({ d: depth, t: tag(el), c: cls(el), id: el.id || '', x: box(el), n: el.children.length,
      st: sty(el), a: [...el.attributes].filter(a => !/^(class|id|style)$/.test(a.name)).map(a => a.name + '=' + a.value.slice(0, 30)),
      txt: own.slice(0, 40) });
    for (const c of el.children) tree(c, depth + 1, maxD, acc);
  }

  function dict(root) {
    const map = {};
    qa('*', root).forEach(e => {
      const k = pk(e); if (!k.includes('.')) return;
      const r = e.getBoundingClientRect(); if (!r.width && !r.height) return;
      const c = cls(e);
      if (!map[c]) map[c] = { n: 0, tag: tag(e), x: box(e), st: sty(e), txt: (e.textContent || '').trim().slice(0, 24) };
      map[c].n++;
    });
    return map;
  }

  function controls(root) {
    const o = {};
    qa('button,select,textarea,input,.tk-button,.el-button,[class*="tk-input"],[class*="el-switch"]', root).forEach(e => {
      const k = pk(e), r = e.getBoundingClientRect();
      if (!r.width && !r.height) return;
      o[k] = o[k] || { n: 0, x: box(e), st: sty(e), t: (e.textContent || '').trim().slice(0, 14),
        val: (e.value || '').slice(0, 20), ph: e.getAttribute('placeholder') || '', ty: e.getAttribute('type') || '' };
      o[k].n++;
    });
    return o;
  }

  const lum = c => { const m = (c || '').match(/[\d.]+/g); if (!m || m.length < 3) return null;
    const [r, g, b] = m.slice(0, 3).map(v => (v = v / 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
    return .2126 * r + .7152 * g + .0722 * b; };
  const bgOf = e => { let n = e; while (n && n !== document.documentElement) {
      const c = cl(getComputedStyle(n).backgroundColor);
      if (c && c !== 'rgba(0,0,0,0)' && c !== 'transparent') { const m = c.match(/[\d.]+/g); if (m.length < 4 || +m[3] > .5) return c; }
      n = n.parentElement; } return 'rgb(255,255,255)'; };
  const cr = (a, b) => { const l1 = lum(a), l2 = lum(b); if (l1 == null || l2 == null) return null;
    const h = Math.max(l1, l2), o = Math.min(l1, l2); return +((h + .05) / (o + .05)).toFixed(2); };

  function issues(root) {
    const blue = [], white = [], small = [], bad = [], seen = new Set();
    qa('*', root).forEach(e => {
      const r = e.getBoundingClientRect(); if (!r.width && !r.height) return;
      const k = pk(e), s = getComputedStyle(e), bg = cl(s.backgroundColor), fg = cl(s.color);
      if ((bg === BLUE || fg === BLUE) && blue.length < 20 && !seen.has('b' + k)) {
        seen.add('b' + k); blue.push(k + ' bg=' + bg + ' "' + (e.textContent || '').trim().slice(0, 8) + '"'); }
      if (bg === 'rgb(255,255,255)' && white.length < 12 && !seen.has('w' + k) && e.children.length < 12) {
        seen.add('w' + k); white.push(k); }
      if ((e.tagName === 'BUTTON' || e.tagName === 'A' || e.getAttribute('role') === 'button') &&
          (r.width < 44 || r.height < 44) && small.length < 12) small.push(k + ' ' + box(e));
      if (!s.backgroundColor.match(/rgba?\(0, 0, 0, 0\)/) && s.backgroundColor !== 'transparent') {
        const b2 = cl(s.backgroundColor); if (b2 !== 'rgb(255,255,255)' && lum(b2) !== null && lum(b2) > .92 && white.length < 12 && !seen.has('w2' + k)) { seen.add('w2' + k); white.push('近白:' + k + ' ' + b2); } }
    });
    for (const e of qa('*', root)) {
      if (bad.length >= 14) break;
      if (e.childElementCount || !(e.textContent || '').trim()) continue;
      if ((e.textContent || '').trim().length > 60) continue;
      const s = getComputedStyle(e), fs = parseFloat(s.fontSize);
      if (fs >= 18 || s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) continue;
      const v = cr(cl(s.color), bgOf(e));
      if (v !== null && v < 4.5) { const key = pk(e) + s.color + fs; if (seen.has(key)) continue; seen.add(key);
        bad.push(pk(e) + ' ' + cl(s.color) + '/' + fs + 'px=' + v + ':1 "' + (e.textContent || '').trim().slice(0, 8) + '"'); }
    }
    return { 蓝色: blue, 白底: white, 触控小: small, 低对比: bad };
  }

  function vue() {
    const root = q('.twikoo') || document.getElementById('twikoo');
    if (!root) return { err: '没有 .twikoo 根节点' };
    const app = root._vnode && root._vnode.component;
    const out = { __vue__: !!root.__vue__, hasVnode: !!root._vnode, app: !!app, chain: [] };
    const seen = new Set();
    (function w(i, d) {
      if (!i || d > 8 || out.chain.length > 60 || seen.has(i)) return; seen.add(i);
      const st = i.setupState || {}, ks = Object.keys(st);
      out.chain.push({ n: (i.type && (i.type.__name || i.type.name)) || '?', d,
        keys: ks.slice(0, 60),
        interesting: ks.filter(k => /comment|filter|config|settings|admin|count/i.test(k)),
        nC: Array.isArray(st.comments) ? st.comments.length : null,
        sample: Array.isArray(st.comments) && st.comments[0] ? Object.keys(st.comments[0]).slice(0, 32) : null });
      (function v(n) { if (!n) return; if (n.component) w(n.component, d + 1);
        if (Array.isArray(n.children)) n.children.forEach(v);
        if (Array.isArray(n.dynamicChildren)) n.dynamicChildren.forEach(v); })(i.subTree);
    })(app, 0);
    return out;
  }

  const scope = () => q('.tk-admin-container') || q('.tk-admin') || q('.twikoo') || document.body;
  const nav = t => document.querySelector('.nav-item[data-tab="' + t + '"]');
  const tokens = ['--primary', '--primary-active', '--canvas', '--surface-card', '--ink', '--hairline', '--bg', '--fg', '--fg-muted', '--panel', '--line', '--coral-fill', '--on-coral', '--r-md', '--r-lg', '--t-sm']
    .reduce((a, k) => (a[k] = getComputedStyle(document.documentElement).getPropertyValue(k).trim(), a), {});

  const out = {
    meta: { 时间: new Date().toLocaleString(), 地址: location.href, 视口: innerWidth + 'x' + innerHeight,
      主题: document.documentElement.dataset.theme || 'light', 登录: document.body.classList.contains('logged-in'),
      引擎: (window.twikoo && twikoo.version) || '?', token: !!localStorage.getItem('twikoo-access-token') },
    令牌: tokens,
    外壳: { 侧栏: box(q('.sidebar') || document.body), 顶栏: box(q('.topbar') || document.body),
      内容区: box(q('.content-scroll') || document.body),
      滚动: (() => { const e = q('.content-scroll'); if (!e) return null; const a = e.scrollTop;
        e.scrollTop = 200; const b = e.scrollTop; e.scrollTop = a;
        return { 可滚: b > a, h: Math.round(e.getBoundingClientRect().height), sh: e.scrollHeight,
          oy: cl(getComputedStyle(e).overflowY), mainMinH: q('.main-area') ? getComputedStyle(q('.main-area')).minHeight : null }; })(),
      横向溢出: document.documentElement.scrollWidth - innerWidth,
      树: (() => { const a = []; tree(q('.app-layout') || document.body, 0, 3, a); return a; })() },
    页面: []
  };

  for (const [t, name] of [['comments', '评论管理'], ['config', '配置中心'], ['import', '数据导入'], ['export', '数据导出']]) {
    if (nav(t)) nav(t).click();
    await S(1400);
    const page = { tab: t, 名: name };
    if (t === 'config') {
      const cards = qa('.config-card');
      page.概览卡 = cards.map(c => c.textContent.trim().slice(0, 12));
      if (document.body.classList.contains('config-overview-mode') && cards.length) { cards[0].click(); await S(1400); }
      const groups = qa('.tk-admin-config-group');
      page.分组数 = groups.length;
      page.分组 = groups.map(g => ({
        题: ((q('.tk-admin-config-group-title', g) || {}).textContent || '').trim(),
        行: g.querySelectorAll('.tk-admin-config-item').length,
        明细: qa('.tk-admin-config-item', g).slice(0, 40).map(it => ({
          变量: ((q('.tk-admin-config-title', it) || {}).textContent || '').trim(),
          标签: ((q('.tk-admin-config-label', it) || {}).textContent || '').trim(),
          控件: ((q('.tk-admin-config-input', it) || {}).textContent || '').trim().slice(0, 20),
          列: getComputedStyle(it).gridTemplateColumns })) }));
    }
    if (t === 'import' || t === 'export') {
      page.文件域 = qa('input[type=file]').map(e => pk(e) + ' ' + box(e));
      page.原生选择 = qa('select').map(e => pk(e) + ' ' + box(e));
      page.文本域 = qa('textarea').map(e => pk(e) + ' ' + box(e));
    }
    const r = scope();
    const tr = []; tree(r, 0, 5, tr);
    Object.assign(page, {
      根: pk(r), 节点数: r ? r.querySelectorAll('*').length : 0,
      树: tr, 样式字典: dict(r), 控件: controls(r), 问题: issues(r)
    });
    out.页面.push(page);
  }
  out.Vue = vue();
  if (nav('comments')) nav('comments').click();

  const json = JSON.stringify(out, null, 1);
  const name = 'cm-ui-dump-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + '.json';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  window.__DIAG = out;
  console.log('%c已导出 ' + name + '（' + Math.round(json.length / 1024) + 'KB）', 'color:#cc785c;font-weight:700');
  console.log(out);
  try { copy(json); console.log('同时已复制到剪贴板'); } catch (e) { }
  return '完成，文件已下载：' + name;
})();
