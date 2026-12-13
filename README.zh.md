# dsh-jump-to-last-prompt · 回到上次提问

一个 DeepSeek Harness 的小插件：模型回长文后，一键把你送回「自己那条提问」的顶部，不用再往上翻着找。

> **当前状态：设计阶段。** 可行性评估和实现方案已经写好，插件代码还没写。详见 [docs/DESIGN.md](docs/DESIGN.md)。

[English](README.md)

---

## 痛点

模型回长文时，得一路往上翻，找到自己发出去的那条消息，才能从回复的第一行开始读，顺便确认「我上一条说了什么」。DSH 右侧那条 turn 点阵能跳到某一轮，但要点得准，也没有键盘入口。

## 打算做成什么样

1. **Composer 下方一个药丸按钮** `↑ 上次提问`。点一下，你的最后一条消息落在视口顶部，回复正好从下面开始。
2. **只在需要时出现**：一旦你自己的消息滚出视口才出现，否则不占地方。
3. **一个快捷键**：可在「设置 → 快捷键」里改键，默认 `⌘⌥↑` / `Ctrl+Alt+Up`。

## 可行性（已对照 DSH `0.3.0-rc.1` 核对）

- 纯 Client 插件 bundle：不需要 Host 逻辑、不改 profile、不改 DSH 本体。
- 宿主**没有公开的「滚动到某条消息」API**，所以跳转靠渲染出来的 DOM 契约（`[data-conversation-scroll]`、`[data-chat-node-key]`、`[data-chat-turn]`），全部收在一个适配模块里，带特性探测和失效降级。
- 落点用与宿主 `scrollToTurn()` 相同的 24px 顶部对齐，看起来是原生行为。
- 「哪条是最后一条」是从 Chat 快照算的（`conversation.composer.dock` 槽位自带 `useChat`），不扫 DOM。
- 风险：`data-*` 属于宿主内部实现，未来版本可能变。对策：单点适配层、失效静默隐藏、`engines.dsh` 锁 `^0.3.0-rc.1`。

## 路线图

| | |
|---|---|
| M0 | bundle 脚手架：manifest、patch、locale、图标、详情文档 → Plugins 里出现可安装条目 |
| M1 | 快照 + DOM 适配 + 跳转本体 |
| M2 | 条件显隐、主题 token、reduced-motion、中英文案 |
| M3 | 通过 `ctx.shortcuts` 注册可改键快捷键（先验证动态客户端插件能否注入）。 |
| M4 | 降级路径、兼容性自检、文档 |

## 安装（M0–M1 完成之后）

本地目录安装：**Plugins → Add plugin** → 选择仓库目录；或用 Harness 的插件管理器把它作为 bundle 安装。

## 许可

MIT
