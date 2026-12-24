"""Squirrel run: a first-person short rendered from code.

  python film.py --still 5.0          one frame, to check a look
  python film.py --draft              fast small version of the whole film
  python film.py                      full film with sound -> out/squirrel.mp4
"""
import argparse, os, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor
import multiprocessing as mp
import numpy as np
from PIL import Image
import scene as sc
import engine as en

FPS, DUR = 24, 22.0
OUT = os.path.join(sc.HERE, 'out')

# ---- the script: where the squirrel is at each second ----------------------
KEYS = np.array([[-1, 1.5], [0, 1.5], [1.9, 1.56], [2.5, 2.7], [6.6, 20.0], [7.8, 25.5], [10.35, 36.85],
                 [12.0, 39.35], [12.5, 41.0], [14.6, 49.2], [15.7, 52.0], [16.3, 52.44], [17, 52.48], [30, 52.50]])
LEAP = (10.35, 12.0)
REACH, GRAB, LIFT, LOOK, LIGHT = 16.45, 17.0, 17.8, 18.0, 18.75


def pchip(K, t):
    x, y = K[:, 0], K[:, 1]; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x))
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    i = int(np.clip(np.searchsorted(x, t) - 1, 0, len(h) - 1)); s = (t - x[i]) / h[i]
    return ((1 + 2 * s) * y[i] + s * h[i] * m[i]) * (1 - s) ** 2 + ((3 - 2 * s) * y[i + 1] - (1 - s) * h[i] * m[i + 1]) * s * s


STRIDE = 1.28
smooth = lambda t, a, b: float(sc.smooth(t, a, b))
zpos = lambda t: float(pchip(KEYS, t))
speed = lambda t: (zpos(t + .02) - zpos(t - .02)) / .04
in_leap = lambda t: smooth(t, LEAP[0] - .06, LEAP[0] + .06) * (1 - smooth(t, LEAP[1] - .08, LEAP[1] + .04))
story_t = lambda t: t if t < LEAP[0] else (LEAP[0] + (t - LEAP[0]) * .45 if t < LEAP[1] else t - (LEAP[1] - LEAP[0]) * .55)


def sun_level(t):
    return 1 - .82 * smooth(t, 15.8, 19.0)


def glow_level(t):
    if t < LIGHT: return 0.0
    s = t - LIGHT
    for a, b, v in ((0, .07, .8), (.07, .20, .05), (.20, .27, 1.), (.27, .48, .12)):
        if a <= s < b: return v
    return .75 + .25 * smooth(s, .48, 1.2)


def camera(t):
    z = zpos(t); x = float(sc.px(z)); run = min(1.0, speed(t) / 3.0) * (1 - in_leap(t))
    ph = 2 * np.pi * z / STRIDE
    g = lambda q: float(sc.hgt(sc.px(q), q))
    ground = (g(z - .15) + g(z) + g(z + .15) + g(z + .3)) / 4
    ln = in_leap(t); s = np.clip((t - LEAP[0]) / (LEAP[1] - LEAP[0]), 0, 1)
    if ln > 0:
        ground = ground * (1 - ln) + ln * ((1 - s) * g(KEYS[6, 1]) + s * g(KEYS[7, 1]))
    y = ground + .135 + run * .030 * (1 - np.cos(ph + .6)) + .42 * 4 * s * (1 - s)
    y += .004 * np.sin(5 * t) * (1 - run)
    ahead = .9
    yaw = np.arctan2(float(sc.px(z + ahead)) - x, ahead) * (1 if t < 15 else 1 - smooth(t, 15, 16))
    yaw += (.42 * smooth(t, .35, .65) - .80 * smooth(t, .95, 1.25) + .38 * smooth(t, 1.55, 1.85))
    pitch = -.07 + run * .050 * np.sin(ph + 1.9) + ln * (.10 - .34 * smooth(s, .35, .95)) - .05 * run
    pitch += -.10 * smooth(t, .1, .4) * (1 - smooth(t, .8, 1.0)) + .02 * np.sin(16 * t) * (1 - smooth(t, 1.7, 2)) * smooth(t, .9, 1.2)
    pitch += -.27 * smooth(t, 15.4, 16.2) + .10 * smooth(t, GRAB, LIFT) + .46 * smooth(t, LOOK, LOOK + .75)
    roll = run * .035 * np.sin(ph * .5) - .5 * float(sc.px(z + .8) + sc.px(z - .8) - 2 * x) * run
    n = lambda k: np.sin(1.7 * t * k + k) * .5 + np.sin(2.9 * t * k + 2 * k) * .3
    yaw += .010 * n(1.1); pitch += .008 * n(1.4); roll += .008 * n(.9)
    fwd_lean = .035 * smooth(t, REACH, GRAB) - .05 * smooth(t, GRAB, LIFT)
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    F = np.array([sy * cp, sp, cy * cp]); Rr = np.array([cy, 0, -sy]); U = np.cross(F, Rr)
    R = np.stack([Rr * cr + U * sr, U * cr - Rr * sr, F])
    return np.array([x, y, z + fwd_lean]), R, yaw


def paws(t, cam, R, yaw, A, acorn, apos):
    """World-space meshes of both arms (and the acorn, once held)."""
    arm, paw, L = A; out = []
    B = np.array([[np.cos(yaw), 0, -np.sin(yaw)], [0, 1, 0], [np.sin(yaw), 0, np.cos(yaw)]])   # body frame: rows right, up, forward
    z = zpos(t); ln = in_leap(t); run = min(1.0, speed(t) / 2.0) * (1 - ln)
    grab = smooth(t, REACH, GRAB); lift = smooth(t, GRAB + .08, LIFT)
    ap = apos.copy()
    held = np.array([0, -.086, .200]) @ R + cam
    ap = apos * (1 - lift) + held * lift + np.array([0, .075 * np.sin(np.pi * lift ** .7), 0])   # up and over the stump edge
    for side in (-1, 1):
        ph = (z / STRIDE + (.0 if side < 0 else .10)) % 1.0
        # reach forward in the air (0-.45), plant and sweep back (.45-1)
        if ph < .45:
            q = ph / .45; f = -.06 + .27 * q ** .8; h = -.115 + .066 * np.sin(np.pi * min(1, q * 1.02)); tip = .75 - .8 * q ** 2
        else:
            q = (ph - .45) / .55; f = .21 - .27 * q; h = -.120 - .02 * q; tip = -.05 - .5 * q
        rn = np.array([side * .040, h, f])
        idle = np.array([side * .042, -.128, .115 + .004 * np.sin(3 * t + side)])
        lp = np.array([side * (.058 + .008 * np.sin(5 * t)), -.056 + .012 * np.sin(4 * t + side), .185])
        P = rn * run + idle * (1 - run - ln) + lp * ln
        W = P @ B + cam; pt = tip * run + (-.1) * (1 - run) + .75 * ln
        yw = 0.0
        if grab > 0:                                    # both paws close on the acorn
            open_ = .030 - .0145 * smooth(t, GRAB - .12, GRAB + .05)
            tgt = ap + np.array([side * open_ * 1.25, .010, -.016]); W = W * (1 - grab) + tgt * grab
            pt = pt * (1 - grab) + (.55 - .15 * lift) * grab; yw = -side * .95 * grab
        shoulder = cam + np.array([side * .078, -.120 + .062 * grab, -.03 + .02 * run]) @ B
        d = W - shoulder; ln_ = np.linalg.norm(d); d = d / ln_
        r = np.cross([0, 1, 0], d); r /= np.linalg.norm(r); u = np.cross(d, r); M = np.stack([r, u, d])
        V = arm[0] * [1, 1, ln_ / L]
        out.append((V @ M + shoulder, arm[1] @ M, arm[2], arm[3], arm[4]))
        a = np.arctan2(d @ B[0], d @ B[2]) * .3 + yw + yaw
        cp, sp = np.cos(pt), np.sin(pt); F = np.array([np.sin(a) * cp, sp, np.cos(a) * cp]); r = np.array([np.cos(a), 0, -np.sin(a)])
        M = np.stack([r, np.cross(F, r), F])
        out.append((paw[0] * 1.22 @ M + W, paw[1] @ M, paw[2], paw[3], paw[4]))
    tl = .35 * lift; c, s = np.cos(tl), np.sin(tl); M = np.array([[1, 0, 0], [0, c, s], [0, -s, c]])
    out.append((acorn[0] * 1.15 @ M + ap, acorn[1] @ M, acorn[2], acorn[3], acorn[4]))
    return out


FL = np.random.default_rng(11)
NF = 260
FLP = FL.uniform(0, 1, (NF, 8))
FLC = np.asarray(sc.AUTUMN)[FL.integers(0, len(sc.AUTUMN), NF)] * 1.2


def flying(t, st, cam):
    """Falling leaves, dust in the light, and debris thrown up by the feet."""
    out = []
    z = FLP[:, 1] * 80; fall = .22 + .25 * FLP[:, 2]
    y = 3.2 - ((FLP[:, 3] * 3.2 + fall * st) % 3.2); q = st * (1.5 + 2 * FLP[:, 4]) + 6.28 * FLP[:, 5]
    x = sc.px(z) + (FLP[:, 0] - .5) * 5 + .18 * np.sin(q)
    m = (z > cam[2] - 1) & (z < cam[2] + 16)
    P = np.stack([x, y + sc.hgt(x, z), z + .1 * np.cos(q)], -1)[m]
    Rm = sc.rot(q[m] * .7, np.sin(q[m]) * .9, np.cos(q[m] * 1.3) * .9)
    V, N = sc.place(sc.LOBEV, sc.LOBEN, P, Rm, .035 + .035 * FLP[m, 6])
    k = len(P); T = (sc.LOBET[None] + (np.arange(k) * 18)[:, None, None]).reshape(-1, 3)
    out.append((V.reshape(-1, 3), N.reshape(-1, 3), np.repeat(FLC[m], 18, 0), T, np.full(len(T), sc.LEAF, np.uint8)))
    # dust: tiny drifting flecks in a box that follows the camera
    r = np.random.default_rng(5); D = r.uniform(0, 1, (420, 3)); box = np.array([2.4, 1.2, 4.0])
    d = D * box + np.stack([.05 * np.sin(st + 9 * D[:, 1]), .03 * np.sin(.7 * st + 9 * D[:, 0]), .04 * st + 0 * D[:, 0]], -1)
    P = cam + (d - (cam + [0, .1, 1.2]) + box / 2) % box - box / 2 + [0, .1, 1.2]
    s = .0011 + .0012 * D[:, :1]
    V = np.stack([P + s * [-1, -.6, 0], P + s * [1, -.6, 0], P + s * [0, 1.1, 0]], 1).reshape(-1, 3)
    out.append((V, np.tile([0, .5, -.8], (len(V), 1)), np.full(V.shape, .75), np.arange(len(V)).reshape(-1, 3), np.full(420, sc.LEAF, np.uint8)))
    # debris from each landing
    if t > 2:
        zc = zpos(t); n0 = int(np.floor(zc / STRIDE - .45))
        for n in range(n0 - 1, n0 + 1):
            zl = (n + .45) * STRIDE + .16
            if not 2.2 < zl < 51.5 or abs(zl - sc.STREAM) < 1.3: continue
            lo, hi = 1.9, t
            if zpos(hi) < zl - .16: continue
            for _ in range(22):
                mid = (lo + hi) / 2; lo, hi = (mid, hi) if zpos(mid) < zl - .16 else (lo, mid)
            age = st - story_t(lo)
            if age > .8: continue
            r = np.random.default_rng(n + 99); m_ = 16; v = r.normal(0, 1, (m_, 3)) * [.42, .28, .4] + [0, .95, 1.6]
            P = np.array([float(sc.px(zl)), float(sc.hgt(sc.px(zl), zl)) + .01, zl]) + r.normal(0, .03, (m_, 3)) * [1.6, .2, 1] + v * age - [0, 4.6 * age * age, 0]
            a = r.uniform(0, 6, (3, m_)) + age * r.normal(0, 14, (3, m_))
            V, N = sc.place(sc.LOBEV, sc.LOBEN, P, sc.rot(*a), r.uniform(.010, .034, m_))
            T = (sc.LOBET[None] + (np.arange(m_) * 18)[:, None, None]).reshape(-1, 3)
            out.append((V.reshape(-1, 3), N.reshape(-1, 3), np.repeat(np.asarray(sc.AUTUMN)[r.integers(0, 6, m_)], 18, 0), T, np.full(len(T), sc.LEAF, np.uint8)))
    return out


class Renderer:
    def __init__(self, world, w, h, ns):
        self.s, self.w, self.h, self.ns = world, w, h, ns
        nv = max(int(world[k][7][min(i + 25, sc.NCH)] - world[k][7][i]) for k in ('big',) for i in range(sc.NCH)) + 700000
        nt = nv
        self.W = np.empty((nv, 3), np.float32); self.N = np.empty((nv, 3), np.float32); self.C = np.empty((nv, 3), np.float32)
        self.UV = np.zeros((nv, 2), np.float32); self.S = np.empty((nv, 3), np.float32)
        self.T = np.empty((nt, 3), np.int32); self.M = np.empty(nt, np.uint8)
        self.D = np.empty((en.SM, en.SM), np.float32); self.zb = np.empty((h, w), np.float32); self.idb = np.empty((h, w), np.int32)
        self.noise = en.make_noise()
        L = np.array([.20, .40, .90]); self.L = L / np.linalg.norm(L)
        r = np.cross([0, 1, 0], self.L); r /= np.linalg.norm(r)
        self.ax = np.stack([r, np.cross(self.L, r), self.L]).astype(np.float64)
        b = world['acorn_pos'] + [0, .05, 0]; self.beam = np.array([b @ self.ax[0], b @ self.ax[1]])

    def push(self, parts, nv, nt):
        for V, N, C, T, M in parts:
            n = len(V); k = len(T)
            self.W[nv:nv + n] = V; self.N[nv:nv + n] = N; self.C[nv:nv + n] = C; self.UV[nv:nv + n] = 0
            self.T[nt:nt + k] = T + nv; self.M[nt:nt + k] = M; nv += n; nt += k
        return nv, nt

    def frame(self, i, ns=None):
        s, w, h = self.s, self.w, self.h; ns = ns or self.ns
        t0 = i / FPS; cam, R, yaw = camera(t0); st = story_t(t0)
        c = lambda z: int(np.clip((z - sc.Z0) // sc.CHUNK, 0, sc.NCH))
        gust = .5 + .5 * np.sin(.8 * st)
        a = (self.W, self.N, self.C, self.UV, self.T, self.M)
        nv, nt = en.gather(s['big'], c(cam[2] - 1), min(sc.NCH, c(cam[2] + 38) + 1), *a, 0, 0, st, gust, 0.)
        far = cam[2] + 13
        nv, nt = en.gather(s['near'], c(cam[2] - 1), min(sc.NCH, c(far) + 1), *a, nv, nt, st, gust, far)
        img = np.zeros((h, w, 3), np.float32); f = w * .5 / np.tan(np.radians((31 if h > w else 47) - 5 * smooth(t0, 15.5, 18)))
        ctr = cam + np.array([0, 0, 6.5]); rs = np.random.default_rng(i)
        zf = 1.5 - 1.15 * smooth(t0, 15.6, 16.4) + 3.6 * smooth(t0, LOOK + .1, LOOK + .7)
        ap = .0022 + .0010 * smooth(t0, 15.6, 16.4)
        for k in range(ns):
            u = (k + .5) / ns; t = t0 + (u - .5) * .5 / FPS     # 180 degree shutter
            cam, R, yaw = camera(t); st = story_t(t)
            v, q = self.push(paws(t, cam, R, yaw, s['arm'], s['acorn'], s['acorn_pos']) + flying(t, st, cam), nv, nt)
            if k == 0:
                en.shadow(self.W, self.T, self.M, q, self.ax, ctr, self.D)
            j = (k * .7548777 % 1 - .5, k * .5698403 % 1 - .5); an = k * 2.39996; rr = np.sqrt(u) * ap
            en.raster(self.W, self.T, v, q, cam, R, f, j[0], j[1], rr * np.cos(an), rr * np.sin(an), zf, w, h, self.S, self.zb, self.idb)
            en.shade(self.W, self.N, self.C, self.UV, self.T, self.M, self.S, self.idb, self.zb, cam, R, f, j[0], j[1], w, h, self.L, self.ax,
                     ctr, self.D, self.noise, self.beam, sun_level(t), glow_level(t), s['sign_pos'], st, i * 97 + k, img)
        fade = smooth(t0, -.05, .6) * (1 - smooth(t0, DUR - .7, DUR - .05))
        return en.develop(img / ns, 1.0 + .35 * smooth(t0, 16.5, 19), i, fade)


_r = None


def _init(w, h, ns):
    global _r
    _r = Renderer(WORLD, w, h, ns)


def _job(a):
    i, path = a
    if not os.path.exists(path):
        im = Image.fromarray(_r.frame(i)); im.save(path + '.tmp', 'PNG', compress_level=1); os.replace(path + '.tmp', path)
    return i


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--still', nargs='*', type=float); p.add_argument('--draft', action='store_true')
    p.add_argument('--size', default='1280x720'); p.add_argument('--samples', type=int, default=12); p.add_argument('--workers', type=int, default=os.cpu_count())
    a = p.parse_args(); os.makedirs(OUT, exist_ok=True)
    w, h = map(int, a.size.split('x')); ns = a.samples
    if a.draft: w, h, ns = (270, 480, 4) if h > w else (480, 270, 4)
    WORLD = sc.build()
    times = a.still if a.still is not None else None
    tag = 'still' if times is not None else f'frames_{w}x{h}_{ns}'
    d = os.path.join(OUT, tag); os.makedirs(d, exist_ok=True)
    if times is not None:
        jobs = [(round(t * FPS), os.path.join(d, f'{t:05.2f}.png')) for t in times]
        for _, q in jobs:
            if os.path.exists(q): os.remove(q)
    else:
        jobs = [(i, os.path.join(d, f'{i:04d}.png')) for i in range(int(DUR * FPS))]
    t0 = time.time()
    with ProcessPoolExecutor(a.workers, mp.get_context('fork'), _init, (w, h, ns)) as ex:
        for n, i in enumerate(ex.map(_job, jobs), 1):
            if n % 24 == 0 or n == len(jobs):
                e = time.time() - t0; print(f'{n}/{len(jobs)} frames, {e:.0f}s elapsed, about {e / n * (len(jobs) - n):.0f}s left', flush=True)
    if times is None:
        import sound
        wav = os.path.join(OUT, 'squirrel.wav'); sound.write(wav)
        mp4 = os.path.join(OUT, 'squirrel' + ('_vertical' if h > w else '') + ('_draft' if a.draft else '') + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '17',
                        '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], check=True)
        print(mp4)
