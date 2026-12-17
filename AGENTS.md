# Agent instructions

This repository holds marketing and design assets for Fontanelle Italia, fontanelleitalia.com. Documentation in this repository is written in English. Italian appears only where it belongs, the narration script, subtitles and ready to post social copy.

## Promo video

The promo video project lives in `marketing/promo`. Before creating or changing a video, read `marketing/promo/GUIDE.md`, the step by step guide covering the script, the voice model, word timestamps, Remotion, verification and publishing.

A ready made skill for this workflow is included for agent harnesses:

- OpenCode, `.opencode/skills/word-synced-video/SKILL.md`
- Claude Code, `.claude/skills/word-synced-video/SKILL.md`

The two copies are identical, keep them in sync when you edit one.

## Rules that matter

- The voice is the clock. Cue every animation to a spoken word from the word timestamps, never to a hardcoded second.
- Give every animation visible dwell time before a scene change.
- Verify audio edits by transcribing the result back, and verify renders with stills, ffprobe and loudness checks before calling them done.
- Verify counts and claims against current data on the day of rendering, and update the video, subtitles and post copy together.
- Write copy with commas instead of long dashes.
