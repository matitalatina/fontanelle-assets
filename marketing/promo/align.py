"""Transcribe a voiceover and emit word-level timestamps.

This is the heart of the pipeline: the voice is the clock. Every animation
cues off these timestamps, never off hardcoded seconds.

Usage:
  ffmpeg -y -i public/voice-final.wav -ar 16000 -ac 1 public/voice-16k.wav
  python align.py                                  # English prototype
  python align.py public/promo-16k.wav src/promo-words.json it base
"""
import json
import re
import sys
import unicodedata
import wave

import numpy as np
from faster_whisper import WhisperModel

IN_WAV = sys.argv[1] if len(sys.argv) > 1 else "public/voice-16k.wav"
OUT_JSON = sys.argv[2] if len(sys.argv) > 2 else "src/words.json"
LANGUAGE = sys.argv[3] if len(sys.argv) > 3 else "en"
MODEL = sys.argv[4] if len(sys.argv) > 4 else "base.en"

# Whisper sometimes normalizes numbers / mishears a word. Since we know the
# script, map those back so cue("thousand") etc. keep working.
CORRECTIONS = {
    "71": "seventy-one",
    "000": "thousand",
    "queued": "cued",
    "122000": "centoventiduemila",
    "122.000": "centoventiduemila",
}


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9'-]", "", text).strip("-'")


# Load 16 kHz mono WAV ourselves (avoids PyAV version quirks in decode_audio).
with wave.open(IN_WAV, "rb") as w:
    assert w.getframerate() == 16000 and w.getnchannels() == 1
    audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
audio = audio.astype(np.float32) / 32768.0

model = WhisperModel(MODEL, device="cpu", compute_type="int8")
segments, _info = model.transcribe(audio, word_timestamps=True, language=LANGUAGE)

words = []
for seg in segments:
    for w in seg.words:
        text = normalize(w.word.strip())
        text = CORRECTIONS.get(text, text)
        if text:
            words.append(
                {"text": text, "start": round(w.start, 3), "end": round(w.end, 3)}
            )

with open(OUT_JSON, "w") as f:
    json.dump(words, f, indent=1)

for w in words:
    print(f"{w['start']:6.2f}  {w['text']}")
print(f"\n{len(words)} words written to {OUT_JSON}")
