#!/usr/bin/env python3
"""Generates assets/sounds/zielwecker.wav: a two-tone chime followed by a pause.

The app loops this file and raises the volume as the train gets closer to the destination.
Pure standard library, so the sound is reproducible and free of third-party rights.
"""
import math
import struct
import wave
from pathlib import Path

RATE = 22050
TOTAL_S = 2.0
# (start s, frequency Hz, length s)
NOTES = [(0.0, 1046.5, 0.55), (0.45, 784.0, 0.9)]
HARMONICS = [(1.0, 1.0), (2.0, 0.35), (3.0, 0.12)]


def sample(t: float) -> float:
    value = 0.0
    for start, freq, length in NOTES:
        dt = t - start
        if 0 <= dt < length:
            attack = min(1.0, dt / 0.008)
            decay = math.exp(-dt * 4.5)
            release = min(1.0, (length - dt) / 0.05)
            env = attack * decay * release
            for mult, amp in HARMONICS:
                value += env * amp * math.sin(2 * math.pi * freq * mult * dt)
    return value


def main() -> None:
    n = int(RATE * TOTAL_S)
    raw = [sample(i / RATE) for i in range(n)]
    peak = max(abs(v) for v in raw) or 1.0
    frames = b"".join(struct.pack("<h", int(v / peak * 0.9 * 32767)) for v in raw)
    out = Path(__file__).resolve().parent.parent / "assets" / "sounds" / "zielwecker.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(frames)
    print(f"wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
