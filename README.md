# dsh-better-jump-to-prompt

Adds an up/down arrow pair to DeepSeek Harness, so you can jump to the previous or next prompt in one click. The mouse wheel works too.

[中文说明](README.zh.md)

---

![Two arrows at the ends of the row of ticks beside the conversation](docs/preview.svg)

## What was awkward

DSH puts a row of small ticks beside the conversation, one per turn. To go back to a turn, you click the matching tick.

That has a few problems:

- The ticks are thin, so you have to aim.
- Clicking is the only option — there is no "previous" or "next".
- When a long answer just landed and all you want is the message you sent, you still have to move the mouse over and find that tick.

## What you get

- **Click the arrows.** An up and a down arrow sit at the two ends of that row. Press once for the previous prompt, again for the one before it. The first press goes to the prompt of the turn you are reading, so you can start the answer again from its first line.
- **Or use the wheel.** With the pointer over the row, one wheel notch is one prompt; on a trackpad, one two-finger swipe is one prompt. Your hand never leaves the trackpad.
- **Greyed out at the ends.** When there is nothing earlier or later, the button is grey — never a click that does nothing.

The arrows and the wheel always land in the same place.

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
