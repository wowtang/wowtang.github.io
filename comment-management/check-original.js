/* ══════════════════════════════════════════════════════════════════════════════
   B · 原版后台全量采集（博客文章页，不装任何东西）— 只跑一次
   用法：打开文章页 → 昵称填暗号（设了 HIDE_ADMIN_CRYPT 才需要）→ 点齿轮输密码进后台
        → F12 Console → 粘贴整段 → 回车
   采集：环境 / 基线纯度 / CSS（令牌·裸值·规则）/ 面板底噪 / 四个 tab 逐页扫描
        / 组件状态 / 对比度 / 盒模型溢出 / 事件 / 配置契约 / 评论字段 / 接口 / 诊断
   交代：脚本会自点四个 tab 各采一次再切回；只发 GET，不写数据。
   输出：① 剪贴板 = 精简摘要 ② 下载 cm-B-full.json ③ 控制台 CM-B2|…|ENDB */
(async () => {
  const $$ = (s, r) => [...((r || document).querySelectorAll(s))];
  const $ = (s, r) => (r || document).querySelector(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const QT = [34, 96, 39].map(c => String.fromCharCode(c));
  const cl = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 40);
  const rd = v => Math.round(v || 0);

  const R = { side: 'B', at: new Date().toISOString(), pages: [], err: [], diag: [] };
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
      el节点: $$('[class*="el-"]').length, el输入: $$('input.el-input__inner').length,
      el开关: $$('.el-switch').length, el下拉: $$('.el-select').length,
      tk节点: $$('[class*="tk-"]').length, fa图标: $$('i[class*="fa-"]').length,
      内联style: $$('[style]').length, 弹层: $$('.el-dialog, .el-message-box').length
    }
  };

  /* ══ 2. 基线纯度：出现这些类说明此页已装产物壳层 ═════════════════════════ */
  const TRACE = [['登录卡', '.custom-login'], ['侧栏', '.sidebar'], ['顶栏', '.topbar'], ['自定义下拉', '.custom-select'],
  ['自定义开关', '.ios-toggle'], ['详情弹层', '.detail-overlay'], ['概览卡', '.config-card'], ['导航项', '.nav-item, .nav-sub-item']];
  R.trace = TRACE.map(([k, s]) => [k, $$(s).length]).filter(x => x[1] > 0);
  R.pure = R.trace.length ? 0 : 1;

  /* ══ 3. CSS 审计 ═════════════════════════════════════════════════════════ */
  const sheets = (() => {
    let rules = 0, cross = 0, own = 0, third = 0;
    for (const s of document.styleSheets) {
      try { rules += s.cssRules.length; } catch (e) { cross++; continue; }
      s.href ? third++ : own++;
    }
    return { n: document.styleSheets.length, own, third, cross, rules };
  })();

  /* 主题自有样式表 = 同源且非 CDN（排除 FontAwesome / Twikoo 自带） */
  const ownSheets = [];
  for (const s of document.styleSheets) {
    let rs; try { rs = s.cssRules; } catch (e) { continue; }
    if (/fontawesome|twikoo/i.test(s.href || '')) continue;
    if (!rs.length) continue;
    ownSheets.push(s);
  }
  const tokens = (() => {
    const root = getComputedStyle(document.documentElement), def = {};
    for (let i = 0; i < root.length; i++) {
      const k = root.item(i);
      if (k && k.indexOf('--') === 0) def[k] = root.getPropertyValue(k).trim();
    }
    const use = {};
    const scan = rs => {
      for (const r of rs) {
        const m = (r.cssText || '').match(/var\(\s*--[\w-]+/g);
        if (m) for (const x of m) { const k = x.replace(/var\(\s*/, ''); use[k] = (use[k] || 0) + 1; }
        if (r.cssRules && r.cssRules.length) scan(r.cssRules);
      }
    };
    for (const s of ownSheets) { let rs; try { rs = s.cssRules; } catch (e) { continue; } scan(rs); }
    const own = k => !/^--(el|vscode|fa|tk)-/.test(k);
    const arr = Object.keys(def).filter(own).map(k => ({ k: k, v: def[k].slice(0, 26), n: use[k] || 0, idle: (use[k] || 0) === 0 ? 1 : 0 })).sort((a, b) => a.n - b.n);
    return { total: arr.length, idle: arr.filter(x => x.idle).map(x => x.k), list: arr.slice(0, 60) };
  })();
  const raw = (() => {
    const isColor = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;
    const sizeProp = /^(width|height|padding|margin|gap|font-size|border-radius)/;
    const ONLY4 = /^(1|2|4|8|12|16|20|24|28|32|36|40|44|48|56|64|72|80|96|120|160|200|240|256|320|360|400|480|560|720|760|900|960|1060|1080|1200|1400)$/;
    const color = [], size = [];
    const walk = rs => {
      for (const r of rs) {
        if (r.selectorText && r.style) {
          for (let i = 0; i < r.style.length; i++) {
            const p = r.style.item(i), v = r.style.getPropertyValue(p);
            if (p.indexOf('--') === 0) continue;                 // 令牌定义不算裸值
            if (isColor.test(v) && !/shadow/.test(p)) color.push([cl(r.selectorText, 46), p, cl(v, 30)]);
            else if (sizeProp.test(p) && /(^|\s)\d{2,4}px/.test(v) && !ONLY4.test((v.match(/\b(\d{2,4})px/) || [])[1] || ''))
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
  R.css = { sheets: sheets, tokens: { total: tokens.total, idle: tokens.idle, list: tokens.list }, raw: raw };

  /* ══ 4. 面板底噪：原版 30/70 栅格是否被外部样式接管 ══════════════════════ */
  const row = $('.tk-admin-config-item');
  if (row && row.children.length >= 2) {
    const a = row.children[0].getBoundingClientRect().width, b = row.children[1].getBoundingClientRect().width;
    const p = a + b > 0 ? Math.round(a / (a + b) * 100) : 0;
    R.grid = { left: p, grid: getComputedStyle(row).gridTemplateColumns.slice(0, 48), ok: p >= 28 && p <= 32 ? 1 : 0 };
  }
  R.tkTab = $$('.tk-tab > *').map((el, i) => ({ i: i, t: cl(el.textContent, 10), on: (el.classList.contains('tk-active') || el.classList.contains('active')) ? 1 : 0 }));

  /* ══ 5. 采集工具 ═════════════════════════════════════════════════════════ */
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
  const BOXES = [['管理面板', '.tk-admin'], ['配置容器', '.tk-admin-config-groups'], ['评论列表', '.tk-admin-comment-list'], ['评论容器', '#twikoo, #tcomment']];
  const boxes = () => {
    const o = {};
    BOXES.forEach(([k, s]) => {
      const el = $(s); if (!el) return;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      o[k] = rd(r.width) + 'x' + rd(r.height) + (cs.maxWidth !== 'none' ? '/max' + cs.maxWidth : '');
    });
    return o;
  };
  const prgb = c => { const m = String(c || '').match(/[\d.]+/g); return m ? { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 } : null; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = el => {
    const L = []; let n = el;
    while (n && n.nodeType === 1) {
      const c = prgb(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) { L.push(c); if (c.a >= 1) break; }
      n = n.parentElement;
    }
    let b = { r: 255, g: 255, b: 255 };
    for (let i = L.length - 1; i >= 0; i--) { const x = L[i]; b = { r: x.r * x.a + b.r * (1 - x.a), g: x.g * x.a + b.g * (1 - x.a), b: x.b * x.a + b.b * (1 - x.a) }; }
    return b;
  };
  const contrast = cap => {
    const bad = []; let seen = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode()) && seen < (cap || 600)) {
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
    return { n: f.length, noName: f.filter(el => !cl(el.innerText, 40) && !el.getAttribute('aria-label') && !el.getAttribute('title')).length, posTab: f.filter(el => +(el.getAttribute('tabindex') || 0) > 0).length };
  };
  const STATE = /(^|-)(active|open|selected|is-checked|checked|disabled|show|copied|expanded|on|is-reverse|hidden|loading|hover)($|-)/;
  const CTL = 'button,[role="button"],input,select,textarea,.el-button,.el-switch,.el-input__inner,.tk-admin-comment-item,.tk-admin-actions button,.tk-tab > *';
  const statesOf = () => {
    const m = {}, els = $$(CTL);
    els.forEach(el => {
      const st = [...el.classList].filter(c => STATE.test(c)).join('.');
      const k = el.tagName.toLowerCase() + (el.type ? ':' + el.type : '') + (st ? '.' + st : '');
      m[k] = (m[k] || 0) + 1;
    });
    return { n: els.length, m: m };
  };
  const overOf = () => {
    const out = [];
    $$('.tk-admin *, .tk-comments *').forEach(el => {
      if (out.length >= 20) return;
      if (!el.getClientRects().length) return;
      const ox = el.scrollWidth > el.clientWidth + 2, oy = el.scrollHeight > el.clientHeight + 2;
      if (!ox && !oy) return;
      const cs = getComputedStyle(el);
      if (cs.overflow === 'visible' && !ox) return;
      out.push([cl((el.id ? '#' + el.id : el.tagName.toLowerCase()) + '.' + cl(el.className, 26).split(' ').slice(0, 2).join('.'), 40), el.scrollWidth + '/' + el.clientWidth, el.scrollHeight + '/' + el.clientHeight, cs.overflowX + '/' + cs.overflowY]);
    });
    return out;
  };

  /* ══ 6. 逐页扫描（四个 tab） ═════════════════════════════════════════════ */
  const SEL = {
    管理面板: '.tk-admin', 标签栏: '.tk-tab', 安全警告: '.tk-admin-warn, .tk-admin-security-alert',
    评论列表: '.tk-admin-comment-list', 评论行: '.tk-admin-comment-item', 行操作组: '.tk-admin-actions',
    搜索框: '.tk-admin-comment-filter-keyword', 筛选下拉: '.tk-admin-comment-filter-type',
    配置容器: '.tk-admin-config-groups', 配置分组: '.tk-admin-config-group', 配置行: '.tk-admin-config-item',
    配置输入: 'input.el-input__inner', 开关: '.el-switch', 下拉: '.el-select',
    保存钮: '.tk-admin-config-actions', 邮件测试: '.tk-admin-config-email-test',
    导入块: '.tk-admin-import', 导出块: '.tk-admin-export', 关闭钮: '.tk-admin-close'
  };
  const snap = name => {
    const c = {}; Object.keys(SEL).forEach(k => { const n = $$(SEL[k]).length; if (n) c[k] = n; });
    const root = $('.tk-admin') || $('#twikoo') || $('#tcomment') || document.body;
    return { n: name, c: c, ctl: statesOf(), boxes: boxes(), sig: sigOf(root, 200), ov: overOf(), low: contrast(450) };
  };

  R.pages.push(snap('初始页'));
  const tabs = (() => {
    const a = $$('.tk-tab .tk-tab-item').filter(el => cl(el.textContent, 10));
    return a.length ? a : $$('.tk-tab > *').filter(el => cl(el.textContent, 10));
  })();
  const guard = e => { const a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (a) e.preventDefault(); };
  document.addEventListener('click', guard, true);
  const href0 = location.href;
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
  if (!tabs.length) R.err.push(['无 tab 可采', '面板未挂载', '未登录或后台未打开']);
  R.a11y = a11yOf();
  R.ctrlAll = statesOf();

  /* ══ 7. 事件 ═════════════════════════════════════════════════════════════ */
  try {
    const html = await (await fetch(location.href, { cache: 'no-store' })).text();
    const evt = {};
    for (const m of html.matchAll(/addEventListener\(\s*['"]([\w:-]+)['"]/g)) evt[m[1]] = (evt[m[1]] || 0) + 1;
    R.evts = { src: html.length, types: evt, fn: [...html.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].length };
  } catch (e) { R.evts = { err: '读不到自身源码：' + String(e).slice(0, 40) }; }

  /* ══ 8. 契约 ═════════════════════════════════════════════════════════════ */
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

  const ty = k => { const v = cfg[k]; if (Array.isArray(v)) return 'a' + v.length; if (v === null || v === undefined) return 'z'; return ({ string: 's', number: 'n', boolean: 'b', object: 'o' })[typeof v] || '?'; };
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
  const EV_CRIT = ['GET_CONFIG_FOR_ADMIN', 'SET_CONFIG', 'COMMENT_GET_FOR_ADMIN', 'COMMENT_SET_FOR_ADMIN', 'COMMENT_DELETE_FOR_ADMIN', 'COMMENT_EXPORT_FOR_ADMIN', 'COMMENT_IMPORT_FOR_ADMIN'];
  const EV_REST = ['GET_CONFIG', 'GET_FUNC_VERSION', 'GET_PASSWORD_STATUS', 'SET_PASSWORD', 'COMMENT_GET', 'COMMENT_SUBMIT', 'COMMENT_LIKE', 'GET_COMMENTS_COUNT', 'GET_RECENT_COMMENTS', 'UPLOAD_IMAGE', 'GET_QQ_NICK', 'COMMENT_DELETE_FOR_USER'];
  R.ev = eng ? { c: EV_CRIT.filter(e => !hasEv(e)), r: EV_REST.filter(e => !hasEv(e)) } : null;

  /* ══ 9. 诊断 ═════════════════════════════════════════════════════════════ */
  if (!R.pure) push('高', '基线被污染', R.trace.map(x => x[0] + ':' + x[1]).join(' ') + ' → 此页装了产物壳层，对比含噪声');
  if (R.grid && !R.grid.ok) push('中', '面板列宽偏离', '左列 ' + R.grid.left + '%（原版 30%）');
  if (R.css.tokens.idle.length) push('提示', '闲置令牌', R.css.tokens.idle.length + ' 个（主题自带，仅参考）');
  if (R.css.raw.色值) push('提示', '主题裸色值', R.css.raw.色值 + ' 处 / ' + R.css.raw.色值去重 + ' 个不同值');
  const lowAll = R.pages.reduce((n, p) => n + p.low.length, 0);
  if (lowAll) push('中', '对比度不达标', lowAll + ' 处（多页累加，原版自带基线）');
  const ovAll = R.pages.reduce((n, p) => n + p.ov.length, 0);
  if (ovAll) push('中', '盒模型溢出', ovAll + ' 处');
  if (R.env.docOverX > 1) push('中', '页面级横向溢出', R.env.docOverX + 'px');
  if (R.a11y.noName) push('中', '可聚焦无名称', R.a11y.noName + ' / ' + R.a11y.n);
  const missPage = [];
  R.pages.forEach(p => {
    if (/配置/.test(p.n) && !p.c['配置行']) missPage.push('配置行@' + p.n);
    if (/评论/.test(p.n) && !p.c['评论列表']) missPage.push('评论列表@' + p.n);
  });
  if (missPage.length) push('高', '原版节点缺失', missPage.join(' '));
  if (!R.pages.some(p => p.c['管理面板'])) push('高', '管理面板未渲染', '未登录或面板未打开 → 逐页数据无效');
  if (fe && be && fe !== be) push('中', '前后端版本不一致', '前端 ' + fe + ' / 云函数 ' + be);
  if (R.ev && R.ev.c.length) push('高', '引擎缺关键接口', R.ev.c.join('/'));
  if (R.ev && R.ev.r.length) push('提示', '引擎缺次要接口', R.ev.r.join('/'));
  if (!eng) push('提示', '引擎源码不可读', (engUrl || '未找到 twikoo.min.js').slice(0, 70));
  if (cfg && R.ct.miss.length) push('中', '服务端未存配置键', R.ct.miss.length + ' / ' + keys.length + ' 个（走默认值）');
  if (R.ct.extra.length) push('中', '契约外配置键', R.ct.extra.join('/'));
  if (cmt && !('isSpam' in cmt)) push('中', '评论缺 isSpam', '审核/垃圾标记会失效');
  if (R.err.length) push('中', '采集期报错', R.err.length + ' 条（见 err）');

  /* ══ 10. 输出 ════════════════════════════════════════════════════════════ */
  window.__CM = R;
  const short = {
    s: 'B', at: R.at, env: R.env, pure: R.pure, trace: R.trace, grid: R.grid,
    css: { sheets: R.css.sheets, tk: R.css.tokens.total, idle: R.css.tokens.idle, 色值: R.css.raw.色值, 色值去重: R.css.raw.色值去重, 尺寸: R.css.raw.非4倍尺寸, 尺寸去重: R.css.raw.尺寸去重 },
    tabs: R.tkTab.map(x => x.t + (x.on ? '|on' : '')).join(' ; '),
    pages: R.pages.map(p => ({ n: p.n, c: p.c, sig: p.sig.length, ov: p.ov.length, low: p.low.length, ctl: p.ctl.n, box: p.boxes })),
    a11y: R.a11y,
    ct: { fe: R.ct.fe, be: R.ct.be, n: R.ct.n, srv: R.ct.srv, keys: R.ct.keys, ty: R.ct.ty, miss: R.ct.miss, extra: R.ct.extra },
    cmt: R.cmt, ev: R.ev, diag: R.diag, err: R.err
  };
  const line = 'CM-B2|' + JSON.stringify(short) + '|ENDB';
  window.__cmSave = (n) => {
    const b = new Blob([JSON.stringify(R)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = n || 'cm-B-full.json'; a.click();
    return [a.download, b.size];
  };
  let ok = 0;
  try { if (typeof copy === 'function') { copy(line); ok = 1; } } catch (e) { }
  const sz = window.__cmSave();

  console.log('%cB 全量采集完成 ｜ 前端 ' + (fe || '?') + ' ｜ 云函数 ' + (be || '?') + ' ｜ 基线 ' + (R.pure ? '干净' : '被污染') + ' ｜ 页 ' + R.pages.length + ' ｜ 令牌 ' + R.css.tokens.total + ' ｜ 诊断 ' + R.diag.length, 'color:#06c;font-weight:bold');
  console.log(ok ? '✓ 摘要已进剪贴板，直接 Ctrl+V' : '↓ 手动复制下一行');
  console.log(line);
  console.log('全量 JSON：' + sz[0] + '（' + Math.round(sz[1] / 1024) + ' KB，已下载）｜ 摘要 ' + Math.round(line.length / 1024) + ' KB');
  if (R.diag.length) console.table(R.diag);
  return 'B done';
})()
