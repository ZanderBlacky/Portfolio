from contextlib import closing
import io
import json
from email.message import Message
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError, URLError
from urllib.request import Request

import notify


class HookTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.source, self.site = root / "source", root / "site"
        self.state = root / "state.sqlite3"
        self.source.mkdir()
        self.site.mkdir()
        self.live, self.posts = {}, []
        self.api_status = 200
        self.publish(notify.KEY + ".txt", "/" + notify.KEY + ".txt", notify.KEY.encode(), "text/plain")
        for path, file in notify.PAGES.items():
            self.publish(file, path, f'<head><link rel="canonical" href="{notify.ORIGIN}{path}"></head>'.encode())
        mock = patch.object(notify, "request", side_effect=self.request)
        mock.start()
        self.addCleanup(mock.stop)

    def publish(self, file, path, body, mime="text/html"):
        for directory in (self.source, self.site):
            (directory / file).write_bytes(body)
        self.live[notify.ORIGIN + path] = (mime, body)

    def request(self, url, data=None):
        if data is None:
            return self.live[url]
        self.assertEqual(url, notify.API)
        self.posts.append(json.loads(data))
        if self.api_status not in (200, 202):
            raise ValueError("API rejected request")
        return self.api_status

    def hook(self, mode):
        notify.run(mode, self.source, self.site, self.state)

    def change(self):
        self.publish("hackme.html", "/hackme", (self.source / "hackme.html").read_bytes() + b"updated")

    def test_default_preview_init_and_deduplication(self):
        self.hook("dry-run")
        self.assertFalse(self.state.exists())
        self.hook("init")
        self.hook("submit")
        self.change()
        self.hook("dry-run")
        self.assertEqual(self.posts[0]["urlList"], [notify.ORIGIN + "/about"])
        self.posts.clear()
        self.api_status = 202
        self.hook("submit")
        self.hook("submit")
        self.assertEqual(self.posts, [{"host": notify.HOST, "key": notify.KEY,
            "keyLocation": notify.ORIGIN + "/" + notify.KEY + ".txt",
            "urlList": [notify.ORIGIN + "/hackme"]}])
        with self.assertRaises(sqlite3.Error):
            self.hook("init")

    def test_legacy_history_and_new_url(self):
        import hashlib
        with closing(sqlite3.connect(self.state)) as db, db:
            db.execute("CREATE TABLE pages (url TEXT PRIMARY KEY, digest TEXT NOT NULL)")
            for path in ("/", "/hackme"):
                url = notify.ORIGIN + path
                db.execute("INSERT INTO pages VALUES (?, ?)", (url, hashlib.sha256(self.live[url][1]).hexdigest()))
        self.hook("dry-run")
        self.assertFalse(self.posts)
        self.api_status = 422
        with self.assertRaises(ValueError):
            self.hook("submit")
        with closing(sqlite3.connect(self.state)) as db, db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM pages").fetchone()[0], 2)
        self.api_status = 200
        self.hook("submit")
        self.hook("submit")
        self.assertEqual([p["urlList"] for p in self.posts], [[notify.ORIGIN + "/about"]] * 2)
        self.publish("about.html", "/about", (self.source / "about.html").read_bytes() + b"changed")
        self.hook("submit")
        self.assertEqual(self.posts[-1]["urlList"], [notify.ORIGIN + "/about"])

    def test_uninitialised_submit_refused(self):
        with self.assertRaises(ValueError):
            self.hook("submit")
        self.assertFalse(self.posts)

    def test_failed_init_recoverable(self):
        url = notify.ORIGIN + "/" + notify.KEY + ".txt"
        saved = self.live[url]
        self.live[url] = ("text/plain", b"wrong")
        with self.assertRaises(ValueError):
            self.hook("init")
        self.live[url] = saved
        self.hook("init")
        self.assertFalse(self.posts)

    def test_stale_release_and_wrong_canonical(self):
        self.hook("init")
        self.change()
        (self.site / "hackme.html").write_bytes(b"stale")
        with self.assertRaises(ValueError):
            self.hook("submit")
        self.publish("hackme.html", "/hackme", b'<link rel="canonical" href="https://example.org/">')
        with self.assertRaises(ValueError):
            self.hook("submit")
        self.assertFalse(self.posts)

    def test_noindex_and_stale_live_page(self):
        self.hook("init")
        self.change()
        self.live[notify.ORIGIN + "/hackme"] = ("text/html", b"old release")
        with self.assertRaises(ValueError):
            self.hook("submit")
        body = (self.source / "hackme.html").read_bytes() + b'<meta name="robots" content="noindex,follow">'
        self.publish("hackme.html", "/hackme", body)
        with self.assertRaises(ValueError):
            self.hook("submit")
        self.assertFalse(self.posts)

    def test_rejected_batch_stays_pending(self):
        self.hook("init")
        self.change()
        self.api_status = 422
        with self.assertRaises(ValueError):
            self.hook("submit")
        self.api_status = 200
        self.hook("submit")
        self.assertEqual(self.posts[0], self.posts[1])


class ProtocolTests(unittest.TestCase):
    def exercise(self, statuses, data=None, retry=None):
        opener = MagicMock()
        def reply(request, timeout):
            status = statuses.pop(0)
            if isinstance(status, Exception):
                raise status
            headers = Message()
            headers["Content-Type"] = "text/html"
            if retry:
                headers["Retry-After"] = retry
            if status >= 300:
                raise HTTPError(request.full_url, status, "fixture", headers, io.BytesIO())
            response = MagicMock()
            response.__enter__.return_value = response
            response.status, response.headers = status, headers
            response.read.return_value = b"fixture"
            return response
        opener.open.side_effect = reply
        with patch("urllib.request.build_opener", return_value=opener), patch("time.sleep"):
            return notify.request(notify.API, data)

    def test_transient_retry_and_pending(self):
        self.assertEqual(self.exercise([503, 429, 202], b"{}", "0"), 202)

    def test_terminal_statuses(self):
        for status in (302, 400, 403, 422):
            with self.subTest(status=status), self.assertRaises(HTTPError):
                self.exercise([status], b"{}")
        with self.assertRaises(ValueError):
            self.exercise([204], b"{}")
        self.assertIsNone(notify.NoRedirect().redirect_request(Request(notify.API), None, 302, "", {}, "https://example.org"))

    def test_retry_limits(self):
        with self.assertRaises(HTTPError):
            self.exercise([503, 503, 503], b"{}")
        with self.assertRaises(ValueError):
            self.exercise([429], b"{}", "120")
        with self.assertRaises(URLError):
            self.exercise([URLError("lost response")], b"{}")
        self.assertEqual(self.exercise([URLError("timeout"), 200]), ("text/html", b"fixture"))


if __name__ == "__main__":
    unittest.main()
