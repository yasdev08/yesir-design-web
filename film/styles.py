"""Lampkeeper in other looks, with extra animation (birds, embers, blown paper, speed lines).

  python styles.py toon --size 3840x2160 --samples 4       inked, cel-shaded
  python styles.py ink   --size 1920x1080                  black and white, only lamplight in colour
  python styles.py neon  --size 1920x1080                  glowing outlines
  add --still 5 8 to test single frames, or --draft for a quick small film
"""
import argparse, os, subprocess, time
from concurrent.futures import ProcessPoolExecutor
from math import floor, sqrt
import multiprocessing as mp
import numpy as np
from numba import njit
from PIL import Image
import scene as sc
import engine as en
import guardian as g

FPS, DUR, ramp = g.FPS, g.DUR, g.ramp


# ----------------------------------------------------------- extra animation
R0 = np.random.default_rng(77)
FLOCKS = []
for i, (a, b, y) in enumerate(g.ROOFS[1:-1]):
    zf = a + (b - a) * .62; k = 16; x = float(g.pathx(zf))
    FLOCKS.append(dict(t=g.time_of(zf - 8.5), p=np.stack([x + R0.uniform(-2.6, 2.6, k), np.full(k, y + .02), zf + R0.uniform(-1.8, 1.8, k)], -1), d=R0.uniform(0, .45, k),
                       v=np.stack([R0.normal(0, 1, k) * 2.6 + np.sign(R0.normal(size=k)) * 2.4, R0.uniform(2.6, 5.0, k), R0.uniform(3.5, 8.5, k)], -1), f=R0.uniform(7, 10, k)))
BV, BN, BT = sc.ellipsoid([0, 0, 0], [.055, .055, .135], 6)
HV, HN, HT = sc.ellipsoid([0, .055, .125], [.034, .036, .042], 5)
EM = R0.uniform(0, 1, (420, 5)); PA = R0.uniform(0, 1, (46, 8))


def birds(t, cam):
    out = []
    for F in FLOCKS:
        if abs(F['p'][0, 2] - cam[2]) > 45 and t < F['t']: continue
        if t > F['t'] + 5: continue
        for k in range(len(F['p'])):
            s = t - F['t'] - F['d'][k]; fly = s > 0; p = F['p'][k] + [0, .10, 0]; yaw = k * 1.7
            if np.linalg.norm(p + (F['v'][k] * s * [min(1, s * 1.5), 1, min(1, s * 1.2)] if fly else 0) - cam) < 1.9: continue
            if fly: v = F['v'][k]; p = p + v * s * [min(1, s * 1.5), 1, min(1, s * 1.2)] + [0, -.25 * s * s, 0]; yaw = np.arctan2(v[0], v[2]); flap = np.sin(2 * np.pi * F['f'][k] * s)
            else: p = p + [0, .012 * abs(np.sin(6 * t + k)), 0]; flap = 0
            c, n = np.cos(yaw), np.sin(yaw); M = np.array([[c, 0, -n], [0, 1, 0], [n, 0, c]]); tone = np.array([.26, .28, .33]) * (.7 + .5 * (k % 3) / 2)
            out.append((BV @ M + p, BN @ M, np.tile(tone, (len(BV), 1)), BT, np.full(len(BT), 9, np.uint8))); out.append((HV @ M + p, HN @ M, np.tile(tone * .7, (len(HV), 1)), HT, np.full(len(HT), 9, np.uint8)))
            if fly:
                for sd in (-1, 1):
                    a = .9 * flap; q = np.array([[0, .03, .09], [0, .03, -.07], [sd * .17 * np.cos(a), .03 + .17 * np.sin(a), .08], [sd * .17 * np.cos(a), .03 + .17 * np.sin(a), -.08], [sd * .36 * np.cos(a * .7), .03 + .33 * np.sin(a * 1.15), -.06]])
                    out.append((q @ M + p, np.tile([0, 1., 0], (5, 1)), np.tile(tone * 1.5, (5, 1)), np.array([[0, 1, 2], [1, 3, 2], [2, 3, 4]]), np.full(3, g.CLOTH, np.uint8)))
    return out


def embers(t, cam, R, LP):
    """Sparks left hanging in the air behind the lantern, plus a burst when the great lamp catches."""
    n = len(EM); life = .5 + 1.1 * EM[:, 0]; age = (t * 1.0 + EM[:, 1] * 7) % life; e = t - age; z0 = np.array([g.zed(q) for q in np.linspace(t - 1.7, t, 18)]); zz = np.interp(e, np.linspace(t - 1.7, t, 18), z0); dz = zz - g.zed(t)
    P = LP + np.stack([.10 * (EM[:, 2] - .5) + .55 * age * np.sin(3 * e + 40 * EM[:, 3]), .05 + age * (.10 + 1.1 * EM[:, 4]), dz + .2 * age * np.cos(4 * e + 7 * EM[:, 2])], -1); on = (e > 2.2) & (t < g.TURN) & (np.arange(n) < 200) & (dz + .74 > .35)
    if t > g.FIRE:
        s = t - g.FIRE; m = np.arange(n) >= 200; a = EM[:, 1] * 6.28; sp = 1 + 3.5 * EM[:, 0]; w = 1 - np.exp(-1.6 * s); Q = np.array([0, g.ROOFS[-1][2] + 2.2, g.LAMP_Z]) + np.stack([np.cos(a) * sp * w, (1.2 + 3 * EM[:, 4]) * w + .35 * s, np.sin(a) * sp * w], -1); P[m] = Q[m]; on = on | (m & (s < 2.0 + 4 * EM[:, 3])); age = np.where(m, s * .22, age)
    P = P[on]; r = (.0035 + .004 * EM[on, 3:4]) * np.clip(1.15 - age[on, None] / life[on, None], .15, 1) * (1 + 1.2 * (np.arange(n)[on, None] >= 200)); k = len(P)
    if not k: return []
    V = np.stack([P + r * R[1], P + r * R[0], P - r * R[1], P - r * R[0]], 1).reshape(-1, 3); T = (np.array([[0, 1, 2], [0, 2, 3]])[None] + (np.arange(k) * 4)[:, None, None]).reshape(-1, 3); return [(V, np.zeros_like(V), np.tile([5.5, 2.3, .5], (len(V), 1)), T, np.full(len(T), g.GLOW, np.uint8))]


def papers(t, cam):
    box = np.array([9., 4., 14.]); ctr = cam + [0, .6, 4]; P = ctr + (PA[:, :3] * box + np.array([-1.6, .15, -2.2]) * t + np.stack([.3 * np.sin(2 * t + 9 * PA[:, 3]), .35 * np.sin(2.7 * t + 9 * PA[:, 4]), 0 * PA[:, 0]], -1) - ctr + box / 2) % box - box / 2
    P = P[np.linalg.norm(P - cam, axis=1) > 1.1]; k = len(P); a = PA[:k]; u = np.linspace(-1, 1, 4); base = np.stack([np.repeat(u, 2) * .10, np.repeat(.03 * u * u, 2), np.tile([-.07, .07], 4)], -1); V, N = sc.place(base, np.tile([0, 1., 0], (8, 1)), P, sc.rot(3 * t * (a[:, 5] - .3) + 9 * a[:, 6], 4 * t * (a[:, 6] - .4) + 5 * a[:, 5], 5 * t * (a[:, 7] - .5)), np.ones(k)); T = (sc.grid_tris(4, 2)[None] + (np.arange(k) * 8)[:, None, None]).reshape(-1, 3)
    return [(V.reshape(-1, 3), N.reshape(-1, 3), np.tile([.55, .52, .44], (k * 8, 1)), T, np.full(len(T), g.CLOTH, np.uint8))]


# ------------------------------------------------------------- line drawing
@njit(**en.J)
def outline(idb, zb, W, T, M, w, h, r, E):
    """Adds 1 where depth, facing or material changes sharply; averaging the samples smooths the line."""
    def_n = np.empty((3, 3))
    for y in range(r, h - r):
        for x in range(r, w - r):
            i = idb[y, x]; a = idb[y, x + r]; b = idb[y + r, x]
            if i == a and i == b: continue
            if (i >= 0 and (M[i] == 4 or M[i] == 6)) or (a >= 0 and (M[a] == 4 or M[a] == 6)) or (b >= 0 and (M[b] == 4 or M[b] == 6)): continue      # nothing that glows gets an ink line
            if i < 0 or a < 0 or b < 0:
                q = max(zb[y, x], zb[y, x + r], zb[y + r, x]); E[y, x] += min(1.0, .35 + q * 12); continue
            e = 0.0; z = zb[y, x]
            for k, j in enumerate((a, b)):
                z1 = zb[y, x + r] if k == 0 else zb[y + r, x]; z0 = zb[y, x - r] if k == 0 else zb[y - r, x]
                if abs(z1 + z0 - 2 * z) > .055 * z: e = 1.0
            if M[i] != M[a] or M[i] != M[b]: e = max(e, .8)
            if e < 1:
                for k, j in enumerate((i, a, b)):
                    p, q, s = T[j]; ux, uy, uz = W[q, 0] - W[p, 0], W[q, 1] - W[p, 1], W[q, 2] - W[p, 2]; vx, vy, vz = W[s, 0] - W[p, 0], W[s, 1] - W[p, 1], W[s, 2] - W[p, 2]; nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx; l = 1 / sqrt(nx * nx + ny * ny + nz * nz + 1e-20); def_n[k, 0] = nx * l; def_n[k, 1] = ny * l; def_n[k, 2] = nz * l
                for k in (1, 2):
                    if abs(def_n[0, 0] * def_n[k, 0] + def_n[0, 1] * def_n[k, 1] + def_n[0, 2] * def_n[k, 2]) < .70: e = max(e, .75)
            E[y, x] += e * min(1.0, .15 + z * 14)


@njit(**en.J)
def flatten(I, r):
    """Kuwahara filter from summed tables: flat patches of paint, crisp borders, any radius at the same cost."""
    h, w, _ = I.shape; A = np.zeros((h + 1, w + 1, 4))
    for y in range(h):
        s0 = s1 = s2 = s3 = 0.0
        for x in range(w):
            a, b, c = I[y, x, 0], I[y, x, 1], I[y, x, 2]; l = a + b + c; s0 += a; s1 += b; s2 += c; s3 += l * l; A[y + 1, x + 1, 0] = A[y, x + 1, 0] + s0; A[y + 1, x + 1, 1] = A[y, x + 1, 1] + s1; A[y + 1, x + 1, 2] = A[y, x + 1, 2] + s2; A[y + 1, x + 1, 3] = A[y, x + 1, 3] + s3
    O = np.empty_like(I)
    for y in range(h):
        for x in range(w):
            best = 1e18
            for q in range(4):
                x0 = max(0, x - r if q & 1 else x); x1 = min(w, (x if q & 1 else x + r) + 1); y0 = max(0, y - r if q & 2 else y); y1 = min(h, (y if q & 2 else y + r) + 1); n = 1.0 / ((x1 - x0) * (y1 - y0)); a = (A[y1, x1, 0] - A[y0, x1, 0] - A[y1, x0, 0] + A[y0, x0, 0]) * n; b = (A[y1, x1, 1] - A[y0, x1, 1] - A[y1, x0, 1] + A[y0, x0, 1]) * n; c = (A[y1, x1, 2] - A[y0, x1, 2] - A[y1, x0, 2] + A[y0, x0, 2]) * n; v = (A[y1, x1, 3] - A[y0, x1, 3] - A[y1, x0, 3] + A[y0, x0, 3]) * n - (a + b + c) ** 2
                if v < best: best = v; O[y, x, 0] = a; O[y, x, 1] = b; O[y, x, 2] = c
    return O


def bands(l, edges, levels, soft):
    o = np.full_like(l, levels[0])
    for e, a, b in zip(edges, levels, levels[1:]): o += (b - a) * np.clip((l - e) / soft + .5, 0, 1)
    return o


def speed_lines(h, w, i, amount):
    if amount < .02: return 0.
    r = np.random.default_rng(i // 2); y, x = np.mgrid[0:h, 0:w].astype(np.float32); x = (x - w * .5) / h; y = (y - h * .46) / h; a = np.arctan2(y, x) / (2 * np.pi) + .5; d = np.hypot(x * .72, y); n = 220; v = r.uniform(0, 1, n).astype(np.float32); s = r.uniform(.40, .75, n).astype(np.float32); k = (a * n).astype(int) % n; f = np.abs((a * n) % 1 - .5) * 2
    return ((v[k] > .74) * np.clip((d - s[k]) * 5, 0, 1) * np.clip((.55 - f) * 4, 0, 1) * amount)[..., None]


def finish(style, img, E, i, t, fade):
    h, w = img.shape[:2]; warm_src = np.clip((img[..., :1] - img[..., 2:]) / (img.max(-1, keepdims=True) + .02), 0, 1); run = min(1, (g.zed(t + .05) - g.zed(t - .05)) / .9); air = g.floor_y(t)[1]; dash = run * (.30 + .60 * np.sin(np.pi * air) * (air > 0)) * (1 - ramp(t, 13.8, 14.4)); E = E[..., None]
    x = img * 1.75; x = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)
    if style == 'toon':
        x = flatten(x.astype(np.float32), max(2, h // 240)); l = x @ np.array([.3, .59, .11], np.float32); q = bands(l, (.13, .27, .42, .60, .80), (.06, .19, .34, .52, .74, 1.0), .035)
        c = x / (l[..., None] + .03); c = 1 + (c - 1) * 1.75; warm = np.clip((x[..., :1] - x[..., 2:]) * 3.2, 0, 1); q = q[..., None]
        cool = np.array([.10, .06, .30]) * (1 - q) ** 2 * .55 + np.array([.02, .16, .20]) * q * (1 - q); o = np.clip(q * c, 0, 1.2) * (1 - .30 * (1 - warm)) + q * np.array([.62, .92, 1.18]) * .30 * (1 - warm) + cool * (1 - .7 * warm) + warm * q * np.array([.12, .03, -.06])
        o = o * (1 - .93 * np.clip(E * 1.25, 0, 1)) + np.array([.030, .015, .070]) * np.clip(E * 1.25, 0, 1); o = o + speed_lines(h, w, i, dash) * np.array([.75, .90, 1.0]) * .65; b = np.clip(o - .70, 0, 1).astype(np.float32); o = o + .55 * en.up(en.blur(en.half(en.half(en.half(b))), 3.2 * h / 720), h, w)
    elif style == 'ink':
        l = flatten(x.astype(np.float32), max(2, h // 300)) @ np.array([.3, .59, .11], np.float32); y_, x_ = np.mgrid[0:h, 0:w]; p = h / 150; u, v = (x_ + y_) / p * np.pi * .7071, (x_ - y_) / p * np.pi * .7071; dot = (.5 + .25 * (np.cos(u) + np.cos(v))); aa = p * .30
        m = np.clip((l * 1.55 - .10 - dot * .80) * aa + .5, 0, 1); m = np.maximum(m, np.clip((l - .60) * 14, 0, 1)) * np.clip((l - .13) * 14, 0, 1); paper = np.array([.95, .93, .87]); ink = np.array([.035, .035, .045]); line = np.clip(E * 1.4, 0, 1); rim = line * np.clip((.20 - l[..., None]) * 9, 0, 1); o = ink + (paper - ink) * m[..., None]; o = o * (1 - line) + (ink * (1 - rim) + paper * .75 * rim) * line
        a = np.clip((warm_src - .42) * 4, 0, 1) * np.clip((l[..., None] - .14) * 5, 0, 1); a = en.blur(a.astype(np.float32), max(.7, h / 700)); amber = np.array([1.0, .66, .16]) * (.30 + .95 * l[..., None]); o = o * (1 - a) + amber * a * (1 - .8 * line * (1 - rim)); s = speed_lines(h, w, i, dash); o = o * (1 - s) + paper * s
    else:
        e = np.clip(E * 1.5, 0, 1); l = x.mean(-1, keepdims=True); yy = np.linspace(0, 1, h)[:, None, None]; col = np.array([.10, .75, 1.0]) * (1 - yy) + np.array([1.0, .16, .62]) * yy; warm = np.clip((warm_src - .35) * 3, 0, 1) * np.clip(l * 3, 0, 1); col = col * (1 - warm) + np.array([1.0, .62, .14]) * warm
        o = x * np.array([.16, .12, .34]) * (1 - warm) + x * warm * np.array([.9, .55, .30]) + e * col * 1.15 + np.clip((l - .62) * 3.5, 0, 1) * ramp(t, g.LIT, g.LIT + .5) * g.title(t) * np.array([1.0, .86, .62]) + speed_lines(h, w, i, dash) * col * .8; b = en.half(en.half(o.astype(np.float32))); o = o + .55 * en.up(en.blur(b, 1.4 * h / 720), h, w) + .50 * en.up(en.blur(en.half(en.half(b)), 2.4 * h / 720), h, w)
    return (np.clip(o * fade, 0, 1) * 255 + .5).astype(np.uint8)


class Styled(g.Renderer):
    def __init__(self, s, w, h, ns, style):
        super().__init__(s, w, h, ns); self.style = style
        nv, nt = len(s['town'][0]) + 90000, len(s['town'][5]) + 110000          # room for the birds, embers and paper
        self.W, self.N, self.C, self.S = (np.empty((nv, 3), np.float32) for _ in range(4)); self.UV = np.zeros((nv, 2), np.float32); self.T = np.empty((nt, 3), np.int32); self.M = np.empty(nt, np.uint8)

    def lens(self, t, tall): return (30 if tall else 46) - (0 if tall else 14) * ramp(t, g.TURN + .6, g.TURN + 4) - 14 * tall * ramp(t, g.BACK + .5, g.LIT + .5)       # half the view, in degrees

    def frame(self, i, at=None):                                # 'at' shows another moment of the film at frame i
        s, w, h, ns = self.s, self.w, self.h, self.ns; t0 = i / FPS if at is None else at; tall = h > w; img = np.zeros((h, w, 3), np.float32); E = np.zeros((h, w), np.float32); nv0, nt0 = en.gather(s['town'], 0, sc.NCH, self.W, self.N, self.C, self.UV, self.T, self.M, 0, 0, t0, .8, 0.); f = w * .5 / np.tan(np.radians(self.lens(t0, tall)))
        for k in range(ns):
            t = t0 + ((k + .5) / ns - .5) * .0 / FPS; cam, R, yaw = g.camera(t); parts, LP = g.body(t, cam, R, yaw, s, tall); parts = parts + birds(t, cam) + embers(t, cam, R, LP) + papers(t, cam); nv, nt = nv0, nt0          # short shutter: crisp drawings
            for V, N, C, T, m in parts: n, q = len(V), len(T); self.W[nv:nv + n] = V; self.N[nv:nv + n] = N; self.C[nv:nv + n] = C; self.UV[nv:nv + n] = 0; self.T[nt:nt + q] = T + nv; self.M[nt:nt + q] = m; nv += n; nt += q
            j = ((k + .5) / ns - .5, (k * .5698403 + .3) % 1 - .5); en.raster(self.W, self.T, nv, nt, cam, R, f, *j, 0., 0., 10., w, h, self.S, self.zb, self.idb); outline(self.idb, self.zb, self.W, self.T, self.M, w, h, max(1, round(h / 620)), E); FP = np.array([0, g.ROOFS[-1][2] + 2.25, g.LAMP_Z])
            g.shade(self.W, self.N, self.C, self.UV, self.T, self.M, self.S, self.idb, self.zb, cam, R, f, *j, w, h, g.M, s['ax'], s['D'], self.noise, LP, 1.5 * (1 + .07 * np.sin(17 * t)), FP, g.fire(t), g.title(t), t, i * 97 + k, img)
        return finish(self.style, img / ns, E / ns, i, t0, ramp(t0, -.05, .7) * (1 - ramp(t0, DUR - .9, DUR - .05)))


_r = None


def _init(*a):
    global _r; _r = Styled(WORLD, *a)


def _job(a):
    i, p = a
    if not os.path.exists(p): Image.fromarray(_r.frame(i)).save(p + '.tmp', 'PNG', compress_level=1); os.replace(p + '.tmp', p)
    return i


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('style', choices=['toon', 'ink', 'neon']); p.add_argument('--still', nargs='*', type=float); p.add_argument('--draft', action='store_true'); p.add_argument('--size', default='1920x1080'); p.add_argument('--samples', type=int, default=6); p.add_argument('--workers', type=int, default=os.cpu_count())
    a = p.parse_args(); w, h = map(int, a.size.split('x')); ns = a.samples
    if a.draft: w, h, ns = (360, 640, 3) if h > w else (640, 360, 3)
    WORLD = g.build(); d = os.path.join(g.OUT, f'{a.style}_still' if a.still is not None else f'{a.style}_{w}x{h}_{ns}'); os.makedirs(d, exist_ok=True); jobs = [(round(q * FPS), os.path.join(d, f'{q:05.2f}.png')) for q in a.still] if a.still is not None else [(i, os.path.join(d, f'{i:04d}.png')) for i in range(int(DUR * FPS))]
    if a.still is not None:
        for _, q in jobs:
            if os.path.exists(q): os.remove(q)
    t0 = time.time()
    with ProcessPoolExecutor(a.workers, mp.get_context('fork'), _init, (w, h, ns, a.style)) as ex:
        for n, i in enumerate(ex.map(_job, jobs), 1):
            if n % 24 == 0 or n == len(jobs): e = time.time() - t0; print(f'{n}/{len(jobs)} frames, {e:.0f}s elapsed, about {e / n * (len(jobs) - n):.0f}s left', flush=True)
    if a.still is None:
        wav = os.path.join(g.OUT, f'{a.style}.wav'); g.write_sound(wav); mp4 = os.path.join(g.OUT, f'lampkeeper_{a.style}' + ('_4k' if max(w, h) >= 3840 else '') + ('_vertical' if h > w else '') + ('_draft' if a.draft else '') + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '21' if max(w, h) >= 3840 else '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], check=True); print(mp4)
