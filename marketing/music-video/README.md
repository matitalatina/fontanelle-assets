# Fontanelle Italia music video: "Bevi Gratis"

The lyric music video for the song "Fontanelle Italia (Bevi Gratis)", rendered fully in code with Python, NumPy and Pillow, then encoded with ffmpeg.

The visuals follow the site identity: dark navy background, electric cyan primary, the faucet logo, and water everywhere. Every element is driven by an analysis of the song itself, so the video breathes with the music instead of being keyframed by hand.

## Layout

```
marketing/music-video/
  source/    the song (m4a, it also carries the timed lyrics as a subtitle track)
  copy/      the lyrics in SRT and the YouTube description with chapters and full text
  assets/    the faucet logo rasterized from the site icon
  publish/   the YouTube thumbnail
  render/    the scripts
  renders/   the final MP4s (the master is not committed, the web version is)
  work/      generated files: decoded wav, analysis.npz, preview stills (not committed)
```

## Render

Requires ffmpeg, python 3, numpy and pillow.

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt

python render/analyze.py        # decodes the song, extracts per-frame features -> work/analysis.npz
python render/render.py        # renders all frames, pipes them to ffmpeg -> renders/*.mp4
python render/render.py --preview 35,66,105   # quick PNG stills in work/previews
python render/make_thumbnail.py              # rebuilds publish/thumbnail.png
```

The master `renders/Fontanelle Italia - Bevi Gratis.mp4` is a 1080p30 H.264/AAC file of about 220 MB, above GitHub's file size limit, so it is gitignored. Upload it to YouTube or attach it to a release. A compressed web copy, `renders/Fontanelle Italia - Bevi Gratis (web 1080p).mp4`, is committed instead (89 MB, 2.9 Mbps video, SSIM 0.99 against the master).

To rebuild the web copy from the master:

```bash
ffmpeg -i master.mp4 -c:v libx264 -preset slow -b:v 2900k -x264-params aq-mode=3 -pass 1 -passlogfile x264pass -an -f null /dev/null
ffmpeg -i master.mp4 -c:v libx264 -preset slow -b:v 2900k -x264-params aq-mode=3 -pass 2 -passlogfile x264pass \
  -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart "Fontanelle Italia - Bevi Gratis (web 1080p).mp4"
```

## How it works

1. `analyze.py` decodes the song to mono 44.1 kHz, then for every video frame (30 fps) computes an FFT and extracts bass, low-mid, mid, high and air band energy with attack/release smoothing, a 96 band log spectrum, an oscilloscope waveform (zero-crossing triggered) and beat onsets from spectral flux. Everything is saved in `work/analysis.npz`.
2. `render.py` draws each frame: the gradient background with a bass driven glow, drifting water caustics, god rays, four water wave ribbons, the oscilloscope, beat ripples, a spectrum with per-band equalization, falling droplets and the lyric block (current line, previous and next dimmed, progress underline) read from the SRT timing. A soft edge-free scrim keeps the lyrics readable.
3. The header shows the faucet logo, "Fontanelle in Italia" and the domain, with a classic shimmer sweep every 30 seconds. Frames are piped as raw RGB into ffmpeg and muxed with the song.
