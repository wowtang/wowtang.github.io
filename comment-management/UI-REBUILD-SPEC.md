# 评论管理后台 · UI 彻底重构方案

> 对象：`output/comment-management/index.html`（8695 行单文件，Claude 主题壳层 + Twikoo 2.0.18 官方面板）
> 采集器：`ui-collect.js`（约 830 行，只读，10 段）
> 本文件分两部分：**上半是采集命令手册**（已跑完四档，事实见 §3 / §3.1），**下半是重构方案**（三处待定已定案，见 §13）。

---

## 第一部分 · 采集命令手册

### 0. 执行前提

| 项 | 要求 | 不满足的后果 |
|---|---|---|
| 页面 | 双击 `output/comment-management/index.html` | 用 `file://` 打开，不是 http |
| 登录 | 输密码 → 出现评论列表 | 停在登录卡时，`c4` 全是 0、`c9` 无视图可切 |
| 面板 | 侧栏已点「评论管理」，列表已渲染 | 配置页时评论行采不到，反之亦然 |
| 主题 | 固定为 light（或固定 dark），四档四次采集保持同一个 | 混采会让 `c5` 的颜色列一半是深色值，无法比对 |
| 浏览器 | Chrome / Edge 最新，DevTools 已开 | `getEventListeners` 仅 DevTools Console 存在 |

装载：F12 → Console → 粘贴 `ui-collect.js` 全文 → 回车。出现绿色「UI 采集器已装载」即成功。
**下一步直接敲 `UIC.all()` 即可**（约 6 秒，自动导出 JSON）。`UIC.help()` 只是打印菜单，可跳过；想分步看某一段时才单独跑 `c1..c10`。

`UIC.all()` 内部做了单段容错：某一段抛错只记进 `UIC.data['失败段']`，其余段照跑、JSON 照常导出，不会因为一处 null 让整轮白跑。

**只读边界**：不写 storage、不点保存/删除、不发写请求、不合成事件。
唯一会改界面的是 `UIC.c9()`（逐个切 10 个视图再切回原处，不碰任何配置值）；唯一写文件的是 `UIC.c10()` 的下载。

**四档建议**：`375×812`（iPhone 竖屏）、`768×1024`（平板竖屏）、`1024×768`（平板横屏）、`1440×900`（笔记本）。
每档跑一次 `UIC.all()`，产出 `ui-audit-375x812.json` 等 4 份，末尾的汇总会按视口区分。

---

### 1. 十条命令总表

| # | 命令 | 采什么 | 预期输出 | 注意 |
|---|---|---|---|---|
| 1 | `UIC.c1()` | 环境基线 | 20 行对象表：视口、DPR、主题、body 类、节点数、四个首选字体是否真存在 | 字体用 canvas 测宽判定，不是 `document.fonts.check`（后者对不存在的字族也返回 `true`，会误判） |
| 2 | `UIC.c2()` | 设计令牌 | 三张表：按样式表汇总（定义数/零引用数/结论）、主表全部令牌、跨表同名冲突；外加「闲置」名单 | 会区分「表内 light/dark 双份」（正常）与「跨表覆盖」（真冲突）。跨域 CDN 表读不到 `cssRules` 属正常 |
| 3 | `UIC.c3(9)` | DOM 层级树 | 带缩进的树文本 + 平铺数组，节点形如 `div.sidebar#sidebar@252x922` | 深度上限 9；`[none]` 标记 = `display:none`（登录卡、`.tk-tabs` 都属于这类） |
| 4 | `UIC.c4()` | 组件清单 | 每组件一行：实例数/可见数/宽高区间/是否唯一；再列「字典外类名」 | 「唯一=否」且实例数 = 硬编码份数（config-card 6、nav-item 13）的就是最该数据化的 |
| 5 | `UIC.c5()` | 状态矩阵 | 状态类 → 元素 → 实样式（颜色/背景/边框/透明度）；外加同类组件状态命名对照 | 看 `active`/`open`/`show` 是否混用、`config-card` 是否有状态类 |
| 6 | `UIC.c6()` | 规范违规 | 内联 style 表、`!important` 计数、z-index 阶梯、裸色值频次、触控 <44 清单、无名称可聚焦、重复 id、被裁文本 | 单次约 300–600ms（逐个 `getComputedStyle`）；裸色值里 Twikoo 自带的 ElementUI 灰阶会占大头，属预期 |
| 7 | `UIC.c7()` | 响应式 | 媒体查询清单、7 个档位命中、body→最宽子节点的宽度链、断点敏感元素 | 控制台改不了视口，**需人工配合**：DevTools `Ctrl+Shift+M` 依次设 375/768/1024/1440，每档重跑 `c6()`+`c7()` |
| 8 | `UIC.c8()` | 交互一致性 | 可点击面清单（原生控件是/否、aria、尺寸、cursor）、焦点顺序、弹层语义、表单语义 | `getEventListeners` 只在 Console 可用；`c8` 不点任何东西 |
| 9 | `UIC.c9()` | 视图遍历 | 10 行表：视图名/标题/面包屑/配置行/评论行/可见分组/面板宽/横向溢出 | **唯一会切界面的命令**，约 5 秒，结束自动切回；切换期拦截 `<a>` 跳转，`location` 一变即中止 |
| 10 | `UIC.c10()` | 汇总导出 | 下载 `ui-audit-<视口>.json`，同时挂 `window.__UIC` / `__UIC_JSON` | 缺段不影响导出，但会打印「尚未执行的段」 |

一键全跑：`UIC.all()`（顺序 c1→c9，最后自动 c10）。实测 5.6 秒，单段失败不中断。

---

### 2. 逐条说明与判读要点

#### c1 环境基线
预期：视口 = 当前窗口；DPR 1（笔记本）或 1.25/1.5（系统缩放，会让 1px 发丝线变虚）；`横向溢出` 应为 0；`已登录` 为 `true`。
判读：`字体是否真存在` 用 canvas 测宽判定——回退到 monospace 时宽度不变即判 `false`。已实测（无头 Chrome、Windows）：`Styrene B` / `Tiempos Text` / `SF Mono` / `PingFang SC` **四项全 false**，说明 70 个令牌里那套字体栈只是声明，实际渲染走的是系统回退。重构要么自带 woff2，要么把首选改成真实存在的字体——否则字号、字重都得按回退字体重新校。

#### c2 设计令牌
预期（已实测）：
- 令牌总数 **451**，但**本项目自有只有 54 个**（`--coral` / `--primary` / `--ink*` / `--canvas` / `--surface-*` / `--hairline*` / `--space-*` / `--radius-*` / `--shadow-*` / `--text-*`）。
- 剩下 397 个属于文件末尾一段 `<style id="solo-lite-theme-variables">`（第 **5068–6201 行**，约 1134 行），其中 **348 个零引用**。
- **跨表同名冲突 4 组，全部是圆角**：`--radius-sm` 设计 8px / 实际 4px；`--radius-md` 10px / 8px；`--radius-lg` 18px / 12px；`--radius-full` 999px / 9999px。外部表在后、层叠覆盖了自研表 → **设计稿的圆角从来没生效过**。

判读：这一段是重构的第一刀。它不只是冗余——它在静默改写圆角，导致「圆角看着比设计更锐」这种查不出来的体感问题。删掉后圆角会突然变柔和，属预期回归。

#### c3 DOM 层级树
预期：**179 行**（实测，深度 9、未登录态；登录后更多）。骨架应是
`body > div.app-layout > (div.sidebar-overlay + aside.sidebar + div.main-area > (header.topbar + div.content-scroll > div.content-inner > (div.page-head + div.workspace)))`，`div.workspace` 下并列 `custom-login`、`login-loader`、`config-overview`、`#tcomment`。
判读：`visited` 三态共存（登录卡 + 加载层 + 概览 + Twikoo）是当前最大的结构问题——它们靠 `display:none` 互斥，DOM 里永远同时存在四份。

#### c4 组件清单
预期（已实测）：`config-card` 6、`nav-item` 7、`nav-sub-item` 6（导航项合计 13）、`.nav-group` 3、`.crumb` 3、`.tk-button` 4。`config-card` 与 `nav-item` 均「唯一=否」。
判读：字典外类名若出现十几个，说明有一次性组件（如 `.custom-select-empty` 动态插入）没登记；重构前应把它们收进组件表。

#### c5 状态矩阵
预期：`nav-item.active` 1、`nav-sub-item.active` 1、`nav-submenu.open` 1、`custom-select.open` 0（未展开）、`detail-overlay` 无 `active`。
判读：三种命名（`active` / `open` / `show`）并存本身可接受，但重构要统一为 `data-state="on|off"` + 少量可见性类，避免「点开下拉时 nav 也跟着变」这类串味。

#### c6 规范违规
预期（已实测，未登录态）：内联 style **12 处**、`!important` **81 处**、裸色值 14 个、z-index 层级 14 个、触控 <44 **9 个**、可聚焦 5 个（无名称 2 个）、重复 id 0。
判读：`!important` 81 处是「与 Twikoo 打架」的量化证据——重构目标是把它们全部收进单一 `@layer overrides`。触控 <44 的 9 个在桌面端可容忍，移动端必须全 ≥44。注意：登录后 Twikoo 渲染完成，内联 style 与可聚焦元素都会显著变多（此前登录态采样为 33 处内联），所以**这一项必须在登录态下采**。

#### c7 响应式
预期（已实测）：自研断点**只有 1 条** `(max-width: 768px)`（11 条规则）；外部断点 6 条——`600` / `460` / `400` / `330` / `767`（Twikoo 自带）与 `480`（图标库）。宽度链最深层若是 `.tk-admin`（1040px 高）会显示「溢 0」但高度超屏。
判读：**只有 1 个断点是当前移动端问题的根因**。769–1023 的平板区间没有任何专门规则，`252px` 侧栏 + `1060px` 内容宽在这个区间必然挤。

#### c8 交互一致性
预期：可点击面 40–60 个，其中「原生控件=否」的约 20 个（13 个 nav-item + 6 个 nav-sub-item + config-card）；弹层 `role` 缺失、`aria-modal` 缺失。
判读：非原生可点击元素是键盘可达性的主要缺口，重构要为它们统一补 `role="button" tabindex="0"` 与 Enter/Space 处理。

#### c9 视图遍历
预期：10 行（4 个 tab + 6 个配置分组）——`tab:comments`（评论行 5）、`tab:config`（概览 6 卡）、`tab:import`、`tab:export`、`config:通用/插件/隐私/反垃圾/人机验证/通知`（配置行 3–23 不等）。总行数应 ≈ 83。
判读：这是上一轮 `check-both.js` 漏掉的部分（它只在初始页采了一次）。任一视图「配置行 = 0」而它本该有配置 → 该分组渲染失败或选择器失效。

#### c10 汇总导出
产出 `ui-audit-<宽>x<高>.json`。**四档视口各存一份**，文件名自带尺寸，便于横向对比。

---

### 3. 已实测事实（无头 Chrome，未登录态，1264×805）

脚本已在真实 Chrome 里跑通 c1–c8，无运行时异常。下面这些不用再猜：

| 事实 | 数值 | 影响 |
|---|---|---|
| 本项目自有令牌 | **54 个**（不是 70–90） | token 表比预想小，一次能清干净 |
| 外部令牌段 | `<style id="solo-lite-theme-variables">`，第 5068–6201 行，**397 个变量 / 348 个零引用** | 可整段删，约 1134 行 |
| 跨表冲突 | **4 组，全是圆角**，外部表覆盖自研表 | 设计的 8/10/18/999 被改成 4/8/12/9999，**圆角从未按设计生效** |
| 自研断点 | **1 条**（`max-width: 768px`，11 条规则） | 平板区间完全裸奔 |
| 外部断点 | 6 条（600/460/400/330/767/480） | 不归你管，但会干扰移动端观感 |
| `!important` | **81 处** | 与 Twikoo 的耦合深度 |
| 内联 style | 12 处（未登录）→ 33 处（登录后） | 登录后翻近 3 倍 |
| 组件实例 | `config-card` 6、`nav-item` 7、`nav-sub-item` 6、`.nav-group` 3 | 硬编码份数确认 |
| 首选字体 | Styrene B / Tiempos Text / SF Mono / PingFang SC **全部不存在** | 实际渲染走系统回退，字号需重校 |
| 弹层语义 | 缺 `role="dialog"`、缺 `aria-modal`、无标签 | 读屏不可用 |
| 触控 <44 | 9 个（未登录）；侧栏 `nav-item` 高 39.6px | 移动端必改 |

**四档登录态数据已补齐**，见 §3.1。`c9` 十视图、`c6` 登录态全量、`c8` 完整可点击面（47–48 个）均已拿到。

---

### 3.1 四档视口实测（登录态，4 份 JSON 合并核对）

采集文件：`ui-audit-375x812 / 768x1026 / 1026x768 / 1440x900 / 800x600.json`（旧版脚本所采，c1–c9 逻辑与现版一致，段齐全、`c9` 各 10 行）。

**A. 四档规模**

| 视口 | 档位命中 | 侧栏 252 | main-area | 面板宽 | 横向溢出 | 文档高 |
|---|---|---|---|---|---|---|
| 375×812 | 移动（≤768） | `position:fixed` 移出画布 | 375.4 | 333.7–343.4 | 0 | 812 |
| 768×1026 | 移动（边界值，命中） | 同上 | 768 | 726.3–736 | 0 | 1026 |
| **800×600** | **平板（769–1024，唯一样本）** | **在流内 252** | **548** | **474.3** | **0（溢出被内边距吸收，见 §E）** | 600 |
| 1026×768 | 桌面（>1024） | 在流内 | 774.3 | 700.6–710.3 | 0 | 768 |
| 1440×900 | 桌面（>1024） | 在流内 | 1188 | 1060（内容上限） | 0 | 900 |

**B. `c9` 十视图：配置行与可见节点**

| 视图 | 375 | 768 | 800 | 1026 | 1440 | 可见节点 375/768/1026/1440 | 可见节点 800 |
|---|---|---|---|---|---|---|---|
| tab:comments | 评论行 5 | 5 | 5 | 5 | 5 | 230 | 230 |
| tab:config | 0（概览卡） | 0 | 0 | 0 | 0 | 128 | 128 |
| tab:import | 0 | 0 | 0 | 0 | 0 | 105 | 105 |
| tab:export | 0 | 0 | 0 | 0 | 0 | 100 | 100 |
| config:通用 | 17 | 17 | 17 | 17 | 17 | 219 | **202** |
| config:插件 | 19 | 19 | 19 | 19 | 19 | 234 | **215** |
| config:隐私 | 3 | 3 | 3 | 3 | 3 | 121 | **118** |
| config:反垃圾 | 22 | 22 | 22 | 22 | 22 | 254 | **234** |
| config:人机验证 | 7 | 7 | 7 | 7 | 7 | 150 | **143** |
| config:通知 | 15 | 15 | 15 | 15 | 15 | 216 | **203** |

配置行合计 **83**（五档一致）→ 「一个不漏」通过。375/768/1026/1440 的可见节点完全相同，说明移动端只是 CSS 变形；**800 档是唯一例外**：只有配置视图少了节点，且少的量正好等于配置行数（见 §E 佐证表）。

**C. 五档一致的无障碍缺陷**

| 项 | 实测 | 后果 |
|---|---|---|
| 非原生可点击 | **12 个（五档全相同）** `div.nav-item` / `div.nav-sub-item`，`tabindex`=0、`role`=0、`aria`=0 | 焦点序 39 个元素里 **0 个 div** → 键盘完全无法操作侧栏 |
| 弹层 | 缺 `role="dialog"`、缺 `aria-modal`、无标签、焦点不在弹层内 | 读屏与键盘用户进不去详情 |
| 表单 | 4 个控件，`label`=0、`aria`=0（仅 1 个有 placeholder） | 搜索框读出「编辑框」而非「搜索评论」 |
| 无名称控件 | 1 个（`input.tk-input__inner@822.7x32`，即搜索框） | 同上 |

**D. 触控尺寸（375/768 档 48 个 <44；800/1026/1440 为 47 个）**

| 元素 | 尺寸 | 数量 |
|---|---|---|
| `nav-item` | 227.4×**39.9** / 39.6 | 7 |
| `nav-sub-item` | 211.4×**34.8** | 6 |
| `tk-button--text`（查看/编辑/删除/置顶/显示） | **25.1×27.1** | 25 |
| `#menuToggle` / `#themeBtn` / 图标按钮 | **36×36** | 3（menuToggle 仅在 375/768 档出现） |
| 评论内链接（邮箱/网址） | 高 **16.6** | 7 |
| 搜索按钮 | 55.1×31.1 | 1 |

**E. 断点缺口：已用 800×600 实测确认**

```
配置行 4 列最小需求 = 156 + 200 + 0 + 128 + 3×12(gap) = 520px   （第 1016 行规则，!important）
配置行内容宽       = 面板宽 − 32（自身 padding: space-3 space-4）
面板宽             = 视口 − 325.7                              （252 侧栏 + space-7 32×2 + tk-admin 9.7，由 1026 档 774.3−700.6 实测）
描述列可见条件     = 面板宽 − 32 > 520  →  视口 > 878px
```

用真实样式表逐档强制容器宽，读浏览器实际解析出的列宽：

| 容器 `clientWidth` | 浏览器解析出的 `grid-template-columns` | 描述列 |
|---|---|---|
| 474（= 800 视口实测面板宽） | `156px 200px **0px** 128px` | **0** |
| 520 | `156px 200px 0px 128px` | 0 |
| 540 | `156px 200px 0px 128px` | 0 |
| 552 | `156px 200px 0px 128px` | 0 |
| **553** | `156px 200px 0.98px 128px` | 0.98 ← 拐点 |
| 560 | `156px 200px 7.98px 128px` | 7.98 |
| 708（= 1026 视口） | `156px 200px 156px 128px` | 156 |
| 1060（= 1440 视口） | `156px 378.7px 329.3px 128px` | 329 |

**描述列宽 ≈ 面板宽 − 552。视口 ≤ 878px 时描述列宽度为 0，整列文字被压没。**

**为什么五档数据的「横向溢出」全都报 0**：`.content-scroll` 有 `padding: 32px`，行溢出（800 档实测 33–63px，随文案长度浮动）里约 32px 被右内边距吃掉；且 `overflow-y:auto` 会让 `overflow-x` 计算成 `auto`，剩余溢出被内层容器吸收，`documentElement.scrollWidth` 不增长。**所以「没有滚动条」≠「没有破」——真正发生的是描述文字整段消失。**

**独立佐证（用你自己的数据就能验）**：800 档只有配置视图的可见节点数下降，下降量正好等于配置行数：

| 视图 | 375/768/1026/1440 | 800 | 差 | 该组配置行 |
|---|---|---|---|---|
| config:通用 | 219 | 202 | **−17** | 17 |
| config:插件 | 234 | 215 | **−19** | 19 |
| config:隐私 | 121 | 118 | **−3** | 3 |
| config:反垃圾 | 254 | 234 | **−20** | 22（2 行 `long-content` 单列，无描述） |
| config:人机验证 | 150 | 143 | **−7** | 7 |
| config:通知 | 216 | 203 | **−13** | 15（2 行单列） |
| 其余 4 个 tab 视图 | 230/128/105/100 | 同 | 0 | — |

每行少掉的正好是「描述」那一个元素 —— 宽度归零后不再计入「视口内可见节点」。这是不依赖推断的硬证据。

**推论**：这是个 769–878 的「静默降级带」——侧栏已被桌面规则接管（在流内占 252），配置行却还在用 4 列。823 档（iPad 竖屏）正在带内，描述列必然是 0。

**F. 数据可信度备注（避免误读）**

- 375 档内联 42 处 vs 其余 33 处：差异来自「采集时 DOM 已渲染到哪个视图」（375 那次配置组 `<details>` 已在 DOM），**不是视口差异**
- `c4` 里 `.ios-toggle` / `.detail-field` / `.custom-multiselect` 实例 = 0：是「配置视图未渲染 / 弹层未打开」，源码 6876 与 8522 行确有创建逻辑，**不是死代码**；但 `.ios-toggle` 的 CSS 与 JS 双份实现仍建议合并

---

### 4. 采集完成后的判读清单（我要看什么）

1. `c4` 里「唯一=否」且实例数 > 3 的组件 → 数据化改造对象
2. `c2` 闲置令牌 → token 表清理
3. `c6` 的 `!important` 选择器清单 → 决定哪些覆盖要保留、哪些能用 `@layer` 消掉
4. `c7` 四档下的宽度链差异 → 断点方案依据
5. `c9` 各视图配置行合计是否 = 83 → 验证「一个不漏」
6. `c8` 非原生可点击元素 → 键盘/读屏补丁范围

---

## 第二部分 · 重构方案

### 5. 目标与非目标

**目标**
- 结构可预测：视图 = 数据驱动，新增一个配置分组只改一个数组。
- 样式单源：所有颜色/间距/字号只来自 `:root`，全文 0 个裸值、0 个 `!important`（`@layer overrides` 内除外）。
- 响应式真实可用：375 / 768 / 1024 / 1440 四档均有明确规则，触控目标 ≥44px。
- 与 Twikoo 解耦：官方 DOM 只做「读 + 加类」，不再搬动它的子节点。

**非目标**
- 不改 Twikoo 引擎版本、不改任何配置项语义。
- 不改后台配色方向（Claude 珊瑚陶土 + 米白纸是既定的，保留）。
- 不引入构建工具、不拆多文件（继续保持单 HTML 可直接双击）。

---

### 6. 布局重构

**现状**：`flex` 五层 + `252px` 硬编码侧栏 + `1060px` 内容上限 + 单 768 断点。

**目标结构**（CSS Grid 外壳，一处定义、四处复用）：

```css
.app-layout {
  display: grid;
  grid-template-columns: var(--sidebar-w) minmax(0, 1fr);
  grid-template-rows: var(--topbar-h) minmax(0, 1fr);
  grid-template-areas: "sidebar topbar" "sidebar content";
  min-height: 100dvh;            /* 用 dvh，避开移动端地址栏 */
}
.sidebar      { grid-area: sidebar; }
.main-area    { display: contents; }   /* 让 topbar/content 直接落进外层网格 */
.topbar       { grid-area: topbar; }
.content-scroll { grid-area: content; overflow-y: auto; overscroll-behavior: contain; }
```

**侧栏宽度流体化**：`--sidebar-w: clamp(220px, 18vw, 268px)`，替代固定 252px。

**断点体系**（四档，替换现有单一 768）：

| 档 | 宽度 | 侧栏 | 内容内边距 | 配置行列数 | 详情弹层 |
|---|---|---|---|---|---|
| XS | ≤479 | 抽屉（覆盖） | 16px | 1 列 | 全屏 |
| SM | 480–768 | 抽屉（覆盖） | 16px | 1 列（布尔项 2 列） | 全屏 |
| MD | 769–1023 | 图标栏 72px（可展开） | 24px | 2 列 | 90% × 82vh |
| LG | ≥1024 | 完整 220–268px | 32px | 4 列 | 620px |

MD 档新增「图标栏」是本次布局的关键改动，阈值由实测算出而非估的：

```
4 列最小需求   = 156 + 200 + 0 + 128 + 3×12 = 520px，配置行自身还有 32px padding
描述列可见条件 = 面板宽 − 32 > 520 → 视口 > 878px（实测 800 档描述列恰为 0px）
完整侧栏       = 视口 − 325.7 → 878 才够；769 档面板仅 443.3
图标栏 72px    = 视口 − 72 − 73.7 → 769 档面板 623px，描述列 71px（够 4–5 个汉字，故 MD 仍建议 2 列）
```

768 走 1 列规则、1026 正常；**800×600 补测已证实**：描述列被压成 0px，行溢出 33–63px（随文案长度浮动），其中 32px 被 `content-scroll` 内边距吸收，所以页面上看不到滚动条、只看到描述文字整段消失。

**用容器查询替代部分媒体查询**：配置行宽度取决于 `.tk-admin` 的宽度而非视口，改用
`@container workspace (min-width: 720px) { .tk-admin-config-item { grid-template-columns: ... } }`
避免「侧栏收起后视口没变但配置行变宽」时列数不跟着变。

---

### 7. 组件结构重构

**7.1 配置分组：从 6 份硬编码 HTML → 单一数据源**

现状：`nav-sub-item` 6 个 + `config-card` 6 个 + JS 里 `data-config` 分支，三处各写一遍分组名与图标。

目标：一个数组派生三处。

```js
const CONFIG_GROUPS = [
  { key: '通用',     icon: 'fa-gear',           desc: '站点名称、地址、博主信息等基础配置' },
  { key: '插件',     icon: 'fa-puzzle-piece',   desc: '评论插件的启用与参数配置' },
  { key: '隐私',     icon: 'fa-user-shield',    desc: '隐私保护与数据合规配置' },
  { key: '反垃圾',   icon: 'fa-shield-halved',  desc: 'Akismet、腾讯云内容安全、频率限制等' },
  { key: '人机验证', icon: 'fa-robot',          desc: '验证码与人机验证服务配置' },
  { key: '通知',     icon: 'fa-bell',           desc: '即时通知、邮件通知及发送测试' }
];
```

`#navSubmenu` 与 `#configOverview` 由同一函数渲染，新增分组只改数组。

**节点本身必须是 `<button>`，不能继续用 `div` + `role`**：实测 12 个 `div.nav-item`/`div.nav-sub-item` 既无 `tabindex` 也无 `role`，焦点序 39 项里 0 个 div —— 键盘用户根本进不去侧栏。渲染函数统一输出 `<button type="button" aria-current="page">`（一级）与 `<button role="menuitem">`（二级），视觉样式挂 class，不靠标签选择器。

**7.2 侧栏导航：13 个导航项（7 个一级 + 6 个二级）→ 两段数组**

```js
const NAV = [
  { group: '主功能', items: [
    { tab: 'comments', icon: 'fa-comments', label: '评论管理', badge: '核心' },
    { tab: 'config',   icon: 'fa-sliders',  label: '配置中心', expandable: true }
  ]},
  { group: '数据管理', items: [
    { tab: 'import', icon: 'fa-file-import', label: '数据导入' },
    { tab: 'export', icon: 'fa-file-export', label: '数据导出' }
  ]},
  { group: '系统', items: [
    { action: 'theme',  icon: 'fa-sun',  label: '切换主题' },
    { action: 'home',   icon: 'fa-arrow-right-from-bracket', label: '返回博客' },
    { action: 'logout', icon: 'fa-power-off', label: '退出登录' }
  ]}
];
```

**7.3 表单控件：手写件退回原生件**

| 现组件 | 行数 | 问题 | 换成 |
|---|---|---|---|
| `.custom-select` | ~200 行 JS | 手写搜索/键盘/失焦关闭，无 `role=combobox`，`Esc` 未处理 | 原生 `<select>` + `appearance:none` + 自定义箭头；超过 12 项的分组再用 `<input list>` + `<datalist>` |
| `.ios-toggle` | ~40 行 CSS + JS | 靠 `div` 模拟，读屏读不出「开关」 | `<input type="checkbox" role="switch">` + `accent-color` 或纯 CSS 滑块 |
| `.custom-checkbox` | ~30 行 | 同上 | 原生 checkbox + `accent-color: var(--primary)` |
| `.custom-select-empty` | 动态插入 | 只在 JS 里存在，样式易漏 | 由 `datalist` 天然处理，删除 |

**7.4 Twikoo 适配层：从「搬 DOM」→「只加类」**

现状：JS 把 `.tk-admin-config-item` 的输入框搬进自定义 `grid`，再造 `.custom-select` 塞进去，并靠 `startValueSync` 与 Vue 抢值。这是全部脆弱性的来源——Twikoo 一改内部结构就全断。

目标：新增一层 `twikoo-adapter.js`（内联 `<script>`，约 120 行），只做三件事：

1. 给 `.tk-admin-config-item` 打标记类：`data-kind="text|bool|select|textarea|secret"`（由内部控件类型推断）
2. 给布尔项打 `is-bool`、给长文本打 `is-long`
3. 提供 `onConfigRendered(cb)`：用 `MutationObserver` 监听 `.tk-admin-config` 子树，渲染完成回调一次

样式全部用 CSS 按 `data-kind` 命中：

```css
.tk-admin-config-item[data-kind="bool"] { grid-template-columns: 1fr auto; }
.tk-admin-config-item[data-kind="long"] { grid-template-columns: 1fr; }
```

**收益**：不再重建 DOM，Vue 的响应式照常工作，`startValueSync` 这类抢值补丁可以整个删掉。

**7.5 三态互斥 → 单一视图状态机**

现状：`custom-login` / `login-loader` / `config-overview` / `#tcomment` 四份 DOM 常驻，靠 `display:none` 与 `body.logged-in` 切换。

目标：`body[data-view="login|loading|comments|overview|config"]`，CSS 单一来源控制：

```css
body[data-view="login"]     .custom-login     { display: grid; }
body:not([data-view="login"]) .custom-login   { display: none; }
```

并且**登录成功后把登录卡从 DOM 移除**（`el.remove()`），不再留 0×0 残骸——这是 `c3` 里最刺眼的一处。

---

### 8. 样式规范

**8.1 分层**（`@layer` 顺序即优先级，消灭 `!important`）

```css
@layer reset, tokens, base, layout, components, twikoo, overrides;
```

Twikoo 覆盖全部集中在 `@layer twikoo`，不再散落 **81 处** `!important`。

**8.2 令牌单源**

第一步不是加令牌，是**删**：整段删除第 5068–6201 行的 `<style id="solo-lite-theme-variables">`（397 个变量、348 个零引用）。理由有三：
1. 它把 `--radius-sm/md/lg/full` 从 8/10/18/999 覆盖成 4/8/12/9999，**设计的圆角从未生效**；
2. 它让 `:root` 从 54 个变量膨胀到 451 个，任何「找令牌」的动作都要先过滤噪音；
3. 348 个零引用变量在 `getComputedStyle` 遍历、DevTools 自动补全里都是纯负担。

删完后剩下的 54 个才是真令牌，再按下面规则补齐：

- 颜色：只用 `--coral / --primary / --ink* / --canvas / --card / --surface-* / --hairline* / --success|warning|danger`
- 间距：只用 `--space-1..8`（4px 基准）
- 圆角：`--radius-xs..full`（删掉外部段后才会回到设计值）
- 字体：**按 `c1` 实测结果重写字体栈**——四个首选字体在本机全部不存在，现在的 `font-family` 是一串无效声明
- 字号：**新增一组字号令牌**（现在字号是裸写的，如 `10.5px`、`11.5px`）

```css
--text-2xs: 11px;  /* 导航组标题、徽标 */
--text-xs:  12px;  /* 行操作按钮、辅助信息 */
--text-sm:  13px;  /* 配置项说明 */
--text-md:  14px;  /* 正文 */
--text-lg:  16px;  /* 段落标题 */
--text-xl:  21px;  /* 页面标题（移动端） */
--text-2xl: 26px;  /* 页面标题（桌面） */
```

现有 `10.5px` / `11.5px` 这类半像素字号必须归并——它们是「非 4 倍数尺寸」告警的主力。

**8.3 状态选择器约定**
- 交互态：`data-state="on|off"`（`aria-pressed` / `aria-expanded` 同步）
- 可见性：`.is-hidden` / `.is-visible`（不带 `!important`）
- 加载：`.is-loading`
- 禁用：`:disabled` 或 `.is-disabled`（二者择一，现在两套并存）

**8.4 禁止项**（重构后由 lint 脚本扫）
- 裸色值：`#` 与 `rgb(` 只允许出现在 `:root` 与 `[data-theme]` 内
- 内联 `style`：只允许动态几何（如弹层定位），静态样式一律进 CSS
- `!important`：只允许出现在 `@layer overrides`
- 非 4 倍数：`font-size` / `padding` / `margin` / `gap` 只取 4 的倍数（字号例外，走令牌）

---

### 9. 交互一致性

**9.1 统一交互原语**

| 原语 | 规则 |
|---|---|
| 点击面 | 原生 `<button>`；非原生（nav-item/config-card）必须 `role="button" tabindex="0"` + Enter/Space |
| 焦点环 | 全站统一 `outline: 2px solid var(--primary); outline-offset: 2px`，禁止 `outline:none` |
| 悬停 | 只改背景/边框，不改尺寸（避免抖动） |
| 过渡 | 只用 `--dur` / `--ease`，时长上限 220ms |
| 危险操作 | 删除必须有确认（当前是二次点击还是 `confirm`？由 `c8` 结果确认） |

**9.2 焦点管理**
- 打开详情弹层：焦点移到 `.detail-close`，`Esc` 关闭，关闭后焦点回到触发按钮
- 侧栏抽屉打开：焦点锁在侧栏内，`Esc` 关闭
- `role="dialog" aria-modal="true" aria-labelledby` 三项补齐（`c8` 已确认缺失）

**9.3 三态设计**（现缺）
每个数据区必须有 `loading` / `empty` / `error` 三态，现在只有「有数据」与「空白」：

```html
<div class="state-block" data-state="loading">骨架</div>
<div class="state-block" data-state="empty">暂无评论</div>
<div class="state-block" data-state="error">加载失败 <button>重试</button></div>
```

**9.4 反馈一致**
保存成功/失败用同一位置的 toast，不混用「行内红字 + alert + 状态卡变色」三套（`c8` 的表单语义里能看出当前用了哪几套）。

---

### 10. 移动端适配

**10.1 断点与行为**（详见 §6 表）

**10.2 触控**

实测 375 档共 **48 个** <44 的目标（1026/1440 为 47 个，差的一个就是只在移动端出现的 `#menuToggle`）：

| 现状尺寸 | 数量 | 处理 |
|---|---|---|
| `nav-item` 227×**39.9** | 7 | 高度改 44（`min-height:44px`） |
| `nav-sub-item` 211×**34.8** | 6 | 高度改 44 |
| `tk-button--text` **25.1×27.1** | 25 | 移进「…」菜单，每项 ≥44 |
| `#menuToggle` / `#themeBtn` / 图标按钮 **36×36** | 3 | 视觉 36，`::before` 扩热区到 44 |
| 评论内链接 高 **16.6** | 7 | 加 `padding-block: 12px`，或用 `::after` 扩热区 |
| 搜索按钮 55.1×31.1 | 1 | 高度 44 |

配置行的开关/复选框热区同样 ≥44（`.ios-toggle` 现为 44×**25**，第 1181 行，高度需用 `::before` 扩到 44）。

**10.3 抽屉侧栏**
现状：`transform: translateX(-100%)` + `.sidebar-overlay`，逻辑已对。需补：
- `overscroll-behavior: contain`（防背景跟着滚）
- 抽屉打开时 `body { overflow: hidden }`
- 关闭后焦点归还汉堡按钮
- `100dvh` 替代 `100%`（iOS 地址栏）

**10.4 配置行降列**
| 档 | `grid-template-columns` |
|---|---|
| XS/SM | `1fr`（布尔项 `1fr 46px`） |
| MD | `minmax(140px,180px) 1fr` |
| LG | `156px minmax(200px,1.15fr) minmax(0,1fr) 128px`（保持现状 4 列） |

**10.5 详情弹层**
XS/SM 全屏（`inset: 0; border-radius: 0`），MD/LG 居中 90%/620px。
现状 `max-height: 82vh` 在移动端会与地址栏打架，改 `85dvh`。

**10.6 评论行**

现状：每条评论 5 个文字按钮，375 档实测 **25.1×27.1**，5 个合计宽 125px，塞在 333px 面板里靠右。
改到 44 触控后 5×44=220，加头像 40 + 内边距 32 已超 333 → **必须收进「…」菜单**：

- 横排保留 1 个主操作（查看），其余 编辑/删除/置顶/显示隐藏 进 `…` 弹出菜单，每项高 44
- `…` 按钮本身 44×44，`aria-haspopup="menu"`、`aria-expanded` 随开合切换
- 桌面档（≥1024）仍可横排 5 个，但每个用 `min-height: 32px; padding-inline: 8px` 保证热区


---

### 11. 替换 / 复用 / 删除 清单

#### 11.1 替换（重写实现，保留视觉意图）

| 部分 | 现状 | 替换为 | 理由 |
|---|---|---|---|
| 6 张 `config-card` | 硬编码 6 份 HTML | `CONFIG_GROUPS` 数组渲染 | 新增分组要改 3 处 |
| 13 个导航项（7 一级 + 6 二级） | 硬编码 | `NAV` 数组渲染 | 同上 |
| `.custom-select` | 200 行手写 | 原生 `<select>` / `<datalist>` | 无障碍与键盘成本过高 |
| `.ios-toggle` | div 模拟 | `input[type=checkbox][role=switch]` | 读屏可识别 |
| `.custom-checkbox` | div 模拟 | 原生 checkbox + `accent-color` | 少 30 行 CSS，少一个状态类 |
| Twikoo 配置行改造 | 搬 DOM + 抢值 | `data-kind` 标记 + CSS | 消除与 Vue 的竞争 |
| `.login-loader` | 图标 + 转圈 | 骨架屏（侧栏 + 内容两条灰块） | 减少布局跳动 |
| 单 768 断点 | 1 档 | 4 档 + 容器查询 | 平板区间无规则 |
| 字号裸值 | `10.5px`/`11.5px` | `--text-2xs` 等令牌 | 非 4 倍数告警主力 |
| 品牌字体 | 声明 Styrene B/Tiempos Text | 按 `c1` 实测结果改用 `-apple-system` 优先，或自带 woff2 | 现在大概率没加载 |

#### 11.2 复用（不动，直接继承）

| 部分 | 说明 |
|---|---|
| 70+ 设计令牌 | 语义命名清晰，只需清 2 个闲置 |
| `.app-layout / .sidebar / .main-area / .topbar / .content-*` 五层骨架 | 结构合理，只换实现（flex → grid） |
| `.detail-*` 弹层结构 | 层级完整，补语义即可 |
| `.status-card` 状态卡 | 保留，改为 `c1` 的引擎状态数据源 |
| FontAwesome 图标体系 | 全站统一，不换 |
| Claude 配色方向 | 珊瑚陶土 + 米白纸，保留 |
| Twikoo 四 tab 的能力（评论/配置/导入/导出） | 保留，只是视觉接管方式改为 CSS |

#### 11.3 删除（移除，不迁移）

| 部分 | 位置 | 理由 |
|---|---|---|
| `<style id="solo-lite-theme-variables">` 整段 | 第 **5068–6201** 行 | 397 个变量 / 348 个零引用；且把圆角从 8/10/18/999 覆盖成 4/8/12/9999 |
| 无效字体栈声明 | `--font-sans` / `--font-serif` / `--font-mono` | 四个首选字体实测全部不存在，声明形同虚设 |
| 登录卡 DOM 残骸 | `.custom-login` 登录后仍占位 | `c3` 显示 0×0 但 91 条结构签名被它占满 |
| `#twikoo .tk-tabs { display:none !important }` | 第 666 行 | 改用 API 切 tab，不留隐藏节点 |
| `startValueSync` 抢值补丁 | JS | 适配层改造后不再需要 |
| `body-single-config` / `config-overview-mode` 双标记 | JS + CSS | 合并进 `data-view` 单状态 |
| 内联 `style="display:none"` | 4 处 | 换 `.is-hidden` |
| `style="position: relative"` | `.nav-submenu` | 已在 CSS 里有同名规则 |
| 主表闲置令牌 2 个 | `--primary-focus` / `--accent-soft` | 全文件 0 处 `var()` 引用 |
| `el-*` 残留样式 | Twikoo 注入的 ElementUI 段 | 被 `@layer twikoo` 覆盖后删除 |
| `.custom-select-empty` 动态节点 | JS | 原生控件不需要 |
| `data-init` 标记 | `.detail-overlay` | 无消费方 |

---

### 12. 实施顺序与验收

| 阶段 | 内容 | 验收 |
|---|---|---|
| P0 | ~~跑 `UIC.all()` 四档视口各一次~~ **已完成**（375/768/1026/1440） | 4 份齐全，`c9` 合计配置行 = 83 ✅ |
| P0.5 | ~~补测 800×600 确认平板区间~~ **已完成**：描述列压成 0px、行溢出 33px | 已被 32px 内边距吸收 → 页面上看不到滚动条，只能从「可见节点 −17/−19/−3/−20/−7/−13」看出 |
| P0.6 | `c7` 增加「内层滚动容器」检测（`.content-scroll` 的 `scrollWidth/clientWidth` 与 `overflow-x`） | 否则类似「被内边距吸收的溢出」永远采不到 |
| P1 | 删第 5068–6201 行外部令牌段 + 修字体栈 + 补字号令牌 + 清 2 个闲置 | `c2` 令牌 54、零引用 0、跨表冲突 0；圆角回到 8/10/18/999 |
| P2 | `@layer` 分层 + 外壳改 Grid + 四档断点 + 触控 44 | `c7` 自研断点 4 条、四档均无横向溢出；`c6` 触控 <44 为 0 |
| P3 | 视图状态机（`data-view`）+ 移除登录卡残骸 | `c3` 无 `[none]` 的登录卡节点 |
| P4 | 数据驱动渲染（`CONFIG_GROUPS` / `NAV`） | 新增一个分组只改数组，`c4` 实例数随数组变 |
| P5 | Twikoo 适配层（`data-kind` + MutationObserver） | 删除 `startValueSync` 后配置读写仍正常 |
| P6 | 控件替换（select/toggle/checkbox） | `c8` 表单控件全部有 label 或 aria |
| P7 | 交互一致性（焦点环、弹层语义、三态） | `c8` 弹层 role/aria-modal 齐全；键盘可完成全流程 |
| P8 | 回归 | 83 个配置项逐个可读可写；保存成功；导入导出可用；四档视口无溢出 |

**回归必测**（重构最易断的四处）：
1. 布尔项开关：`.ios-toggle` 换成原生 checkbox 后，Vue 是否收到 change
2. 下拉项：换成原生 `<select>` 后，`readOriginalValue` 的回填是否还对
3. 分组切换：`data-view` 状态机与 Twikoo 自身 tab 状态是否同步
4. 长度校验：`--text-2xs` 归并后，导航组标题在 375px 下是否换行

---

### 13. 三处决策：已用实测数据定案

| 决策 | 数据依据 | 定案 |
|---|---|---|
| MD 档（769–1023）侧栏形态 | 描述列要可见需 `面板 − 32 > 520` → **视口 > 878px**；800 档实测面板 474.3、描述列 0px | **图标栏 72px**：769 档面板 623px，描述列 71px；配合 2 列布局可完全避开。保持 252px 侧栏在这个区间必崩（878 以下无解） |
| 移动端评论行操作排布 | 5 个文字按钮现为 **25.1×27.1**；改到 44 触控后 `5 × 44 = 220`，加头像 40 + 内边距 32 + 间距已超 333px 面板 | **「…」溢出菜单**：横排保留 1 个主操作（查看），其余 4 项进菜单；每项 ≥44 |
| 是否保留 `.custom-select` 的搜索 | 全站 **2 个** custom-select、**合计 13 个 option**（单个 ≤ 7），且首屏筛选实际用的是原生 `select.tk-admin-comment-filter-type@112×38` | **不保留搜索**，退原生 `<select>` + 外观覆盖。13 个选项的列表不需要输入过滤，手写 200 行（含 focus/click/keydown 三套键盘逻辑）不划算 |

**连带修正**：72px 图标栏与「2 列」必须同时生效。只加图标栏不减列数，769 档 623px 里 4 列虽不溢出（最小 520），但值列只剩 181px＜200px 的下限，长变量名必截；只减列数不换侧栏，内容区仅 443px，2 列各 200px 一样挤。

---

*采集脚本：`ui-collect.js`。本方案中标注「现状」的数字（33 处内联、83 配置行、37 处低对比等）来自 `cm-full-A/B.json` 实测；标注「待确认」的需 `c1–c9` 数据补齐。*
