#!/usr/bin/env python3
"""Header corner art: an original line drawing of a grapevine (outlined grapes, veined vine leaves, curling tendrils)
growing out of the corner along the top edge and down the side, fading away from the corner. White lines on
transparent, so the app tints it with the theme colour.
Out: quotes/vine-{tl,tr,bl,br}.webp (PWA; mirrored copies) and, if the RN repo is next door, its assets/images/vine-corner.png
(top-left only; RN mirrors it with a transform)."""
import math, os, random
from PIL import Image, ImageDraw

S, W, H = 3, 360, 460
m = Image.new("L", (W * S, H * S), 0)
d = ImageDraw.Draw(m)
rnd = random.Random(3)

def P(x, y): return (x * S, y * S)
def line(pts, wd, fill=255): d.line([P(*p) for p in pts], fill=fill, width=max(1, round(wd * S)), joint="curve")

def path(f, t0, t1, n=120): return [f(t0 + (t1 - t0) * i / n) for i in range(n + 1)]

def stem(pts, w0, w1):
    for i in range(len(pts) - 1):
        line(pts[i:i + 2], w0 + (w1 - w0) * i / len(pts))

def curl(x0, y0, ang, length, turns, wd, sgn):
    """Tendril: a lead that bends gently, then a spiral whose radius shrinks to nothing over `turns` turns."""
    pts, x, y, a, step = [(x0, y0)], x0, y0, ang, 1.2
    for _ in range(int(length * .45 / step)):                  # lead
        a += sgn * 0.012; x += step * math.cos(a); y += step * math.sin(a); pts.append((x, y))
    R0, total, done = length * .14, 2 * math.pi * turns, 0.0
    while done < total:                                        # spiral
        r = max(0.8, R0 * (1 - done / total)); da = step / r
        a += sgn * da; done += da; x += step * math.cos(a); y += step * math.sin(a); pts.append((x, y))
    stem(pts, wd, 1)

def leaf(cx, cy, R, rot):
    pts = []
    for k in range(0, 361, 2):
        t = math.radians(k)
        rr = R * (0.6 + 0.4 * abs(math.cos(2.5 * t)) ** 1.3) * (1 + 0.05 * math.sin(30 * t))
        if 162 < k < 198: rr *= 0.4 + 0.6 * abs(k - 180) / 18
        pts.append((cx + rr * math.cos(t + rot), cy + rr * math.sin(t + rot)))
    d.polygon([P(*p) for p in pts], fill=0)          # hides whatever is behind the leaf
    line(pts, 2.2)
    for k in (0, 72, -72, 144, -144):
        a = math.radians(k) + rot
        line([(cx, cy), (cx + .8 * R * math.cos(a), cy + .8 * R * math.sin(a))], 1.4)
        for f in (.35, .58):
            bx, by = cx + f * R * math.cos(a), cy + f * R * math.sin(a)
            for s2 in (-1, 1):
                line([(bx, by), (bx + .2 * R * math.cos(a + s2 * .75), by + .2 * R * math.sin(a + s2 * .75))], 1)
    sa = rot + math.pi
    line([(cx + .3 * R * math.cos(sa), cy + .3 * R * math.sin(sa)), (cx + 1.2 * R * math.cos(sa), cy + 1.2 * R * math.sin(sa))], 2.2)

def bunch(cx, top, r=9.5, rows=(4, 5, 5, 5, 4, 4, 3, 2, 1), tilt=0.0):
    line([(cx - 6, top - 16), (cx - 2, top - 6), (cx, top + 2)], 2.2)
    berries = []
    for i, n in enumerate(rows):
        y = top + r + i * r * 1.6
        for j in range(n):
            x = cx + (j - (n - 1) / 2) * r * 1.8 + (2 if i % 2 else -1) + tilt * i * r + rnd.uniform(-1.2, 1.2)
            berries.append((x, y + rnd.uniform(-1, 1), r * rnd.uniform(.92, 1.06)))
    for x, y, rr in berries:                          # top first: lower berries sit in front
        d.ellipse([P(x - rr, y - rr), P(x + rr, y + rr)], fill=0, outline=255, width=round(1.9 * S))
        d.arc([P(x - rr * .55, y - rr * .55), P(x + rr * .25, y + rr * .25)], 200, 260, fill=255, width=round(1.2 * S))   # sheen

# main vine: along the top edge and down the side, both from the corner
top = path(lambda x: (x, 22 + 13 * math.sin(x / 50) + x * .04), 0, 345)
side = path(lambda y: (20 + 12 * math.sin(y / 45) + y * .02, y), 22, 450)
stem(top, 4.2, 1.6); stem(side, 4.2, 1.6)
curl(118, 33, -0.6, 85, 2.2, 2, -1)
curl(190, 30, 0.5, 80, 2.2, 1.8, 1)
curl(300, 40, 0.9, 70, 2.2, 1.6, -1)
curl(30, 160, 0.3, 85, 2.2, 2, 1)
curl(34, 345, 0.2, 75, 2.2, 1.6, -1)
curl(22, 240, 0.5, 60, 2.2, 1.6, -1)
leaf(158, 82, 38, 1.3)
leaf(262, 70, 28, 1.5)
leaf(340, 20, 20, -1.4)
leaf(82, 212, 36, 0.1)
leaf(70, 400, 24, 0.2)
bunch(78, 46)
bunch(218, 50, r=7.5, rows=(3, 4, 4, 3, 3, 2, 1))
bunch(52, 268, r=7, rows=(3, 4, 3, 3, 2, 1))

# fade away from the corner
fade = Image.new("L", m.size); F = fade.load(); w, h = m.size
for y in range(0, h):
    for x in range(0, w):
        r = math.hypot(x / w, y / h)
        t = min(1, max(0, (r - 0.45) / 0.55)); F[x, y] = int(255 * (1 - t * t * (3 - 2 * t)))
m = Image.composite(m, Image.new("L", m.size, 0), fade).resize((W, H), Image.LANCZOS)
img = Image.new("RGBA", (W, H), (255, 255, 255, 0)); img.putalpha(m)

here = os.path.dirname(os.path.abspath(__file__))
for name, fx, fy in (("tl", 0, 0), ("tr", 1, 0), ("bl", 0, 1), ("br", 1, 1)):
    t = img.transpose(Image.FLIP_LEFT_RIGHT) if fx else img
    t = t.transpose(Image.FLIP_TOP_BOTTOM) if fy else t
    t.save(os.path.join(here, "..", "quotes", f"vine-{name}.webp"), lossless=True)
rn = os.path.expanduser("~/Projects/mumin-rn/assets/images")
if os.path.isdir(rn): img.save(os.path.join(rn, "vine-corner.png"), optimize=True)
