"""Brighter promo music bed: C - G - Am - F pad + soft pluck arpeggio."""
import math
import struct
import wave

SR = 48000
DUR = 45.0


def write_wav(path, samples):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(
            b"".join(
                struct.pack("<h", max(-32767, min(32767, int(s * 32767))))
                for s in samples
            )
        )


# (pad chord, arpeggio notes) per bar, C, G, Am, F repeating, 3.75s/bar
bars = [
    ([130.81, 196.00, 261.63, 329.63], [523.25, 659.25, 783.99, 659.25]),
    ([98.00, 196.00, 246.94, 293.66], [587.33, 783.99, 987.77, 783.99]),
    ([110.00, 164.81, 261.63, 329.63], [523.25, 659.25, 880.00, 659.25]),
    ([87.31, 174.61, 261.63, 349.23], [523.25, 698.46, 880.00, 698.46]),
]
bar_len = 3.75
n = int(SR * DUR)
music = [0.0] * n

for bar_i in range(int(DUR / bar_len)):
    chord, arp = bars[bar_i % len(bars)]
    start = int(bar_i * bar_len * SR)
    length = int(bar_len * SR)
    for i in range(length + SR):
        idx = start + i
        if idx >= n:
            break
        t = i / SR
        env = min(1.0, t / 0.9) * max(0.0, min(1.0, (bar_len + 1.0 - t) / 0.9))
        s = sum(
            math.sin(2 * math.pi * f * t) + 0.3 * math.sin(2 * math.pi * f * 2 * t)
            for f in chord
        )
        music[idx] += s * env * 0.04
    # plucks: 8 eighth-notes per bar
    for step in range(8):
        f = arp[step % len(arp)] * (2 if step >= 6 else 1)
        s0 = start + int(step * bar_len / 8 * SR)
        for i in range(int(SR * 0.5)):
            idx = s0 + i
            if idx >= n:
                break
            t = i / SR
            music[idx] += (
                math.sin(2 * math.pi * f * t)
                + 0.4 * math.sin(2 * math.pi * f * 2 * t)
            ) * math.exp(-t * 7) * 0.045

for i in range(n):
    t = i / SR
    music[i] *= min(1.0, t / 1.2) * min(1.0, max(0.0, (DUR - t) / 2.5))

write_wav("public/promo-music.wav", music)
print("promo-music.wav written")
