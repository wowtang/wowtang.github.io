/* ══════════════════════════════════════════════════════════════════════════════
   评论管理后台 · 双端全量采集
   ⚠️ 这段脚本只写一次，但要「跑两次」，每次在一端：
      命令 ①  →  A 端（产物文件）
                 双击 output/comment-management/index.html
                 → 输密码登录 → 侧栏点「评论管理」，等面板出来
                 → F12 / Console → 粘贴整段 → 回车
      命令 ②  →  B 端（原版后台）
                 打开博客任一文章页 → 昵称栏填暗号 → 点齿轮输密码进后台，面板留在页面上
                 → F12 / Console → 粘贴整段 → 回车
   脚本开跑第一行会打印横幅【① A 端 …】或【② B 端 …】并自检前置状态；
   若横幅端名与你要跑的那端不符，说明页面开错了，换页重跑即可（不会写坏任何东西）。
   自动判定 side：页面有壳层（.nav-item / .custom-login / .config-card）= A，否则 = B
   采集：环境 / 样式表 / 令牌 / 裸值 / 导航 / Twikoo 四 tab 逐页扫描 / 结构签名
        / 组件状态矩阵 / 对比度（含 alpha 合成）/ 盒模型溢出 / 事件绑定
        / 配置键契约 / 评论字段契约 / 接口契约 / 诊断分级
   交代：自点四个 tab 各采一次再切回；点按期间拦截 <a> 默认跳转，绝不改数据、只发 GET
   输出：① 剪贴板＝摘要（CM-A|… / CM-B|…，贴给我）② 下载 cm-full-<side>.json
        ③ 控制台表格 + 全量对象 window.__CM */
(async () => {
  const $$ = (s, r) => [...((r || document).querySelectorAll(s))];
  const $ = (s, r) => (r || document).querySelector(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const QT = [34, 96, 39].map(c => String.fromCharCode(c));            // " ` '
  const cl = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 40);
  const rd = v => Math.round(v || 0);
  const SIDE = $$('.nav-item, .custom-login, .config-card').length ? 'A' : 'B';

  const R = { side: SIDE, at: new Date().toISOString(), pages: [], err: [], diag: [] };
  const push = (lv, k, v) => R.diag.push([lv, k, v]);

  /* ══ 0 端标识横幅：先确认你在哪一端、前置状态对不对 ═════════════════════ */
  const IS_A = SIDE === 'A';
  const BANNER = IS_A
    ? '① A 端 · 产物文件（output/comment-management/index.html）'
    : '② B 端 · 原版后台（博客文章页 · 暗号进后台）';
  console.log('%c' + BANNER, 'background:' + (IS_A ? '#0a7d5a' : '#0a5fd0')
    + ';color:#fff;font-size:15px;font-weight:bold;padding:5px 10px;border-radius:4px');
  const pre = [];
  if (IS_A) {
    if (!localStorage.getItem('twikoo-access-token')) pre.push('未登录：先点登录并输密码，再重跑本段');
    if (!$$('.tk-admin').length) pre.push('管理面板未挂载：先点侧栏「评论管理」并等面板出现');
    if (!$$('.tk-tab > *, .tk-tab .tk-tab-item').length) pre.push('面板无 tab：登录未成功或面板还在加载');
    if ($$('.tk-admin').length && !$$('.tk-admin-config-item').length) pre.push('当前不在「配置」tab：跑之前先切到该 tab 可多采一组配置行');
  } else {
    if (!$$('.tk-admin').length) pre.push('后台面板未打开：昵称填暗号 → 点齿轮 → 输密码，面板要留在页面上');
    if ($$('.nav-item, .custom-login, .config-card').length) pre.push('本页混入产物壳层：请换一个干净的文章页再跑');
  }
  console.log(pre.length
    ? '%c前置状态有 ' + pre.length + ' 项待确认：\n· ' + pre.join('\n· ') + '\n（仍会继续采集，但部分字段会是空的）'
    : '%c前置状态 OK，开始采集', 'color:' + (pre.length ? '#c60' : '#0a0'));
  if (!IS_A && !$$('.tk-admin').length) push('高', 'B 端未打开后台面板', '先暗号登录并打开面板再重跑，否则节点全为 0');

  /* ══ 1 环境 + 计数 ═══════════════════════════════════════════════════════ */
  const ENV = (document.documentElement.innerHTML.match(/envId\s*[:=]\s*['"]([^'"]+)['"]/) || [])[1]
    || 'https://twikoo.vercel.wowtang.top/';
  const TK = localStorage.getItem('twikoo-access-token') || '';
  const post = (e, p) => fetch(ENV, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ event: e, accessToken: TK, envId: ENV }, p || {}))
  }).then(r => r.json());

  R.env = {
    url: location.href.slice(0, 140), title: cl(document.title, 40),
    vp: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio,
    theme: document.documentElement.dataset.theme || '-',
    themePref: document.documentElement.dataset.themePref || '-',
    bodyClass: cl(document.body.className, 60),
    docOverX: document.documentElement.scrollWidth - innerWidth,
    allNodes: document.querySelectorAll('*').length,
    c: {
      管理面板: $$('.tk-admin').length, 评论行: $$('.tk-admin-comment-item').length,
      配置行: $$('.tk-admin-config-item').length, 配置组: $$('.tk-admin-config-group').length,
      导航项: $$('.nav-item, .nav-sub-item').length, 概览卡: $$('.config-card').length,
      弹层: $$('.detail-overlay, .el-dialog').length,
      el节点: $$('[class*="el-"]').length, tk节点: $$('[class*="tk-"]').length,
      fa图标: $$('i[class*="fa-"]').length, 内联style: $$('[style]').length
    }
  };

  /* ══ 2 样式表 / 令牌 / 裸值 ══════════════════════════════════════════════ */
  const sheets = (() => {
    let rules = 0, cross = 0, own = 0, third = 0;
    for (const s of document.styleSheets) {
      try { rules += s.cssRules.length; } catch (e) { cross++; continue; }
      s.href ? third++ : own++;
    }
    return { n: document.styleSheets.length, own, third, cross, rules };
  })();

  /* 自有表：A 端＝含 .custom-login/.nav-item 的 <style>（其余同源表全是 ElementUI 注入）；
     B 端＝同源且非 FontAwesome/Twikoo 的样式表 */
  const ownSheets = [];
  for (const s of document.styleSheets) {
    let rs; try { rs = s.cssRules; } catch (e) { continue; }
    if (!rs.length) continue;
    if (/fontawesome|twikoo/i.test(s.href || '')) continue;
    if (!s.href && SIDE === 'A') {                                  // A 端只认自有块，B 端主题 CSS 常内联故全收
      let t = ''; try { t = [...rs].map(r => r.cssText || '').join(''); } catch (e) { continue; }
      if (!/\.custom-login|\.nav-item|\.config-card|\.page-head|\.ios-toggle/.test(t)) continue;
    }
    ownSheets.push(s);
  }
  const ownRules = ownSheets.reduce((n, s) => { try { return n + s.cssRules.length; } catch (e) { return n; } }, 0);

  const tokens = (() => {
    const def = {}, use = {};
    const scan = rs => {
      for (const r of rs) {
        const t = r.cssText || '';
        const d = t.match(/--[\w-]+\s*:/g);
        if (d) for (const x of d) { const k = x.replace(/\s*:$/, ''); def[k] = 1; }
        const m = t.match(/var\(\s*--[\w-]+/g);
        if (m) for (const x of m) { const k = x.replace(/var\(\s*/, ''); use[k] = (use[k] || 0) + 1; }
        if (r.cssRules && r.cssRules.length) scan(r.cssRules);   // 普通规则也有空 cssRules，必须判 length
      }
    };
    for (const s of ownSheets) { let rs; try { rs = s.cssRules; } catch (e) { continue; } scan(rs); }
    const arr = Object.keys(def).map(k => ({ k: k, n: use[k] || 0 })).sort((a, b) => a.n - b.n);
    return { total: arr.length, idle: arr.filter(x => !x.n).map(x => x.k), list: arr.slice(0, 60) };
  })();

  const raw = (() => {
    const isColor = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;
    const sizeProp = /^(width|height|padding|margin|gap|font-size|border-radius)/;
    const FOUR = /^(1|2|4|8|12|16|20|24|28|32|36|40|44|48|56|64|72|80|96|120|160|200|240|256|320|360|400|480|560|720|760|900|960|1060|1080|1200|1400)$/;
    const color = [], size = [];
    const walk = rs => {
      for (const r of rs) {
        if (r.selectorText && r.style) {
          for (let i = 0; i < r.style.length; i++) {
            const p = r.style.item(i), v = r.style.getPropertyValue(p);
            if (p.indexOf('--') === 0) continue;                    // 令牌定义不算裸值
            if (isColor.test(v) && !/shadow/.test(p)) color.push([cl(r.selectorText, 44), p, cl(v, 28)]);
            else if (sizeProp.test(p) && /(^|\s)\d{2,4}px/.test(v) && !FOUR.test((v.match(/\b(\d{2,4})px/) || [])[1] || ''))
              size.push([cl(r.selectorText, 44), p, cl(v, 28)]);
          }
        }
        if (r.cssRules && r.cssRules.length) walk(r.cssRules);
      }
    };
    for (const s of ownSheets) { let rs; try { rs = s.cssRules; } catch (e) { continue; } walk(rs); }
    return {
      色值: color.length, 色值去重: new Set(color.map(x => x[2])).size,
      非4倍尺寸: size.length, 尺寸去重: new Set(size.map(x => x[1] + x[2])).size,
      色值样例: color.slice(0, 16), 尺寸样例: size.slice(0, 16)
    };
  })();

  R.css = { sheets: sheets, ownRules: ownRules, tokens: tokens, raw: raw };

  /* ══ 3 导航 / 标签 / 基线纯度 / 面板栅格 ════════════════════════════════ */
  R.nav = $$('.nav-item, .nav-sub-item').map(el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return {
      t: cl((el.querySelector('span') || el).textContent, 14),
      key: el.dataset.tab || el.dataset.config || el.dataset.action || '',
      on: el.classList.contains('active') ? 1 : 0,
      badge: cl((el.querySelector('.badge') || {}).textContent, 8),
      dis: cs.pointerEvents === 'none' ? 1 : 0, h: rd(r.height)
    };
  });
  /* 2.0.18 实际结构：容器 .tk-tabs，子项 .tk-tab（自身即按钮，无内层元素），激活态 .__active
     旧写法 .tk-tab > * 在 2.0 恒为 0，会把已登录误判成未登录 */
  const tabEls = (() => {
    const raw = $$('.tk-tabs .tk-tab, .tk-tab');
    const seen = new Set();
    return raw.filter(el => {
      if (seen.has(el)) return false;
      seen.add(el);
      return !!cl(el.textContent, 10) || el.getBoundingClientRect().width > 0;
    });
  })();
  const isOn = el => /(^|\s)(__active|tk-active|is-active|active)(\s|$)/.test(el.className || '');
  R.tabs = tabEls.map((el, i) => ({ i: i, t: cl(el.textContent, 10), on: isOn(el) ? 1 : 0 }));

  const TRACE = [['登录卡', '.custom-login'], ['侧栏', '.sidebar'], ['顶栏', '.topbar'], ['自定义下拉', '.custom-select'],
  ['自定义开关', '.ios-toggle'], ['详情弹层', '.detail-overlay'], ['概览卡', '.config-card'], ['导航项', '.nav-item']];
  R.trace = TRACE.map(([k, s]) => [k, $$(s).length]).filter(x => x[1] > 0);

  /* 列宽判定只认 grid-template-columns 的声明值（30% 70%）。容器可能是 display:contents，
     getBoundingClientRect 恒为 0，量像素会得到「左列 0%」的假告警 */
  const visRow = $$('.tk-admin-config-item').filter(el => el.getBoundingClientRect().height > 0)[0]
    || $$('.tk-admin-config-item')[0];
  if (visRow) {
    const gtc = getComputedStyle(visRow).gridTemplateColumns || '';
    const mp = gtc.match(/([\d.]+)%\s+([\d.]+)%/);
    const px = gtc.match(/([\d.]+)px\s+([\d.]+)px/);
    let left = null, meas = 'none';
    if (mp) { left = Math.round(+mp[1]); meas = 'percent'; }
    else if (px && (+px[1] + +px[2]) > 0) { left = Math.round(+px[1] / (+px[1] + +px[2]) * 100); meas = 'px'; }
    R.grid = {
      left: left, grid: gtc.slice(0, 44), meas: meas,
      /* 无法测量时不判偏离，避免把 display:contents 当成缺陷 */
      ok: left === null ? null : ((left >= 28 && left <= 32) ? 1 : 0)
    };
  }

  /* ══ 4 采集工具 ═════════════════════════════════════════════════════════ */
  const sigOf = (root, cap) => {
    const out = [];
    const walk = (el, d) => {
      if (d > 7 || out.length >= (cap || 200)) return;
      const r = el.getBoundingClientRect();
      const c = typeof el.className === 'string' ? cl(el.className, 28).split(' ').slice(0, 3).join('.') : '';
      if (el.id || c) out.push(d + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : '') + '@' + rd(r.width) + 'x' + rd(r.height) + (el.children.length > 1 ? '+' + el.children.length : ''));
      for (const ch of el.children) { const T = ch.tagName; if (T === 'SCRIPT' || T === 'STYLE' || T === 'LINK') continue; walk(ch, d + 1); }
    };
    if (root) walk(root, 0);
    return out;
  };

  const BOXES = [['侧栏', '.sidebar'], ['顶栏', '.topbar'], ['内容滚动', '.content-scroll'], ['内容内层', '.content-inner'],
  ['页头', '.page-head'], ['管理面板', '.tk-admin'], ['配置容器', '.tk-admin-config-groups'], ['评论列表', '.tk-admin-comment-list']];
  const boxes = () => {
    const o = {};
    BOXES.forEach(([k, s]) => {
      const el = $(s); if (!el) return;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      o[k] = rd(r.width) + 'x' + rd(r.height) + (cs.position !== 'static' ? '/' + cs.position : '')
        + (cs.maxWidth !== 'none' ? '/max' + cs.maxWidth : '')
        + (cs.padding !== '0px' ? '/p' + cs.padding.split(' ')[0] : '');
    });
    return o;
  };

  const prgb = c => { const m = String(c || '').match(/[\d.]+/g); return m ? { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 } : null; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  /* 背景要逐层 alpha 合成，否则半透明卡片会报 1:1 假告警 */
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
  const contrast = (cap, root) => {
    const bad = []; let seen = 0;
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode()) && seen < (cap || 550)) {
      const s = cl(t.nodeValue, 50); if (!s) continue;
      const el = t.parentElement;
      if (!el || !el.getClientRects().length) continue;
      if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
      seen++;
      const cs = getComputedStyle(el), fg = prgb(cs.color);
      if (!fg) continue;
      const bg = bgOf(el);
      const L1 = lum(fg), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      const px = parseFloat(cs.fontSize) || 0, bold = +cs.fontWeight >= 700;
      const need = (px >= 24 || (bold && px >= 18.66)) ? 3 : 4.5;
      if (ratio < need - 0.02)   /* 容差：4.50 与阈值相等不报，避免四舍五入假告警 */
        bad.push([cl(t.nodeValue, 16), cl(el.className, 20), cs.fontSize, +ratio.toFixed(2), need,
          cs.color, 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')',
          cs.fontWeight]);
    }
    return bad;
  };
  const a11yOf = root => {
    const base = root || document;
    const f = [...base.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter(el => el.getClientRects().length);
    return {
      n: f.length, total: base.querySelectorAll('*').length,
      noName: f.filter(el => !cl(el.innerText, 40) && !el.getAttribute('aria-label') && !el.getAttribute('title')).length,
      posTab: f.filter(el => +(el.getAttribute('tabindex') || 0) > 0).length
    };
  };
  const STATE = /(^|-)(active|open|selected|is-checked|checked|disabled|show|copied|expanded|on|is-reverse|hidden|loading|hover)($|-)/;
  const CTL = 'button,[role="button"],input,select,textarea,.nav-item,.nav-sub-item,.config-card,.custom-select-input,.ios-toggle,.el-switch,.el-button,.el-input__inner,.tk-admin-comment-item,.tk-admin-actions button,.tk-tab > *,.tk-tab .tk-tab-item';
  const statesOf = () => {
    const m = {}, els = $$(CTL);
    els.forEach(el => {
      const st = [...el.classList].filter(c => STATE.test(c)).sort().join('.');
      const k = el.tagName.toLowerCase() + (el.type ? ':' + el.type : '') + (st ? '.' + st : '');
      m[k] = (m[k] || 0) + 1;
    });
    return { n: els.length, m: m };
  };
  const overOf = () => {
    const out = [];
    $$('.content-scroll *, .sidebar *, .tk-admin *, .tk-comments *').forEach(el => {
      if (out.length >= 16) return;
      if (!el.getClientRects().length) return;
      const ox = el.scrollWidth > el.clientWidth + 4, oy = el.scrollHeight > el.clientHeight + 4;
      if (!ox && !oy) return;
      const cs = getComputedStyle(el);
      /* 只报「内容溢出且没被裁切」的真溢出；overflow:hidden 的头像/内部滚动条属设计行为 */
      if (cs.overflowX !== 'visible' && cs.overflowY !== 'visible') return;
      if (/tk-avatar|tk-replies|tk-pagination/.test(String(el.className))) return;
      out.push([cl((el.id ? '#' + el.id : el.tagName.toLowerCase()) + '.' + cl(el.className, 24).split(' ').slice(0, 2).join('.'), 38),
      el.scrollWidth + '/' + el.clientWidth, el.scrollHeight + '/' + el.clientHeight, cs.overflowX + '/' + cs.overflowY]);
    });
    return out;
  };

  /* ══ 5 逐页扫描：初始页 + 四个 tab ══════════════════════════════════════ */
  const SEL = {
    管理面板: '.tk-admin', 标签栏: '.tk-tab', 安全警告: '.tk-admin-warn, .tk-admin-security-alert',
    评论列表: '.tk-admin-comment-list', 评论行: '.tk-admin-comment-item', 行操作组: '.tk-admin-actions',
    筛选关键词: '.tk-admin-comment-filter-keyword', 筛选类型: '.tk-admin-comment-filter-type',
    配置容器: '.tk-admin-config-groups', 配置分组: '.tk-admin-config-group', 配置行: '.tk-admin-config-item',
    配置输入: '.tk-admin-config-input, input.el-input__inner', 保存区: '.tk-admin-config-actions',
    邮件测试: '.tk-admin-config-email-test', 导入块: '.tk-admin-import', 导出块: '.tk-admin-export',
    关闭钮: '.tk-admin-close', 编辑器: '.tk-admin-comment-editor',
    侧栏: '.sidebar', 顶栏: '.topbar', 概览卡: '.config-card', 详情弹层: '.detail-overlay'
  };
  /* 对比度范围：A 端看整页（壳层+面板都要管）；B 端只看后台/评论区，
     否则会把整站正文的对比度混进来，两端没法比 */
  const cRoot = IS_A ? document.body : ($('.tk-admin') || $('.tk-comments') || document.body);
  const snap = name => {
    const c = {}; Object.keys(SEL).forEach(k => { const n = $$(SEL[k]).length; if (n) c[k] = n; });
    const root = $('.content-scroll') || $('.tk-admin') || $('.app-layout') || document.body;
    return { n: name, c: c, ctl: statesOf(), box: boxes(), sig: sigOf(root), ov: overOf(), low: contrast(450, cRoot) };
  };

  const guard = e => { const a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (a) e.preventDefault(); };
  document.addEventListener('click', guard, true);
  const href0 = location.href;

  R.pages.push(snap('初始页'));
  const tabOn = tabEls.filter(isOn)[0];
  for (const el of tabEls) {
    try {
      el.click(); await sleep(420);
      if (location.href !== href0) { R.err.push(['页面被导航', cl(el.textContent, 8), '已中止']); break; }
      R.pages.push(snap('tk·' + cl(el.textContent, 8)));
    } catch (e) { R.err.push(['点不开', cl(el.textContent, 8), String(e).slice(0, 46)]); }
  }
  try { if (tabOn) { tabOn.click(); await sleep(320); } } catch (e) { }
  document.removeEventListener('click', guard, true);
  if (!tabEls.length) R.err.push(['无 tab 可采', '面板未挂载', '未登录或后台未打开']);
  R.a11y = a11yOf(cRoot);
  R.ctrlAll = statesOf();

  /* ══ 6 事件绑定（源码静态扫描） ═════════════════════════════════════════ */
  try {
    const html = await (await fetch(location.href, { cache: 'no-store' })).text();
    const evt = {};
    for (const m of html.matchAll(/addEventListener\(\s*['"]([\w:-]+)['"]/g)) evt[m[1]] = (evt[m[1]] || 0) + 1;
    R.evts = {
      src: html.length, types: evt,
      fn: [...html.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].length,
      inline: $$('*').filter(el => el.getAttributeNames().some(a => a.indexOf('on') === 0))
        .map(el => [el.tagName.toLowerCase(), el.id || '', el.getAttributeNames().filter(a => a.indexOf('on') === 0).join(',')]).slice(0, 16)
    };
  } catch (e) { R.evts = { err: '读不到自身源码（file:// 正常）：' + String(e).slice(0, 36) }; }

  /* ══ 7 契约：引擎 / 配置键 / 评论字段 / 接口 ═════════════════════════════ */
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
  catch (e) { R.err.push(['接口', 'GET_FUNC_VERSION', String(e).slice(0, 46)]); }
  try {
    const r = await post('GET_CONFIG_FOR_ADMIN');
    if (r && !r.code && r.config) cfg = r.config;
    else R.err.push(['接口', 'GET_CONFIG_FOR_ADMIN', String((r && (r.message || r.code)) || '空返回')]);
  } catch (e) { R.err.push(['接口', 'GET_CONFIG_FOR_ADMIN', String(e).slice(0, 46)]); }
  try {
    const r = await post('COMMENT_GET_FOR_ADMIN', { per: 1, page: 1, keyword: '', type: '' });
    if (r && !r.code) cmt = (r.data || [])[0] || null;
  } catch (e) { R.err.push(['接口', 'COMMENT_GET_FOR_ADMIN', String(e).slice(0, 46)]); }

  const ty = k => {
    const v = cfg[k];
    if (Array.isArray(v)) return 'a' + v.length;
    if (v === null || v === undefined) return 'z';
    return ({ string: 's', number: 'n', boolean: 'b', object: 'o' })[typeof v] || '?';
  };
  /* 服务端自用字段，不在前端配置契约里，不算「契约外」 */
  const SERVER_ONLY = ['ADMIN_PASS', 'VERSION', '_id', '_openid'];
  const srv = cfg ? Object.keys(cfg) : [];
  R.ct = {
    fe: fe, be: be, tk: TK ? 1 : 0, engBytes: eng.length, engUrl: (engUrl || '').slice(-46),
    n: keys.length, srv: cfg ? srv.length : null, keys: keys,
    ty: cfg ? keys.map(ty).join(',') : '',
    miss: cfg ? keys.filter(k => !(k in cfg)) : [],
    extra: srv.filter(k => keys.indexOf(k) < 0 && SERVER_ONLY.indexOf(k) < 0),
    srvOnly: srv.filter(k => SERVER_ONLY.indexOf(k) >= 0),
    vals: cfg ? keys.filter(k => k in cfg).map(k => [k, cl(JSON.stringify(cfg[k]), 26)]) : []
  };
  const FIELD = ['id', 'url', 'nick', 'mail', 'mailMd5', 'link', 'ua', 'ip', 'ipRegion', 'os', 'browser', 'avatar', 'gravatar', 'created', 'updated', 'content', 'isSpam', 'top', 'like', 'dislike', 'pid', 'rid'];
  R.cmt = cmt ? { n: Object.keys(cmt).length, has: FIELD.filter(f => f in cmt), extra: Object.keys(cmt).filter(k => FIELD.indexOf(k) < 0) } : null;
  /* 2.0.18 前端不引用 GET_FUNC_VERSION（实测 83 键、无该字面量），故只为次要 */
  const EV_CRIT = ['GET_CONFIG_FOR_ADMIN', 'SET_CONFIG', 'COMMENT_GET_FOR_ADMIN', 'COMMENT_SET_FOR_ADMIN', 'COMMENT_DELETE_FOR_ADMIN', 'COMMENT_EXPORT_FOR_ADMIN', 'COMMENT_IMPORT_FOR_ADMIN'];
  const EV_REST = ['GET_CONFIG', 'GET_FUNC_VERSION', 'GET_PASSWORD_STATUS', 'SET_PASSWORD', 'COMMENT_GET', 'COMMENT_SUBMIT', 'COMMENT_LIKE', 'GET_COMMENTS_COUNT', 'GET_RECENT_COMMENTS', 'UPLOAD_IMAGE', 'GET_QQ_NICK', 'COMMENT_DELETE_FOR_USER'];
  R.ev = eng ? { c: EV_CRIT.filter(e => !hasEv(e)), r: EV_REST.filter(e => !hasEv(e)) } : null;

  /* ══ 8 诊断 ═════════════════════════════════════════════════════════════ */
  const hasRe = re => R.pages.filter(p => re.test(p.n));
  const lackOf = (arr, re) => arr.filter(k => { const ps = hasRe(re); return ps.length && !ps.some(p => p.c[k]); });
  /* 登录判据：token 只是必要条件；后台真正渲染出配置行/评论行/标签才算进后台，
     否则会出现「面板明明开着，却报未登录」的误判 */
  const loggedIn = !!TK && (tabEls.length > 0
    || $$('.tk-admin-config-item').length > 0
    || $$('.tk-admin-comment-item').length > 0);
  const allMiss = [];
  if (loggedIn) {
    ['管理面板', '标签栏'].forEach(k => { if (R.pages.length && !R.pages.every(p => p.c[k])) allMiss.push(k); });
    lackOf(['评论列表'], /评论/).forEach(k => allMiss.push(k + '@评论'));
    lackOf(['配置行'], /配置/).forEach(k => allMiss.push(k + '@配置'));
    lackOf(['导入块'], /导入/).forEach(k => allMiss.push(k + '@导入'));
    lackOf(['导出块'], /导出/).forEach(k => allMiss.push(k + '@导出'));
  } else push('提示', '未登录 / 面板未挂载', '只有初始页数据；先登录再重跑才能比对 tab 契约');
  const cfgPage = hasRe(/配置/).filter(p => p.c['配置行'])[0];

  R.pure = SIDE === 'B' ? (R.trace.length ? 0 : 1) : null;
  if (SIDE === 'B' && R.trace.length) push('高', '基线被污染', R.trace.map(x => x[0] + ':' + x[1]).join(' ') + ' → 此页装了产物壳层');
  if (R.grid && R.grid.ok === 0) push('中', '面板列宽偏离 30/70', '左列 ' + R.grid.left + '%');
  if (R.css.tokens.idle.length) push(SIDE === 'A' ? '中' : '提示', '闲置令牌', R.css.tokens.idle.join('/'));
  if (R.css.raw.色值) push(SIDE === 'A' ? '中' : '提示', '裸色值', R.css.raw.色值 + ' 处 / ' + R.css.raw.色值去重 + ' 个不同值');
  if (SIDE === 'A' && R.css.raw.非4倍尺寸) push('中', '非4倍数尺寸', R.css.raw.非4倍尺寸 + ' 处 / ' + R.css.raw.尺寸去重 + ' 个不同值');
  const lowAll = R.pages.reduce((n, p) => n + p.low.length, 0);
  if (lowAll) push('中', '对比度不达标', lowAll + ' 处（多页累加）');
  const ovAll = R.pages.reduce((n, p) => n + p.ov.length, 0);
  if (ovAll) push('中', '盒模型溢出', ovAll + ' 处');
  if (R.env.docOverX > 1) push('中', '页面级横向溢出', R.env.docOverX + 'px');
  if (R.a11y.noName) push('中', '可聚焦无名称', R.a11y.noName + ' / ' + R.a11y.n);
  if (R.a11y.posTab) push('提示', '正 tabindex', R.a11y.posTab + ' 个（打乱焦点顺序）');
  if (allMiss.length) push('高', '面板节点缺失', allMiss.slice(0, 10).join(' ') + (allMiss.length > 10 ? ' 等' + allMiss.length + ' 项' : ''));
  if (fe && be && fe !== be) push('中', '前后端版本不一致', '前端 ' + fe + ' / 云函数 ' + be);
  if (R.ev && R.ev.c.length) push('高', '引擎缺关键接口', R.ev.c.join('/'));
  if (R.ev && R.ev.r.length) push('提示', '引擎缺次要接口', R.ev.r.join('/'));
  if (!eng) push('提示', '引擎源码不可读', (cands.join(' ').slice(0, 60) || '未找到 twikoo.min.js'));
  if (cfg && R.ct.miss.length) push('提示', '服务端未存配置键', R.ct.miss.length + ' / ' + keys.length + ' 个（未改过的键，走前端默认值，属正常）');
  if (R.ct.extra.length) push('中', '契约外配置键', R.ct.extra.join('/'));
  if (cmt && !('isSpam' in cmt)) push('中', '评论缺 isSpam', '审核/垃圾标记会失效');
  if (cfgPage && keys.length) {
    const per = +(cfgPage.c['配置行'] / keys.length).toFixed(2);
    if (per < 0.8) push('中', '配置项渲染不全', cfgPage.c['配置行'] + ' 行 / ' + keys.length + ' 键');
  }
  if (R.err.length) push('中', '采集期报错', R.err.length + ' 条（见 err）');

  /* ══ 9 输出 ═════════════════════════════════════════════════════════════ */
  window.__CM = R;
  const short = {
    s: SIDE, at: R.at, env: R.env,
    css: {
      sheets: R.css.sheets, ownRules: R.css.ownRules, tk: R.css.tokens.total, idle: R.css.tokens.idle,
      c色: R.css.raw.色值, c色去重: R.css.raw.色值去重, c尺寸: R.css.raw.非4倍尺寸, c尺寸去重: R.css.raw.尺寸去重
    },
    nav: R.nav.map(x => x.t + '|' + x.key + (x.on ? '|on' : '') + (x.dis ? '|dis' : '') + '@' + x.h).join(' ; '),
    tabs: R.tabs.map(x => x.t + (x.on ? '|on' : '')).join(' ; '),
    pure: R.pure, trace: R.trace, grid: R.grid || null,
    pages: R.pages.map(p => ({ n: p.n, c: p.c, sig: p.sig, ov: p.ov, low: p.low, ctl: p.ctl, box: p.box })),
    a11y: R.a11y, evts: R.evts,
    ct: { fe: R.ct.fe, be: R.ct.be, tk: R.ct.tk, n: R.ct.n, srv: R.ct.srv, keys: R.ct.keys, ty: R.ct.ty, miss: R.ct.miss, extra: R.ct.extra, vals: R.ct.vals },
    cmt: R.cmt, ev: R.ev, diag: R.diag, err: R.err
  };
  const line = 'CM-' + SIDE + '|' + JSON.stringify(short) + '|END';
  window.__cmSave = (n) => {
    const b = new Blob([JSON.stringify(R)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = n || ('cm-full-' + SIDE + '.json'); a.click();
    return [a.download, b.size];
  };
  let ok = 0;
  try { if (typeof copy === 'function') { copy(line); ok = 1; } } catch (e) { }
  const sz = window.__cmSave();

  console.log('%c' + SIDE + ' 端采集完成 ｜ 前端 ' + (fe || '?') + ' ｜ 云函数 ' + (be || '?') + ' ｜ 页 ' + R.pages.length
    + ' ｜ 令牌 ' + R.css.tokens.total + '(闲置' + R.css.tokens.idle.length + ') ｜ 裸色 ' + R.css.raw.色值
    + ' ｜ 诊断 ' + R.diag.length, 'color:#0a0;font-weight:bold');
  console.log(ok ? '✓ 摘要已进剪贴板，直接 Ctrl+V' : '↓ 手动复制下一行');
  console.log(line);
  console.log('全量 JSON ' + sz[0] + '（' + Math.round(sz[1] / 1024) + ' KB，已下载）｜ 摘要 ' + Math.round(line.length / 1024) + ' KB ｜ 页面数据 ' + R.pages.length + ' 组');
  if (R.diag.length) console.table(R.diag);
  return SIDE + ' done';
})()
