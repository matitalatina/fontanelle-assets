# How to create another video like this one

This guide explains, step by step, how the Fontanelle Italia promo in this folder was made, and how to make a similar word synced animated video, with a human, with Claude Code, or with another agent harness.

The one idea behind everything is simple, the voice is the clock. You record or synthesize the voiceover first, you extract the timestamp of every spoken word, and then every animation is cued to a word, never to a hardcoded second. If the voice changes, the animation follows.

## What you need

- Node.js 18 or newer, and npm.
- Python 3.10 or newer, for the transcription script and the music synth.
- ffmpeg and ffprobe on your PATH, for audio preparation and verification.
- A text to speech voice, or your own recorded voice. Details below.
- Optional, an agent harness such as Claude Code. A ready made skill for it is included in this repository, see the last section.

Install the project dependencies once:

```bash
cd marketing/promo
npm install
python3 -m venv .venv
.venv/bin/pip install faster-whisper numpy
```

## Step 1, write the script

Write for the ear, not for the eye. Short sentences, one idea per sentence, and say numbers in words when the voice has to pronounce them, for example "settantunomila" instead of "71.000". Keep one clear story. In this promo the story is drinking water first, and the other points of interest arrive later with an explicit transition, "E non solo acqua", so the viewer is never confused about why toilets and playgrounds suddenly appear.

Aim for about 110 to 120 words for 45 seconds. Read it aloud with a timer before synthesizing anything. Verify every number and claim against the current data on the day you render, counts go stale quickly.

The script used here is in `script-it.txt`.

## Step 2, generate the voice

The voice in the current promo is a synthesized Italian female voice, chosen because it sounds composed and calm rather than enthusiastic. The exact voice used through the Muse text to speech tool is:

- Voice name, Plain Quill
- Voice id, `avocado_v2:vd_c8_it_it_86969d4c81b2`
- Language, Italian, `it`
- Speed, 108, where 100 is the default pace

That voice id belongs to the Muse harness, it is not a public model you can call from your own code. If you work outside Muse, use any good Italian text to speech service, for example ElevenLabs, Azure Speech, Google Cloud Text to Speech, or OpenAI text to speech, and pick a calm female voice. Two practical tips from this project:

- Generate short samples of the first and last sentence with 3 candidate voices, and choose by ear before synthesizing the whole script. Tone matters more than small pronunciation differences.
- Some services return word timestamps directly with the audio. ElevenLabs has a with-timestamps endpoint, Azure returns word boundaries. If yours does, you can skip step 4 and convert its output to the same JSON shape.

A real recorded voice works just as well, and usually sounds better. Record in a quiet room, close to the microphone, one take per sentence if needed, and keep the pauses natural.

## Step 3, prepare the final audio

The animation, the captions and the scene changes all assume one final audio file, `public/promo-voice-final.wav`, exactly as long as the composition, 45 seconds here. Prepare it with ffmpeg:

```bash
ffmpeg -i voice-raw.mp3 -filter:a "atempo=0.966,adelay=500:all=1,apad=whole_dur=45s" -ar 48000 public/promo-voice-final.wav
```

What each part does:

- `atempo` stretches or compresses the pace a little, without changing pitch. Stay between 0.92 and 1.08, outside that range voices start to sound artificial. In this promo the raw voice was 40.9 seconds, so `atempo=0.966` stretched it to fill the timeline with a short intro and outro.
- `adelay=500:all=1` adds half a second of silence at the start, so the first word does not hit at frame zero.
- `apad=whole_dur=45s` pads silence at the end up to the full duration.

If one animation needs more time on screen, insert a breath in the voiceover. Cut inside a natural silence between sentences, never inside a word, add short fades at the join, and join the pieces with the concat filter. Do not use `amix` with a delay to insert a pause, `amix` starts both inputs at time zero, so the second half of the voice plays underneath the first half. That bug shipped once in this project, and it sounds like two voices at the same time. The correct shape is:

```bash
ffmpeg -i voice.wav -filter_complex "[0]atrim=start=0:end=28.52,asetpts=PTS-STARTPTS,afade=t=out:st=28.50:d=0.02[a];anullsrc=r=48000:cl=mono,atrim=start=0:end=0.5,asetpts=PTS-STARTPTS[sil];[0]atrim=start=28.86,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.02[b];[a][sil][b]concat=n=3:v=0:a=1,atrim=start=0:end=45[out]" -map "[out]" -ar 48000 public/promo-voice-final.wav
```

After any audio edit, verify by transcribing the result back, step 4, and by checking loudness:

```bash
ffmpeg -i public/promo-voice-final.wav -af volumedetect -f null -
```

A mean volume around minus 25 dB and a max around minus 3 dB worked well here, with the music bed mixed low underneath in the composition.

## Step 4, get the word timestamps

This is the heart of the pipeline. The tool used here is faster-whisper, a fast local implementation of OpenAI Whisper, with the `base` model for Italian and word timestamps enabled. It runs on CPU in a few seconds for a 45 second clip, and it is free and offline.

```bash
ffmpeg -y -i public/promo-voice-final.wav -ar 16000 -ac 1 public/promo-16k.wav
.venv/bin/python align.py public/promo-16k.wav src/promo-words.json it base
```

`align.py` in this folder does three things worth knowing:

- It loads the 16 kHz mono WAV itself with the Python `wave` module and numpy, instead of letting faster-whisper decode the file. That avoids a version quirk in its PyAV based decoder.
- It normalizes each word, lower case, accents stripped, punctuation removed, so cue lookups are simple, for example `città` becomes `citta`, and `l'acqua` becomes the tokens `l` and `acqua`.
- It has a small corrections map for words Whisper normalizes or mishears. Since you know the script, map them back, for example the number tokens `71` and `000` become `seventy-one` and `thousand`, which the counter animation cues on.

The output, `src/promo-words.json`, is a flat list like this:

```json
[{"text": "sete", "start": 0.7, "end": 1.42}, {"text": "bambini", "start": 2.84, "end": 3.64}]
```

Always read the printed transcript once. Whisper sometimes merges words, for example "in bici" can come back as one token, `imbici`, and sometimes splits them. Your cue names in the code must match the tokens that actually came out, not the words in the script. A cue for a missing word silently returns frame 0 in this project, so check every cue name against the JSON.

Model choice, `base` was accurate enough for clean synthesized Italian. For a real recording with background noise, or for a final polish, try `small` or `medium`, they are slower but more accurate. For English, `base.en` is a good default.

## Step 5, build the video with Remotion

The library is Remotion. It renders React components to video, frame by frame, in headless Chrome, and encodes with ffmpeg. You write normal React and CSS, and Remotion asks your component, what should frame N look like. There is no timeline editor, the code is the timeline, which is exactly why it works well with an agent.

The concepts you need, all visible in `src/Promo.tsx`:

- A composition is a registered video, with width, height, fps and duration in frames. See `src/Root.tsx`. This project has `Promo`, 1280x720 at 30 fps for 1350 frames, and `PromoVertical`, 1080x1920, which embeds the 16:9 promo in the middle with a hook above and a call to action below.
- `useCurrentFrame()` tells a component which frame it is rendering. Everything is a pure function of that number.
- `interpolate(frame, [from, to], [a, b])` maps frames to values, with clamping and easing. Use an easing curve, for example `Easing.bezier(0.16, 1, 0.3, 1)`, for anything that moves. Linear motion looks cheap, eased motion looks professional. The bottle fill in scene 2 is the example, eased level, sloshing surface, rising bubbles.
- `spring({frame, fps, config})` gives natural entrances. This project wraps it in a `useEnter(cueFrame)` hook that starts the spring 3 frames before the cue word, so the element settles as the word is spoken.
- `Sequence` and plain conditional rendering place scenes on the timeline. Here each scene has a start and end frame derived from cue words, with a short crossfade, see the `SceneShell` component and the `bounds` array.
- `Audio` and `staticFile()` play files from `public/`. The voice, the music bed at low volume, and small pop sounds placed on selected cue words with `Sequence`.
- `Img` with `staticFile()` for the logo. Give the logo real padding inside its tile, a cropped logo squeezed against the edges looks wrong.

The cue helper is the bridge between voice and animation:

```ts
const cue = (word: string, occurrence = 0): number => {
  const hits = WORDS.filter((w) => w.text === word);
  const hit = hits[Math.min(occurrence, hits.length - 1)];
  return hit ? Math.round(hit.start * FPS) : 0;
};
```

Then animations read like the script, `useEnter(cue('bambini'))`, a counter that runs from `cue('oltre')` to `cue('fontanelle', 1)`, a scene that ends at `cue('gratis') - 10`. When the voice changes, you re-run step 4 and the whole video re-times itself. Scene boundaries and caption chunks are the only places that may need a small manual adjustment.

Design notes that made this promo look like the site, reuse them for consistency:

- Palette, navy `#06102e` to `#0a1b47` background, card `rgba(18,39,94,0.88)`, primary cyan `#00bafe`, ice text `#d8f1ff`, muted `#a9c6e8`.
- Category colors, fontanelle lime `#7ed957`, bagni pink `#f472b6`, parcheggi bici blue `#4da3ff`, parchi giochi amber `#fbbf24`, with the same FontAwesome icons as the map.
- Inter font, letter spaced uppercase eyebrows, very rounded cards, full pill buttons.
- Burnt-in captions at the bottom, so the video works muted on social media. Keep caption chunks aligned to the cue words, and export the same text as an `.srt` file for YouTube and Facebook, see `copy/`.
- Geographic shapes should come from real data, not hand drawing. The Italy outline is generated from Natural Earth data by `make-italy.mjs`. A hand drawn boot was the first version, and it was visibly wrong.
- Sliding background elements must be wider than the frame plus their travel distance, otherwise the edge crop becomes visible partway through. The bottom wave in this project is the example, it now extends well past both sides.

## Step 6, preview, check, render

Preview interactively while you build:

```bash
npm run studio
```

Before the final render, export stills at key frames and look at them, one per scene, plus any frame a viewer might complain about:

```bash
npx remotion still src/index.ts Promo out/still-360.png --frame=360
```

Check these things in the stills and in a full watch with sound:

- Every animation has visible dwell time before its scene changes. If an element appears less than about half a second before the cut, the viewer will miss it. Fix it in the audio, with a breath, not by rushing the animation.
- Text does not overflow, captions match the spoken words, the logo has breathing room, background elements never show a crop edge.
- One voice only, no overlap, no glitch at edit joins, music low enough that every word is clear.
- Numbers, names and the call to action are current and correct.

Then render the formats you need:

```bash
npm run render            # 1280x720
npm run render:1080p      # 1920x1080, same composition scaled by 1.5
npm run render:vertical   # 1080x1920 for Reels, TikTok and Shorts
```

Verify the outputs, duration, dimensions and audio levels:

```bash
ffprobe -v error -show_entries format=duration -show_entries stream=width,height -of csv=p=0 out/promo.mp4
ffmpeg -i out/promo.mp4 -af volumedetect -f null -
```

For the vertical cut, keep essential content out of the top 160 pixels and the bottom 300 pixels, where the Reels and TikTok interfaces draw their own buttons and captions.

## Overlaying animation on a talking head video

The reference style for this project has the author talking on camera, with animated graphics appearing beside and over the footage. There are two ways to build that, and the first one is usually better.

### Option A, composite inside Remotion, no alpha needed

Put the talking head footage in `public/`, render it as the bottom layer, and draw the animated components on top in the same composition. One render, one MP4, perfect sync, no alpha channel involved.

```tsx
import {AbsoluteFill, OffthreadVideo, staticFile} from 'remotion';

export const TalkingPromo: React.FC = () => (
  <AbsoluteFill>
    <OffthreadVideo src={staticFile('talking.mp4')} />
    {/* animated cards, counters, lower thirds, captions go here,
        cued to the same word timestamps as before */}
  </AbsoluteFill>
);
```

The workflow does not change. Extract the audio from the talking video, align it with `align.py`, and cue the graphics to the author's real words. Design for the footage, keep the face clear, put cards on the empty side of the frame, use semi transparent card backgrounds so the footage shows through a little, and keep captions in a safe area. A common layout is the author full frame with graphics on one side, or the author shrunk into a rounded rectangle or circle in a corner while the animation takes the rest of the frame. Both are just CSS positioning in Remotion.

### Option B, export a transparent overlay for a video editor

Use this when the final edit happens in Premiere, DaVinci Resolve, Final Cut or CapCut, and the animation should be a separate track above the footage. An MP4 with H.264 cannot carry an alpha channel, so the exported promo from this project has no transparency, and lowering its opacity in an editor only makes the whole rectangle translucent, background included.

For a real alpha overlay, two things must change together:

1. The composition must actually be transparent. Remove the opaque background component, in this project that is the `Background` component in `src/Promo.tsx`, and keep only the cards, text and graphics you want above the footage. Check with the checkerboard toggle in Remotion Studio.
2. Render with an alpha capable codec, PNG frames, and an alpha pixel format.

For video editors, ProRes 4444 in a `.mov` file, best quality, large files:

```bash
npx remotion render src/index.ts PromoOverlay out/overlay.mov --image-format=png --pixel-format=yuva444p10le --codec=prores --prores-profile=4444
```

For the web, VP9 in a `.webm` file, smaller, supported by Chrome and Firefox:

```bash
npx remotion render src/index.ts PromoOverlay out/overlay.webm --image-format=png --pixel-format=yuva420p --codec=vp9
```

Then place the overlay file on the track above the talking footage in your editor, and align its start with the moment the speech starts. Verify the alpha survived with ffprobe, the pixel format should contain an `a`, for example `yuva444p10le` or `yuva420p`:

```bash
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt out/overlay.mov
```

If the overlay shows a black background in the editor, one of the three settings was missed, the composition still paints a background, the frames were JPEG instead of PNG, or the codec was H.264. See the Remotion documentation on transparent videos, https://www.remotion.dev/docs/transparent-videos.

## Step 7, publish

The `copy/` folder has ready to post Italian text for Instagram, TikTok, Facebook, YouTube and X, plus the `.srt` subtitles. Update the counts in the copy, the video and the subtitles together, they drift apart easily. Write copy with commas instead of long dashes, it reads more human.

## Working with an agent harness, and the skill

You do not strictly need a skill. A capable agent with shell access can do this whole workflow from this guide alone, because every step is a command line tool, ffmpeg, Python, npm, and the Remotion CLI.

A skill still helps a lot, for three reasons. It stops the agent from hardcoding seconds instead of cueing to words. It carries the hard won lessons, dwell time, the `amix` pause bug, wave crop, logo padding, so they are not relearned by shipping them again. And it makes the agent verify, stills before render, transcript read back, loudness check, instead of declaring success after a render command exits.

This repository includes a ready made skill at the repository root, in both locations harnesses look for. OpenCode finds it at `.opencode/skills/word-synced-video/SKILL.md`, and it also reads the compatibility path `.claude/skills/word-synced-video/SKILL.md`, which is where Claude Code looks. The two copies are identical, keep them in sync when you edit one. An `AGENTS.md` at the repository root points every harness at this guide and at the skill, which helps even when skill discovery is disabled. If your harness uses a different location, copy that folder there, the content is plain Markdown with no harness specific syntax beyond the front matter name and description.

Remotion also publishes an official skill for agents, which teaches the library APIs in depth. Install it alongside the project skill:

```bash
npx remotion skills add
```

A good prompt to start a new video with an agent looks like this, adapt the details:

```text
Create a 45 second promo video in Italian for fontanelleitalia.com, following
marketing/promo/GUIDE.md. Water first, other points of interest as an explicit
bonus. Use the site palette and category icons. Synthesize the voice first,
align it word by word with align.py, cue every animation to spoken words, give
every animation dwell time, export stills and check them before rendering, and
deliver 16:9, 1080p and vertical 9:16 renders with Italian captions and an SRT.
```

## Checklist for a new video

- Script written for the ear, numbers in words, one clear story, facts verified today.
- Voice chosen by ear from short samples, or recorded cleanly.
- Final audio prepared to the exact composition duration, edits cut in silences, joined with concat, verified by transcribing it back.
- Word timestamps generated, transcript read, every cue name checked against the actual tokens.
- Scenes cued to words, eased motion, dwell time before every cut, captions burnt in and exported as SRT.
- Stills checked, full watch with sound, loudness verified.
- All formats rendered and verified, copy updated with the same numbers.
