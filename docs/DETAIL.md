# Better jump to prompt

Adds a compact **previous / next prompt** pair just above the turn rail in the conversation, so you can step through your own prompts instead of aiming at one rail tick at a time.

## What it does

- **↑ Previous prompt** — the first press lands on the prompt of the turn you are currently reading (the answer you are in the middle of), so you can start again from its first line and see what you asked. Each further press walks one prompt further back.
- **↓ Next prompt** — moves to the following prompt. On the last prompt it scrolls to the bottom of the conversation.
- A direction is greyed out when there is nothing further in that direction, instead of doing nothing.

The pair follows the turn rail: same left gutter, same width, docked above it. If there is no room above the rail it docks below; if neither fits, it is not rendered at all. It also disappears when there is no rail (fewer than two turns, narrow layout), when no conversation is visible, or when the answer is short enough that nothing would move.

## Requirements and limits

- Built and verified against DeepSeek Harness `0.3.0-rc.1`.
- The host exposes no public "scroll to message" API, so the jump reads the conversation's rendered structure (`data-conversation-scroll`, `data-chat-flow-kind`, `data-chat-node-key`). A DSH release that renames those markers makes the control hide itself rather than break the page.
- Navigation covers the prompts present in the loaded transcript window. Prompts older than the loaded window are not fetched by these buttons; use the host's own history loading for those.
- Keyboard shortcuts are not part of this version.

## Use

No settings. Open a conversation with a long answer, scroll into the middle of it, and press ↑.
