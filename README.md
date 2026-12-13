# dsh-jump-to-last-prompt

A small DeepSeek Harness plugin that puts you back at the top of the answer you are reading — and lets you walk back and forth through your own prompts, one click at a time.

> **Status: design phase.** The feasibility study and implementation plan are written; the plugin code is not. See [docs/DESIGN.md](docs/DESIGN.md) (Chinese, detailed).

[中文说明](README.zh.md)

---

## The problem

When the model answers with a long text, you have to scroll up to find the prompt you sent, so that you can start reading the answer from its first line and remind yourself what you asked. DSH has a turn rail (the thin dot column on the right) that can jump to a turn, but it needs aiming at the right dot and has no keyboard path.

## What it will do

A compact `↑ ↓` control under the composer:

| | |
|---|---|
| `↑` | Goes back to your prompt. The first press lands on the prompt of the turn you are currently reading; each further press walks one prompt further back. Disabled at the first prompt. |
| `↓` | Moves forward to the next prompt; at the last prompt it scrolls to the bottom of the conversation. |
| keys | `⌘⌥↑` / `⌘⌥↓` (`Ctrl+Alt+Up/Down`), rebindable in Settings → Shortcuts |
| counter | Optional `n/m`, shown only when the whole history is loaded |

It stays out of the way: no prompts, or nothing to jump — it is not there. If a future DSH release breaks the internal DOM markers it relies on, the control hides itself instead of erroring.

## Feasibility (verified against DSH `0.3.0-rc.1`)

- Pure Client plugin bundle. No Host logic, no profile edits, no patch to DSH itself.
- The host exposes **no public "scroll to message" API**, so the jump uses the rendered DOM contract (`[data-conversation-scroll]`, `[data-chat-flow-kind]`, `[data-chat-node-key]`) from a single adapter module, with feature detection and graceful disabling.
- The navigation sequence comes from the mounted user rows, so ordering and geometry always agree; the cursor is stored by node key, not index, so appended messages and history paging cannot shift it.
- The 24 px top alignment matches the host's own `scrollToTurn()`, so the landing looks native.
- Risk: `data-*` attributes are internal, so a future DSH release can break the jump. Mitigation: one adapter layer, silent fallback, `engines.dsh` pinned to `^0.3.0-rc.1`.

## Roadmap

| | |
|---|---|
| M0 | Bundle scaffold: manifest, patch, locale, icon, detail doc → installable row in Plugins |
| M1 | DOM adapter + "back to this turn's prompt" |
| M2 | Sequence + cursor + `↑`/`↓`, boundaries, visibility rules, theme, en/zh copy |
| M3 | Two rebindable shortcuts via `ctx.shortcuts` (spike first: availability inside a dynamic client plugin) |
| M4 | Degradation paths, compatibility self-check, `Config`, docs |

## Install (once M0–M1 land)

Local directory: **Plugins → Add plugin** → pick the checkout. Or install it as a bundle through the Harness plugin manager.

## License

MIT
