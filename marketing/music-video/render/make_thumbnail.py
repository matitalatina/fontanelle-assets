#!/usr/bin/env python3
"""Generate the YouTube thumbnail from a chorus frame."""
from PIL import Image, ImageDraw, ImageFont
import render as R

r = R.Renderer()
t = 66.3  # chorus: "Fontanelle Italia punto com"
img = r.frame(int(t * R.FPS)).resize((1280, 720), Image.LANCZOS)

# subtle bottom darkening for legibility (strongest at the bottom edge)
ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
for yy in range(260):
    a = int(110 * (yy / 260) ** 1.4)
    d.rectangle([0, 720 - 260 + yy, 1280, 720 - 260 + yy + 1], fill=(2, 6, 24, a))
img = Image.alpha_composite(img.convert("RGBA"), ov)

# badge
d = ImageDraw.Draw(img)
f_badge = ImageFont.truetype(R.AVENIR, 56, index=R.F_DEMI)
txt = "Bevi gratis"
bb = d.textbbox((0, 0), txt, font=f_badge)
tw, th = bb[2] - bb[0], bb[3] - bb[1]
pad_x, pad_y = 40, 22
x0, y0 = 56, 566
d.rounded_rectangle([x0, y0, x0 + tw + pad_x * 2, y0 + th + pad_y * 2 + 6], radius=52, fill=R.PRIMARY + (255,))
d.text((x0 + pad_x - bb[0], y0 + pad_y - bb[1] + 2), txt, font=f_badge, fill=(6, 18, 40, 255))

img.convert("RGB").save(R.BASE / "publish" / "thumbnail.png")
print("wrote publish/thumbnail.png")
