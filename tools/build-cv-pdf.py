"""Build Conor-Damery-CV.pdf from the site's print layout.

The public page keeps contact details out of its source: index.html only has
<!--CV_EMAIL--> and <!--CV_PHONE--> placeholders in the print-only contact line.
This script fills them from cv-private.json (git-ignored), serves a temporary copy
of the site on localhost, and prints it to PDF with headless Edge or Chrome.

Usage (from the repo root):
    python tools/build-cv-pdf.py

cv-private.json:
    {"email": "you@example.com", "phone": "+31 6 ..."}
"""
import html
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRIVATE = ROOT / "cv-private.json"
OUTPUT = ROOT / "Conor-Damery-CV.pdf"
SITE_FILES = ["index.html", "style.css", "background.js"]
BROWSERS = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome",
    "chromium",
]


def find_browser():
    for b in BROWSERS:
        if Path(b).exists() or shutil.which(b):
            return b
    sys.exit("No Edge or Chrome found; add its path to BROWSERS.")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    if not PRIVATE.exists():
        sys.exit(f"Missing {PRIVATE.name}. Create it with your email and phone (see this script's docstring).")
    private = json.loads(PRIVATE.read_text(encoding="utf-8"))

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        tmp = Path(tmp)
        for name in SITE_FILES:
            shutil.copy2(ROOT / name, tmp / name)

        page = (tmp / "index.html").read_text(encoding="utf-8")
        for placeholder, key in (("<!--CV_EMAIL-->", "email"), ("<!--CV_PHONE-->", "phone")):
            if placeholder not in page:
                sys.exit(f"{placeholder} not found in index.html")
            value = private.get(key, "").strip()
            page = page.replace(placeholder, html.escape(value) + " · " if value else "")
        (tmp / "index.html").write_text(page, encoding="utf-8")

        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(tmp)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_address[1]}/index.html"
        before = OUTPUT.stat().st_mtime if OUTPUT.exists() else 0
        try:
            # A throwaway profile keeps an open Edge/Chrome window from blocking the headless run.
            subprocess.run(
                [find_browser(), "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                 "--no-first-run", f"--user-data-dir={tmp / 'profile'}",
                 "--virtual-time-budget=5000", f"--print-to-pdf={OUTPUT}", url],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120,
            )
            # Edge/Chrome's launcher can return before the headless process has written the
            # file, so wait (with the server still up) until a new, fully written PDF appears.
            deadline, last_size = time.time() + 60, -1
            while time.time() < deadline:
                if OUTPUT.exists() and OUTPUT.stat().st_mtime > before:
                    size = OUTPUT.stat().st_size
                    if size > 0 and size == last_size:
                        break
                    last_size = size
                time.sleep(0.5)
            else:
                sys.exit("The browser didn't write the PDF within 60 seconds.")
        finally:
            server.shutdown()

    print(f"Wrote {OUTPUT.name}")


if __name__ == "__main__":
    main()
