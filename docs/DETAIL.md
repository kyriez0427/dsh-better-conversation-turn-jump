# Better jump to prompt

Adds a pair of arrows to the conversation for navigating between prompts, and accepts wheel input while the pointer is over the turn rail.

## Background

DSH's turn rail is click-only: each tick corresponds to one turn, and jumping to a turn requires aiming at its tick. There is no relative movement to the previous or next prompt, so click-only interaction is not elegant.

## Features

- **Up arrow** — at the top of the rail. Moves to the previous prompt; the first press returns to the prompt of the turn being read.
- **Down arrow** — at the bottom of the rail. Moves to the next prompt; at the last prompt it scrolls to the end of the conversation.
- **Wheel** — with the pointer over the rail, one notch of the mouse wheel or one two-finger swipe on a trackpad moves one prompt.
- **Boundary state** — a direction with no destination is disabled.

The arrows and the wheel share one positioning rule and always jump to the same place.

## Use

No configuration is required. Open a conversation with a long answer, scroll into the middle of it, then press the up arrow or roll the wheel over the rail.

Developed and verified on DeepSeek Harness 0.3.0-rc.1; it works as described.

## Privacy

Reads only the positions of DSH page elements in the local page; never message content, account details, credentials or any other sensitive data. No network requests, no local storage, no telemetry.
