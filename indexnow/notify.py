"""Post-deployment IndexNow hook for the portfolio. Python 3.8+, standard library."""
import argparse
import hashlib
from html.parser import HTMLParser
import http.client
import json
import logging
import os
from pathlib import Path
import sqlite3
import sys
import time
import urllib.error
import urllib.request
from contextlib import closing
from email.utils import parsedate_to_datetime

HOST = "lavansivakumar.co.uk"
ORIGIN = "https://" + HOST
API = "https://api.indexnow.org/indexnow"
KEY = "5bc3539a2694e7c40b953c1f670c6d15"
PAGES = {"/": "index.html", "/hackme": "hackme.html", "/about": "about.html"}
SOURCE = Path(__file__).resolve().parents[1] / "portfolio-v2-1129"
SITE = Path("/opt/portfolio/site")
STATE = Path("/opt/portfolio/indexnow/state.sqlite3")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Canonical(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
        self.noindex = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and attrs.get("name", "").lower() in ("robots", "bingbot"):
            self.noindex |= excludes_indexing(attrs.get("content", ""))
        if tag == "link" and "canonical" in attrs.get("rel", "").lower().split():
            self.urls.append(attrs.get("href"))


def excludes_indexing(value):
    return bool({"noindex", "none"} & set(value.lower().replace(",", " ").split()))


def retry_delay(value, fallback):
    if not value:
        return fallback
    if value.isdigit():
        return int(value)
    return max(0, parsedate_to_datetime(value).timestamp() - time.time())


def request(url, data=None):
    headers = {"User-Agent": "Portfolio-IndexNow/1.0", "Accept-Encoding": "identity"}
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(url, data=data, headers=headers)
    opener = urllib.request.build_opener(NoRedirect())
    for attempt in range(1, 4):
        try:
            with opener.open(req, timeout=10) as response:
                status = response.status
                logging.info("%s %s HTTP %s (attempt %s)", req.get_method(), url, status, attempt)
                if data is not None:
                    if status not in (200, 202):
                        raise ValueError(f"Unexpected API status {status}")
                    return status
                if status != 200:
                    raise ValueError(f"Expected HTTP 200 at {url}, received {status}")
                if any(excludes_indexing(rule) for rule in response.headers.get_all("X-Robots-Tag", [])):
                    raise ValueError(f"Indexing excluded at {url}")
                body = response.read(2_000_001)
                if len(body) > 2_000_000:
                    raise ValueError(f"Oversized verification response at {url}")
                return response.headers.get_content_type(), body
        except urllib.error.HTTPError as exc:
            logging.warning("%s %s HTTP %d (attempt %d)", req.get_method(), url, exc.code, attempt)
            exc.close()
            if attempt == 3 or exc.code not in (429, 500, 502, 503, 504):
                raise
            delay = retry_delay(exc.headers.get("Retry-After"), 2 ** (attempt - 1))
        except (OSError, http.client.HTTPException) as exc:
            logging.warning("%s %s transport failure (attempt %d): %s", req.get_method(), url, attempt, exc)
            # A POST with a lost response might already have been accepted.
            if data is not None or attempt == 3:
                raise
            delay = 2 ** (attempt - 1)
        if delay > 30:
            raise ValueError(f"Retry deferred by server ({delay:.0f}s). Run the hook later.")
        time.sleep(delay)


def verify(source, site):
    filename = KEY + ".txt"
    expected_key = KEY.encode()
    for directory in (source, site):
        if (directory / filename).read_bytes() != expected_key:
            raise ValueError(f"Incorrect ownership file in {directory}")
    mime, body = request(f"{ORIGIN}/{filename}")
    if mime != "text/plain" or body != expected_key:
        raise ValueError("Live ownership file must be plain text containing the exact key")
    digests = {}
    for path, filename in PAGES.items():
        url = ORIGIN + path
        expected = (source / filename).read_bytes()
        mime, body = request(url)
        if mime != "text/html" or body != expected or (site / filename).read_bytes() != expected:
            raise ValueError(f"Source, deployed file and live HTML must agree at {url}")
        parser = Canonical()
        parser.feed(body.decode("utf-8"))
        parser.close()
        if parser.noindex:
            raise ValueError(f"Indexing excluded at {url}")
        if parser.urls != [url]:
            raise ValueError(f"Missing, duplicate or incorrect canonical at {url}")
        digests[url] = hashlib.sha256(body).hexdigest()
    return digests


def run(mode, source, site, state):
    if mode == "submit" and not state.is_file():
        raise ValueError("Initialise a verified baseline with --init before submitting")
    # Read-only dry runs never create a file or initialise a baseline.
    if mode == "dry-run" and not state.exists():
        verify(source, site)
        logging.info("Verified all supported pages. No baseline yet. Initialisation would send nothing.")
        return
    access = {"dry-run": "ro", "submit": "rw", "init": "rwc"}[mode]
    database = state.resolve().as_uri() + "?mode=" + access
    with closing(sqlite3.connect(database, uri=True, timeout=5)) as db:
        db.execute("BEGIN" if mode == "dry-run" else "BEGIN IMMEDIATE")
        if mode == "init":
            db.execute("CREATE TABLE pages (url TEXT PRIMARY KEY, digest TEXT NOT NULL)")
        previous = dict(db.execute("SELECT url, digest FROM pages"))
        legacy = {ORIGIN + "/", ORIGIN + "/hackme"}
        if mode != "init" and set(previous) not in (legacy, {ORIGIN + path for path in PAGES}):
            raise ValueError("Incomplete baseline. Inspect or restore the state database.")
        current = verify(source, site)
        changed = [url for url in current if current[url] != previous.get(url)]
        if mode == "dry-run":
            logging.info("Dry run. Pending URLs: %s", changed)
            return
        if not changed:
            logging.info("No changed HTML. No submission.")
            return
        if mode == "submit":
            payload = {"host": HOST, "key": KEY, "keyLocation": f"{ORIGIN}/{KEY}.txt", "urlList": changed}
            logging.info("Submitting %s", changed)
            status = request(API, json.dumps(payload).encode("utf-8"))
            logging.info("HTTP %d: %s", status, "key validation pending" if status == 202 else "received")
        # Initialise only the original baseline. A newly published profile stays pending.
        records = [(url, current[url]) for url in changed if mode != "init" or url in legacy]
        db.executemany("INSERT OR REPLACE INTO pages VALUES (?, ?)", records)
        db.commit()
        if mode == "init":
            logging.info("Verified baseline saved. No submission.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    for name in ("dry-run", "init", "submit"):
        group.add_argument("--" + name, action="store_const", const=name, dest="mode")
    parser.set_defaults(mode="dry-run")
    args = parser.parse_args()
    os.umask(0o077)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    try:
        run(args.mode, SOURCE, SITE, STATE)
    except (OSError, ValueError, sqlite3.Error, http.client.HTTPException) as error:
        logging.error("%s", error)
        sys.exit(1)
