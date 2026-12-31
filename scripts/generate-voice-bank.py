#!/usr/bin/env python3
"""Record the voice bank: one MP3 per clip listed in shared/voiceManifest.js.

Needs the network, so it runs on a grown-up's computer and never in the games:

    python3 -m venv /tmp/mathgames-tts-venv
    /tmp/mathgames-tts-venv/bin/pip install edge-tts av numpy
    /tmp/mathgames-tts-venv/bin/python scripts/generate-voice-bank.py

Raw recordings are kept in --cache, so a second run fetches only new or changed
clips. Also writes shared/voiceDurations.js. Use --prune to delete clips that
the manifest no longer lists.
"""
import argparse
import asyncio
import hashlib
import io
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import av
import edge_tts
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
BANK = ROOT / "shared" / "voice-bank"
DURATIONS = ROOT / "shared" / "voiceDurations.js"

VOICE = "en-US-AvaNeural"  # warm and expressive; reads like a storybook
SPEED = "-8%"
RATE = 24000
BIT_RATE = 48000
TARGET_RMS_DB = -18.0
CEILING_DB = -2.5  # MP3 coding can add a little; the finished file stays below -1.5
# Silence after a clip: a breath after a sentence, almost nothing in the middle.
TAIL_S = {"sentence": 0.14, "comma": 0.05, "middle": 0.0}


def db(x):
    return 10 ** (x / 20)


def read_manifest():
    code = "import('./shared/voiceManifest.js').then((m) => console.log(JSON.stringify(m.VOICE_CLIPS)))"
    out = subprocess.run(["node", "-e", code], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def spoken(clip):
    return f"{clip['text']} {clip['before']}" if clip.get("before") else clip["text"]


def cache_path(cache, clip):
    key = hashlib.sha256(f"{VOICE}|{SPEED}|{spoken(clip)}".encode()).hexdigest()[:20]
    return cache / f"{key}.json"


async def fetch(clip, path, gate):
    """Keep the audio and the time each word starts."""
    async with gate:
        for attempt in range(5):
            try:
                audio, words = b"", []
                talk = edge_tts.Communicate(spoken(clip), VOICE, rate=SPEED, boundary="WordBoundary")
                async for part in talk.stream():
                    if part["type"] == "audio":
                        audio += part["data"]
                    elif part["type"] == "WordBoundary":
                        words.append([part["offset"] / 1e7, part["duration"] / 1e7, part["text"]])
                if not audio or not words:
                    raise RuntimeError("empty answer")
                tmp = path.with_suffix(".tmp")
                tmp.write_text(json.dumps({"text": spoken(clip), "audio": audio.hex(), "words": words}))
                tmp.replace(path)
                return
            except Exception as err:  # the service drops a connection now and then
                if attempt == 4:
                    raise RuntimeError(f"{clip['id']}: {err}") from err
                await asyncio.sleep(1.5 * 2**attempt)


async def fetch_all(clips, cache, jobs):
    todo = {cache_path(cache, c): c for c in clips if not cache_path(cache, c).exists()}
    print(f"{len(clips)} clips, {len(todo)} to record", flush=True)
    gate = asyncio.Semaphore(jobs)
    tasks = [asyncio.create_task(fetch(c, p, gate)) for p, c in todo.items()]
    for i, task in enumerate(asyncio.as_completed(tasks), 1):
        await task
        if i % 100 == 0:
            print(f"  {i}/{len(todo)}", flush=True)


def decode(data):
    with av.open(io.BytesIO(data)) as box:
        rs = av.AudioResampler(format="flt", layout="mono", rate=RATE)
        parts = [f.to_ndarray().ravel() for frame in box.decode(audio=0) for f in rs.resample(frame)]
        parts += [f.to_ndarray().ravel() for f in rs.resample(None)]
    return np.concatenate(parts)


def loudness(x, win):
    return np.sqrt(np.convolve(x**2, np.ones(win) / win, "same"))


def limit(x, ceiling):
    """Turn down only the short peaks, smoothly, a few milliseconds ahead."""
    over = np.maximum(1.0, np.abs(x) / ceiling)
    pad = int(0.004 * RATE)
    held = np.lib.stride_tricks.sliding_window_view(np.pad(over, pad, mode="edge"), 2 * pad + 1).max(axis=1)
    kernel = np.hanning(2 * pad + 1)
    smooth = np.convolve(np.pad(held, pad, mode="edge"), kernel / kernel.sum(), "valid")
    return x / np.maximum(smooth, over)


def shape(raw, clip):
    x = decode(bytes.fromhex(raw["audio"]))
    env = loudness(x, int(0.01 * RATE))
    if clip.get("before"):
        # Word times run about 60 ms ahead of the sound. The "t" of the extra word
        # starts with a short silence, so the quietest place there is the cut.
        extra = len(clip["before"].split())
        at = raw["words"][-extra][0]
        lo, hi = int((at + 0.02) * RATE), int((at + 0.11) * RATE)
        x = x[: lo + int(np.argmin(env[lo:hi]))]
        env = env[: len(x)]
    loud = np.flatnonzero(env > env.max() * db(-38))
    start = max(0, loud[0] - int(0.012 * RATE))
    end = min(len(x), loud[-1] + int(0.02 * RATE))
    x = x[start:end]
    x = x - x.mean()
    fade_in, fade_out = int(0.004 * RATE), int(0.012 * RATE)
    x[:fade_in] *= np.linspace(0, 1, fade_in)
    x[-fade_out:] *= np.linspace(1, 0, fade_out)
    for _ in range(3):  # limiting lowers the level a little, so go round again
        x = limit(x * db(TARGET_RMS_DB) / np.sqrt(np.mean(x**2)), db(CEILING_DB))
    kind = "middle" if clip.get("before") else "comma" if clip["text"].endswith(",") else "sentence"
    return np.concatenate([x, np.zeros(int(TAIL_S[kind] * RATE))]).astype(np.float32)


def encode(x, path):
    with av.open(str(path), "w", format="mp3") as box:
        stream = box.add_stream("libmp3lame", rate=RATE, layout="mono")
        stream.codec_context.bit_rate = BIT_RATE
        pcm = np.round(x * 32767).astype(np.int16).reshape(1, -1)
        frame = av.AudioFrame.from_ndarray(pcm, format="s16", layout="mono")
        frame.sample_rate = RATE
        fifo = av.AudioResampler(format=stream.codec_context.format, layout="mono", rate=RATE)
        for part in [*fifo.resample(frame), *fifo.resample(None)]:
            box.mux(stream.encode(part))
        box.mux(stream.encode(None))


def build(clip, cache):
    x = shape(json.loads(cache_path(cache, clip).read_text()), clip)
    tmp = BANK / f".{clip['id']}.tmp"
    encode(x, tmp)
    tmp.replace(BANK / f"{clip['id']}.mp3")
    return clip["id"], round(len(x) / RATE * 1000)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--cache", type=Path, default=Path("/tmp/mathgames-tts-cache"))
    ap.add_argument("--jobs", type=int, default=12)
    ap.add_argument("--fetch-only", action="store_true")
    ap.add_argument("--prune", action="store_true")
    opts = ap.parse_args()
    clips = read_manifest()
    opts.cache.mkdir(parents=True, exist_ok=True)
    asyncio.run(fetch_all(clips, opts.cache, opts.jobs))
    if opts.fetch_only:
        return
    BANK.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        ms = dict(pool.map(lambda c: build(c, opts.cache), clips))
    lines = "".join(f"  {k}: {v},\n" for k, v in ms.items())
    DURATIONS.write_text(
        "/** Length of each recording in ms. Written by scripts/generate-voice-bank.py. */\n"
        f"export const CLIP_MS = Object.freeze({{\n{lines}}});\n"
    )
    extra = [f for f in BANK.glob("*.mp3") if f.stem not in ms]
    for f in extra:
        print(("removed " if opts.prune else "not in the manifest: ") + f.name, file=sys.stderr)
        if opts.prune:
            f.unlink()
    size = sum((BANK / f"{k}.mp3").stat().st_size for k in ms)
    print(f"{len(ms)} clips, {size / 1e6:.1f} MB, {sum(ms.values()) / 60000:.1f} min")


if __name__ == "__main__":
    main()
