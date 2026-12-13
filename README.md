# Better jump to prompt

<p align="center"><img src="icon.svg" width="72" height="72" alt="Better jump to prompt icon"></p>

A small DeepSeek Harness plugin that puts **previous / next prompt** buttons on the two ends of the conversation's turn rail. In a long answer, one click brings back the prompt you are reading — no more scrolling up to hunt for what you asked.

[中文说明](README.zh.md) · [Design notes](docs/DESIGN.md)

---

## Why

DSH already draws a rail next to the transcript: one small tick per turn, click a tick to jump to that turn. It is *absolute* navigation — you have to find the right tick and hit it, and there is no "give me the previous prompt" or "next prompt".

When the model answers with a long text, what you actually want is usually the start of the turn you are in the middle of: jump back to your own message, then read the answer from its first line.

## What it looks like

![Buttons capping the two ends of the turn rail](docs/preview.svg)

The two buttons cap the rail — `↑` just above the ladder, `↓` just below it — so the whole thing reads as one control.

## What it does

| Button | Behaviour |
|---|---|
| `↑` | The first press lands on the prompt of the turn you are currently reading; each further press walks one prompt further back. |
| `↓` | Moves to the next prompt. On the last prompt it scrolls to the bottom of the conversation. |
| Boundary | A direction that cannot move is greyed out, never a dead click. |
| Oldest loaded prompt | If the transcript still has an earlier page, `↑` becomes **Load earlier prompts** and jumps to the top so the host pages it in. |
| Visibility | Hidden when there is no room for it, when no conversation is visible, or when nothing would move. |

No settings, no configuration.

## Install

Requires **DeepSeek Harness 0.3.0-rc.1** (the `engines.dsh` range is `^0.3.0-rc.1`).

```sh
git clone https://github.com/kyriez0427/better-jump-to-prompt.git
```

Then in Harness: **Plugins → Add plugin → choose the cloned folder**. Reload the page if the buttons do not appear immediately.

If you drive Harness from an agent, the same thing is `plugin_manager` → `install_bundle` with the absolute path of the checkout.

To remove it: **Plugins → remove** for that entry.

## How it works

Everything happens in the browser. The plugin registers one entry in the `shell.overlay` slot (a click-through frame layer), measures where the host's turn rail is, and docks two 28px buttons to its ends.

The host exposes no public "scroll to message" API, so the plugin reads the conversation's rendered structure (`data-conversation-scroll`, `data-chat-flow-kind`, `data-chat-node-key`) to find the user rows and scroll the transcript. That is the one fragile part: a future DSH release that renames those markers makes the buttons hide themselves rather than break the page. Details and the measured contract are in [docs/DESIGN.md](docs/DESIGN.md).

## Privacy

- No network requests, no telemetry, no storage.
- It reads element geometry only — never message text, never session data.

## Known limitations

- Navigation covers the prompts in the loaded transcript window. Older prompts are reached by letting the host load the next page (the **Load earlier prompts** state), not by fetching arbitrarily far back.
- Keyboard shortcuts and a position counter are not part of this version.
- In a single-turn conversation the host draws no rail, so the pair falls back to the vertical centre of the same gutter instead of capping anything.
- Verified on macOS Desktop `0.3.0-rc.1`; the Web build is expected to work but has not been tested by the author.

## Repository layout

```
client.js           the whole plugin: slot entry, docking, navigation, styles
index.js            Host half (empty; the feature is client-only)
cordis.patch.yml    bundle patch that mounts the plugin row
locale/{en,zh}.json Plugin Manager title, description and detail link
icon.svg            plugin icon
docs/DETAIL.md      in-app detail page
docs/DESIGN.md      feasibility study, DOM contract, risks, milestones
```

## Development

No build step, no dependencies: it is plain JavaScript loaded as a client module.

1. Edit `client.js`.
2. In Harness, recompose the plugin row (or reinstall the bundle), then reload the page.

## License

MIT
