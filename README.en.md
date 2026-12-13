# dsh-better-conversation-turn-jump

[中文](README.md) · English

In DeepSeek Harness, the model often answers with long passages, and after a long working session you may have forgotten what was discussed earlier. A better way to read such a reply is to jump back to where the previous exchange started and read the model's answer from the beginning, with your own message in view. Today that means clicking the matching tick on the turn rail beside the conversation: the ticks are narrow, so the mouse has to be aimed carefully, and clicking is the only option — there is no "previous / next" movement, so it is not easy to use, and not elegant.

This plugin adds a simple, clear arrow at each end of the turn rail: click to step turn by turn to the previous or next exchange. With the pointer over the turn rail, the mouse wheel or a two-finger swipe on a trackpad does the same, making it easier to jump back and forth in a multi-turn conversation.

---

![Two arrows at the ends of the turn rail](docs/preview.svg)

## When it helps

- **Re-reading a long answer.** To read a reply again from the start, click the up arrow to return to that exchange's prompt and read from the first line.
- **Stepping through recent exchanges.** Click the arrows or use the wheel to move one exchange at a time.
- **Using a mouse or a trackpad.** Keep the pointer over the turn rail and scroll; there is no tick to aim at.

## Features

- **Up arrow** — at the top of the turn rail. Each click steps to the previous exchange; the first click returns to the one being read, so the answer can be read again from its beginning.
- **Down arrow** — at the bottom of the turn rail. Each click steps to the next exchange; on the last one it scrolls to the end of the conversation.
- **Wheel and trackpad** — with the pointer over the turn rail, one mouse-wheel notch or one two-finger swipe on a trackpad steps one exchange.
- **Boundary state** — a direction with no destination is disabled.

The arrows and the scroll gestures follow one rule and land in the same place.

## Install

Developed and verified on **DeepSeek Harness 0.3.0-rc.1**; it works as expected.

```sh
git clone https://github.com/kyriez0427/dsh-better-conversation-turn-jump.git
```

In Harness, open **Plugins → Add plugin** and choose the cloned directory. If the arrows do not appear immediately, reload the page.

To remove it: **Plugins** → remove that entry.

## Privacy

The plugin reads only the positions of DSH's page elements in the local page, to dock the two arrows on the turn rail and to determine where you are reading. It does not access message content, account details, credentials, or any other sensitive data.

It makes no network requests, writes nothing to local storage, and reports nothing.

## License

MIT
