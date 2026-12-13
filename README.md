# dsh-better-jump-to-prompt

Adds a pair of arrows to DeepSeek Harness for navigating between prompts: step to the previous or next prompt from either end of the conversation's turn rail, or use the wheel while the pointer is over it.

[中文说明](README.zh.md)

---

![Two arrows at the ends of the turn rail](docs/preview.svg)

## Background

DSH places a turn rail beside the conversation, with one tick per turn; clicking a tick jumps to that turn.

That suits precise navigation to a specific turn, but click-only interaction is not elegant, and it costs more effort when:

- the ticks are small and require careful aiming;
- clicking is the only input — there is no previous/next movement;
- after a long answer, returning to the prompt just sent still means moving the pointer and locating the right tick.

## When it helps

- **Re-reading a long answer.** When the reply is long and you want to read it again from the start, press the up arrow to return to that turn's prompt and read from its first line.
- **Walking through the last few prompts.** Press the arrows repeatedly, or use the wheel, to move one prompt at a time.
- **Working on a trackpad.** Keep the pointer over the rail and scroll; there is no small tick to aim at.

## Features

- **Arrows at both ends** — each click moves to the adjacent prompt. The first press of the up arrow returns to the prompt of the turn being read, so the answer can be read again from its beginning.
- **Wheel gesture** — with the pointer over the rail, one notch of the mouse wheel or one two-finger swipe on a trackpad moves one prompt; the pointer does not need to move.
- **Boundary state** — when there is no earlier or later prompt, the corresponding button is disabled, so a click is never a no-op.

The arrows and the wheel share one positioning rule and always jump to the same place.

## Install

Developed and verified on **DeepSeek Harness 0.3.0-rc.1**; it works as described.

```sh
git clone https://github.com/kyriez0427/dsh-better-jump-to-prompt.git
```

In Harness, open **Plugins → Add plugin** and choose the cloned directory. If the arrows do not appear immediately, reload the page.

To remove it: **Plugins** → remove that entry.

## Privacy

The plugin reads only the positions of DSH's page elements in the local page, to dock the two arrows at the ends of the turn rail and to tell where you are reading. It never reads message content, account details, credentials, or any other sensitive data.

It also makes no network requests, writes nothing to local storage, and reports nothing.

## License

MIT
