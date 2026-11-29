/* ══════════════════════════════════════════════════════════════════════════════
   A · 产物全量采集（output/comment-management/index.html）— 只跑一次
   用法：双击 index.html → 登录 → F12 Console → 粘贴整段 → 回车
   采集：环境 / CSS（令牌·裸值·规则）/ 导航清单 / Twikoo 四 tab 逐页扫描 / 结构签名
        / 组件状态矩阵 / 对比度 / 盒模型溢出 / 事件绑定 / 配置契约 / 评论字段 / 接口 / 诊断
   交代：脚本自点 Twikoo 四个 tab 各采一次再切回；壳层导航只登记不点（防跳页丢状态）。只发 GET。
   输出：① 剪贴板 = 精简摘要（贴给我）② 下载 cm-A-full.json（全量，需细节时发我）
   ③ 控制台 = CM-A2|…|ENDA 一行（摘要原文） */
(async () => {
  const $$ = (s, r) => [...((r || document).querySelectorAll(s))];
  const $ = (s, r) => (r || document).querySelector(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const QT = [34, 96, 39].map(c => String.fromCharCode(c));          // " ` '
  const cl = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 40);
  const rd = v => Math.round(v || 0);

  const R = { side: 'A', at: new Date().toISOString(), pages: [], err: [], diag: [] };
  const push = (lv, k, v) => R.diag.push([lv, k, v]);

  /* ══ 1. 环境 ══════════════════════════════════════════════════════════════ */
  const ENV = (document.documentElement.innerHTML.match(/envId\s*[:=]\s*['"]([^'"]+)['"]/) || [])[1]
    || 'https://twikoo.vercel.wowtang.top/';
  const TK = localStorage.getItem('twikoo-access-token') || '';
  const post = (e, p) => fetch(ENV, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ event: e, accessToken: TK, envId: ENV }, p || {}))
  }).then(r => r.json());

  R.env = {
    url: location.href.slice(0, 150), title: cl(document.title, 40),
    vp: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio,
    theme: document.documentElement.dataset.theme || '-',
    themePref: document.documentElement.dataset.themePref || '-',
    savedTheme: localStorage.getItem('liushen-theme') || '-',
    bodyClass: cl(document.body.className, 70),
    docOverX: document.documentElement.scrollWidth - innerWidth,
    allNodes: document.querySelectorAll('*').length,
    c: {
      管理面板: $$('.tk-admin').length, 评论行: $$('.tk-admin-comment-item').length,
      配置行: $$('.tk-admin-config-item').length, 配置组: $$('.tk-admin-config-group').length,
      导航项: $$('.nav-item, .nav-sub-item').length, 概览卡: $$('.config-card').length,
      el节点: $$('[class*="el-"]').length, tk节点: $$('[class*="tk-"]').length,
      fa图标: $$('i[class*="fa-"]').length, 内联style: $$('[style]').length,
      详情弹层: $$('.detail-overlay').length
    }
  };

  /* ══ 2. CSS 审计：样式表 / 令牌 / 裸值 ════════════════════════════════════ */
  const sheets = (() => {
    let rules = 0, cross = 0, own = 0, third = 0;
    for (const s of document.styleSheets) {
      try { rules += s.cssRules.length; } catch (e) { cross++; continue; }
      s.href ? third++ : own++;
    }
    return { n: document.styleSheets.length, own, third, cross, rules };
  })();

  /* 自有样式表 = 含 .custom-login / .nav-item / .config-card 的 <style>；
     其余同源 <style> 全是第三方注入（ElementUI 等），不参与自有审计 */
  const ownSheets = [];
  for (const s of document.styleSheets) {
    let rs; try { rs = s.cssRules; } catch (e) { continue; }
    if (s.href) continue;
    let t = '';
    try { t = [...rs].map(r => r.cssText || '').join(''); } catch (e) { continue; }
    if (/\.custom-login|\.nav-item|\.config-card|\.page-head|\.ios-toggle/.test(t)) ownSheets.push(s);
  }
  const ownRules = ownSheets.reduce((n, s) => { try { return n + s.cssRules.length; } catch (e) { return n; } }, 0);

  const tokens = (() => {
    const def = {}, use = {};
    const scan = rs => {
      for (const r of rs) {
        const t = r.cssText || '';
        const d = t.match(/--[\w-]+\s*:/g);
        if (d) for (const x of d) { const k = x.replace(/\s*:$/, ''); def[k] = (def[k] || 0) + 1; }
        const m = t.match(/var\(\s*--[\w-]+/g);
        if (m) for (const x of m) { const k = x.replace(/var\(\s*/, ''); use[k] = (use[k] || 0) + 1; }
        if (r.cssRules && r.cssRules.length) scan(r.cssRules);   // 普通规则也有空 cssRules，必须判 length
      }
    };
    for (const s of ownSheets) { let rs; try { rs = s.cssRules; } catch (e) { continue; } scan(rs); }
    const arr = Object.keys(def).map(k => ({
      k: k, n: use[k] || 0, idle: (use[k] || 0) === 0 ? 1 : 0
    })).sort((a, b) => a.n - b.n);
    return { total: arr.length, idle: arr.filter(x => x.idle).map(x => x.k), list: arr.slice(0, 60) };
  })();

  const raw = (() => {
    const isColor = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;
    const sizeProp = /^(width|height|padding|margin|gap|font-size|border-radius)/;
    const color = [], size = [];
    const walk = rs => {
      for (const r of rs) {
        if (r.selectorText && r.style) {
          for (let i = 0; i < r.style.length; i++) {
            const p = r.style.item(i), v = r.style.getPropertyValue(p);
            if (p.indexOf('--') === 0) continue;                 // 令牌定义不算裸值
            if (isColor.test(v) && !/shadow/.test(p)) color.push([cl(r.selectorText, 46), p, cl(v, 30)]);
            else if (sizeProp.test(p) && /(^|\s)\d{2,4}px/.test(v) && !/^(1|2|4|8|12|16|20|24|28|32|36|40|44|48|56|64|72|80|96|120|160|200|240|256|320|360|400|480|560|720|760|900|960|1060|1080|1200|1400)$/.test((v.match(/\b(\d{2,4})px/) || [])[1] || ''))
              size.push([cl(r.selectorText, 46), p, cl(v, 30)]);
          }
        }
        if (r.cssRules && r.cssRules.length) walk(r.cssRules);
      }
    };
    for (const s of ownSheets) {
      let rs; try { rs = s.cssRules; } catch (e) { continue; }
      walk(rs);
    }
    return { 色值: color.length, 色值去重: new Set(color.map(x => x[2])).size, 非4倍尺寸: size.length, 尺寸去重: new Set(size.map(x => x[1] + x[2])).size, 色值样例: color.slice(0, 20), 尺寸样例: size.slice(0, 20) };
  })();

  R.css = { sheets: sheets, ownRules: ownRules, tokens: { total: tokens.total, idle: tokens.idle, list: tokens.list }, raw: raw };

  /* ══ 3. 导航 / 标签 ══════════════════════════════════════════════════════ */
  const navOf = el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return {
      t: cl((el.querySelector('span') || el).textContent, 14),
      tab: el.dataset.tab || '', cfg: el.dataset.config || '', act: el.dataset.action || '',
      on: el.classList.contains('active') ? 1 : 0,
      badge: cl((el.querySelector('.badge') || {}).textContent, 8),
      dis: cs.pointerEvents === 'none' ? 1 : 0, h: rd(r.height)
    };
  };
  R.nav = $$('.nav-item, .nav-sub-item').map(navOf);
  R.tkTab = $$('.tk-tab > *').map((el, i) => ({
    i: i, t: cl(el.textContent, 10), on: (el.classList.contains('tk-active') || el.classList.contains('active')) ? 1 : 0
  }));

  /* ══ 4. 采集工具：结构签名 / 盒模型 / 对比度 / 状态 ══════════════════════ */
  const sigOf = (root, cap) => {
    const out = [];
    const walk = (el, d) => {
      if (d > 7 || out.length >= (cap || 220)) return;
      const r = el.getBoundingClientRect();
      const c = typeof el.className === 'string' ? cl(el.className, 30).split(' ').slice(0, 3).join('.') : '';
      if (el.id || c) out.push(d + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : '') + '@' + rd(r.width) + 'x' + rd(r.height) + (el.children.length > 1 ? '+' + el.children.length : ''));
      for (const ch of el.children) { const T = ch.tagName; if (T === 'SCRIPT' || T === 'STYLE' || T === 'LINK') continue; walk(ch, d + 1); }
    };
    if (root) walk(root, 0);
    return out;
  };

  const BOXES = [['侧栏', '.sidebar'], ['顶栏', '.topbar'], ['内容滚动', '.content-scroll'], ['内容内层', '.content-inner'], ['页头', '.page-head'], ['管理面板', '.tk-admin']];
  const boxes = () => {
    const o = {};
    BOXES.forEach(([k, s]) => {
      const el = $(s); if (!el) return;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      o[k] = rd(r.width) + 'x' + rd(r.height) + (cs.position !== 'static' ? '/' + cs.position : '') + (cs.padding !== '0px' ? '/p' + cs.padding.split(' ')[0] : '');
    });
    return o;
  };

  const prgb = c => { const m = String(c || '').match(/[\d.]+/g); return m ? { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 } : null; };
  const lum = c => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const bgOf = el => {
    const L = []; let n = el;
    while (n && n.nodeType === 1) {
      const c = prgb(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) { L.push(c); if (c.a >= 1) break; }
      n = n.parentElement;
    }
    let b = { r: 255, g: 255, b: 255 };
    for (let i = L.length - 1; i >= 0; i--) {
      const x = L[i];
      b = { r: x.r * x.a + b.r * (1 - x.a), g: x.g * x.a + b.g * (1 - x.a), b: x.b * x.a + b.b * (1 - x.a) };
    }
    return b;
  };
  const contrast = cap => {
    const bad = []; let seen = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode()) && seen < (cap || 700)) {
      const s = cl(t.nodeValue, 60); if (!s) continue;
      const el = t.parentElement;
      if (!el || !el.getClientRects().length) continue;
      if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
      seen++;
      const cs = getComputedStyle(el), fg = prgb(cs.color);
      if (!fg) continue;
      const L1 = lum(fg), L2 = lum(bgOf(el));
      const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      const px = parseFloat(cs.fontSize) || 0, bold = +cs.fontWeight >= 700;
      const need = (px >= 24 || (bold && px >= 18.66)) ? 3 : 4.5;
      if (ratio < need) bad.push([cl(t.nodeValue, 18), cl(el.className, 22), cs.fontSize, +ratio.toFixed(2), need]);
    }
    return bad;
  };
  const a11yOf = () => {
    const f = $$('a[href],button,input,select,textarea,[tabindex]').filter(el => el.getClientRects().length);
    return {
      n: f.length,
      noName: f.filter(el => !cl(el.innerText, 40) && !el.getAttribute('aria-label') && !el.getAttribute('title')).length,
      posTab: f.filter(el => +(el.getAttribute('tabindex') || 0) > 0).length
    };
  };
  const STATE = /(^|-)(active|open|selected|is-checked|checked|disabled|show|copied|expanded|on|is-reverse|hidden|loading|hover)($|-)/;
  const CTL = 'button,[role="button"],input,select,textarea,.nav-item,.nav-sub-item,.config-card,.custom-select-input,.custom-select-option,.ios-toggle,.el-switch,.el-button,.tk-admin-comment-item,.tk-admin-actions button';
  const statesOf = () => {
    const m = {};
    const els = $$(CTL);
    els.forEach(el => {
      const st = [...el.classList].filter(c => STATE.test(c)).join('.');
      const k = el.tagName.toLowerCase() + (el.type ? ':' + el.type : '') + (st ? '.' + st : '');
      m[k] = (m[k] || 0) + 1;
    });
    return { n: els.length, m: m };
  };
  const overOf = () => {
    const out = [];
    $$('.content-scroll *, .sidebar *, .tk-admin *').forEach(el => {
      if (out.length >= 20) return;
      if (!el.getClientRects().length) return;
      const ox = el.scrollWidth > el.clientWidth + 2, oy = el.scrollHeight > el.clientHeight + 2;
      if (!ox && !oy) return;
      const cs = getComputedStyle(el);
      if (cs.overflow === 'visible' && !ox) return;
      out.push([cl((el.id ? '#' + el.id : el.tagName.toLowerCase()) + '.' + cl(el.className, 26).split(' ').slice(0, 2).join('.'), 40),
      el.scrollWidth + '/' + el.clientWidth, el.scrollHeight + '/' + el.clientHeight, cs.overflowX + '/' + cs.overflowY]);
    });
    return out;
  };

  /* ══ 5. 逐页扫描：壳层页 → Twikoo 四个 tab ═══════════════════════════════ */
  const SEL = {
    管理面板: '.tk-admin', 标签栏: '.tk-tab', 评论列表: '.tk-admin-comment-list', 评论行: '.tk-admin-comment-item',
    筛选关键词: '.tk-admin-comment-filter-keyword', 筛选类型: '.tk-admin-comment-filter-type', 行操作组: '.tk-admin-actions',
    配置容器: '.tk-admin-config-groups', 配置分组: '.tk-admin-config-group', 配置行: '.tk-admin-config-item',
    配置输入: '.tk-admin-config-input', 保存区: '.tk-admin-config-actions', 邮件测试: '.tk-admin-config-email-test',
    导入块: '.tk-admin-import', 导出块: '.tk-admin-export', 关闭钮: '.tk-admin-close', 编辑器: '.tk-admin-comment-editor',
    侧栏: '.sidebar', 顶栏: '.topbar', 概览卡: '.config-card', 详情弹层: '.detail-overlay', 自定义下拉: '.custom-select', 开关: '.ios-toggle'
  };
  const snap = name => {
    const c = {}; Object.keys(SEL).forEach(k => { const n = $$(SEL[k]).length; if (n) c[k] = n; });
    const root = $('.content-scroll') || $('.app-layout') || document.body;
    return {
      n: name, c: c, ctl: statesOf(), boxes: boxes(),
      sig: sigOf(root, 200), ov: overOf(), low: contrast(500)
    };
  };

  const guard = e => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) e.preventDefault();                                   // 兜底：绝不真跳页
  };
  document.addEventListener('click', guard, true);

  const href0 = location.href;
  const basePage = snap('初始页');
  R.pages.push(basePage);

  /* 只点 Twikoo 自带的四个 tab（div/button，安全）；壳层导航只登记不点，避免跳页丢状态 */
  const tabs = (() => {
    const a = $$('.tk-tab .tk-tab-item').filter(el => cl(el.textContent, 10));
    return a.length ? a : $$('.tk-tab > *').filter(el => cl(el.textContent, 10));
  })();
  const tabOn = tabs.filter(el => el.classList.contains('tk-active') || el.classList.contains('active'))[0];
  for (const el of tabs) {
    try {
      el.click(); await sleep(420);
      if (location.href !== href0) { R.err.push(['页面被导航', cl(el.textContent, 8), '已中止']); break; }
      R.pages.push(snap('tk·' + cl(el.textContent, 8)));
    } catch (e) { R.err.push(['点不开', cl(el.textContent, 8), String(e).slice(0, 50)]); }
  }
  try { if (tabOn) { tabOn.click(); await sleep(320); } } catch (e) { }
  document.removeEventListener('click', guard, true);

  if (!tabs.length) R.err.push(['无 tab 可采', '页面未挂载 Twikoo 面板', '未登录或壳层未渲染后台']);
  R.a11y = a11yOf();
  R.ctrlAll = statesOf();

  /* ══ 6. 事件绑定（源码静态扫描） ═════════════════════════════════════════ */
  try {
    const html = await (await fetch(location.href, { cache: 'no-store' })).text();
    const evt = {};
    for (const m of html.matchAll(/addEventListener\(\s*['"]([\w:-]+)['"]/g)) evt[m[1]] = (evt[m[1]] || 0) + 1;
    R.evts = {
      src: html.length, types: evt,
      fn: [...html.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].length,
      inline: $$('*').filter(el => el.getAttributeNames().some(a => a.indexOf('on') === 0))
        .map(el => [el.tagName.toLowerCase(), el.id || '', el.getAttributeNames().filter(a => a.indexOf('on') === 0).join(',')]).slice(0, 20)
    };
  } catch (e) { R.evts = { err: 'file:// 下读不到自身源码（正常）' }; }

  /* ══ 7. 契约：配置键 / 评论字段 / 接口 ═══════════════════════════════════ */
  /* 引擎源码：按「脚本标签 → 实际加载资源」依次试，取第一个真拿到 20KB+ 的 */
  const cands = [...new Set(
    [...document.scripts].map(s => s.src).filter(u => /twikoo.*\.min\.js/i.test(u))
      .concat(performance.getEntriesByType('resource').map(e => e.name).filter(n => /twikoo.*\.min\.js/i.test(n)))
  )];
  let eng = '', engUrl = '';
  for (const u of cands) {
    try { const t = await (await fetch(u)).text(); if (t.length > 20000) { eng = t; engUrl = u; break; } } catch (e) { }
  }
  const hasEv = e => QT.some(q => eng.indexOf(q + e + q) >= 0);
  const keys = [...new Set([...eng.matchAll(/key:["'\x60]([A-Z][A-Z0-9_]{2,})["'\x60]/g)].map(m => m[1]))];
  const fe = (engUrl.match(/\d+\.\d+\.\d+/) || [])[0] || '';

  let be = '', cfg = null, cmt = null;
  try { const r = await post('GET_FUNC_VERSION'); be = (r && r.version) || ''; if (r && r.code) R.err.push(['接口', 'GET_FUNC_VERSION', r.message || r.code]); }
  catch (e) { R.err.push(['接口', 'GET_FUNC_VERSION', String(e).slice(0, 50)]); }
  try {
    const r = await post('GET_CONFIG_FOR_ADMIN');
    if (r && !r.code && r.config) cfg = r.config; else R.err.push(['接口', 'GET_CONFIG_FOR_ADMIN', String((r && (r.message || r.code)) || '空返回')]);
  } catch (e) { R.err.push(['接口', 'GET_CONFIG_FOR_ADMIN', String(e).slice(0, 50)]); }
  try {
    const r = await post('COMMENT_GET_FOR_ADMIN', { per: 1, page: 1, keyword: '', type: '' });
    if (r && !r.code) cmt = (r.data || [])[0] || null;
  } catch (e) { R.err.push(['接口', 'COMMENT_GET_FOR_ADMIN', String(e).slice(0, 50)]); }

  const ty = k => {
    const v = cfg[k];
    if (Array.isArray(v)) return 'a' + v.length;
    if (v === null || v === undefined) return 'z';
    return ({ string: 's', number: 'n', boolean: 'b', object: 'o' })[typeof v] || '?';
  };
  const srv = cfg ? Object.keys(cfg) : [];
  R.ct = {
    fe: fe, be: be, tk: TK ? 1 : 0, engBytes: eng.length,
    n: keys.length, srv: cfg ? srv.length : null, keys: keys,
    ty: cfg ? keys.map(ty).join(',') : '',
    miss: cfg ? keys.filter(k => !(k in cfg)) : [],
    extra: srv.filter(k => keys.indexOf(k) < 0),
    vals: cfg ? keys.filter(k => k in cfg).map(k => [k, cl(JSON.stringify(cfg[k]), 28)]) : []
  };
  const FIELD = ['id', 'url', 'nick', 'mail', 'mailMd5', 'link', 'ua', 'ip', 'ipRegion', 'os', 'browser', 'avatar', 'gravatar', 'created', 'updated', 'content', 'isSpam', 'top', 'like', 'dislike', 'pid', 'rid'];
  R.cmt = cmt ? { n: Object.keys(cmt).length, has: FIELD.filter(f => f in cmt), extra: Object.keys(cmt).filter(k => FIELD.indexOf(k) < 0) } : null;
  /* 2.0.18 前端不引用 GET_FUNC_VERSION（实测 83 键、无该字面量），故归入可选 */
  const EV_CRIT = ['GET_CONFIG_FOR_ADMIN', 'SET_CONFIG', 'COMMENT_GET_FOR_ADMIN', 'COMMENT_SET_FOR_ADMIN', 'COMMENT_DELETE_FOR_ADMIN', 'COMMENT_EXPORT_FOR_ADMIN', 'COMMENT_IMPORT_FOR_ADMIN'];
  const EV_REST = ['GET_CONFIG', 'GET_FUNC_VERSION', 'GET_PASSWORD_STATUS', 'SET_PASSWORD', 'COMMENT_GET', 'COMMENT_SUBMIT', 'COMMENT_LIKE', 'GET_COMMENTS_COUNT', 'GET_RECENT_COMMENTS', 'UPLOAD_IMAGE', 'GET_QQ_NICK', 'COMMENT_DELETE_FOR_USER'];
  R.ev = eng ? { c: EV_CRIT.filter(e => !hasEv(e)), r: EV_REST.filter(e => !hasEv(e)) } : null;

  /* ══ 8. 诊断 ═════════════════════════════════════════════════════════════ */
  const hasRe = re => R.pages.filter(p => re.test(p.n));
  const lackOf = (arr, re) => arr.filter(k => { const ps = hasRe(re); return ps.length && !ps.some(p => p.c[k]); });
  const allMiss = [];
  const loggedIn = !!TK && $$('.tk-tab > *').length > 0;
  if (loggedIn) {
    ['管理面板', '标签栏'].forEach(k => { if (R.pages.length && !R.pages.every(p => p.c[k])) allMiss.push(k); });
    lackOf(['评论列表'], /评论/).forEach(k => allMiss.push(k + '@评论'));
    lackOf(['配置行'], /配置/).forEach(k => allMiss.push(k + '@配置'));
    lackOf(['导入块'], /导入/).forEach(k => allMiss.push(k + '@导入'));
    lackOf(['导出块'], /导出/).forEach(k => allMiss.push(k + '@导出'));
  } else push('提示', '未登录 / 后台未挂载', '壳层在，Twikoo 面板未渲染 → 只有初始页数据');
  const cfgPage = hasRe(/配置/).filter(p => p.c['配置行'])[0];
  if (R.css.tokens.idle.length) push('中', '闲置令牌', R.css.tokens.idle.join('/'));
  if (R.css.raw.色值) push('中', '自有裸色值', R.css.raw.色值 + ' 处 / ' + R.css.raw.色值去重 + ' 个不同值');
  if (R.css.raw.非4倍尺寸) push('中', '非4倍数尺寸', R.css.raw.非4倍尺寸 + ' 处');
  const lowAll = R.pages.reduce((n, p) => n + p.low.length, 0);
  if (lowAll) push('中', '对比度不达标', lowAll + ' 处（多页累加）');
  const ovAll = R.pages.reduce((n, p) => n + p.ov.length, 0);
  if (ovAll) push('中', '盒模型溢出', ovAll + ' 处（多页累加）');
  if (R.env.docOverX > 1) push('中', '页面级横向溢出', R.env.docOverX + 'px');
  if (R.a11y.noName) push('中', '可聚焦无名称', R.a11y.noName + ' / ' + R.a11y.n);
  if (R.a11y.posTab) push('提示', '正 tabindex', R.a11y.posTab + ' 个（打乱焦点顺序）');
  if (allMiss.length) push('高', '面板节点缺失', allMiss.slice(0, 10).join(' ') + (allMiss.length > 10 ? ' 等' + allMiss.length + ' 项' : ''));
  if (fe && be && fe !== be) push('中', '前后端版本不一致', '前端 ' + fe + ' / 云函数 ' + be);
  if (R.ev && R.ev.c.length) push('高', '引擎缺关键接口', R.ev.c.join('/'));
  if (R.ev && R.ev.r.length) push('提示', '引擎缺次要接口', R.ev.r.join('/'));
  if (!eng) push('提示', '引擎源码不可读', (engUrl || '未找到 twikoo.min.js').slice(0, 70));
  if (cfg && R.ct.miss.length) push('中', '服务端未存配置键', R.ct.miss.length + ' / ' + keys.length + ' 个（走默认值）');
  if (R.ct.extra.length) push('中', '契约外配置键', R.ct.extra.join('/'));
  if (cmt && !('isSpam' in cmt)) push('中', '评论缺 isSpam', '审核/垃圾标记会失效');
  if (cfgPage && keys.length) {
    const per = +(cfgPage.c['配置行'] / keys.length).toFixed(2);
    if (per < 0.8) push('中', '配置项渲染不全', cfgPage.c['配置行'] + ' 行 / ' + keys.length + ' 键');
  }
  if (R.err.length) push('中', '采集期报错', R.err.length + ' 条（见 err）');

  /* ══ 9. 输出 ═════════════════════════════════════════════════════════════ */
  window.__CM = R;
  const short = {
    s: 'A', at: R.at, env: R.env, css: { sheets: R.css.sheets, ownRules: R.css.ownRules, tk: R.css.tokens.total, idle: R.css.tokens.idle, 色值: R.css.raw.色值, 色值去重: R.css.raw.色值去重, 尺寸: R.css.raw.非4倍尺寸, 尺寸去重: R.css.raw.尺寸去重 },
    nav: R.nav.map(x => x.t + '|' + (x.tab || x.cfg || x.act || '') + (x.on ? '|on' : '') + '@' + x.h).join(' ; '),
    tabs: R.tkTab.map(x => x.t + (x.on ? '|on' : '')).join(' ; '),
    pages: R.pages.map(p => ({ n: p.n, c: p.c, sig: p.sig.length, ov: p.ov.length, low: p.low.length, ctl: p.ctl.n, box: p.boxes })),
    a11y: R.a11y,
    ct: { fe: R.ct.fe, be: R.ct.be, n: R.ct.n, srv: R.ct.srv, keys: R.ct.keys, ty: R.ct.ty, miss: R.ct.miss, extra: R.ct.extra },
    cmt: R.cmt, ev: R.ev, diag: R.diag, err: R.err
  };
  const line = 'CM-A2|' + JSON.stringify(short) + '|ENDA';
  window.__cmSave = (n) => {
    const b = new Blob([JSON.stringify(R)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = n || 'cm-A-full.json'; a.click();
    return [a.download, b.size];
  };
  let ok = 0;
  try { if (typeof copy === 'function') { copy(line); ok = 1; } } catch (e) { }
  const sz = window.__cmSave();

  console.log('%cA 全量采集完成 ｜ 前端 ' + (fe || '?') + ' ｜ 云函数 ' + (be || '?') + ' ｜ 页 ' + R.pages.length + ' ｜ 令牌 ' + R.css.tokens.total + '(闲置' + R.css.tokens.idle.length + ') ｜ 裸色 ' + R.css.raw.色值 + ' ｜ 诊断 ' + R.diag.length, 'color:#0a0;font-weight:bold');
  console.log(ok ? '✓ 摘要已进剪贴板，直接 Ctrl+V' : '↓ 手动复制下一行');
  console.log(line);
  console.log('全量 JSON：' + sz[0] + '（' + Math.round(sz[1] / 1024) + ' KB，已下载）｜ 摘要 ' + Math.round(line.length / 1024) + ' KB');
  if (R.diag.length) console.table(R.diag);
  return 'A done';
})()
