# 回到上次提问 · 可行性评估与实现方案

> 状态：**设计阶段（尚未写插件代码）**
> 评估对象：DeepSeek Harness `0.3.0-rc.1`（macOS Desktop，profile `desktop`）
> 本文所有结论都来自本机安装版的源码与运行时探测，不是猜测；来源见文末「参考」。

---

## 1. 结论

**可行，工作量不大。** 适合做成一个**纯客户端（Client）插件 bundle**：不需要 Host 端逻辑、不改 DSH 本体、不改 profile 文件，装好即用。

功能形态定为**一对上下按钮**：

- `↑` 回到「我上一次提问」——第一次按回到本轮提问的开头，再按继续往更早的提问走；
- `↓` 前进到「下一条提问」，到最后一条时再按就滚回会话底部。

但有一个必须先讲清楚的前提：

> **宿主没有公开「滚动到某条消息」的 API。** 唯一能做到这件事的是 Chat 视图内部的 `scrollToTurn()`，它没有通过 slot props / 服务暴露出来。
> 所以插件只能靠宿主渲染出来的 **DOM 契约**（`data-*` 属性）来定位行、改 `scrollTop`。
> 这条路今天能走通（已逐条核对源码），代价是**跨 DSH 版本有失效风险**，需要用「特性探测 + 优雅降级 + `engines.dsh` 锁定」把风险关起来。

另一个重要发现：**宿主其实已经有一半功能了**——聊天区右侧有一条逐轮（turn）跳转的点阵导航条。所以本插件不是从零造轮子，而是补上它缺的那口气：**一键、无需瞄准、键盘可达、可连续上下走**。

---

## 2. 需求拆解

用户场景：模型回了长文 → 想从回复开头读 → 得手动往上翻，找到自己那条提问 → 顺便确认「我上一条说了什么」；再想跳回更早或更晚的提问时，仍然只能手动滚。

| # | 需求 | 说明 |
|---|---|---|
| R1 | 一键回到本轮提问的顶部 | 不需要瞄准、不需要找；落点能看到自己的话，回复紧跟其后 |
| R2 | 可连续向上 | 再按一次回到更早一条提问，依此类推 |
| R3 | 可向下前进 | 回到下一条提问；已经是最后一条时滚到会话底部 |
| R4 | 边界明确 | 最上面一条时 `↑` 置灰（不再是「按了没反应」） |
| R5 | 主题/键盘友好 | 跟随亮暗色；`⌘⌥↑ / ⌘⌥↓` 可改键 |
| R6 | 不打扰 | 没有可导航内容时不出现；失效时静默隐藏，不报错 |

---

## 3. 宿主现有能力调研（先别重复造）

### 3.1 已有的：右侧 turn 导航条

`ChatView` 在每个会话里渲染了一条 `TurnNavigator`：固定间距的小点，一个点 = 一轮（turn）。

- 点击 = 跳到该轮起点，对齐方式是把该轮的锚点行放在滚动视口顶部往下 **24px**（`scrollToTurn` → `align(row, 24, turn)`）。
- 该轮历史还没加载时，会先 `loadThrough(seq)` 把历史拉进来再落点。
- 但：`items.length < 2` 时整条 rail 直接 `return null`；点很小、数量多时要点得准；只有「点某个点」这一种动作，没有「上一条 / 下一条」的相对移动，也没有键盘入口。

### 3.2 已有的：回到底部按钮

不在跟随状态时，聊天右下角会出现一个向下的箭头按钮（`chat.toBottom` / `scroll.returnToBottom`）。

### 3.3 结论：缺口在哪

| 能力 | 宿主现状 | 本插件补什么 |
|---|---|---|
| 跳到某一轮开头 | 有（点阵，需瞄准） | — |
| **一键回到本轮提问** | **无** | ✅ R1 |
| **相对移动：上一条 / 下一条提问** | **无** | ✅ R2 / R3 |
| **边界可见（置灰）** | 无 | ✅ R4 |
| 键盘直达 | 无 | ✅ R5 |
| 没有可导航内容时自动收起 | 无 | ✅ R6 |

> 注意：**不要**去替换 `conversation.view` 或 `conversation.chat.flow` 槽位。那两个是单占位（single），换掉就等于自己重写整个聊天流，会丢掉折叠、动画、分页、历史锚定等全部宿主能力。正确做法是**在旁边加一个入口**。

---

## 4. 技术路线取舍

| 路线 | 可行性 | 结论 |
|---|---|---|
| A. 用公开 API 跳转 | `ChatViewInjected` 只给了 `loadOlder / consumeOlder / loadThrough / chatScroll.save·read`，**没有滚动 API** | ❌ 不可行 |
| B. 替换 Chat 视图/流渲染 | 技术上能做，但要求重写宿主全部行为 | ❌ 不划算 |
| C. 客户端插件 + DOM 适配层 | 宿主渲染了稳定的 `data-*` 标记；`scrollTop` 由浏览器直接改 | ✅ **采用** |
| D. 推上游加一个公开 API | 最干净，但要等 DSH 发版 | 🔜 后续（见 §11） |

选 C：**所有 DOM 依赖集中在一个 `chat-dom.ts` 适配层里**，上层业务代码只认 `promptRows()` / `jumpTo(row)` 这类语义化函数。将来宿主改标记或上游给 API，只改这一层。

---

## 5. 方案设计

### 5.1 形态

**入口 1（v1 必做）：Composer 下方的上下按钮**

槽位：`conversation.composer.dock`（"Composer 卡片下方的常驻条目"，`list` 槽，session 作用域，宿主自己在这里放了 `activity` / `usage` 两个条目）。
选它的理由：宿主已在同位置放了同风格的药丸；滚动时 composer 是吸底的，按钮因此永远在手边；`replaceRisk: none`，不抢任何宿主 UI。

一个紧凑的两段式控件：

```
┌────┬────┐
│ ↑  │ ↓  │        ↑ = 上一条提问（⌘⌥↑）   ↓ = 下一条提问（⌘⌥↓）
└────┴────┘
```

- 两个原生 `<button type="button">`，`aria-label` 说清楚是「上一条提问」而不是「向上滚动」。
- 到达边界时 `disabled` + 视觉置灰（宿主 token 里的 disabled 前景色），**不是隐藏**——隐藏会让人以为功能坏了。
- 可选中间计数 `n/m`（见 5.5 的 `counter` 配置），用来告诉用户「现在在哪、还有几条」。

**入口 2（v1.1）：快捷键**

用 `ctx.shortcuts.register({...})` 注册两条**可由用户在「设置 → 快捷键」里改键**的命令：

- `jump-to-last-prompt.prev` → 默认 `⌘⌥↑`（Windows/Linux `Ctrl+Alt+Up`）
- `jump-to-last-prompt.next` → 默认 `⌘⌥↓`

宿主自己的会话插件就是这么接的（`ui-conversation/src/client/apply.ts` 里 `ctx.inject(['shortcuts'], …)`）。默认键只是建议值，注册时如果和已有命令冲突，服务会拒绝——届时换一组。

**入口 3（不做）：** 在每条用户消息的 `conversation.chat.user-actions` 里加「定位到此」。有了上下按钮就不需要了。

### 5.2 序列从哪来

**导航序列（「第几条提问」）与几何位置统一来自 DOM 行**，不混用快照：

```
rows = 当前 scrollport 内，[data-chat-flow-kind="user"] 的顶层行（排除 group 内嵌、[hidden]）
```

理由：

1. 顺序和几何必须同源，否则会出现「快照里有 12 条、DOM 只挂了 5 条 → 算出的相邻关系错位」。
2. 挂载窗口本身就是天然边界：没加载的历史本来也跳不过去。
3. 不用订阅 Chat 快照，避免流式输出时每来一个 token 就触发一次组件重算。

代价（写进文档，不隐藏）：计数 `m` 是**当前已挂载**的提问数，不是全会话总轮数。所以 `counter` 默认 `auto`——只有历史已全量加载（DOM 里没有 `[data-chat-history]` 那条「加载更早」）时才显示 `n/m`。

### 5.3 游标语义与点击规则

游标（cursor）记录「用户现在站在哪条提问上」，**以 node key 记录而不是下标**（新消息追加、历史分页都会让下标漂移）。

游标有两种状态：`null`（跟随阅读位置）和某条提问的 key（粘滞）。

阅读位置 = 滚动视口顶线（`scroller.scrollTop + 24`，与落点偏移一致）。
`base` = 顶线**上方或压线**的最后一条提问 = 「你正在读的这一轮是谁问的」。

| 场景 | 游标 | 点 `↑` | 点 `↓` |
|---|---|---|---|
| 正在读本轮长回复（顶线在提问 i 下方很远处） | `null` | 跳到提问 **i**（本轮提问） | 跳到提问 i+1；没有就滚到底部 |
| 已经停在提问 i 顶部 | `i` | 跳到 i-1；没有就置灰 | 跳到 i+1；没有就滚到底部 |
| 手动滚动 / 滚轮 / 触摸 / 键盘翻页 | 重置为 `null` | 回到「以阅读位置为准」 | 同左 |
| 顶线在所有提问之上（窗口最顶端） | `null` | 置灰（上面没有） | 跳到第一条提问 |

关键点：**第一次按 `↑` 一定先回到「你正在读的这一轮的那条提问」**，而不是跳过它去上一条——这正好对上最初那个痛点；从第二次开始才是「继续往上翻」。`↓` 则是对称的「往前走一条」。

游标失效保护：每次点击都用 key 重新在 `rows` 里查一次；key 不在（被分页裁掉、会话切换）→ 当作 `null` 处理。

### 5.4 落点算法

```
row      = 目标用户行
scroller = 自身 DOM 的 closest('[data-conversation-session]') 内
           querySelector('[data-conversation-region="chat"] [data-conversation-scroll]')

top = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top
      + scroller.scrollTop - 24          // 与宿主 scrollToTurn 的 24px 对齐保持一致
scroller.scrollTo({ top, behavior: reduced-motion ? 'instant' : 'smooth' })
```

`↓` 越过最后一条时：`scroller.scrollTo({ top: scroller.scrollHeight, behavior })`，等价于宿主的「回到底部」。

细节：

- **用 `scrollTop`，不用 `scrollIntoView`**：后者会连带滚动外层容器，行为不可控。
- **在 `requestAnimationFrame` 里执行**：避开宿主折叠/展开动画期间（`data-chat-motion`）测到的中间位置。
- **程序化滚动与游标**：只有「用户自己」的滚动才重置游标——监听 `wheel` / `touchstart` / 方向键等手势，而不是所有 `scroll` 事件（否则自己的平滑滚动会把游标清掉）。
- **不阻止宿主逻辑**：程序化滚动会触发 `scroll` 事件，按宿主 `use-chat-viewport.ts` 的 `readScroll()` / `movedByReader` 逻辑，应被判定为「读者移动」并暂停 follow-tail —— 这正是想要的效果（读的时候不要被流式输出拽走）。**M1 必须实测确认**，若未暂停则需在滚动后主动补一次位置校正。

### 5.5 显示条件（R6）

| 条件 | 显示 |
|---|---|
| 当前会话没有任何用户提问（新会话） | 隐藏 |
| 只有 1 条提问，且本轮回复没超出视口（没什么可跳的） | 隐藏（`visibility: 'auto'`） |
| ≥2 条提问，或单条提问但内容已超出视口 | **显示** |
| 跨版本 DOM 契约不成立 | 隐藏（只打一条告警） |

可配置：

```yaml
config:
  visibility: auto      # auto | always | never
  counter: auto         # auto | always | never   （auto = 历史全量加载时才显示 n/m）
  offsetPx: 24          # 落点顶部留白，和宿主 scrollToTurn 对齐
  smooth: true          # 关闭后一律瞬时跳转（也会被 reduced-motion 覆盖）
```

### 5.6 视觉与可访问性

- 颜色/圆角/字号全部走宿主主题 token（`--dsw-alias-*`），亮暗自动跟随，不写死颜色。
- 高度与 `activity` / `usage` 两个药丸一致；不做浮层、不 portal、不写宿主 DOM。
- `prefers-reduced-motion: reduce` → 瞬时跳转（与宿主 `preferredScrollBehavior()` 的判断一致）。
- 文案走 `ctx.locale`，v1 至少 `en` + `zh`。
- 焦点可见；`disabled` 状态用原生属性（可被读屏识别），不是仅靠样式变灰。
- 按钮的 `title` 里带上快捷键，和宿主工具栏的提示习惯一致。

### 5.7 空操作安全

- 找不到行 / 找不到 scrollport / 属性缺失 → **不报错、不抛异常**，只在 console 里记一次 `[jump-to-last-prompt] unsupported DOM contract`，控件保持隐藏。
- 这是「跨版本失效」的兜底：功能消失，但页面不会坏。

---

## 6. 包结构

```
dsh-jump-to-last-prompt/
├── package.json          # name/exports/files + dsh.bundle.patch + dsh.client + engines.dsh
├── cordis.patch.yml      # - insert: [{ id: jump-to-last-prompt, name: <pkg>, config: {} }]
├── index.js              # Host 半边：export function apply() {}（本插件无 Host 逻辑，仅占位）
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
  "name": "dsh-jump-to-last-prompt",
  "version": "0.1.0",
  "type": "module",
  "exports": { ".": "./index.js", "./client": "./client.js",
               "./locale/*.json": "./locale/*.json", "./icon": "./icon.svg" },
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": { "platform": "web", "immediately": true,
                "inject": ["@deepseek-ai/dsh-client-ui-chat",
                           "@deepseek-ai/dsh-client-ui-conversation"] }
  },
  "engines": { "dsh": "^0.3.0-rc.1" }
}
```

> `engines.dsh` 用运行版本作为下界，并把预发布后缀原样复制（`^0.3.0-rc.1`；写 `^0.3.0` 反而装不上）。

---

## 7. DOM 契约核对表（0.3.0-rc.1 实测）

| 选择器 / 属性 | 用途 | 出处（`packages/client/…`） |
|---|---|---|
| `[data-conversation-scroll]` | **真正的滚动容器**（composer 吸底的那层） | `ui-conversation/src/client/skeleton/ConversationContent.tsx:228` |
| `[data-conversation-session]` | 会话根，用来隔离多标签/多会话 | 同上 `:221` |
| `[data-conversation-region="chat"]` | 会话内聊天区的范围 | 同上 `:222` |
| `[data-chat-flow-kind]` | 行类型（`user` / `assistant-step` / …），**导航序列的来源** | `ui-chat/src/client/chat/ChatNodeSeat.tsx:166-174` |
| `[data-chat-node-key]` | 行 → Chat 节点 key，游标与精确定位用 | 同上 |
| `[data-chat-turn]` | 行 → 轮次号，可用于调试/兜底 | 同上 |
| `[data-chat-history]` | 是否存在「加载更早」这一段，用来判断历史是否全量 | `ui-chat/src/client/chat/ChatView.tsx:270` |
| 24px 顶部对齐 | 与宿主 `scrollToTurn()` 对齐方式一致 | `ui-chat/src/client/chat/use-chat-viewport.ts:767-772` |
| `[data-chat-following-tail]` | 宿主是否在跟随尾部（可选校正） | `ui-chat/src/client/chat/ChatView.tsx:257` |

另外两处只读参考、插件不依赖：`TurnNavigator`（`ui-chat/src/client/chat/TurnNavigator.tsx`）、回到底部按钮（`ChatView.tsx:317-328`）。

---

## 8. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| **DOM 契约属于内部实现**，DSH 升级可能改 `data-*` | 功能失效 | 单点适配层 + 启动时特性探测 + 失败即隐藏 + `engines.dsh` 限版 + README 写明兼容版本 |
| **行序列随挂载窗口变化**（追加新消息 / 历史分页） | 游标错位，`↑` 跳到意外位置 | 游标按 node key 记录，每次点击重新校验；边界按当前挂载行计算并在文档说明 |
| **计数 `n/m` 与现实不符**（历史不全量） | 用户困惑「怎么只有 5 条」 | `counter: auto` 默认只在历史全量时显示；tooltip 说明 |
| 宿主改变「24px 对齐 / turn 锚点」语义 | 落点偏移 | 对齐量放 `Config`（`offsetPx`），默认 24 |
| 程序化滚动与宿主 follow-tail / 历史锚定打架 | 跳过去又被拽回，或触发意外分页 | 只改 `scrollTop`（宿主识别为读者操作）；rAF 后执行；不改宿主 DOM、不加 class |
| 折叠/展开动画中测量 | 落点偏 | 等一帧再测量；必要时最多重试 2 帧 |
| 更早的提问不在已加载窗口 | `↑` 到顶后无处可去 | 置灰；如果存在 `[data-chat-history]`，后续版本可选「先加载更早一页再跳」（v2） |
| `ctx.shortcuts` 在**动态客户端插件**里是否可注入 | 快捷键做不了 | M3 先做 30 分钟 spike；不可用就只保留按钮，主功能不受影响 |
| 多会话标签 / 分屏 | 滚错容器 | 一律从自身 DOM `closest('[data-conversation-session]')` 往上找，绝不 `document.querySelector` |
| 流式输出中点击 | 内容持续增高 | 落点保留 24px 余量；跳转后宿主自动暂停跟随 |

---

## 9. 里程碑

| 阶段 | 内容 | 验收 |
|---|---|---|
| **M0 脚手架** | bundle 四件套（manifest / patch / 空 `index.js` / `client.js`）、locale、图标、DETAIL | `plugin_manager install_bundle` 返回 `applied`；Plugins 列表出现带图标和说明的条目；slot 里能渲染一个静态两按钮控件 |
| **M1 单步跳转** | DOM 适配层 + 「回到本轮提问」单个动作 | 在一条超长回复中点击，提问行落在我眼前，回复从下方开始 |
| **M2 双向导航** | 序列、游标、边界置灰、`↓` 到底部、显示条件、主题/文案 | 连按 `↑` 逐条上溯并在第一条置灰；连按 `↓` 逐条前进并在最后一条滚到底部；中途手动滚动后行为正确 |
| **M3 快捷键** | `ctx.shortcuts` 两条可改键命令（先 spike） | 设置 → 快捷键里能看到、能改键；按下即跳 |
| **M4 固化** | 降级路径、兼容性自检、`Config`、README/DETAIL | 人为删掉 `data-chat-flow-kind` 时控件自隐藏且控制台只有一条告警 |

---

## 10. 验证清单（M1 起每轮都跑）

1. 新建会话、只有 1 轮时（宿主 turn rail 此时不存在，插件应正常或按规则隐藏）。
2. 超长回复（> 3 屏）滚到中段 → `↑` 一次回到本轮提问 → 再按逐条上溯。
3. 连按 `↓` 逐条前进；到最后一条再按，平滑滚到会话底部。
4. 第一条提问处 `↑` 置灰；最后一条处 `↓` 滚到底（不是置灰）。
5. 中途手动滚轮/拖动后再按 `↑`，回到「当前轮提问」而不是错位一两条。
6. 回复仍在流式输出时点击 → 不被拽回底部。
7. 新消息追加后立刻按 `↑`，游标不跳到旧位置。
8. 切换会话 / 切标签 / 归档再打开 → 不滚错容器。
9. 亮色 / 暗色主题、`prefers-reduced-motion`、窄窗口。
10. 断开后端连接（离线态）→ 点击不报错。
11. 卸载插件后聊天区无残留 DOM/监听（`ctx.effect` 清理）。

---

## 11. 更干净的上游方案（建议后续做）

在 `ChatViewInjected` 里补一个只读能力，例如：

```
chatScroll: { save, read, jumpToTurn(turn | 'latest' | 'next' | 'prev') }
```

插件就能 100% 走公开 API，不再依赖 `data-*`，计数也能拿到全会话总轮数。这需要改 DSH 本体并发版，属于「顺手给上游提个 PR」的事，不作为本插件 v1 的前置条件。

---

## 12. 参考（本机 0.3.0-rc.1 安装版）

- `packages/client/ui-chat/src/client/chat/ChatView.tsx`（视图结构、turn rail、回到底部、历史段标记）
- `packages/client/ui-chat/src/client/chat/TurnNavigator.tsx`（turn 点阵）
- `packages/client/ui-chat/src/client/chat/use-chat-viewport.ts`（`scrollToTurn`、`align(…, 24)`、锚点行）
- `packages/client/ui-chat/src/client/chat/ChatNodeSeat.tsx`（行上的 `data-chat-*`）
- `packages/client/ui-chat/src/client/contract/slots.ts`（`ChatViewInjected` 能力清单、各槽位契约）
- `packages/client/ui-conversation/src/client/skeleton/ConversationContent.tsx`（`[data-conversation-scroll]`）
- `packages/client/ui-conversation/src/client/apply.ts`（`ctx.inject(['shortcuts'], …)` 的宿主用法）
- `packages/client/shortcuts/src/client/types.ts`（`ShortcutCommand` / `Shortcuts`）
- 运行时探测：`cordis_inspect` → `Slots.listSubTree('conversation.composer.dock')` 的 standardProps、`Runtime.getVersion` = `0.3.0-rc.1`
