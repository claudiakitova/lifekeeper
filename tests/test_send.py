"""Send to my phone: the QR codes are made right, and the link gives the phone its page and the file once, then stops.

    python -m unittest tests.test_send
"""
import hashlib
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "toolkit" / "lifekeeper"))
import qr  # noqa: E402
import send  # noqa: E402


def fingerprint(rows):
    return hashlib.sha256("".join("1" if dark else "0" for row in rows for dark in row).encode()).hexdigest()


class QR(unittest.TestCase):
    def test_codes_read_back(self):
        # Both were read back with OpenCV's QR readers when this was written, as were 806 other codes of every length
        rows = qr.matrix("http://192.168.1.10:8799/abcdefghjk")
        self.assertEqual(len(rows), 29)  # version 3
        self.assertEqual(fingerprint(rows), "60c43e81ef9e3148f518dbcb1a15b5e43345cf35cc46f0787665781cf4dc3ed1")
        rows = qr.matrix("x" * 106)
        self.assertEqual(len(rows), 41)  # version 6, the largest
        self.assertEqual(fingerprint(rows), "7c10b09ae528505dc913009ca42f0eafedf2129151607b984f7a08e1ff9c1ffc")

    def test_shape(self):
        rows = qr.matrix("a")
        self.assertEqual(len(rows), 21)
        finder = [row[:7] for row in rows[:7]]
        self.assertEqual(finder[0], [True] * 7)
        self.assertEqual(finder[1], [True] + [False] * 5 + [True])
        self.assertEqual(finder[3], [True, False, True, True, True, False, True])
        self.assertTrue(rows[21 - 8][8])  # the module that is always dark
        self.assertEqual([qr.capacity(v) for v in range(1, 7)], [14, 26, 42, 62, 84, 106])
        with self.assertRaises(ValueError):
            qr.matrix("x" * 107)

    def test_pictures(self):
        picture = qr.svg("a")
        self.assertTrue(picture.startswith("<svg") and 'viewBox="0 0 29 29"' in picture)
        lines = qr.terminal("a").split("\n")
        self.assertEqual(len(lines), 13)  # 21 modules and a quiet zone of 2 on each side, two rows a line
        self.assertEqual({len(line) for line in lines}, {25})


class Link(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.file = Path(self.folder.name) / "my-life.lifekeeper.json"
        self.file.write_text('{"lifekeeper": "snapshot"}', encoding="utf-8")
        patch = mock.patch.object(send, "home_address", return_value="127.0.0.1")
        patch.start()
        self.addCleanup(patch.stop)
        self.addCleanup(self.folder.cleanup)

    def get(self, url):
        with urllib.request.urlopen(url, timeout=5) as answer:
            return answer.read()

    def test_page_then_file_once(self):
        offer = send.Offer(self.file, app="lifekeeper://")
        page = self.get(offer.link).decode("utf-8")
        self.assertIn("Open in Selfkeeper", page)
        self.assertIn("lifekeeper://add?from=" + urllib.parse.quote(offer.file_link, safe=""), page)
        self.assertEqual(offer.status, "waiting")  # the page alone doesn't use up the link
        self.assertEqual(self.get(offer.file_link), self.file.read_bytes())
        self.assertEqual(offer.wait(5), "sent")
        time.sleep(0.3)
        with self.assertRaises(OSError):  # stopped: nothing answers anymore
            self.get(offer.file_link)

    def test_a_wrong_path_gets_nothing(self):
        offer = send.Offer(self.file)
        self.addCleanup(offer.stop)
        port = offer.link.rsplit(":", 1)[1].split("/")[0]
        for path in ("/", "/aaaaaaaaaa", "/aaaaaaaaaa/my-life.lifekeeper.json"):
            with self.assertRaises(urllib.error.HTTPError) as caught:
                self.get(f"http://127.0.0.1:{port}{path}")
            self.assertEqual(caught.exception.code, 404)
        self.assertEqual(offer.status, "waiting")

    def test_it_stops_on_time_or_when_asked(self):
        self.assertEqual(send.Offer(self.file, minutes=0.005).wait(5), "ended")
        offer = send.Offer(self.file)
        offer.stop()
        self.assertEqual(offer.wait(1), "stopped")

    def test_clock(self):
        moment = time.mktime((2026, 12, 11, 18, 5, 0, 0, 0, -1))
        self.assertEqual(send.clock(moment), "6:05 PM")
        self.assertEqual(send.clock(moment - 18 * 3600), "12:05 AM")


if __name__ == "__main__":
    unittest.main()
