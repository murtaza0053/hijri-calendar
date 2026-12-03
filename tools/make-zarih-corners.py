#!/usr/bin/env python3
"""Header corner art from the owner's zarih panel picture (grape vine + "Ya Ali" medallion):
cuts the carved corner out of its cream background, fades it out away from the corner, and writes the four corners
(tl, tr, bl, br). The other three are mirror images, but the medallion is pasted back un-mirrored and upright,
so "Ya Ali" always reads correctly.
Usage: python3 tools/make-zarih-corners.py ~/Downloads/grape-design.jpg
Out: quotes/zarih-{tl,tr,bl,br}.webp (PWA) and, if the RN repo is next door, assets/images/zarih-{..}.png."""
import math, os, sys
from PIL import Image, ImageDraw

CROP = (138, 210, 760, 1000)        # the carved corner inside the 896×1200 picture
MED = (170, 170, 80)                # medallion centre x, y and radius, in crop coordinates
OUT_W = 360

src = Image.open(os.path.expanduser(sys.argv[1])).convert("RGB").crop(CROP)
w, h = src.size
px = src.load()
ss = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - e0) / (e1 - e0))))

def alpha(fade=True):
    al = Image.new("L", (w, h)); A = al.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            a = min(1, max(0, (math.dist((r, g, b), (238, 230, 214)) - 18) / 45))   # cream background → clear
            if fade: a *= 1 - ss(0.35, 0.95, math.hypot(x / w, y / h))              # fade away from the corner
            A[x, y] = int(a * 255)
    return al

tl = src.convert("RGBA"); tl.putalpha(alpha())
mx, my, mr = MED
med = src.convert("RGBA").crop((mx - mr, my - mr, mx + mr, my + mr))
mask = Image.new("L", med.size, 0); ImageDraw.Draw(mask).ellipse((0, 0, 2 * mr - 1, 2 * mr - 1), fill=255)
med.putalpha(mask)

here = os.path.dirname(os.path.abspath(__file__))
rn = os.path.expanduser("~/Projects/mumin-rn/assets/images")
for name, fx, fy in (("tl", 0, 0), ("tr", 1, 0), ("bl", 0, 1), ("br", 1, 1)):
    img = tl
    if fx: img = img.transpose(Image.FLIP_LEFT_RIGHT)
    if fy: img = img.transpose(Image.FLIP_TOP_BOTTOM)
    if fx or fy:                                   # medallion back the right way round, at its mirrored place
        img = img.copy()
        img.alpha_composite(med, (w - mx - mr if fx else mx - mr, h - my - mr if fy else my - mr))
    img = img.resize((OUT_W, round(OUT_W * h / w)), Image.LANCZOS)
    img.save(os.path.join(here, "..", "quotes", f"zarih-{name}.webp"), quality=82)
    if os.path.isdir(rn): img.save(os.path.join(rn, f"zarih-{name}.png"), optimize=True)
