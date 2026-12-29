"""How a sword hit gets its weight: the same swing every time, one more layer each time.

  python hit.py                full film, 1080x1920 -> out/sword_hit.mp4
  python hit.py --draft        quick small version
  python hit.py --still .7 5   single frames
"""
import argparse, os, subprocess, time
from concurrent.futures import ProcessPoolExecutor
import multiprocessing as mp
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import scene as sc
import guardian as g
import styles
from ad import FONT

FPS, STEP, HIT, STOP = g.FPS, 2.0, .80, .125                 # seconds per step, moment of contact, length of the freeze
LAYERS = [('Animation only', 'the swing, and nothing else'), ('+ Reaction', 'the target rocks back'), ('+ Hit-stop', 'both freeze for 3 frames'), ('+ Slash trail', 'the eye can follow the blade'),
          ('+ Sparks & flash', 'energy leaves the impact'), ('+ Camera shake', 'the viewer feels it too'), ('+ Sound', 'swing, crack, thump, ring')]
REACT, FREEZE, TRAIL, SPARKS, SHAKE, SOUND = range(1, 7)
SLOW = 3.4                                                    # the slow replay, then two at full speed
DUR = STEP * len(LAYERS) + SLOW + 2 * 1.5
O, A0 = np.array([0, g.ROOFS[-1][2], 114.7]), 60.0            # on the watchtower deck; A0 moves the city to 'power back on'
W = lambda p: O + np.asarray(p, float) * [-1, 1, 1]           # (screen right, up, towards the viewer) to world


def when(t):
    """Film time -> (which step, seconds into the swing, seconds since contact on the viewer's clock, number of layers)."""
    n = len(LAYERS)
    if t < n * STEP: k = int(t / STEP); u, sp = t - k * STEP, 1.
    elif t < n * STEP + SLOW: k = n; sp = .32; u = .42 + (t - n * STEP) * sp if t - n * STEP < 2.4 else .42 + 2.4 * sp + (t - n * STEP - 2.4) * .9
    else: q = t - n * STEP - SLOW; k = n + 1 + min(1, int(q / 1.5)); u, sp = q - 1.5 * (k - n - 1) + .28, 1.
    lay = min(k, SOUND); since = u - HIT
    if lay >= FREEZE and u > HIT: u = max(HIT, u - (STOP if sp == 1 else STOP * .5))
    return k, u, since, lay


# --------------------------------------------------------------- the swing
def keyed(K, t):
    K = np.asarray(K, float); i = int(np.clip(np.searchsorted(K[:, 0], t) - 1, 0, len(K) - 2)); a, b = K[i], K[i + 1]; u = np.clip((t - a[0]) / (b[0] - a[0]), 0, 1); u = u * u * (3 - 2 * u); return a[1:] + (b[1:] - a[1:]) * u


#          time  hips x,y   lean  hands: right, up, near   blade angle   front foot  back foot
SWING = [(.00, -.62, .90, .05, .34, 1.16, .20, 62, -.34, -.92), (.18, -.64, .89, .03, .28, 1.20, .20, 74, -.34, -.92), (.50, -.80, .84, -.20, -.16, 1.74, .16, 152, -.40, -1.02), (.66, -.78, .83, -.23, -.20, 1.78, .16, 162, -.32, -1.02),
         (.80, -.34, .80, .26, .50, 1.22, .27, -3, .12, -.96), (.90, -.26, .75, .42, .46, .82, .30, -48, .14, -.94), (1.08, -.28, .75, .40, .38, .76, .30, -58, .14, -.92), (1.55, -.60, .89, .07, .34, 1.14, .20, 58, -.32, -.92), (2.6, -.62, .90, .05, .34, 1.16, .20, 62, -.34, -.92)]


def pose(u):
    a = keyed(SWING, u)
    if .66 < u < .90:                                         # the strike snaps instead of easing: slow start, fastest at contact
        b, c = np.array(SWING[3]), np.array(SWING[4 if u <= .80 else 5]); q = np.clip((u - .66) / .14, 0, 1) ** 2.2 if u <= .80 else 1 - (1 - (u - .80) / .10) ** 2
        if u > .80: b = np.array(SWING[4])
        a = (b + (c - b) * q)[1:]
    hx, hy, lean, dx, dy, dz, ang, ff, bf = a; hy += .008 * np.sin(5 * u); an = np.radians(ang); H = np.array([hx + dx, dy, dz]); D = np.array([np.cos(an), np.sin(an), .05 + .10 * np.cos(an)]); D /= np.linalg.norm(D)
    return np.array([hx, hy, 0]), lean, H, D, ff, bf


def rock(since):
    """How far the dummy leans after the hit: a stiff spring."""
    s = since - .0; return 0. if s <= 0 else .46 * np.sin(11.5 * s) * np.exp(-3.4 * s)


# ------------------------------------------------------------ bodies, built from tapered tubes
def tube(p0, p1, prof, col, seg=14, m=9, flat=1.):
    """prof: (radius, 0..1 along the bone) pairs. World positions."""
    p0, p1 = W(p0), W(p1); d = p1 - p0; L = np.linalg.norm(d); d = d / L; e = np.cross(d, [0, 0, 1.]); e = e / np.linalg.norm(e) if np.linalg.norm(e) > 1e-3 else np.array([1., 0, 0]); f = np.cross(d, e); V, N, T = sc.lathe([[r, h * L] for r, h in prof], seg); B = np.stack([e, d, f]); s = np.array([1, 1, flat])
    N = N / s; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; return ((V * s) @ B + p0, N @ B, np.tile(np.asarray(col, float), (len(V), 1)), T, m)


def ball(c, r, col, m=9, n=10): V, N, T = sc.ellipsoid(W(c), np.asarray(r, float) * np.ones(3), n); return (V, N, np.tile(np.asarray(col, float), (len(V), 1)), T, m)
def limb(r0, r1): return [[.001, -.03], [r0 * .8, -.02], [r0, .06], [r1 * 1.05, .9], [r1 * .8, 1.02], [.001, 1.03]]


def joint(a, b, l0, l1, bend):
    """Two bones from a to b; bend says which way the elbow or knee points."""
    d = b - a; L = min(np.linalg.norm(d), (l0 + l1) * .999); d = d / (np.linalg.norm(d) + 1e-9); x = (l0 * l0 - l1 * l1 + L * L) / (2 * L); h = np.sqrt(max(0, l0 * l0 - x * x)); q = np.asarray(bend, float); q = q - d * (q @ d); q /= np.linalg.norm(q) + 1e-9; return a + d * x + q * h, a + d * L


INDIGO, LINEN, SKIN, HAIR, BRASS, DARK, OCHRE, LEATHER, STEEL, STRAW = [.045, .085, .34], [.62, .56, .45], [.30, .145, .075], [.030, .020, .022], [.62, .37, .11], [.050, .050, .075], [.72, .36, .06], [.17, .08, .04], [.62, .70, .80], [.60, .42, .17]


def hero(u, s):
    hip, lean, H, D, ff, bf = pose(u); up = np.array([np.sin(lean), np.cos(lean), 0]); chest = hip + up * .46; neck = hip + up * .57; head = neck + np.array([.045 + .5 * np.sin(lean) * .10, .165, 0]); P = []
    for f, d, k in ((bf, -.10, 0), (ff, .12, 1)):             # legs, wrapped shins, boots
        lift = .10 * np.exp(-((u - .73) / .05) ** 2) * k; a = hip + [0, -.02, d * .8]; F = np.array([f, .10 + lift, d]); kn, F = joint(a, F, .44, .43, [1, .15, 0]); P += [tube(a, kn, limb(.095, .066), DARK), tube(kn, F, limb(.064, .042), LINEN if k else np.array(LINEN) * .8), ball(kn, .062, DARK), ball(F + [.055, -.055, 0], [.125, .050, .055], LEATHER)]
    P.append(tube(hip - up * .10, chest + up * .10, [[.001, -.02], [.17, 0], [.150, .22], [.128, .36], [.158, .72], [.150, .90], [.07, 1.0], [.001, 1.01]], INDIGO, 20, flat=.86)); P.append(tube(hip + up * .045, hip + up * .105, [[.13, 0], [.146, .1], [.146, .9], [.13, 1]], LEATHER, 20, flat=.88))
    for q, a in enumerate((-.9, -.3, .35, .95)):              # short coat panels swing late
        late = pose(max(0, u - .07))[0][0] - hip[0]; b = hip + [.13 * np.sin(a), -.06, .10 * np.cos(a)]; e = b + [.10 * np.sin(a) + late * 1.1, -.30, .05 * np.cos(a)]; P.append(tube(b, e, [[.001, 0], [.075, .02], [.095, .9], [.001, 1]], np.array(INDIGO) * (.8 + .2 * (q % 2)), 10, flat=.45))
    P += [tube(chest + up * .05, head, [[.052, 0], [.050, 1]], SKIN, 12), ball(head + [.005, .02, 0], [.092, .118, .084], SKIN, n=14), ball(head + [.094, .000, 0], [.018, .020, .016], SKIN), ball(head + [.066, .032, .056], [.013, .017, .012], HAIR), ball(head + [.030, -.002, .080], [.012, .026, .012], np.array(SKIN) * .8)]
    for i in range(26):                                      # a head of tight curls
        z = 1 - 2 * (i + .5) / 26; a = i * 2.4; v = np.array([np.sqrt(1 - z * z) * np.cos(a), z, np.sqrt(1 - z * z) * np.sin(a)])
        if v[1] > -.25 and v[0] < .42 + .5 * v[1]: P.append(ball(head + [-.018, .045, 0] + v * [.100, .112, .094], .046, HAIR, n=6))
    P.append(tube(neck + [-.02, -.05, 0], neck + [.012, .035, 0], [[.06, -.1], [.098, .2], [.100, .6], [.066, 1.1]], OCHRE, 16)); tail = [neck + [-.08, 0, .02]]
    for k in range(1, 6): q = pose(max(0, u - .045 * k)); b = q[0] + np.array([np.sin(q[1]), np.cos(q[1]), 0]) * .57; tail.append(b + [-.08 - .105 * k, -.022 * k + .022 * np.sin(9 * u - k * 1.1), .02])
    for a, b, k in zip(tail, tail[1:], range(5)): P.append(tube(a, b, [[.001, -.12], [.040 - .003 * k, 0], [.037 - .003 * k, 1], [.001, 1.12]], OCHRE, 8, flat=.35))
    for d, off, bend in ((-.15, -.05, [-.2, -1, -.5]), (.16, .055, [-.25, -1, .7])):         # both hands on the grip
        sh = chest + up * .045 + [0, 0, d]; el, h = joint(sh, H + D * off, .30, .30, bend); P += [ball(sh, .074, INDIGO), tube(sh, el, limb(.068, .054), INDIGO), tube(el, h, limb(.050, .034), LINEN), ball(h, [.042, .042, .040], LEATHER)]
    P += [tube(H - D * .13, H + D * .13, [[.001, -.12], [.026, -.08], [.026, .02], [.016, .06], [.016, 1]], LEATHER, 8)]; n = np.cross(D, [0, 0, 1.]); n /= np.linalg.norm(n); g0 = H + D * .13; P.append(tube(g0 - n * .105, g0 + n * .105, [[.001, 0], [.018, .04], [.014, .5], [.018, .96], [.001, 1]], BRASS, 8)); P.append(tube(g0, g0 + D * .92, [[.030, 0], [.031, .5], [.027, .88], [.001, 1]], STEEL, 4, flat=.30))
    bp = hip + [-.10, .02, .17]; V, N, C, T, m = s['lantern']; sw = .5 * (pose(max(0, u - .10))[0][0] - hip[0]) * 3; c, q = np.cos(sw), np.sin(sw); R = np.array([[c, q, 0], [-q, c, 0], [0, 0, 1]]); P.append((V @ R * .85 + W(bp), N @ R, C, T, m))
    return P, W(bp + [0, -.16, .03]), (g0, g0 + D * .92)


def dummy(lean):
    c, s = np.cos(lean), np.sin(lean); base = np.array([.92, 0, 0]); q = lambda a, y, d=0.: base + [a * c + y * s, y * c - a * s, d]; P = [tube(base + [0, .0, 0], base + [0, .10, 0], [[.001, 0], [.30, .01], [.28, .8], [.10, 1]], LEATHER, 16), tube(q(0, .05), q(0, 1.72), [[.045, 0], [.045, 1]], np.array(LEATHER) * 1.3, 10)]
    P += [tube(q(0, .62), q(0, 1.34), [[.001, 0], [.15, .02], [.205, .25], [.215, .6], [.17, .95], [.001, 1]], STRAW, 18), tube(q(-.02, 1.20, -.46), q(-.02, 1.20, .46), [[.001, 0], [.055, .02], [.055, .98], [.001, 1]], np.array(STRAW) * .85, 10), ball(q(0, 1.55), [.125, .145, .125], np.array(STRAW) * 1.1, n=12)]
    for y in (.80, 1.13): P.append(tube(q(0, y - .02), q(0, y + .03), [[.19, 0], [.222, .1], [.222, .9], [.19, 1]], LEATHER, 18))
    P.append(tube(q(0, 1.655), q(0, 1.72), [[.001, -.1], [.15, 0], [.15, .5], [.05, 1.6], [.001, 1.7]], [.30, .11, .08], 14)); return P


# --------------------------------------------------------------- the layers
R0 = np.random.default_rng(8); SP = R0.uniform(0, 1, (90, 6)); PT = np.array([.76, 1.17, .30])
def flat(V, T, col): V = np.asarray(V, float); return (V, np.zeros_like(V), np.tile(np.asarray(col, float), (len(V), 1)), np.asarray(T), g.GLOW)


def trail(u):
    """A crescent swept by the outer half of the blade."""
    if not .66 < u < 1.02: return []
    ts = np.linspace(max(.67, u - .085), u, 16); fade = np.clip((1.02 - u) / .12, 0, 1); I, E = [], []
    if fade <= 0 or ts[-1] - ts[0] < .003: return []
    for k, q in enumerate(ts): _, _, H, D, _, _ = pose(q); a = (k / 15) ** 1.3 * fade; tip = H + D * 1.06; E.append(W(tip)); I.append(W(tip - D * .50 * a - D * .002))
    return [flat(np.concatenate([I, E]), [q for k in range(15) for q in ((k, k + 1, 16 + k), (k + 1, 17 + k, 16 + k))], [1.5, 2.6, 3.4])]


def burst(since, R):
    """Flash star for three frames, then sparks that fall."""
    out = []
    if 0 <= since < .13:
        k = 1 - since / .13; n = 9; a = np.arange(2 * n) * np.pi / n + .2; r = np.where(np.arange(2 * n) % 2, .10, .52 - .14 * (np.arange(2 * n) % 4 == 2)) * (.55 + .6 * k); C = W(PT + [0, 0, .14]); V = np.concatenate([[C], C + np.cos(a)[:, None] * r[:, None] * R[0] + np.sin(a)[:, None] * r[:, None] * R[1]]); out.append(flat(V, [(0, 1 + i, 1 + (i + 1) % (2 * n)) for i in range(2 * n)], [7, 5.2, 2.4]))
    s = max(0, since - .02)
    if 0 < s < .75:
        a = -.9 + 2.5 * SP[:, 0]; v = 1.6 + 4.2 * SP[:, 1] ** 1.5; vel = np.stack([v * np.cos(a), v * np.sin(a) + .6, 1.6 * (SP[:, 2] - .35)], -1); dr = (1 - np.exp(-3.0 * s)) / 3.0; X = PT + vel * dr + [0, -2.4 * s * s, 0]; nv = vel * np.exp(-3.0 * s) + [0, -4.8 * s, 0]; on = (s < .25 + .5 * SP[:, 3]) & (X[:, 1] > .02); V, T = [], []
        for x, w, q in zip(X[on], nv[on], SP[on, 4]):
            d = w / (np.linalg.norm(w) + 1e-6); L = .014 + .022 * np.linalg.norm(w); n = np.array([-d[1], d[0], 0]) * (.007 + .006 * q) * (1 - s); b = len(V); V += [W(x - d * L), W(x - n), W(x + d * L * .4), W(x + n)]; T += [(b, b + 1, b + 2), (b, b + 2, b + 3)]
        if V: out.append(flat(V, T, [6, 2.9, .7]))
    return out


def kick(since): return 0. if since < 0 else np.exp(-since * 8.5)


def camera(t):
    k, u, since, lay = when(t - A0); p = O + [0, 1.22, 3.75]; yaw, pitch, roll = np.pi + .012 * np.sin(.6 * t), -.015, 0.
    p[0] += -.13 - .04 * np.sin(.5 * t)
    if lay >= SHAKE: q = kick(since); f = np.floor(since * FPS); yaw += .040 * q * np.sin(f * 2.6 + .5); pitch += .046 * q * np.cos(f * 2.1); roll = .045 * q * np.sin(f * 2.9 + 1); p = p + np.array([-.10, -.02, -.22]) * q
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll); F = np.array([sy * cp, sp, cy * cp]); r = np.array([cy, 0, -sy]); U = np.cross(F, r); return p, np.stack([r * cr + U * sr, U * cr - r * sr, F]), yaw


def body(t, cam, R, yaw, s, tall):
    k, u, since, lay = when(t - A0); P, LP, _ = hero(u, s); w = u - HIT; P = P + dummy(rock(w) if lay >= REACT else 0.)
    if lay >= TRAIL: P = P + trail(u)
    if lay >= SPARKS: P = P + burst(since if k != len(LAYERS) else since * .55, R)
    for a, r in ((pose(u)[0][0] + .02, .52), (.92, .36)): an = np.arange(20) * np.pi / 10; V = np.concatenate([[W([a, .012, 0])], W(np.stack([a + r * np.cos(an), 0 * an + .012, .24 * np.sin(an)], -1))]); P.append((V, np.tile([0, 1., 0], (21, 1)), np.full((21, 3), .010), np.array([(0, 1 + i, 1 + (i + 1) % 20) for i in range(20)]), g.CLOTH))
    return P, LP


# our stage instead of the rooftop run, drawn by the same toon renderer
g.camera, g.body, g.zed = camera, body, lambda t: 118.0
g.floor_y = lambda t: (O[1], 0.)
g.title, g.fire = (lambda t: 1.0), (lambda t: .30)
styles.DUR, styles.birds, styles.papers, styles.embers = 1e9, (lambda t, cam: []), (lambda t, cam: []), (lambda t, cam, R, LP: [])


class Stage(styles.Styled):
    def lens(self, t, tall):
        k, u, since, lay = when(t - A0); return 23.0 - (1.5 * kick(since) if lay >= SHAKE else 0) - (1.2 if k == len(LAYERS) else 0)


def words(img, t):
    k, u, since, lay = when(t); n = len(LAYERS); h, w = img.shape[:2]; o = Image.fromarray(img).convert('RGBA'); d = ImageDraw.Draw(o); F = lambda s: ImageFont.truetype(FONT, max(8, round(w * s))); pen = max(1, round(w * .005)); ink = (14, 10, 34, 255); start = k * STEP if k < n else n * STEP + (SLOW if k > n else 0); a = 1 - (1 - np.clip((t - start) / .22, 0, 1)) ** 3
    big, small = LAYERS[k] if k < n else (('All together', 'slow motion') if k == n else ('All together', 'full speed'))
    d.text((w / 2, h * .125 + (1 - a) * w * .03), big, (255, 214, 120) if k else (255, 250, 236), font=F(.088), anchor='mt', stroke_width=pen, stroke_fill=ink); d.text((w / 2, h * .185), small, (255, 250, 236), font=F(.046), anchor='mt', stroke_width=pen, stroke_fill=ink)
    for i in range(n):                                       # one pip per layer
        x = w * (.5 + (i - (n - 1) / 2) * .075); r = w * (.022 if i == k else .016); y = h * .236; on = i <= lay; d.ellipse([x - r, y - r, x + r, y + r], (255, 196, 84, 255) if on else (30, 34, 78, 255), ink, pen)
    return np.asarray(o.convert('RGB'))


def write_sound(path):
    from sound_kit import SR, noise, env, reverb, save
    n = int(DUR * SR); t = np.arange(n) / SR; mix = np.zeros((n, 2)); send = np.zeros(n); q_ = lambda d: np.arange(int(d * SR)) / SR; note = lambda s: 146.83 * 2 ** (s / 12); sin = lambda f, q: np.sin(2 * np.pi * f * q)

    def put(x, at, vol=1., pan=0., rev=0.):
        i = int(at * SR)
        if 0 <= i < n: x = x[:n - i] * vol; a = (pan + 1) * np.pi / 4; mix[i:i + len(x), 0] += x * np.cos(a); mix[i:i + len(x), 1] += x * np.sin(a); send[i:i + len(x)] += x * rev

    def swing(at, slow=1.): x = noise(.34 * slow, 350 / slow, 3600 / slow); u = np.linspace(0, 1, len(x)); put(x * u ** 2.5 * np.clip((1 - u) * 12, 0, 1), at - .32 * slow, .55, -.25, .15)

    def impact(at, low=1.):
        q = q_(.6); put(np.sin(2 * np.pi * (48 * low * q - 3.0 * np.exp(-q * 34))) * np.exp(-q * 7.5), at, 1.15, 0, .12)                         # thump
        put(noise(.16, 900, 9000) * env(int(.16 * SR), .0004, .018), at, .95, .1, .3); put(noise(.4, 220, 1500) * env(int(.4 * SR), .002, .07), at + .008, .60, .15, .25)      # crack, then straw
        q = q_(1.6); put(sum(sin(f, q) * np.exp(-q * (2.6 + i)) for i, f in enumerate((1240, 2017, 3180, 4630))) * np.minimum(1, q / .001), at + .004, .060, -.1, .8)      # the blade rings
    def bass(s, d=.4): q = q_(d); f = note(s); return sum(sin(f * h, q) * np.exp(-q * (3 + 2 * h)) / h ** 1.2 for h in range(1, 6)) * np.minimum(1, q / .006)
    for c in (0, 1): mix[:, c] += noise(DUR, 120, 700)[:n] * .03
    beat, walk = .5, (0, 3, 5, 6, 7, 5, 3, -2); end = len(LAYERS) * STEP
    for k in range(int(DUR / beat)):                          # a quiet bed, so the swings before the sound layer feel empty
        a = k * beat; v = 1. if a < end - STEP or a >= end + SLOW else .45; put(bass(walk[k % 8] - 24), a, .17 * v); put(noise(.12, 6000, 13000) * env(int(.12 * SR), .001, .02), a + beat / 2, .025 * v, .3, .2)
    for k in range(len(LAYERS)):
        q = q_(.25); put(sin(note(24 + (0, 3, 5, 7, 10, 12, 15)[k]), q) * np.exp(-q * 14), k * STEP + .02, .05, 0, .5)
    s = SOUND * STEP + HIT; swing(s); impact(s); s = end + (HIT - .42) / .32; swing(s, 2.4); impact(s, .8)
    for k in range(2): s = end + SLOW + 1.5 * k + HIT - .28; swing(s); impact(s, 1 + .06 * k)
    save(path, mix, reverb(send, n), t, DUR)


_r = None


def _init(*a):
    global _r; _r = Stage(WORLD, *a)


def _job(a):
    i, p = a
    if not os.path.exists(p): Image.fromarray(words(_r.frame(i, A0 + i / FPS), i / FPS)).save(p + '.tmp', 'PNG', compress_level=1); os.replace(p + '.tmp', p)
    return i


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--still', nargs='*', type=float); p.add_argument('--draft', action='store_true'); p.add_argument('--size', default='1080x1920'); p.add_argument('--samples', type=int, default=6); p.add_argument('--workers', type=int, default=os.cpu_count())
    a = p.parse_args(); w, h = map(int, a.size.split('x')); ns = a.samples
    if a.draft: w, h, ns = 360, 640, 3
    WORLD = g.build(); d = os.path.join(g.OUT, 'hit_still' if a.still is not None else f'hit_{w}x{h}_{ns}'); os.makedirs(d, exist_ok=True); jobs = [(round(q * FPS), os.path.join(d, f'{q:05.2f}.png')) for q in a.still] if a.still is not None else [(i, os.path.join(d, f'{i:04d}.png')) for i in range(int(DUR * FPS))]
    if a.still is not None: [os.remove(q) for _, q in jobs if os.path.exists(q)]
    t0 = time.time()
    with ProcessPoolExecutor(a.workers, mp.get_context('fork'), _init, (w, h, ns, 'toon')) as ex:
        for n, i in enumerate(ex.map(_job, jobs), 1):
            if n % 24 == 0 or n == len(jobs): e = time.time() - t0; print(f'{n}/{len(jobs)} frames, {e:.0f}s elapsed, about {e / n * (len(jobs) - n):.0f}s left', flush=True)
    if a.still is None:
        wav = os.path.join(g.OUT, 'hit.wav'); write_sound(wav); mp4 = os.path.join(g.OUT, 'sword_hit' + ('_draft' if a.draft else '') + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], check=True); print(mp4)
