# Films made from code

Short animated films rendered with Python only: no AI video, no 3D models, no photos, no sound files.
The one image used is the YESIR DESIGN logo (`assets/sign.png`), which becomes the lit sign.

| Film | File | Length |
| --- | --- | --- |
| Squirrel run: a squirrel's-eye dash through a forest to a YESIR DESIGN sign | `film.py` | 22 s |
| Night Heron: an original winged courier over a rainy canal city | `heron.py` | 20 s |
| Lampkeeper: an original guardian relights a blacked-out Harlem | `guardian.py` | 25 s |

## Run it

Needs Python 3.11+ and `ffmpeg`.

```bash
pip install -r requirements.txt
```

```bash
python film.py --still 11.2
```

```bash
python film.py --draft
```

```bash
python film.py --size 1280x720 --samples 10
```

For TikTok, Reels and Shorts, give a tall size. The lens and arms adapt, nothing is cropped:

```bash
python heron.py --size 1080x1920 --samples 12
```

`heron.py` and `guardian.py` take the same options. Results go to `out/` (not committed). An interrupted render resumes where it stopped;
after changing the code, delete the matching `out/` frame folder or old frames are reused.

## Change it

- **Another client's sign:** replace `assets/sign.png` with a logo on a transparent background, about 460 px wide.
- **Timing and camera:** `KEYS` in `film.py`; `KZ`, `KY`, `KX` in `heron.py` (second, position).
- **World:** `scene.py` (forest), `build()` in `heron.py` (canal city) and `guardian.py` (Harlem).
- **Sound:** `sound.py`, `write_sound()` in `heron.py` and `guardian.py`.

## Other looks for Lampkeeper

`styles.py` redraws the film with extra animation (birds, sparks, blown paper, speed lines):

```bash
python styles.py toon --size 3840x2160 --samples 4
```

`toon` is inked and cel-shaded, `ink` is black and white with coloured lamplight, `neon` is glowing outlines.
Add `--draft` for a quick small version, or `--size 1080x1920` for vertical.

## The YESIR DESIGN ad

`ad.py` is an 11.5 s vertical toon cut with its own soundtrack. The sign, caption and cuts are constants at the top:

```bash
python ad.py            # out/yesir_ad.mp4
python ad.py --draft    # quick check
```

## Three styles clip

`trio.py` runs the ad's cut while switching between toon, ink and neon, then shows all three signs together.
Same options as `ad.py`.

## Sword-hit demo

`hit.py` shows how a hit gets its weight: the same swing, with one more layer each time (reaction, hit-stop,
slash trail, sparks, camera shake, sound). Timings and layers are constants at the top. Same options as `ad.py`.

`engine.py` is the renderer: triangles, shadows, sunbeams, motion blur, film look.
