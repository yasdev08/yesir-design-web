"""Every sound here is synthesised with numpy: wind, birds, footsteps, water, the sign, the music."""
import wave
import numpy as np
import film as F
import scene as sc

SR = 44100
rng = np.random.default_rng(4)


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x)
    return np.fft.irfft(X / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6), len(x))


def noise(sec, lo, hi):
    x = band(rng.normal(size=int(sec * SR)), lo, hi); return x / (np.abs(x).max() + 1e-9)


def env(n, a, d):
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)


def times_at(z):
    """When does the squirrel pass distance z?"""
    lo, hi = 0.0, F.DUR
    for _ in range(30):
        m = (lo + hi) / 2; lo, hi = (m, hi) if F.zpos(m) < z else (lo, m)
    return lo


def write(path):
    n = int(F.DUR * SR); t = np.arange(n) / SR; mix = np.zeros((n, 2)); send = np.zeros(n)

    def put(x, at, vol=1.0, pan=0.0, rev=0.0):
        i = int(at * SR)
        if i < 0 or i >= n: return
        x = x[:n - i] * vol; a = (pan + 1) * np.pi / 4
        mix[i:i + len(x), 0] += x * np.cos(a); mix[i:i + len(x), 1] += x * np.sin(a); send[i:i + len(x)] += x * rev

    ts = np.linspace(0, F.DUR, 600)
    curve = lambda f: np.interp(t, ts, [f(q) for q in ts])
    sp = curve(lambda q: F.speed(q) / 4.4); leap = curve(F.in_leap); z = curve(F.zpos)
    in_log = np.clip((z - sc.LOG[0]) / .4, 0, 1) * np.clip((sc.LOG[1] - z) / .4, 0, 1)
    dusk = curve(lambda q: 1 - F.sun_level(q))

    # air: forest wind, plus rushing air that follows the speed
    for c in (0, 1):
        mix[:, c] += noise(F.DUR, 150, 900) * (.045 + .02 * np.sin(.9 * t + c)) * (1 - .6 * in_log)
        mix[:, c] += noise(F.DUR, 300, 2600) * .06 * np.clip(sp, 0, 1.2) ** 2
        mix[:, c] += noise(F.DUR, 90, 420) * .15 * in_log
        mix[:, c] += noise(F.DUR, 250, 1500) * .13 * leap * np.sin(np.pi * np.clip((t - F.LEAP[0]) / 1.65, 0, 1))
        near = np.exp(-((z - sc.STREAM) / 2.6) ** 2)
        mix[:, c] += noise(F.DUR, 500, 5200) * (.11 + .04 * np.sin(7.3 * t + 2 * c) * np.sin(3.1 * t)) * near
    for _ in range(70):                    # bubbles in the stream
        a = rng.uniform(9.3, 13.2); f = rng.uniform(500, 1500); q = np.arange(int(.07 * SR)) / SR
        put(np.sin(2 * np.pi * (f * q + 4000 * q * q)) * env(len(q), .004, .018), a, .05 * np.exp(-((a - 11.2) / 1.1) ** 2), rng.uniform(-.7, .7), .3)

    # birds: short gliding whistles, fewer as the light goes
    for _ in range(26):
        a = rng.uniform(0, 17.5); f0 = rng.uniform(2500, 4600); pan = rng.uniform(-.9, .9); k = rng.integers(2, 6); v = rng.uniform(.012, .034)
        for j in range(k):
            q = np.arange(int(rng.uniform(.05, .13) * SR)) / SR; L = q[-1]
            f = f0 * (1 + .16 * np.sin(np.pi * q / L * rng.choice([1, 2]) + j)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(np.sin(np.pi * q / L), 0, 1) ** 1.5
            put(x, a + j * rng.uniform(.11, .15), v, pan, 1.2)

    # feet: thud plus leaf crunch, hollow knock inside the log
    k0 = int(2.0 / F.STRIDE); k = k0
    while k * F.STRIDE < 52:
        for off, v in ((.45, 1.0), (.52, .8), (.93, .7), (1.0, .6)):
            zz = (k + off) * F.STRIDE; a = times_at(zz)
            if zz < 1.7 or zz > 51.8 or F.LEAP[0] < a < F.LEAP[1] - .05: continue
            m = int(.16 * SR); q = np.arange(m) / SR; v = v * rng.uniform(.75, 1.1)
            wood = sc.LOG[0] < zz < sc.LOG[1]
            put(np.sin(2 * np.pi * (95 * q + 14 * np.exp(-q * 60) / 6)) * env(m, .002, .028), a, .20 * v)
            if wood:
                put((np.sin(2 * np.pi * 312 * q) + .6 * np.sin(2 * np.pi * 498 * q)) * env(m, .001, .030), a, .17 * v, rng.uniform(-.3, .3), .8)
            else:
                g = noise(.16, 1200, 7500) * env(m, .002, .035) * (rng.random(m) > .45); put(g, a, .15 * v, rng.uniform(-.3, .3), .05)
        k += 1
    m = int(.35 * SR); q = np.arange(m) / SR
    put(np.sin(2 * np.pi * 72 * q) * env(m, .002, .07), F.LEAP[1], .42); put(noise(.35, 900, 6500) * env(m, .002, .08), F.LEAP[1], .26)

    # sniffs, chitters, acorn
    for a in (.45, .62, .78, 16.05, 16.2, 16.36):
        put(noise(.09, 1800, 6000) * np.sin(np.pi * np.linspace(0, 1, int(.09 * SR))) ** 2, a, .07)
    for a, c in ((1.28, 5), (18.05, 3), (19.75, 7)):
        for j in range(c):
            q = np.arange(int(.045 * SR)) / SR; f = 1900 + 900 * np.exp(-q * 45) + 90 * j; ph = 2 * np.pi * np.cumsum(f) / SR
            put((np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph)) * np.clip(np.sin(np.pi * q / q[-1]), 0, 1) ** .7, a + j * .078, .060, 0, .3)
    for a, f in ((F.GRAB, 1150), (F.GRAB + .07, 1420)):
        q = np.arange(int(.12 * SR)) / SR; put(np.sin(2 * np.pi * f * q) * env(len(q), .001, .014), a, .22, 0, .4)

    # the sign: relay clicks, then hum
    for d in (0, .20, .48):
        q = np.arange(int(.1 * SR)) / SR; put(noise(.1, 1500, 9000) * env(len(q), .0005, .006), F.LIGHT + d, .25, 0, .5)
        put(np.sin(2 * np.pi * 100 * q) * env(len(q), .001, .04), F.LIGHT + d, .2)
    gl = curve(F.glow_level); hum = sum(np.sin(2 * np.pi * 100 * h * t) / h ** 1.3 for h in (1, 2, 3, 4, 6))
    mix += (hum * gl * .011)[:, None]

    # music: soft plucks over a pad, two bars per chord; opens up when the sign lights
    note = lambda s: 220 * 2 ** (s / 12)
    chords = [(0, 3, 7, 10), (-4, 0, 3, 7), (3, 7, 10, 14), (-2, 2, 5, 9)]; beat = .4583
    def pluck(f, d=.55):
        q = np.arange(int(2.0 * SR)) / SR
        return sum(np.sin(2 * np.pi * f * h * q * (1 + .0004 * h * h)) * np.exp(-q * (1.4 + h) / d) / h ** 1.6 for h in range(1, 6)) * np.minimum(1, q / .004)
    for i in range(int((F.LEAP[0] - 2) / (beat / 2)) + 1):
        a = 2.0 + i * beat / 2; c = chords[(i // 16) % 4]; s = c[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] + 12 * (i % 8 in (3, 6))
        put(pluck(note(s), .35), a, .055 * min(1, .35 + i / 24), .5 * np.sin(i * 1.7), .5)
        if i % 4 == 0: q = np.arange(int(.5 * SR)) / SR; put(np.sin(2 * np.pi * (48 * q - 5 * np.exp(-q * 30))) * env(len(q), .002, .12), a, .20 * min(1, i / 16))
    for i in range(int((15.6 - F.LEAP[1]) / (beat / 2)) + 1):
        a = F.LEAP[1] + i * beat / 2; c = chords[(2 + i // 8) % 4]; s = c[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] + 12 * (i % 8 in (3, 6))
        put(pluck(note(s), .35), a, .055, .5 * np.sin(i * 1.7), .5)
        if i % 4 == 0: q = np.arange(int(.5 * SR)) / SR; put(np.sin(2 * np.pi * (48 * q - 5 * np.exp(-q * 30))) * env(len(q), .002, .12), a, .20)
    def pad(notes, a, d, v):
        q = np.arange(int(d * SR)) / SR; e = np.clip(np.sin(np.pi * q / d), 0, 1) ** .8
        for j, s in enumerate(notes):
            for de in (-.18, .18):
                f = note(s) * 2 ** (de / 24)
                put(sum(np.sin(2 * np.pi * f * h * q + j) / h ** 2.2 for h in (1, 2, 3, 4)) * e, a, v, .6 * np.sign(de), .5)
    pad((-12, 0, 7), 0, 4.5, .020); pad((-16, -4, 3), 3.5, 4.5, .020); pad((-9, 3, 10), 7, 4, .020)
    pad((3, 10, 14, 19), F.LEAP[0] - .1, 2.2, .034)
    pad((-14, -2, 5), 12, 4, .020); pad((-12, 0, 3, 7), 15.4, 3.8, .022)
    pad((-9, 3, 7, 10, 15), F.LIGHT + .35, 4.2, .040)
    for j, s in enumerate((3, 10, 15, 19, 22, 27)): put(pluck(note(s), .9), F.LIGHT + .48 + j * .11, .085, -.5 + .2 * j, .9)

    # space: reverb by convolution with decaying noise
    m = int(1.6 * SR); size = 1 << int(np.ceil(np.log2(n + m))); X = np.fft.rfft(send, size)
    for c in (0, 1):
        ir = band(rng.normal(size=m), 200, 5000) * np.exp(-np.arange(m) / SR / .38); ir /= np.sqrt((ir ** 2).sum())
        mix[:, c] += np.fft.irfft(X * np.fft.rfft(ir, size), size)[:n] * .42
    fade = np.clip(t / .5, 0, 1) * np.clip((F.DUR - t) / .8, 0, 1)
    mix = np.tanh(mix * fade[:, None] * (.8 / np.percentile(np.abs(mix), 99.9)) * 1.1) * .9
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
