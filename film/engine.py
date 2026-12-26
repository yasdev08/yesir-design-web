"""A small software renderer: numpy for data, numba to compile the inner loops. No GPU, no 3D package."""
import numpy as np
from numba import njit
from math import sqrt, exp, sin, cos, floor

SM = 2048            # shadow map size
SH = 11.0            # half size of the area it covers, metres
J = dict(cache=True, fastmath=True, nogil=True, error_model='numpy')


def make_noise(n=512, seed=1):
    """Tileable fractal noise, 0..1, from filtered random phases."""
    r = np.random.default_rng(seed); out = []
    f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1
    for lo, p in ((4, 1.5), (10, 1.1)):
        s = np.fft.fft2(r.normal(size=(n, n))) * k ** -p * (k >= lo) * (k < 180)
        a = np.fft.ifft2(s).real
        rank = np.empty(n * n); rank[np.argsort(a.ravel())] = np.linspace(0, 1, n * n)
        out.append(rank.reshape(n, n))
    return np.ascontiguousarray(np.stack(out).astype(np.float32))


@njit(**J)
def tex(N, l, u, v):
    """Bilinear lookup; one unit of u,v is one tile."""
    n = N.shape[1]
    u = (u - floor(u)) * n; v = (v - floor(v)) * n
    i = int(u); j = int(v); fu = u - i; fv = v - j
    i %= n; j %= n; i1 = (i + 1) % n; j1 = (j + 1) % n
    return (N[l, j, i] * (1 - fu) + N[l, j, i1] * fu) * (1 - fv) + (N[l, j1, i] * (1 - fu) + N[l, j1, i1] * fu) * fv


@njit(**J)
def gather(src, c0, c1, W, Nn, C, UV, T, M, nv, nt, t, gust, fade_z):
    """Copy the visible chunks into the frame buffers, applying wind."""
    V, N, Co, U, S, Tr, Ma, vs, ts = src
    a, b = vs[c0], vs[c1]
    for i in range(a, b):
        x, y, z = V[i, 0], V[i, 1], V[i, 2]; k = nv + i - a
        s = S[i]
        if s > 0:
            g = sin(1.3 * x + .9 * z - 2.1 * t) * .6 + sin(3.1 * x - 2.3 * z + 3.7 * t) * .3 + .35 * sin(7.0 * t + 11 * x + 5 * z) + gust
            x += s * g; z += s * .6 * cos(2.2 * t + 1.9 * z + x); y -= s * .25 * abs(g)
        if fade_z > 0 and z > fade_z - 4:
            y -= .16 * min(1.0, (z - fade_z + 4) / 4)
        W[k, 0] = x; W[k, 1] = y; W[k, 2] = z
        for c in range(3):
            Nn[k, c] = N[i, c]; C[k, c] = Co[i, c]
        UV[k, 0] = U[i, 0]; UV[k, 1] = U[i, 1]
    for q in range(c0, c1):
        o = nv + vs[q] - a
        for i in range(ts[q], ts[q + 1]):
            for c in range(3):
                T[nt, c] = Tr[i, c] + o
            M[nt] = Ma[i]; nt += 1
    return nv + b - a, nt


@njit(**J)
def shadow(W, T, M, nt, ax, ctr, D):
    """Depth map seen from the sun (canopy leaves excluded: a noise pattern stands in for them)."""
    D[:] = -1e9
    q = SM / (2 * SH)
    for i in range(nt):
        if M[i] == 7 or M[i] == 5:
            continue
        a, b, c = T[i]
        X = [0.0] * 3; Y = [0.0] * 3; Z = [0.0] * 3
        for j, k in enumerate((a, b, c)):
            dx, dy, dz = W[k, 0] - ctr[0], W[k, 1] - ctr[1], W[k, 2] - ctr[2]
            X[j] = (dx * ax[0, 0] + dy * ax[0, 1] + dz * ax[0, 2] + SH) * q
            Y[j] = (dx * ax[1, 0] + dy * ax[1, 1] + dz * ax[1, 2] + SH) * q
            Z[j] = dx * ax[2, 0] + dy * ax[2, 1] + dz * ax[2, 2]
        x0 = max(0, int(min(X[0], X[1], X[2]) + .5)); x1 = min(SM - 1, int(max(X[0], X[1], X[2]) + .5))
        y0 = max(0, int(min(Y[0], Y[1], Y[2]) + .5)); y1 = min(SM - 1, int(max(Y[0], Y[1], Y[2]) + .5))
        if x0 > x1 or y0 > y1:
            continue
        ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0])
        if abs(ar) < 1e-7:
            continue
        r = 1 / ar
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                w1 = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) * r
                w2 = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) * r
                if w1 >= -.02 and w2 >= -.02 and w1 + w2 <= 1.02:
                    d = Z[0] + w1 * (Z[1] - Z[0]) + w2 * (Z[2] - Z[0])
                    if d > D[y, x]:
                        D[y, x] = d


@njit(**J)
def raster(W, T, nv, nt, cam, R, f, jx, jy, lx, ly, zf, w, h, S, zb, idb):
    """Visibility pass: which triangle is in front at each pixel."""
    zb[:] = 0; idb[:] = -1
    for i in range(nv):
        dx, dy, dz = W[i, 0] - cam[0], W[i, 1] - cam[1], W[i, 2] - cam[2]
        z = dx * R[2, 0] + dy * R[2, 1] + dz * R[2, 2]
        if z < .02:
            S[i, 2] = 0; continue
        k = 1 - z / zf                      # lens offset: sharp at zf, blurred elsewhere
        x = dx * R[0, 0] + dy * R[0, 1] + dz * R[0, 2] - lx * k
        y = dx * R[1, 0] + dy * R[1, 1] + dz * R[1, 2] - ly * k
        S[i, 0] = w * .5 + f * x / z + jx; S[i, 1] = h * .5 - f * y / z + jy; S[i, 2] = 1 / z
    for i in range(nt):
        a, b, c = T[i]
        za, zb_, zc = S[a, 2], S[b, 2], S[c, 2]
        if za == 0 or zb_ == 0 or zc == 0:
            continue
        xa, ya, xb, yb, xc, yc = S[a, 0], S[a, 1], S[b, 0], S[b, 1], S[c, 0], S[c, 1]
        lo = min(xa, xb, xc); hi = max(xa, xb, xc)
        if hi < 0 or lo > w - 1:
            continue
        ylo = min(ya, yb, yc); yhi = max(ya, yb, yc)
        if yhi < 0 or ylo > h - 1:
            continue
        x0 = max(0, int(np.ceil(lo))); x1 = min(w - 1, int(floor(hi)))
        y0 = max(0, int(np.ceil(ylo))); y1 = min(h - 1, int(floor(yhi)))
        if x0 > x1 or y0 > y1:
            continue
        ar = (xb - xa) * (yc - ya) - (xc - xa) * (yb - ya)
        if abs(ar) < 1e-9:
            continue
        r = 1 / ar
        d1x = (yc - ya) * r; d1y = -(xc - xa) * r; d2x = -(yb - ya) * r; d2y = (xb - xa) * r
        for y in range(y0, y1 + 1):
            w1 = (x0 - xa) * d1x + (y - ya) * d1y; w2 = (x0 - xa) * d2x + (y - ya) * d2y
            for x in range(x0, x1 + 1):
                if w1 >= 0 and w2 >= 0 and w1 + w2 <= 1:
                    z = za + w1 * (zb_ - za) + w2 * (zc - za)
                    if z > zb[y, x]:
                        zb[y, x] = z; idb[y, x] = i
                w1 += d1x; w2 += d2x


@njit(**J)
def sun_at(px, py, pz, ax, ctr, D, NT, beam, t, bias):
    """How much sun reaches a point: canopy pattern times shadow map."""
    u = px * ax[0, 0] + py * ax[0, 1] + pz * ax[0, 2]; v = px * ax[1, 0] + py * ax[1, 1] + pz * ax[1, 2]
    g = tex(NT, 0, u * .052 + .0012 * sin(t * .9), v * .052 + .0010 * sin(t * 1.3 + 1))
    g = (g - .47) * 7
    b = ((u - beam[0]) ** 2 + (v - beam[1]) ** 2) / .20
    if b < 6:
        g += 3 * exp(-b)
    g = 0.0 if g < 0 else (1.0 if g > 1 else g)
    if g == 0:
        return 0.0
    q = SM / (2 * SH)
    cu = ctr[0] * ax[0, 0] + ctr[1] * ax[0, 1] + ctr[2] * ax[0, 2]; cv = ctr[0] * ax[1, 0] + ctr[1] * ax[1, 1] + ctr[2] * ax[1, 2]
    i = int((u - cu + SH) * q + .5); j = int((v - cv + SH) * q + .5)
    if 0 <= i < SM and 0 <= j < SM:
        d = (px - ctr[0]) * ax[2, 0] + (py - ctr[1]) * ax[2, 1] + (pz - ctr[2]) * ax[2, 2]
        if D[j, i] > d + bias:
            return 0.0
    return g


@njit(**J)
def haze(dx, dy, dz, L, sun, O):
    """Colour of the air looking along a direction."""
    c = max(0.0, dx * L[0] + dy * L[1] + dz * L[2])
    g = .55 * c ** 6 + 1.6 * c ** 40
    k = .5 + .5 * max(0.0, dy)
    O[0] = (.20 * k + 1.00 * g) * sun + .020; O[1] = (.27 * k + .66 * g) * sun + .034; O[2] = (.22 * k + .30 * g) * sun + .062


@njit(**J)
def shade(W, Nn, C, UV, T, M, S, idb, zb, cam, R, f, jx, jy, w, h, L, ax, ctr, D, NT, beam, sun, glow, gpos, t, seed, out):
    np.random.seed(seed)
    H = np.zeros(3); H2 = np.zeros(3)
    ST = 10
    for y in range(h):
        for x in range(w):
            sx = (x - jx - w * .5) / f; sy = -(y - jy - h * .5) / f
            dx = R[0, 0] * sx + R[1, 0] * sy + R[2, 0]; dy = R[0, 1] * sx + R[1, 1] * sy + R[2, 1]; dz = R[0, 2] * sx + R[1, 2] * sy + R[2, 2]
            ln = sqrt(dx * dx + dy * dy + dz * dz); dx /= ln; dy /= ln; dz /= ln
            haze(dx, dy, dz, L, sun, H)
            i = idb[y, x]
            if i < 0:                       # far forest: soft layers of trunks and leaves
                dist = 60.0; az = np.arctan2(dx, dz)
                tr = tex(NT, 0, az * 2.3, .31 + dy * .02); tr2 = tex(NT, 0, az * 3.9 + .4, .77 + dy * .02)
                k = 1 - .30 * min(1.0, max(0.0, (tr - .62) * 14)) - .20 * min(1.0, max(0.0, (tr2 - .66) * 14))
                lf = tex(NT, 1, az * 1.7, dy * 1.4); lf2 = tex(NT, 0, az * .8, dy * .9 + .2)
                a = min(1.0, max(0.0, (dy + .02) * 2.4)) * min(1.0, max(0.0, (lf * .6 + lf2 * .6 - .46) * 5))
                k *= 1 - .52 * a
                r = H[0] * k * 1.25; g = H[1] * k * 1.25; b = H[2] * k * 1.2
            else:
                a, bb, c = T[i]; m = M[i]
                ar = (S[bb, 0] - S[a, 0]) * (S[c, 1] - S[a, 1]) - (S[c, 0] - S[a, 0]) * (S[bb, 1] - S[a, 1])
                w1 = ((x - S[a, 0]) * (S[c, 1] - S[a, 1]) - (S[c, 0] - S[a, 0]) * (y - S[a, 1])) / ar
                w2 = ((S[bb, 0] - S[a, 0]) * (y - S[a, 1]) - (x - S[a, 0]) * (S[bb, 1] - S[a, 1])) / ar
                q = 1 / zb[y, x]; w1 *= S[bb, 2] * q; w2 *= S[c, 2] * q; w0 = 1 - w1 - w2
                X = w0 * W[a, 0] + w1 * W[bb, 0] + w2 * W[c, 0]; Y = w0 * W[a, 1] + w1 * W[bb, 1] + w2 * W[c, 1]; Z = w0 * W[a, 2] + w1 * W[bb, 2] + w2 * W[c, 2]
                nx = w0 * Nn[a, 0] + w1 * Nn[bb, 0] + w2 * Nn[c, 0]; ny = w0 * Nn[a, 1] + w1 * Nn[bb, 1] + w2 * Nn[c, 1]; nz = w0 * Nn[a, 2] + w1 * Nn[bb, 2] + w2 * Nn[c, 2]
                cr = w0 * C[a, 0] + w1 * C[bb, 0] + w2 * C[c, 0]; cg = w0 * C[a, 1] + w1 * C[bb, 1] + w2 * C[c, 1]; cb = w0 * C[a, 2] + w1 * C[bb, 2] + w2 * C[c, 2]
                u = w0 * UV[a, 0] + w1 * UV[bb, 0] + w2 * UV[c, 0]; v = w0 * UV[a, 1] + w1 * UV[bb, 1] + w2 * UV[c, 1]
                dist = sqrt((X - cam[0]) ** 2 + (Y - cam[1]) ** 2 + (Z - cam[2]) ** 2)
                spec = 0.0
                if m == 0:                  # soil: two scales of noise for colour and bumps
                    e = .004
                    n0 = tex(NT, 1, u * .9, v * .9); n1 = tex(NT, 1, u * 3.7 + .3, v * 3.7)
                    bx = tex(NT, 1, (u + e) * 3.7 + .3, v * 3.7) - n1; bz = tex(NT, 1, u * 3.7 + .3, (v + e) * 3.7) - n1
                    k = 1.6 * exp(-dist * .25); nx -= bx * k; nz -= bz * k
                    k = (.45 + .75 * n0) * (.55 + .8 * n1); cr *= k; cg *= k; cb *= k
                elif m == 1:                # bark: vertical ridges
                    e = .012
                    wob = .05 * tex(NT, 0, u * .5, v * .7)
                    n1 = tex(NT, 1, (u + wob) * 1.0, v * .16); n2 = tex(NT, 1, (u + wob + e) * 1.0, v * .16); n3 = tex(NT, 1, u * 3, v * 2.2)
                    k = (n2 - n1) * 3.0 * exp(-dist * .10); nx += k * nz; nz -= k * nx; ny += (n3 - .5) * .7
                    n1 = max(0.0, min(1.0, (n1 - .22) * 1.9)); k = (.25 + .95 * n1) * (.65 + .6 * n3); cr *= k; cg *= k; cb *= k
                nl = 1 / sqrt(nx * nx + ny * ny + nz * nz + 1e-12); nx *= nl; ny *= nl; nz *= nl
                view = nx * dx + ny * dy + nz * dz
                if view > 0 and m != 0 and m != 6:
                    nx = -nx; ny = -ny; nz = -nz
                if m == 4:                  # lit letters
                    k = .035 + 3.4 * glow
                    r = cr * k; g = cg * k; b = cb * k * 1.25
                elif m == 5:                # water
                    n0 = tex(NT, 0, u * .55 + t * .045, v * .8 + t * .02) - tex(NT, 0, u * .55 + t * .045 + .006, v * .8 + t * .02)
                    n1 = tex(NT, 0, u * .7 - t * .03, v * .6 - t * .05) - tex(NT, 0, u * .7 - t * .03, v * .6 - t * .05 + .006)
                    nx = n0 * 3.2; nz = n1 * 3.2; nl = 1 / sqrt(nx * nx + 1 + nz * nz); nx *= nl; ny = nl; nz *= nl
                    k = 2 * (dx * nx + dy * ny + dz * nz); rx = dx - k * nx; ry = abs(dy - k * ny); rz = dz - k * nz
                    haze(rx, ry, rz, L, sun, H2); fr = .06 + .94 * (1 - min(1.0, abs(dx * nx + dy * ny + dz * nz))) ** 4
                    vis = sun_at(X, Y, Z, ax, ctr, D, NT, beam, t, .03)
                    s = max(0.0, rx * L[0] + ry * L[1] + rz * L[2]) ** 180 * 14 * vis * sun
                    r = cr + H2[0] * fr * .8 + s; g = cg + H2[1] * fr * .8 + s * .75; b = cb + H2[2] * fr * .85 + s * .45
                else:
                    jr = .010 + .004 * dist
                    vis = sun_at(X + (np.random.random() - .5) * jr, Y + (np.random.random() - .5) * jr, Z + (np.random.random() - .5) * jr,
                                 ax, ctr, D, NT, beam, t, .05 if m == 0 else (.004 if m == 6 else .022))
                    ndl = nx * L[0] + ny * L[1] + nz * L[2]
                    if m == 2 or m == 7:    # leaves let light through, turning it warmer and greener
                        fwd = max(0.0, dx * L[0] + dy * L[1] + dz * L[2])
                        k = max(0.0, ndl) * .8; tl = (.35 + .65 * max(0.0, -ndl)) * (.55 + 1.5 * fwd ** 4)
                        if m == 7:
                            k *= .6; tl *= .75
                        lr = k * cr + tl * cr * 1.35; lg = k * cg + tl * cg * 1.35; lb = k * cb + tl * cb * .55
                    elif m == 6:            # fur: soft wrap plus bright rim against the light
                        k = max(0.0, (ndl + .45) / 1.45); s = (1 - min(1.0, abs(view))) ** 2.5 * max(0.0, dx * L[0] + dy * L[1] + dz * L[2])
                        k += 1.9 * s; lr = cr * k; lg = cg * k; lb = cb * k
                    else:
                        k = max(0.0, ndl); lr = cr * k; lg = cg * k; lb = cb * k
                        if m == 3 or m == 1:
                            hx, hy, hz = L[0] - dx, L[1] - dy, L[2] - dz; hl = 1 / sqrt(hx * hx + hy * hy + hz * hz + 1e-9)
                            spec = max(0.0, (nx * hx + ny * hy + nz * hz) * hl) ** 40 * (.35 if m == 3 else .05)
                    s = vis * sun * 5.2
                    up = .5 + .5 * ny
                    ar_ = (.10 + .20 * up) * (.35 + .65 * sun); ag = (.12 + .27 * up) * (.35 + .65 * sun); ab = (.10 + .30 * up) * (.45 + .55 * sun)
                    r = lr * s + cr * ar_ * 1.5 + spec * s; g = lg * s * .74 + cg * ag * 1.5 + spec * s * .74; b = lb * s * .44 + cb * ab * 1.5 + spec * s * .44
                    if glow > 0:            # light from the sign: five sources along it
                        for j in range(5):
                            gx = gpos[0] + (j - 2) * .55 - X; gy = gpos[1] - Y; gz = gpos[2] - .10 - Z
                            d2 = gx * gx + gy * gy + gz * gz; gl = 1 / sqrt(d2)
                            k = max(.12 if (m == 2 or m == 6) else 0.0, (nx * gx + ny * gy + nz * gz) * gl) * glow * .62 / (.12 + d2)
                            r += cr * k * .75; g += cg * k * .95; b += cb * k * 1.75
                k = exp(-max(0.0, dist - .8) * .036)
                r = r * k + H[0] * (1 - k); g = g * k + H[1] * (1 - k); b = b * k + H[2] * (1 - k)
            # sunbeams: march through the air and add what the sun lights up
            far = min(dist, 15.0); st = far / ST; o = np.random.random(); acc = 0.0
            for j in range(ST):
                s = (j + o) * st
                acc += sun_at(cam[0] + dx * s, cam[1] + dy * s, cam[2] + dz * s, ax, ctr, D, NT, beam, t, .0) * exp(-s * .06)
            c = max(0.0, dx * L[0] + dy * L[1] + dz * L[2])
            acc *= st * sun * (.008 + .048 * c ** 5 + .10 * c ** 24)
            out[y, x, 0] += r + acc; out[y, x, 1] += g + acc * .72; out[y, x, 2] += b + acc * .40


def blur(a, s):
    """Separable gaussian on (h,w,3)."""
    n = int(3 * s) + 1; k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2); k = (k / k.sum()).astype(np.float32)
    for ax in (0, 1):
        p = np.pad(a, [(n, n) if i == ax else (0, 0) for i in range(3)], mode='edge'); o = np.zeros_like(a)
        for i, q in enumerate(k):
            o += q * np.take(p, range(i, i + a.shape[ax]), axis=ax)
        a = o
    return a


def half(a):
    h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2; a = a[:h, :w]
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) * .25


def up(a, h, w):
    y = np.clip((np.arange(h) + .5) * a.shape[0] / h - .5, 0, a.shape[0] - 1); x = np.clip((np.arange(w) + .5) * a.shape[1] / w - .5, 0, a.shape[1] - 1)
    i = np.minimum(y.astype(int), a.shape[0] - 2); j = np.minimum(x.astype(int), a.shape[1] - 2)
    fy = (y - i)[:, None, None].astype(np.float32); fx = (x - j)[None, :, None].astype(np.float32)
    b = a[i] * (1 - fy) + a[i + 1] * fy
    return b[:, j] * (1 - fx) + b[:, j + 1] * fx


def develop(img, exposure, seed, fade=1.0):
    """Bloom, film curve, colour grade, vignette, grain."""
    h, w = img.shape[:2]
    small = half(half(np.minimum(img, 12)))
    s4 = half(half(small))
    bl = .55 * up(blur(small, 2.2 * w / 1280), h, w) + .45 * up(blur(s4, 4.5 * w / 1280), h, w)
    x = (img * .84 + bl * .20) * exposure
    x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)
    x = np.clip(x, 0, 1); x = x * .72 + .28 * x * x * (3 - 2 * x)          # a little more contrast
    l = x.mean(-1, keepdims=True); x = l + (x - l) * 1.14
    x = np.clip(x, 0, 1) ** (1 / 2.2)
    x = x + np.array([.012, .0, -.012], np.float32) * (x - .35)
    yy, xx = np.mgrid[0:h, 0:w]; r = ((xx / w - .5) ** 2 * 1.3 + (yy / h - .5) ** 2 * 1.1)
    x = x * (1 - .62 * r[..., None])
    g = np.random.default_rng(seed).normal(0, .010, (h, w, 1))
    return (np.clip(x * fade + g * fade, 0, 1) * 255 + .5).astype(np.uint8)
