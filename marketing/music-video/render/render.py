#!/usr/bin/env python3
"""Render a Fontanelle in Italia lyric music video from the song + analysis."""
import argparse, math, os, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

# ----------------------------------------------------------------------------
# Config
# ----------------------------------------------------------------------------
W, H = 1920, 1080
FPS = 30
BASE = Path(__file__).resolve().parents[1]
SONG = BASE / "source" / "Fontanelle Italia (Bevi Gratis).m4a"
WORK = BASE / "work"
ANALYSIS = WORK / "analysis.npz"
LYRICS = BASE / "copy" / "fontanelleitalia-bevi-gratis-it.srt"
ASSETS = BASE / "assets"
RENDERS = BASE / "renders"

PRIMARY = (0, 186, 254)
PALE = (184, 230, 254)
MINT = (94, 240, 200)
WHITE = (240, 250, 255)
DEEP = (28, 24, 75)

AVENIR = "/System/Library/Fonts/Avenir Next.ttc"
F_BOLD, F_DEMI, F_MED, F_REG, F_HEAVY = 0, 2, 5, 7, 8

ASSETS = "assets"

# ----------------------------------------------------------------------------
# Small helpers
# ----------------------------------------------------------------------------
def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))

def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3

def lerp(a, b, t):
    return a + (b - a) * t

def lerp_color(c1, c2, t):
    return tuple(int(round(lerp(a, b, t))) for a, b in zip(c1, c2))

def font(size, idx=F_REG):
    return ImageFont.truetype(AVENIR, size, index=idx)

# ----------------------------------------------------------------------------
# Lyrics
# ----------------------------------------------------------------------------
def parse_srt(path):
    entries = []
    blocks = open(path, encoding="utf-8").read().strip().split("\n\n")
    for b in blocks:
        rows = b.strip().splitlines()
        if len(rows) < 3:
            continue
        times = rows[1]
        text = " ".join(rows[2:]).strip()
        if not text or text.startswith("["):
            continue
        a, bb = times.split(" --> ")
        def sec(s):
            hh, mm, rest = s.split(":")
            ss, ms = rest.replace(",", ".").split(".")
            return int(hh) * 3600 + int(mm) * 60 + int(ss) + int(ms) / 1000
        entries.append({"start": sec(a), "end": sec(bb), "text": text})
    # merge back-to-back identical lines
    merged = []
    for e in entries:
        if merged and merged[-1]["text"] == e["text"] and abs(merged[-1]["end"] - e["start"]) < 0.05:
            merged[-1]["end"] = e["end"]
        else:
            merged.append(dict(e))
    return merged

# ----------------------------------------------------------------------------
# Text rendering (cached)
# ----------------------------------------------------------------------------
class TextFactory:
    def __init__(self):
        self.cache = {}

    def get(self, text, size, idx=F_REG, color=WHITE, glow=PRIMARY, glow_radius=None, tracking=0):
        key = (text, size, idx, color, glow, glow_radius, tracking)
        if key in self.cache:
            return self.cache[key]
        f = font(size, idx)
        if tracking:
            # measure with tracking
            tmp = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
            widths = [tmp.textlength(ch, font=f) for ch in text]
            tw = int(sum(widths) + tracking * (len(text) - 1))
            asc, desc = f.getmetrics()
            th = asc + desc
        else:
            tmp = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
            bb = tmp.textbbox((0, 0), text, font=f)
            tw = bb[2] - bb[0]
            th = bb[3] - bb[1]
            asc, desc = f.getmetrics()
        gr = glow_radius if glow_radius is not None else max(6, size // 4)
        pad = gr * 2 + 6
        img = Image.new("RGBA", (tw + pad * 2, th + pad * 2), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        if tracking:
            x = pad
            for ch in text:
                d.text((x, pad), ch, font=f, fill=color + (255,))
                x += d.textlength(ch, font=f) + tracking
        else:
            d.text((pad, pad), text, font=f, fill=color + (255,))
        # glow from alpha (kept subtle so the text stays crisp)
        alpha = img.split()[3].filter(ImageFilter.GaussianBlur(min(gr, 16)))
        glow_img = Image.new("RGBA", img.size, glow + (0,))
        glow_img.putalpha(alpha.point(lambda v: int(v * 0.5)))
        res = {"glow": glow_img, "main": img, "w": tw, "h": th, "pad": pad}
        self.cache[key] = res
        return res

# ----------------------------------------------------------------------------
# Assets
# ----------------------------------------------------------------------------
def load_logo_alpha():
    src = Image.open(os.path.join(ASSETS, "icon.svg.png")).convert("L")
    a = np.array(src, dtype=np.uint8).astype(np.int16)
    alpha = np.clip(255 - a, 0, 255).astype(np.uint8)  # black glyph -> opaque
    im = Image.fromarray(alpha, "L")
    bbox = im.getbbox()
    return im.crop(bbox)

LOGO_ALPHA = None

def tinted_logo(height, color):
    w = int(LOGO_ALPHA.width * height / LOGO_ALPHA.height)
    a = LOGO_ALPHA.resize((w, height), Image.LANCZOS)
    img = Image.new("RGBA", (w, height), color + (0,))
    img.putalpha(a)
    return img

def make_background():
    """Half-res smooth background with gradient, vignette, baked mist."""
    hw, hh = W // 2, H // 2
    ys = np.linspace(0, 1, hh, dtype=np.float32)[:, None]
    stops_y = [0.0, 0.35, 0.62, 0.85, 1.0]
    stops_c = np.array([
        [3, 5, 18],
        [10, 14, 44],
        [13, 25, 66],
        [8, 16, 48],
        [4, 8, 28],
    ], dtype=np.float32)
    grad = np.zeros((hh, 3), dtype=np.float32)
    for ch in range(3):
        grad[:, ch] = np.interp(ys[:, 0], stops_y, stops_c[:, ch])
    bg = np.repeat(grad[:, None, :], hw, axis=1)
    # vignette
    yy, xx = np.mgrid[0:hh, 0:hw].astype(np.float32)
    dx = (xx - hw / 2) / (hw / 2)
    dy = (yy - hh / 2) / (hh / 2)
    d = np.sqrt(dx ** 2 + dy ** 2 * 0.85)
    vig = 1.0 - 0.42 * np.clip(d / 1.15, 0, 1) ** 2.0
    bg *= vig[..., None]
    # bottom mist
    mist = np.exp(-((yy - hh * 0.99) / (hh * 0.22)) ** 2)[..., None]
    bg += mist * np.array([6, 22, 40], dtype=np.float32)
    # subtle dither noise
    rng = np.random.default_rng(7)
    bg += rng.integers(-2, 3, size=(hh, hw, 1)).astype(np.float32)
    return np.clip(bg, 0, 255)

def radial_falloff(hw, hh, cx, cy, rx, ry, power=2.0):
    yy, xx = np.mgrid[0:hh, 0:hw].astype(np.float32)
    d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    return np.exp(-d * power).astype(np.float32)

def droplet_sprite(size, color=WHITE):
    r = size // 2
    img = Image.new("RGBA", (size * 2 + 4, size * 3 + 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = size + 2, size * 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (200,))
    d.polygon([(cx, cy - int(r * 2.1)), (cx - int(r * 0.8), cy - int(r * 0.2)), (cx + int(r * 0.8), cy - int(r * 0.2))], fill=color + (200,))
    d.ellipse([cx - r // 2 - 2, cy - r // 3 - 2, cx - r // 2 + 2, cy - r // 3 + 2], fill=(255, 255, 255, 230))
    return img

# ----------------------------------------------------------------------------
# Renderer
# ----------------------------------------------------------------------------
class Renderer:
    def __init__(self):
        global LOGO_ALPHA
        LOGO_ALPHA = load_logo_alpha()
        data = np.load(ANALYSIS)
        self.bass = data["bass"].astype(np.float32)
        self.lowmid = data["lowmid"].astype(np.float32)
        self.mid = data["mid"].astype(np.float32)
        self.high = data["high"].astype(np.float32)
        self.air = data["air"].astype(np.float32)
        self.rms = data["rms"].astype(np.float32)
        bars = data["bars"].astype(np.float32)
        # per-band equalization so quiet high bands still dance, blended with
        # the original curve to keep the bass-driven shape of the song
        q = np.percentile(bars, 99, axis=0) + 1e-6
        eq = np.clip(bars / q, 0, 1.0) ** 0.8
        mix = 0.62 * eq + 0.38 * np.clip(bars, 0, 1.0)
        self.bars = mix * (0.5 + 0.5 * np.clip(self.rms[:, None] / 0.9, 0, 1.2))
        self.wave = data["wave"].astype(np.float32)
        self.onsets_t = data["onsets_t"].astype(np.float32)
        self.onsets_s = data["onsets_s"].astype(np.float32)
        self.n_frames = int(data["n_frames"])
        self.duration = float(data["duration"])
        self.lines = parse_srt(str(LYRICS))
        self.tf = TextFactory()
        self.bg_half = make_background()
        hw, hh = W // 2, H // 2
        qw, qh = W // 4, H // 4
        self.glow_main = radial_falloff(qw, qh, qw / 2, qh * 0.52, qw * 0.62, qh * 0.78, 2.4)
        self.glow_bottom = radial_falloff(qw, qh, qw / 2, qh * 1.06, qw * 0.75, qh * 0.5, 2.2)
        self.glow_top = radial_falloff(qw, qh, qw * 0.5, qh * 0.1, qw * 0.6, qh * 0.4, 3.0)
        self.qyy, self.qxx = np.mgrid[0:qh, 0:qw].astype(np.float32)
        # static phase fields for the water caustics (only the phase animates)
        self.caus_a = self.qxx * 0.028 + self.qyy * 0.021
        self.caus_b = self.qxx * 0.019 - self.qyy * 0.026
        self.caus_c = self.qxx * 0.041 + self.qyy * 0.009
        self.ray_fall = np.exp(-self.qyy / (qh * 0.5)).astype(np.float32)
        self.ray_stripes = []
        for k in range(3):
            cx = qw * (0.3 + 0.2 * k)
            self.ray_stripes.append(
                np.exp(-((self.qxx - cx) / (qw * 0.022)) ** 2).astype(np.float32))
        # cached header
        self.header = self._make_header()
        self.header_alpha = self.header.split()[3]
        self.shine_band = self._make_shine_band()
        self.block_scrim, self.block_scrim_pos = self._make_block_scrim()
        self.closing = self._make_closing()
        # droplets and bubbles
        rng = np.random.default_rng(11)
        self.drops = []
        for _ in range(26):
            size = int(rng.integers(7, 15))
            self.drops.append({
                "x": float(rng.uniform(0, W)),
                "phase": float(rng.uniform(0, 1)),
                "speed": float(rng.uniform(0.7, 1.5)),
                "size": size,
                "alpha": float(rng.uniform(0.07, 0.17)),
                "sway": float(rng.uniform(8, 22)),
                "sway_f": float(rng.uniform(0.4, 0.9)),
                "sprite": droplet_sprite(size),
            })
        # spectrum palette precomputed
        self.bar_colors = []
        for b in range(96):
            t = b / 95
            if t < 0.5:
                c = lerp_color(PRIMARY, MINT, t * 2)
            else:
                c = lerp_color(MINT, PALE, (t - 0.5) * 2 * 0.55)
            self.bar_colors.append(c)
        self.xs = np.arange(W, dtype=np.float32)

    # -- static compositions ------------------------------------------------
    def _make_header(self):
        img = Image.new("RGBA", (W, 190), (0, 0, 0, 0))
        name = self.tf.get("Fontanelle in Italia", 52, F_DEMI, WHITE, PRIMARY, 18)
        dom = self.tf.get("fontanelleitalia.com", 24, F_MED, PRIMARY, PRIMARY, 10, tracking=7)
        logo = tinted_logo(56, PALE)
        gap = 20
        total = logo.width + gap + name["w"]
        x0 = (W - total) / 2
        img.alpha_composite(logo, (int(x0), 26))
        img.alpha_composite(name["glow"], (int(x0 + logo.width + gap - name["pad"]), 26 - name["pad"] + 2))
        img.alpha_composite(name["main"], (int(x0 + logo.width + gap - name["pad"]), 26 - name["pad"] + 2))
        dx = (W - dom["w"]) / 2
        img.alpha_composite(dom["glow"], (int(dx - dom["pad"]), 104 - dom["pad"]))
        img.alpha_composite(dom["main"], (int(dx - dom["pad"]), 104 - dom["pad"]))
        return img

    def _make_block_scrim(self):
        """Edge-free soft dark cloud behind the lyric block (smoothstep falloff)."""
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        dx = np.abs(xx - W / 2) / 860.0
        dy = np.abs(yy - 578) / 235.0

        def prof(v, inner):
            k = np.clip((v - inner) / (1 - inner), 0, 1)
            return 1 - k * k * (3 - 2 * k)

        a = 50.0 * prof(dx, 0.50) * prof(dy, 0.40)
        img = Image.new("RGBA", (W, H), (4, 10, 32, 0))
        img.putalpha(Image.fromarray(a.astype(np.uint8), "L"))
        bbox = img.getbbox()
        return img.crop(bbox), bbox[:2]

    def _make_shine_band(self):
        """Repeating diagonal light band used for the classic shimmer sweep."""
        period = 2400.0
        bw, bh = W + int(period), 190
        xs = np.arange(bw, dtype=np.float32)[None, :]
        ys = np.arange(bh, dtype=np.float32)[:, None]
        v = np.exp(-((((xs + ys * 0.55) % period) - period / 2) / 110.0) ** 2)
        img = Image.new("RGBA", (bw, bh), PALE + (0,))
        img.putalpha(Image.fromarray((v * 255).astype(np.uint8), "L"))
        return img

    def _make_closing(self):
        img = Image.new("RGBA", (W, 420), (0, 0, 0, 0))
        logo = tinted_logo(110, PALE)
        name = self.tf.get("Fontanelle in Italia", 88, F_DEMI, WHITE, PRIMARY, 30)
        dom = self.tf.get("fontanelleitalia.com", 40, F_MED, PRIMARY, PRIMARY, 16, tracking=10)
        tag = self.tf.get("Bevi gratis", 30, F_REG, PALE, PRIMARY, 8)
        img.alpha_composite(logo, (int((W - logo.width) / 2), 0))
        y = 140
        img.alpha_composite(name["glow"], (int((W - name["w"]) / 2 - name["pad"]), y - name["pad"]))
        img.alpha_composite(name["main"], (int((W - name["w"]) / 2 - name["pad"]), y - name["pad"]))
        y = 260
        img.alpha_composite(dom["glow"], (int((W - dom["w"]) / 2 - dom["pad"]), y - dom["pad"]))
        img.alpha_composite(dom["main"], (int((W - dom["w"]) / 2 - dom["pad"]), y - dom["pad"]))
        y = 340
        img.alpha_composite(tag["main"], (int((W - tag["w"]) / 2 - tag["pad"]), y - tag["pad"]))
        return img

    # -- per frame ----------------------------------------------------------
    def active_line(self, t):
        cur = None
        for i, L in enumerate(self.lines):
            if L["start"] <= t < L["end"]:
                cur = i
                break
        return cur

    def frame(self, fi):
        t = fi / FPS
        i = min(fi, self.n_frames - 1)
        bass, low, mid, high, air = self.bass[i], self.lowmid[i], self.mid[i], self.high[i], self.air[i]
        rms = self.rms[i]

        # ---------- background ----------
        qh, qw = self.glow_main.shape
        g = self.glow_main * (0.22 + 0.55 * bass)
        gb = self.glow_bottom * (0.15 + 0.4 * mid)
        gt = self.glow_top * (0.05 + 0.18 * air)
        col_main = np.array(PRIMARY, np.float32)
        col_bot = np.array(MINT, np.float32)
        # water caustics: a slowly sinking light pattern (downward drift)
        ph1 = t * 0.35
        cell = np.sin(self.caus_a - ph1) * np.sin(self.caus_b + ph1 * 0.8)
        caus = np.clip(cell, 0, None) ** 2
        caus *= 0.05 + 0.11 * min(1.3, high + air)
        # thin god rays falling from the surface
        rays = np.zeros((qh, qw), np.float32)
        for k, stripe in enumerate(self.ray_stripes):
            rays += np.roll(stripe, int(qw * 0.10 * math.sin(t * 0.11 + k * 1.7)), axis=1)
        rays *= self.ray_fall * (0.025 + 0.045 * min(1.3, air))
        glow = (g[..., None] * col_main + gb[..., None] * col_bot * 0.8 + gt[..., None] * np.array(PALE, np.float32) * 0.6
                + caus[..., None] * np.array(PALE, np.float32) * 0.5
                + rays[..., None] * np.array(PALE, np.float32) * 0.8)
        glow_img = Image.fromarray(np.clip(glow, 0, 255).astype(np.uint8), "RGB")
        glow_img = glow_img.resize((W // 2, H // 2), Image.BILINEAR)
        glow_np = np.asarray(glow_img, dtype=np.float32)
        bg = np.clip(self.bg_half + glow_np * 0.55, 0, 255).astype(np.uint8)
        bg = Image.fromarray(bg, "RGB").resize((W, H), Image.BILINEAR).convert("RGBA")

        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(overlay)
        xs = self.xs

        # ---------- water wave ribbons ----------
        def wave_line(y0, amp, freq, phase, color, alpha, width):
            yy = y0 + amp * (
                np.sin(xs * freq + phase)
                + 0.45 * np.sin(xs * freq * 2.17 + phase * 1.6)
                + 0.22 * np.sin(xs * freq * 4.3 + phase * 0.7)
            )
            pts = np.stack([xs, yy], axis=1).tolist()
            d.line(pts, fill=color + (int(alpha * 0.28),), width=width + 5, joint="curve")
            d.line(pts, fill=color + (int(alpha),), width=width, joint="curve")

        ph = t * 0.6
        mid_v = 0.5 * mid + 0.5 * float(self.bars[i, 48:72].mean())
        high_v = 0.5 * high + 0.5 * float(self.bars[i, 72:96].mean())
        wave_line(884, 12 + 62 * math.sqrt(clamp(bass / 1.2)), 0.006, ph * 1.3, PRIMARY, 85, 3)
        wave_line(920, 10 + 50 * math.sqrt(clamp(low / 1.2)), 0.008, -ph * 1.1, PALE, 60, 2)
        wave_line(952, 8 + 44 * math.sqrt(clamp(mid_v)), 0.011, ph * 0.8, MINT, 45, 2)
        wave_line(982, 6 + 38 * math.sqrt(clamp(high_v)), 0.014, -ph * 1.5, PALE, 32, 2)

        # ---------- oscilloscope ----------
        wave = self.wave[i]
        amp = 14 + rms * 78
        yy = 548 + wave * amp
        pts = np.stack([xs, yy], axis=1).tolist()
        d.line(pts, fill=PALE + (22,), width=6, joint="curve")
        d.line(pts, fill=PALE + (130,), width=2, joint="curve")

        # ---------- ripples on onsets ----------
        for ot, os_ in zip(self.onsets_t, self.onsets_s):
            age = t - ot
            if 0 <= age < 0.30 and os_ > 1.05:
                k = 1 - age / 0.30
                rr = 8 + 30 * (1 - k)
                d.ellipse([960 - rr, 548 - rr, 960 + rr, 548 + rr],
                          fill=PALE + (int(110 * k),))
            if 0 < age < 2.0 and os_ > 0.9:
                r = age * 380
                a = int(55 * (1 - age / 2.0) * min(1.0, os_))
                if a > 2:
                    rx, ry = r, r * 0.55
                    d.ellipse([960 - rx, 548 - ry, 960 + rx, 548 + ry],
                              outline=PRIMARY + (a,), width=2)

        # ---------- spectrum ----------
        base_y = H
        margin = 92
        span = W - margin * 2
        nb = 96
        slot = span / nb
        bw = slot * 0.56
        barvals = self.bars[i]
        for b in range(nb):
            v = float(barvals[b])
            v = v * v * 0.6 + v * 0.4
            h = 10 + v * 205
            x = margin + b * slot + (slot - bw) / 2
            col = self.bar_colors[b]
            a = 190
            # soft halo
            d.rounded_rectangle([x - 3, base_y - h - 4, x + bw + 3, base_y + 12], radius=(bw + 6) / 2,
                                fill=col + (int(a * 0.16),))
            d.rounded_rectangle([x, base_y - h, x + bw, base_y + 12], radius=bw / 2, fill=col + (a,))
            # bright cap only on meaningful peaks
            if h > 42:
                cap = d.rounded_rectangle([x, base_y - h, x + bw, base_y - h + 5], radius=bw / 2,
                                          fill=lerp_color(col, WHITE, 0.75) + (225,))

        # ---------- droplets ----------
        for dr in self.drops:
            prog = (dr["phase"] + t * dr["speed"] * 0.028) % 1.12 - 0.06
            y = prog * H
            x = dr["x"] + dr["sway"] * math.sin(t * dr["sway_f"] + dr["phase"] * 12)
            env = math.sin(math.pi * clamp(prog / 1.06))
            a = dr["alpha"] * env * (0.75 + 0.5 * min(1.2, high))
            if a > 0.01:
                sp = dr["sprite"]
                faded = sp.copy()
                al = faded.split()[3].point(lambda v: int(v * a))
                faded.putalpha(al)
                overlay.alpha_composite(faded, (int(x), int(y)))

        # ---------- progress bar ----------
        prog = clamp(t / self.duration)
        d.rounded_rectangle([120, 1068, 1800, 1070], radius=1, fill=(255, 255, 255, 16))
        if prog > 0.001:
            d.rounded_rectangle([120, 1068, 120 + 1680 * prog, 1070], radius=1, fill=PRIMARY + (110,))

        # ---------- header ----------
        ha = ease_out(clamp((t - 0.4) / 1.4))
        if ha > 0:
            hdr = self.header
            if ha < 1:
                hdr = hdr.copy()
                hdr.putalpha(hdr.split()[3].point(lambda v: int(v * ha)))
            overlay.alpha_composite(hdr, (0, 0))
            # classic shimmer sweep across logo + wordmark, every 30 seconds
            period, sweep = 30.0, 2.4
            tp = (t - 2.0) % period
            if tp < sweep:
                pos = tp / sweep
                band = self.shine_band.crop((int(pos * 2400), 0, int(pos * 2400) + W, 190))
                env = math.sin(math.pi * pos) ** 1.5
                k = env * (0.5 + 0.45 * clamp(air)) * ha
                ba = ImageChops.multiply(band.split()[3], self.header_alpha)
                band.putalpha(ba.point(lambda v: int(v * k)))
                overlay.alpha_composite(band, (0, 0))

        # ---------- lyrics ----------
        cur = self.active_line(t)
        if cur is not None:
            L = self.lines[cur]
            el = t - L["start"]
            remain = L["end"] - t
            a_in = clamp(el / 0.30)
            a_out = clamp(remain / 0.30)
            alpha = min(a_in, a_out)
            y_off = int(18 * (1 - ease_out(clamp(el / 0.45))))
            # current line
            size = 78
            txt = L["text"]
            color = (210, 244, 255) if "punto com" in txt else (255, 255, 255)
            while True:
                item = self.tf.get(txt, size, F_DEMI, color, PRIMARY, max(10, size // 4))
                if item["w"] <= 1460 or size <= 40:
                    break
                size -= 4
            # one soft cloud behind the whole lyric block
            bs = self.block_scrim
            if alpha < 1:
                bs = bs.copy()
                bs.putalpha(bs.split()[3].point(lambda v: int(v * alpha)))
            overlay.alpha_composite(bs, self.block_scrim_pos)
            x = int((W - item["w"]) / 2)
            y = 548 - item["h"] // 2 + y_off
            gimg, mimg = item["glow"], item["main"]
            if alpha < 1:
                gimg = gimg.copy(); gimg.putalpha(gimg.split()[3].point(lambda v: int(v * alpha)))
                mimg = mimg.copy(); mimg.putalpha(mimg.split()[3].point(lambda v: int(v * alpha)))
            overlay.alpha_composite(gimg, (x - item["pad"], y - item["pad"]))
            overlay.alpha_composite(mimg, (x - item["pad"], y - item["pad"]))
            # progress underline
            if L["end"] - L["start"] > 0.5:
                p = clamp((t - L["start"]) / (L["end"] - L["start"]))
                uy = y + item["h"] + 26
                uw = item["w"] * p
                if uw > 2:
                    d.rounded_rectangle([x, uy, x + uw, uy + 4], radius=2, fill=PRIMARY + (int(160 * alpha),))
                    d.rounded_rectangle([x, uy - 2, x + item["w"], uy + 6], radius=4, fill=PRIMARY + (int(18 * alpha),))
            # prev / next
            if cur > 0:
                P = self.lines[cur - 1]
                pi = self.tf.get(P["text"], 32, F_REG, PALE, PRIMARY, 8)
                pa = int(110 * alpha)
                pimg = pi["main"].copy()
                pimg.putalpha(pimg.split()[3].point(lambda v: int(v * pa / 255)))
                overlay.alpha_composite(pimg, (int((W - pi["w"]) / 2 - pi["pad"]), 452 - pi["pad"]))
            if cur < len(self.lines) - 1:
                N = self.lines[cur + 1]
                ni = self.tf.get(N["text"], 32, F_REG, PALE, PRIMARY, 8)
                na = int(85 * alpha)
                nimg = ni["main"].copy()
                nimg.putalpha(nimg.split()[3].point(lambda v: int(v * na / 255)))
                overlay.alpha_composite(nimg, (int((W - ni["w"]) / 2 - ni["pad"]), 664 - ni["pad"]))

        # ---------- closing card ----------
        ca = 0.0
        if 211 <= t <= 230:
            ca = min(ease_out(clamp((t - 211) / 3.0)), ease_out(clamp((229.5 - t) / 2.5)))
        if ca > 0:
            card = self.closing
            if ca < 1:
                card = card.copy()
                card.putalpha(card.split()[3].point(lambda v: int(v * ca)))
            overlay.alpha_composite(card, (0, 330))

        # ---------- composite ----------
        bg.alpha_composite(overlay)
        out = bg.convert("RGB")
        # global fades
        fade = 1.0
        if t < 1.4:
            fade = ease_out(t / 1.4)
        if t > 230.4:
            fade = min(fade, clamp((self.duration - t) / 2.2))
        if fade < 1.0:
            arr = (np.asarray(out, dtype=np.float32) * fade).astype(np.uint8)
            out = Image.fromarray(arr, "RGB")
        return out

    # -- drivers ------------------------------------------------------------
    def preview(self, times, outdir=None):
        outdir = outdir or str(WORK / "previews")
        os.makedirs(outdir, exist_ok=True)
        for t in times:
            fi = int(t * FPS)
            img = self.frame(fi)
            p = os.path.join(outdir, f"frame_{t:07.2f}.png")
            img.save(p)
            print("wrote", p)

    def render(self, out=None):
        RENDERS.mkdir(exist_ok=True)
        out = out or str(RENDERS / "Fontanelle Italia - Bevi Gratis.mp4")
        cmd = [
            "ffmpeg", "-v", "error", "-y",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
            "-i", SONG,
            "-map", "0:v", "-map", "1:a",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k",
            "-shortest", "-movflags", "+faststart",
            out,
        ]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        total = int(self.duration * FPS) + 1
        for fi in range(total):
            img = self.frame(fi)
            proc.stdin.write(img.tobytes())
            if fi % 300 == 0:
                print(f"{fi}/{total} ({100 * fi / total:.1f}%)", flush=True)
        proc.stdin.close()
        proc.wait()
        print("done ->", out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", type=str, default=None, help="comma separated seconds")
    ap.add_argument("--out", type=str, default=str(RENDERS / "Fontanelle Italia - Bevi Gratis.mp4"))
    args = ap.parse_args()
    r = Renderer()
    if args.preview:
        r.preview([float(x) for x in args.preview.split(",")])
    else:
        r.render(args.out)
