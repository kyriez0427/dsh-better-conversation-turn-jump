# dsh-better-jump-to-prompt

<p align="center"><img src="icon.svg" width="72" height="72" alt="dsh-better-jump-to-prompt icon"></p>

Better prompt navigation for DeepSeek Harness: step to the previous or next prompt with two arrows on the turn rail, or with a wheel gesture.

[中文说明](README.zh.md)

---

![Up and down arrows on the turn rail](docs/preview.svg)

## Why

DeepSeek Harness already draws a turn rail beside the transcript — one small tick per turn, and you jump by clicking the right tick. That works for going to a specific turn, but it is click-only: you need the mouse, you have to aim at a tick that is only a few pixels tall, and there is no "previous / next" at all.

It gets in the way exactly when the model has just answered with a long text and you only want to go back to the prompt you sent, or step through the last few prompts.

## What it adds

- **`↑` / `↓` on the rail's two ends** — one press, previous or next prompt. The first `↑` lands on the prompt of the turn you are reading, so you can start the answer again from its first line.
- **Wheel gesture** — with the pointer over the rail, a wheel turn or a two-finger scroll moves one prompt per gesture, so you never have to move the mouse to a button.
- A direction that has nowhere to go is greyed out.

The arrows and the wheel share one landing rule, so both take you to the same place.

## Install

Works with **DeepSeek Harness 0.3.0-rc.1**.

```sh
git clone https://github.com/kyriez0427/dsh-better-jump-to-prompt.git
```

Then in Harness: **Plugins → Add plugin → choose the cloned folder**. If the arrows do not show up right away, reload the page.

To remove it: **Plugins** → remove that entry.

## Privacy

No network requests, no storage, no telemetry. It only reads element positions on the page — never message text.

## License

MIT
