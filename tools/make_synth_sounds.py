"""Synthesised one-off sounds for the HQ (made in code, no recordings, so they are ours to publish).

Writes Ogg Vorbis files (stereo, 24 kHz) to the folder given as the first argument:
  netrun-jackin.ogg  plug click, rising data whine, modem-like chirps
  netrun-data.ogg    a short burst of data blips
  news-sting.ogg     a "breaking news" sting: riser, chord stab, ticker beeps
Usage: python3 make_synth_sounds.py <out-dir>
"""
import os, subprocess, sys, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 24000
rng = np.random.default_rng(2077)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, a=0.01, r=0.2):
    e = np.ones(n)
    na, nr = int(SR * a), int(SR * r)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e


def lp(x, hz, order=4):
    return sosfilt(butter(order, hz, "low", fs=SR, output="sos"), x)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x)


def place(buf, x, at):
    i = int(SR * at)
    n = min(len(x), len(buf) - i)
    if n > 0: buf[i:i + n] += x[:n]


def pan(mono, p):
    """p from -1 (left) to 1 (right), equal power."""
    a = (p + 1) * np.pi / 4
    return np.stack([mono * np.cos(a), mono * np.sin(a)], 1)


def blip(freq, dur, shape="square", vol=0.3):
    tt = t(dur)
    w = np.sign(np.sin(2 * np.pi * freq * tt)) if shape == "square" else np.sin(2 * np.pi * freq * tt)
    return lp(w, 5000) * env(len(tt), 0.002, dur * 0.5) * vol


def echo(x, delay=0.18, fb=0.35, n=4):
    out = x.copy()
    for k in range(1, n + 1):
        d = int(SR * delay * k)
        if d < len(out): out[d:] += x[:len(out) - d] * (fb ** k)
    return out


def write(path, stereo):
    stereo = stereo / max(1e-9, np.max(np.abs(stereo))) * 0.89      # about -1 dBFS peak
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f: tmp = f.name
    wavfile.write(tmp, SR, (stereo * 32767).astype(np.int16))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-c:a", "libvorbis", "-q:a", "5", path], check=True)
    os.remove(tmp)


def jackin():
    L = 3.2
    out = np.zeros(int(SR * L))
    # plug: a low thump and a metallic tick
    tt = t(0.25)
    thump = np.sin(2 * np.pi * (90 - 50 * tt / 0.25) * tt) * np.exp(-tt * 25)
    tick = hp(rng.standard_normal(len(tt)), 2500) * np.exp(-tt * 120) * 0.6
    place(out, thump + tick, 0.0)
    # rising whine with wobble (the link coming up)
    tt = t(1.6)
    f = 180 * (8 ** (tt / 1.6))
    ph = 2 * np.cumsum(np.pi * f / SR)
    whine = np.sin(ph + 2.5 * np.sin(2 * np.pi * 7 * tt)) * env(len(tt), 0.05, 0.4) * 0.35
    place(out, lp(whine, 4000), 0.15)
    # modem-like handshake chirps
    at = 0.9
    while at < 2.8:
        d = rng.uniform(0.03, 0.09)
        place(out, blip(rng.choice([1200, 1650, 2100, 2400, 980]), d, "square", 0.22), at)
        at += d + rng.uniform(0.01, 0.05)
    # soft noise whoosh under it all
    tt = t(L)
    whoosh = lp(rng.standard_normal(len(tt)), 900) * np.sin(np.pi * tt / L) ** 2 * 0.25
    out += whoosh
    out *= env(len(out), 0.0, 0.3)
    m = np.zeros((len(out), 2))
    m += pan(out, 0) * 0.8
    m += pan(np.roll(out, int(SR * 0.012)), 0.6) * 0.3       # a little width
    return m


def databurst():
    L = 1.6
    out = np.zeros((int(SR * L), 2))
    at = 0.0
    while at < L - 0.1:
        d = rng.uniform(0.015, 0.05)
        b = blip(rng.uniform(700, 3200), d, rng.choice(["square", "sine"]), rng.uniform(0.12, 0.3))
        place(out[:, 0], b * (0.5 + rng.uniform(0, 0.5)), at)
        place(out[:, 1], b * (0.5 + rng.uniform(0, 0.5)), at + 0.004)
        at += d + rng.uniform(0.0, 0.035)
    out[:, 0] *= env(len(out), 0.02, 0.25); out[:, 1] *= env(len(out), 0.02, 0.25)
    return out


def saw(freq, tt):
    return 2 * ((freq * tt) % 1) - 1


def newssting():
    L = 4.2
    out = np.zeros(int(SR * L))
    # riser: filtered noise and a rising tone, 0.9 s
    tt = t(0.9)
    riser = lp(rng.standard_normal(len(tt)), 3000) * (tt / 0.9) ** 2 * 0.25
    tone = np.sin(2 * np.cumsum(np.pi * (300 + 500 * tt / 0.9) / SR)) * (tt / 0.9) ** 2 * 0.2
    place(out, riser + tone, 0.0)
    # chord stab: detuned saws, D minor with a low root, then a second hit a step up
    def stab(root, dur):
        tt = t(dur)
        notes = [root, root * 1.189, root * 1.498, root * 2]          # minor triad + octave
        x = sum(saw(n * d, tt) for n in notes for d in (0.997, 1.003)) / 8
        x += np.sin(2 * np.pi * root / 2 * tt) * 0.5                   # sub
        x = lp(x, 2600) * np.exp(-tt * 2.2) * env(len(tt), 0.008, 0.25)
        return x * 0.9
    place(out, stab(146.8, 1.4), 0.9)     # D3
    place(out, stab(164.8, 2.0), 1.55)    # E3
    # ticker beeps
    for i, at in enumerate([2.35, 2.5, 2.65]):
        place(out, blip(1760 if i < 2 else 2093, 0.08, "sine", 0.28), at)
    out = echo(out, 0.21, 0.3, 3)
    out *= env(len(out), 0.0, 0.5)
    return pan(out, 0) * 1.0 + pan(np.roll(out, int(SR * 0.009)), 0.5) * 0.25


if __name__ == "__main__":
    d = sys.argv[1]
    os.makedirs(d, exist_ok=True)
    write(os.path.join(d, "netrun-jackin.ogg"), jackin())
    write(os.path.join(d, "netrun-data.ogg"), databurst())
    write(os.path.join(d, "news-sting.ogg"), newssting())
    print("ok")
