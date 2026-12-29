"""Builds the forest: every leaf, blade and tree is generated here from numbers."""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GROUND, BARK, LEAF, SOLID, GLOW, WATER, FUR, CANOPY = range(8)
CHUNK = 2.0            # metres of path per chunk
Z0, Z1 = -6.0, 84.0
NCH = int((Z1 - Z0) / CHUNK)
LOG = (21.0, 25.0)     # hollow log
STREAM = 38.0
STUMP_Z = 52.86
SIGN_Z = 56.6
rng = np.random.default_rng(7)


def smooth(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def px(z):
    """x of the path centre at distance z."""
    z = np.asarray(z, float)
    w = 1 - 0.85 * np.exp(-((z - 23) / 4.5) ** 4)
    return w * (0.85 * np.sin(0.17 * z) + 0.35 * np.sin(0.41 * z + 1.0)) * (1 - smooth(z, 44, 52))


def hgt(x, z):
    """Ground height."""
    x, z = np.asarray(x, float), np.asarray(z, float)
    d = np.abs(x - px(z))
    calm = (1 - np.exp(-((z - STREAM) / 2.5) ** 4)) * (1 - 0.9 * smooth(z, 46, 51))
    h = 0.16 * np.sin(0.5 * x + 0.33 * z) + 0.08 * np.sin(1.1 * x - 0.7 * z + 2)
    h = h * calm + 0.32 * smooth(d, 0.5, 5) * calm
    h += 0.013 * np.sin(7 * x + 3 * z) * np.sin(5 * z - 2 * x) + 0.05 * smooth(d, .16, .5)
    s = (z - STREAM - 0.25 * np.sin(1.3 * x)) / 0.62
    return h - 0.34 * np.exp(-s ** 4)


class Bag:
    """Collects batches of identical-topology meshes, sorted into chunks along z."""

    def __init__(self):
        self.parts = [[] for _ in range(NCH)]

    def add(self, V, N, C, tri, mat, uv=None, sway=None):
        V = np.asarray(V, np.float32)
        k, m, _ = V.shape
        N = np.broadcast_to(np.asarray(N, np.float32), V.shape)
        C = np.broadcast_to(np.asarray(C, np.float32), V.shape)
        uv = np.zeros((k, m, 2), np.float32) if uv is None else np.broadcast_to(np.asarray(uv, np.float32), (k, m, 2))
        sway = np.zeros((k, m), np.float32) if sway is None else np.broadcast_to(np.asarray(sway, np.float32), (k, m))
        tri = np.asarray(tri, np.int32)
        ch = np.clip(((V[:, :, 2].mean(1) - Z0) / CHUNK).astype(int), 0, NCH - 1)
        for c in np.unique(ch):
            i = np.nonzero(ch == c)[0]
            T = (tri[None] + (np.arange(len(i)) * m)[:, None, None]).reshape(-1, 3)
            self.parts[c].append((V[i].reshape(-1, 3), N[i].reshape(-1, 3), C[i].reshape(-1, 3),
                                  uv[i].reshape(-1, 2), sway[i].reshape(-1), T,
                                  np.full(len(T), mat, np.uint8)))

    def bake(self):
        vs, ts, out = [0], [0], [[] for _ in range(7)]
        for p in self.parts:
            nv = nt = 0
            for part in p:
                for j in range(7):
                    out[j].append(part[j] + (nv if j == 5 else 0))   # indices local to chunk
                nv += len(part[0]); nt += len(part[5])
            vs.append(vs[-1] + nv); ts.append(ts[-1] + nt)
        arr = [np.ascontiguousarray(np.concatenate(o)) for o in out]
        arr[5] = arr[5].astype(np.int32)
        return tuple(arr) + (np.array(vs, np.int64), np.array(ts, np.int64))


def rot(yaw, pitch, roll):
    """k rotation matrices, R = Ry Rx Rz."""
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    o, z = np.ones_like(cy), np.zeros_like(cy)
    Ry = np.array([[cy, z, sy], [z, o, z], [-sy, z, cy]])
    Rx = np.array([[o, z, z], [z, cp, -sp], [z, sp, cp]])
    Rz = np.array([[cr, -sr, z], [sr, cr, z], [z, z, o]])
    f = lambda a: np.moveaxis(a, -1, 0)
    return f(Ry) @ f(Rx) @ f(Rz)


def place(V, N, pos, R, scale):
    scale = np.asarray(scale, float)
    if scale.ndim == 1:
        scale = scale[:, None]
    P = np.einsum('kij,kmj->kmi', R, V[None] * scale[:, None, :]) + pos[:, None, :]
    return P, np.einsum('kij,mj->kmi', R, N)


def grid_tris(rows, cols, wrap=False):
    r, c = np.meshgrid(np.arange(rows - 1), np.arange(cols if wrap else cols - 1), indexing='ij')
    a = r * cols + c; b = r * cols + (c + 1) % cols
    return np.concatenate([np.stack([a, a + cols, b], -1).reshape(-1, 3),
                           np.stack([b, a + cols, b + cols], -1).reshape(-1, 3)])


def normals(V, T):
    n = np.zeros_like(V)
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for j in range(3):
        np.add.at(n, T[:, j], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def lathe(profile, seg=14):
    """Surface of revolution from (radius, height) pairs."""
    p = np.asarray(profile, float); a = np.arange(seg) * 2 * np.pi / seg
    V = np.stack([p[:, :1] * np.cos(a), np.repeat(p[:, 1:], seg, 1), p[:, :1] * np.sin(a)], -1).reshape(-1, 3)
    T = grid_tris(len(p), seg, True)
    N = normals(V, T)
    c = V.mean(0)
    if ((V - c) * N).sum() < 0:
        N = -N
    return V, N, T


LEAFV = np.array([[0, 0, 0], [-.32, .10, .45], [.32, .10, .45], [0, -.02, 1.0], [0, -.03, .45]], float)
LEAFT = np.array([[0, 1, 4], [0, 4, 2], [1, 3, 4], [4, 3, 2]])
LEAFN = np.array([[0, 1, 0], [.35, .93, 0], [-.35, .93, 0], [0, 1, 0], [0, 1, 0]], float)


# a lobed leaf for the ones seen close up: outline points around a creased middle
_a = np.linspace(-np.pi, np.pi, 15)[:-1]
_r = .36 * (1 + .30 * np.cos(5 * _a)) * (1 + .22 * np.cos(_a))
LOBEV = np.concatenate([[[0, -.035, .5]], np.stack([_r * np.sin(_a), .16 * np.abs(_r * np.sin(_a)) + .05 * np.cos(3 * _a) * _r, .5 + 1.18 * _r * np.cos(_a)], -1),
                        [[-.012, 0, .15], [.012, 0, .15], [0, .06, -.22]]])
LOBET = np.array([[0, 1 + i, 1 + (i + 1) % 14] for i in range(14)] + [[15, 16, 17]])
LOBEN = np.stack([-.45 * np.sign(LOBEV[:, 0]), np.ones(18), 0 * LOBEV[:, 0]], -1); LOBEN /= np.linalg.norm(LOBEN, axis=1, keepdims=True)
LOBES = np.concatenate([[.6], .95 + .25 * np.cos(5 * _a), [.4, .4, .4]])


def lobed(bag, pos, yaw, pitch, roll, size, col):
    P, N = place(LOBEV, LOBEN, pos, rot(yaw, pitch, roll), size)
    bag.add(P, N, col[:, None] * LOBES[None, :, None], LOBET, LEAF)


def leaves(bag, pos, yaw, pitch, roll, size, col, sway, mat=LEAF):
    P, N = place(LEAFV, LEAFN, pos, rot(yaw, pitch, roll), size)
    shade = np.array([.8, 1.05, 1.05, 1.0, .75])[None, :, None]
    bag.add(P, N, col[:, None] * shade, LEAFT, mat, sway=np.broadcast_to(np.asarray(sway)[:, None], P.shape[:2]))


def pick(palette, k, jitter=.25):
    p = np.asarray(palette)[rng.integers(0, len(palette), k)]
    return p * (1 + jitter * rng.uniform(-1, 1, (k, 1))) * (1 + .1 * rng.uniform(-1, 1, (k, 3)))


GREEN = [[.10, .22, .03], [.14, .28, .04], [.20, .30, .04], [.08, .18, .04]]
AUTUMN = [[.55, .16, .03], [.60, .30, .04], [.42, .10, .03], [.35, .19, .07], [.62, .42, .06], [.24, .13, .06]]


def build():
    big, near = Bag(), Bag()

    # ---- trees -----------------------------------------------------------
    trees = [(-1.95, SIGN_Z + .1, .16), (1.95, SIGN_Z + .1, .16)]
    while len(trees) < 330:
        x, z = rng.uniform(-17, 17), rng.uniform(Z0, Z1 - 1)
        r = rng.choice([.09, .14, .22, .34, .46], p=[.22, .28, .25, .17, .08])
        d = abs(x - px(z))
        if d < .75 + 1.6 * r or abs(z - STREAM) < .9 or (46 < z < SIGN_Z + 1.6 and d < 2.5 + r):
            continue
        if any((x - a) ** 2 + (z - b) ** 2 < (.55 + 1.6 * (r + c)) ** 2 for a, b, c in trees):
            continue
        trees.append((x, z, r))
    trees = np.array(trees)

    seg = 36
    ys = np.concatenate([[-.25], np.linspace(0, 1, 12)[:-1] ** 1.5 * 1.2, np.linspace(1.2, 10, 10)])
    a = np.arange(seg) * 2 * np.pi / seg
    T = grid_tris(len(ys), seg, True)
    for x, z, r in trees:
        ph, k = rng.uniform(0, 6.3), rng.integers(3, 6)
        Y, A = np.meshgrid(ys, a, indexing='ij')
        R = r * (1 - .055 * np.clip(Y, 0, 10)) + .025 * r * np.sin(5 * A + 2 * Y + ph)
        R += r * 1.1 * np.exp(-np.clip(Y, -.05, 9) / (.12 + .35 * r)) * (.35 + .65 * np.clip(np.cos(k * A + ph), 0, 1) ** 2)
        lx, lz = rng.normal(0, .035, 2)
        base = hgt(x, z)
        V = np.stack([x + R * np.cos(A) + lx * Y, base + Y, z + R * np.sin(A) + lz * Y], -1).reshape(-1, 3)
        N = normals(V, T)
        if (N[:, 0] * np.cos(A).ravel() + N[:, 2] * np.sin(A).ravel()).sum() < 0:
            N = -N
        tone = np.array([.20, .13, .085]) * rng.uniform(.7, 1.3)
        moss = (np.exp(-Y / .45) * .75).reshape(-1, 1)
        C = tone * (1 - moss) + np.array([.09, .15, .03]) * moss
        C = C * (.35 + .65 * smooth(Y, -.02, .22)).reshape(-1, 1)
        big.add(V[None], N, C, T, BARK, uv=np.stack([A * max(1, round(r * 9)) / (2 * np.pi), Y], -1).reshape(-1, 2))
        # foliage
        n = int(900 + 3200 * r)
        top = rng.uniform(2.3, 4) if r > .12 else 1.6
        cl = rng.normal(0, 1, (14, 3)) * [1.0 + 2 * r, 1.4, 1.0 + 2 * r] + [x, base + top + 2.3, z]
        P = cl[rng.integers(0, 14, n)] + rng.normal(0, .42, (n, 3))
        P = P[P[:, 1] > base + top * .75]; n = len(P)
        col = pick(GREEN if rng.random() < .62 else [[.42, .30, .04], [.50, .26, .04], [.30, .30, .05]], n)
        leaves(big, P, rng.uniform(0, 6.3, n), rng.normal(.4, .6, n), rng.normal(0, .6, n),
               rng.uniform(.13, .27, n), col, np.full(n, .05), CANOPY)

    def clear(x, z, r=0.0):
        """True where small plants may grow (not inside trees, log, stream, stump, sign view)."""
        ok = (np.abs(z - STREAM) > .75)
        ok &= ~((z > LOG[0] - .1) & (z < LOG[1] + .1) & (np.abs(x - px(z)) < .5))
        ok &= (x - px(STUMP_Z)) ** 2 + (z - STUMP_Z) ** 2 > (.2 + r) ** 2
        for tx, tz, tr in trees[(np.abs(trees[:, 0]) < 9)]:
            ok &= (x - tx) ** 2 + (z - tz) ** 2 > (1.25 * tr) ** 2
        return ok

    # ---- ground ----------------------------------------------------------
    u = np.linspace(-1, 1, 151)
    off = 1.6 * u + 17 * np.sign(u) * np.abs(u) ** 5
    zs = np.arange(Z0, Z1, .06)
    for i in range(0, len(zs) - 1, 33):
        zz = zs[i:i + 34]
        O, Zg = np.meshgrid(off, zz, indexing='xy')
        X = px(Zg) + O
        e = .02
        N = np.stack([hgt(X - e, Zg) - hgt(X + e, Zg), np.full_like(X, 2 * e), hgt(X, Zg - e) - hgt(X, Zg + e)], -1)
        N /= np.linalg.norm(N, axis=-1, keepdims=True)
        path = np.exp(-(O / .30) ** 4)[..., None]
        C = np.array([.075, .065, .03]) * (1 - path) + np.array([.20, .125, .07]) * path
        C = C * (1 - .55 * np.exp(-((Zg - STREAM) / .7) ** 4))[..., None]
        occ = np.ones_like(X)
        for tx, tz, tr in trees[(trees[:, 1] > zz[0] - 2) & (trees[:, 1] < zz[-1] + 2)]:
            occ *= 1 - .65 * np.exp(-((X - tx) ** 2 + (Zg - tz) ** 2) / (2.6 * tr) ** 2)
        V = np.stack([X, hgt(X, Zg), Zg], -1)
        big.add(V.reshape(1, -1, 3), N.reshape(-1, 3), (C * occ[..., None]).reshape(-1, 3),
                grid_tris(len(zz), len(off)), GROUND, uv=np.stack([X, Zg], -1).reshape(-1, 2))

    # ---- stream ----------------------------------------------------------
    X, Zg = np.meshgrid(np.linspace(-17, 17, 60), np.linspace(STREAM - 1.1, STREAM + 1.1, 8))
    V = np.stack([X, np.full_like(X, hgt(px(STREAM), STREAM) + .15), Zg], -1)
    big.add(V.reshape(1, -1, 3), [0, 1, 0], [.02, .04, .035], grid_tris(8, 60), WATER, uv=np.stack([X, Zg], -1).reshape(-1, 2))

    # ---- grass -----------------------------------------------------------
    t = np.linspace(0, 1, 4)
    def grass(bag, k, spread, h0, h1, width):
        z = rng.uniform(Z0, Z1 - 1, k); d = rng.normal(0, 1, k) * spread
        d = np.sign(d) * (np.abs(d) + .20)
        x = px(z) + d
        clump = np.sin(2.3 * x + 1.7 * z) + np.sin(3.9 * z - 2.1 * x + 1) + np.sin(.9 * x + 5.1 * z)
        m = clear(x, z) & (clump + rng.normal(0, .8, k) > -.5)
        x, z, d = x[m], z[m], d[m]; k = len(x)
        h = rng.uniform(h0, h1, k) * (.35 + .65 * smooth(np.abs(d), .2, .75)) * (1 - .55 * ((z > 47) & (np.abs(d) < 1.6) & (z < SIGN_Z + .3)))
        yaw = rng.uniform(0, 6.3, k); bend = rng.uniform(.15, .75, k) * h
        w = width * rng.uniform(.6, 1.3, k)
        cx, cz = np.cos(yaw), np.sin(yaw)
        ctr = np.stack([x[:, None] - cz[:, None] * bend[:, None] * t ** 2, hgt(x, z)[:, None] - .01 + h[:, None] * (t - .18 * t ** 2),
                        z[:, None] + cx[:, None] * bend[:, None] * t ** 2], -1)
        side = np.stack([cx, 0 * cx, cz], -1)[:, None] * (w[:, None] * (1 - t ** 1.6))[..., None]
        V = np.stack([ctr - side, ctr + side], 2).reshape(k, -1, 3)
        n = np.stack([-cz * .8, np.full(k, .6), cx * .8], -1)[:, None]
        col = pick([[.13, .25, .035], [.18, .30, .05], [.24, .30, .06], [.32, .28, .09]], k)[:, None] * np.repeat(.22 + .95 * t, 2)[None, :, None]
        bag.add(V, np.broadcast_to(n, V.shape), col, [[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4], [4, 5, 6]], LEAF,
                sway=np.repeat(t ** 2, 2)[None] * h[:, None] * .35)
    grass(near, 130000, .75, .05, .17, .0028)
    grass(near, 60000, 2.0, .08, .26, .0045)
    grass(big, 55000, 5.5, .12, .36, .009)

    # ---- fallen leaves ---------------------------------------------------
    def litter(bag, k, spread, s0, s1):
        z = rng.uniform(Z0, Z1 - 1, k); x = px(z) + rng.normal(0, spread, k)
        m = np.abs(z - STREAM) > .7; x, z = x[m], z[m]; k = len(x)
        P = np.stack([x, hgt(x, z) + .006 + rng.uniform(0, .012, k), z], -1)
        a = (rng.uniform(0, 6.3, k), rng.normal(0, .28, k), rng.normal(0, .35, k), rng.uniform(s0, s1, k), pick(AUTUMN, k))
        lobed(bag, P, *a) if bag is near else leaves(bag, P, *a, np.zeros(k))
    litter(near, 24000, .8, .022, .058)
    litter(big, 24000, 4.5, .05, .10)

    # ---- ferns -----------------------------------------------------------
    nl = 22
    s = np.repeat(np.linspace(.08, 1, nl), 2); sd = np.tile([-1, 1], nl)
    k = 520
    z = rng.uniform(Z0, Z1 - 1, k); d = rng.choice([-1, 1], k) * rng.uniform(.5, 5, k) ** 1.0; x = px(z) + d
    m = clear(x, z, .2) & ~((z > 46) & (z < SIGN_Z + .5) & (np.abs(d) < 2.3)); x, z = x[m], z[m]
    for fx, fz in zip(x, z):
        nf = rng.integers(6, 10); L = rng.uniform(.28, .62); gy = hgt(fx, fz)
        yaw = np.arange(nf) * 6.283 / nf + rng.uniform(0, 6); lift = rng.uniform(.6, 1.1, nf)
        col = pick(GREEN + [[.30, .30, .05]], 1)[0]
        for y0, lf in zip(yaw, lift):
            f = np.array([np.sin(y0), 0, np.cos(y0)]); sdv = np.array([np.cos(y0), 0, -np.sin(y0)])
            arc = f * (s * L * .85)[:, None] + np.array([0, 1, 0]) * (L * lf * (s - .72 * s ** 2.2))[:, None]
            ln = L * .30 * np.sin(np.clip(s * 1.05 + .06, 0, 1) * np.pi) ** .7 * (1.05 - .5 * s)
            tip = arc + sdv * (sd * ln)[:, None] + f * (ln * .35)[:, None] - np.array([0, 1, 0]) * (ln * .22)[:, None]
            w = f * (L * .021)
            V = np.stack([arc - w, arc + w, tip], 1) + [fx, gy, fz]
            near_n = np.stack([sdv * -.25 * q + np.array([0, .95, 0]) for q in sd])[:, None]
            c = col * (.45 + .75 * s)[:, None, None] * np.array([.8, .8, 1.15])[None, :, None]
            big.add(V, np.broadcast_to(near_n, V.shape), c, [[0, 1, 2]], LEAF, sway=(s ** 2 * .035)[:, None] * np.ones((1, 3)))

    # ---- bushes with back-lit leaves -------------------------------------
    k = 230
    z = rng.uniform(Z0, Z1 - 1, k); d = rng.choice([-1, 1], k) * rng.uniform(.62, 4.5, k); x = px(z) + d
    m = clear(x, z, .2) & ~((z > 45) & (z < SIGN_Z + .5) & (np.abs(d) < 2.6)); x, z = x[m], z[m]
    for bx, bz in zip(x, z):
        n = rng.integers(70, 190); H = rng.uniform(.35, 1.3)
        q = rng.uniform(.12, 1, n) ** .8; st = rng.integers(0, 6, n); an = st * 1.05 + bx
        rad = q * H * .42
        P = np.stack([bx + rad * np.cos(an), hgt(bx, bz) + q * H, bz + rad * np.sin(an)], -1) + rng.normal(0, .035, (n, 3))
        pal = GREEN if rng.random() < .6 else [[.55, .33, .04], [.60, .22, .03], [.40, .34, .05]]
        leaves(big, P, rng.uniform(0, 6.3, n), rng.normal(.25, .4, n), rng.normal(0, .4, n), rng.uniform(.05, .11, n), pick(pal, n), q * .05)
        for i in range(6):
            tt = np.linspace(0, 1, 5); an = i * 1.05 + bx
            c = np.stack([bx + tt * H * .42 * np.cos(an), hgt(bx, bz) + tt * H, bz + tt * H * .42 * np.sin(an)], -1)
            w = np.array([.004 + .003 * H, 0, 0])
            big.add(np.stack([c - w, c + w], 1).reshape(1, -1, 3), [0, .3, -1], [.10, .07, .04], grid_tris(5, 2), SOLID, sway=np.repeat(tt * .05, 2)[None])

    # ---- mushrooms, stones, flowers --------------------------------------
    cap = lathe([[0, 1.0], [.35, .96], [.7, .78], [.92, .52], [1, .3], [.85, .27], [.25, .33]])
    stem = lathe([[.26, -.6], [.2, -.2], [.18, .35]], 10)
    k = 240
    z = rng.uniform(Z0, Z1 - 1, k); x = px(z) + rng.choice([-1, 1], k) * rng.uniform(.27, 1.8, k)
    m = clear(x, z, .05); x, z = x[m], z[m]; k = len(x)
    sc = rng.uniform(.016, .045, k); P = np.stack([x, hgt(x, z) + sc * rng.uniform(1.2, 1.9, k), z], -1)
    R = rot(rng.uniform(0, 6.3, k), rng.normal(0, .15, k), rng.normal(0, .15, k))
    red = rng.random(k) < .55
    V, N = place(cap[0], cap[1], P, R, np.stack([sc, sc, sc], -1))
    spots = (np.sin(cap[0][:, 0] * 9) * np.sin(cap[0][:, 2] * 9 + 1) > .45) & (cap[0][:, 1] > .4)
    C = np.where(red[:, None, None], [.62, .045, .025], [.50, .30, .14]) * np.ones((k, len(cap[0]), 1))
    C[np.ix_(red, spots)] = [.85, .8, .7]
    near.add(V, N, C, cap[2], SOLID)
    V, N = place(stem[0], stem[1], P, R, np.stack([sc, sc * 2.6, sc], -1))
    near.add(V, N, [.62, .55, .42], stem[2], SOLID)

    ph, th = np.meshgrid(np.linspace(0, np.pi, 9), np.arange(14) * 2 * np.pi / 14, indexing='ij')
    S = np.stack([np.sin(ph) * np.cos(th), np.cos(ph), np.sin(ph) * np.sin(th)], -1).reshape(-1, 3)
    ST = grid_tris(9, 14, True)
    for i in range(420):
        if i < 110:   # river stones
            x, z, sc = rng.uniform(-6, 6), STREAM + rng.choice([-1, 1]) * rng.uniform(.45, .95), rng.uniform(.04, .15)
        else:
            z = rng.uniform(Z0, Z1 - 1); x = px(z) + rng.choice([-1, 1]) * rng.uniform(.28, 4); sc = rng.uniform(.015, .09)
        w = 1 + .16 * np.sin(S @ rng.normal(0, 2.6, 3) + 1) + .10 * np.sin(S @ rng.normal(0, 5, 3))
        V = S * w[:, None] * sc * [1.2, .7, 1] + [x, hgt(x, z) + sc * .15, z]
        g = rng.uniform(.12, .24); up = np.clip(S[:, 1:2], 0, 1) * rng.uniform(0, .7)
        big.add(V[None], normals(V, ST) * -1 if (normals(V, ST) * S).sum() < 0 else normals(V, ST),
                np.array([g, g * .95, g * .88]) * (1 - up) + np.array([.09, .16, .03]) * up, ST, GROUND, uv=(S[:, [0, 2]] * sc * 1.5 + S[:, 1:2] * sc + i * .37)[None])

    k = 900
    z = rng.uniform(Z0, Z1 - 1, k); c0 = np.round(z / 3.1); x = px(z) + np.where(c0 % 2 == 0, 1, -1) * rng.uniform(.3, 1.6, k)
    m = clear(x, z) & (np.sin(z * 2.03) > .1); x, z = x[m], z[m]; k = len(x)
    H = rng.uniform(.05, .13, k); col = pick([[.75, .75, .8], [.32, .30, .85], [.85, .62, .08]], k, .1)
    for j in range(5):
        P = np.stack([x, hgt(x, z) + H, z], -1)
        leaves(near, P, np.full(k, j * 1.2566) + x, np.full(k, -.35), np.zeros(k), np.full(k, .017), col, H * .1)

    # ---- hollow log ------------------------------------------------------
    rows, seg = 90, 44
    zz = np.linspace(*LOG, rows); a = np.arange(seg) * 2 * np.pi / seg
    Zg, A = np.meshgrid(zz, a, indexing='ij')
    cx, cy = px(Zg), hgt(px(Zg), Zg) + .17
    hole = np.sin(3.1 * Zg + 2 * A) + np.sin(5.3 * Zg - 3 * A + 1) + np.sin(2.2 * A + 1.7 * Zg + 4)
    ragged = (Zg < LOG[0] + .12 + .10 * np.sin(3 * A) + .06 * np.sin(7 * A)) | (Zg > LOG[1] - .12 - .10 * np.sin(4 * A + 1) - .05 * np.sin(9 * A))
    open_ = ((hole > 1.55) & (np.sin(A) > .05) | ragged).ravel()
    T = grid_tris(rows, seg, True); T = T[~open_[T].any(1)]
    for rad, sgn in ((.29, -1), (.35, 1)):
        r = rad + .012 * np.sin(9 * A + Zg) + .01 * np.sin(17 * A)
        V = np.stack([cx + r * np.cos(A), cy + r * np.sin(A), Zg], -1).reshape(-1, 3)
        N = np.stack([np.cos(A), np.sin(A), 0 * A], -1).reshape(-1, 3) * sgn
        moss = smooth(np.sin(A) + .3 * np.sin(4 * Zg), .2, 1).reshape(-1, 1) * (sgn > 0)
        C = np.array([.24, .145, .08]) * (1 - moss) + np.array([.12, .22, .035]) * moss
        big.add(V[None], N, C, T, BARK, uv=np.stack([A * 2.2 / (2 * np.pi) * 2, Zg * .8], -1).reshape(-1, 2))

    # ---- stump the acorn sits on -----------------------------------------
    sx, sy = float(px(STUMP_Z)), float(hgt(px(STUMP_Z), STUMP_Z))
    V, N, T = lathe([[.22, -.05], [.165, .01], [.14, .04], [.135, .062], [.125, .068], [.08, .067], [.066, .067], [.05, .067], [.035, .066], [.02, .066], [.001, .066]], 40)
    an = np.arctan2(V[:, 2], V[:, 0]); V[:, [0, 2]] *= (1 + .07 * np.sin(5 * an) * (V[:, 1] < .05))[:, None]
    ring = np.hypot(V[:, 0], V[:, 2]); top = (V[:, 1] > .064)[:, None]
    C = np.where(top, np.array([.42, .27, .13]) * (.8 + .25 * np.sin(ring * 260))[:, None], [.17, .16, .06])
    st = (V[T][:, :, 1] > .0645).all(1); V = V + [sx, sy, STUMP_Z]
    big.add(V[None], N, C, T[~st], BARK, uv=np.stack([np.abs(an) * .5, V[:, 1] * 3], -1))
    big.add(V[None], N, C, T[st], GROUND, uv=V[:, [0, 2]])

    # ---- sign: real thickness, built from the brand logo ------------------
    im = np.asarray(Image.open(os.path.join(HERE, 'assets', 'sign.png')).convert('RGBA')).astype(float) / 255
    hpx, wpx = im.shape[:2]; W = 2.75; s = W / wpx; H = hpx * s
    cy = float(hgt(0, SIGN_Z)) + 1.12
    def box(x0, x1, y0, y1, z0, z1, col, mat, bag=big):
        c = np.array([[x, y, z] for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)], float)
        for f, n in (([0, 1, 3, 2], [0, 0, -1]), ([4, 5, 7, 6], [0, 0, 1]), ([0, 2, 6, 4], [-1, 0, 0]), ([1, 3, 7, 5], [1, 0, 0]), ([0, 1, 5, 4], [0, -1, 0]), ([2, 3, 7, 6], [0, 1, 0])):
            bag.add(c[f][None], n, col, [[0, 1, 2], [0, 2, 3]], mat)
    for yy in (-H * .30, H * .30):      # two rails between the trees
        box(-1.95, 1.95, cy + yy - .018, cy + yy + .018, SIGN_Z + .09, SIGN_Z + .12, [.05, .05, .055], SOLID)
    m = .17                              # black panel, as the brand guide asks for the dark logo
    box(-W / 2 - m, W / 2 + m, cy - H / 2 - m, cy + H / 2 + m, SIGN_Z + .05, SIGN_Z + .09, [.012, .012, .014], SOLID)
    Vf, Cf, Vs = [], [], []
    for r in range(hpx):
        on = np.concatenate([[0], (im[r, :, 3] > .5).astype(int), [0]]); e = np.flatnonzero(np.diff(on))
        y1 = cy + H / 2 - r * s; y0 = y1 - s
        for i0, i1 in zip(e[::2], e[1::2]):
            c = im[r, i0:i1, :3].mean(0) ** 2.2
            x0, x1 = -W / 2 + i0 * s, -W / 2 + i1 * s
            Vf.append([[x0, y0, SIGN_Z], [x1, y0, SIGN_Z], [x1, y1, SIGN_Z], [x0, y1, SIGN_Z]]); Cf.append(c)
            for q in (x0, x1):
                Vs.append([[q, y0, SIGN_Z], [q, y0, SIGN_Z + .05], [q, y1, SIGN_Z + .05], [q, y1, SIGN_Z]])
    quad = [[0, 1, 2], [0, 2, 3]]
    big.add(np.array(Vf), [0, 0, -1], np.array(Cf)[:, None], quad, GLOW)
    big.add(np.array(Vs), [1, 0, 0], [.10, .10, .11], quad, SOLID)

    acorn = make_acorn()
    return dict(big=big.bake(), near=near.bake(), acorn=acorn, acorn_pos=np.array([sx, sy + .066, STUMP_Z]),
                sign_pos=np.array([0, cy, SIGN_Z]), arm=make_arm())


def merge(parts):
    """Merge (V,N,C,T,mat) meshes."""
    o, out = 0, [[], [], [], [], []]
    for V, N, C, T, mat in parts:
        out[0].append(V); out[1].append(N); out[2].append(np.broadcast_to(C, V.shape)); out[3].append(np.asarray(T) + o)
        out[4].append(np.full(len(T), mat, np.uint8)); o += len(V)
    a = [np.concatenate(x) for x in out]
    return [a[0].astype(np.float32), a[1].astype(np.float32), a[2].astype(np.float32), a[3].astype(np.int32), a[4]]


def make_acorn():
    nut = lathe([[.0005, -.002], [.004, 0], [.0105, .006], [.0135, .014], [.0135, .022], [.0125, .027]], 28)
    cap = lathe([[.0125, .024], [.0158, .025], [.0165, .029], [.0145, .035], [.0085, .040], [.0015, .0415], [.0015, .049], [.0003, .050]], 28)
    a = np.arctan2(cap[0][:, 2], cap[0][:, 0])
    c = np.array([.20, .11, .045]) * (.75 + .5 * (np.sin(a * 14) * np.sin(cap[0][:, 1] * 1500) > 0))[:, None]
    return merge([(nut[0], nut[1], [.52, .24, .055], nut[2], SOLID), (cap[0], cap[1], c, cap[2], SOLID)])


def furry(V, N, T, col, n, length, back, rs):
    """Skin plus n hairs scattered over it, combed towards `back`."""
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ar = np.linalg.norm(f, axis=1)
    i = rs.choice(len(T), n, p=ar / ar.sum()); b = rs.dirichlet([1, 1, 1], n)
    P = np.einsum('kj,kjc->kc', b, V[T[i]]); Nn = np.einsum('kj,kjc->kc', b, N[T[i]])
    Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    d = Nn * .42 + np.asarray(back) + rs.normal(0, .16, (n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
    sd = np.cross(d, Nn); sd /= np.linalg.norm(sd, axis=1, keepdims=True)
    L = length * rs.uniform(.6, 1.2, (n, 1)); w = sd * .00038
    H = np.stack([P - w, P + w, P + d * L], 1)
    under = np.clip(-Nn[:, 1:2] * 1.6, 0, 1)
    base = np.asarray(col) * (1 - under) + np.array([.62, .50, .36]) * under
    c = base * rs.uniform(.65, 1.3, (n, 1))
    C = np.stack([c * .55, c * .55, c * 1.35], 1)
    HT = np.arange(3 * n).reshape(-1, 3)
    u = np.clip(-N[:, 1:2] * 1.6, 0, 1)
    return [(V, N, (np.asarray(col) * (1 - u) + np.array([.5, .4, .3]) * u) * .5, T, FUR),
            (H.reshape(-1, 3), np.repeat(Nn, 3, 0), C.reshape(-1, 3), HT, FUR)]


def ellipsoid(c, r, n=12):
    V, N, T = lathe([[max(np.sin(p), 1e-3), -np.cos(p)] for p in np.linspace(0, np.pi, n)], 16)
    V = V[:, [0, 2, 1]]; N = N[:, [0, 2, 1]]
    V = V * r + c; N = N / np.asarray(r); N /= np.linalg.norm(N, axis=1, keepdims=True)
    return V, N, T


def make_arm():
    """Forearm along +z (shoulder at 0, wrist at 1 unit = arm length) and a separate paw."""
    rs = np.random.default_rng(3)
    red = [.40, .150, .045]
    L = .115
    V, N, T = lathe([[.0135, -.01], [.0132, .02], [.0110, .05], [.0088, .08], [.0076, .10], [.0074, L]], 20)
    V = V[:, [0, 2, 1]]; N = N[:, [0, 2, 1]]
    arm = merge(furry(V, N, T, red, 5200, .0072, [0, 0, 1.0], rs))
    parts = furry(*ellipsoid([0, -.001, .010], [.0112, .0078, .0165]), [.36, .125, .04], 1500, .0055, [0, 0, 1.0], rs)
    for i, a in enumerate((-.62, -.21, .21, .62)):
        ln = (.012, .0148, .0148, .012)[i]
        for j in range(2):
            c = np.array([np.sin(a) * (.015 + ln * (j + .3) * .62), -.0022 - .0016 * j, .013 + np.cos(a) * ln * (j + .3) * .62])
            parts += furry(*ellipsoid(c, [.0036, .0033, ln * .46], 8), [.30, .105, .04], 170, .0028, [0, 0, 1.0], rs)
        tip = np.array([np.sin(a) * (.015 + ln * 1.15), -.0035, .013 + np.cos(a) * ln * 1.15])
        d = np.array([np.sin(a), 0, np.cos(a)]); sd = np.array([np.cos(a), 0, -np.sin(a)]) * .0012
        cv = np.array([tip - sd, tip + sd, tip + [0, .0017, 0], tip + d * .0068 + [0, -.0032, 0]])
        parts.append((cv, np.array([[0, 1, 0]] * 4, float), [.05, .035, .03], np.array([[0, 1, 3], [1, 2, 3], [2, 0, 3]]), SOLID))
    return arm, merge(parts), L
