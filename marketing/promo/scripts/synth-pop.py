"""Short UI pop sound used on selected spoken cue words."""
import math
import struct
import wave

SR = 48000
DUR = 0.18
samples = []
for i in range(int(SR * DUR)):
    t = i / SR
    freq = 620 + 520 * math.exp(-t * 22)
    samples.append(math.sin(2 * math.pi * freq * t) * math.exp(-t * 26) * 0.5)

with wave.open("public/pop.wav", "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(
        b"".join(
            struct.pack("<h", max(-32767, min(32767, int(s * 32767))))
            for s in samples
        )
    )
print("pop.wav written")
