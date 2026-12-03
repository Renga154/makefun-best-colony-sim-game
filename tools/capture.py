"""Dev tool, not part of the game: render the scenes in shots.json in headless Chromium and save them.

Run: ~/workspace/tools/pw-venv/bin/python tools/capture.py [name ...] [--out DIR] [--query EXTRA]
It serves game/ itself (node serve.ts on port 8765), waits for window.__shotReady, and saves the
1280x720 canvas as JPEG at the best quality under 256 KiB. Console errors fail the run.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
LIMIT = 235 * 1024  # under the 256 KiB cap, and keeps dossier.json (4 images + 160 KiB text) under 1.5 MiB
PORT = 8765


def main() -> int:
    args = sys.argv[1:]
    out = ROOT / "screenshots"
    extra = ""
    if "--out" in args:
        i = args.index("--out")
        out = Path(args[i + 1])
        del args[i : i + 2]
    if "--query" in args:
        i = args.index("--query")
        extra = args[i + 1]
        del args[i : i + 2]
    only = set(args)
    out.mkdir(parents=True, exist_ok=True)
    shots = json.loads((ROOT / "shots.json").read_text())
    server = subprocess.Popen(["node", str(ROOT / "serve.ts"), "--port", str(PORT)], stdout=subprocess.DEVNULL)
    time.sleep(0.8)
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            for shot in shots:
                if only and shot["name"] not in only and shot["name"].split("-")[1].split(".")[0] not in only:
                    continue
                t0 = time.time()
                page.goto(f"http://localhost:{PORT}/{shot['query']}{extra}")
                page.wait_for_function("window.__shotReady === true", timeout=60000)
                canvas = page.locator("#game")
                data = b""
                quality = 0
                for quality in (93, 90, 86, 82, 78, 74, 70, 64):
                    data = canvas.screenshot(type="jpeg", quality=quality)
                    if len(data) <= LIMIT:
                        break
                (out / shot["name"]).write_bytes(data)
                print(f"{shot['name']}: {len(data)} bytes at q{quality} in {time.time() - t0:.1f}s")
            browser.close()
    finally:
        server.terminate()
    for e in errors:
        print("BROWSER ERROR:", e)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
