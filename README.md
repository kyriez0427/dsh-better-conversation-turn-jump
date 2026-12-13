# better-jump-to-prompt

A small DeepSeek Harness plugin that adds **prev / next prompt** buttons right above the existing turn rail — so you can step through your own prompts instead of aiming at a tick and clicking it one by one.

> **Status: v0.1.0, installed locally for testing.** The control renders and docks to the rail; visual verification on the live page is pending. Design and constraints: [docs/DESIGN.md](docs/DESIGN.md) (Chinese, detailed).

[中文说明](README.zh.md)

---

## The problem

DSH already draws a turn rail (the vertical ladder of ticks) beside the transcript: one tick per turn, click to jump to that turn. But it is *absolute* navigation — you have to find the right tick and hit it. There is no "give me the previous prompt" or "next prompt", and no keyboard path.

When the model answers with a long text, you also want to land on the top of the prompt you just sent, to start reading the answer from its first line and remind yourself what you asked.

## What it does (v0.1.0)

Two 28 px buttons that cap the two ends of the turn rail — `↑` just above the ladder, `↓` just below it — so the rail reads as one control and follows its length on any window size:

| | |
|---|---|
| `↑` | The first press lands on the prompt of the turn you are currently reading; each further press walks one prompt further back. Disabled at the first prompt. |
| `↓` | Moves to the next prompt; at the last prompt it scrolls to the bottom of the conversation. |

It hides itself when the layout is too narrow for the gutter, when no conversation is visible, or when the DOM it relies on is gone. It never covers transcript text: if the two ends would collide, it does not render. In a single-turn conversation (the host draws no rail) the pair falls back to the vertical centre of the same gutter.

At the oldest loaded prompt, if the transcript still has an earlier page, the up button is relabelled **Load earlier prompts** and jumps to the top so the host can page it in. Neither button is ever enabled for a move that would not change anything.

Not in this version: keyboard shortcuts (`⌘⌥↑` / `⌘⌥↓`) and the `n/m` counter — see the roadmap.

## Feasibility (verified against DSH `0.3.0-rc.1`)

- Pure Client plugin bundle. No Host logic, no profile edits, no patch to DSH itself.
- The rail is **not** a slot, and the only "beside the transcript" slot (`conversation.chat.aside`) already has a shipped occupant and is `single` — registering there would replace host UI. So the control lives in `shell.overlay` (click-through frame layer) and is pinned to the rail's measured rectangle.
- The jump uses the rendered DOM contract (`[data-conversation-scroll]`, `[data-chat-flow-kind]`, `[data-chat-node-key]`) from a single adapter module, with feature detection and graceful disabling.
- Navigation sequence and geometry come from the same mounted rows; the cursor is stored by node key, not index.
- The 24 px top alignment matches the host's own `scrollToTurn()`.
- Risk: `data-*` attributes are internal. Mitigation: one adapter layer, silent fallback, `engines.dsh` pinned to `^0.3.0-rc.1`.

## Roadmap

| | |
|---|---|
| M0 | ✅ Bundle scaffold, locale, icon, detail doc |
| M1 | ✅ Rail measurement & docking, "back to this turn's prompt" |
| M2 | ✅ `↑`/`↓`, boundaries, visibility, theme, en/zh copy |
| M3 | ⏳ Rebindable shortcuts via `ctx.shortcuts` (spike first) |
| M4 | ⏳ `Config` (offset / motion / visibility), compatibility self-check |

## Install (once M0–M1 land)

Local directory: **Plugins → Add plugin** → pick the checkout. Or install it as a bundle through the Harness plugin manager.

## License

MIT
