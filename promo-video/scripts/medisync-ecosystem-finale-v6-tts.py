"""Narration for MediSyncEcosystemFinaleV6 (zh-TW-HsiaoChenNeural via edge-tts).

Run from promo-video/:  <venv-with-edge-tts>/bin/python scripts/medisync-ecosystem-finale-v6-tts.py
Writes public/medisync-ecosystem-finale-v6/{care,operations,brand}.mp3 plus word timings (.json).
All lines run at +10% (V6 is 12 s so the narration can be slower than V5); lines 1-2 end before
LOGO_LOCK_FRAME (f251) and the brand line starts after the chime attack.
"""
import asyncio
import json
from pathlib import Path

import edge_tts

OUT = Path("public/medisync-ecosystem-finale-v6")
LINES = [
    ("care", "讓繁瑣的任務管理更簡單，讓醫護人員更專注於照護。", "+10%"),
    ("operations", "透過高效派遣、直觀的視覺化介面與智慧調度，", "+10%"),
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
