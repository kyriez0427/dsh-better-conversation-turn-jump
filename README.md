# dsh-jump-to-last-prompt

A small DeepSeek Harness plugin that puts you back at the top of the answer you are reading — one click, no scrolling up to hunt for your own message.

> **Status: design phase.** The feasibility study and implementation plan are written; the plugin code is not. See [docs/DESIGN.md](docs/DESIGN.md) (Chinese, detailed).

[中文说明](README.zh.md)

---

## The problem

When the model answers with a long text, you have to scroll up to find the prompt you sent, so that you can start reading the answer from its first line and remind yourself what you asked. DSH has a turn rail (the thin dot column on the right) that can jump to a turn, but it needs aiming at the right dot and has no keyboard path.

## What it will do

1. **One pill under the composer** — `↑ Last prompt`. Click it and the transcript lands with your last message at the top, the answer starting right below.
2. **Only when it matters** — it appears once your own message has scrolled out of view; otherwise it is not there.
3. **A keyboard command** — a user-rebindable shortcut (default `⌘⌥↑` / `Ctrl+Alt+Up`), listed under Settings → Shortcuts.

## Feasibility (verified against DSH `0.3.0-rc.1`)

- Pure Client plugin bundle. No Host logic, no profile edits, no patch to DSH itself.
- The host exposes **no public "scroll to message" API**, so the jump uses the rendered DOM contract (`[data-conversation-scroll]`, `[data-chat-node-key]`, `[data-chat-turn]`) from a single adapter module, with feature detection and graceful disabling.
- The 24 px top alignment matches the host's own `scrollToTurn()`, so the landing looks native.
- Which message is "last" is derived from the live Chat snapshot (`useChat` in the `conversation.composer.dock` slot props), not from the DOM.
- Risk: `data-*` attributes are internal, so a future DSH release can break the jump. Mitigation: one adapter layer, silent fallback, `engines.dsh` pinned to `^0.3.0-rc.1`.

## Roadmap

| | |
|---|---|
| M0 | Bundle scaffold: manifest, patch, locale, icon, detail doc → installable row in Plugins |
| M1 | Snapshot + DOM adapter + the jump |
| M2 | Conditional visibility, theme tokens, reduced motion, en/zh copy |
| M3 | Rebindable shortcut via `ctx.shortcuts` (spike first: availability inside a dynamic client plugin) |
| M4 | Degradation paths, compatibility self-check, docs |

## Install (once M0–M1 land)

Local directory: **Plugins → Add plugin** → pick the checkout. Or install it as a bundle through the Harness plugin manager.

## License

MIT
