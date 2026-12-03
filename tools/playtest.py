"""Dev tool, not part of the game: play the live game with real mouse and keyboard input, report errors.

Run: ~/workspace/tools/pw-venv/bin/python tools/playtest.py   -> writes out/playtest-*.png
"""
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = 8766
MAP_X, MAP_Y, TILE = 8, 60, 32


def tile(col, row):
    return MAP_X + col * TILE + 16, MAP_Y + row * TILE + 16


def main() -> int:
    (ROOT / "out").mkdir(exist_ok=True)
    server = subprocess.Popen(["node", str(ROOT / "serve.ts"), "--port", str(PORT)], stdout=subprocess.DEVNULL)
    time.sleep(0.8)
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://localhost:{PORT}/?seed=11")
            time.sleep(0.6)
            page.screenshot(path=str(ROOT / "out/playtest-1-title.png"))
            page.keyboard.press("Space")  # found the colony
            time.sleep(0.5)
            page.keyboard.press("b")
            time.sleep(0.3)
            # pick the Seawall card (first card) and try a few shore tiles
            page.mouse.click(MAP_X + 8 + 40, MAP_Y + 8 + 80 + 20)
            for col in (9, 10, 18, 19):
                for row in range(10, 18):
                    x, y = tile(col, row)
                    page.mouse.move(x, y)
                page.mouse.click(*tile(col, 15))
            page.screenshot(path=str(ROOT / "out/playtest-2-build.png"))
            page.mouse.click(*tile(14, 8), button="right")
            page.keyboard.press("b")
            page.keyboard.press("4")  # 8x
            time.sleep(6)
            page.mouse.click(*tile(14, 9))  # the Hall
            time.sleep(0.3)
            page.screenshot(path=str(ROOT / "out/playtest-3-run.png"))
            page.keyboard.press("Tab")
            page.keyboard.press("Tab")
            time.sleep(8)
            page.screenshot(path=str(ROOT / "out/playtest-4-later.png"))
            state = page.evaluate("document.getElementById('status').textContent")
            print("status line:", state)
            browser.close()
    finally:
        server.terminate()
    for e in errors:
        print("BROWSER ERROR:", e)
    print("errors:", len(errors))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
