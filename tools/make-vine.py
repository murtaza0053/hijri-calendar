#!/usr/bin/env python3
"""Draws the header's grape-vine ornament (in the spirit of the grape-vine work on Moula Ali's zarih, original art)
as a horizontally seamless white-on-transparent tile: a wavy vine, grape clusters, vine leaves and tendrils.
Out: quotes/vine.webp (PWA mask) and, if the RN repo is next door, its assets/images/vine.png (tinted in the app)."""
import math, os
from PIL import Image, ImageDraw

S = 3                      # supersampling for smooth edges
W, H = 600, 320            # tile size
w, h = W * S, H * S
m = Image.new("L", (w, h), 0)
d = ImageDraw.Draw(m)

def P(x, y): return (x * S, y * S)
def stem_y(x): return 150 - 70 * math.sin(2 * math.pi * x / W)   # crest at x=150 (y=80), trough at x=450 (y=220)

def vine(off):
    pts = [P(x + off, stem_y(x)) for x in range(0, W + 1, 2)]
    d.line(pts, fill=255, width=7 * S, joint="curve")

def grapes(cx, top, off, flip=1, rows=(4, 5, 4, 4, 3, 2, 1)):
    r, dx, dy = 12, 23, 20
    d.line([P(cx + off, top - 22 * flip), P(cx + off, top)], fill=255, width=4 * S)   # stalk
    for i, n in enumerate(rows):
        y = top + flip * (r + i * dy)
        for j in range(n):
            x = cx + (j - (n - 1) / 2) * dx + off
            d.ellipse([P(x - r, y - r), P(x + r, y + r)], fill=255)
            d.ellipse([P(x - r + 2, y - r + 2), P(x + r - 2, y + r - 2)], fill=0)   # thin ring so each grape reads
            d.ellipse([P(x - r + 5, y - r + 5), P(x + r - 5, y + r - 5)], fill=255)
            d.ellipse([P(x - 5, y - 6), P(x - 1, y - 2)], fill=0)                   # highlight

def leaf(cx, cy, R, rot, off):
    pts = []
    for k in range(0, 360, 3):            # five-lobed vine leaf
        t = math.radians(k)
        rr = R * (0.55 + 0.45 * abs(math.cos(2.5 * t)) ** 0.6) * (0.6 if 165 < k < 195 else 1)   # broad lobes, notch at the stalk
        a = t + rot
        pts.append(P(cx + off + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=255)
    for k in (0, 72, -72, 144, -144):    # veins
        a = math.radians(k) + rot
        d.line([P(cx + off, cy), P(cx + off + 0.8 * R * math.cos(a), cy + 0.8 * R * math.sin(a))], fill=0, width=2 * S)
    stalk = rot + math.pi
    d.line([P(cx + off + 0.6 * R * math.cos(stalk), cy + 0.6 * R * math.sin(stalk)),
            P(cx + off + 1.25 * R * math.cos(stalk), cy + 1.25 * R * math.sin(stalk))], fill=255, width=4 * S)

def tendril(cx, cy, turns, size, off, sgn=1):
    pts = []
    for k in range(0, int(360 * turns), 6):
        t = math.radians(k); rr = size * (1 - k / (360 * turns))
        pts.append(P(cx + off + sgn * rr * math.cos(t), cy + rr * math.sin(t)))
    d.line(pts, fill=255, width=3 * S, joint="curve")

for off in (-W, 0, W):   # every piece also drawn one tile left and right, so the tile repeats without a seam
    vine(off)
    grapes(185, stem_y(185) + 14, off)                  # cluster hanging from the crest
    grapes(335, stem_y(335) + 14, off, rows=(3, 4, 3, 3, 2, 1))   # smaller cluster on the falling side; grapes always hang down
    leaf(95, stem_y(95) - 42, 36, -math.pi / 2 - 0.4, off)
    leaf(470, stem_y(470) + 44, 36, math.pi / 2 + 0.3, off)
    leaf(290, stem_y(290) - 34, 26, -math.pi / 2 + 0.5, off)
    leaf(560, stem_y(560) + 30, 24, math.pi / 2 - 0.5, off)
    tendril(250, stem_y(250) + 30, 1.6, 18, off)
    tendril(30, stem_y(30) - 30, 1.6, 16, off, -1)

m = m.resize((W, H), Image.LANCZOS)
img = Image.new("RGBA", (W, H), (255, 255, 255, 0)); img.putalpha(m)
here = os.path.dirname(os.path.abspath(__file__))
img.save(os.path.join(here, "..", "quotes", "vine.webp"), lossless=True)
rn = os.path.expanduser("~/Projects/mumin-rn/assets/images")
if os.path.isdir(rn): img.save(os.path.join(rn, "vine.png"))
