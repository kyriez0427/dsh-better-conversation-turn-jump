# dsh-better-conversation-turn-jump · 可行性评估与实现方案

> 状态：**v0.1.0 已实现，并已装进本机 profile**（M0–M2 完成；快捷键已决定不做，`Config` 未做）
> 评估对象：DeepSeek Harness `0.3.0-rc.1`（macOS Desktop，profile `desktop`）
> 本文所有结论都来自本机安装版的源码与运行时探测，不是猜测；来源见文末「参考」。
> 视觉验证：当前环境没有浏览器控制，按钮的实际渲染与落点需要人工确认（见 §10）。

---

## 1. 结论

**可行。** 做成一个**纯客户端（Client）插件 bundle**：不需要 Host 端逻辑、不改 DSH 本体、不改 profile 文件。

定位一句话：**DSH 已经有一条「轮次点阵」（竖着的横条轮子），用来绝对定位到任意一轮；本插件在它正上方加一对上下按钮，负责相对移动——上一条 / 下一条。**

- `↑` 回到「我上一次提问」：第一次按落回**本轮**提问的开头，再按继续往更早一条走；
- `↓` 前进到「下一条提问」，到最后一条时再按滚回会话底部；
- 到边界时按钮置灰，而不是按了没反应；
- ~~键盘 `⌘⌥↑` / `⌘⌥↓`~~：**已决定不做**，按钮 + 滚轮足够。

两个前提必须写清楚：

> **1. 宿主没有公开「滚动到某条消息」的 API。** 唯一能做这件事的是 Chat 视图内部的 `scrollToTurn()`，它没有通过 slot props / 服务暴露。插件只能靠渲染出来的 **DOM 契约**（`data-*`）定位行、改 `scrollTop`。
> **2. 轮子本身不是扩展点。** 它是 Chat 视图直接渲染的组件，没有对应 slot；聊天帧里唯一「在转录区旁边」的槽位 `conversation.chat.aside` 已被宿主占用（见 §5.1）。所以按钮用 `shell.overlay`（全帧浮层）+ 实测轮子位置贴上去。

代价是**跨 DSH 版本有失效风险**，用「特性探测 + 优雅降级 + `engines.dsh` 锁定」把风险关起来。

---

## 2. 需求拆解

用户场景：模型回了长文 → 想从回复开头读 → 得手动往上翻，找到自己那条提问；想再看更早/更晚的提问时，只能在右侧/左侧轮子上找那个小横条，一个一个点。

| # | 需求 | 说明 |
|---|---|---|
| R1 | 一键回到本轮提问的顶部 | 不需要瞄准；落点能看到自己的话，回复紧跟其后 |
| R2 | 再按一次回到更早一条 | 连续按可逐条上溯 |
| R3 | `↓` 前进到下一条 | 最后一条时滚到会话底部 |
| R4 | 边界明确 | 最上面一条时 `↑` 置灰 |
| R5 | ~~键盘可达~~ | 已决定不做，改用滚轮手势 |
| R6 | 贴在轮子边上、不挡内容 | 不覆盖转录文本；对话不可见时自动收走；失效时静默隐藏 |

---

## 3. 宿主现有能力调研

### 3.1 轮子（`TurnNavigator`）到底是什么

- 一个点 = 一轮（turn），固定 10px 间距的横条，竖排在聊天列**左侧槽沟**里：`left: 12px`，宽 28px，垂直居中对齐「滚动视口减去吸底输入区」这条带（`--turn-rail-band`），高度上限 420px。
- 点击某一轮 = 把该轮起点行放到视口顶部往下 **24px**（`scrollToTurn` → `align(row, 24, turn)`）。
- 该轮历史还没加载时，会先 `loadThrough(seq)` 拉一页再落点。
- 只有 `items.length >= 2` 才渲染；窄窗口下由容器查询把它藏掉（`@container (width < 48px)`）。
- 点阵是**虚拟化**的：只挂载可见范围内的 mark，所以「点上一个/下一个 mark」这种取巧做法不可靠。

### 3.2 已有的其他控件

- 回到底部：右下角 34px 圆形按钮，`bottom: 16px + --dsh-composer-height`，只在不在跟随状态时出现。

### 3.3 缺口

| 能力 | 宿主现状 | 本插件 |
|---|---|---|
| 绝对定位到第 N 轮 | 有（点阵，需瞄准） | — |
| **相对移动：上一轮 / 下一轮** | **无** | ✅ R2 / R3 |
| 一键回到「本轮提问」 | 无（要先找到自己那个点） | ✅ R1 |
| 边界可见（置灰） | 无 | ✅ R4 |
| ~~键盘直达~~ | 无 | ❌ 不做（改用滚轮手势） |

---

## 4. 技术路线取舍

| 路线 | 可行性 | 结论 |
|---|---|---|
| A. 公开 API 跳转 | `ChatViewInjected` 只有 `loadOlder / consumeOlder / loadThrough / chatScroll.save·read`，**没有滚动 API** | ❌ |
| B. 替换 Chat 视图 / 流渲染 | 单占位，换掉等于重写整条聊天流（折叠、动画、分页、锚定全丢） | ❌ |
| C. 客户端插件 + DOM 适配层 | 宿主渲染了 `data-*` 标记，`scrollTop` 可直接改 | ✅ 采用 |
| D. 上游加扩展点 | 最干净，但要等发版 | 🔜 §11 |

DOM 依赖全部集中在 `rail-dom.ts` 一个适配层里，上层只认 `railAnchor()` / `promptRows()` / `jumpTo(row)`。

---

## 5. 方案设计

### 5.1 放在哪

**结论：注册到 `shell.overlay`，用固定定位贴在轮子正上方。**

先排除掉三个看起来更自然的选择：

| 候选 | 为什么不行 |
|---|---|
| 注入轮子内部 | 轮子不是 slot，是 Chat 视图直接渲染的私有组件，没有任何插入点 |
| `conversation.chat.aside`（「转录区旁边的占位」） | **已被占用**：运行时探测显示该槽位已有宿主 occupant（`single` 槽，注册即替换），且 `replaceRisk: shadows-shipped-ui`——注册进去会把宿主自己的面板顶掉 |
| `conversation.composer.dock`（输入框下方） | 能用、也稳，但不在轮子边上，不符合「贴着轮子」的要求 |

`shell.overlay` 的实测契约：全帧浮层、在每一列之上、滚动容器之外、**层本身点击穿透**（条目自己开 `pointer-events: auto`），并且是**增量**槽位（新 id 并列添加，不替换任何宿主条目）。这正好适合一个「浮在聊天列左沟里的小控件」。

放置规则：

```
abort if 对话可见区不存在（不是会话面板 / 面板被别的页面盖住）
rail  = 聊天帧内、含 button[data-index] 的那个 nav      // 轮子
abort if rail 不存在（<2 轮、窄窗口被容器查询藏掉）→ 控件隐藏

两个各 28px 的按钮，左边与 rail 对齐，**分别扣在横条的两端**：
`↑` 在 rail 顶部再往上 4px，`↓` 在 rail 底部再往下 4px —— 视觉上就是这条
「轮子」的首尾端帽，两端的按钮随横条长短、随窗口大小一起自适应。

放得下的原因：宿主把 rail 高度封顶在「带高 - 64」，也就是上下各预留 32px，
而 28px 按钮 + 4px 间距正好 32px。极端情况下把按钮夹回带内；如果两者会
互相重叠，整个控件隐藏（宁可没有也不叠在一起）。

水平对齐按**普通横条**的左边缘来定，不按列中心、也不按当前那条长条：横条
列宽 28px，里面的横条 `left: 0`、`transform-origin: left center`（左对齐、
从左边缩放），静止横条是 `20px × scaleX(0.6) = 12px`，只有当前轮涨到 20px。
箭头图形画满 14px，与 12px 横条几乎同宽，左边缘对齐：
`left = rail.left - (28 - 14) / 2`（按钮左移 7px）。

垂直方向按**横条行本身**量，不按列的外框：列在两端各有 1px 内缩，若按外框
算，两个箭头到横条的视觉距离会差 1px。所以取第一个/最后一个 `button[data-index]`
的 rect 作为上下的锚点（列可滚动时退回外框），两个间距因此严格相等：
`up.top = 首条.top - 4 - 28`、`down.top = 末条.bottom + 4`。
```

为什么用**实测 rail 位置**而不是算：轮子高度随轮数变化（10px/轮，上限 420px），位置是按「带高的一半 - 自身高的一半」算的；只有实测才跟得上轮数变化、输入框增高、侧栏折叠。

**轮子不存在时的回退**：只有一轮（`items.length < 2`）时没有端帽可扣，两个按钮退化成同一条左沟里居中相邻的一对——这是「一条超长回复」这个最核心场景（此时轮子本来就不渲染），没有回退的话功能恰好在最需要的时候消失。窄窗口把轮子藏掉时则直接隐藏（见 §5.5）。

### 5.2 序列从哪来

导航序列（第几条提问）**与几何位置同源，都来自 DOM 行**：

```
rows = 当前对话的 scrollport 内，[data-chat-flow-kind="user"] 的顶层行（排除 group 内嵌、[hidden]）
```

理由：顺序和几何必须同源，否则「快照 12 条、DOM 挂 5 条」会让相邻关系错位；挂载窗口本身就是天然边界；也不需要订阅 Chat 快照（免去流式输出时每个 token 触发重算）。

代价（写进文档，不隐藏）：`m` 是**当前已挂载**的提问数，不是全会话总轮数。

### 5.3 点击规则（无状态，纯几何）

实现里**不保存游标**：每次点击都按当前几何重算。这样手动滚动、窗口变化、新消息追加都不会让位置漂移，也不需要「程序化滚动要不要重置游标」这类状态机。

- 阅读线 = `scrollTop + 24`（与落点偏移一致）。
- `prev` = 内容 top ≤ 阅读线的最后一条提问，但**排除恰好压在线上 8px 以内的那条**——说明你已经站在这条提问上，再按就该去更早一条。
- `next` = 内容 top ≤ 阅读线 + 4 的最后一条提问。

| 场景 | 点 `↑` 的目标 | 点 `↓` 的目标 |
|---|---|---|
| 正在读本轮长回复 | 本轮那条提问（`prev`） | 下一条提问（`next + 1`） |
| 已停在提问 i 顶部 | i-1（i 被「压线排除」跳过） | i+1 |
| 在第一条提问 | 置灰 | 正常 |
| 在最后一条提问 | 正常 | 滚到底部 |
| 在顶部、所有提问都在下方 | 置灰 | 第一条提问 |

关键：**第一次按 `↑` 一定先回到「你正在读的这一轮的那条提问」**，第二下才继续往更早翻——否则本来要找的那条会被跳过。`↓` 是对称的「往前走一条」。

底部被夹住的情况（内容不足一屏、提问无法真的顶到 24px）也会正确向上走：此时提问行落在阅读线下方，`prev` 自然退到前一条。

**滚轮/触控板手势**：光标停在点阵列上（含两个端帽，左右各放宽 8px）时，垂直滚动 =
上一条 / 下一条。判定做成纯函数 `wheelStep()`：位移累加到 4px 就触发（拨一下立刻跳，
不用先滚一段），一次手势只触发一次（`fired` 闩锁），否则触控板的惯性尾巴会把一次滑动
变成连跳好几条。

「一次手势」的边界靠三条规则判定（任一成立即视为新手势、重新武装）：
静默 > 30ms；方向反转；**速度突然变大**——惯性只会越滚越慢，所以「比上一个事件快
1.6 倍以上」说明手指又拨了一下。第三条是关键：新手势往往接在惯性尾巴上、中间没有
静默间隔，只靠静默判定会要求用户等惯性完全停下。命中时 `preventDefault()`，所以点阵
自己不会再被滚（轮次极多时点阵内部滚动会被接管，这是这个手势的代价）。

门槛取 4px 的原因：不同设备「一格」的 delta 差异很大——Chromium/macOS 的物理鼠标一格
约 4px，Windows 约 100px，行模式滚轮按 16px/行归一化。门槛高于 4px 时，macOS 鼠标要转
好几格才跳一步（14px 门槛下转 5 格一次都不跳）。代价是极快速连续旋转（相邻两格间隔
< 30ms，约每秒 30 格以上）会被当成同一手势合并；正常手速（50ms 以上）不受影响。

两个边界补丁（UX 评审后加）：

- **不做无效移动**：按钮是否可点在「算完目标位置、和当前 `scrollTop` 比过」之后才决定——目标位移 < 4px 就置灰，避免「按了没反应」的死按钮。
- **历史没加载完不算死路**：如果最上面那条提问已在阅读线、而转录区还有「加载更早」可点，`↑` 改为滚到顶部让宿主去拉那一页，按钮文案同时变成「加载更早的提问」（有历史）而不是「没有更早的提问」。

### 5.4 落点算法

```
row      = 目标用户行
scroller = 对话根 [data-conversation-session] 内
           [data-conversation-region="chat"] [data-conversation-scroll]

top = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top
      + scroller.scrollTop - 24          // 与宿主 scrollToTurn 的 24px 对齐一致
scroller.scrollTo({ top, behavior: reduced-motion ? 'instant' : 'smooth' })
```

`↓` 越过最后一条时：`scroller.scrollTo({ top: scroller.scrollHeight, behavior })`，等价于宿主的「回到底部」。

细节：

- 用 `scrollTop`，不用 `scrollIntoView`（后者会连带滚外层容器）。
- 在 `requestAnimationFrame` 里执行，避开折叠/展开动画（`data-chat-motion`）测到的中间值。
- 只有「用户自己」的滚动才重置游标：监听 `wheel` / `touchstart` / 方向键，而不是所有 `scroll` 事件（否则自己的平滑滚动会把游标清掉）。
- 程序化滚动是否会暂停宿主 follow-tail：按 `use-chat-viewport.ts` 的 `readScroll()` / `movedByReader` 逻辑**应当**会，但 **M1 必须实测**；若没有，则滚动后主动补一次位置。
- 位置同步：浮层与对话是两棵独立的 DOM，靠 `ResizeObserver`（帧、rail、composer 区）+ 低频定时校正（约 4 次/秒，仅在值变化时写样式）。轮子是吸住不随滚动移动的，所以滚动本身不触发重算。

### 5.5 可见性（R6）

| 条件 | 表现 |
|---|---|
| 对话不可见（在插件页 / 设置页 / 无会话） | 隐藏 |
| 当前挂载的用户行 = 0 | 隐藏 |
| 左沟宽度 < 44px（会压到正文） | 隐藏 |
| 无轮子且左沟 < 52px（宿主自己也没地方画轮子） | 隐藏，不做回退 |
| 可导航带高 < 78px | 隐藏 |
| 轮子不存在（<2 轮 / 窄窗口） | **回退**：左沟垂直居中 |
| 轮子上下都塞不下 | 隐藏 |
| `↑` 与 `↓` 都无处可去 | 隐藏 |
| 跨版本 DOM 契约不成立 | 隐藏 + 控制台一条告警 |

可配置：

```yaml
config:
  offsetPx: 24        # 落点顶部留白，与宿主 scrollToTurn 对齐
  gapPx: 8            # 控件与轮子的间距
  smooth: true        # 关闭后一律瞬时跳转（reduced-motion 仍会覆盖）
  visibility: auto    # auto | always | never
```

### 5.6 视觉与可访问性

- 尺寸/左边缘与轮子对齐（28px 宽、left 12px），并且扣在轮子两端，视觉上就是轮子的端帽。
- 颜色/圆角/描边/阴影全走 `--dsw-alias-*` 与 `--dsw-elevation-*`（和回到底部按钮同一套），亮暗自动跟随。
- 两个原生 `<button type="button">`，`aria-label` 说清是「上一条提问」而非「向上滚动」；`disabled` 用原生属性（读屏可识别），不只靠变灰。
- `prefers-reduced-motion: reduce` → 瞬时跳转（不做快捷键提示）。
- 文案走 `ctx.locale`，v1 至少 `en` + `zh`。
- 浮层层本身点击穿透，只有按钮区域接收指针。

### 5.7 空操作安全

找不到对话、找不到轮子、找不到行、属性缺失 → 不抛错，只记一次 `[dsh-better-conversation-turn-jump] unsupported DOM contract`，控件保持隐藏。功能消失，页面不会坏。

### 5.8 性能与尺寸 / 分辨率兼容（v0.1.2 优化）

- **一次测量**：一轮只读一次 scrollport rect；相邻行用二分查找（行 top 单调），
  长会话从「每行一次布局读取」降到 `O(log n)`，滚动时不再逐行测。
- **单一事实源**：渲染和点击用的是同一份 `plan()`，不会出现「按钮亮着、落点却是另一条」。
- **亚像素**：样式写小数 px（跟得上 rail 自己的小数位置），变更签名按整 px 取整，
  既不在 1px 内来回抖，也不会无谓重渲染。
- **轮询**：300ms 一次，`document.hidden` 时跳过；`visibilitychange` 回来立即同步；
  滚动事件用 rAF 合并。
- **观察**：`ResizeObserver` 同时盯 scrollport、rail、composer 三处——输入框变高、
  轮数变化、侧栏/会话面板开合都会立刻重算。
- **分辨率/缩放**：显示器 DPR 切换与浏览器缩放不一定触发 resize / ResizeObserver，
  由 300ms 轮询兜底；所有尺寸都是 CSS px，不依赖 DPR。
- **降级阈值**：左沟 < 44px 隐藏；无轮子且左沟 < 52px 隐藏；可用带高 < 78px 隐藏；
  两个端帽会重叠时隐藏。
- **滚轮的兼容细节**：带修饰键的滚动（`Ctrl`/`Cmd`/`Alt`/`Shift`）一律放行——触控板
  捏合缩放就是 `ctrl+wheel`，而且别的插件或宿主可能绑 `Alt+滚轮` 之类的逻辑；只有
  无修饰键的滚动才算我们的。`deltaMode` 为行/页时按 16px/行、视口高/页换算成像素，
  再进手势判定。
- **不做的事**：不给行列表加缓存（失效条件多、语法树变化时容易锁死旧数据），
  不把轮询换成 `MutationObserver`（监听整棵聊天树更贵也更脆）。
- **可移植性**：所有宿主标记集中在 `SEL` 一处，换 DSH 版本只改这张表；动作只有
  `go()` 一个出口（将来若要别的触发方式，就是再调它一次）；布局决策集中在 `measure()`。
- **时钟**：滚轮判定统一用 `performance.now()`，不混用 `event.timeStamp`（不是所有
  浏览器都在同一时间基准上）。
- **浮层尺寸**：入口层用 0×0 的 fixed 容器（子元素按视口坐标绝对定位），避免一个
  覆盖整页、实际不可点的空元素进入可访问性树。

---

## 6. 包结构

```
dsh-better-conversation-turn-jump/
├── package.json          # name/exports/files + dsh.bundle.patch + dsh.client + engines.dsh
├── cordis.patch.yml      # - insert: [{ id: dsh-better-conversation-turn-jump, name: <pkg>, config: {} }]
├── index.js              # Host 半边：export function apply() {}（无 Host 逻辑，仅占位）
├── client.js             # 浏览器半边：window.__ModuleLoader__.load({ id, factory(require) })
├── locale/{en,zh}.json   # meta.title / meta.description / 按钮文案
├── icon.svg              # 原创图标，< 256 KiB
└── docs/
    ├── DETAIL.md         # Plugins 详情页文档
    └── preview.svg       # 可选单图预览
```

`package.json` 关键字段：

```json
{
  "name": "dsh-better-conversation-turn-jump",
  "version": "0.1.0",
  "type": "module",
  "exports": { ".": "./index.js", "./client": "./client.js",
               "./locale/*.json": "./locale/*.json", "./icon": "./icon.svg" },
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": { "platform": "web", "immediately": true,
                "inject": ["@deepseek-ai/dsh-client-ui-chat",
                           "@deepseek-ai/dsh-client-ui-conversation",
                           "@deepseek-ai/dsh-client-ui-layout"] }
  },
  "engines": { "dsh": "^0.3.0-rc.1" }
}
```

> `engines.dsh` 用运行版本作下界，预发布后缀要原样复制（`^0.3.0-rc.1`；写 `^0.3.0` 反而装不上）。

---

## 7. DOM 契约核对表（0.3.0-rc.1 实测）

| 选择器 / 属性 | 用途 | 出处（`packages/client/…`） |
|---|---|---|
| `nav` 内的 `button[data-index]` | **轮子**：定位锚点，也是「轮子是否存在」的探测点 | `ui-chat/src/client/chat/TurnNavigator.tsx:62-70` |
| `[data-conversation-scroll]` | 真正的滚动容器（输入框吸底那层） | `ui-conversation/src/client/skeleton/ConversationContent.tsx:228` |
| `[data-conversation-session]` / `[data-conversation-region="chat"]` | 会话根 / 聊天区范围，隔离多标签 | 同上 `:221`、`:222` |
| `[data-chat-flow-kind]` | 行类型（`user` / …），**导航序列来源** | `ui-chat/src/client/chat/ChatNodeSeat.tsx:166-174` |
| `[data-chat-node-key]` | 行 → 节点 key，游标与精确定位 | 同上 |
| `[data-chat-turn]` | 行 → 轮次号，调试/兜底 | 同上 |
| `[data-chat-history]` | 是否有「加载更早」段（历史是否全量） | `ui-chat/src/client/chat/ChatView.tsx:270` |
| 24px 顶部对齐 | 与宿主 `scrollToTurn()` 一致 | `ui-chat/src/client/chat/use-chat-viewport.ts:767-772` |
| 轮子几何 | `left: 12px`、宽 28px、垂直居中于 `--turn-rail-band` | `ui-chat/src/client/chat/TurnNavigator.module.css:24-50` |

只读参考、插件不依赖：回到底部按钮（`ChatView.tsx:317-328`）、`shell.overlay` 的宿主条目（`file-drag.feedback`、`context-menu` 等 22 个）。

---

## 8. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| **DOM 契约属于内部实现**，升级可能改 `data-*` | 功能失效 | 单点适配层 + 启动时特性探测 + 失败即隐藏 + `engines.dsh` 限版 |
| **轮子被隐藏**（<2 轮 / 窄窗口容器查询） | 没有贴靠锚点 | 回退到同一条左沟里垂直居中，保证「单条超长回复」这个主场景可用 |
| **浮层与对话两棵 DOM**，位置需同步 | 按钮错位/漂移 | 实测 rail rect + `ResizeObserver` + 约 4 次/秒的低频校正（值变才写样式）；滚动不触发重算（轮子吸住） |
| 侧栏折叠 / 会话面板开合改变帧位置 | 按钮横向错位 | 观察帧与 rail 的 rect，而不是缓存常量 |
| 多个对话实例同时挂载（分屏/子代理视图） | 按钮贴错聊天列 | 只认「可见且尺寸非零」的那个 `[data-conversation-region="chat"]` |
| **行序列随挂载窗口变化**（追加、历史分页） | 游标错位 | 游标按 node key 记，每次点击重新校验 |
| 更早提问不在已加载窗口 | `↑` 到顶无处可去 | 置灰；后续可选「先加载更早一页再跳」（v2） |
| 宿主改 24px 对齐语义 | 落点偏移 | `offsetPx` 放 `Config` |
| 程序化滚动与 follow-tail 打架 | 跳过去又被拽回 | M1 实测；必要时滚动后补一次位置 |
| ~~`ctx.shortcuts` 可注入性~~ | — | 已决定不做快捷键，这条风险取消 |

---

## 9. 里程碑

| 阶段 | 内容 | 状态 |
|---|---|---|
| **M0 脚手架** | bundle 四件套、locale、图标、DETAIL | ✅ `install_bundle` 返回 `applied`，浮层条目 active |
| **M1 贴上去 + 单步** | rail 测量与贴靠、回到本轮提问 | ✅ 已实现，落点待人工确认 |
| **M2 双向导航** | 序列、边界置灰、`↓` 到底、可见性、主题/文案 | ✅ 已实现（无状态几何规则） |
| ~~M3 快捷键~~ | `ctx.shortcuts` 两条可改键命令 | ❌ 不做（用户决定：按钮 + 滚轮已够） |
| **M4 固化** | `Config`（offsetPx / smooth / visibility）、兼容自检、计数 | ⏳ 未做 |

---

## 10. 验证清单

1. 只有 1 轮（宿主轮子不渲染）→ 控件不出现，页面正常。
2. 超长回复滚到中段 → 点 `↑` 回到本轮提问 → 再按逐条上溯 → 第一条置灰。
3. 连按 `↓` 逐条前进；最后一条再按平滑滚到底。
4. 中途手动滚轮后再按 `↑`，回到「当前轮提问」而不是错位一两条。
5. 新消息追加后立刻按 `↑`，游标不跳到旧位置。
6. 输入框变高 / 窗口缩放 / 侧栏折叠 → 按钮仍贴在轮子上方。
7. 打开会话面板、切到插件页 → 按钮收走；切回对话恢复。
8. 窄窗口（轮子被容器查询隐藏）→ 按钮一起隐藏。
9. 亮/暗主题、`prefers-reduced-motion`、离线态点击不报错。
10. 卸载插件后无残留 DOM/监听（`ctx.effect` 清理）。

---

## 11. 更干净的上游方案（建议后续做）

1. 给 `ChatViewInjected` 补 `chatScroll.jumpToTurn(turn | 'latest' | 'next' | 'prev')`：插件不再依赖 `data-*`，还能拿到全会话总轮数。
2. 或者给轮子开一个扩展 slot（例如 `conversation.chat.rail`），让「上一轮/下一轮」这类伴生控件有正式座位，不必用浮层贴位置。

两个都需要改 DSH 本体并发版，不作为 v1 前置条件。

---

## 12. 参考（本机 0.3.0-rc.1 安装版）

- `packages/client/ui-chat/src/client/chat/ChatView.tsx`（视图结构、轮子、回到底部、历史段）
- `packages/client/ui-chat/src/client/chat/TurnNavigator.tsx` / `.module.css`（轮子的 DOM、几何、虚拟化）
- `packages/client/ui-chat/src/client/chat/use-chat-viewport.ts`（`scrollToTurn`、`align(…, 24)`）
- `packages/client/ui-chat/src/client/chat/ChatNodeSeat.tsx`（行上的 `data-chat-*`）
- `packages/client/ui-chat/src/client/contract/slots.ts`（`ChatViewInjected`、`conversation.chat.aside` 契约）
- `packages/client/ui-conversation/src/client/skeleton/ConversationContent.tsx`（`[data-conversation-scroll]`）
- `packages/client/ui-conversation/src/client/apply.ts`（`ctx.inject(['shortcuts'], …)`）
- `packages/client/shortcuts/src/client/types.ts`（`ShortcutCommand` / `Shortcuts`）
- 运行时探测：`cordis_inspect` → `Slots.listSubTree`（`shell.overlay` 占用情况、`conversation.chat.aside` 已有 occupant、composer.dock 的 standardProps）、`Runtime.getVersion` = `0.3.0-rc.1`
