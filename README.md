# Better jump to prompt

<p align="center"><img src="icon.svg" width="72" height="72" alt="Better jump to prompt icon"></p>

A small DeepSeek Harness plugin that adds a simple **up / down** button pair to the conversation: jump to your previous prompt, or move on to the next one.

[中文说明](README.zh.md)

---

![Up and down buttons on the turn rail](docs/preview.svg)

## Buttons

| | |
|---|---|
| `↑` | Jumps back to your prompt — first to the prompt of the turn you are reading, then one prompt further back each press. |
| `↓` | Jumps forward to the next prompt. On the last one, it scrolls to the bottom of the conversation. |
| Wheel | With the pointer over the rail, a wheel or two-finger scroll moves one prompt per gesture. |

A direction that has nowhere to go is greyed out.

It also helps on a trackpad: a rail tick is a 28×10 target you have to aim at, while these two are 28×28 and already where your eye is.

## Install

Works with **DeepSeek Harness 0.3.0-rc.1**.

```sh
git clone https://github.com/kyriez0427/better-jump-to-prompt-buttons.git
```

Then in Harness: **Plugins → Add plugin → choose the cloned folder**. If the buttons do not show up right away, reload the page.

To remove it: **Plugins** → remove that entry.

## Privacy

No network requests, no storage, no telemetry. It only reads element positions on the page — never message text.

## License

MIT
