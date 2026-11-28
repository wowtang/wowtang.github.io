# 评论管理后台 · 全量 UI 重构方案（v3.0）

> 目标文件：`output/comment-management/index.html`（单文件应用，无构建）  
> 旧版备份：`output/comment-management/index-v2.0.html`（原样保留，可随时回滚）  
> 本文档分两部分：**① 只读采集脚本**（先跑，拿到真实数据）→ **② 重构方案**（基于采集结果执行）。

---

## 0. 先明确三件事

**0.1 上一轮已完成的边界**

上一轮做的是「视觉层」：把 Linear 令牌换成 Claude 令牌（色彩 / 字体 / 间距 / 圆角 / 阴影 / 交互态），DOM 结构与功能零改动。这属于本次全量重构的**第 4 层（样式规范）中的一小步**，不是重构本身。因此本轮从「采集」重新开始，视觉层成果作为基线保留。

**0.2 为什么必须先采集**

这个页面有 **三类 DOM 来源**，仅看源码无法判断真实结构：

| 来源         | 生成时机          | 例子                                                                | 源码里能看到吗             |
| ---------- | ------------- | ----------------------------------------------------------------- | ------------------- |
| 壳层（自建）     | 静态            | `.sidebar` / `.topbar` / `.custom-login` / `#detailOverlay`       | 能，DOM 段 6250–6463 行 |
| Twikoo 运行时 | 登录后 + 切 tab 时 | `.tk-admin-comment-item` / `.tk-admin-config-item` / `.el-switch` | **不能**，只有选择器        |
| 脏数据        | 保存网页时带进来的     | `.trae-browser-inspect-*`                                         | 能，但是僵尸代码            |

不改 Twikoo 源码，就意味着**组件结构只能通过选择器"接管"，不能通过改标记"重排"**。这条约束决定了方案的形状，必须以采集到的真实层级为准。

**0.3 关于「只读」的边界说明**

下面 12 条脚本：不修改 DOM 属性、不写 localStorage、不触发点击、不发业务请求。两处例外已在对应条目注明：

- **A8** 会对 `location.href` 发一次 `fetch` 取自身 HTML 源码做静态扫描（读自己的页面，无副作用）；
- **A10** 需要你在 DevTools 设备模拟里手动改宽度，脚本本身只读当前视口。

---

## 1. 采集脚本（登录后，在浏览器控制台逐条执行）

> 前提：先登录、切到要采集的页面（评论管理 / 配置中心 / 数据导入 / 数据导出 / 配置概览），再跑对应脚本。Twikoo 是异步渲染，**每次切页后至少等 800ms** 再执行。

### 1.0 一次性总脚本（推荐，替代 A1–A12）

**文件**：`output/comment-management/ui-audit-all.js`（单段 IIFE，299 行）

把文件全文粘进控制台回车即可，一次跑完 12 项采集。每个视图各跑一次，共 6–7 次：

| 视图 | 触发方式 |
| --- | --- |
| 评论管理 | 登录后默认页 |
| 配置中心 | 左侧「配置中心」 |
| 数据导入 / 数据导出 | 左侧对应项 |
| 配置概览 | 左侧「配置概览」（6 张卡片页） |
| 详情弹窗 | 点开任一评论的「详情」，弹层保持打开再跑 |
| 无障碍深色 | 右上角切深色后，以上各页各跑一次 |

跑完可用两种方式取数据：

```js
__auditSave()                    // 直接下载 audit-<视图>-<宽度>.json
copy(JSON.stringify(__UI_AUDIT__))   // 或手动复制
```

**输出结构**（`window.__UI_AUDIT__`）：

`环境` · `计数`（13 项节点数）· `导航`（13 项 + Twikoo 4 个 tab）· `结构树`（≤700 行，自动折叠无名单子包装）· `类名`（归属五分类 + 僵尸类）· `令牌`（**只统计自有 58 个**，第三方 1392 个变量单独计数）· `裸值`（裸色值 + 非 4 倍数尺寸）· `状态`（控件状态矩阵 + 未见状态）· `事件`（源码静态扫描）· `盒模型`（骨架 5 块 + 溢出清单）· `响应式`（当前视口 9 项实测）· `对比度`（按「类+字号+前景」聚合，含 alpha 合成）· `诊断`（把数字翻成结论，带 高/中/低/提示 分级）

**已实测的基线（登录页 / 1424×865 / dark）**：令牌 58 个自有（2 个闲置）、裸色值 7 处、非 4 倍数尺寸 56 处、僵尸类 8 个、对比度 2 组不达标（最低 3.79:1 `.nav-group-label`）、3 个可聚焦元素无名称。

**三条已修的实现坑**（写这类脚本必踩，A1–A12 里已同步修正）：

1. `CSSStyleDeclaration` 在部分环境不可 `for...of` 遍历 → 必须 `style.item(i)`；
2. Chrome 里普通 `CSSStyleRule` 也带 `cssRules`（空列表但真值）→ 判断必须加 `.length`，否则每条规则都会被当"有子规则"跳过，扫出 0 结果；
3. `rgba()` 半透明背景不能直接算对比度，必须逐层 alpha 合成到不透明底，否则会报 1:1 假告警。

---

### 汇总表

| 编号  | 采集内容                 | 输出形态       | 是否需逐页重复    |
| --- | -------------------- | ---------- | ---------- |
| A1  | 运行态与环境快照             | 对象 + 计数表   | 否（一次）      |
| A2  | 视图 / 导航清单            | 表格         | 否（一次）      |
| A3  | DOM 层级大纲树            | 表格（可导出）    | **是**，每页一次 |
| A4  | 类名用量与归属              | 表格（可导出）    | 否（合并各页）    |
| A5  | 设计令牌审计（定义 / 使用 / 闲置） | 表格         | 否          |
| A6  | 裸色值与硬编码尺寸扫描          | 表格         | 否          |
| A7  | 组件状态矩阵               | 表格         | **是**，每页一次 |
| A8  | 事件绑定盘点（源码扫描）         | 表格         | 否          |
| A9  | 盒模型 / 溢出审计           | 表格         | **是**，每页一次 |
| A10 | 响应式探针（7 档宽度）         | 对象         | **是**，每档每页 |
| A11 | 对比度与可达性              | 表格         | **是**，每页一次 |
| A12 | 一键汇总导出               | JSON → 剪贴板 | 在每页跑完后执行   |

---

### A1 · 运行态与环境快照

```js
(() => {
  const out = {
    url: location.href,
    title: document.title,
    viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
    theme: document.documentElement.dataset.theme,
    themePref: document.documentElement.dataset.themePref,
    savedTheme: localStorage.getItem('liushen-theme'),
    bodyClass: document.body.className,
    counts: {
      'tk-admin 容器': document.querySelectorAll('#twikoo .tk-admin').length,
      '评论行': document.querySelectorAll('#twikoo .tk-admin-comment-item').length,
      '配置行': document.querySelectorAll('#twikoo .tk-admin-config-item').length,
      '配置分组': document.querySelectorAll('#twikoo .tk-admin-config-group').length,
      'Element 组件节点': document.querySelectorAll('[class*="el-"]').length,
      'FontAwesome 图标': document.querySelectorAll('i[class*="fa-"]').length,
      '内联 style': document.querySelectorAll('[style]').length,
    },
    css: {
      styleSheets: document.styleSheets.length,
      crossOrigin: [...document.styleSheets].filter(s => { try { return !s.cssRules } catch { return true } }).length,
      rules: [...document.styleSheets].reduce((n, s) => { try { return n + s.cssRules.length } catch { return n } }, 0),
    }
  };
  console.table(out.counts);
  return out;
})()
```

**预期输出**：`counts` 里应看到评论行 / 配置行随当前页面变化（评论页 > 0，配置页评论行为 0）；`crossOrigin` ≥ 1（FontAwesome 的 CDN 样式表跨域，`cssRules` 读不到），`rules` 约为数千条。

**注意事项**：

- 若 `评论行 = 0` 而你在评论页 → Twikoo 还没渲染完，等 1s 重跑；仍未出说明登录态失效。
- `rules` 只统计同源样式表，**不含 CDN 表**，所以它小于真实总规则数，别用它做性能结论。

---

### A2 · 视图 / 导航清单

```js
(() => {
  const rows = [...document.querySelectorAll('.nav-item, .nav-sub-item')].map(el => ({
    文本: (el.querySelector('span')?.textContent || el.textContent).trim(),
    tab: el.dataset.tab || '',
    config: el.dataset.config || '',
    action: el.dataset.action || '',
    激活: el.classList.contains('active') ? 'Y' : '',
    badge: el.querySelector('.badge')?.textContent.trim() || '',
    禁用: getComputedStyle(el).pointerEvents === 'none' ? 'Y' : '',
    高度: Math.round(el.getBoundingClientRect().height),
  }));
  const twikooTabs = [...document.querySelectorAll('#twikoo .tk-tab')].map((t, i) => ({
    idx: i, 文本: t.textContent.trim(), 激活: t.classList.contains('tk-active') ? 'Y' : ''
  }));
  console.table(rows); console.table(twikooTabs);
  return { nav: rows.length, twikooTabs: twikooTabs.length };
})()
```

**预期输出**：`nav` = 13（3 个一级 + 6 个二级 + 4 个系统入口），`twikooTabs` = 4（顺序固定：评论 / 配置 / 导入 / 导出，与 `TAB_META` 的 idx 0–3 对应）。

**注意事项**：

- `twikooTabs = 0` 说明 Twikoo 面板未挂载，脚本此时拿不到真实视图结构。
- **不要为了采集去点击 nav**——点击是状态变更。要看某一页，手动切过去再跑 A3/A7/A9。

---

### A3 · DOM 层级大纲树（逐页执行）

```js
(() => {
  const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT']);
  const MAXD = 10;
  const walk = (el, d, path) => {
    if (d > MAXD) return [];
    const cls = [...el.classList];
    const row = {
      d,
      路径: path,
      标签: el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''),
      类: cls.slice(0, 4).join(' '),
      role: el.getAttribute('role') || '',
      关键属性: ['data-depth', 'data-config', 'data-tab', 'aria-label', 'aria-current', 'type']
        .filter(a => el.hasAttribute(a)).map(a => a + '=' + el.getAttribute(a)).join(' '),
      文本: el.children.length === 0 ? (el.textContent || '').trim().slice(0, 22) : '',
      宽x高: (r => Math.round(r.width) + 'x' + Math.round(r.height))(el.getBoundingClientRect()),
      子: el.children.length,
    };
    const rows = [row];
    let i = 0;
    for (const c of el.children) {
      if (SKIP.has(c.tagName)) continue;
      rows.push(...walk(c, d + 1, path + '/' + (++i)));
    }
    return rows;
  };
  const root = document.querySelector('#twikoo') || document.querySelector('.app-layout');
  const rows = walk(root, 0, '0');
  console.table(rows);
  copy(JSON.stringify(rows));
  return rows.length;
})()
```

**预期输出**：评论页约 200–500 行（每条评论占 4–6 层 × 每页 10 条）；配置页约 300–800 行。同时**表格已复制到剪贴板**（贴进表格软件即可比对两版差异）。

**注意事项**：

- `copy()` 只在 DevTools 控制台可用（页面内 `copy` 未定义），这是唯一依赖 DevTools 的点。
- 深树会让 `console.table` 折叠——表格只是预览，以剪贴板 JSON 为准。
- 配置页有 `<details open/closed>` 两种状态，**折叠的分组内 DOM 仍然存在但高度为 0**，所以 `宽x高` 会显示 `0x0`，这是正常的。
- 该脚本只读：不改属性、不展开 `<details>`（若要采集折叠组内部，需手动点开后再跑一次）。

---

### A4 · 类名用量与归属

```js
(() => {
  const map = new Map();
  document.querySelectorAll('*').forEach(el => {
    for (const c of el.classList) map.set(c, (map.get(c) || 0) + 1);
  });
  const owner = c =>
    c.startsWith('tk-') ? 'Twikoo' :
    c.startsWith('el-') ? 'ElementUI' :
    c.startsWith('fa-') ? 'FontAwesome' :
    c.startsWith('trae-') ? '残留(应删)' : '自建';
  const rows = [...map].map(([c, n]) => ({ 类名: c, 用量: n, 归属: owner(c) }))
    .sort((a, b) => b.用量 - a.用量);
  console.table(rows.slice(0, 80));
  copy(JSON.stringify(rows));
  const stat = rows.reduce((o, r) => (o[r.归属] = (o[r.归属] || 0) + 1, o), {});
  console.table(stat);
  return { 类名总数: rows.length, 归属分布: stat };
})()
```

**预期输出**：类名总数 200–350；归属分布大致 `自建 ~55 / Twikoo ~60 / ElementUI ~80 / FontAwesome ~20 / 残留 0–40`。`自建` 里用量最高的应是 `nav-item`、`el-button`、`tk-admin-comment-item` 这一类容器类。

**注意事项**：

- 这个统计**只反映当前页**。要拿到全站类名全集，必须在每个页面各跑一次再合并（脚本已把结果 `copy` 到剪贴板）。
- ElementUI 的类名会大量重复（`el-input__inner` 一页能出现几十次），用量高不代表重要——判断重要性看「是否需要接管样式」，不看次数。
- `残留(应删)` 里出现类名即为僵尸代码证据，记下来进第 9 节删除清单。

---

### A5 · 设计令牌审计（定义 / 使用 / 闲置）

```js
(() => {
  const rootStyle = getComputedStyle(document.documentElement);
  const defined = {};
  for (const name of rootStyle) {
    if (name.startsWith('--')) defined[name] = rootStyle.getPropertyValue(name).trim();
  }
  const usage = {};
  const scan = rules => {
    for (const r of rules) {
      const t = r.cssText || '';
      for (const m of t.matchAll(/var\(\s*(--[\w-]+)/g)) usage[m[1]] = (usage[m[1]] || 0) + 1;
      // CSSStyleRule 也有 cssRules（空列表），必须按 length 判断
      if (r.cssRules && r.cssRules.length) scan(r.cssRules);
    }
  };
  for (const s of document.styleSheets) {
    let rs; try { rs = s.cssRules } catch { continue }
    scan(rs);
  }
  const rows = Object.entries(defined).map(([k, v]) => ({
    令牌: k, 值: v.slice(0, 28), 引用次数: usage[k] || 0,
    状态: (usage[k] || 0) === 0 ? '闲置' : '在用'
  })).sort((a, b) => a.引用次数 - b.引用次数);
  console.table(rows);
  return { 已定义: rows.length, 闲置: rows.filter(r => r.状态 === '闲置').map(r => r.令牌) };
})()
```

**预期输出**：`已定义` 约 45–50 个（含两套主题各自覆盖的同名变量、`--vscode-*` 这类残留注入变量）；`闲置` 会暴露 3–8 个只定义不引用的令牌——这些是重构时可合并的冗余语义。

**注意事项**：

- `getComputedStyle(el)` 的枚举**只列出该元素上声明或继承的自定义属性**；`[data-theme="dark"]` 下的覆盖值在这里读不到。想审计深色值，先把 `data-theme` 切到 dark 再跑一次（切主题是状态变更，属于你的操作，脚本本身没改）。
- 跨域样式表读不到 → 扫描会跳过；`--vscode-*` 一类的闲置变量来自残留注入，不是我们的 token。
- 引用计数包含第三方样式表里的 `var(--el-*)` 等，故 ElementUI 变量也会出现在列表里，看归属再判断。

---

### A6 · 裸色值与硬编码尺寸扫描

```js
(() => {
  const color = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i;
  const size = /(^|\s)(\d{2,4})px/;
  const hits = [];
  const walk = (rules, href) => {
    for (const r of rules) {
      if (r.selectorText && r.style) {
        for (let i = 0; i < r.style.length; i++) {
          const p = r.style.item(i);
          const v = r.style.getPropertyValue(p);
          if (color.test(v)) hits.push({ 来源: href, 选择器: r.selectorText.slice(0, 52), 属性: p, 值: v.slice(0, 34), 类型: '色值' });
          else if (size.test(v) && /^(width|height|padding|margin|gap|font-size|border-radius)/.test(p))
            hits.push({ 来源: href, 选择器: r.selectorText.slice(0, 52), 属性: p, 值: v.slice(0, 34), 类型: '尺寸' });
        }
      }
      if (r.cssRules && r.cssRules.length) walk(r.cssRules, href);
    }
  };
  for (const s of document.styleSheets) {
    let rs; try { rs = s.cssRules } catch { continue }
    walk(rs, (s.href || 'inline').split('/').pop());
  }
  const own = hits.filter(h => h.来源 === 'inline' && !/^\.el-|^#twikoo \.el-/.test(h.选择器));
  console.table(own.slice(0, 120));
  return { 自有裸值: own.length, 全部命中: hits.length };
})()
```

**预期输出**：`自有裸值` 应在 **0–8** 之间（重构目标是 0）。当前基线里可能残留的是 `.ios-toggle-thumb` 的白点 `#ffffff`、阴影 `rgba(28,25,20,…)`（后者属于阴影令牌，允许）。

**注意事项**：

- 这条**只扫 CSSOM**，扫不到内联 `style="..."`（A1 的 `内联 style` 计数会告诉你还有多少内联样式）。
- `尺寸` 类命中会很吵（`32px`、`56px` 到处都是）。它真正要抓的是**不该出现的数**：`border-radius: 6px/10px` 混用、`padding: 13px 17px` 这类非 4 的倍数。看命中时只挑非 4 倍数的值。
- 跨域表跳过，所以 FontAwesome 的裸值不会被误报。

---

### A7 · 组件状态矩阵（逐页执行）

```js
(() => {
  const stateRe = /(^|-)(active|open|selected|is-checked|checked|disabled|show|copied|expanded|on|is-reverse|hidden|loading|hover)($|-)/;
  const sel = 'button,[role="button"],input,select,textarea,.nav-item,.nav-sub-item,.config-card,.custom-select-input,.custom-select-option,.ios-toggle,.el-switch,.el-button,.tk-admin-comment-item';
  const rows = [...document.querySelectorAll(sel)].map(el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return {
      标签: el.tagName.toLowerCase(),
      type: el.type || '',
      文本: (el.innerText || el.value || el.getAttribute('placeholder') || '').trim().slice(0, 16),
      状态类: [...el.classList].filter(c => stateRe.test(c)).join('.') || '—',
      disabled: el.disabled ?? '',
      aria: el.getAttribute('aria-label') || el.getAttribute('aria-current') || '',
      尺寸: Math.round(r.width) + 'x' + Math.round(r.height),
      圆角: cs.borderRadius,
      光标: cs.cursor,
    };
  });
  console.table(rows);
  copy(JSON.stringify(rows));
  // 状态覆盖度：哪些状态类在真实 DOM 里从未出现过
  const seen = new Set(rows.flatMap(r => r.状态类.split('.')));
  console.log('从未出现的状态:', ['active','open','selected','is-checked','disabled','show','copied','is-reverse']
    .filter(s => !seen.has(s)).join(', ') || '无');
  return rows.length;
})()
```


**预期输出**：评论页 40–80 行（含每行的 4 个操作按钮），配置页 60–120 行。关键的「状态覆盖度」日志会告诉你**哪些视觉状态在真实页面里根本触发不到**——这正是「样式写了但没验证」的地方。

**注意事项**：

- 采样的是**当前瞬间**的 DOM。`hover` / `focus` / `is-reverse` 等瞬态在静态快照里基本抓不到，必须配合手动悬停再跑（或直接用 DevTools 的 `:hov` 强制状态）。
- `disabled` 对 `<div role=button>` 返回 `undefined`（显示为空），这类「伪禁用」靠 `pointer-events:none` 实现，靠 `光标` 列判断。
- 别在循环里对每个元素 `getComputedStyle` 太多次——上面的写法每个元素只取一次，几百个节点几毫秒内跑完；若页面评论数上千，先翻页再采。

---

### A8 · 事件绑定盘点（源码静态扫描，只读）

```js
(async () => {
  const html = await (await fetch(location.href, { cache: 'no-store' })).text();
  const evt = {};
  for (const m of html.matchAll(/addEventListener\(\s*['"]([\w:-]+)['"]/g)) evt[m[1]] = (evt[m[1]] || 0) + 1;
  const handlers = [...html.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m => m[1]);
  const inline = [...document.querySelectorAll('*')]
    .filter(el => el.getAttributeNames().some(a => /^on/.test(a)))
    .map(el => ({ 标签: el.tagName.toLowerCase(), id: el.id, 事件: el.getAttributeNames().filter(a => /^on/.test(a)).join(',') }));
  console.table(Object.entries(evt).map(([k, v]) => ({ 事件: k, 次数: v })));
  console.table(inline);
  console.log('函数总数:', handlers.length, '｜ 源码字节:', html.length);
  return { 事件类型: Object.keys(evt).length, 内联绑定: inline.length, 函数总数: handlers.length };
})()
```

**预期输出**：事件类型 5–8 种（`click` 为主，含 `DOMContentLoaded` / `resize` / `keydown` / `change` / `input`）；内联绑定 1–2 处（`topbar` 里那个返回博客的 `onclick`）；函数总数约 60（与源码 `function xxx` 数量一致）。

**注意事项**：

- **必须通过 http(s) 打开**。`file://` 下 `fetch(location.href)` 会被 CORS 拦住，直接抛错——本地预览请用 `python -m http.server`。
- 拿到的是**源码里的静态声明**，不是运行时真实监听器。想知道运行时真实绑定，只能在 DevTools 里用 `getEventListeners(el)`——它**不是网页 API**，只在 DevTools 控制台存在，且拿不到匿名闭包。
- 这条不修改任何东西，但会因为 `cache:'no-store'` 产生一次网络请求（重新下载自身 HTML，约 400 KB）。

---

### A9 · 盒模型 / 溢出审计（逐页执行）

```js
(() => {
  const rows = [...document.querySelectorAll('.content-scroll *, .sidebar *')]
    .filter(el => el.getBoundingClientRect().width > 0)
    .map(el => {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      const overX = el.scrollWidth > el.clientWidth + 1;
      const overY = el.scrollHeight > el.clientHeight + 1;
      if (!overX && !overY) return null;
      return {
        选择器: (el.id ? '#' + el.id : el.tagName.toLowerCase()) + '.' + [...el.classList].slice(0, 3).join('.'),
        宽: Math.round(r.width), 高: Math.round(r.height),
        内容宽: el.scrollWidth, 可视宽: el.clientWidth,
        溢出: (overX ? 'X ' : '') + (overY ? 'Y' : ''),
        overflow: cs.overflowX + '/' + cs.overflowY,
      };
    }).filter(Boolean);
  const rects = [...document.querySelectorAll('.sidebar, .topbar, .content-scroll, .content-inner, .page-head')]
    .map(el => ({
      块: el.className.split(' ')[0],
      宽: Math.round(el.getBoundingClientRect().width),
      padding: getComputedStyle(el).padding,
      gap: getComputedStyle(el).gap,
    }));
  console.table(rects); console.table(rows);
  return { 溢出节点: rows.length };
})()
```

**预期输出**：`rects` 应有 5 行（sidebar 252 / topbar 全宽 / content-scroll 剩余宽 / content-inner ≤ 1060 / page-head）；`溢出节点` 理想为 0，实际可能有 1–3 个（长 URL、长邮箱在 `detail-value` 里撑破）。

**注意事项**：

- 只审计 `.content-scroll` 与 `.sidebar` 子树，避免把 `body` 的 `overflow:hidden` 误判成溢出。
- `scrollWidth > clientWidth` 对 `position:fixed` 的弹层、`overflow:visible` 的装饰线（多级缩进的 `::before`）会误报，看 `overflow` 列区分。
- 评论数多时会返回几千个节点，脚本已用 `filter(Boolean)` 只保留溢出项，性能可接受。

---

### A10 · 响应式探针（7 档宽度，逐档执行）

```js
(() => {
  const pts = [360, 480, 640, 768, 1024, 1280, 1440];
  const matched = pts.filter(w => matchMedia(`(max-width:${w}px)`).matches);
  const $ = s => document.querySelector(s);
  const box = s => { const el = $(s); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { x: Math.round(r.x), w: Math.round(r.width), display: cs.display, position: cs.position }; };
  const probe = {
    视口: innerWidth + 'x' + innerHeight,
    命中的maxWidth断点: matched.length ? matched : '无(>1440)',
    sidebar: box('#sidebar'),
    menuToggle: box('#menuToggle'),
    内容内边距: getComputedStyle($('.content-scroll')).padding,
    内容最大宽: getComputedStyle($('.content-inner')).maxWidth,
    页面级横向溢出: document.documentElement.scrollWidth - innerWidth,
    配置行栅格: (() => { const g = $('#twikoo .tk-admin-config-item'); return g ? getComputedStyle(g).gridTemplateColumns : '—'; })(),
    评论行缩进: (() => { const d1 = $('#twikoo .tk-admin-comment-item[data-depth="1"]'); return d1 ? getComputedStyle(d1).marginLeft : '—'; })(),
    筛选栏换行: (() => { const f = $('#twikoo .tk-admin-comment-filter'); return f ? Math.round(f.getBoundingClientRect().height) + 'px' : '—'; })(),
  };
  console.log(JSON.stringify(probe, null, 2));
  return probe;
})()
```

**预期输出**：逐档记录后应得到一张表，规律是——`≥1025px`：sidebar `position:static`、menuToggle `display:none`、配置行 4 列；`≤768px`：sidebar `position:fixed` 且 `x=-252`（移出屏幕）、menuToggle `display:flex`、配置行 1 列、页面级横向溢出 = 0。

**注意事项**：

- **纯 CSS/JS 无法程序化改视口**。请用 DevTools 的设备模拟（或手动拖窗口）改宽度后，每档各跑一次；想自动化只能用 CDP 的 `Emulation.setDeviceMetricsOverride`。
- `matchMedia('(max-width:${w}px)')` 返回的是「是否 ≤ w」，所以「命中的最大断点」即当前所处区间。
- 侧栏在移动端是 `transform: translateX(-100%)`，`getBoundingClientRect().x` 会是负值——**这是预期行为，不是 bug**，别当溢出处理。
- 评论数不足时 `data-depth="1"` 可能不存在，该字段显示 `—` 属正常。

---

### A11 · 对比度与可达性

```js
(() => {
  const lum = c => {
    const p = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => {
      v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  };
  const bgOf = el => {
    let n = el;
    while (n && n !== document.documentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c;
      n = n.parentElement;
    }
    return 'rgb(255,255,255)';
  };
  const rows = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = w.nextNode())) {
    const txt = t.nodeValue.trim();
    if (!txt) continue;
    const el = t.parentElement;
    if (!el || !el.offsetParent) continue;
    if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
    const cs = getComputedStyle(el);
    const fg = cs.color, bg = bgOf(el);
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
    const large = px >= 24 || (bold && px >= 18.66);
    const need = large ? 3 : 4.5;
    if (ratio < need) rows.push({
      文本: txt.slice(0, 18), 类: el.className.toString().slice(0, 24),
      字号: cs.fontSize, 比值: +ratio.toFixed(2), 要求: need, 前景: fg, 背景: bg
    });
  }
  console.table(rows);
  // 可达性
  const focusable = [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')]
    .filter(el => el.offsetParent);
  console.log('可聚焦元素:', focusable.length,
    '｜无可见文字且无 aria-label:', focusable.filter(el => !(el.innerText || '').trim() && !el.getAttribute('aria-label')).length,
    '｜正 tabindex:', focusable.filter(el => +el.getAttribute('tabindex') > 0).length);
  return { 低对比文本: rows.length };
})()
```

**预期输出**：`低对比文本` 应在 0–5 之间（重构目标是 0）。最容易命中的是 `#autoLoginHint`（11px 提示）、`#twikoo .tk-admin-config-title`（10.5px 变量名）、`.config-card-desc`（11.5px 描述）——这三处需要重新取值。

**注意事项**：

- 背景取的是**最近的不透明 `background-color`**。若祖先用了渐变或图片（如登录页的 `::before` 暖光），算法会看到下层纯色，比值**偏乐观**。
- `::before/::after` 生成的装饰不参与（TreeWalker 只走文本节点）。
- 隐藏元素用 `offsetParent` 过滤，但 `position:fixed` 元素的 `offsetParent` 为 `null` → 弹窗内的文本会被误跳过。要审详情弹窗，先打开弹窗（`.detail-overlay.active`）再跑。

---

### A12 · 一键汇总导出

在每页都跑完 A1/A3/A4/A7/A9/A11 后，用这条把结果拼成一份 JSON 并放进剪贴板：

```js
(() => {
  const pick = fn => { try { return fn() } catch (e) { return 'ERR: ' + e.message } };
  const dump = {
    采集时间: new Date().toISOString(),
    页面: location.pathname,
    主题: document.documentElement.dataset.theme,
    视口: innerWidth + 'x' + innerHeight,
    节点总数: document.querySelectorAll('*').length,
    类名: pick(() => {
      const m = new Map();
      document.querySelectorAll('*').forEach(el => el.classList.forEach(c => m.set(c, (m.get(c) || 0) + 1)));
      return [...m].sort((a, b) => b[1] - a[1]).map(([c, n]) => ({ c, n }));
    }),
    令牌: pick(() => {
      const cs = getComputedStyle(document.documentElement), o = {};
      for (const k of cs) if (k.startsWith('--')) o[k] = cs.getPropertyValue(k).trim();
      return o;
    }),
    结构: pick(() => {
      const rows = [];
      const walk = (el, d) => {
        if (d > 8) return;
        rows.push({ d, t: el.tagName.toLowerCase(), id: el.id, c: [...el.classList].slice(0, 3).join(' ') });
        for (const c of el.children) if (!/^(SCRIPT|STYLE|LINK)$/.test(c.tagName)) walk(c, d + 1);
      };
      walk(document.querySelector('#twikoo') || document.body, 0);
      return rows;
    }),
  };
  const json = JSON.stringify(dump, null, 2);
  copy(json);
  return { 字节: json.length, 提示: '已复制到剪贴板，保存为 audit-' + location.pathname.replace(/\W+/g, '_') + '.json' };
})()
```

**预期输出**：`{ 字节: 80000~250000 }`，剪贴板里是完整 JSON。

**注意事项**：

- `copy()` 是 DevTools 专属，页面里跑会 `ReferenceError`。
- 单个 JSON 上限建议 300 KB 以内；评论页节点多时把 `walk` 的深度从 8 降到 6。
- **每页存一份、文件名带页面标识**，最后横向比对，才能看出「同一组件在不同页面的尺寸/间距不一致」——这是重构最关键的证据。

---

## 2. 现状判定（已实测，可直接作为方案输入）

| 维度      | 实测值                                                              | 结论                                              |         |
| ------- | ---------------------------------------------------------------- | ----------------------------------------------- | ------- |
| 文件形态    | 单文件 `index.html`，410 KB / 8743 行                                 | 无构建、无框架，重构只能在此文件内分层                             |         |
| 自有样式    | 第 1–1569 行（含 `<style>`），**401 条选择器**                             | 规模可控，可整体替换                                      |         |
| 第三方注入样式 | 第 1570–6248 行，**4679 行（占 54%）**，55 个 `<style>` 块，965 条 `.el-` 规则 | 是「页面难维护」的主因，需要分级处置                              |         |
| 僵尸代码    | `.trae-browser-inspect-*` 共 13 行 / 33 KB / 37 个类                 | 保存网页时带进来的，**全量删除**                              |         |
| DOM 结构  | 壳层 214 行（6250–6463）＋ Twikoo 运行时（117 个 `.tk-` 选择器）                | 组件结构一半在源码里、一半在运行时                               |         |
| 脚本      | 第 6464–8743 行，2280 行原生 JS，56 个函数                                 | 无需重写，但需按视图拆分                                    |         |
| 主题      | \`data-theme="light                                              | dark"`+`localStorage['liushen-theme']\` + 按小时默认 | 机制可用，保留 |
| 图标      | Font Awesome 6（CDN，单文件 CSS）＋ 少量 `font-family` 图标（config 分组箭头）    | 图标体系混杂，统一                                       |         |
| 字体      | 系统栈（sans）＋ 等宽栈（变量名）；无 Web 字体                                     | 无性能负担，但缺品牌感                                     |         |

---

## 3. 目标架构：五层

| 层      | 职责                                                                 | 落在哪                             | 允许出现裸值   |
| ------ | ------------------------------------------------------------------ | ------------------------------- | -------- |
| L1 令牌层 | 原始值：色板 / 字阶 / 间距 / 圆角 / 阴影 / 动效 / 断点                               | `:root` + `[data-theme="dark"]` | 是（唯一允许处） |
| L2 语义层 | 把原始值映射成角色：`--text-primary` / `--surface-card` / `--action-primary` | 同上，第二组                          | 否        |
| L3 组件层 | 12 个组件的结构、尺寸档、七种状态                                                 | `cm-*` 命名空间                     | 否        |
| L4 视图层 | 7 个视图的骨架与栅格                                                        | `.view-*` + 现有壳层类               | 否        |
| L5 适配层 | 接管 Twikoo / ElementUI 的运行时 DOM                                     | `#twikoo …` 选择器块，集中一处           | 否        |


**关键约束**：L5 必须**集中成一个独立区块**（现在是散落在 4000 行里），只写「把第三方默认样式改写成我们的组件规格」的规则，并且每条都要能追溯到某个 `cm-*` 组件。

---

## 4. 布局重构

**4.1 骨架（三段式不变，尺寸重定）**

```
┌────────────┬──────────────────────────────────────────┐
│ sidebar    │ topbar  58px  hairline 分隔              │
│ 252px      ├──────────────────────────────────────────┤
│ surface-1  │ content-scroll  padding 32 40            │
│            │   └ content-inner  max-width 1040        │
│            │       ├ page-head   标题 26 / 描述 13     │
│            │       └ workspace  面板 / 行列表          │
└────────────┴──────────────────────────────────────────┘
```

改动点：

- `content-inner` 1080 → **1040**（行长超过 90 字符可读性下降，配置行 4 列也更稳）；
- 内容区左右内边距统一 `32px`（现为 `32/28` 混用）；
- 侧栏 `248 → 252`，与 4px 栅格对齐；
- topbar `56 → 58`，让 36px 的图标按钮上下各留 11px。

**4.2 间距节奏**：只允许 `4 / 8 / 12 / 16 / 20 / 24 / 32 / 40`。当前存在的 `13px / 9px / 14px / 26px / 28px` 全部归并。

**4.3 层级表达（三种，不许再加第四种）**

| 层级 | 表达                                               | 用在哪              |
| -- | ------------------------------------------------ | ---------------- |
| 纸面 | `--canvas`，无边框                                   | 页面底              |
| 面板 | `--surface-1`，`1px hairline`                     | 侧栏、概览卡           |
| 卡片 | `--surface-card`（白），`1px hairline` + `shadow-xs` | 评论面板、配置组、导出入区、弹窗 |

**4.4 栅格**

- 概览页：`repeat(auto-fill, minmax(300px, 1fr))`，间距 12px（保留）；  
  |  |  |  |  |  
  | --- | --- | --- | --- |
- 配置行：`156px | minmax(200px, 1.15fr) | minmax(0, 1fr) | 128px`（已调，需在采集后用真实文本再校一次）；
- 评论行：单列，多级缩进 `32px × depth`（保留）。

---

## 5. 组件结构（12 个）

命名统一 `cm-<块>__<元素>`，与现有 `tk-*` / `el-*` 并行存在（不重命名第三方节点，只挂自己的类或直接接管样式）。

| #  | 组件               | 职责           | 尺寸档                | 状态                                            | 现有承载选择器                                      |
| -- | ---------------- | ------------ | ------------------ | --------------------------------------------- | -------------------------------------------- |
| 1  | `cm-appbar`      | 顶栏 + 面包屑     | 58px               | 滚动阴影                                          | `.topbar` `.breadcrumb`                      |
| 2  | `cm-sidenav`     | 一级/二级导航      | 36/32px            | default·hover·active·disabled                 | `.nav-item` `.nav-sub-item`                  |
| 3  | `cm-btn`         | 按钮           | sm32 / md38 / lg44 | 7 态                                           | `.custom-login-btn` `.el-button` `.icon-btn` |
| 4  | `cm-field`       | 输入 / 文本域     | 38 / auto          | default·hover·focus·invalid·disabled·readonly | `.custom-input` `.el-input__inner`           |
| 5  | `cm-select`      | 单选下拉（可搜索）    | 38                 | closed·open·hover·selected                    | `.custom-select*` `.el-select`               |
| 6  | `cm-multiselect` | 标签多选         | 26                 | off·on·hover                                  | `.custom-multiselect*`                       |
| 7  | `cm-switch`      | 开关           | 44×25              | off·on·focus·disabled                         | `.ios-toggle` `.el-switch`                   |
| 8  | `cm-panel`       | 面板容器         | —                  | flat·raisable                                 | `.tk-admin-comment` `.tk-admin-config-group` |
| 9  | `cm-row`         | 行列表项         | auto               | default·hover·focused·hidden                  | `.tk-admin-comment-item`                     |
| 10 | `cm-badge`       | 徽标 / 级数 / 状态 | 20                 | neutral·accent·ok·warn                        | `.badge` `.tk-level-badge` `.detail-badge`   |
| 11 | `cm-modal`       | 详情弹窗         | 620 max            | closed·open·closing                           | `.detail-*`                                  |
| 12 | `cm-toast`       | 轻提示          | —                  | **当前缺失**                                      | 无（新增，见 7.4）                                  |

---

## 6. 样式规范

**6.1 令牌分两段（L1 原始 / L2 语义）**

```css
/* L1 原始值 —— 全文件唯一允许写裸色的地方 */
--coral-500:#d97757; --coral-600:#b9512c; --coral-700:#9e4423;
--ink-900:#1a1915;  --ink-600:#57544c;  --ink-500:#6f6b61;  --ink-400:#7e796d;
--paper-50:#f6f4ec; --paper-0:#ffffff;  --paper-100:#efece2; --paper-200:#e7e3d5;
--line-100:#e2ddcd; --line-200:#d3ccb7; --line-300:#bcb49c;

/* L2 语义 —— 组件只准用这一组 */
--text-primary:var(--ink-900);  --text-secondary:var(--ink-600);
--text-tertiary:var(--ink-500); --text-placeholder:var(--ink-400);
--surface-canvas:var(--paper-50); --surface-card:var(--paper-0); --surface-sunken:var(--paper-100);
--action-primary:var(--coral-600); --action-primary-hover:var(--coral-700);
--action-soft:rgba(217,119,87,.10);
--line-default:var(--line-100); --line-strong:var(--line-200);
```

**6.2 类型比例**（1.25 倍阶，只用 6 档）

| 档       | 字号/行高       | 用途                     |
| ------- | ----------- | ---------------------- |
| display | 26 / 1.3    | 页面标题（衬线）               |
| h2      | 19 / 1.4    | 弹窗标题、登录标题（衬线）          |
| body    | 13.5 / 1.65 | 正文、评论内容                |
| ui      | 13 / 1.5    | 控件、导航、按钮               |
| caption | 11.5 / 1.6  | 描述、辅助说明                |
| micro   | 10.5 / 1.4  | 变量名、角标（+0.08em 字距，全大写） |

字体：正文/控件走 sans 栈；仅 `display` / `h2` / 品牌名走衬线栈；变量名、IP、时间走等宽栈并 `font-variant-numeric: tabular-nums`。

**6.3 圆角 / 阴影 / 动效**

| 项      | 值                                                                        | 适用                              |
| ------ | ------------------------------------------------------------------------ | ------------------------------- |
| radius | 6 / 8 / 10 / 14 / 18 / full                                              | 角标 / 按钮·输入 / 下拉层 / 面板 / 弹窗 / 药丸 |
| shadow | xs `0 1 2 /.04` · sm `0 1 3 /.06` · md `0 4 14 /.07` · lg `0 16 40 /.12` | 卡片 / hover / 下拉 / 弹窗            |
| motion | `140ms` 状态色 · `220ms` 布局与位移 · `cubic-bezier(.4,0,.2,1)`                  | 全局唯一曲线                          |
| focus  | `0 0 0 3px rgba(217,119,87,.22)` + `border-color: action-primary`        | 所有可聚焦元素                         |

**6.4 对比度底线**：正文 ≥ 4.5:1，大字（≥18.66px bold / ≥24px）≥ 3:1，占位符 ≥ 4.5:1（当前 `--ink-400` 在纸面上为 4.6:1，刚好达标，不要再调浅）。

---

## 7. 交互一致性

**7.1 七态矩阵**（每个可交互组件必须写满）

| 态        | 视觉规则                                           | 触发                           |
| -------- | ---------------------------------------------- | ---------------------------- |
| default  | 面板色 + `line-default` 边框                        | —                            |
| hover    | 边框升 `line-strong` 或底升 `surface-2`              | 鼠标 / `@media (hover:hover)`  |
| active   | `translateY(1px)` + 阴影降档                       | `:active`                    |
| focus    | 珊瑚光环 3px                                       | `:focus-visible`（键盘）         |
| disabled | `opacity .45` + `cursor:not-allowed`，**不移除占位** | `disabled` / `aria-disabled` |
| loading  | 尺寸不变，内容淡出 + spinner                            | 提交中                          |
| error    | 边框 `--danger` + 下方 11.5px 文案                   | 校验失败                         |

**7.2 危险操作**：删除类按钮 hover 变 `--danger`（现为统一的珊瑚色，语义不清）；删除 / 批量操作走 `cm-toast` 二次确认，不用 `confirm()`。

**7.3 键盘可达**：`nav-item` 现在是 `<div>` → 改 `<button>` + `tabindex` 顺序与视觉一致；弹窗内焦点锁定，`Esc` 关闭（现在只支持点遮罩关闭）。

**7.4 补齐缺失的状态**（当前完全没有）

- **空状态**：评论筛选无结果时只有一行文字（`.tk-search-empty`），补图标 + 主行动按钮；
- **加载态**：切页时无骨架，只有首屏 `login-loader`；
- **轻提示**：复制成功只有按钮变色（`.copied`），缺全局 toast；
- **错误态**：`#loginError` 是唯一有样式的错误位，配置保存失败无反馈。

---

## 8. 移动端适配

**8.1 断点（只留两个）**

| 断点        | 变化                                                               |
| --------- | ---------------------------------------------------------------- |
| `≤1024px` | 侧栏仍固定，内容内边距 24；配置行降为 2 列（标签 + 控件，描述与变量名换行到控件下方）                  |
| `≤768px`  | 侧栏转抽屉（`translateX(-100%)` + 遮罩）；顶栏出现汉堡；评论行转卡片；筛选栏纵向堆叠；触控目标 ≥44px |

**8.2 逐视图适配**

| 视图      | 移动端处理                                                               |
| ------- | ------------------------------------------------------------------- |
| 登录      | 卡片去阴影、宽度 100% - 32、内边距 24；按钮全宽                                      |
| 评论管理    | 行 → 卡片（发丝线分隔取消，改 8px 间距 + 卡片底）；多级缩进 32px → 16px，超过 2 级折叠成「查看 N 条回复」 |
| 配置中心    | 4 列 → 1 列堆叠；长文本域 `min-height:120px`；保存按钮吸底                          |
| 数据导入/导出 | 按钮 100% 宽纵向排列                                                       |
| 详情弹窗    | 全屏 sheet（`border-radius: 18px 18px 0 0`，底部滑入）                       |

**8.3 触控细则**：所有可点区域 ≥44×44（含 `padding`），相邻间距 ≥8px；`hover` 效果包在 `@media (hover:hover)` 内，避免移动端粘滞。

---

## 9. 替换 / 复用 / 删除 清单

### 9.1 必须替换

| 对象                       | 现状                              | 替换为                                             | 理由                             |
| ------------------------ | ------------------------------- | ----------------------------------------------- | ------------------------------ |
| 自有样式全量（1–1569 行，401 选择器） | 单层令牌 + 组件混写                     | L1/L2 令牌 + 12 个 `cm-*` 组件块                      | 现在改一个圆角要翻 4000 行               |
| 导航项标记                    | `div.nav-item[data-tab]`        | `button` + `aria-current="page"`                | 不可键盘访问                         |
| 图标体系                     | FontAwesome 全量 CSS（CDN）+ 字体图标箭头 | 8 个内联 SVG 图标组件                                  | 省一个跨域请求；`\f078` 箭头与 FA 混用体系不一致 |
| 筛选栏三控件                   | 输入/下拉/按钮各自内边距                   | 统一 38px `cm-field` / `cm-select` / `cm-btn--md` | 已修一次但仍是"对齐"不是"同规格"             |
| 布尔开关                     | `.ios-toggle` 与 `.el-switch` 两套 | 统一 `cm-switch`（44×25）                           | 两套实现、两套类名                      |
| 错误提示                     | 仅 `#loginError`                 | `cm-toast` + 字段级 error 态                        | 配置保存失败无反馈                      |

### 9.2 必须复用（不要动）

| 对象                                                  | 位置           | 原因                          |
| --------------------------------------------------- | ------------ | --------------------------- |
| `data-theme` + `localStorage['liushen-theme']`      | 脚本 6464–6490 | 与博客主题联动，改名会断                |
| `TAB_META` + `switchTo()` + `.tk-tab` 索引 0–3        | 脚本 ~6630     | Twikoo 唯一的视图切换入口            |
| `body.logged-in` / `.login-transitioning` 状态机       | CSS + 脚本     | 登录过渡动画与 Twikoo 容器显隐都挂在这两个类上 |
| `body.config-overview-mode` / `.body-single-config` | CSS + 脚本     | 概览页与单组配置两种模式的开关             |
| `data-depth="1..6"` 缩进机制                            | CSS          | 不移动 DOM 就实现树形，唯一的低成本方案      |
| `.detail-*` 弹窗结构 + 复制逻辑                             | DOM + 脚本     | 交互完整，只需换皮                   |
| `.custom-select` 可搜索下拉                              | 脚本 ~6900     | 解决了 `el-select` 无法搜索的问题     |
| 全部 `#twikoo .tk-*` 容器重建规则（`position:static` 那组）     | CSS          | 这是把全屏遮罩改成内联的关键，**删了整页塌**    |

### 9.3 必须删除

| 对象                                                                                     | 规模                                              | 说明                                         |
| -------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------ |
| `.trae-browser-inspect-*` 全部规则与残留 DOM                                                  | 13 行 / 33 KB / 37 类                             | 保存网页时带进来的检查器，零功能                           |
| 前台评论编辑器样式 3 块：`.buttonsCard-*`、`.commentEditorCard-*`、`.previewCommentCardContainer-*` | 3 个 `<style>` 块（约 300 行）                        | 后台用不到；Twikoo 运行时若需要会自行重注入                  |
| 重复的多级缩进规则块                                                                             | 2 份（一份只写 `position:relative`，一份写 `margin-left`） | 合并为一份                                      |
| 空规则 `#twikoo .tk-admin-comment-item:hover { }`                                         | 1 条                                             | 遗留占位                                       |
| 语义错用的旧样式：`.detail-value.content{background:var(--hairline)}`                           | —                                               | 用边框色当底色，深色下会变成浅灰块                          |
| 冗余令牌：`--nav-active-bg` / `--nav-active-text` / `--text-muted`                          | 3 个                                             | 与 `--action-soft` / `--text-tertiary` 语义重复 |
| `--vscode-*` 变量引用                                                                      | 残留注入内                                           | 属于编辑器检查器，不是本页设计系统                          |

**保留但需隔离**：ElementUI 的 965 条 `.el-` 规则**不删**（Twikoo 依赖它渲染），但要把「覆盖它们」的规则全部收敛到 L5 适配层的一个区块里，并加注释标明「只允许覆盖，不允许新增」。

---

## 10. 迁移路径（6 步，每步可回滚）

| 步 | 动作                         | 验收                                | 回滚                     |
| - | -------------------------- | --------------------------------- | ---------------------- |
| 1 | 跑完 A1–A12，把 5 个页面的 JSON 存档 | 每页一份，类名/结构/状态齐全                   | —                      |
| 2 | 建令牌层（L1+L2），旧变量名做别名映射      | A5 显示闲置令牌 = 0，A6 自有裸值 = 0         | 删新块                    |
| 3 | 按 9.3 删除僵尸代码               | 文件行数下降 ≥ 4000，A1 `rules` 不减少超过 5% | `index-v2.0.html` 覆盖回去 |
| 4 | 拆组件层：12 个 `cm-*` 逐个替换，一次一个 | 每换完一个跑 A7 + A11                   | 单块注释回退                 |
| 5 | 视图层重排（栅格 / 间距 / 移动端）       | A9 溢出 0，A10 七档无横向溢出               | 同上                     |
| 6 | 补状态（空/加载/错误/toast）+ 键盘可达   | 7 态矩阵无空项，Tab 走完全站                 | 同上                     |

每步结束都跑一次 A1 + A11，把 `节点总数`、`rules`、`低对比文本` 三个数字记进对比表——这是重构有效性的量化证据。

---

## 11. 验收清单（可量化）

- [ ] A6 自有裸值 = **0**；A5 闲置令牌 = **0**
- [ ] A11 低对比文本 = **0**（含弹窗内）
- [ ] A10 在 360 / 768 / 1024 / 1440 四档下 `页面级横向溢出 = 0`
- [ ] A9 溢出节点 = **0**
- [ ] A7 「从未出现的状态」= **无**（说明七态都真实可触发）
- [ ] 文件行数从 8743 降到 **≤ 4200**
- [ ] 五个视图逐一切换，控制台无报错；登录 → 评论 → 配置 → 导入 → 导出 → 退出 全链路走通
- [ ] 键盘：Tab 可走完导航 → 内容 → 弹窗，`Esc` 可关弹窗，焦点环始终可见
- [ ] 深色 / 浅色两套下，同一组件的 `border`、`shadow`、`hover` 表现一致

---

*采集脚本与方案对应关系：A1→§2、A3/A4→§5、A5/A6→§6、A7→§7、A9/A10→§8、A11→§11。跑完把 JSON 给我，我按真实层级把 12 个组件的结构图补全到可以直接落地的粒度。*
