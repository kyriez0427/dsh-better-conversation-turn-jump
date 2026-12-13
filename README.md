# dsh-better-jump-to-prompt

In DeepSeek Harness, the model often answers with long passages, and we want to jump back to the previous prompt to read that answer from the beginning. Today that means clicking the matching tick on the turn rail beside the conversation: the ticks are narrow, so the mouse has to be aimed carefully; and the turn rail only responds to clicks, with no "previous / next" movement — it is not easy to use, and not elegant.

This plugin adds an arrow at each end of the turn rail: one click steps to the previous or next prompt. With the mouse over the turn rail, the wheel — a two-finger swipe on a trackpad works too — does the same, making it easier to move around the conversation.

[中文说明](README.zh.md)

---

![Two arrows at the ends of the turn rail](docs/preview.svg)

## When it helps

- **Re-reading a long answer.** To read a reply again from the start, click the up arrow to return to that turn's prompt and read from the first line.
- **Stepping through recent prompts.** Click the arrows or use the wheel to move one prompt at a time.
- **Working on a trackpad.** Keep the pointer over the turn rail and scroll; there is no tick to aim at.

## Features

- **Up arrow** — at the top of the turn rail. Each click jumps to the previous prompt; the first click returns to the prompt of the turn being read, so the answer can be read again from its beginning.
- **Down arrow** — at the bottom of the turn rail. Each click jumps to the next prompt; at the last prompt it scrolls to the end of the conversation.
- **Wheel** — with the pointer over the turn rail, one mouse-wheel notch or one two-finger swipe on a trackpad moves one prompt.
- **Boundary state** — a direction with no destination is disabled.

The arrows and the wheel follow one rule and land in the same place.

## Install

Developed and verified on **DeepSeek Harness 0.3.0-rc.1**; it works as expected.

```sh
git clone https://github.com/kyriez0427/dsh-better-jump-to-prompt.git
```

In Harness, open **Plugins → Add plugin** and choose the cloned directory. If the arrows do not appear immediately, reload the page.

To remove it: **Plugins** → remove that entry.

## Privacy

The plugin reads only the positions of DSH's page elements in the local page, to dock the two arrows on the turn rail and to determine where you are reading. It does not access message content, account details, credentials, or any other sensitive data.

It makes no network requests, writes nothing to local storage, and reports nothing.

## License

MIT
