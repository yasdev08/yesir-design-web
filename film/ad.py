"""YESIR DESIGN ad: an 11.5 s vertical toon cut of Lampkeeper, cut on the beat.

  python ad.py                 full ad, 1080x1920 -> out/yesir_ad.mp4
  python ad.py --draft         quick small version
  python ad.py --still 1 5 11  single frames (times in the ad)
"""
import argparse, os, subprocess, time
from concurrent.futures import ProcessPoolExecutor
import multiprocessing as mp
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import guardian as g
import engine as en
import styles

FPS, HERE = g.FPS, os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '..', 'print', 'papeterie', 'source', 'fonts', 'Bricolage-600.ttf')
SIGN, LINES = 'YESIR DESIGN', (('Enseignes lumineuses', 1.0), ('& lettres 3D', 1.0), ('Oran  ·  0555 34 37 65', .62))
# (start in the ad, first and last moment of the film shown): blackout, two runs, the lamp, the turn, the sign
CUTS = [(0.0, .75, 1.95), (1.0, 7.0, 8.9), (2.5, 10.9, 12.8), (4.0, 14.75, 16.9), (6.0, 16.9, g.LIT), (8.5, g.LIT, 23.9)]
DUR, TEXT = 11.5, 9.5
ENDS = [c[0] for c in CUTS[1:]] + [DUR]


def film_time(t):
    k = max(i for i, c in enumerate(CUTS) if t >= c[0] - 1e-9); s, a, b = CUTS[k]
    return a + (b - a) * (t - s) / (ENDS[k] - s)


def ad_times(q):
    """When a moment of the film is on screen in the ad."""
    return [s + (q - a) / (b - a) * (e - s) for (s, a, b), e in zip(CUTS, ENDS) if a <= q < b]


def lettering():
    f = ImageFont.truetype(FONT, 92); im = Image.new('L', (1400, 120), 0); d = ImageDraw.Draw(im); x = 104      # the first 88 columns are lantern-coloured, so leave them empty
    for ch in SIGN: d.text((x, 4), ch, 255, font=f, stroke_width=2, stroke_fill=255); x += d.textlength(ch, font=f) + 7
    return np.asarray(im)[:, :int(x) + 97] > 128


g.lettering = lettering


def caption(img, t):
    """Two lines and a phone number in the empty sky, clear of TikTok's own buttons."""
    if t < TEXT: return img
    h, w = img.shape[:2]; k = min(w * .080, h * .09); y = h * .17; o = Image.fromarray(img).convert('RGBA')
    for n, (s, size) in enumerate(LINES):
        a = np.clip((t - TEXT - .18 * n) / .30, 0, 1); a = 1 - (1 - a) ** 3; f = ImageFont.truetype(FONT, round(k * size)); lay = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(lay); c = (255, 214, 120) if n == 2 else (255, 250, 236)
        y += k * .35 * (n == 2); d.text((w / 2, y + (1 - a) * k * .5), s, c + (round(255 * a),), font=f, anchor='mt', stroke_width=max(1, round(k * .05)), stroke_fill=(14, 10, 34, round(255 * a))); o.alpha_composite(lay); y += k * 1.18 * size
    return np.asarray(o.convert('RGB'))


def glow(img, t):
    """Warm light in the letters and a halo around them."""
    on = g.title(film_time(t))
    if not on: return img
    h, w = img.shape[:2]; x = img.astype(np.float32) / 255; y = np.linspace(0, 1, h)[:, None]; m = (np.clip((x.mean(-1) - .74) * 9, 0, 1) * ((y > .415) & (y < .478)))[..., None].astype(np.float32); halo = en.up(en.blur(en.half(en.half(en.half(m))), 5 * h / 1920), h, w) + .8 * en.up(en.blur(en.half(en.half(en.half(m))), 1.6 * h / 1920), h, w)
    x = x * (1 - m) + m * np.array([1.0, .93, .70]) + on * (1 - m) * halo * np.array([1.0, .60, .18]) * .75
    return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)


def write_sound(path):
    from sound_kit import SR, noise, env, reverb, save
    r = np.random.default_rng(5); n = int(DUR * SR); t = np.arange(n) / SR; mix = np.zeros((n, 2)); send = np.zeros(n); q_ = lambda d: np.arange(int(d * SR)) / SR; note = lambda s: 146.83 * 2 ** (s / 12); sin = lambda f, q: np.sin(2 * np.pi * f * q)

    def put(x, at, vol=1., pan=0., rev=0.):
        i = int(at * SR)
        if 0 <= i < n: x = x[:n - i] * vol; a = (pan + 1) * np.pi / 4; mix[i:i + len(x), 0] += x * np.cos(a); mix[i:i + len(x), 1] += x * np.sin(a); send[i:i + len(x)] += x * rev

    def keys(s, d=1.4): q = q_(d); f = note(s); return sum(sin(f * h * (1 + .0004 * h * h), q) * np.exp(-q * (1.2 + .8 * h)) / h ** 1.7 for h in range(1, 8)) * np.minimum(1, q / .004) * np.clip((d - q) / .05, 0, 1)
    def bass(s, d=.26): q = q_(d); f = note(s); return sum(sin(f * h, q) * np.exp(-q * (2.6 + 2.2 * h)) / h ** 1.1 for h in range(1, 7)) * np.minimum(1, q / .006) * np.clip((d - q) / .04, 0, 1)
    def kick(): q = q_(.45); return np.sin(2 * np.pi * (55 * q - 2.2 * np.exp(-q * 32))) * np.exp(-q * 9)
    def whoosh(d, lo, hi): x = noise(d, lo, hi); u = np.linspace(0, 1, len(x)); return x * np.sin(np.pi * u ** 1.8) ** 2
    def pad(notes, a, d, v): q = q_(d); e = np.clip(np.sin(np.pi * q / d), 0, 1) ** .6; [put(sum(sin(note(s + de) * h, q) / h ** 2 for h in (1, 2, 3, 4)) * e, a, v, np.sign(de) * .6, .5) for s in notes for de in (-.08, .08)]
    for c in (0, 1): mix[:, c] += noise(DUR, 120, 900)[:n] * (.05 + .06 * ((t > 1) & (t < 4)))
    for off in ad_times(g.OFF):                             # power dies, windows click off
        q = q_(1.0); put(np.sin(2 * np.pi * np.cumsum(230 * np.exp(-q * 2.2) + 30) / SR) * np.exp(-q * 2.4) * np.minimum(1, q / .01), off, .30, 0, .5); [put(noise(.05, 1200, 8000) * env(int(.05 * SR), .0005, .005), off + k * .04, .10, r.uniform(-.9, .9), .5) for k in range(12)]
    for c in CUTS[1:4]: put(whoosh(.40, 500, 5000), c[0] - .26, .28, 0, .3)
    put(whoosh(.75, 300, 3500), 6.0, .40, 0, .4)
    walk = (0, 3, 5, 6, 7, 10, 7, 5, 3, 5, 6, 7)
    for k in range(12): a = 1 + k * .25; put(bass(walk[k] - 24), a, .44); put(noise(.2, 5200, 13000) * env(int(.2 * SR), .001, .03), a + (.04 if k % 2 else 0), .07, .3, .2)
    for a in (1, 2, 2.5, 3, 3.5, 4): put(kick(), a, .55, 0, .1)
    for a in (1.5, 2.25, 3.0, 3.75): put(noise(.18, 900, 7000) * env(int(.18 * SR), .001, .035), a, .13, .1, .3)
    for a, ch in ((1.0, (3, 10, 14)), (1.75, (5, 11, 15)), (2.5, (3, 8, 12)), (3.25, (6, 10, 15))): [put(keys(s, .5), a, .06, -.3, .4) for s in ch]
    for j in g.JUMPS:                                       # landings that made it into the cut
        for a in ad_times(j[1]): put(kick(), a, .40); put(noise(.3, 700, 5200) * env(int(.3 * SR), .001, .035), a, .16, 0, .2)
    pad((-12, -5, 2), 3.7, 2.4, .03)
    for a in ad_times(g.PLACE + .72): q = q_(.3); put(sum(sin(f, q) for f in (880, 1410, 2230)) * env(len(q), .0005, .06), a, .08, 0, .7)
    for a in ad_times(g.FIRE): x = noise(1.1, 90, 1800); q = np.arange(len(x)) / SR; put(x * np.minimum(1, q / .12) * np.exp(-np.maximum(0, q - .12) * 4), a, .55, 0, .4); put(kick(), a + .05, .5)
    pad((-12, 0, 4, 7), 5.9, 3.0, .035); back = ad_times(g.BACK)[0]; step = (8.4 - back) / 16
    for k in range(16): put(keys((0, 4, 7, 9, 14, 16)[k % 6] + 12 * (k // 12), 1.2), back + k * step, .045 + .002 * k, r.uniform(-.8, .8), .8)              # windows return
    hit = 8.5 + .45                                         # the sign flickers, then holds
    for a in (8.5, 8.7): put(sum(sin(100 * h, q_(.09)) / h for h in range(1, 12)) * .5, a, .10, 0, .4)
    put(kick(), hit, .75, 0, .4); [put(keys(s, 2.4), hit + k * .035, .12, 0, .8) for k, s in enumerate((-24, -12, 0, 4, 7, 11, 14))]; pad((-12, 0, 4, 7, 14), 8.6, 2.9, .035); [put(keys(s, 1.6), TEXT + k * .18, .07, .2, .8) for k, s in enumerate((16, 19, 24))]
    save(path, mix, reverb(send, n), t, DUR)


class Cut(styles.Styled):
    def lens(self, t, tall): return 30 - 17.5 * g.ramp(t, g.BACK + .5, g.LIT + .5) - .9 * g.ramp(t, g.LIT + .5, 23.9)       # push in until the sign fills the width


_r = None


def _init(*a):
    global _r; _r = Cut(WORLD, *a)


def _job(a):
    i, p = a
    if not os.path.exists(p): Image.fromarray(caption(glow(_r.frame(i, film_time(i / FPS)), i / FPS), i / FPS)).save(p + '.tmp', 'PNG', compress_level=1); os.replace(p + '.tmp', p)
    return i


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--still', nargs='*', type=float); p.add_argument('--draft', action='store_true'); p.add_argument('--size', default='1080x1920'); p.add_argument('--samples', type=int, default=6); p.add_argument('--workers', type=int, default=os.cpu_count())
    a = p.parse_args(); w, h = map(int, a.size.split('x')); ns = a.samples
    if a.draft: w, h, ns = 360, 640, 3
    WORLD = g.build(); d = os.path.join(g.OUT, 'ad_still' if a.still is not None else f'ad_{w}x{h}_{ns}'); os.makedirs(d, exist_ok=True); jobs = [(round(q * FPS), os.path.join(d, f'{q:05.2f}.png')) for q in a.still] if a.still is not None else [(i, os.path.join(d, f'{i:04d}.png')) for i in range(int(DUR * FPS))]
    if a.still is not None: [os.remove(q) for _, q in jobs if os.path.exists(q)]
    t0 = time.time()
    with ProcessPoolExecutor(a.workers, mp.get_context('fork'), _init, (w, h, ns, 'toon')) as ex:
        for n, i in enumerate(ex.map(_job, jobs), 1):
            if n % 24 == 0 or n == len(jobs): e = time.time() - t0; print(f'{n}/{len(jobs)} frames, {e:.0f}s elapsed, about {e / n * (len(jobs) - n):.0f}s left', flush=True)
    if a.still is None:
        wav = os.path.join(g.OUT, 'ad.wav'); write_sound(wav); mp4 = os.path.join(g.OUT, 'yesir_ad' + ('_draft' if a.draft else '') + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], check=True); print(mp4)
