"""Night Heron: an original first-person short. A winged courier glides through a rainy canal city.

  python heron.py --still 5.0 | --draft | (nothing: full film -> out/night_heron.mp4)
"""
import argparse, os, subprocess, time, wave
from concurrent.futures import ProcessPoolExecutor
from math import exp, floor, sin, sqrt
import multiprocessing as mp
import numpy as np
from numba import njit
from PIL import Image, ImageDraw, ImageFont
import scene as sc
import engine as en

sc.Z0, sc.CHUNK, sc.NCH = -40.0, 10.0, 42
FPS, DUR = 24, 20.0
OUT = os.path.join(sc.HERE, 'out')
FACADE, MATTE, GLOW, NEON = 0, 3, 4, 5
BRIDGES, PERCH_Z, END_Z = (95.0, 190.0), 287.5, 330.0
rng = np.random.default_rng(21)
ramp = lambda t, a, b: float(sc.smooth(t, a, b))
cx = lambda z: 9 * np.sin(np.asarray(z, float) / 45) * sc.smooth(z, 0, 40) * (1 - sc.smooth(z, 240, 285))


# ------------------------------------------------------------------ the city
@njit(cache=True, fastmath=True)
def bake(V, N, A, LP, LC, amb):
    """Light every vertex once from all lamps; the city does not move, so this can be stored."""
    O = np.empty_like(A)
    for i in range(len(V)):
        e0 = e1 = e2 = 0.0
        for j in range(len(LP)):
            dx, dy, dz = LP[j, 0] - V[i, 0], LP[j, 1] - V[i, 1], LP[j, 2] - V[i, 2]
            d2 = dx * dx + dy * dy + dz * dz
            if d2 > 900: continue
            k = max(.10, (dx * N[i, 0] + dy * N[i, 1] + dz * N[i, 2]) / sqrt(d2 + 1e-6)) / (1.2 + d2) * (1 - d2 / 900)
            e0 += LC[j, 0] * k; e1 += LC[j, 1] * k; e2 += LC[j, 2] * k
        u = .55 + .45 * N[i, 1]
        g = .42 / (1 + .10 * max(e0, e1, e2))          # soft shoulder so walls beside a lamp keep their colour
        O[i, 0] = A[i, 0] * (e0 * g + amb[0] * u); O[i, 1] = A[i, 1] * (e1 * g + amb[1] * u); O[i, 2] = A[i, 2] * (e2 * g + amb[2] * u)
    return O


class City:
    def __init__(self):
        self.bag, self.todo, self.lp, self.lc = sc.Bag(), [], [], []

    def light(self, p, c):
        self.lp.append(p); self.lc.append(c)

    def quad(self, o, eu, ev, col, mat=MATTE, uv0=(0, 0), cell=3.0, n=None):
        o, eu, ev = (np.asarray(q, float) for q in (o, eu, ev)); lu, lv = np.linalg.norm(eu), np.linalg.norm(ev)
        nu, nv = max(1, int(np.ceil(lu / cell))), max(1, int(np.ceil(lv / cell)))
        a, b = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); a, b = a.ravel(), b.ravel()
        V = o + a[:, None] * eu + b[:, None] * ev
        nn = np.cross(eu, ev) if n is None else np.asarray(n, float); nn = nn / np.linalg.norm(nn)
        self.mesh(V, np.tile(nn, (len(V), 1)), np.tile(np.asarray(col, float), (len(V), 1)), sc.grid_tris(nv + 1, nu + 1), mat, np.stack([a * lu + uv0[0], b * lv + uv0[1]], -1))

    def mesh(self, V, N, C, T, mat, uv=None):
        self.todo.append([V, N, C, T, mat, np.zeros((len(V), 2)) if uv is None else uv])

    def box(self, c, size, yaw, col, mat=MATTE, sides=MATTE, uid=0, cell=3.0):
        """Box standing on c (centre of its base). `sides` may be FACADE to get windows."""
        r = np.array([np.cos(yaw), 0, -np.sin(yaw)]); f = np.array([np.sin(yaw), 0, np.cos(yaw)]); u = np.array([0, 1., 0])
        w, h, d = size; c = np.asarray(c, float); b = c - r * w / 2 - f * d / 2
        for o, eu, ln, nn in ((b, r * w, 0, -f), (b + f * d, r * w, 40, f), (b, f * d, 80, -r), (b + r * w, f * d, 120, r)):
            self.quad(o, eu, u * h, col, sides, (uid * 200 + ln, 0), cell, nn)
        self.quad(b + u * h, r * w, f * d, col, mat, cell=cell, n=u); self.quad(b, r * w, f * d, col, mat, cell=cell, n=-u)

    def ball(self, c, r, col, mat=GLOW, squash=1.0):
        V, N, T = sc.ellipsoid(np.zeros(3), np.array([r, r * squash, r]), 7); self.mesh(V + c, N, np.tile(np.asarray(col, float), (len(V), 1)), T, mat)

    def bake(self):
        lp, lc = np.array(self.lp, float), np.array(self.lc, float)
        for V, N, C, T, mat, uv in self.todo:
            if mat in (MATTE, FACADE): C = bake(np.asarray(V, float), np.asarray(N, float), np.asarray(C, float), lp, lc, np.array([.055, .085, .15]))
            self.bag.add(V[None], N, C, T, mat, uv=uv)
        return self.bag.bake(), lp, lc


WARM, TEAL, ROSE, AMBER = np.array([1, .60, .25]), np.array([.10, .85, .80]), np.array([1, .22, .38]), np.array([1, .72, .30])


def lettering():
    """Title art drawn here: a heron made of a few strokes, and two words."""
    im = Image.new('L', (560, 150), 0); d = ImageDraw.Draw(im); f = ImageFont.load_default(66); x = 150
    for ch in 'NIGHT HERON':
        d.text((x, 38), ch, 255, font=f); x += d.textlength(ch, font=f) * .80 + 4
    d.line([(20, 118), (46, 78), (84, 66), (98, 44), (88, 26), (102, 18)], 255, 9, 'curve'); d.line([(100, 18), (136, 26)], 255, 5)
    d.polygon([(26, 112), (50, 74), (90, 66), (70, 98)], 255); d.line([(64, 96), (66, 142)], 255, 4); d.line([(56, 98), (48, 142)], 255, 4)
    return np.asarray(im) > 128


def build():
    c = City(); uid = 0
    for side in (-1, 1):
        for row, (off, hmin, hmax) in enumerate(((9.2, 11, 30), (27, 26, 58), (52, 40, 85))):
            z = -36.0
            while z < 368:
                w = rng.uniform(8, 17); zc = z + w / 2; yaw = float(np.arctan2(cx(zc + 1) - cx(zc - 1), 2)); dp = rng.uniform(11, 15); h = rng.uniform(hmin, hmax); uid += 1
                x = float(cx(zc)) + side * (off + dp / 2)
                base = np.array([[.20, .15, .14], [.13, .15, .18], [.24, .20, .15], [.12, .17, .17], [.22, .12, .10]][rng.integers(5)]) * rng.uniform(.8, 1.3)
                p = np.array([x, 0., zc]); c.box(p, (dp, h, w + .3), yaw, base, sides=FACADE, uid=uid)
                c.box(p + [0, h, 0], (dp + .7, .5, w + .9), yaw, base * .8)
                if row == 0:
                    k = rng.integers(0, 3)
                    if k == 0:                                  # pitched roof
                        r = np.array([np.cos(yaw), 0, -np.sin(yaw)]) * (dp / 2 + .35); q = np.array([np.sin(yaw), 0, np.cos(yaw)]) * (w + .9); t = p + [0, h + .5, 0]; up = np.array([0, dp * .42, 0])
                        for s in (-1, 1): c.quad(t + s * r - q / 2, q, up - s * r, [.06, .07, .085], n=up * 1.2 + s * r)
                        for e in (-.5, .5): c.mesh(np.array([t - r + q * e, t + r + q * e, t + up + q * e]), np.tile(q / np.linalg.norm(q) * np.sign(e), (3, 1)), np.tile(base, (3, 1)), np.array([[0, 1, 2]]), MATTE)
                    else:
                        for _ in range(3): c.box(p + [rng.uniform(-3, 3), h + .5, rng.uniform(-w / 3, w / 3)], (rng.uniform(.8, 2.6), rng.uniform(1, 3.4), rng.uniform(.8, 2.6)), yaw, base * .6)
                    fx = float(cx(zc)) + side * off                 # canal face of the building
                    if rng.random() < .62:                          # projecting neon panel
                        col = (TEAL, ROSE, AMBER, np.array([.35, .45, 1]))[rng.integers(4)]; H = rng.uniform(3.5, min(9, h - 5)); y = rng.uniform(3.6, h - H - .8); zz = zc + rng.uniform(-w / 3, w / 3)
                        c.box([fx - side * .95, y, zz], (1.5, H, .28), yaw, col, sides=NEON, uid=uid, cell=20)
                        for q in (.2, .5, .8): c.light([fx - side * 1.1, y + H * q, zz - .7], col * 7)
                    if rng.random() < .6:                           # awning with a warm shopfront
                        c.quad([fx, 4.4, zc - w * .3], [0, 0, w * .6], [-side * 1.5, -.7, 0], [.35, .09, .07] if rng.random() < .5 else [.06, .22, .22], n=[-side * .4, 1, 0])
                        c.quad([fx - side * .06, 1.4, zc - w * .27], [0, 0, w * .54], [0, 2.2, 0], WARM * .8, 7, n=[-side, 0, 0], uv0=(uid * 200, 0)); c.light([fx - side * 1.0, 2.8, zc], WARM * 16)
                else:
                    if rng.random() < .5: c.box(p + [0, h, 0], (.25, rng.uniform(5, 12), .25), 0, [.05] * 3); c.ball(p + [0, h + 5, 0], .35, [2.2, .15, .1])
                z += w + (rng.uniform(.2, .6) if rng.random() < .75 else 3.5)
        # quay, lamps, moored boats
        zs = np.arange(-36, 330, 4.0)
        for z in zs:
            a, b = np.array([float(cx(z)), 0, z]), np.array([float(cx(z + 4)), 0, z + 4]); d = b - a
            c.quad(a + [side * 7, .95, 0], d, [side * 2.6, 0, 0], [.20, .20, .21], n=[0, 1, 0]); c.quad(a + [side * 7, -.6, 0], d, [0, 1.55, 0], [.16, .15, .14], n=[-side, 0, 0])
        for z in np.arange(-28, 325, 12.0) + 3 * side:
            q = np.array([float(cx(z)) + side * 7.35, .95, z]); c.box(q, (.09, 3.1, .09), 0, [.05] * 3, cell=1.5); c.ball(q + [0, 3.25, 0], .19, WARM * 7); c.light(q + [-side * .25, 3.2, 0], WARM * 11)
        for z in np.arange(8, 318, 17.0) + rng.uniform(-5, 5, 19) + 6 * side:
            if min(abs(z - q) for q in BRIDGES) < 5: continue
            q = np.array([float(cx(z)) + side * 5.7, .05, z]); s = np.linspace(-1, 1, 11); col = np.array([[.32, .07, .05], [.05, .20, .24], [.30, .22, .08]][rng.integers(3)])
            wd = .72 * (1 - np.abs(s) ** 2.6) + .02; top = .42 + .42 * np.abs(s) ** 3
            V = np.concatenate([np.stack([wd, top, 2.7 * s], -1), np.stack([wd * .55, 0 * s - .15, 2.4 * s], -1), np.stack([-wd * .55, 0 * s - .15, 2.4 * s], -1), np.stack([-wd, top, 2.7 * s], -1)]) + q
            c.mesh(V, sc.normals(V - q, sc.grid_tris(4, 11)) * 1.0, np.tile(col, (44, 1)), sc.grid_tris(4, 11), MATTE)
            c.box(q + [0, .4, -.2], (.95, .95, 1.6), 0, [.16, .12, .08], cell=1); c.ball(q + [0, 1.55, .9], .15, AMBER * 8); c.light(q + [-side * .3, 1.6, 1.1], AMBER * 7)
    # bridges and lantern strings
    for zb in BRIDGES:
        x0 = float(cx(zb)); s = np.linspace(-1, 1, 25); y = 4.6 + 2.0 * (1 - s ** 2)
        for i in range(24):
            a, b = np.array([x0 + 9.4 * s[i], y[i], zb]), np.array([x0 + 9.4 * s[i + 1], y[i + 1], zb]); d = b - a
            c.quad(a + [0, .7, -1.8], d, [0, 0, 3.6], [.2, .19, .18], n=[0, 1, 0]); c.quad(a + [0, 0, -1.8], d, [0, 0, 3.6], [.22, .18, .15], n=[0, -1, 0])
            for f in (-1.8, 1.8):
                c.quad(a + [0, 0, f], d, [0, .75, 0], [.26, .21, .17], n=[0, 0, np.sign(f)]); c.quad(a + [0, 1.55, f], d, [0, .09, 0], [.08, .08, .09], n=[0, 0, np.sign(f)]); c.box(a + [0, .7, f], (.05, .9, .05), 0, [.08, .08, .09], cell=2)
        for q in (-6, -2, 2, 6):
            yy = 4.6 + 2 * (1 - (q / 9.4) ** 2) - .25
            for f in (-1.95, 1.95): c.ball([x0 + q, yy + .1, zb + f], .17, TEAL * 5 + .6); c.light([x0 + q, yy - .1, zb + f * 1.25], TEAL * 9 + 1)
    for z in (52, 70, 122, 140, 158, 214, 232):
        s = np.linspace(-1, 1, 12)
        for q in s:
            p = np.array([float(cx(z)) + 9.2 * q, 9.5 + 3.0 * q * q + .4 * np.sin(z), z + 3 * q]); col = (AMBER, ROSE, WARM)[int((q + 1) * 5 + z) % 3]
            c.ball(p, .27, col * 3.4, squash=1.2)
        for q in (-.7, 0, .7): c.light([float(cx(z)) + 9.2 * q, 9.6 + 3 * q * q, z], AMBER * 14)
    # the two roofs the story starts and ends on, and the title wall
    c.box([0, 30.0, -4.4], (9, 2.4, 10), 0, [.24, .23, .23], cell=.8); c.box([0, 0, -4.4], (7, 30, 9), 0, [.18, .15, .14], sides=FACADE, uid=901)
    c.box([0, 23.6, PERCH_Z + .3], (12, 3.0, 3.4), 0, [.24, .22, .20], cell=.8)
    for s in (-1, 1): c.box([s * 7.2, 0, PERCH_Z + .3], (4.4, 26.6, 5), 0, [.20, .16, .14], sides=FACADE, uid=903 + s); c.ball([s * 5.2, 27.1, PERCH_Z - 1], .16, WARM * 7); c.light([s * 5.0, 27.4, PERCH_Z - 1.1], WARM * 9)
    c.box([0, 0, END_Z + 9], (46, 47, 16), 0, [.17, .14, .15], sides=FACADE, uid=905)
    art = lettering(); s = 26 / art.shape[1]; Hh = art.shape[0] * s; y0 = 30.5
    c.box([0, y0 - 1.2, END_Z + .4], (28.5, Hh + 2.4, .8), 0, [.015, .02, .025], cell=6)
    Vf, Cf = [], []
    for r in range(art.shape[0]):
        e = np.flatnonzero(np.diff(np.concatenate([[0], art[r].astype(int), [0]]))); y = y0 + Hh - (r + 1) * s
        for a, b in zip(e[::2], e[1::2]):
            xa, xb = -13 + a * s, -13 + b * s; Vf.append([[xa, y, END_Z - .25], [xb, y, END_Z - .25], [xb, y + s, END_Z - .25], [xa, y + s, END_Z - .25]]); Cf.append(AMBER * 1.9 if a < 142 else TEAL * 1.7 + .5)
    c.bag.add(np.array(Vf), [0, 0, -1], np.array(Cf)[:, None], [[0, 1, 2], [0, 2, 3]], 6)
    for q in np.linspace(-11, 11, 7): c.light([q, y0 + Hh / 2, END_Z - 4], (AMBER if q < -8 else TEAL) * 20)
    src, lp, lc = c.bake()
    return dict(city=src, lp=lp, lc=lc, wing=make_wing())


# ----------------------------------------------------------- arms and wings
def make_wing():
    """Right side, in arm space: arm runs along +z from the elbow; feathers fan out from it. Mirrored for the left."""
    parts = []; copper, leather = [.42, .145, .05], [.055, .06, .07]
    prof = [[.052, -.05]] + [[.050 - .016 * q + .0035 * (i % 2), .52 * q] for i, q in enumerate(np.linspace(0, 1, 16))] + [[.030, .54]]
    V, N, T = sc.lathe(prof, 20); parts.append((V[:, [0, 2, 1]], N[:, [0, 2, 1]], leather, T, 1))
    for z0, z1, r0 in ((.05, .20, .060), (.215, .34, .054), (.355, .47, .047)):       # three overlapping plates
        a = np.linspace(.12 * np.pi, .88 * np.pi, 12); z = np.linspace(z0, z1, 6); Z, A = np.meshgrid(z, a, indexing='ij'); R = r0 + .006 * np.sin((Z - z0) / (z1 - z0) * np.pi)
        P = np.stack([R * np.cos(A), R * np.sin(A), Z], -1).reshape(-1, 3); n = np.stack([np.cos(A), np.sin(A), 0 * A], -1).reshape(-1, 3)
        edge = ((np.abs(Z - z0) < 1e-6) | (np.abs(Z - z1) < 1e-6)).reshape(-1, 1); parts.append((P, n, np.where(edge, [.95, .55, .25], copper), sc.grid_tris(6, 12), 2))
    parts.append((*[q for q in sc.ellipsoid([0, -.002, .575], [.036, .024, .050])[:2]], leather, sc.ellipsoid([0, 0, 0], [1, 1, 1])[2], 1))
    for i in range(4):
        for j in range(3):
            x = -.027 + .018 * i; cpt = np.array([x, -.004 - .011 * j * j, .620 + .024 * j - .004 * abs(i - 1.5)]); v, n, t = sc.ellipsoid(cpt, [.0095, .0095, .0165], 8); parts.append((v, n, leather if j else copper, t, 1 if j else 2))
    v, n, t = sc.ellipsoid([-.044, -.012, .590], [.011, .011, .030], 8); parts.append((v, n, leather, t, 1))
    for layer, (n_, L0, w0, y0) in enumerate(((9, 1.25, .046, -.034), (9, .62, .040, -.014))):   # long and short feathers
        for i in range(n_):
            q = i / (n_ - 1); root = np.array([.025, y0 - .002 * (i % 2), .50 - .62 * q]); ang = .98 - 1.15 * q; L = L0 * (1 - .22 * abs(q - .35)); s = np.linspace(0, 1, 9)
            d = np.array([np.cos(ang), 0, np.sin(ang)]); sd = np.array([-np.sin(ang), 0, np.cos(ang)]); w = w0 * np.sin(np.pi * np.clip(s ** 1.25 * .90 + .10, 0, 1)) ** .8
            C0 = root + d * (s * L)[:, None] - np.array([0, 1, 0]) * (.10 * L * s ** 2)[:, None] - np.array([0, 0, .10]) * (s ** 2)[:, None]
            rows = np.stack([C0 - sd * w[:, None], C0 - sd * (w * .10)[:, None] + [0, .006, 0], C0 + sd * (w * .10)[:, None] + [0, .006, 0], C0 + sd * w[:, None]], 1).reshape(-1, 3)
            nn = np.tile(np.array([-.35 * sd + [0, 1, 0], [0, 1, 0], [0, 1, 0], .35 * sd + [0, 1, 0]]), (9, 1)); tone = np.array([.012, .17, .20]) * (1 + .35 * np.sin(i * 2.4)) if layer == 0 else np.array([.02, .27, .29]) * (1 + .2 * np.sin(i * 1.7))
            col = np.tile(np.array([tone * .45, tone * 1.0, tone * 1.5, tone * 1.1]), (9, 1)); col[-8:] = [.60, .22, .07]; parts.append((rows, nn, col, sc.grid_tris(9, 4), 10 + layer))
    out = [np.concatenate(z) for z in zip(*[(np.asarray(V), np.asarray(N, float), np.broadcast_to(np.asarray(C, float), np.shape(V)), np.full(len(V), k)) for V, N, C, T, k in parts])]
    o, T = 0, []
    for V, _, _, t, _ in parts: T.append(np.asarray(t) + o); o += len(V)
    out[1] = out[1] / np.linalg.norm(out[1], axis=1, keepdims=True)
    return out + [np.concatenate(T)]


# --------------------------------------------------------------- the flight
KZ = np.array([[-1, 0], [0, 0], [1.75, .25], [2.3, 2.6], [3.4, 20], [5, 62], [8, 150], [11, 236], [12.8, 277], [14, 286.2], [14.6, 287], [30, 287.1]])
KY = np.array([[-1, 34], [0, 34], [1.5, 33.7], [1.95, 34.7], [3.0, 24], [4.4, 4.2], [5.2, 2.0], [6.4, 1.7], [7.4, 5.5], [8.5, 4.6], [9.4, 2.0], [10.3, 5], [12.4, 29], [13.3, 31.2], [14.4, 28.25], [30, 28.2]])
KX = np.array([[-1, 0], [2.5, 0], [4.6, 1.8], [6, -1.6], [7.4, 2.4], [8.6, -2.6], [9.8, .8], [11.5, 0], [30, 0]])
LAND, LIT = 14.35, 15.7
pos = lambda t: np.array([float(cx(sc_p(KZ, t))) + sc_p(KX, t), sc_p(KY, t), sc_p(KZ, t)])


def sc_p(K, t):
    x, y = K[:, 0], K[:, 1]; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x))
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0: a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    i = int(np.clip(np.searchsorted(x, t) - 1, 0, len(h) - 1)); s = (t - x[i]) / h[i]
    return float(((1 + 2 * s) * y[i] + s * h[i] * m[i]) * (1 - s) ** 2 + ((3 - 2 * s) * y[i + 1] - (1 - s) * h[i] * m[i + 1]) * s * s)


def smoothed(f, t, w=.22):
    return sum(f(t + w * q) for q in (-1, -.5, 0, .5, 1)) / 5


def camera(t):
    p = smoothed(pos, t, .12); v = smoothed(lambda q: (pos(q + .08) - pos(q - .08)) / .16, t, .3); fly = ramp(t, 1.8, 2.4) * (1 - ramp(t, 13.2, 14.3))
    v0, v1 = (smoothed(lambda q: (pos(q + .08) - pos(q - .08)) / .16, t + e, .3) for e in (-.18, .18))
    hd = lambda q: np.arctan2(q[0], max(4, q[2])); yaw = hd(v) * fly * .9; roll = np.clip(-(hd(v1) - hd(v0)) / .36 * .62, -.7, .7) * fly
    pitch = np.arctan2(v[1], max(6, np.hypot(v[0], v[2]))) * .62 * fly - .05 * fly
    pitch += (-.62 * ramp(t, .45, 1.15) * (1 - ramp(t, 2.0, 2.8))) + .03 * np.sin(t * .9) * (1 - fly) - .16 * np.exp(-((t - LAND - .1) / .16) ** 2)
    pitch += .16 * ramp(t, 14.7, 15.5); yaw += .16 * np.sin(1.3 * t) * (1 - ramp(t, 0, 1.0))
    sh = fly * .006; yaw += sh * np.sin(23 * t); pitch += sh * np.sin(29 * t + 1); p = p - [0, .28 * np.exp(-((t - LAND - .12) / .18) ** 2), 0]
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    F = np.array([sy * cp, sp, cy * cp]); r = np.array([cy, 0, -sy]); U = np.cross(F, r)
    return p, np.stack([r * cr + U * sr, U * cr - r * sr, F]), fly


def flash(t):
    return sum(a * np.exp(-(t - s) / .09) for s, a in ((2.05, 1.), (2.25, .6), (12.55, 1.), (12.72, .8)) if t >= s)


def sign_level(t):
    s = t - LIT
    if s < 0: return 0.0
    return .15 if (.08 < s < .22 or .30 < s < .52) else .8 + .2 * ramp(s, .5, 1.3)


def wings(t, cam, R, fly, s, spread=1.):
    V0, N0, C0, K, T = s['wing']; out = []
    d2 = ((s['lp'] - cam) ** 2).sum(1); k = 1 / (3 + d2); E = (s['lc'] * k[:, None]).sum(0) * .075; dirn = ((s['lp'] - cam) * (s['lc'].sum(1) * k)[:, None]).sum(0); dirn /= np.linalg.norm(dirn) + 1e-6
    beat = np.sin(2 * np.pi * 1.5 * t) * (.16 * ramp(t, 10.2, 10.8) * (1 - ramp(t, 13.2, 14)) + .05 * fly) + .5 * np.exp(-((t - 13.95) / .28) ** 2)
    for side in (-1, 1):
        V = V0.copy(); N = N0.copy(); f = K >= 10
        out_ = np.clip(V[:, 0], 0, 1); V[f, 1] += (.022 * np.sin(31 * t + V[f, 2] * 14 + out_[f] * 5) * out_[f] * fly) + .30 * beat * out_[f]
        V[f, 0] *= .30 + .70 * fly; V[f, 1] -= (1 - fly) * out_[f] * .42
        V[:, 0] *= side; N[:, 0] *= side
        base = np.array([side * .36, -.29, .20]) * fly + np.array([side * .27, -.50, .16]) * (1 - fly)       # elbow
        ax = np.array([side * .26, .05 + .22 * beat, 1.0]) * fly + np.array([-side * .10, -.42, 1.0]) * (1 - fly); ax /= np.linalg.norm(ax)
        base = base * [spread, 1, 1]; ax = ax * [spread, 1, 1]
        r = np.cross([0, 1, 0], ax); r /= np.linalg.norm(r); M = np.stack([r, np.cross(ax, r), ax]) @ R
        W = V @ M + cam + base @ R; Nw = N @ M; vd = W - cam; vd /= np.linalg.norm(vd, axis=1, keepdims=True)
        flip = np.sign((Nw * vd).sum(1, keepdims=True)); Nw = -Nw * np.where(flip == 0, 1, flip)
        h = dirn - vd; h /= np.linalg.norm(h, axis=1, keepdims=True); gl = np.where(np.isin(K, (2,)), 1.6, .35)[:, None] * np.clip((Nw * h).sum(1, keepdims=True), 0, 1) ** 24
        rim = (1 - np.abs((Nw * vd).sum(1, keepdims=True))) ** 3; L = np.array([.10, .15, .24]) * (.55 + .45 * Nw[:, 1:2]) * (1 + 14 * flash(t)) + E * (.35 + .65 * np.clip(Nw @ dirn, 0, 1))[:, None]
        out.append((W, Nw, C0 * L * 1.05 + gl * E * .7 + rim * np.array([.02, .035, .055]), T, np.full(len(T), MATTE, np.uint8)))
    return out


RD = np.random.default_rng(8).uniform(0, 1, (1500, 3))


def rain(t, cam, R):
    box = np.array([9., 6., 11.]); v = np.array([.8, -10., 0.]); ctr = cam + R[2] * 4.6; rel = v - (pos(t + .02) - pos(t - .02)) / .04
    P = ctr + (RD * box + v * t - ctr + box / 2) % box - box / 2; d = rel * .013; sd = np.cross(d, P - cam); sd /= np.linalg.norm(sd, axis=1, keepdims=True) + 1e-9; sd *= .0016
    V = np.stack([P - sd, P + sd, P + d + sd, P + d - sd], 1).reshape(-1, 3); T = (np.array([[0, 1, 2], [0, 2, 3]])[None] + (np.arange(1500) * 4)[:, None, None]).reshape(-1, 3)
    return [(V, np.zeros_like(V), np.full(V.shape, 1.) * [.20, .25, .33], T, np.full(len(T), MATTE, np.uint8))]


# --------------------------------------------------------------- night shader
@njit(**en.J)
def hsh(a, b, c):
    q = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
    return q - floor(q)


@njit(**en.J)
def sky(dx, dy, dz, NT, fl, t, O):
    h = exp(-max(0.0, dy) * 3.6)
    O[0] = .010 + .070 * h; O[1] = .016 + .062 * h; O[2] = .034 + .092 * h
    if dy > .02:
        c = en.tex(NT, 0, dx / (dy + .25) * .16 + t * .004, dz / (dy + .25) * .16); k = c * c * (1 - h)
        O[0] += k * (.040 + 1.3 * fl); O[1] += k * (.045 + 1.5 * fl); O[2] += k * (.075 + 2.0 * fl)
    O[0] += .10 * fl; O[1] += .12 * fl; O[2] += .17 * fl


@njit(**en.J)
def night(W, C, UV, T, M, S, idb, zb, cam, R, f, jx, jy, w, h, NT, fl, sg, t, mirror, out, depth):
    H = np.zeros(3)
    for y in range(h):
        for x in range(w):
            sx = (x - jx - w * .5) / f; sy = -(y - jy - h * .5) / f
            dx = R[0, 0] * sx + R[1, 0] * sy + R[2, 0]; dy = R[0, 1] * sx + R[1, 1] * sy + R[2, 1]; dz = R[0, 2] * sx + R[1, 2] * sy + R[2, 2]
            ln = sqrt(dx * dx + dy * dy + dz * dz); dx /= ln; dy /= ln; dz /= ln
            sky(dx, -dy if mirror else dy, dz, NT, fl, t, H)
            i = idb[y, x]; depth[y, x] = 1e9
            if i < 0:
                out[y, x, 0] = H[0]; out[y, x, 1] = H[1]; out[y, x, 2] = H[2]; continue
            a, b, c = T[i]; m = M[i]
            ar = (S[b, 0] - S[a, 0]) * (S[c, 1] - S[a, 1]) - (S[c, 0] - S[a, 0]) * (S[b, 1] - S[a, 1])
            w1 = ((x - S[a, 0]) * (S[c, 1] - S[a, 1]) - (S[c, 0] - S[a, 0]) * (y - S[a, 1])) / ar; w2 = ((S[b, 0] - S[a, 0]) * (y - S[a, 1]) - (x - S[a, 0]) * (S[b, 1] - S[a, 1])) / ar
            q = 1 / zb[y, x]; w1 *= S[b, 2] * q; w2 *= S[c, 2] * q; w0 = 1 - w1 - w2; dist = q * ln; depth[y, x] = dist
            r = w0 * C[a, 0] + w1 * C[b, 0] + w2 * C[c, 0]; g = w0 * C[a, 1] + w1 * C[b, 1] + w2 * C[c, 1]; bl = w0 * C[a, 2] + w1 * C[b, 2] + w2 * C[c, 2]
            if m == 0 or m == 5 or m == 7:
                u = w0 * UV[a, 0] + w1 * UV[b, 0] + w2 * UV[c, 0]; v = w0 * UV[a, 1] + w1 * UV[b, 1] + w2 * UV[c, 1]; ident = floor(u / 200); face = floor(u / 40)
            if m == 0:
                sty = hsh(ident, 3.0, 1.0); cw = 1.7 + 1.5 * sty; ch = 2.9 + .7 * hsh(ident, 5.0, 2.0)
                n0 = en.tex(NT, 1, u * .21, v * .21); k = .55 + .8 * n0
                k *= .72 + .28 * min(1.0, abs((v / .32) % 1.0 - .04) * 9) if dist < 45 else .95       # courses of stone
                r *= k; g *= k; bl *= k
                iu = floor(u / cw); iv = floor(v / ch); fu = u / cw - iu; fv = v / ch - iv; x0 = .20 + .08 * sty
                if x0 < fu < 1 - x0 and .22 < fv < .82 and v > ch * .9:
                    p = hsh(iu, iv, face); wu = (fu - x0) / (1 - 2 * x0); wv = (fv - .22) / .60
                    bar = (abs(wu - .5) < .035 or abs(wv - .62) < .025 or wu < .05 or wu > .95 or wv < .04 or wv > .96)
                    if bar:
                        r *= .45; g *= .45; bl *= .45
                    elif p < .34:
                        e = (.30 + 1.1 * hsh(iu, iv, face + .5)) * (.55 + .65 * wv); hue = hsh(iu, iv, face + .25)
                        if hsh(iu, iv, face + .7) < .4 and wu > .5: e *= .30                                  # half-drawn curtain
                        if hue < .74: r = 1.05 * e; g = .56 * e; bl = .20 * e
                        elif hue < .9: r = .55 * e; g = .75 * e; bl = .85 * e
                        else: r = .85 * e; g = .25 * e; bl = .40 * e
                    else:
                        r = r * .25 + H[0] * .30; g = g * .25 + H[1] * .32; bl = bl * .25 + H[2] * .34
                elif x0 - .05 < fu < 1.05 - x0 and .16 < fv < .22 and v > ch * .9:
                    r *= 1.7; g *= 1.7; bl *= 1.7
            elif m == 5:                                    # invented glyphs: random strokes on a grid
                fu = u % 40; edge = fu < .09 or fu > 1.41 or v < .09
                iv = floor(v / 1.25); gu = floor((fu - .25) / .20); gv = floor((v / 1.25 - iv) * 6); on = 0.0
                if .25 < fu < 1.25 and gv > 0 and hsh(gu if gu < 3 else 4 - gu, gv, ident + iv * 7) < .52: on = 1.0
                fk = 1.0 if hsh(ident, floor(t * 14), 1.0) > .06 or hsh(ident, 9.0, 9.0) > .25 else .25
                k = 2.4 * fk if (edge or on > 0) else .07; r *= k; g *= k; bl *= k
                if on > 0: r += .5 * fk; g += .5 * fk; bl += .5 * fk
            elif m == 7:                                    # shop window: panes, shelves and goods in silhouette
                fu = (u % 40) / 1.25; iu = floor(fu); fu -= iu; sh = v / .72; iv = floor(sh); sv = sh - iv
                k = .75 + .45 * (v / 2.2) - .5 * (fu - .5) ** 2
                if fu < .05 or fu > .95 or v > 2.10 or v < .08: k = .06
                elif iv < 2:
                    gx = floor(fu * 7); hh = .25 + .55 * hsh(gx + iu * 7, iv, ident)
                    if sv < .07: k *= .22
                    elif sv < hh and hsh(gx + iu * 7, iv, ident + 3) < .7: k *= .25 + .3 * hsh(gx, iu, ident + iv)
                r *= k; g *= k; bl *= k
            elif m == 6:
                k = .02 + 1.5 * sg; r *= k; g *= k; bl *= k
            k = exp(-max(0.0, dist - 2) * .0068); r = r * k + H[0] * (1 - k); g = g * k + H[1] * (1 - k); bl = bl * k + H[2] * (1 - k)
            out[y, x, 0] = r; out[y, x, 1] = g; out[y, x, 2] = bl


@njit(**en.J)
def water(D, depth, Rf, cam, R, f, jx, jy, w, h, NT, fl, t, seed, acc):
    """Where a ray meets y=0 first, show the mirrored picture, bent by ripples and rain rings."""
    np.random.seed(seed); H = np.zeros(3)
    for y in range(h):
        for x in range(w):
            sx = (x - jx - w * .5) / f; sy = -(y - jy - h * .5) / f
            dx = R[0, 0] * sx + R[1, 0] * sy + R[2, 0]; dy = R[0, 1] * sx + R[1, 1] * sy + R[2, 1]; dz = R[0, 2] * sx + R[1, 2] * sy + R[2, 2]
            ln = sqrt(dx * dx + dy * dy + dz * dz); dx /= ln; dy /= ln; dz /= ln
            tw = -cam[1] / dy if dy < -1e-4 else 1e9
            if tw < depth[y, x] and tw < 900:
                X = cam[0] + dx * tw; Z = cam[2] + dz * tw; e = .0035
                a0 = en.tex(NT, 0, X * .10 + t * .012, Z * .10 - t * .02); nx = (en.tex(NT, 0, X * .10 + t * .012 + e, Z * .10 - t * .02) - a0) * 1.5; nz = (en.tex(NT, 0, X * .10 + t * .012, Z * .10 - t * .02 + e) - a0) * 1.5
                a0 = en.tex(NT, 0, X * .41 - t * .05, Z * .37 + t * .04); nx += (en.tex(NT, 0, X * .41 - t * .05 + e, Z * .37 + t * .04) - a0) * 1.1; nz += (en.tex(NT, 0, X * .41 - t * .05, Z * .37 + t * .04 + e) - a0) * 1.1
                if tw < 22:                                 # rings where drops land
                    for o in range(2):
                        cu = X * 1.6 + o * .5; cv = Z * 1.6 + o * .37; iu = floor(cu); iv = floor(cv); ph = t * 1.7 + hsh(iu, iv, o + 1.0); n = floor(ph); ph -= n
                        qx = cu - iu - .3 - .4 * hsh(iu, iv, n); qz = cv - iv - .3 - .4 * hsh(iv, iu, n); d = sqrt(qx * qx + qz * qz) + 1e-5; k = exp(-((d - ph * .30) / .028) ** 2) * (1 - ph) * .34 * sin((d - ph * .30) * 90)
                        nx += qx / d * k; nz += qz / d * k
                k = min(1.0, 6 / tw + .22); nx *= k; nz *= k
                jz = (np.random.random() - .5) * .030
                # bend the reflected ray and find where it falls in the mirrored picture
                ex = dx - 2 * dy * nx * .40; ey = dy + abs(dy) * 0 + (nz * .55 + jz) * .9; ez = dz
                vz = ex * R[2, 0] + ey * R[2, 1] + ez * R[2, 2]
                u = w * .5 + f * (ex * R[0, 0] + ey * R[0, 1] + ez * R[0, 2]) / max(.05, vz) + jx; v = h * .5 - f * (ex * R[1, 0] + ey * R[1, 1] + ez * R[1, 2]) / max(.05, vz) + jy
                iu = min(w - 1, max(0, int(u + .5))); iv = min(h - 1, max(0, int(v + .5)))
                fr = .10 + .82 * (1 - min(1.0, -dy)) ** 3
                sky(dx, .1, dz, NT, fl, t, H); k = exp(-max(0.0, tw - 2) * .0068)
                for c in range(3):
                    base = (.004, .013, .017)[c]
                    acc[y, x, c] += (base + Rf[iv, iu, c] * fr) * k + H[c] * (1 - k)
            else:
                for c in range(3): acc[y, x, c] += D[y, x, c]


class Renderer:
    def __init__(self, s, w, h, ns):
        self.s, self.w, self.h, self.ns = s, w, h, ns; nv = len(s['city'][0]) + 60000; nt = len(s['city'][5]) + 60000
        self.W, self.N, self.C, self.S = (np.empty((nv, 3), np.float32) for _ in range(4)); self.UV = np.zeros((nv, 2), np.float32); self.T = np.empty((nt, 3), np.int32); self.M = np.empty(nt, np.uint8)
        self.zb = np.empty((h, w), np.float32); self.idb = np.empty((h, w), np.int32); self.D, self.R = (np.empty((h, w, 3), np.float32) for _ in range(2)); self.dep = np.empty((h, w), np.float32); self.noise = en.make_noise()

    def push(self, parts, nv, nt):
        for V, N, C, T, M in parts:
            n, k = len(V), len(T); self.W[nv:nv + n] = V; self.C[nv:nv + n] = C; self.T[nt:nt + k] = T + nv; self.M[nt:nt + k] = M; nv += n; nt += k
        return nv, nt

    def frame(self, i):
        s, w, h, ns = self.s, self.w, self.h, self.ns; t0 = i / FPS; cam, _, _ = camera(t0)
        c0 = int(np.clip((cam[2] - 14 - sc.Z0) // sc.CHUNK, 0, sc.NCH - 1)); img = np.zeros((h, w, 3), np.float32); g = (self.W, self.N, self.C, self.UV, self.T, self.M)
        nv, nt = en.gather(s['city'], c0, sc.NCH, *g, 0, 0, t0, 0., 0.); tall = h > w      # vertical video: narrower lens, arms pulled in so they stay in frame
        f = w * .5 / np.tan(np.radians((33 if tall else 46) + 4 * ramp(t0, 2, 4) - 8 * ramp(t0, 13, 16)))
        for k in range(ns):
            t = t0 + ((k + .5) / ns - .5) * .5 / FPS; cam, R, fly = camera(t); fl = flash(t); sg = sign_level(t); j = (k * .7548777 % 1 - .5, k * .5698403 % 1 - .5)
            self.W[:nv, 1] *= -1
            en.raster(self.W, self.T, nv, nt, cam, R, f, *j, 0., 0., 10., w, h, self.S, self.zb, self.idb)
            night(self.W, self.C, self.UV, self.T, self.M, self.S, self.idb, self.zb, cam, R, f, *j, w, h, self.noise, fl, sg, t, True, self.R, self.dep)
            self.W[:nv, 1] *= -1
            v, q = self.push(wings(t, cam, R, fly, s, .60 if tall else 1.) + rain(t, cam, R), nv, nt)
            en.raster(self.W, self.T, v, q, cam, R, f, *j, 0., 0., 10., w, h, self.S, self.zb, self.idb)
            night(self.W, self.C, self.UV, self.T, self.M, self.S, self.idb, self.zb, cam, R, f, *j, w, h, self.noise, fl, sg, t, False, self.D, self.dep)
            water(self.D, self.dep, self.R, cam, R, f, *j, w, h, self.noise, fl, t, i * 97 + k, img)
        fade = ramp(t0, -.05, .7) * (1 - ramp(t0, DUR - .8, DUR - .05))
        return en.develop(img / ns, 1.9, i, fade)



# --------------------------------------------------------------- sound
def write_sound(path):
    from sound_kit import SR, noise, env, reverb, save
    r = np.random.default_rng(6); n = int(DUR * SR); t = np.arange(n) / SR; mix = np.zeros((n, 2)); send = np.zeros(n); ts = np.linspace(0, DUR, 500); curve = lambda f: np.interp(t, ts, [f(q) for q in ts])

    def put(x, at, vol=1., pan=0., rev=0.):
        i = int(at * SR)
        if i >= n or i < 0: return
        x = x[:n - i] * vol; a = (pan + 1) * np.pi / 4; mix[i:i + len(x), 0] += x * np.cos(a); mix[i:i + len(x), 1] += x * np.sin(a); send[i:i + len(x)] += x * rev
    sp = curve(lambda q: np.linalg.norm(pos(q + .03) - pos(q - .03)) / .06 / 30); y = curve(lambda q: pos(q)[1]); fly = curve(lambda q: camera(q)[2]); br = curve(lambda q: sum(np.exp(-((pos(q)[2] - b) / 4) ** 2) for b in BRIDGES))
    for c in (0, 1):
        mix[:, c] += noise(DUR, 1800, 9000) * .050 + noise(DUR, 300, 1200) * .030
        mix[:, c] += noise(DUR, 200, 1700) * .20 * np.clip(sp, 0, 1.3) ** 1.6 * fly * (1 + .25 * np.sin(2.3 * t + c)); mix[:, c] += noise(DUR, 60, 320) * .28 * np.clip(sp, 0, 1.3) * fly
        mix[:, c] += noise(DUR, 700, 6000) * .16 * np.exp(-np.clip(y - 1.2, 0, 99) / 1.6); mix[:, c] += noise(DUR, 120, 700) * .30 * br
    for _ in range(170): q = np.arange(int(.03 * SR)) / SR; put(np.sin(2 * np.pi * r.uniform(1400, 4200) * q) * env(len(q), .0005, .006), r.uniform(0, DUR), r.uniform(.01, .05), r.uniform(-1, 1), .3)
    for a, v in ((2.35, .34), (12.9, .42)): x = noise(4., 25, 170); q = np.arange(len(x)) / SR; put(x * np.minimum(1, q / .05) * np.exp(-q / 1.1) * (1 + .5 * np.sin(9 * q) * np.sin(5.3 * q)), a, v, 0, .3)
    for a, v in ((1.95, .5), (10.75, .22), (11.42, .22), (12.08, .22), (12.75, .2), (13.8, .5)): x = noise(.5, 120, 1300); put(x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2, a - .15, v)
    q = np.arange(int(.5 * SR)) / SR; put(np.sin(2 * np.pi * (58 * q - 2 * np.exp(-q * 25))) * env(len(q), .002, .11), LAND, .55); put(noise(.3, 800, 5000)[:len(q)] * env(int(.3 * SR), .001, .04), LAND, .2)
    for d in (0, .22, .52): q = np.arange(int(.1 * SR)) / SR; put(noise(.1, 1500, 9000) * env(len(q), .0005, .006), LIT + d, .22, 0, .5)
    mix += (sum(np.sin(2 * np.pi * 100 * h * t) / h ** 1.3 for h in (1, 2, 3, 5)) * curve(sign_level) * .010)[:, None]
    note = lambda s: 146.83 * 2 ** (s / 12)

    def tone(s, d, bright, a=.01):
        q = np.arange(int(d * SR)) / SR; return sum(np.sin(2 * np.pi * note(s) * h * q * (1 + .002 * np.sin(5 * q) / h)) / h ** bright for h in range(1, 8)) * np.minimum(1, q / a) * np.clip((d - q) / (d * .4), 0, 1)
    for a, ch in ((0, (-12, 0, 7)), (3.2, (-12, 0, 3, 7)), (5.8, (-16, -4, 3, 8)), (8.4, (-14, -2, 5, 10)), (11., (-17, -5, 2, 7)), (13.4, (-12, 0, 7, 14)), (15.9, (-9, 3, 7, 10, 14))):
        for j, s in enumerate(ch):
            for e in (-.07, .07): put(tone(s + e, 3.6, 1.7, .5), a, .020 if a < 15 else .030, np.sign(e) * .6, .5)
    b = .325                                                # pulse while flying
    for i in range(int((13.3 - 3.0) / b)):
        a = 3.0 + i * b; root = (-12, -16, -14, -17)[min(3, int((a - 3) // 2.6))]
        put(tone(root + (0, 0, 12, 0, 7, 0, 12, 3)[i % 8], .28, 1.1), a, .055, .3 * (-1) ** i, .15)
        if i % 2 == 0: q = np.arange(int(.35 * SR)) / SR; put(np.sin(2 * np.pi * (46 * q - 5 * np.exp(-q * 32))) * env(len(q), .002, .1), a, .30)
        if i % 4 == 2: put(noise(.16, 1000, 7000) * env(int(.16 * SR), .001, .045), a, .10, 0, .5)
    for j, s in enumerate((3, 10, 14, 15, 22)): put(tone(s, 1.6, 2.0) * np.exp(-np.arange(int(1.6 * SR)) / SR * 2.2), LIT + .52 + j * .13, .07, -.4 + .2 * j, .9)
    save(path, mix, reverb(send, n), t, DUR)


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
    WORLD = build(); d = os.path.join(OUT, 'heron_still' if a.still is not None else f'heron_{w}x{h}_{ns}'); os.makedirs(d, exist_ok=True)
    jobs = [(round(q * FPS), os.path.join(d, f'{q:05.2f}.png')) for q in a.still] if a.still is not None else [(i, os.path.join(d, f'{i:04d}.png')) for i in range(int(DUR * FPS))]
    if a.still is not None:
        for _, q in jobs:
            if os.path.exists(q): os.remove(q)
    t0 = time.time()
    with ProcessPoolExecutor(a.workers, mp.get_context('fork'), _init, (w, h, ns)) as ex:
        for n, i in enumerate(ex.map(_job, jobs), 1):
            if n % 24 == 0 or n == len(jobs): e = time.time() - t0; print(f'{n}/{len(jobs)} frames, {e:.0f}s elapsed, about {e / n * (len(jobs) - n):.0f}s left', flush=True)
    if a.still is None:
        wav = os.path.join(OUT, 'heron.wav'); write_sound(wav); mp4 = os.path.join(OUT, 'night_heron' + ('_vertical' if h > w else '') + ('_draft' if a.draft else '') + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], check=True); print(mp4)
