#!/usr/bin/env python3
"""Header background: original silhouette grape bunches with vine leaves and curling tendrils (solid shapes, berries
separated by thin gaps, leaves with cut-out veins). White on transparent so the app tints it with the theme gold and
shows it faintly. Out: quotes/grapes-bg.webp (PWA) and, if the RN repo is next door, its assets/images/grapes-bg.png."""
import math, os, random
from PIL import Image, ImageDraw

S, W, H = 3, 1000, 600          # about the shape of a phone header, drawn at 3x then reduced
m = Image.new("L", (W * S, H * S), 0)
d = ImageDraw.Draw(m)
rnd = random.Random(7)
P = lambda x, y: (x * S, y * S)
def line(pts, wd, fill=255): d.line([P(*p) for p in pts], fill=fill, width=max(1, round(wd * S)), joint="curve")

def tendril(x, y, a, length, sgn, wd=2.2):
    pts, step = [(x, y)], 1.2
    for _ in range(int(length * .4 / step)):
        a += sgn * .015; x += step * math.cos(a); y += step * math.sin(a); pts.append((x, y))
    R0, total, done = length * .12, 2 * math.pi * 2.3, 0.0
    while done < total:
        r = max(.8, R0 * (1 - done / total)); da = step / r
        a += sgn * da; done += da; x += step * math.cos(a); y += step * math.sin(a); pts.append((x, y))
    line(pts, wd)

def leaf(cx, cy, R, rot):
    pts = []
    for k in range(0, 361, 2):
        t = math.radians(k)
        rr = R * (.58 + .42 * abs(math.cos(2.5 * t)) ** 1.2) * (1 + .07 * math.sin(28 * t))   # 5 lobes, toothed edge
        if 160 < k < 200: rr *= .35 + .65 * abs(k - 180) / 20                                 # notch at the stalk
        pts.append((cx + rr * math.cos(t + rot), cy + rr * math.sin(t + rot)))
    d.polygon([P(*p) for p in pts], fill=255)
    for k in (0, 72, -72, 144, -144):                                                         # veins cut out
        a = math.radians(k) + rot
        line([(cx, cy), (cx + .78 * R * math.cos(a), cy + .78 * R * math.sin(a))], 2.2, 0)
        for f in (.33, .55):
            bx, by = cx + f * R * math.cos(a), cy + f * R * math.sin(a)
            for s2 in (-1, 1):
                line([(bx, by), (bx + .2 * R * math.cos(a + s2 * .8), by + .2 * R * math.sin(a + s2 * .8))], 1.4, 0)
    sa = rot + math.pi
    line([(cx + .25 * R * math.cos(sa), cy + .25 * R * math.sin(sa)), (cx + 1.15 * R * math.cos(sa), cy + 1.15 * R * math.sin(sa))], 3.5)

def bunch(cx, top, r, rows, tilt=0.0):
    line([(cx - 4, top - 30), (cx - 6, top - 14), (cx, top + 4)], 4)
    berries = []
    for i, n in enumerate(rows):
        y = top + r + i * r * 1.55
        for j in range(n):
            x = cx + (j - (n - 1) / 2) * r * 1.75 + (r * .4 if i % 2 else 0) + tilt * i * r + rnd.uniform(-1.5, 1.5)
            berries.append((x, y + rnd.uniform(-1.5, 1.5), r * rnd.uniform(.93, 1.06)))
    for x, y, rr in berries:                      # top first: lower berries in front, thin gap shows the outline
        d.ellipse([P(x - rr - 1.6, y - rr - 1.6), P(x + rr + 1.6, y + rr + 1.6)], fill=0)
        d.ellipse([P(x - rr, y - rr), P(x + rr, y + rr)], fill=255)
        d.arc([P(x - rr * .62, y - rr * .62), P(x + rr * .2, y + rr * .2)], 195, 255, fill=0, width=round(1.6 * S))   # shine

def cluster(cx, top, r, rows, lead, tilt=0.0):
    leaf(cx - lead * .9, top - lead * .35, lead, -2.4)
    leaf(cx + lead * .85, top - lead * .3, lead * .85, -.7)
    tendril(cx + 8, top - 26, -1.1, lead * 1.2, 1)
    bunch(cx, top, r, rows, tilt)

# many smallish bunches in two staggered rows
ROWS = ((4, 5, 5, 4, 3, 2, 1), (4, 4, 5, 4, 3, 2, 1))
for x in (125, 375, 625, 875): cluster(x + rnd.randint(-12, 12), 55 + rnd.randint(-8, 8), 11, ROWS[0], 52, rnd.uniform(-.06, .06))
for x in (0, 250, 500, 750, 1000): cluster(x + rnd.randint(-12, 12), 345 + rnd.randint(-8, 8), 11, ROWS[1], 52, rnd.uniform(-.06, .06))

m = m.resize((W, H), Image.LANCZOS)
img = Image.new("RGBA", (W, H), (255, 255, 255, 0)); img.putalpha(m)
here = os.path.dirname(os.path.abspath(__file__))
img.save(os.path.join(here, "..", "quotes", "grapes-bg.webp"), lossless=True)
rn = os.path.expanduser("~/Projects/mumin-rn/assets/images")
if os.path.isdir(rn): img.save(os.path.join(rn, "grapes-bg.png"), optimize=True)
