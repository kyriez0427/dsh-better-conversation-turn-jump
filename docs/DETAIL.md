# Better jump to prompt

Better prompt navigation for DeepSeek Harness: step to the previous or next prompt with two arrows on the turn rail, or with a wheel gesture.

## Why

The turn rail is click-only — one small tick per turn and you have to aim at it. That is more work than it should be when a long answer arrives and all you want is the prompt you just sent.

## What it does

- **↑ Previous prompt** — first press lands on the prompt of the turn you are reading, so you can start the answer again from its first line; each further press walks one prompt back.
- **↓ Next prompt** — moves to the following prompt; on the last one it scrolls to the bottom of the conversation.
- **Wheel** — with the pointer over the rail, a wheel turn or a two-finger scroll moves one prompt per gesture.
- A direction with nowhere to go is greyed out.

The arrows cap the two ends of the rail and disappear when there is nothing to move.

## Use

No settings. Open a conversation with a long answer, scroll into the middle of it, and press ↑ or roll the wheel over the rail.

Works with DeepSeek Harness 0.3.0-rc.1.
