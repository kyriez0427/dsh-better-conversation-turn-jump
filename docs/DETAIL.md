# Better jump to prompt

Adds a compact **previous / next prompt** pair just above the turn rail in the conversation, so you can step through your own prompts instead of aiming at one rail tick at a time.

## What it does

- **↑ Previous prompt** — the first press lands on the prompt of the turn you are currently reading (the answer you are in the middle of), so you can start again from its first line and see what you asked. Each further press walks one prompt further back.
- **↓ Next prompt** — moves to the following prompt. On the last prompt it scrolls to the bottom of the conversation.
- A direction is greyed out when there is nothing further in that direction, instead of doing nothing.

The two buttons cap the two ends of the turn rail: same left gutter, same width, `↑` just above the ladder and `↓` just below it, so the rail reads as one control. Their positions follow the rail's measured length, so they adapt to the window and to the number of turns. If the two ends would collide, nothing is rendered. In a single-turn conversation (where the host does not draw the rail) the pair falls back to the vertical centre of the same gutter, as long as that gutter is wide enough. It disappears when the layout is too narrow for the gutter, when no conversation is visible, or when nothing would move.

## Requirements and limits

- Built and verified against DeepSeek Harness `0.3.0-rc.1`.
- The host exposes no public "scroll to message" API, so the jump reads the conversation's rendered structure (`data-conversation-scroll`, `data-chat-flow-kind`, `data-chat-node-key`). A DSH release that renames those markers makes the control hide itself rather than break the page.
- Navigation covers the prompts present in the loaded transcript window. When the oldest loaded prompt is already at the reading line and the transcript still has an earlier page, the up button instead jumps to the top of the transcript and lets the host load that page; it is labelled "Load earlier prompts" at that point.
- Keyboard shortcuts are not part of this version.

## Use

No settings. Open a conversation with a long answer, scroll into the middle of it, and press ↑.
