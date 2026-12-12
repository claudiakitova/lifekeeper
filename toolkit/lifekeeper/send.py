#!/usr/bin/env python3
"""Send to my phone: offers one Selfkeeper file from this computer on the home Wi-Fi, as a link and a QR code. The
phone scans the code with its camera, opens the page, and "Open in Selfkeeper" brings the file straight into the app.
One download, then it stops, or after 15 minutes. The link has a random part no one can guess, and nothing goes
beyond the home network.

    selfkeeper-send my-life.lifekeeper.json   # a file made with: selfkeeper EXPORTS --snapshot my-life.lifekeeper.json
    selfkeeper EXPORTS --phone                # make the page, then send it all to the phone

The app on the phone is opened with selfkeeper://add?from=<the file's link>. To try it in Expo Go instead, set
LIFEKEEPER_APP to the dev server's address, for example exp://192.168.1.10:8081/--/
"""
import argparse
import html
import http.server
import ipaddress
import os
import secrets
import shutil
import socket
import sys
import threading
import time
import urllib.parse
from pathlib import Path

try:  # installed with pip: part of the lifekeeper package
    from . import qr
except ImportError:  # run as a script from this folder
    import qr

MINUTES = 15
LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"  # no 0/o, 1/l/i: easy to read aloud if it has to be typed


def home_address():
    """This computer's address on the home network, like 192.168.1.10, or None when it isn't on one."""
    found = []
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        probe.connect(("10.255.255.255", 1))  # only asks which network card a packet would leave from; nothing is sent
        found.append(probe.getsockname()[0])
    except OSError:
        pass
    finally:
        probe.close()
    try:
        found += [info[4][0] for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)]
    except OSError:
        pass
    for address in found:
        ip = ipaddress.ip_address(address)
        if ip.is_private and not ip.is_loopback and not ip.is_link_local:
            return address
    return None


def clock(moment):
    """6:05 PM, on any system (strftime's %-I doesn't work on Windows)."""
    t = time.localtime(moment)
    return f"{t.tm_hour % 12 or 12}:{t.tm_min:02d} {'AM' if t.tm_hour < 12 else 'PM'}"


PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Add to Selfkeeper</title>
<style>
  :root {{ --bg: #f6f1e9; --card: #fffdf9; --ink: #211c17; --soft: #6b6158; --accent: #b84a32; --on: #fff; }}
  @media (prefers-color-scheme: dark) {{ :root {{ --bg: #14110e; --card: #1f1b17; --ink: #f3ece2; --soft: #b0a597; --accent: #ee8a6c; --on: #1a120e; }} }}
  body {{ margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.45 -apple-system, system-ui, sans-serif; }}
  main {{ max-width: 520px; margin: 0 auto; padding: 32px 22px; }}
  h1 {{ font: 700 30px/1.2 ui-serif, Georgia, serif; margin: 0 0 12px; }}
  p {{ margin: 0 0 16px; }}
  .soft {{ color: var(--soft); font-size: 15px; }}
  .button {{ display: block; text-align: center; background: var(--accent); color: var(--on); padding: 16px; border-radius: 999px;
             font-weight: 600; text-decoration: none; margin: 24px 0; }}
  a {{ color: var(--accent); }}
</style>
</head>
<body>
<main>
<h1>Add to Selfkeeper</h1>
<p>Everything Selfkeeper read on your computer, {size} MB, for Selfkeeper on this phone.</p>
<a class="button" href="{app}">Open in Selfkeeper</a>
<p class="soft">It works once, on this Wi-Fi only, until {until}.</p>
<p class="soft">No Selfkeeper on this phone yet? Install it, then scan the code again.</p>
<p class="soft">Or <a href="{file}">download the file</a>, then in Selfkeeper: My data, Add chats, posts and music, Add files.</p>
</main>
</body>
</html>
"""


class Offer:
    """One file on the home Wi-Fi: a page for the phone and the file itself, under a random path, until one download
    finishes or the minutes run out. status is "waiting", then "sent", "ended" (time ran out) or "stopped"."""

    def __init__(self, path, minutes=MINUTES, app=None):
        self.path = Path(path)
        self.size = self.path.stat().st_size
        address = home_address()
        if not address:
            raise OSError("This computer isn't on a home network, so your phone can't reach it. Connect to Wi-Fi and try again.")
        self.status = "waiting"
        self.until = clock(time.time() + minutes * 60)
        self._lock = threading.Lock()
        self._sending = False
        self._done = threading.Event()
        token = "".join(secrets.choice(LETTERS) for _ in range(10))
        offer = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):  # noqa: N802 (the name http.server calls)
                offer._answer(self, token)

            def log_message(self, *args):
                pass

        self._server = http.server.ThreadingHTTPServer((address, 0), Handler)
        self.link = f"http://{address}:{self._server.server_address[1]}/{token}"
        self.file_link = f"{self.link}/{urllib.parse.quote(self.path.name)}"
        app = app or os.environ.get("LIFEKEEPER_APP") or "selfkeeper://"
        self.app_link = f"{app}add?from={urllib.parse.quote(self.file_link, safe='')}"
        threading.Thread(target=self._server.serve_forever, daemon=True).start()
        self._timer = threading.Timer(minutes * 60, self._end, args=("ended",))
        self._timer.daemon = True
        self._timer.start()

    def _answer(self, request, token):
        path = urllib.parse.unquote(request.path.split("?")[0]).rstrip("/")
        if path == f"/{token}":
            body = PAGE.format(size=f"{self.size / 1e6:.1f}", app=html.escape(self.app_link), file=html.escape(self.file_link),
                               until=self.until).encode("utf-8")
            request.send_response(200)
            request.send_header("Content-Type", "text/html; charset=utf-8")
            request.send_header("Content-Length", str(len(body)))
            request.send_header("Cache-Control", "no-store")
            request.end_headers()
            request.wfile.write(body)
            return
        if path == f"/{token}/{self.path.name}":
            with self._lock:
                free = self.status == "waiting" and not self._sending
                if free:
                    self._sending = True
            if free:
                try:
                    request.send_response(200)
                    request.send_header("Content-Type", "application/octet-stream")
                    request.send_header("Content-Length", str(self.size))
                    request.send_header("Content-Disposition", f'attachment; filename="{self.path.name}"')
                    request.send_header("Cache-Control", "no-store")
                    request.end_headers()
                    with open(self.path, "rb") as file:
                        shutil.copyfileobj(file, request.wfile)
                except OSError:  # the phone went away halfway: it can try again
                    with self._lock:
                        self._sending = False
                    return
                self._end("sent")
                return
        request.send_error(404)

    def _end(self, status):
        with self._lock:
            if self.status != "waiting":
                return
            self.status = status
        self._timer.cancel()
        self._done.set()

        def close():
            self._server.shutdown()
            self._server.server_close()

        threading.Thread(target=close, daemon=True).start()

    def wait(self, seconds=None):
        """Waits until the phone has the file, the time runs out or it's stopped, and says which."""
        self._done.wait(seconds)
        return self.status

    def stop(self):
        self._end("stopped")


def offer_in_terminal(path, minutes=MINUTES):
    """Offers the file and shows the code in the terminal until the phone has it."""
    try:
        offer = Offer(path, minutes)
    except OSError as error:
        sys.exit(str(error))
    try:
        print(qr.terminal(offer.link))
    except UnicodeEncodeError:  # a console that can't show the blocks: the link still works
        pass
    print(f"\nScan this with your phone's camera, on the same Wi-Fi as this computer, then tap Open in Selfkeeper.\n"
          f"Or open {offer.link} on the phone. It works once, until {offer.until}.\n"
          "If your computer asks whether Selfkeeper or Python may accept connections, choose Allow.\n", flush=True)
    try:
        while offer.wait(0.5) == "waiting":
            pass
    except KeyboardInterrupt:
        offer.stop()
    print({"sent": "Sent to your phone.", "ended": "Nothing came in time, so the link stopped. Run this again for a new one.",
           "stopped": "Stopped."}[offer.status])
    return offer.status


def main():
    parser = argparse.ArgumentParser(description="Send a Selfkeeper file to your phone over the home Wi-Fi: scan the code with the "
                                                 "phone's camera. One download, then it stops.")
    parser.add_argument("file", help="the file to send, for example my-life.lifekeeper.json (selfkeeper EXPORTS --snapshot FILE makes it)")
    parser.add_argument("--minutes", type=int, default=MINUTES, help=f"how long the link works (default: {MINUTES})")
    args = parser.parse_args()
    if not Path(args.file).is_file():
        sys.exit(f"Not a file: {args.file}")
    offer_in_terminal(args.file, args.minutes)


if __name__ == "__main__":
    main()
