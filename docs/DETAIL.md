# Better jump to prompt

Adds prompt navigation to the conversation: an arrow at each end of the turn rail steps to the previous or next prompt, and with the pointer over the rail the wheel does the same — making it easier to move around the conversation.

## Background

DSH's turn rail is click-only: each tick corresponds to one turn, and jumping requires aiming at its tick. There is no relative "previous / next" movement, which makes frequent prompt switching more work than it should be.

## Features

- **Up arrow** — at the top of the rail. Each click jumps to the previous prompt; the first click returns to the prompt of the turn being read.
- **Down arrow** — at the bottom of the rail. Each click jumps to the next prompt; at the last prompt it scrolls to the end of the conversation.
- **Wheel** — with the pointer over the rail, one mouse-wheel notch or one two-finger swipe on a trackpad moves one prompt.
- **Boundary state** — a direction with no destination is disabled.

The arrows and the wheel follow one rule and land in the same place.

## Use

No configuration is required. Open a conversation with a long answer, scroll into the middle of it, then click the up arrow or roll the wheel over the rail.

Developed and verified on DeepSeek Harness 0.3.0-rc.1.

## Privacy

Reads only the positions of DSH page elements in the local page; does not access message content, account details, credentials or any other sensitive data. No network requests, no local storage, no telemetry.
