/* ═══════════════════════════════════════════════════════════════════════════
   检查脚本 B · 原版 Twikoo 后台
   用法：在博客页登录后台 → 打开管理面板（确保 .tk-admin 可见）→ 粘进 Console → 回车。
        评论 / 配置 / 导入 / 导出 四个 tab 各跑一次（每次先切过去等 800ms）。
   输出：与 check-product.js 完全同构的 JSON，可直接 __cmCompare 对比。
   契约来源：twikoo@1.7.15 dist/twikoo.min.js 实际内容。
   ═══════════════════════════════════════════════════════════════════════════ */
(async () => {
  const CFG = ['SITE_NAME', 'SITE_URL', 'CORS_ALLOW_ORIGIN', 'BLOGGER_NICK', 'BLOGGER_EMAIL', 'COMMENT_PAGE_SIZE', 'MASTER_TAG', 'COMMENT_BG_IMG', 'GRAVATAR_CDN', 'DEFAULT_GRAVATAR', 'COMMENT_PLACEHOLDER', 'SHOW_ORDER', 'SHOW_DISLIKE', 'DISPLAYED_FIELDS', 'REQUIRED_FIELDS', 'HIDE_ADMIN_CRYPT', 'QQ_API_KEY', 'IMAGE_CDN', 'IMAGE_CDN_URL', 'IMAGE_CDN_TOKEN', 'S3_REGION', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_ENDPOINT', 'S3_FORCE_PATH_STYLE', 'S3_CDN_URL', 'S3_PATH_PREFIX', 'NSFW_API_URL', 'NSFW_THRESHOLD', 'SHOW_EMOTION', 'EMOTION_CDN', 'HIGHLIGHT', 'HIGHLIGHT_THEME', 'HIGHLIGHT_PLUGIN', 'LIGHTBOX', 'SHOW_UA', 'SHOW_REGION', 'AKISMET_KEY', 'QCLOUD_SECRET_ID', 'QCLOUD_SECRET_KEY', 'QCLOUD_CMS_BIZTYPE', 'LIMIT_PER_MINUTE', 'LIMIT_PER_MINUTE_ALL', 'LIMIT_LENGTH', 'FORBIDDEN_WORDS', 'BLOCKED_WORDS', 'NOTIFY_SPAM', 'LLM_API_KEY', 'LLM_API_ENDPOINT', 'LLM_MODEL', 'LLM_SPAM_PROMPT', 'LLM_MAX_RETRIES', 'CAPTCHA_PROVIDER', 'TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET_KEY', 'GEETEST_CAPTCHA_ID', 'GEETEST_CAPTCHA_KEY', 'CAP_API_ENDPOINT', 'CAP_SECRET_KEY', 'PUSHOO_CHANNEL', 'PUSHOO_TOKEN', 'SC_MAIL_NOTIFY', 'SENDER_EMAIL', 'SENDER_NAME', 'SMTP_SERVICE', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'MAIL_SUBJECT', 'MAIL_TEMPLATE', 'MAIL_SUBJECT_ADMIN', 'MAIL_TEMPLATE_ADMIN'];
  const GROUPS = ['COMMON', 'PLUGIN', 'PRIVACY', 'SPAM', 'CAPTCHA', 'IM', 'MAIL'];
  const FIELDS = ['id', 'url', 'nick', 'mail', 'mailMd5', 'link', 'ua', 'ip', 'ipRegion', 'os', 'browser', 'avatar', 'gravatar', 'created', 'updated', 'content', 'isSpam', 'top', 'like', 'dislike', 'pid', 'rid'];
  const EVENTS = ['GET_CONFIG', 'GET_PASSWORD_STATUS', 'SET_PASSWORD', 'GET_FUNC_VERSION', 'COMMENT_GET', 'COMMENT_SUBMIT', 'COMMENT_LIKE', 'GET_COMMENTS_COUNT', 'GET_RECENT_COMMENTS', 'UPLOAD_IMAGE', 'GET_QQ_NICK', 'COMMENT_GET_FOR_ADMIN', 'COMMENT_SET_FOR_ADMIN', 'COMMENT_DELETE_FOR_ADMIN', 'COMMENT_EXPORT_FOR_ADMIN', 'COMMENT_IMPORT_FOR_ADMIN', 'GET_CONFIG_FOR_ADMIN', 'SET_CONFIG', 'COMMENT_DELETE_FOR_USER'];
  const NODES = [
    ['管理面板 .tk-admin', '.tk-admin'], ['标签栏 .tk-tab', '.tk-tab'],
    ['评论列表 .tk-admin-comment-list', '.tk-admin-comment-list'], ['评论行 .tk-admin-comment-item', '.tk-admin-comment-item'],
    ['评论元信息 .tk-admin-comment-meta', '.tk-admin-comment-meta'],
    ['筛选-关键词 .tk-admin-comment-filter-keyword', '.tk-admin-comment-filter-keyword'],
    ['筛选-类型 .tk-admin-comment-filter-type', '.tk-admin-comment-filter-type'],
    ['行操作组 .tk-admin-actions', '.tk-admin-actions'],
    ['配置容器 .tk-admin-config-groups', '.tk-admin-config-groups'], ['配置分组 .tk-admin-config-group', '.tk-admin-config-group'],
    ['配置行 .tk-admin-config-item', '.tk-admin-config-item'], ['配置输入 .tk-admin-config-input', '.tk-admin-config-input'],
    ['配置保存区 .tk-admin-config-actions', '.tk-admin-config-actions'], ['邮件测试 .tk-admin-config-email-test', '.tk-admin-config-email-test'],
    ['导入块 .tk-admin-import', '.tk-admin-import'], ['导入文件框 input[type=file]', '.tk-admin-import input[type=file]'],
    ['导出块 .tk-admin-export', '.tk-admin-export'], ['关闭按钮 .tk-admin-close', '.tk-admin-close'],
  ];
  /* 原版特征：产物页里被重写过的东西，这里检查「是否还是原生形态」 */
  const NATIVE = [
    ['遮罩容器 .tk-admin-container', '.tk-admin-container'],
    ['版本/警告条 .tk-admin-warn', '.tk-admin-warn'],
    ['配置分组滚动区 .tk-admin-config-groups', '.tk-admin-config-groups'],
    ['配置项标题 .tk-admin-config-title', '.tk-admin-config-title'],
    ['配置项说明 .tk-admin-config-desc', '.tk-admin-config-desc'],
    ['安全告警 .tk-admin-security-alert-message', '.tk-admin-security-alert-message'],
  ];
  /* 判定「这页是否已被自定义主题改造」——被改造过就不是干净基线 */
  const PATCHED = [['自定义下拉 .custom-select', '.custom-select'], ['自定义开关 .ios-toggle', '.ios-toggle'], ['概览卡片 .config-card', '.config-card'], ['详情弹层 .detail-overlay', '.detail-overlay'], ['侧栏 .sidebar', '.sidebar']];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const tx = (el, n = 26) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, n) : '');

  const root = $('#twikoo .tk-admin-container') || $('#twikoo') || document;
  if (!root.querySelector('.tk-admin')) {
    const msg = '未检测到管理面板：请先登录并打开 Twikoo 后台（.tk-admin 不存在），或等 800ms 后重跑';
    console.warn('B · 原版检查：' + msg);
    return { 脚本: 'B-原版', 错误: msg };
  }

  const vd = (() => {
    const o = { settings: null, comments: null };
    const seen = new Set();
    const scan = (v, d) => {
      if (!v || typeof v !== 'object' || d > 12 || seen.has(v)) return;
      seen.add(v);
      if (!o.settings && Array.isArray(v.settings)) o.settings = v.settings;
      if (!o.comments && Array.isArray(v.comments) && v.comments.length) o.comments = v.comments;
      (v.$children || []).forEach(c => scan(c, d + 1));
    };
    $$('#twikoo, .twikoo').forEach(el => { if (el.__vue__) scan(el.__vue__, 0); });
    return o;
  })();

  const 功能 = NODES.map(([名, sel]) => { const h = $$(sel, root); return { 项: 名, 存在: h.length > 0, 数量: h.length }; });
  const 原版特征 = NATIVE.map(([名, sel]) => { const h = $$(sel, root); return { 项: 名, 存在: h.length > 0, 数量: h.length }; });
  const 已被改造 = PATCHED.filter(([, sel]) => $(sel)).map(([名]) => 名);

  const cfgVue = vd.settings ? vd.settings.flatMap(g => (g.items || []).map(it => ({
    键: it.key, 组: g.name, 说明: String(it.desc || '').slice(0, 30),
    值: it.value == null ? '' : String(it.value), 选项: !!it.options,
  }))) : [];
  const cfgDom = $$('.tk-admin-config-item', root).map(it => ({
    键: '', 组: '', 说明: tx($('.tk-admin-config-title', it)),
    值: ($('input, textarea', it) || {}).value || '', 选项: !!$('select', it),
  }));
  const cfgNow = cfgVue.length ? cfgVue : cfgDom;
  const keys = new Set(cfgNow.map(c => c.键).filter(Boolean));
  const 配置 = CFG.map(k => {
    const it = cfgNow.find(c => c.键 === k);
    return { 键: k, 存在: cfgVue.length ? keys.has(k) : null, 组: it ? it.组 : '', 值: it ? String(it.值).slice(0, 24) : '' };
  });
  const 多出 = cfgVue.length ? cfgNow.filter(c => c.键 && !CFG.includes(c.键)).map(c => c.键) : [];

  const c0 = vd.comments && vd.comments[0];
  const 字段 = FIELDS.map(f => ({
    字段: f, 存在: c0 ? Object.prototype.hasOwnProperty.call(c0, f) : null,
    样例: c0 && c0[f] != null ? String(c0[f]).slice(0, 18) : '',
  }));

  const enginUrl = $$('script').map(s => s.src).filter(u => /twikoo/i.test(u))[0]
    || performance.getEntriesByType('resource').map(e => e.name).filter(n => /twikoo.*\.js/i.test(n))[0] || '';
  let engin = '';
  try { if (enginUrl) engin = await (await fetch(enginUrl, { cache: 'force-cache' })).text(); } catch (e) { /* 跨域或离线 */ }
  const ver = (enginUrl.match(/(\d+\.\d+\.\d+)/) || engin.match(/version:"(\d+\.\d+\.\d+)"/) || [])[1] || '';
  const 接口 = EVENTS.map(ev => ({ 事件: ev, 存在: engin ? engin.includes('"' + ev + '"') : null }));

  /* 原版 CSS 基线：配置行应为 30% / 70% 两列，被改写则说明有外部样式介入 */
  const ci = $('.tk-admin-config-item', root);
  const cols = ci ? getComputedStyle(ci).gridTemplateColumns : '';
  const ratio = ci ? (() => {
    const r = ci.getBoundingClientRect(), w = r.width || 1;
    const first = parseFloat(cols) || 0;
    return Math.round(first / w * 100) + '%';
  })() : '';

  const 异常 = [];
  const miss = 功能.filter(f => !f.存在).map(f => f.项);
  if (miss.length) 异常.push({ 级别: '中', 项: '该 tab 下节点缺失', 说明: miss.join('；') + '（切 tab 后重跑，或版本差异）' });
  if (已被改造.length) 异常.push({ 级别: '高', 项: '此页不是干净原版', 说明: '检测到自定义类：' + 已被改造.join(',') + ' → 对比基线已被污染，换一个未改造的页面采集' });
  if (cfgVue.length && cfgNow.length !== CFG.length) 异常.push({ 级别: '中', 项: '配置项数量不符', 说明: '实际 ' + cfgNow.length + ' / 契约 ' + CFG.length });
  if (多出.length) 异常.push({ 级别: '中', 项: '契约外配置键', 说明: 多出.join(',') });
  if (!cfgVue.length) 异常.push({ 级别: '提示', 项: '未取到 Vue settings', 说明: '退回 DOM（' + cfgDom.length + ' 行），配置键无法 key 级核对' });
  if (!engin) 异常.push({ 级别: '提示', 项: '引擎源码不可读', 说明: (enginUrl || '未发现 twikoo.min.js') + ' → 接口存在性标记为 null' });
  if (engin && 接口.some(e => !e.存在)) 异常.push({ 级别: '高', 项: '引擎缺接口', 说明: 接口.filter(e => !e.存在).map(e => e.事件).join(',') });
  if (ci && 原版特征[3].存在 && cols && Math.abs(parseFloat(cols) / (ci.getBoundingClientRect().width || 1) - 0.3) > 0.06)
    异常.push({ 级别: '提示', 项: '配置列宽偏离原版', 说明: '首列 ' + ratio + '，原版 30% → 有外部样式覆盖' });
  const warn = $('.tk-admin-warn', root);
  if (warn) 异常.push({ 级别: '提示', 项: '面板警告条', 说明: tx(warn, 70) });

  const 结果 = {
    脚本: 'B-原版', 时间: new Date().toISOString(), 地址: location.href,
    环境: { 引擎版本: ver, 引擎地址: enginUrl, 主题: document.documentElement.dataset.theme || '', 视口: innerWidth + 'x' + innerHeight, 配置列宽: cols, 首列占比: ratio },
    壳层: [], 功能, 原版特征, 已被改造,
    配置_汇总: { 来源: cfgVue.length ? 'Vue settings（key 级）' : 'DOM（仅计数）', 实际: cfgNow.length, 契约: CFG.length, 分组数: $$('.tk-admin-config-group', root).length, 分组契约: GROUPS.length, 多出 },
    配置, 字段_来源: c0 ? '评论对象 keys' : '未取到（存在=null）', 字段, 接口, 异常,
    摘要: { 检测项: 功能.length + 原版特征.length + 配置.length + 字段.length + 接口.length, 缺失: miss.length + 接口.filter(e => e.存在 === false).length, 异常: 异常.length },
  };

  window.__CM_CHECK__ = 结果;
  window.__cmSave = n => { const b = new Blob([JSON.stringify(结果, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n || 'check-B-原版.json'; a.click(); return a.download; };
  window.__cmCompare = other => {
    const A = 结果, B = typeof other === 'string' ? JSON.parse(other) : other;
    const key = { 功能: '项', 配置: '键', 字段: '字段', 接口: '事件' }, rows = [];
    for (const sec in key) {
      const k = key[sec], a = A[sec] || [], b = B[sec] || [];
      if (!a.length || !b.length) continue;
      a.forEach(x => { const y = b.find(z => z[k] === x[k]); if (!y) rows.push({ 区: sec, 项: x[k], 本页: x.存在, 另一份: '缺' }); else if (y.存在 !== x.存在) rows.push({ 区: sec, 项: x[k], 本页: x.存在, 另一份: y.存在 }); });
      b.forEach(y => { if (!a.some(x => x[k] === y[k])) rows.push({ 区: sec, 项: y[k], 本页: '缺', 另一份: y.存在 }); });
    }
    console.table(rows);
    return rows.length ? rows : '两份结果一致';
  };

  const json = JSON.stringify(结果, null, 2);
  try { copy(json); } catch (e) { /* 页面无 copy，用 __cmSave() */ }

  console.group('%c B · 原版 Twikoo 检查 ', 'background:#2f6f4f;color:#fff;padding:2px 6px;border-radius:3px');
  console.log('引擎 ' + (ver || '?') + ' ｜ 配置 ' + cfgNow.length + '/' + CFG.length + ' ｜ 分组 ' + $$('.tk-admin-config-group', root).length + '/' + GROUPS.length + ' ｜ 缺失 ' + 结果.摘要.缺失 + ' ｜ 异常 ' + 结果.异常.length);
  console.table(功能); console.table(原版特征);
  console.table(配置.filter(c => c.存在 === false).map(c => ({ 缺配置键: c.键 })));
  console.table(字段.filter(f => f.存在 === false).map(f => ({ 缺字段: f.字段 })));
  console.table(接口); console.table(异常);
  console.log('JSON → window.__CM_CHECK__ ｜ 下载 → __cmSave() ｜ 对比 → __cmCompare(另一份JSON)');
  console.groupEnd();
  return 结果.摘要;
})()
