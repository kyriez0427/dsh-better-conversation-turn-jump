# dsh-better-jump-to-prompt

Adds prompt navigation to DeepSeek Harness: an arrow at each end of the turn rail steps to the previous or next prompt, and with the pointer over the rail the wheel does the same — making it easier to move around the conversation.

[中文说明](README.zh.md)

---

![Two arrows at the ends of the turn rail](docs/preview.svg)

## Background

DSH places a turn rail beside the conversation: one tick per turn, and clicking a tick jumps to that turn.

That suits precise navigation to a specific turn, but clicking is the only interaction, which is not elegant:

- the ticks are small and need careful aiming;
- there is no relative "previous / next" movement.

## When it helps

- **Re-reading a long answer.** To read a reply again from the start, click the up arrow to return to that turn's prompt and read from the first line.
- **Stepping through recent prompts.** Click the arrows or use the wheel to move one prompt at a time.
- **Working on a trackpad.** Keep the pointer over the rail and scroll; there is no tick to aim at.

## Features

- **Arrows at both ends** — each click jumps to the adjacent prompt. The first click on the up arrow returns to the prompt of the turn being read, so the answer can be read again from its beginning.
- **Wheel gesture** — with the pointer over the rail, one mouse-wheel notch or one two-finger swipe on a trackpad moves one prompt; the pointer does not need to move.
- **Boundary state** — when there is no earlier or later prompt, the corresponding button is disabled.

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
