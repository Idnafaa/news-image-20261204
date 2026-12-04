"""Screenshot entry/index.html at 1024x1024 and save it as entry.png.

Serves this folder on localhost, captures it with the Playwright Chromium
bundled in ~/.cache/ms-playwright, then re-encodes with Pillow so the file
stays comfortably under the 1 MiB gate. Static page, fixed viewport, so two
runs produce identical bytes.
"""

import glob
import os
import subprocess
import sys
import time
import urllib.request

FOLDER = os.path.dirname(os.path.abspath(__file__))
PORT = 8931
RAW = os.path.join(FOLDER, "_shot.png")
OUT = os.path.join(FOLDER, "entry.png")


def chromium_binary():
    candidates = sorted(
        glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux/chrome"))
    )
    if not candidates:
        raise SystemExit("no chromium under ~/.cache/ms-playwright")
    return candidates[-1]


def wait_for_server():
    for _ in range(60):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{PORT}/index.html", timeout=1)
            return
        except Exception:
            time.sleep(0.2)
    raise SystemExit("local server did not answer")


def main():
    from playwright.sync_api import sync_playwright

    httpd = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
        cwd=FOLDER, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        wait_for_server()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=chromium_binary())
            page = browser.new_page(viewport={"width": 1024, "height": 1024})
            page.goto(f"http://127.0.0.1:{PORT}/index.html")
            page.wait_for_timeout(700)
            page.screenshot(path=RAW)
            browser.close()
    finally:
        httpd.terminate()

    from PIL import Image

    with Image.open(RAW) as img:
        img.save(OUT, format="PNG", optimize=True)
    os.remove(RAW)
    size = os.path.getsize(OUT)
    print(f"entry.png: {size} bytes ({size / 1024:.1f} KiB), 1024x1024")
    if size > 1048576:
        raise SystemExit("entry.png exceeds the 1 MiB gate")


if __name__ == "__main__":
    main()
