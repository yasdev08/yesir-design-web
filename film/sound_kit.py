"""Small synthesis helpers."""
import wave
import numpy as np

SR = 44100
rng = np.random.default_rng(4)


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x)
    return np.fft.irfft(X / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6), len(x))


def noise(sec, lo, hi):
    x = band(rng.normal(size=int(sec * SR)), lo, hi); return x / (np.abs(x).max() + 1e-9)


def env(n, a, d):
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)


def reverb(send, n, decay=.55):
    m = int(2.2 * SR); size = 1 << int(np.ceil(np.log2(n + m))); X = np.fft.rfft(send, size); out = np.zeros((n, 2))
    for c in (0, 1):
        ir = band(rng.normal(size=m), 180, 4500) * np.exp(-np.arange(m) / SR / decay); ir /= np.sqrt((ir ** 2).sum()); out[:, c] = np.fft.irfft(X * np.fft.rfft(ir, size), size)[:n]
    return out


def save(path, mix, wet, t, dur):
    mix = (mix + wet * .45) * (np.clip(t / .5, 0, 1) * np.clip((dur - t) / .9, 0, 1))[:, None]
    mix = np.tanh(mix * .88 / np.percentile(np.abs(mix), 99.9)) * .9
    assert np.isfinite(mix).all()
    with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
