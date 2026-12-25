"""One scene, three looks: the ad's cut, switching between toon, ink and neon on the beat, then all three at once.

  python trio.py               full clip, 1080x1920 -> out/three_styles.mp4
  python trio.py --draft       quick small version
  python trio.py --still 3 11  single frames
"""
import argparse, os, subprocess, time
from concurrent.futures import ProcessPoolExecutor
import multiprocessing as mp
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import engine as en
import guardian as g
import ad

FPS, DUR = ad.FPS, ad.DUR
NAMES = {'toon': '1  Toon', 'ink': '2  Encre', 'neon': '3  Néon'}
# (from, look); every change lands on a beat. After SPLIT the three looks share the screen
SWITCH = [(0, 'toon'), (1, 'ink'), (1.75, 'neon'), (2.5, 'toon'), (3, 'ink'), (3.5, 'neon'), (4, 'toon'), (4.75, 'ink'), (5.25, 'neon'), (6, 'toon'), (6.75, 'ink'), (7.5, 'neon'), (8.5, 'toon')]
SPLIT = 9.5


def label(d, s, x, y, k, big=1.): d.text((x, y), s, (255, 250, 236), font=ImageFont.truetype(ad.FONT, round(k * big)), anchor='mm', stroke_width=max(1, round(k * .10)), stroke_fill=(14, 10, 34))


def look(r, i, t, style):
    r.style = style; im = r.frame(i, ad.film_time(t))
    if style == 'toon': return ad.glow(im, t)
    on = g.title(ad.film_time(t))
    if style == 'ink' and on:                                # gold letters on a darker patch, or the dots swallow the sign
        r.style = 'toon'; h, w = im.shape[:2]; y = np.linspace(0, 1, h)[:, None]; m = (np.clip((r.frame(i, ad.film_time(t)).mean(-1) / 255 - .74) * 9, 0, 1) * ((y > .415) & (y < .478)))[..., None].astype(np.float32); halo = np.clip(4 * en.up(en.blur(en.half(en.half(en.half(m))), 4 * h / 1920), h, w), 0, 1)
        im = np.clip(im * (1 - .85 * halo * on) * (1 - m) + m * np.array([255, 196, 60.]) * (.35 + .65 * on), 0, 255).astype(np.uint8)
    return im


def frame(r, i):
    t = i / FPS; w, h = r.w, r.h; k = w * .085
    if t < SPLIT:
        a, style = [q for q in SWITCH if t >= q[0] - 1e-9][-1]; im = Image.fromarray(look(r, i, t, style)); pop = 1 + .25 * np.exp(-(t - a) * 14); label(ImageDraw.Draw(im), NAMES[style], w / 2, h * .16, k, pop); return im
    out = Image.new('RGB', (w, h), (14, 10, 34)); b = h // 3; gap = max(2, h // 240)
    for n, style in enumerate(NAMES):
        x = 1 - (1 - np.clip((t - SPLIT - .12 * n) / .25, 0, 1)) ** 3; y0 = int(h * .455 - b * .56); band = Image.fromarray(look(r, i, t, style)).crop((0, y0, w, y0 + b - gap)); label(ImageDraw.Draw(band), NAMES[style], w / 2, b * .20, k); out.paste(band, (int((1 - x) * w * (1 if n % 2 else -1)), n * b + gap // 2))
    return out


_r = None


def _init(*a):
    global _r; _r = ad.Cut(ad.WORLD, *a)


def _job(a):
    i, p = a
    if not os.path.exists(p): frame(_r, i).save(p + '.tmp', 'PNG', compress_level=1); os.replace(p + '.tmp', p)
    return i


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--still', nargs='*', type=float); p.add_argument('--draft', action='store_true'); p.add_argument('--size', default='1080x1920'); p.add_argument('--samples', type=int, default=6); p.add_argument('--workers', type=int, default=os.cpu_count())
    a = p.parse_args(); w, h = map(int, a.size.split('x')); ns = a.samples
    if a.draft: w, h, ns = 360, 640, 3
    ad.WORLD = g.build(); d = os.path.join(g.OUT, 'trio_still' if a.still is not None else f'trio_{w}x{h}_{ns}'); os.makedirs(d, exist_ok=True); jobs = [(round(q * FPS), os.path.join(d, f'{q:05.2f}.png')) for q in a.still] if a.still is not None else [(i, os.path.join(d, f'{i:04d}.png')) for i in range(int(DUR * FPS))]
    if a.still is not None: [os.remove(q) for _, q in jobs if os.path.exists(q)]
    t0 = time.time()
    with ProcessPoolExecutor(a.workers, mp.get_context('fork'), _init, (w, h, ns, 'toon')) as ex:
        for n, i in enumerate(ex.map(_job, jobs), 1):
            if n % 24 == 0 or n == len(jobs): e = time.time() - t0; print(f'{n}/{len(jobs)} frames, {e:.0f}s elapsed, about {e / n * (len(jobs) - n):.0f}s left', flush=True)
    if a.still is None:
        wav = os.path.join(g.OUT, 'trio.wav'); ad.write_sound(wav); mp4 = os.path.join(g.OUT, 'three_styles' + ('_draft' if a.draft else '') + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.png'), '-i', wav, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], check=True); print(mp4)
