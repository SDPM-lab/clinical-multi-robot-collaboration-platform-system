"""Narration for MediSyncEcosystemFinaleV5 (zh-TW-HsiaoChenNeural via edge-tts).

Run from promo-video/:  <venv-with-edge-tts>/bin/python scripts/medisync-ecosystem-finale-v5-tts.py
Writes public/medisync-ecosystem-finale-v5/{care,operations,brand}.mp3 plus word timings (.json).
Lines 1-2 run at +20% so they end before LOGO_LOCK_FRAME (f227); the brand line
starts after the chime attack at +10%.
"""
import asyncio
import json
from pathlib import Path

import edge_tts

OUT = Path("public/medisync-ecosystem-finale-v5")
LINES = [
    ("care", "讓繁瑣的任務管理更簡單，讓醫護人員更專注於照護。", "+20%"),
    ("operations", "透過高效派遣、直觀的視覺化介面與智慧調度，", "+20%"),
    ("brand", "MediSync 將每一次協作，緊密連結。", "+10%"),
]


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, text, rate in LINES:
        words = []
        stream = edge_tts.Communicate(text, "zh-TW-HsiaoChenNeural", rate=rate, boundary="WordBoundary")
        with open(OUT / f"{name}.mp3", "wb") as audio:
            async for chunk in stream.stream():
                if chunk["type"] == "audio":
                    audio.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    words.append({"t": round(chunk["offset"] / 1e7, 3), "d": round(chunk["duration"] / 1e7, 3), "w": chunk["text"]})
        (OUT / f"{name}.json").write_text(json.dumps(words, ensure_ascii=False, indent=1))


asyncio.run(main())
