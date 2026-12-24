"""Lampkeeper: an original first-person short.
A blackout rolls over Harlem. One guardian carries a lantern across the rooftops to the old iron fire
watchtower, and brings the lights back.

  python guardian.py --still 8 | --draft | (nothing: full film -> out/lampkeeper.mp4)
"""
import argparse, os, subprocess, time
from concurrent.futures import ProcessPoolExecutor
from math import exp, floor, sin, sqrt
import multiprocessing as mp
import numpy as np
from numba import njit
from PIL import Image, ImageDraw, ImageFont
import scene as sc
import engine as en
import heron as hn                       # box/quad builder, easing curves

sc.Z0, sc.CHUNK, sc.NCH = -100.0, 10.0, 40
FPS, DUR, OUT = 24, 25.0, hn.OUT
WALL, MATTE, GLOW, LAMP, TITLE, CLOTH = 0, 3, 4, 5, 6, 2
ROOFS = [(-10, 5, 40), (8, 19, 37.4), (22.5, 33, 34), (36.2, 47, 31.6), (50.5, 62, 28), (65.5, 76, 24.6), (80, 92, 20.6), (96, 107.5, 18), (112.5, 122.5, 17.5)]
LAMP_Z, SIGN_Z, SIGN_Y = 120.3, 50.0, 35.5
OFF, PLACE, FIRE, TURN, BACK, LIT = 1.3, 15.0, 16.0, 16.9, 18.0, 20.9
rng = np.random.default_rng(31)
ramp = hn.ramp; curve_at = hn.sc_p
pathx = lambda z: 2.2 * np.sin(np.asarray(z, float) / 19) * sc.smooth(z, 4, 20) * (1 - sc.smooth(z, 92, 112))
M = np.array([-.30, .235, .90]); M = M / np.linalg.norm(M)            # towards the moon, over the sea


def top(z):
    """Height of the hillside at distance z."""
    return float(np.interp(z, [-95, -10, 0, 13, 28, 42, 56, 71, 86, 102, 118], [66, 43, 40, 37.4, 34, 31.6, 28, 24.6, 20.6, 17, 13]))


class Town(hn.City):
    def bake(self):
        for V, N, C, T, mat, uv in self.todo: self.bag.add(np.asarray(V)[None], N, C, T, mat, uv=uv)
        return self.bag.bake()

    def dome(self, c, r, col):
        V, N, T = sc.lathe([[r, 0], [r * .98, r * .25], [r * .85, r * .55], [r * .6, r * .82], [r * .3, r * .96], [.01, r]], 20); self.mesh(V + c, N, np.tile(np.asarray(col, float), (len(V), 1)), T, MATTE)


def lettering():
    im = Image.new('L', (1000, 120), 0); d = ImageDraw.Draw(im); f = ImageFont.load_default(88); x = 104
    for ch in 'LAMPKEEPER': d.text((x, 10), ch, 255, font=f, stroke_width=1, stroke_fill=255); x += d.textlength(ch, font=f) + 7
    d.arc([30, 6, 58, 34], 0, 360, 255, 5); d.polygon([(44, 28), (74, 48), (14, 48)], 255); d.polygon([(18, 53), (70, 53), (64, 98), (24, 98)], outline=255, width=5); d.ellipse([35, 62, 53, 90], 255); d.rectangle([14, 102, 74, 108], 255)
    return np.asarray(im)[:, :int(x) + 4] > 128


def build():
    c = Town(); uid = 0; brick = np.array([[.27, .125, .085], [.30, .10, .07], [.21, .12, .09], [.34, .27, .20], [.17, .085, .07]]); tar, iron = [.085, .085, .095], [.035, .035, .042]

    def tank(p, r):                                             # wooden water tower on iron legs
        for a in range(4): an = a * np.pi / 2 + .6; c.box(p + [r * .75 * np.cos(an), 0, r * .75 * np.sin(an)], (.13, 2.6, .13), 0, iron, cell=3)
        for y in (1.2, 2.5): c.box(p + [0, y, 0], (r * 1.6, .12, r * 1.6), .6, iron, cell=3)
        V, N, T = sc.lathe([[r, 0], [r * .97, r * 1.9], [r * 1.12, r * 1.9], [.02, r * 2.7]], 18); C = np.where((V[:, 1:2] > r * 1.89), [.06, .06, .07], [.20, .125, .075]) * (1 + .22 * np.sin(np.arange(len(V)) * 2.4))[:, None]; c.mesh(V + p + [0, 2.62, 0], N, C, T, MATTE)

    def escape(x, z, side, y1, floors):                         # zigzag fire escape on a wall facing the z axis
        for k in range(floors):
            y = y1 - 2.9 - 3.1 * k; c.box([x, y, z + side * .55], (3.4, .07, 1.0), 0, iron, cell=4); c.box([x, y + .95, z + side * 1.05], (3.4, .06, .06), 0, iron, cell=4)
            for q in (-1.67, -.55, .55, 1.67): c.box([x + q, y, z + side * 1.05], (.05, .95, .05), 0, iron, cell=4)
            sg = 1 if k % 2 else -1; o = np.array([x - sg * 1.2, y - 3.1, z + side * .8])
            if k < floors - 1:
                for e in (-.22, .22): c.quad(o + [0, 0, e], [sg * 2.4, 3.1, 0], [0, .16, 0], iron, n=[0, 0, side], cell=5)

    def house(x, z, w, d, h, col, extras=True):
        nonlocal uid
        uid += 1; c.box([x, 0, z], (w, h, d), 0, col, sides=WALL, uid=uid, cell=6); c.box([x, h + .02, z], (w - .5, .03, d - .5), 0, tar, cell=8)
        for s in (-1, 1): c.box([x + s * (w / 2 - .12), h, z], (.24, .8, d), 0, col, cell=8); c.box([x, h, z + s * (d / 2 - .12)], (w, .8, .24), 0, col, cell=8)
        for s in (-1, 1): c.box([x, h - .55, z + s * (d / 2 + .22)], (w + .3, .75, .5), 0, col * .75 + .02, cell=8)        # cornice
        if not extras: return
        q = rng.random()
        if q < .26: tank(np.array([x + rng.uniform(-.8, .8), h, z]), rng.uniform(1.1, 1.6))
        elif q < .62: c.box([x + rng.uniform(-1, 1) * w * .22, h, z + rng.uniform(-1, 1) * d * .2], (w * .34, 2.6, d * .34), 0, col * .9, cell=6)
        for _ in range(rng.integers(1, 4)): c.box([x + rng.uniform(-.4, .4) * w, h, z + rng.uniform(-.38, .38) * d], (.6, rng.uniform(1.2, 2.1), .6), 0, col * .8, cell=3)
        if rng.random() < .55: escape(x + rng.uniform(-.2, .2) * w, z + d / 2, 1, h, 4)
        if rng.random() < .30:                                  # club sign down the front
            k = ([.10, .85, 1.0], [1, .20, .34], [1, .62, .16], [.75, .30, 1.0])[rng.integers(4)]; H = rng.uniform(4, 6.5); c.box([x + rng.uniform(-.3, .3) * w, h - H - 1.4, z + d / 2 + .95], (1.5, H, .28), 0, k, sides=10, uid=uid, cell=20)
        if rng.random() < .5: s = rng.choice([-1, 1]); c.ball([x + s * (w / 2 + .15), h - 1.3, z + rng.uniform(-.3, .3) * d], .13, [7, 4.0, 1.5], LAMP)
    z = -95.0
    while z < 104:
        d = rng.uniform(9, 12.5)
        for side in (-1, 1):
            x = side * 6.0 + float(pathx(z + d / 2)) if z > -10 else side * .3
            while abs(x) < 95:
                w = rng.uniform(7, 11); far = abs(x) / 95; tall_ = rng.random() < .12 and abs(x) > 16
                house(x + side * w / 2, z + d / 2, w, d - rng.choice([0, 1.6, 2.4]), top(z + d / 2) + 5 * far + rng.uniform(-3.4, 1.8) - (1.2 if abs(x) < 9 else 0) + 11 * tall_, brick[rng.integers(5)] * rng.uniform(.8, 1.15)); x += side * (w + rng.choice([0, 0, 0, 5.0]))
        z += d
    # the roofs the guardian runs across
    for i, (a, b, y) in enumerate(ROOFS[:-1]):
        zc = (a + b) / 2; x = float(pathx(zc)); w = 9.4; uid += 1; col = brick[i % 5]; c.box([x, 0, zc], (w, y, b - a), 0, col, sides=WALL, uid=uid, cell=1.2); c.box([x, y - .03, zc], (w - .1, .04, b - a - .1), 0, tar, cell=1.2)
        for s in (-1, 1): c.box([x + s * (w / 2 - .15), y, zc], (.3, .85, b - a), 0, col, cell=1.5); c.box([x + s * (w / 2 - .15), y + .85, zc], (.42, .10, b - a), 0, [.30, .28, .25], cell=1.5)
        for q in (a, b): c.box([x, y - .75, q], (w + .3, .7, .5), 0, col * .75 + .02, cell=3)
        escape(x + 1.5, b, 1, y, 5)
        if i:
            s = 1 if i % 2 else -1; tank(np.array([x - s * 3.1, y, a + (b - a) * .72]), 1.15) if i % 3 != 1 else c.box([x - s * 3.2, y, a + (b - a) * .7], (2.0, 2.4, 2.6), 0, col * .9, cell=2)
            for _ in range(3): q = rng.uniform(.4, .6); c.box([x + rng.choice([-1, 1]) * rng.uniform(3.0, 3.9), y, rng.uniform(a + 1, b - 1)], (q, q * rng.uniform(1.5, 3), q), 0, col * .8, cell=1)
            zz = a + (b - a) * .45; x0, x1 = x + s * 1.9, x + s * 4.4
            if i % 2:
                for q in (x0, x1): c.box([q, y, zz], (.06, 2.5, .06), 0, iron, cell=3)
                for j in range(3):
                    g, hh = np.meshgrid(np.linspace(0, .70, 6), np.linspace(0, 1, 8)); L = rng.uniform(1.0, 1.7); V = np.stack([min(x0, x1) + .08 + j * .80 + g, y + 2.42 - hh * L, zz + .05 * np.sin(g * 9 + j) * hh], -1).reshape(-1, 3); T = sc.grid_tris(8, 6)
                    c.bag.add(V[None], [0, .1, -1], [[.46, .30, .09], [.50, .46, .38], [.13, .22, .17]][j], T, CLOTH, sway=(hh * .16).reshape(1, -1))
    # harbour tower with the great lamp
    a, b, y = ROOFS[-1]; st = np.array([.10, .105, .115]); zt = 117.6; V, N, T = sc.lathe([[.01, y - .45], [4.9, y - .45], [5.3, y - .30], [5.3, y - .01]], 40); c.mesh(V + [0, 0, zt], N, np.tile(st, (len(V), 1)), T, MATTE)
    V = np.concatenate([[[0, 0, 0]], np.stack([5.3 * np.cos(np.arange(40) * np.pi / 20), 0 * np.arange(40), 5.3 * np.sin(np.arange(40) * np.pi / 20)], -1)]) + [0, y, zt]; c.mesh(V, np.tile([0, 1., 0], (41, 1)), np.tile(st, (41, 1)), np.array([[0, 1 + i, 1 + (i + 1) % 40] for i in range(40)]), MATTE)
    for k in range(8):                                          # cast-iron legs and braces
        an = k * np.pi / 4 + .39; c.box([4.6 * np.cos(an), 0, zt + 4.6 * np.sin(an)], (.34, y - .4, .34), 0, st, cell=4)
        e = an + np.pi / 4; p0, p1 = np.array([4.6 * np.cos(an), 0, zt + 4.6 * np.sin(an)]), np.array([4.6 * np.cos(e), 0, zt + 4.6 * np.sin(e)])
        for yy in (5., 9., 13.): c.quad(p0 + [0, yy, 0], p1 - p0, [0, .28, 0], st, n=[np.cos(an + .39), 0, np.sin(an + .39)], cell=5)
    for k in range(28):
        an = k * 2 * np.pi / 28
        if np.sin(an) < -.72: continue                                  # opening where the guardian lands
        c.box([5.05 * np.cos(an), y, zt + 5.05 * np.sin(an)], (.10, 1.05, .10), 0, [.10, .08, .06], cell=2)
        e = an + 2 * np.pi / 28; p, q = np.array([5.05 * np.cos(an), y + 1.05, zt + 5.05 * np.sin(an)]), np.array([5.05 * np.cos(e), y + 1.05, zt + 5.05 * np.sin(e)]); c.quad(p, q - p, [0, .08, 0], [.12, .09, .06], n=[-np.cos(an), 0, -np.sin(an)])
    p = np.array([0, y, LAMP_Z]); c.box(p, (1.3, .75, 1.3), 0, st, cell=1); c.box(p + [0, .75, 0], (1.0, .10, 1.0), 0, [.45, .27, .09], cell=1)
    for i in range(6): an = i * np.pi / 3 + .52; c.box(p + [.44 * np.cos(an), .85, .44 * np.sin(an)], (.055, 1.35, .055), 0, [.50, .30, .10], cell=1)
    V, N, T = sc.lathe([[.62, 0], [.55, .10], [.30, .42], [.10, .60], [.06, .80], [.01, .82]], 6); c.mesh(V + p + [0, 2.2, 0], N, np.tile([.45, .27, .09], (len(V), 1)), T, MATTE); c.ball(p + [0, 1.5, 0], .27, [1.0, .62, .26], 8, squash=1.35)
    # boats at sea
    for _ in range(9): q = np.array([rng.uniform(-90, 90), .8, rng.uniform(170, 290)]); c.box(q - [0, .8, 0], (2, 1.2, 6), rng.uniform(0, 3), [.1, .09, .08]); c.ball(q + [0, 2.6, 0], .28, [6, 3.4, 1.2])
    # title: standing letters that face the sea, on a frame above the roofs
    art = lettering(); W = 33.0; s = W / art.shape[1]; H = art.shape[0] * s; Vf, Cf, Vb = [], [], []
    for r in range(art.shape[0]):
        e = np.flatnonzero(np.diff(np.concatenate([[0], art[r].astype(int), [0]]))); y0 = SIGN_Y + H - (r + 1) * s
        for i0, i1 in zip(e[::2], e[1::2]): x0, x1 = W / 2 - i0 * s, W / 2 - i1 * s; Vf.append([[x0, y0, SIGN_Z], [x1, y0, SIGN_Z], [x1, y0 + s, SIGN_Z], [x0, y0 + s, SIGN_Z]]); Cf.append([1.9, 1.05, .36] if i0 < 88 else [1.8, 1.45, 1.0])
    sq = [[0, 1, 2], [0, 2, 3]]; c.bag.add(np.array(Vf), [0, 0, 1], np.array(Cf)[:, None], sq, TITLE); c.bag.add(np.array(Vf) - [0, 0, .25], [0, 0, -1], [.05, .05, .06], sq, MATTE)
    for yy in (0, H - .25): c.box([0, SIGN_Y + yy, SIGN_Z - .6], (W, .16, .16), 0, [.07, .07, .08], cell=5)
    for x in (-13.5, -7.5, 7.5, 13.5): c.box([x, 22, SIGN_Z - .6], (.22, SIGN_Y + H - 22, .22), 0, [.07, .07, .08], cell=5)
    src = c.bake(); W_ = src[0]; V = W_ * np.float32(en.SH / 125); ctr = np.array([0, 20, 35.]) * en.SH / 125; r = np.cross([0, 1, 0], M); r /= np.linalg.norm(r); ax = np.stack([r, np.cross(M, r), M])
    vs, ts = src[7], src[8]; T = src[5].copy()
    for q in range(sc.NCH): T[ts[q]:ts[q + 1]] += vs[q]
    D = np.empty((en.SM, en.SM), np.float32); en.shadow(V, T, src[6], len(T), ax, ctr, D)            # one moon-shadow map for the whole town
    return dict(town=src, D=D, ax=ax, arms=(make_arm(True), make_arm(False)), lantern=make_lantern())


def join(parts):
    o, out = 0, [[], [], [], [], []]
    for V, N, C, T, m in parts:
        V = np.asarray(V, float); out[0].append(V); out[1].append(np.asarray(N, float)); out[2].append(np.broadcast_to(np.asarray(C, float), V.shape)); out[3].append(np.asarray(T) + o); out[4].append(np.full(len(T), m, np.uint8)); o += len(V)
    return [np.concatenate(q) for q in out]


def make_arm(grip):
    """Elbow at 0, wrist near z=.5: loose indigo sleeve, linen wraps, brown glove."""
    P = []; Y = lambda q: (q[0][:, [0, 2, 1]], q[1][:, [0, 2, 1]], q[2])
    a = np.arange(28) * 2 * np.pi / 28; zs = np.linspace(-.12, .30, 14); Z, A = np.meshgrid(zs, a, indexing='ij'); R = .074 + .022 * sc.smooth(Z, .12, .30) + .006 * np.sin(3 * A + 22 * Z) + .004 * np.sin(7 * A - 9 * Z)
    V = np.stack([R * np.cos(A), R * np.sin(A) * .92, Z], -1).reshape(-1, 3); T = sc.grid_tris(14, 28, True); N = sc.normals(V, T); N *= np.sign((N[:, :2] * V[:, :2]).sum()) or 1
    C = np.where((Z > .272).reshape(-1, 1), [.60, .34, .10], [.035, .055, .20]); P.append((V, N, C, T, 9))
    prof = [[.044 - .010 * q + .0035 * abs(np.sin(q * 40)), .20 + .32 * q] for q in np.linspace(0, 1, 46)]; V, N, T = Y(sc.lathe(prof, 20)); P.append((V, N, np.array([.60, .54, .43]) * (.72 + .28 * np.abs(np.sin((V[:, 2:] - .2) / .32 * 40))), T, 9))
    leather, S = [.16, .075, .035], lambda c, r: sc.ellipsoid(np.array(c), np.array(r), 9); V, N, T = S([0, -.003, .565], [.040, .025, .052]); P.append((V, N, leather, T, 9))
    for i in range(4):
        x = -.030 + .020 * i; k = 1.0 if grip else .35; y, z, an = -.003, .612 - .004 * abs(i - 1.5), 0.0
        for j in range(3):
            an += (.95 if j else .55) * k; L = (.021, .016, .013)[j]; V, N, T = S([0, 0, 0], [.0105, .0105, L]); cs, sn = np.cos(an), np.sin(an); Rm = np.array([[1, 0, 0], [0, cs, -sn], [0, sn, cs]])
            y -= sn * L * .85; z += cs * L * .85; P.append((V @ Rm.T * [1, 1, 1] + [x, y, z], N @ Rm.T, leather if j else [.20, .10, .05], T, 9)); y -= sn * L * .85; z += cs * L * .85
    V, N, T = S([.046 if not grip else .040, -.022, .590], [.012, .013, .030]); P.append((V, N, leather, T, 9)); return join(P)


def make_lantern():
    """Hangs from its ring at the origin. Pierced brass, six sides, a flame inside."""
    P = []; brass = [.62, .37, .11]
    def add(m, col, k=9, dy=0): P.append((m[0] + [0, dy, 0], m[1], col, m[2], k))
    a = np.linspace(0, 2 * np.pi, 15)[:-1]; b = np.linspace(0, 2 * np.pi, 7)[:-1]; A, B = np.meshgrid(a, b, indexing='ij'); V = np.stack([(.024 + .0035 * np.cos(B)) * np.cos(A), (.024 + .0035 * np.cos(B)) * np.sin(A), .0035 * np.sin(B)], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(14), np.arange(6), indexing='ij'); q = lambda i, j: (i % 14) * 6 + j % 6; T = np.concatenate([np.stack([q(i, j), q(i + 1, j), q(i, j + 1)], -1).reshape(-1, 3), np.stack([q(i, j + 1), q(i + 1, j), q(i + 1, j + 1)], -1).reshape(-1, 3)])
    P.append((V + [0, -.020, 0], V / np.linalg.norm(V, axis=1, keepdims=True), brass, T, 9))
    add(sc.lathe([[.004, -.044], [.013, -.052], [.016, -.062], [.030, -.072], [.062, -.098], [.068, -.104], [.060, -.108]], 6), brass); add(sc.lathe([[.060, -.238], [.068, -.243], [.062, -.256], [.030, -.266], [.012, -.280], [.001, -.286]], 6), brass)
    for i in range(6):
        an = i * np.pi / 3; p, e = np.array([np.cos(an), 0, np.sin(an)]) * .060, np.array([-np.sin(an), 0, np.cos(an)]) * .0042
        V = np.array([p - e + [0, -.106, 0], p + e + [0, -.106, 0], p + e + [0, -.240, 0], p - e + [0, -.240, 0]]); P.append((V, np.tile([np.cos(an), 0, np.sin(an)], (4, 1)), brass, [[0, 1, 2], [0, 2, 3]], 9))
        p2 = np.array([np.cos(an + np.pi / 3), 0, np.sin(an + np.pi / 3)]) * .060
        for u, v, w_ in ((.0, 1., .0017), (1., .0, .0017)):          # crossed tracery on each side
            A0 = p * (1 - .04) + [0, -.106 - .134 * u, 0]; A1 = p2 * .96 + [0, -.106 - .134 * v, 0]; V = np.array([A0 - [0, w_, 0], A0 + [0, w_, 0], A1 + [0, w_, 0], A1 - [0, w_, 0]]); P.append((V, np.tile([np.cos(an + .52), 0, np.sin(an + .52)], (4, 1)), brass, [[0, 1, 2], [0, 2, 3]], 9))
    m = sc.lathe([[.001, -.218], [.018, -.206], [.024, -.184], [.018, -.158], [.007, -.134], [.001, -.120]], 12); add(m, [5.5, 2.7, .75], GLOW); return join(P)


# --------------------------------------------------------------- movement
KZ = np.array([[-1, .6], [2.6, .7], [3.1, 2.2], [3.8, 7.6], [12.9, 103.5], [13.5, 109.5], [14.1, 115.0], [14.8, 118.2], [15.4, 118.95], [30, 119.0]])
zed = lambda t: curve_at(KZ, t)


def time_of(z):
    lo, hi = 2.0, 16.0
    for _ in range(28): m = (lo + hi) / 2; lo, hi = (m, hi) if zed(m) < z else (lo, m)
    return lo


JUMPS = [(time_of(a[1] - .5), time_of(b[0] + .8), a[2], b[2]) for a, b in zip(ROOFS, ROOFS[1:])]


def floor_y(t):
    """Height of the feet, and how far into a jump we are (0 when on a roof)."""
    for t0, t1, y0, y1 in JUMPS:
        if t < t0: return y0, 0.
        if t < t1: s = (t - t0) / (t1 - t0); return y0 + (y1 - y0) * s + (y0 - y1 + 2.6) * s * (1 - s), s
    return ROOFS[-1][2], 0.


STEP = 1.95
def pos(t):
    z = zed(t); y, s = floor_y(t); run = min(1, (zed(t + .05) - zed(t - .05)) / .5) * (s == 0)
    y += 1.62 + run * .055 * np.sin(2 * np.pi * z / STEP) - .45 * (1 - ramp(t, 2.3, 3.0)) - sum(.34 * np.exp(-((t - j[1] - .07) / .085) ** 2) for j in JUMPS)
    return np.array([float(pathx(z)), y, z])


def camera(t):
    p = hn.smoothed(pos, t, .035); z = p[2]; run = min(1, (zed(t + .05) - zed(t - .05)) / .5); _, s = floor_y(t); air = np.sin(np.pi * s) if s else 0.
    yaw = np.arctan2(float(pathx(z + 5)) - p[0], 5) * run + .30 * np.sin(1.05 * t) * (1 - ramp(t, 1.7, 2.8)) + run * .012 * np.sin(np.pi * z / STEP)
    yaw += np.pi * ramp(t, TURN, TURN + 1.5); pitch = -.13 * run - .10 * (1 - run) * ramp(t, 0, 1) * (1 - ramp(t, 14, 15)) - .16 * air + .010 * run * np.sin(2 * np.pi * z / STEP + 1)
    pitch += -.10 * ramp(t, 14.4, 15.1) * (1 - ramp(t, TURN, TURN + .8)) + .23 * ramp(t, TURN + .2, TURN + 1.8) + sum(-.13 * np.exp(-((t - j[1] - .07) / .10) ** 2) for j in JUMPS)
    roll = run * .014 * np.sin(np.pi * z / STEP) + .05 * np.sin(np.pi * ramp(t, TURN, TURN + 1.5)); yaw += .006 * np.sin(1.9 * t); pitch += .005 * np.sin(1.4 * t + 1); p = p - [0, 0, 1.5 * ramp(t, TURN, TURN + 1.6)]
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll); F = np.array([sy * cp, sp, cy * cp]); r = np.array([cy, 0, -sy]); U = np.cross(F, r)
    return p, np.stack([r * cr + U * sr, U * cr - r * sr, F]), yaw


def body(t, cam, R, yaw, s, tall):
    """Arms and lantern in world space, plus where the flame is."""
    z = zed(t); run = min(1, (zed(t + .05) - zed(t - .05)) / .5); _, sj = floor_y(t); air = np.sin(np.pi * sj) if sj else 0.; k = .56 if tall else 1.; ph = np.pi * z / STEP; out = []
    raise_ = ramp(t, 1.5, 2.6); put = ramp(t, PLACE, PLACE + .7); gone = ramp(t, PLACE + .85, PLACE + 1.35); hook = np.array([0, ROOFS[-1][2] + 1.72, LAMP_Z - .50])
    hand = np.array([.33 * k, -.115 - .34 * (1 - raise_) + .020 * run * np.sin(2 * ph) + .07 * air, .74 + .03 * run * np.sin(ph)]); H = hand @ R + cam; H = H * (1 - put) + (hook + [0, .02, -.02]) * put; H = H + (np.array([.45, -.75, .30]) @ R + cam - H) * gone
    for side, mesh in ((1, s['arms'][0]), (-1, s['arms'][1])):
        if side == 1: W, elbow = H, np.array([.46 * k + .02, -.46, .22])
        else: sw = np.sin(ph) * run * (1 - air); W = np.array([-.34 * k - .10 * air * k, -.40 + .10 * max(0, sw) + .22 * air - .22 * (1 - run), .50 + .20 * sw + .16 * air]) @ R + cam; elbow = np.array([-.42 * k - .04, -.56, .02 + .18 * sw + .10 * air])
        if tall: elbow = elbow - [0, 1.3 * gone, 0]                 # the narrow frame sees lower, so drop the arms right out of it
        E = elbow @ R + cam; d = W - E; d /= np.linalg.norm(d); r = np.cross(R[1], d); r /= np.linalg.norm(r); B = np.stack([r, np.cross(d, r), d]); V, N, C, T, m = mesh; V = V * [side, 1, 1]; N = N * [side, 1, 1]; out.append((V @ B + W - d * .63, N @ B, C, T, m))
    held = 1 - ramp(t, PLACE + .7, PLACE + .8); swing = held * (.22 * run * np.sin(2 * ph + 1.1) - .55 * air * np.cos(np.pi * sj) + .05 * np.sin(2.6 * t)); side_ = held * .10 * np.sin(ph + .5) * (.3 + run); top_ = (H - np.array([0, .022, 0])) * held + hook * (1 - held)
    c, sn = np.cos(swing), np.sin(swing); c2, s2 = np.cos(side_), np.sin(side_); Q = np.array([[c2, s2, 0], [-s2, c2, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, c, sn], [0, -sn, c]]) @ np.array([[np.cos(yaw), 0, -np.sin(yaw)], [0, 1, 0], [np.sin(yaw), 0, np.cos(yaw)]])
    V, N, C, T, m = s['lantern']; out.append((V @ Q + top_, N @ Q, C, T, m)); return out, np.array([0, -.18, 0]) @ Q + top_


def fire(t): return 0. if t < FIRE else min(1., (t - FIRE) / .5) * (1 + .5 * np.exp(-(t - FIRE - .45) ** 2 / .03))
def title(t): return 0. if t < LIT else (.12 if .08 < t - LIT < .2 or .3 < t - LIT < .44 else .8 + .2 * ramp(t, LIT + .5, LIT + 1.2))


# --------------------------------------------------------------- shader
@njit(**en.J)
def lit(z, h, t):
    """Is the power on at distance z? It dies in a wave, and comes back from the harbour up."""
    q = (112 - z) / 112
    if t < 1.3 + .8 * (1 - min(1.0, q)) + .25 * h: return 1.0
    a = t - (18.0 + 1.45 * q + .35 * h)
    return 0.0 if a < 0 else min(1.0, a * 6)


@njit(**en.J)
def sky(dx, dy, dz, Mo, NT, t, stars, O):
    h = exp(-max(0.0, dy) * 4.0); c = dx * Mo[0] + dy * Mo[1] + dz * Mo[2]; g = max(0.0, c); O[0] = .010 + .060 * h; O[1] = .017 + .080 * h; O[2] = .032 + .100 * h; k = .13 * g ** 6 + .40 * g ** 70; O[0] += k * .85; O[1] += k * .9; O[2] += k * 1.1
    if not stars: return
    cl = 0.0
    if dy > .03: cl = en.tex(NT, 0, dx / (dy + .3) * .13 + t * .003, dz / (dy + .3) * .13); cl = max(0.0, cl - .50) * 1.4 * min(1.0, (dy - .03) * 6)
    if c > .9976:
        n = en.tex(NT, 0, dx * 3.1, dy * 3.1); O[0] += 3.0 * (.7 + .4 * n) * (1 - cl); O[1] += 2.9 * (.7 + .4 * n) * (1 - cl); O[2] += 2.5 * (.7 + .4 * n) * (1 - cl)
    elif dy > 0:
        a = np.arctan2(dx, dz) * 95 * sqrt(max(.05, 1 - dy * dy)); b = np.arcsin(min(1.0, dy)) * 95; ia = floor(a); ib = floor(b); s = hn.hsh(ia, ib, 1.0)
        if s > .93:
            u = a - ia - .3 - .4 * hn.hsh(ia, ib, 2.0); v = b - ib - .3 - .4 * hn.hsh(ia, ib, 3.0); s = exp(-(u * u + v * v) / .0045) * (s - .91) * 12 * (.75 + .25 * sin(t * 5 + ia)) * (1 - min(1.0, cl * 1.6)); O[0] += s * .9; O[1] += s * .95; O[2] += s
    O[0] += cl * (.030 + .30 * g ** 10); O[1] += cl * (.036 + .32 * g ** 10); O[2] += cl * (.050 + .34 * g ** 10)


@njit(**en.J)
def shade(W, Nn, C, UV, T, Ma, S, idb, zb, cam, R, f, jx, jy, w, h, Mo, ax, D, NT, LP, LI, FP, FI, ti, t, seed, out):
    np.random.seed(seed); H = np.zeros(3); K = en.SH / 125; q0 = en.SM / (2 * en.SH)
    for y in range(h):
        for x in range(w):
            sx = (x - jx - w * .5) / f; sy = -(y - jy - h * .5) / f; dx = R[0, 0] * sx + R[1, 0] * sy + R[2, 0]; dy = R[0, 1] * sx + R[1, 1] * sy + R[2, 1]; dz = R[0, 2] * sx + R[1, 2] * sy + R[2, 2]; ln = sqrt(dx * dx + dy * dy + dz * dz); dx /= ln; dy /= ln; dz /= ln
            i = idb[y, x]; tw = -cam[1] / dy if dy < -1e-4 else 1e9; dist = 1 / zb[y, x] * ln if i >= 0 else 1e9
            if i < 0 and tw > 3000:
                sky(dx, dy, dz, Mo, NT, t, True, H); r = H[0]; g = H[1]; b = H[2]
            elif tw < dist:                                  # the sea
                X = cam[0] + dx * tw; Z = cam[2] + dz * tw; e = .004; a0 = en.tex(NT, 0, X * .021 + t * .006, Z * .035 - t * .009); a1 = en.tex(NT, 0, X * .11 - t * .02, Z * .16 + t * .017)
                nx = (en.tex(NT, 0, X * .021 + t * .006 + e, Z * .035 - t * .009) - a0) * 2.0 + (en.tex(NT, 0, X * .11 - t * .02 + e, Z * .16 + t * .017) - a1) * 1.5 + (np.random.random() - .5) * .10; nz = (en.tex(NT, 0, X * .021 + t * .006, Z * .035 - t * .009 + e) - a0) * 2.0 + (en.tex(NT, 0, X * .11 - t * .02, Z * .16 + t * .017 + e) - a1) * 1.5 + (np.random.random() - .5) * .22
                nl = 1 / sqrt(nx * nx + 1 + nz * nz); nx *= nl; nz *= nl; k = 2 * (dx * nx + dy * nl + dz * nz); rx = dx - k * nx; ry = abs(dy - k * nl); rz = dz - k * nz; sky(rx, ry, rz, Mo, NT, t, False, H); fr = .05 + .9 * (1 - min(1.0, -dy)) ** 4
                s = max(0.0, rx * Mo[0] + ry * Mo[1] + rz * Mo[2]) ** 200 * 3.5; r = .003 + H[0] * fr + s * .85; g = .010 + H[1] * fr + s * .95; b = .020 + H[2] * fr + s; sky(dx, .02, dz, Mo, NT, t, False, H); k = exp(-tw * .0085); r = r * k + H[0] * (1 - k); g = g * k + H[1] * (1 - k); b = b * k + H[2] * (1 - k)
            else:
                a, bb, c = T[i]; m = Ma[i]; ar = (S[bb, 0] - S[a, 0]) * (S[c, 1] - S[a, 1]) - (S[c, 0] - S[a, 0]) * (S[bb, 1] - S[a, 1]); w1 = ((x - S[a, 0]) * (S[c, 1] - S[a, 1]) - (S[c, 0] - S[a, 0]) * (y - S[a, 1])) / ar; w2 = ((S[bb, 0] - S[a, 0]) * (y - S[a, 1]) - (x - S[a, 0]) * (S[bb, 1] - S[a, 1])) / ar
                q = 1 / zb[y, x]; w1 *= S[bb, 2] * q; w2 *= S[c, 2] * q; w0 = 1 - w1 - w2; X = cam[0] + dx * dist; Y = cam[1] + dy * dist; Z = cam[2] + dz * dist
                cr = w0 * C[a, 0] + w1 * C[bb, 0] + w2 * C[c, 0]; cg = w0 * C[a, 1] + w1 * C[bb, 1] + w2 * C[c, 1]; cb = w0 * C[a, 2] + w1 * C[bb, 2] + w2 * C[c, 2]; er = eg = eb = 0.0; pw = lit(Z, .5, t)
                if m == 4: r, g, b = cr, cg, cb
                elif m == 5: k = lit(Z, hn.hsh(floor(X), floor(Y), 1.0), t); r = cr * k + .02; g = cg * k + .02; b = cb * k + .025
                elif m == 10:                             # club neon: invented glyphs, no real names
                    u = w0 * UV[a, 0] + w1 * UV[bb, 0] + w2 * UV[c, 0]; v = w0 * UV[a, 1] + w1 * UV[bb, 1] + w2 * UV[c, 1]; ident = floor(u / 200); fu = u % 40; iv = floor(v / 1.25); gu = floor((fu - .25) / .20); gv = floor((v / 1.25 - iv) * 6); on = 0.0
                    if fu < .09 or fu > 1.41 or v < .09: on = .8
                    if .25 < fu < 1.25 and gv > 0 and hn.hsh(gu if gu < 3 else 4 - gu, gv, ident + iv * 7) < .52: on = 1.5
                    k = (.06 + 1.9 * on) * pw + .025; r = cr * k + .35 * on * pw * (on > 1); g = cg * k + .35 * on * pw * (on > 1); b = cb * k + .35 * on * pw * (on > 1)
                elif m == 6: k = .02 + 1.25 * ti; r = cr * k; g = cg * k; b = cb * k
                elif m == 8: k = .10 + 7 * FI; r = cr * k; g = cg * k; b = cb * k
                else:
                    nx = w0 * Nn[a, 0] + w1 * Nn[bb, 0] + w2 * Nn[c, 0]; ny = w0 * Nn[a, 1] + w1 * Nn[bb, 1] + w2 * Nn[c, 1]; nz = w0 * Nn[a, 2] + w1 * Nn[bb, 2] + w2 * Nn[c, 2]; nl = 1 / sqrt(nx * nx + ny * ny + nz * nz + 1e-12); nx *= nl; ny *= nl; nz *= nl; vd = nx * dx + ny * dy + nz * dz
                    if vd > 0: nx = -nx; ny = -ny; nz = -nz
                    if m != 9 and m != 2:                     # brick and tar: courses, stains, seams
                        u = X + Z * .7 if abs(ny) < .5 else X; v = Y if abs(ny) < .5 else Z; n0 = en.tex(NT, 0, u * .09, v * .07); n1 = en.tex(NT, 1, u * .6, v * .6); k = (.62 + .55 * n0) * (.80 + .40 * n1)
                        if m == 0 and abs(ny) < .5 and dist < 40:
                            row = floor(Y / .085); s = 1.0 if abs((Y / .085) % 1 - .08) > .08 and abs((u / .24 + .5 * (row % 2)) % 1 - .04) > .04 else 1.55; q = min(1.0, dist / 40); k *= (s * (.75 + .5 * hn.hsh(row, floor(u / .24 + .5 * (row % 2)), 1.0))) * (1 - q) + q
                        if m == 7: k *= .62 + .38 * min(1.0, min(abs((Y / .55) % 1 - .04) * 8, abs((np.arctan2(X, Z - 117.6) * 7 + .5 * floor(Y / .55)) % 1 - .04) * 8 if abs(ny) < .5 else 1.0))
                        if abs(ny) > .5 and dist < 30: k *= .80 + .20 * min(1.0, min(abs((X / .9) % 1 - .03), abs((Z / .9) % 1 - .03)) * 16)
                        cr *= k; cg *= k; cb *= k
                        if dist < 25: nx += (n1 - .5) * .22; nz += (n0 - .5) * .15
                    if m == 0:                                # tall sash windows under stone lintels
                        u = w0 * UV[a, 0] + w1 * UV[bb, 0] + w2 * UV[c, 0]; ident = floor(u / 40); u -= ident * 40; cw = 1.9 + .7 * hn.hsh(ident, 1.0, 1.0); iu = floor(u / cw); iv = floor(Y / 3.1); fu = (u / cw - iu - .5) * cw; fv = (Y / 3.1 - iv) * 3.1 - .9; p = hn.hsh(iu, iv, ident); arch = fv - max(0.0, 1.15 - .0) if fv > 1.15 else 0.0; warm = lit(Z, p, t)
                        ins = abs(fu) < .46 and 0 < fv < 1.72
                        if p < .90 and ins:
                            if p < .42 and not (abs(fu) < .025 or abs(fv - .88) < .035):
                                k = warm * (.55 + 1.3 * hn.hsh(iu, iv, ident + 7)) * (.65 + .3 * fv); er = 1.35 * k; eg = .72 * k; eb = .24 * k; cr = .03; cg = .035; cb = .05
                            else: cr *= .30; cg *= .32; cb *= .38
                        elif p < .90 and abs(fu) < .62 and (-.14 < fv <= 0 or 1.72 <= fv < 2.0): cr = cr * .4 + .15; cg = cg * .4 + .14; cb = cb * .4 + .12
                        elif p < .42: k = warm * .20 * exp(-(fu * fu + (fv - .6) ** 2) * .55); er = cr * k * 1.5; eg = cg * k * .85; eb = cb * k * .35
                    vis = 1.0
                    if m != 9:
                        o = .20 + .003 * dist; px = (X + nx * o) * K; py = (Y + ny * o - 20) * K; pz = (Z + nz * o - 35) * K; jr = .02
                        iu = int((px * ax[0, 0] + py * ax[0, 1] + pz * ax[0, 2] + en.SH) * q0 + np.random.random()); iv = int((px * ax[1, 0] + py * ax[1, 1] + pz * ax[1, 2] + en.SH) * q0 + np.random.random())
                        if 0 <= iu < en.SM and 0 <= iv < en.SM and D[iv, iu] > px * ax[2, 0] + py * ax[2, 1] + pz * ax[2, 2] + jr: vis = 0.0
                    k = max(0.0, nx * Mo[0] + ny * Mo[1] + nz * Mo[2]) * vis * .40; up = .5 + .5 * ny
                    lr = .050 + .050 * up + k * 1.35; lg = .064 + .066 * up + k * 1.55; lb = .085 + .090 * up + k * 1.80
                    gx = LP[0] - X; gy = LP[1] - Y; gz = LP[2] - Z; d2 = gx * gx + gy * gy + gz * gz; k = (nx * gx + ny * gy + nz * gz) / sqrt(d2 + 1e-9); k = (max(0.0, (k + .35) / 1.35) if (m == 9 or m == 2) else max(0.0, k)); k *= LI / (d2 + (.32 if m == 9 else .9)); lr += k; lg += k * .55; lb += k * .20
                    if FI > 0: gx = FP[0] - X; gy = FP[1] - Y; gz = FP[2] - Z; d2 = gx * gx + gy * gy + gz * gz; k = max(0.0, (nx * gx + ny * gy + nz * gz) / sqrt(d2)) * FI * 26 / (d2 + 9); lr += k; lg += k * .58; lb += k * .24
                    if m == 9 and cr > .4 and cb < .2: s = max(0.0, 1 + vd) ** 2; lr += s * .5; lg += s * .4; lb += s * .35
                    r = cr * lr + er; g = cg * lg + eg; b = cb * lb + eb
                if dist > 4: sky(dx, .04, dz, Mo, NT, t, False, H); n0 = en.tex(NT, 0, X * .011 + t * .006, Z * .011 + Y * .008); lo = exp(-max(0.0, Y - 4) * .075); k = exp(-(dist - 4) * (.0040 + .0120 * n0 + .030 * lo)); s = lo * pw * .30; r = r * k + (H[0] + s) * (1 - k); g = g * k + (H[1] + s * .56) * (1 - k); b = b * k + (H[2] + s * .24) * (1 - k)      # drifting fog, lamplit from the street below
            # glow of the flame and the great lamp in the sea air
            for q in range(2):
                P = LP if q == 0 else FP; I = LI * .011 if q == 0 else FI * .34
                if I > 0:
                    gx = P[0] - cam[0]; gy = P[1] - cam[1]; gz = P[2] - cam[2]; b0 = gx * dx + gy * dy + gz * dz
                    if b0 > 0 and (q == 0 or b0 < dist + 1): d2 = max(0.0, gx * gx + gy * gy + gz * gz - b0 * b0); k = I / (d2 / (.0016 * b0 * b0 + .004) + 1) * .5; r += k; g += k * .52; b += k * .18
            out[y, x, 0] += r; out[y, x, 1] += g; out[y, x, 2] += b


class Renderer:
    def __init__(self, s, w, h, ns):
        self.s, self.w, self.h, self.ns = s, w, h, ns; nv, nt = len(s['town'][0]) + 20000, len(s['town'][5]) + 30000; self.W, self.N, self.C, self.S = (np.empty((nv, 3), np.float32) for _ in range(4)); self.UV = np.zeros((nv, 2), np.float32); self.T = np.empty((nt, 3), np.int32); self.M = np.empty(nt, np.uint8); self.zb = np.empty((h, w), np.float32); self.idb = np.empty((h, w), np.int32); self.noise = en.make_noise()

    def frame(self, i):
        s, w, h, ns = self.s, self.w, self.h, self.ns; t0 = i / FPS; tall = h > w; img = np.zeros((h, w, 3), np.float32); g = (self.W, self.N, self.C, self.UV, self.T, self.M); nv0, nt0 = en.gather(s['town'], 0, sc.NCH, *g, 0, 0, t0, .8, 0.); f = w * .5 / np.tan(np.radians((30 if tall else 45) - (0 if tall else 13) * ramp(t0, TURN + .6, TURN + 4) - 14 * tall * ramp(t0, BACK + .5, LIT + .5)))
        for k in range(ns):
            t = t0 + ((k + .5) / ns - .5) * .5 / FPS; cam, R, yaw = camera(t); parts, LP = body(t, cam, R, yaw, s, tall); nv, nt = nv0, nt0
            for V, N, C, T, m in parts: n, q = len(V), len(T); self.W[nv:nv + n] = V; self.N[nv:nv + n] = N; self.C[nv:nv + n] = C; self.UV[nv:nv + n] = 0; self.T[nt:nt + q] = T + nv; self.M[nt:nt + q] = m; nv += n; nt += q
            j = (k * .7548777 % 1 - .5, k * .5698403 % 1 - .5); en.raster(self.W, self.T, nv, nt, cam, R, f, *j, 0., 0., 10., w, h, self.S, self.zb, self.idb); fl = 1 + .07 * np.sin(17 * t) + .05 * np.sin(29.3 * t + 1); FP = np.array([0, ROOFS[-1][2] + 2.25, LAMP_Z])
            shade(self.W, self.N, self.C, self.UV, self.T, self.M, self.S, self.idb, self.zb, cam, R, f, *j, w, h, M, s['ax'], s['D'], self.noise, LP, 1.5 * fl, FP, fire(t), title(t), t, i * 97 + k, img)
        return en.develop(img / ns, 1.75, i, ramp(t0, -.05, .7) * (1 - ramp(t0, DUR - .9, DUR - .05)))


# --------------------------------------------------------------- sound
def write_sound(path):
    from sound_kit import SR, noise, env, reverb, save
    r = np.random.default_rng(12); n = int(DUR * SR); t = np.arange(n) / SR; mix = np.zeros((n, 2)); send = np.zeros(n); ts = np.linspace(0, DUR, 500); curve = lambda f: np.interp(t, ts, [f(q) for q in ts])

    def put(x, at, vol=1., pan=0., rev=0.):
        i = int(at * SR)
        if i >= n or i < 0: return
        x = x[:n - i] * vol; a = (pan + 1) * np.pi / 4; mix[i:i + len(x), 0] += x * np.cos(a); mix[i:i + len(x), 1] += x * np.sin(a); send[i:i + len(x)] += x * rev
    z = curve(zed); sp = curve(lambda q: min(1.2, (zed(q + .05) - zed(q - .05)) / 1.0)); air = curve(lambda q: np.sin(np.pi * floor_y(q)[1])); q_ = lambda d: np.arange(int(d * SR)) / SR
    for c in (0, 1):
        mix[:, c] += noise(DUR, 120, 700) * (.05 + .02 * np.sin(.7 * t + c)) + noise(DUR, 250, 2200) * .06 * sp + noise(DUR, 300, 1800) * .17 * air; mix[:, c] += noise(DUR, 200, 2400) * (.03 + .13 * np.clip(z / 118, 0, 1) ** 2) * (.55 + .45 * np.sin(.85 * t + .5 * c)) ** 2
    zz = 2.0
    while zz < 118.4:                                         # feet on plaster, lantern ticking on its ring
        a = time_of(zz)
        if floor_y(a)[1] == 0:
            q = q_(.14); v = r.uniform(.8, 1.1); put(np.sin(2 * np.pi * (110 * q - 1.6 * np.exp(-q * 70))) * env(len(q), .001, .022), a, .24 * v); put(noise(.14, 900, 5200) * env(len(q), .001, .018), a, .10 * v, r.uniform(-.3, .3), .15); q = q_(.10); put(sum(np.sin(2 * np.pi * f * q) for f in (2350, 3710, 5230)) * env(len(q), .0005, .016), a + .06, .012, .35, .5)
        zz += STEP / 1.0
    for j in JUMPS: q = q_(.35); put(np.sin(2 * np.pi * (62 * q - 2 * np.exp(-q * 30))) * env(len(q), .002, .08), j[1], .42); put(noise(.3, 700, 5200) * env(int(.3 * SR), .001, .035), j[1], .16, 0, .2); q = q_(.35); put(sum(np.sin(2 * np.pi * f * q) for f in (1180, 1870, 2960)) * env(len(q), .0005, .07), j[1] + .03, .020, .3, .7)
    q = q_(1.2); put(np.sin(2 * np.pi * np.cumsum(230 * np.exp(-q * 1.7) + 30) / SR) * np.exp(-q * 2.0) * np.minimum(1, q / .01), OFF, .22, 0, .5)          # power dies
    for k in range(16): q = q_(.05); put(noise(.05, 1200, 8000) * env(len(q), .0005, .005), OFF + k * .055, .09 * (1 - k / 20), r.uniform(-.9, .9), .5)
    q = q_(.3); put(sum(np.sin(2 * np.pi * f * q) for f in (880, 1410, 2230)) * env(len(q), .0005, .06), PLACE + .72, .06, 0, .7); x = noise(1.1, 90, 1500); q = q_(1.1); put(x[:len(q)] * np.minimum(1, q / .18) * np.exp(-np.maximum(0, q - .18) * 4), FIRE - .05, .42, 0, .4)
    note = lambda s: 146.83 * 2 ** (s / 12)

    def pluck(s, d=1.5, b=1.3): q = q_(d); f = note(s); return sum(np.sin(2 * np.pi * f * h * q * (1 + .0003 * h * h) + .02 * np.sin(33 * q)) * np.exp(-q * (1.8 + .9 * h)) / h ** b for h in range(1, 9)) * np.minimum(1, q / .003)
    def bass(s, d=.42): q = q_(d); f = note(s); return sum(np.sin(2 * np.pi * f * h * q) * np.exp(-q * (2.6 + 2.2 * h)) / h ** 1.1 for h in range(1, 7)) * np.minimum(1, q / .006) * np.clip((d - q) / .05, 0, 1)
    def ride(v=1.): q = q_(.5); return (noise(.5, 5200, 13000)[:len(q)] * np.exp(-q * 16) + .25 * sum(np.sin(2 * np.pi * f * q) for f in (3170, 4410, 5930)) * np.exp(-q * 9)) * v
    def drum(low): q = q_(.45); return np.sin(2 * np.pi * (62 * q - 2.0 * np.exp(-q * 28))) * np.exp(-q * 10)
    def keys(s, d=1.6): q = q_(d); f = note(s); return sum(np.sin(2 * np.pi * f * h * q * (1 + .0004 * h * h)) * np.exp(-q * (1.2 + .8 * h)) / h ** 1.7 for h in range(1, 8)) * np.minimum(1, q / .004)
    def pad(notes, a, d, v):
        q = q_(d); e = np.clip(np.sin(np.pi * q / d), 0, 1) ** .7
        for s in notes:
            for de in (-.08, .08): put(sum(np.sin(2 * np.pi * note(s + de) * h * q) / h ** 2.0 for h in (1, 2, 3, 4)) * e, a, v, np.sign(de) * .6, .5)
    for a, ch in ((0, (-12, -5, 0)), (3, (-12, 0, 7)), (6.2, (-7, 0, 3)), (9.4, (-5, 2, 5)), (12.4, (-12, -5, 3)), (15.2, (-12, 0)), (17.9, (-12, 0, 4, 7)), (20.6, (-12, 0, 4, 7, 11, 14))): pad(ch, a, 4.0 if a < 20 else 4.4, .020 if a < 17 else .030)
    for k, s in enumerate((0, 3, 10, 9, 7)): put(keys(s), (.2, .6, 1.0, 2.0, 2.4)[k], .11, -.2, .8)
    beat = .34; walk = (0, 3, 5, 6, 7, 10, 7, 5, 5, 8, 10, 11, 12, 10, 8, 6, 7, 11, 14, 11, 7, 5, 3, 2)          # an original walking line in D minor, swung
    comp = ((3, 10, 14), (3, 8, 12), (5, 11, 15)); lick = (12, 15, 17, 18, 17, 15, 12, 10, 12, 7, 10, 12)
    for k in range(int((14.3 - 3.0) / beat)):
        a = 3.0 + k * beat; put(bass(walk[k % 24] - 24), a, .40); put(ride(), a, .055, .35, .2)
        if k % 2: put(ride(.8), a + beat * .66, .045, .35, .2); put(noise(.12, 1500, 8000) * env(int(.12 * SR), .001, .03), a, .05, -.2, .3)
        if k % 4 in (1, 2): [put(keys(q, .5 if k % 4 == 1 else 1.0), a + beat * .66 * (k % 4 == 1), .050, -.3, .45) for q in comp[(k % 24) // 8]]
        if k >= 12 and k % 8 < 6: put(keys(lick[(k + k // 8) % 12], .8), a + (beat * .66 if k % 3 == 0 else 0), .055, .15, .6)
    for k in range(18): put(keys((0, 4, 7, 9, 14, 16)[k % 6] + 12 * (k // 12), 1.4), BACK + .1 + k * .125, .035 + .001 * k, r.uniform(-.8, .8), .9)                                                      # windows return
    for k, s in enumerate((-12, 0, 4, 7, 11, 14)): put(keys(s, 2.8), LIT + .45 + k * .05, .10, 0, .8)
    put(drum(True), LIT + .45, .5, 0, .4); save(path, mix, reverb(send, n), t, DUR)


_r = None


def _init(*a):
    global _r; _r = Renderer(WORLD, *a)


def _job(a):
    i, p = a
    if not os.path.exists(p): Image.fromarray(_r.frame(i)).save(p + '.tmp', 'PNG', compress_level=1); os.replace(p + '.tmp', p)
    return i


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--still', nargs='*', type=float); p.add_argument('--draft', action='store_true'); p.add_argument('--size', default='1280x720'); p.add_argument('--samples', type=int, default=10); p.add_argument('--workers', type=int, default=os.cpu_count())
    a = p.parse_args(); w, h = map(int, a.size.split('x')); ns = a.samples
    if a.draft: w, h, ns = (270, 480, 4) if h > w else (480, 270, 4)
    WORLD = build(); d = os.path.join(OUT, 'guardian_still' if a.still is not None else f'guardian_{w}x{h}_{ns}'); os.makedirs(d, exist_ok=True)
    jobs = [(round(q * FPS), os.path.join(d, f'{q:05.2f}.png')) for q in a.still] if a.still is not None else [(i, os.path.join(d, f'{i:04d}.png')) for i in range(int(DUR * FPS))]
    if a.still is not None:
        for _, q in jobs:
            if os.path.exists(q): os.remove(q)
    t0 = time.time()
    with ProcessPoolExecutor(a.workers, mp.get_context('fork'), _init, (w, h, ns)) as ex:
        for n, i in enumerate(ex.map(_job, jobs), 1):
            if n % 24 == 0 or n == len(jobs): e = time.time() - t0; print(f'{n}/{len(jobs)} frames, {e:.0f}s elapsed, about {e / n * (len(jobs) - n):.0f}s left', flush=True)
    if a.still is None:
        wav = os.path.join(OUT, 'guardian.wav'); write_sound(wav); mp4 = os.path.join(OUT, 'lampkeeper' + ('_vertical' if h > w else '') + ('_draft' if a.draft else '') + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], check=True); print(mp4)
