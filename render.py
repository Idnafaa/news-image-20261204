"""Render this folder's index.html into entry.png (1024x1024, under 1 MiB).

Starts a throwaway HTTP server for the folder, screenshots the page with the
Playwright Chromium from ~/.cache/ms-playwright, and re-encodes the shot with
Pillow. The page is static and the viewport fixed, so repeated renders are
byte-identical.
"""

import glob
import os
import subprocess
import sys
import time
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
PORT = 8933
TMP_SHOT = os.path.join(BASE, "_capture.png")
TARGET = os.path.join(BASE, "entry.png")


def pick_chromium():
    found = sorted(
        glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux/chrome"))
    )
    if not found:
        raise SystemExit("no chromium under ~/.cache/ms-playwright")
    return found[-1]


def await_server():
    for _ in range(60):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{PORT}/index.html", timeout=1)
            return
        except Exception:
            time.sleep(0.2)
    raise SystemExit("local server never answered")


def main():
    from playwright.sync_api import sync_playwright

    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
        cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        await_server()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=pick_chromium())
            tab = browser.new_page(viewport={"width": 1024, "height": 1024})
            tab.goto(f"http://127.0.0.1:{PORT}/index.html")
            tab.wait_for_timeout(700)
            tab.screenshot(path=TMP_SHOT)
            browser.close()
    finally:
        server.terminate()

    from PIL import Image

    with Image.open(TMP_SHOT) as shot:
        shot.save(TARGET, format="PNG", optimize=True)
    os.remove(TMP_SHOT)
    n = os.path.getsize(TARGET)
    print(f"entry.png: {n} bytes ({n / 1024:.1f} KiB), 1024x1024")
    if n > 1048576:
        raise SystemExit("entry.png is over the 1 MiB gate")


if __name__ == "__main__":
    main()
