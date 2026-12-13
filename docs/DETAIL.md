# Better jump to prompt

To get back to the start of a previous exchange, you currently have to click the matching tick on the turn rail beside the conversation. The ticks are narrow, so the mouse has to be aimed carefully, and the rail only responds to clicks, with no "previous / next" movement. This plugin adds an arrow at each end of that rail: one click steps to the previous or next prompt, and with the mouse over the rail, the wheel does the same — making it easier to move around the conversation.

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
