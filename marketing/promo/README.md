# Fontanelle Italia promo video

A 45 second promotional video in Italian for [fontanelleitalia.com](https://fontanelleitalia.com), built with [Remotion](https://www.remotion.dev), so every scene is a React component and every animation is cued to a spoken word.

To create another video like this one, follow [GUIDE.md](GUIDE.md), the step by step guide covering the script, the voice model, word timestamps, Remotion, verification, publishing, and the agent skill included in this repository.

The story is water first. Drinking fountains are the core promise, and the other points of interest, public toilets, bicycle parking and playgrounds, arrive later as an explicit bonus with the line "E non solo acqua". The visuals use the site palette, dark navy background, electric cyan primary, and the category colors and FontAwesome icons from the map.

## Render

```bash
npm install
npm run assets   # optional, refreshes the logo and synthesizes music and pop sounds
npm run render            # 1280x720, out/promo.mp4
npm run render:1080p      # 1920x1080, out/promo-1080p.mp4
npm run render:vertical   # 1080x1920 for Reels, TikTok and Shorts
npm run studio            # preview and scrub in the browser
```

The voiceover, logo, music and pop sounds are committed in `public/`, and the current renders are in `renders/`, so the project renders out of the box.

## How it was made

The voice is the clock. The workflow that worked well:

1. Write the script, see `script-it.txt`.
2. Synthesize or record the voiceover first, before any animation.
3. Transcribe the final audio with word level timestamps, see `align.py`, which uses faster-whisper and writes `src/promo-words.json`.
4. Build scenes as React components in `src/Promo.tsx`, and cue every animation to a named spoken word with the `cue()` helper, never to hardcoded seconds.
5. Start each motion a few frames before its cue word, so it settles as the word lands.
6. Give every animation visible dwell time before a scene change. If the voice moves too fast, insert a short breath in the audio and shift the later word timestamps.
7. Render stills and a contact sheet for visual checks, then render the final MP4 and verify duration and audio levels.

## Voiceover

The current voice is a composed Italian female text to speech voice, synthesized at speed 108, then stretched slightly with ffmpeg `atempo=0.966`, delayed by 500ms, and padded to 45 seconds. A 500ms breath was inserted after "pensati per ciclisti e famiglie", cut inside the natural silence between sentences with short fades, so the audience chips stay visible before the scene changes.

To use a different voice, or a real recording, replace the audio, re-run the alignment, and check the cue words in `src/Promo.tsx` against the new transcript, since the transcriber sometimes merges or splits words differently.

```bash
ffmpeg -i voice.mp3 -ar 16000 -ac 1 public/promo-16k.wav
python3 align.py public/promo-16k.wav src/promo-words.json it base
```

## Data and counts

Counts in the video come from the Fontanelle database as of 17 December 2026: 71.269 fontanelle, 8.515 bagni pubblici, 18.079 parcheggi bici, 24.349 parchi giochi, 122.212 points in total. Recheck the current database before re-rendering, and update the video, the subtitles and the post copy together.

The Italy outline in `src/italy-paths.json` is generated from Natural Earth data, see `make-italy.mjs`, which reads the world-atlas package, projects the coastline, and simplifies it into SVG paths.

## Copy

Ready to post Italian text for Instagram, TikTok, Facebook, YouTube and X is in `copy/testi-per-la-pubblicazione.txt`, and the Italian subtitles matching the burnt-in captions are in `copy/fontanelleitalia-promo-it.srt`.
