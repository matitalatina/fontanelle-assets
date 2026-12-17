---
name: word-synced-video
description: Create word synced animated explainer or promo videos with Remotion, where the voiceover is recorded or synthesized first, transcribed with word level timestamps, and every animation is cued to a spoken word. Use for promo videos, product explainers, and social cuts in this repository.
---

# Word synced video

Read `marketing/promo/GUIDE.md` in this repository before starting, it is the full step by step guide with commands, the voice used, and the lessons learned. This skill is the short version, the rules that matter most.

## Core rule

The voice is the clock. Synthesize or record the voiceover first, extract word level timestamps, and cue every animation to a named spoken word, never to a hardcoded second. When the voice changes, re-align and the video re-times itself.

## Workflow

1. Write the script for the ear, short sentences, numbers in words, one clear story. Verify every number and claim against current data on the day of rendering.
2. Choose the voice by ear from short samples of the first and last sentence. For Italian, a calm composed female voice worked best here, the exact voice and settings are in the guide.
3. Prepare one final audio file at the exact composition duration with ffmpeg, small `atempo` adjustment only, 500ms intro silence, padded to full length.
4. Align with faster-whisper, model `base` for Italian, using `marketing/promo/align.py`. Read the printed transcript, cue names must match the tokens that actually came out, Whisper merges and splits words, for example "in bici" can become `imbici`.
5. Build scenes in Remotion, React components, `useCurrentFrame`, `interpolate` with easing, `spring` entrances starting about 3 frames before the cue word. Linear motion looks cheap, ease everything.
6. Export stills at key frames and inspect them before the final render. Then render, and verify duration, dimensions and loudness with ffprobe and ffmpeg volumedetect.
7. Deliver the formats asked for, usually 16:9, 1080p with `--scale=1.5`, and vertical 9:16 with essential content clear of the top 160px and bottom 300px.

## Hard won lessons, do not relearn these

- Dwell time. Every animation must be visible for at least about half a second before its scene changes. If the voice moves too fast, insert a breath in the audio and shift the later word timestamps.
- Inserting a pause. Cut inside a natural silence between sentences, add short fades, join with the ffmpeg concat filter. Never use `amix` with a delay for this, `amix` starts both inputs at time zero, so the second half of the voice plays underneath the first half and sounds like two voices at once.
- Verify audio edits by transcribing the result back and reading the words. A clean transcript in the right order is the proof.
- Sliding background elements must be wider than the frame plus their travel distance, or the edge crop shows partway through.
- Give logos real padding inside their tile. A cropped logo squeezed against the edges looks wrong.
- Geographic shapes come from real data, for example Natural Earth through the world-atlas package, never hand drawn.
- Burn in captions so the video works muted, and export the same text as an SRT file.
- Write copy with commas instead of long dashes, it reads more human.
- Keep one clear story. Secondary features arrive with an explicit transition, so the viewer is never confused about why a new topic appeared.

## Remotion notes

- A composition is width, height, fps and duration in frames, registered in `src/Root.tsx`.
- Everything is a pure function of `useCurrentFrame()`. There is no timeline editor, the code is the timeline.
- `Audio` and `Img` load from `public/` through `staticFile()`. Keep the music bed low, around volume 0.22 here, so every word stays clear.
- Also install the official Remotion agent skill for API depth, `npx remotion skills add`.
- Talking head overlays. Prefer compositing inside Remotion, footage as the bottom layer with `OffthreadVideo`, graphics cued to the aligned speech on top, one MP4 out. For an editor overlay, the composition must have no opaque background, and the render must use PNG frames with an alpha codec, ProRes 4444 `.mov` for editors or VP9 `.webm` for the web. H.264 MP4 has no alpha channel. Details and commands are in the guide.
