# Better jump to prompt

Adds a simple **up / down** button pair to the conversation: jump back to your previous prompt, or move on to the next one.

## What it does

- **↑ Previous prompt** — first press lands on the prompt of the turn you are reading, so you can start the answer again from its first line and see what you asked. Each further press walks one prompt further back.
- **↓ Next prompt** — moves to the following prompt; on the last one it scrolls to the bottom of the conversation.
- A direction with nowhere to go is greyed out, so there is never a dead click.

The buttons sit on the two ends of the conversation's turn rail, in the same left gutter, and disappear when there is nothing to move.

## Use

No settings. Open a conversation with a long answer, scroll into the middle of it, and press ↑.

Works with DeepSeek Harness 0.3.0-rc.1.
