#!/usr/bin/env python3
"""Draws the header's grape-vine ornament in the style of the vine panels on Moula Ali's zarih (original art, not a copy):
a scrolling vine whose side shoots curl into spirals, pointed toothed vine leaves, dense hanging grape bunches and
tendril curls. Horizontally seamless, white on transparent.
Out: quotes/vine.webp (PWA mask) and, if the RN repo is next door, its assets/images/vine.png (tinted in the app)."""
import math, os, random
from PIL import Image, ImageChops, ImageDraw

S = 3                      # supersampling for smooth edges
W, H = 600, 320            # tile size
big = Image.new("L", (3 * W * S, H * S), 0)   # drawn on a 3-tile-wide canvas, then folded into one → seamless
d = ImageDraw.Draw(big)
rnd = random.Random(7)     # fixed seed: same art every run

def P(x, y): return ((x + W) * S, y * S)
def stem_y(x): return 160 - 62 * math.sin(2 * math.pi * x / W)   # crest x=150 (y=98), trough x=450 (y=222)
def slope(x): return math.atan2(stem_y(x + 1) - stem_y(x - 1), 2)
def line(pts, wd, fill=255): d.line([P(*p) for p in pts], fill=fill, width=max(1, int(wd * S)), joint="curve")

def curl(x0, y0, ang, length, turns, wd, sgn):
    """A shoot leaving (x0,y0) at angle ang that bends ever tighter into a spiral (sgn = turn direction), tapering."""
    pts, x, y, a, step = [(x0, y0)], x0, y0, ang, 2.0
    n = int(length / step)
    for i in range(n):
        a += sgn * 2 * math.pi * turns * 4 * ((i / n) ** 3) / n   # curvature grows fast → a tight spiral at the tip
        x += step * math.cos(a); y += step * math.sin(a); pts.append((x, y))
    for i in range(len(pts) - 1):
        line(pts[i:i + 2], max(1.4, wd * (1 - i / len(pts)) + 1))

def grapes(cx, top, size=1.0):
    r = 10.5 * size
    line([(cx, top - 14 * size), (cx + 3, top + 4)], 3.5 * size)          # stalk
    rows = [5, 6, 6, 5, 5, 4, 3, 2, 1][(0 if size >= 1 else 2):]
    for i, n in enumerate(rows):          # top rows first, lower berries overlap them like a real bunch
        y0 = top + r + i * r * 1.55
        for j in range(n):
            x = cx + (j - (n - 1) / 2) * r * 1.75 + rnd.uniform(-2, 2) * size + (2.5 if i % 2 else 0)
            y, rr = y0 + rnd.uniform(-1.5, 1.5), r * rnd.uniform(0.92, 1.08)
            d.ellipse([P(x - rr - 1.6, y - rr - 1.6), P(x + rr + 1.6, y + rr + 1.6)], fill=0)
            d.ellipse([P(x - rr, y - rr), P(x + rr, y + rr)], fill=255)
            d.arc([P(x - rr * .6, y - rr * .6), P(x + rr * .3, y + rr * .3)], 190, 265, fill=0, width=int(1.6 * S))   # sheen

def leaf(cx, cy, R, rot):
    """Five pointed lobes, toothed edge, notch where the stalk joins; veins cut out."""
    pts = []
    for k in range(0, 360, 2):
        t = math.radians(k)
        rr = R * (0.62 + 0.38 * abs(math.cos(2.5 * t)) ** 1.2) * (1 + 0.05 * math.sin(30 * t))
        if 160 < k < 200: rr *= 0.45 + 0.55 * abs(k - 180) / 20
        pts.append(P(cx + rr * math.cos(t + rot), cy + rr * math.sin(t + rot)))
    d.polygon(pts, fill=255)
    for k in (0, 72, -72, 144, -144):
        a = math.radians(k) + rot
        line([(cx, cy), (cx + .85 * R * math.cos(a), cy + .85 * R * math.sin(a))], 1.6, 0)
        for f in (.35, .6):
            bx, by = cx + f * R * math.cos(a), cy + f * R * math.sin(a)
            for s2 in (-1, 1):
                line([(bx, by), (bx + .22 * R * math.cos(a + s2 * .7), by + .22 * R * math.sin(a + s2 * .7))], 1.1, 0)
    sa = rot + math.pi
    line([(cx + .35 * R * math.cos(sa), cy + .35 * R * math.sin(sa)), (cx + 1.15 * R * math.cos(sa), cy + 1.15 * R * math.sin(sa))], 3)

line([(x, stem_y(x)) for x in range(-20, W + 21, 2)], 6.5)        # main vine
curl(40, stem_y(40), slope(40) - 1.1, 120, 2.0, 4, -1)              # side shoots curling into spirals
curl(300, stem_y(300), slope(300) + 1.2, 105, 2.0, 3.5, 1)
curl(355, stem_y(355), slope(355) - 1.0, 105, 2.0, 3.5, -1)
curl(560, stem_y(560), slope(560) + 1.0, 95, 2.0, 3.5, 1)
curl(110, stem_y(110), slope(110) + 1.6, 55, 2.4, 2, -1)           # tendrils
curl(250, stem_y(250), slope(250) - 1.4, 50, 2.4, 2, 1)
curl(500, stem_y(500), slope(500) - 1.5, 50, 2.4, 2, -1)
leaf(75, stem_y(75) - 40, 30, -1.9)
leaf(215, stem_y(215) - 34, 24, -1.1)
leaf(330, stem_y(330) + 40, 27, 1.9)
leaf(420, stem_y(420) - 36, 25, -1.4)
leaf(530, stem_y(530) + 34, 26, 1.2)
grapes(165, stem_y(165) + 10)                                       # bunches hanging from the vine
grapes(470, stem_y(470) - 6, 0.72)

w = W * S
m = ImageChops.lighter(ImageChops.lighter(big.crop((0, 0, w, H * S)), big.crop((w, 0, 2 * w, H * S))), big.crop((2 * w, 0, 3 * w, H * S)))
m = m.resize((W, H), Image.LANCZOS)
img = Image.new("RGBA", (W, H), (255, 255, 255, 0)); img.putalpha(m)
here = os.path.dirname(os.path.abspath(__file__))
img.save(os.path.join(here, "..", "quotes", "vine.webp"), lossless=True)
rn = os.path.expanduser("~/Projects/mumin-rn/assets/images")
if os.path.isdir(rn): img.save(os.path.join(rn, "vine.png"))
