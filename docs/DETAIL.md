# Better conversation turn jump

In DeepSeek Harness, the model often answers with long passages, and after a long working session you may have forgotten what was discussed earlier. A better way to read such a reply is to jump back to where the previous exchange started and read the model's answer from the beginning, with your own message in view. Today that means clicking the matching tick on the turn rail beside the conversation: the ticks are narrow, so the mouse has to be aimed carefully, and clicking is the only option — not easy to use, and not elegant.

This plugin adds a simple, clear arrow at each end of the turn rail: click to step turn by turn to the previous or next exchange. With the pointer over the turn rail, the mouse wheel or a two-finger swipe on a trackpad does the same.

## Features

- **Up arrow** — at the top of the turn rail. Each click steps to the previous exchange; the first click returns to the one being read.
- **Down arrow** — at the bottom of the turn rail. Each click steps to the next exchange; on the last one it scrolls to the end of the conversation.
- **Wheel and trackpad** — with the pointer over the turn rail, one mouse-wheel notch or one two-finger swipe on a trackpad steps one exchange.
- **Boundary state** — a direction with no destination is disabled.

The arrows and the scroll gestures follow one rule and land in the same place.

## Use

No configuration is required. Open a conversation with a long answer, scroll into the middle of it, then click the up arrow or roll the wheel over the turn rail.

Developed and verified on DeepSeek Harness 0.3.0-rc.1.

## Privacy

Reads only the positions of DSH page elements in the local page; does not access message content, account details, credentials or any other sensitive data. No network requests, no local storage, no telemetry.
