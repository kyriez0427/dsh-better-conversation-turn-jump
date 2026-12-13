# 回到上次提问 · 可行性评估与实现方案

> 状态：**设计阶段（尚未写插件代码）**
> 评估对象：DeepSeek Harness `0.3.0-rc.1`（macOS Desktop，profile `desktop`）
> 本文所有结论都来自本机安装版的源码与运行时探测，不是猜测；来源见文末「参考」。

---

## 1. 结论

**可行，而且工作量不大。** 适合做成一个**纯客户端（Client）插件 bundle**：不需要 Host 端逻辑、不改 DSH 本体、不改 profile 文件，装好即用。

但有一个必须先讲清楚的前提：

> **宿主没有公开「滚动到某条消息」的 API。** 唯一能做到这件事的是 Chat 视图内部的 `scrollToTurn()`，它没有通过 slot props / 服务暴露出来。
> 所以插件只能靠宿主渲染出来的 **DOM 契约**（`data-*` 属性）来定位行、改 `scrollTop`。
> 这条路今天能走通（已逐条核对源码），代价是**跨 DSH 版本有失效风险**，需要用「特性探测 + 优雅降级 + `engines.dsh` 锁定」把风险关起来。

另一个重要发现：**宿主其实已经有一半功能了**——聊天区右侧有一条逐轮（turn）跳转的点阵导航条。所以本插件不是从零造轮子，而是补上它缺的那口气：**一键、无需瞄准、键盘可达、且只在真正需要时出现**。

---

## 2. 需求拆解

用户场景：模型回了长文 → 想从回复开头读 → 得手动往上翻，找到自己那条提问 → 顺便确认「我上一条说了什么」。

拆成 4 条可验收的需求：

| # | 需求 | 说明 |
|---|---|---|
| R1 | 一键跳到最后一条用户消息的顶部 | 不需要瞄准、不需要找 |
| R2 | 落在「能看到我自己的提问 + 紧接着的回复开头」的位置 | 对齐到提问行顶部，回复紧跟其后 |
| R3 | 只在需要时出现 | 已经能看到提问时不该占地方 |
| R4 | 键盘可达 | 高手路径，且可自定义按键 |

---

## 3. 宿主现有能力调研（先别重复造）

### 3.1 已有的：右侧 turn 导航条

`ChatView` 在每个会话里渲染了一条 `TurnNavigator`：固定间距的小点，一个点 = 一轮（turn）。

- 点击 = 跳到该轮起点，对齐方式是把该轮的锚点行放在滚动视口顶部往下 **24px**（`use-chat-viewport.ts` 的 `scrollToTurn` → `align(row, 24, turn)`）。
- 该轮历史还没加载时，会先 `loadThrough(seq)` 把历史拉进来再落点。
- 但：`items.length < 2` 时整条 rail 直接 `return null`（只有一轮时没有导航条）；点很小、数量多时要点得准；纯鼠标/触控板悬停交互，没有键盘入口。

### 3.2 已有的：回到底部按钮

不在跟随状态时，聊天右下角会出现一个向下的箭头按钮（`chat.toBottom` / `scroll.returnToBottom`）。

### 3.3 结论：缺口在哪

| 能力 | 宿主现状 | 本插件补什么 |
|---|---|---|
| 跳到某轮开头 | 有（点阵，需瞄准） | — |
| **一键回到最后一条提问** | **无** | ✅ 核心 |
| 键盘直达 | 无 | ✅ 快捷键 |
| 只在「已经读进回复里」时提示 | 无 | ✅ 条件显隐 |
| 手机/窄屏/触控板可用 | 点阵偏小 | ✅ 药丸按钮 |

> 注意：**不要**去替换 `conversation.view` 或 `conversation.chat.flow` 槽位。那两个是单占位（single），换掉就等于自己重写整个聊天流，会丢掉折叠、动画、分页、历史锚定等全部宿主能力。正确做法是**在旁边加一个入口**。

---

## 4. 技术路线取舍

| 路线 | 可行性 | 结论 |
|---|---|---|
| A. 用公开 API 跳转 | `ChatViewInjected` 只给了 `loadOlder / consumeOlder / loadThrough / chatScroll.save·read`，**没有滚动 API** | ❌ 不可行 |
| B. 替换 Chat 视图/流渲染 | 技术上能做，但要求重写宿主全部行为 | ❌ 不划算 |
| C. 客户端插件 + DOM 适配层 | 宿主渲染了稳定的 `data-*` 标记；`scrollTop` 由浏览器直接改 | ✅ **采用** |
| D. 推上游加一个公开 API | 最干净，但要等 DSH 发版 | 🔜 后续（见 §11） |

选 C：**所有 DOM 依赖集中在一个 `chat-dom.ts` 适配层里**，上层业务代码只认 `jumpToLastPrompt()` 这一个函数。将来宿主改标记或上游给 API，只改这一层。

---

## 5. 方案设计

### 5.1 形态

**入口 1（v1 必做）：Composer 下方的药丸按钮**

槽位：`conversation.composer.dock`（"Composer 卡片下方的常驻条目"，`list` 槽，session 作用域，宿主自己在这里放了 `activity` / `usage` 两个条目）。
选它的理由：宿主已在同位置放了同风格的药丸；滚动时 composer 是吸底的，按钮因此永远在手边；`replaceRisk: none`，不抢任何宿主 UI。

按钮文案：`↑ 上次提问`（英文 `↑ Last prompt`），`title`/`aria-label` 带完整说明。

**入口 2（v1.1）：快捷键**

用 `ctx.shortcuts.register({...})` 注册一个**可由用户在「设置 → 快捷键」里改键**的命令，默认例如 macOS `⌘⌥↑`。宿主自己的会话插件就是这么接的（`ui-conversation/src/client/apply.ts` 里 `ctx.inject(['shortcuts'], …)`）。

**入口 3（可选，不做也行）：每条用户消息的 `conversation.chat.user-actions` 里加「定位到此」**——只对「历史里更早的提问」有意义，不是核心痛点，先不做。

### 5.2 数据从哪来（不碰 DOM 也能知道「最后一条提问」）

`conversation.composer.dock` 的标准 props 里已经有：

- `sessionId`
- `useChat`（对当前会话 Chat 快照的 selector hook）
- `useLocale` 一类的本地化能力由 `ctx.locale` 提供

所以「最后一条用户消息」是**从快照算出来的**，不用扫 DOM：

```
order 从尾往前找第一个 kind === 'user' 的 node，拿它的 key（NodeKey）
```

### 5.3 定位与滚动

```
row      = scroller.querySelector(`[data-chat-node-key="${CSS.escape(key)}"]`)
         // 兜底：`[data-chat-flow-kind="user"]` 取最后一个（排除 group 内嵌行）
scroller = 自身 DOM 的 closest('[data-conversation-session]') 内
           querySelector('[data-conversation-region="chat"] [data-conversation-scroll]')

top = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top
      + scroller.scrollTop - 24          // 与宿主 scrollToTurn 的 24px 对齐保持一致
scroller.scrollTo({ top, behavior: reduced-motion ? 'instant' : 'smooth' })
```

细节：

- **用 `scrollTop`，不用 `scrollIntoView`**：`scrollIntoView` 会连带滚动外层容器，行为不可控。
- **在 `requestAnimationFrame` 里执行**：避开宿主「折叠/展开」动画期间（`data-chat-motion`）测量到的中间位置。
- **不阻止宿主逻辑**：程序化滚动会触发 `scroll` 事件，按宿主 `use-chat-viewport.ts` 的 `readScroll()` / `movedByReader` 逻辑，应被判定为「读者移动」并暂停 follow-tail —— 这正是我们想要的效果（读的时候不要被流式输出拽走）。**M1 必须实测确认**，若未暂停则需在滚动后主动补一次位置校正。
- **最后一条提问一定在已加载窗口里**（历史窗口永远包含尾部），所以不需要 `loadThrough`。更早的提问不在 v1 范围（§9 风险表已列）。

### 5.4 显隐状态机（R3）

在组件挂载后拿到 scrollport，监听 `scroll`（passive）+ `ResizeObserver`，用 rAF 合并计算：

| 条件 | 状态 |
|---|---|
| 当前会话没有用户消息 / 快照还没就绪 | 隐藏 |
| 最后一条提问行的 `bottom` 仍在视口内（能看到自己的提问） | 隐藏 |
| 提问行整体滚出视口上方 | **显示** |
| 提问行在视口下方（几乎不可能，新消息刚发出） | 隐藏 |

点击后立即置为隐藏（乐观），下一帧再按真实位置校正。

### 5.5 视觉与可访问性

- 颜色/圆角/字号全部走宿主主题 token：`--dsw-alias-*`（暗色/亮色自动跟随），不写死颜色。
- 只放一个小图标 + 文本，高度与 `activity` / `usage` 两个药丸一致；容器 `pointer-events` 正常，不做浮层、不 portal。
- `prefers-reduced-motion: reduce` → 瞬时跳转（和宿主 `preferredScrollBehavior()` 的判断一致）。
- 文案走 `ctx.locale`，v1 至少 `en` + `zh`。
- 键盘焦点可见；按钮是原生 `<button type="button">`，带 `aria-label`（有 tooltip 时用 `aria-describedby`）。

### 5.6 空操作安全

- 找不到行 / 找不到 scrollport / 属性缺失 → **不报错、不抛异常**，只在 console 里记一次 `[jump-to-last-prompt] unsupported DOM contract`，按钮保持隐藏。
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
| `[data-chat-node-key]` | 行 → Chat 节点 key（用来精确定位最后一条用户消息） | `ui-chat/src/client/chat/ChatNodeSeat.tsx:166-174` |
| `[data-chat-flow-kind]` | 行类型（`user` / `assistant-step` / …），兜底定位用 | 同上 |
| `[data-chat-turn]` | 行 → 轮次号 | 同上 |
| 24px 顶部对齐 | 与宿主 `scrollToTurn()` 对齐方式一致 | `ui-chat/src/client/chat/use-chat-viewport.ts:767-772` |
| `[data-chat-following-tail]` | 宿主是否在跟随尾部（可用于校正显隐，可选） | `ui-chat/src/client/chat/ChatView.tsx:257` |

另外两处是「只读参考」，插件不依赖：`TurnNavigator`（`ui-chat/src/client/chat/TurnNavigator.tsx`）、回到底部按钮（`ChatView.tsx:317-328`）。

---

## 8. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| **DOM 契约属于内部实现**，DSH 升级可能改 `data-*` | 功能失效（最坏按钮还在但点了不动） | 单点适配层 + 启动时特性探测 + 失败即隐藏 + `engines.dsh` 限版 + README 写明兼容版本 |
| 宿主改变「24px 对齐 / turn 锚点」语义 | 落点偏移 | 对齐常量放 `Config`（`cordis.patch.yml` 可调），默认 24 |
| 程序化滚动与宿主 follow-tail / 历史锚定打架 | 跳过去又被拽回，或触发意外分页 | 只改 `scrollTop`（宿主会识别为读者操作）；在 rAF 后执行；不改宿主 DOM、不加 class |
| 折叠/展开动画中测量 | 落点偏 | 等一帧再测量；必要时等 `data-chat-motion` 消失（最多重试 2 帧） |
| 最后一条提问不在已加载窗口（极端：会话中途打开且尾部就是超长回复） | 定位失败 | 检测字段缺失 → 兜底跳到「当前窗口最上面那行」并提示；更早历史跳转不在 v1 范围 |
| `ctx.shortcuts` 在**动态客户端插件**里是否可注入 | 快捷键做不了 | M3 先做 30 分钟 spike（`ctx.inject(['shortcuts'], …)` 探测）；不可用就降级为「不做快捷键」，按钮功能不受影响 |
| 多会话标签 / 分屏 | 滚错容器 | 一律从自身 DOM `closest('[data-conversation-session]')` 往上找，绝不 `document.querySelector` |
| 流式输出中点击 | 内容持续增高 | 落点计算保留 24px 余量；跳转后宿主会自动暂停跟随 |

---

## 9. 里程碑

| 阶段 | 内容 | 验收 |
|---|---|---|
| **M0 脚手架** | bundle 四件套（manifest / patch / 空 `index.js` / `client.js`）、locale、图标、DETAIL | `plugin_manager install_bundle` 返回 `applied`；Plugins 列表出现带图标和说明的条目；slot 里能渲染一个静态药丸 |
| **M1 核心跳转** | 快照算最后一条用户消息 + DOM 适配层 + 滚到提问顶部 | 在一条超长回复里点按钮，提问行落在我眼前，回复从下方开始 |
| **M2 体验** | 条件显隐、主题 token、`reduced-motion`、中英文案、点击后焦点 | 不滚动时按钮不占位；亮/暗色一致；`⌘` 长按无副作用 |
| **M3 快捷键** | `ctx.shortcuts` 注册可改键命令（先 spike） | 设置 → 快捷键里能看到并可改键；按下即跳 |
| **M4 固化** | 降级路径、兼容性自检、README/DETAIL、版本锁 | 人为删掉 `data-chat-node-key` 时按钮自隐藏且控制台只有一条告警 |

---

## 10. 验证清单（M1 起每轮都跑）

1. 新建会话、只有 1 轮时点按钮（宿主 turn rail 此时不存在，插件应正常）。
2. 超长回复（> 3 屏）滚到中段 → 按钮出现 → 点击 → 落点正确。
3. 回复仍在流式输出时点击 → 不被拽回底部。
4. 已能看到自己提问时 → 按钮不出现。
5. 切换会话 / 切标签 / 归档再打开 → 行为一致，不滚错容器。
6. 亮色 / 暗色主题、`prefers-reduced-motion`、窄窗口。
7. 断开后端连接（离线态）→ 点击不报错。
8. 卸载插件后聊天区无残留 DOM/监听（`ctx.effect` 清理）。

---

## 11. 更干净的上游方案（建议后续做）

在 `ChatViewInjected` 里补一个只读能力，例如：

```
chatScroll: { save, read, jumpToTurn(turn | 'latest') }
```

插件就能 100% 走公开 API，不再依赖 `data-*`。这需要改 DSH 本体并发版，属于「顺手给上游提个 PR」的事，不作为本插件 v1 的前置条件。

---

## 12. 参考（本机 0.3.0-rc.1 安装版）

- `packages/client/ui-chat/src/client/chat/ChatView.tsx`（视图结构、turn rail、回到底部）
- `packages/client/ui-chat/src/client/chat/TurnNavigator.tsx`（turn 点阵）
- `packages/client/ui-chat/src/client/chat/use-chat-viewport.ts`（`scrollToTurn`、`align(…, 24)`、锚点行）
- `packages/client/ui-chat/src/client/chat/ChatNodeSeat.tsx`（行上的 `data-chat-*`）
- `packages/client/ui-chat/src/client/contract/slots.ts`（`ChatViewInjected` 能力清单、各槽位契约）
- `packages/client/ui-conversation/src/client/skeleton/ConversationContent.tsx`（`[data-conversation-scroll]`）
- `packages/client/ui-conversation/src/client/apply.ts`（`ctx.inject(['shortcuts'], …)` 的宿主用法）
- `packages/client/shortcuts/src/client/types.ts`（`ShortcutCommand` / `Shortcuts`）
- 运行时探测：`cordis_inspect` → `Slots.listSubTree('conversation.composer.dock')` 的 standardProps、`Runtime.getVersion` = `0.3.0-rc.1`
