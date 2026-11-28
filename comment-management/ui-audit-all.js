/* ═══════════════════════════════════════════════════════════════════════════
   comment-management · UI 全量只读采集器 v1.0   （替代 A1–A12 共 12 条脚本）
   ───────────────────────────────────────────────────────────────────────────
   用法：登录后进入某一页 → 整段粘进 DevTools Console → 回车。每个视图跑一次。
        跑完执行 __auditSave() 下载 JSON，或直接取剪贴板。
   覆盖：环境/计数 · 导航 · 结构树 · 类名归属 · 令牌 · 裸值 · 状态矩阵 ·
        事件绑定 · 盒模型溢出 · 响应式 · 对比度可达性 · 自动诊断
   只读：不点击、不改属性、不写 storage、不调业务接口。
   唯一副作用：事件扫描会 fetch 一次当前页 HTML（约 400 KB）。
   ═══════════════════════════════════════════════════════════════════════════ */
(async () => {
  /* ── 0 · 工具 ─────────────────────────────────────────────────────────── */
  const T0 = performance.now();
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const cut = (s, n = 40) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
  const R = Math.round;
  const safe = (fn, tag) => { try { return fn(); } catch (e) { return { __err: tag + ' → ' + e.message }; } };
  const num = (o, k) => (o && typeof o === 'object' && typeof o[k] === 'number' ? o[k] : null);

  const toRGB = c => ((c || '').match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const lum = c => { const p = toRGB(c).map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const alphaOf = c => { const m = (c || '').match(/[\d.]+/g); return !m ? 0 : m.length >= 4 ? parseFloat(m[3]) : (/transparent/.test(c) ? 0 : 1); };
  /* 背景必须做 alpha 合成：否则 rgba 半透明底会被当成孤立色，算出 1:1 假告警 */
  const bgOf = el => {
    const layers = [];
    let n = el;
    while (n) {
      const c = getComputedStyle(n).backgroundColor, a = alphaOf(c);
      if (a > 0) layers.push({ rgb: toRGB(c), a });
      if (a >= 1) break;
      n = n === document.documentElement ? null : n.parentElement;
    }
    let base = [255, 255, 255];
    for (let i = layers.length - 1; i >= 0; i--) {
      const { rgb: c, a } = layers[i];
      base = a >= 1 ? c : c.map((v, k) => Math.round(v * a + base[k] * (1 - a)));
    }
    return 'rgb(' + base.join(', ') + ')';
  };
  const over = (fg, bg) => { const a = alphaOf(fg), f = toRGB(fg), b = toRGB(bg); return 'rgb(' + f.map((v, i) => Math.round(v * a + b[i] * (1 - a))).join(', ') + ')'; };

  const navEl = document.querySelector('.nav-item.active, .nav-sub-item.active');
  const tabEl = document.querySelector('#twikoo .tk-tab.tk-active');
  const label = (tabEl ? tabEl.textContent : navEl ? navEl.textContent : document.title) || 'page';
  const viewKey = cut(label, 12).replace(/[^\w\u4e00-\u9fa5]+/g, '') + '-' + innerWidth;

  /* ── 1 · 环境与运行态 ─────────────────────────────────────────────────── */
  const env = safe(() => ({
    时间: new Date().toISOString(), 地址: location.href, 标题: document.title,
    视口: innerWidth + 'x' + innerHeight + ' @' + devicePixelRatio + 'x',
    主题: document.documentElement.dataset.theme || '(未设置)',
    主题偏好: document.documentElement.dataset.themePref || '',
    localStorage主题: localStorage.getItem('liushen-theme'),
    body类: document.body.className || '(空)',
    节点总数: document.querySelectorAll('*').length,
    文档高: document.documentElement.scrollHeight,
  }), '环境');

  /* ── 2 · 关键节点计数 ─────────────────────────────────────────────────── */
  const counts = safe(() => {
    const n = s => document.querySelectorAll(s).length;
    return {
      '评论行': n('#twikoo .tk-admin-comment-item'),
      '配置行': n('#twikoo .tk-admin-config-item'),
      '配置分组': n('#twikoo .tk-admin-config-group'),
      'Twikoo tab': n('#twikoo .tk-tab'),
      '导航项': n('.nav-item, .nav-sub-item'),
      '概览卡片': n('.config-card'),
      'Element 节点': n('[class*="el-"]'),
      'FA 图标': n('i[class*="fa-"]'),
      '内联 style': n('[style]'),
      '详情弹层/激活': n('.detail-overlay') + '/' + n('.detail-overlay.active'),
      '样式表': document.styleSheets.length,
      '跨域样式表': $$('link[rel=stylesheet]').length ? [...document.styleSheets].filter(s => { try { return !s.cssRules; } catch { return true; } }).length : 0,
      '同源规则数': [...document.styleSheets].reduce((a, s) => { try { return a + s.cssRules.length; } catch { return a; } }, 0),
    };
  }, '计数');

  /* ── 3 · 导航与视图 ───────────────────────────────────────────────────── */
  const nav = safe(() => ({
    导航: $$('.nav-item, .nav-sub-item').map(el => ({
      文本: cut(el.querySelector('span') ? el.querySelector('span').textContent : el.textContent, 12),
      tab: el.dataset.tab || '', config: el.dataset.config || '', action: el.dataset.action || '',
      激活: el.classList.contains('active') ? 'Y' : '',
      角标: cut((el.querySelector('.badge') || {}).textContent || '', 6),
      伪禁用: getComputedStyle(el).pointerEvents === 'none' ? 'Y' : '',
      高: R(el.getBoundingClientRect().height),
    })),
    TwikooTab: $$('#twikoo .tk-tab').map((t, i) => ({ idx: i, 文本: cut(t.textContent, 10), 激活: t.classList.contains('tk-active') ? 'Y' : '' })),
  }), '导航');

  /* ── 4 · 结构树（折叠无名单子包装，防刷屏） ───────────────────────────── */
  const tree = safe(() => {
    const SKIP = /^(SCRIPT|STYLE|LINK|META|NOSCRIPT|svg|path|g|defs)$/;
    const KEY = ['data-depth', 'data-config', 'data-tab', 'data-action', 'role', 'aria-label', 'aria-current', 'type', 'name', 'open'];
    const rows = [], MAX = 700, MAXD = 9;
    const walk = (el, d, path) => {
      if (rows.length >= MAX || d > MAXD) return;
      let node = el;
      while (node.children.length === 1 && !node.id && !node.classList.length && !SKIP.test(node.tagName)) node = node.children[0];
      const r = node.getBoundingClientRect();
      rows.push({
        d, path, 节点: node.tagName.toLowerCase() + (node.id ? '#' + node.id : ''),
        类: [...node.classList].slice(0, 3).join(' '),
        属性: KEY.filter(a => node.hasAttribute(a)).map(a => a + '=' + cut(node.getAttribute(a), 16)).join(' '),
        文本: node.children.length ? '' : cut(node.textContent, 18),
        尺寸: R(r.width) + 'x' + R(r.height), 子: node.children.length,
      });
      let i = 0;
      for (const c of node.children) { if (SKIP.test(c.tagName)) continue; walk(c, d + 1, path + '/' + (++i)); }
    };
    const root = document.querySelector('#twikoo') || document.querySelector('.content-inner') || document.body;
    walk(root, 0, '0');
    return { 根: root.id ? '#' + root.id : '.' + (root.className.split(' ')[0] || 'body'), 行数: rows.length, 已截断: rows.length >= MAX, rows };
  }, '结构树');

  /* ── 5 · 类名用量与归属 ───────────────────────────────────────────────── */
  const classes = safe(() => {
    const m = new Map();
    $$('*').forEach(el => el.classList.forEach(c => m.set(c, (m.get(c) || 0) + 1)));
    const who = c => c.startsWith('tk-') ? 'Twikoo' : c.startsWith('el-') ? 'ElementUI' :
      (c.startsWith('fa-') || c.startsWith('fas') || c.startsWith('far')) ? 'FontAwesome' :
        c.startsWith('trae-') ? '僵尸残留' : '自建';
    const all = [...m].map(([c, n]) => ({ 类名: c, 用量: n, 归属: who(c) })).sort((a, b) => b.用量 - a.用量);
    const by = all.reduce((o, r) => (o[r.归属] = (o[r.归属] || 0) + 1, o), {});
    return { 总数: all.length, 归属分布: by, top: all.slice(0, 60), 僵尸类: all.filter(r => r.归属 === '僵尸残留').map(r => r.类名) };
  }, '类名');

  /* ── 6 · 设计令牌：只认自有 :root / [data-theme] 里声明的那批 ──────────── */
  const tokens = safe(() => {
    const own = ($$('style')[0] || {}).sheet;
    const names = new Set();
    /* 注意：Chrome 里普通 CSSStyleRule 也带 cssRules（空列表，真值），
       必须按 length 判断，否则每条规则都会被当成「有子规则」而跳过 */
    const collect = rules => {
      for (const r of rules) {
        if (r.selectorText && r.style && /(:root|\[data-theme)/.test(r.selectorText)) {
          for (let i = 0; i < r.style.length; i++) { const p = r.style.item(i); if (p.startsWith('--')) names.add(p); }
        }
        if (r.cssRules && r.cssRules.length) collect(r.cssRules);
      }
    };
    if (own) collect(own.cssRules);

    const rootCS = getComputedStyle(document.documentElement);
    const use = {};
    const scan = rules => {
      for (const r of rules) {
        for (const m of (r.cssText || '').matchAll(/var\(\s*(--[\w-]+)/g)) use[m[1]] = (use[m[1]] || 0) + 1;
        if (r.cssRules && r.cssRules.length) scan(r.cssRules);
      }
    };
    for (const s of document.styleSheets) { try { scan(s.cssRules); } catch (e) { /* 跨域跳过 */ } }

    const rows = [...names].map(k => ({ 令牌: k, 值: cut(rootCS.getPropertyValue(k), 24), 引用: use[k] || 0, 状态: use[k] ? '在用' : '闲置' }))
      .sort((a, b) => a.引用 - b.引用);
    let all = 0; for (const k of rootCS) if (k.startsWith('--')) all++;
    return {
      自有令牌: rows.length, 在用: rows.filter(r => r.状态 === '在用').length,
      闲置数: rows.filter(r => r.状态 === '闲置').length,
      闲置: rows.filter(r => r.状态 === '闲置').map(r => r.令牌),
      第三方变量数: all - rows.length, rows,
    };
  }, '令牌');

  /* ── 7 · 裸色值 / 非 4 倍数尺寸（只扫页面自有样式表） ─────────────────── */
  const raw = safe(() => {
    const own = ($$('style')[0] || {}).sheet;
    const C = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, S = /\d{2,4}px/;
    const SIZE = /^(width|height|min-|max-|padding|margin|gap|top|left|right|bottom|inset)/;
    const color = [], size = [];
    const walk = rules => { for (const r of rules) {
      if (r.selectorText && r.style) {
        for (let i = 0; i < r.style.length; i++) {
          const p = r.style.item(i);
          if (p.startsWith('--')) continue;                     // 令牌声明允许裸值
          const v = r.style.getPropertyValue(p);
          if (C.test(v) && !/shadow|gradient|background-image/.test(p))
            color.push({ 选择器: cut(r.selectorText, 44), 属性: p, 值: cut(v, 28) });
          else if (S.test(v) && SIZE.test(p) && (v.match(/\d{2,4}px/g) || []).some(x => parseInt(x, 10) % 4 !== 0))
            size.push({ 选择器: cut(r.selectorText, 44), 属性: p, 值: cut(v, 28) });
        }
      }
      if (r.cssRules && r.cssRules.length) walk(r.cssRules);
    } };
    if (own) walk(own.cssRules);
    return { style标签数: $$('style').length, 自有规则数: own ? own.cssRules.length : 0, 裸色值数: color.length, 非4倍数数: size.length, 裸色值: color.slice(0, 30), 非4倍数: size.slice(0, 30) };
  }, '裸值');

  /* ── 8 · 组件状态矩阵 ─────────────────────────────────────────────────── */
  const states = safe(() => {
    const RE = /(^|-)(active|open|selected|is-checked|checked|disabled|show|copied|expanded|is-reverse|hidden|loading|hover)($|-)/;
    const SEL = 'button,[role=button],a[href],input,select,textarea,.nav-item,.nav-sub-item,.config-card,.custom-select,.custom-select-input,.custom-select-option,.ios-toggle,.el-switch,.el-button,.tk-admin-comment-item';
    const els = $$(SEL), cnt = {};
    els.forEach(el => el.classList.forEach(c => { if (RE.test(c)) cnt[c] = (cnt[c] || 0) + 1; }));
    const WANT = ['active', 'open', 'selected', 'is-checked', 'disabled', 'show', 'copied', 'is-reverse', 'loading', 'hover'];
    return {
      控件数: els.length, 状态计数: cnt,
      未见状态: WANT.filter(s => !Object.keys(cnt).some(c => c.includes(s))),
      控件: els.slice(0, 110).map(el => {
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        return {
          标签: el.tagName.toLowerCase(), type: el.type || '', 文本: cut(el.innerText || el.value || el.placeholder, 14),
          状态类: [...el.classList].filter(c => RE.test(c)).join('.') || '—',
          禁用: el.disabled === true ? 'Y' : (cs.pointerEvents === 'none' ? '伪' : ''),
          光标: cs.cursor, 尺寸: R(r.width) + 'x' + R(r.height), 圆角: cs.borderRadius, 字号: cs.fontSize,
        };
      }),
    };
  }, '状态');

  /* ── 9 · 事件绑定（源码静态扫描，需 http 环境） ───────────────────────── */
  const events = await (async () => {
    try {
      const html = await (await fetch(location.href, { cache: 'no-store' })).text();
      const evt = {};
      for (const m of html.matchAll(/addEventListener\(\s*['"]([\w:-]+)/g)) evt[m[1]] = (evt[m[1]] || 0) + 1;
      const fns = [...html.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m => m[1]);
      return {
        事件次数: evt, 事件类型数: Object.keys(evt).length, 函数数: fns.length, 源码KB: R(html.length / 1024), 函数名: fns,
        内联绑定: $$('*').filter(el => el.getAttributeNames().some(a => /^on/.test(a)))
          .map(el => ({ 标签: el.tagName.toLowerCase(), id: el.id, 事件: el.getAttributeNames().filter(a => /^on/.test(a)).join(',') })),
      };
    } catch (e) { return { __err: 'fetch 被拦（file:// 或 CSP）→ 换 http:// 环境再跑：' + e.message }; }
  })();

  /* ── 10 · 盒模型与溢出 ────────────────────────────────────────────────── */
  const boxes = safe(() => {
    const frame = $$('.sidebar, .topbar, .content-scroll, .content-inner, .page-head').map(el => {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return { 块: cut(el.className.split(' ')[0], 20), x: R(r.x), 宽: R(r.width), 高: R(r.height), padding: cs.padding, gap: cs.gap, overflow: cs.overflow };
    });
    const over = $$('.content-scroll *, .sidebar *').filter(el => el.getBoundingClientRect().width > 0).map(el => {
      const ox = el.scrollWidth - el.clientWidth, oy = el.scrollHeight - el.clientHeight;
      if (ox <= 1 && oy <= 1) return null;
      const cs = getComputedStyle(el);
      return {
        节点: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + [...el.classList].slice(0, 2).join('.'),
        溢出X: ox > 1 ? ox : 0, 溢出Y: oy > 1 ? oy : 0, overflow: cs.overflow,
        可疑: cs.position === 'fixed' || cs.overflow === 'visible' ? '参考' : '',
      };
    }).filter(Boolean);
    return { 骨架: frame, 溢出数: over.length, 溢出: over.slice(0, 40) };
  }, '盒模型');

  /* ── 11 · 响应式探针（当前视口） ──────────────────────────────────────── */
  const resp = safe(() => {
    const P = [360, 480, 640, 768, 1024, 1280, 1440];
    const hit = P.filter(w => matchMedia('(max-width:' + w + 'px)').matches);
    const b = s => { const el = document.querySelector(s); if (!el) return '—'; const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return { x: R(r.x), 宽: R(r.width), display: cs.display, position: cs.position, 位移: cs.transform === 'none' ? '' : 'Y' }; };
    const g = (s, p) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : '—'; };
    return {
      视口: innerWidth + 'x' + innerHeight, 命中断点: hit.length ? hit : '无(>1440)',
      侧栏: b('#sidebar'), 菜单按钮: b('#menuToggle'),
      内容padding: g('.content-scroll', 'padding'), 内容maxWidth: g('.content-inner', 'maxWidth'),
      页面横向溢出: document.documentElement.scrollWidth - innerWidth,
      配置栅格: g('#twikoo .tk-admin-config-item', 'gridTemplateColumns'),
      筛选栏高: g('#twikoo .tk-admin-comment-filter', 'height'),
      评论缩进: g('#twikoo .tk-admin-comment-item[data-depth="1"]', 'marginLeft'),
    };
  }, '响应式');

  /* ── 12 · 对比度与可达性（按「类+字号+前景」聚合，避免刷屏） ──────────── */
  const contrast = safe(() => {
    const m = new Map(); let n = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode()) && n < 4000) {
      const txt = (t.nodeValue || '').trim(); if (!txt) continue;
      const el = t.parentElement; if (!el || !el.offsetParent) continue;
      if (/^(SCRIPT|STYLE|NOSCRIPT|svg)$/i.test(el.tagName)) continue;
      n++;
      const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
      if (alphaOf(cs.color) === 0) continue;                       // 透明文字不算对比度问题
      const need = (fs >= 24 || (bold && fs >= 18.66)) ? 3 : 4.5;
      const bg = bgOf(el);
      const fg = alphaOf(cs.color) < 1 ? over(cs.color, bg) : cs.color;
      const rt = +ratio(fg, bg).toFixed(2);
      const key = cut(el.className || el.tagName, 28) + '|' + cs.fontSize + '|' + cs.color + '|' + need;
      const cur = m.get(key);
      if (!cur) m.set(key, { 类: cut(el.className || el.tagName, 28), 字号: cs.fontSize, 字重: cs.fontWeight, 前景: fg, 背景: bg, 要求: need, 最小比值: rt, 节点数: 1, 样例: cut(txt, 12) });
      else { cur.节点数++; cur.最小比值 = Math.min(cur.最小比值, rt); }
    }
    const bad = [...m.values()].filter(r => r.最小比值 < r.要求).sort((a, b) => a.最小比值 - b.最小比值);
    const focus = $$('a[href],button,input,select,textarea,[tabindex]').filter(el => el.offsetParent);
    const nameless = focus.filter(el => !cut(el.innerText || el.value || '', 1) && !el.getAttribute('aria-label') && !el.title);
    return {
      文本节点: n, 组合数: m.size, 低对比组: bad.length, 低对比: bad.slice(0, 30),
      可聚焦: focus.length, 无名可聚焦: nameless.length, 正tabindex: focus.filter(el => +el.getAttribute('tabindex') > 0).length,
      无名样例: nameless.slice(0, 10).map(el => el.tagName.toLowerCase() + '.' + [...el.classList].slice(0, 2).join('.')),
    };
  }, '对比度');

  /* ── 13 · 自动诊断（把数字翻成人话） ──────────────────────────────────── */
  const dg = [];
  const add = (lv, item, note) => dg.push({ 级别: lv, 项: item, 说明: note });
  const look = o => (o && typeof o === 'object' && !o.__err);

  if (look(counts)) {
    if (num(counts, '评论行') === 0 && num(counts, 'Twikoo tab') > 0) add('高', '评论行=0', 'Twikoo 已挂载但无数据：等 1s 重跑；仍为 0 说明登录态失效或该页本身无评论');
    if (num(counts, 'Twikoo tab') > 0 && num(counts, 'Twikoo tab') !== 4) add('中', 'Twikoo tab 数异常', '期望 4（评论/配置/导入/导出），实际 ' + num(counts, 'Twikoo tab'));
    if (num(counts, '内联 style') > 0) add('低', '存在内联 style', num(counts, '内联 style') + ' 处，CSSOM 扫描不到，需人工看');
  }
  if (look(classes) && classes.僵尸类.length) add('中', '僵尸残留类', classes.僵尸类.length + ' 个 .trae-* 类，进删除清单');
  if (look(raw) && raw.裸色值数) add('中', '自有裸色值', raw.裸色值数 + ' 处硬编码颜色，应收敛到令牌');
  if (look(raw) && raw.非4倍数数) add('低', '非 4 倍数尺寸', raw.非4倍数数 + ' 处，破坏 4px 节奏');
  if (look(tokens) && tokens.闲置数) add('低', '闲置令牌', tokens.闲置数 + '/' + tokens.自有令牌 + ' 个只定义不引用，可合并');
  if (look(tokens) && tokens.第三方变量数 > 50) add('提示', '注入变量噪音', tokens.第三方变量数 + ' 个非自有 CSS 变量（第三方注入），已排除在令牌审计外');
  if (look(contrast) && contrast.低对比组) add('高', '对比度不足', contrast.低对比组 + ' 组低于 WCAG AA，最低 ' + contrast.低对比[0].最小比值 + ':1（' + contrast.低对比[0].类 + '）');
  if (look(contrast) && contrast.无名可聚焦) add('中', '可聚焦但无名称', contrast.无名可聚焦 + ' 个，屏幕阅读器读不出来');
  if (look(boxes) && boxes.溢出数) add('低', '内容溢出', boxes.溢出数 + ' 个节点 scrollWidth/Height 超出，查 overflow 列区分误报');
  if (look(resp) && resp.页面横向溢出 > 0) add('高', '页面横向溢出', resp.页面横向溢出 + 'px，移动端会横向滚动');
  if (look(states) && states.未见状态.length) add('提示', '未出现的状态', states.未见状态.join(',') + ' —— 样式写了但页面里触发不到，等于没验证');
  if (events.__err) add('提示', '事件扫描失败', events.__err);
  if (!dg.length) add('OK', '未发现结构性问题', '本视图数值均在阈值内');

  /* ── 14 · 汇总输出 ────────────────────────────────────────────────────── */
  const dump = {
    采集器: 'ui-audit-all v1.0', 视图: viewKey, 耗时ms: R(performance.now() - T0),
    环境: env, 计数: counts, 导航: nav, 结构树: tree, 类名: classes, 令牌: tokens,
    裸值: raw, 状态: states, 事件: events, 盒模型: boxes, 响应式: resp, 对比度: contrast, 诊断: dg,
  };
  window.__UI_AUDIT__ = dump;
  window.__auditSave = () => {
    const b = new Blob([JSON.stringify(window.__UI_AUDIT__, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'audit-' + viewKey + '.json';
    a.click(); URL.revokeObjectURL(a.href);
    return a.download;
  };

  const json = JSON.stringify(dump, null, 2);
  let clip = '已复制';
  try { copy(json); } catch (e) { clip = '未复制（页面无 copy，用 __auditSave()）'; }

  console.group('%c UI 采集 v1.0 · ' + viewKey + ' ', 'background:#b9512c;color:#fff;padding:2px 6px;border-radius:3px');
  console.log('视口 ' + env.视口 + ' ｜ 主题 ' + env.主题 + ' ｜ 节点 ' + env.节点总数 + ' ｜ 耗时 ' + dump.耗时ms + 'ms ｜ ' + clip);
  console.table(dg);
  if (look(counts)) console.table(counts);
  if (look(classes)) console.table(classes.归属分布);
  if (look(tokens)) console.log('闲置令牌 ' + tokens.闲置数 + '：' + (tokens.闲置.join(' ') || '无'));
  if (look(raw)) console.log('裸色值 ' + raw.裸色值数 + ' ｜ 非4倍数尺寸 ' + raw.非4倍数数);
  if (look(contrast) && contrast.低对比组) console.table(contrast.低对比);
  if (look(boxes)) console.table(boxes.骨架);
  console.log('完整数据 → window.__UI_AUDIT__ ｜ 下载 → __auditSave() ｜ 字节 ' + json.length);
  console.groupEnd();

  return { 视图: viewKey, 字节: json.length, 剪贴板: clip, 诊断: dg.map(d => d.级别 + '｜' + d.项 + '：' + d.说明) };
})()
