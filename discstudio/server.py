"""The HTTP server: the page, its files, the API, the token; and main(), the command line."""

import argparse
import hmac
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import threading
import time
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from .config import (
    APP_VERSION, CD_WRITERS, Cfg, MAX_GEO_BYTES, MAX_PICTURE_BYTES, STATIC_TYPES, WEB_DIR, colour_file,
    iso_dir, load_settings, readme_text, save_setting, settings_path)
from .jobs import Jobs
from .discs import cd_capacity, disc_capacity, drives
from .calibration import geo_dir, save_geo_upload, timing_last
from .colour import sim_tables
from .discfiles import files_dir, files_layout, files_list, files_rel
from .history import (
    HIST_FILES, PHOTO_TYPES, PHOTO_TYPES_BY_EXT, history_dir, history_for, history_list, history_update,
    snapshot_path)
from .shortcuts import shortcut_apply, shortcut_paths, shortcut_state
from .examples import example_bytes, examples_dir, examples_list
from .actions import about_info, build, state


# ---------------------------------------------------------------- http

class Handler(BaseHTTPRequestHandler):
    server_version = "DiscStudio/4.0"

    def log_message(self, fmt, *args):
        pass

    def _authed(self, query):
        cookie = self.headers.get("Cookie", "")
        m = re.search(r"(?:^|;\s*)ds_token=([^;]+)", cookie)
        given = self.headers.get("X-Token") or (m.group(1) if m else "") or (query.get("t") or [""])[0]
        return hmac.compare_digest(given.encode(), Cfg.token.encode())

    def _send(self, code, body, ctype="application/json; charset=utf-8", extra=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        elif isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _body(self, limit):
        n = int(self.headers.get("Content-Length") or 0)
        if n > limit:
            raise ValueError("file is too large")
        chunks, got = [], 0
        while got < n:
            chunk = self.rfile.read(min(1 << 20, n - got))
            if not chunk:
                break
            chunks.append(chunk)
            got += len(chunk)
        return b"".join(chunks)

    def _static(self, rel):
        """The page's own files (web/css, web/js, ...): only from inside web/, only known types."""
        base = os.path.realpath(WEB_DIR)
        path = os.path.realpath(os.path.join(base, rel))
        ctype = STATIC_TYPES.get(os.path.splitext(path)[1].lower())
        if not path.startswith(base + os.sep) or not ctype or not os.path.isfile(path):
            return self._send(404, {"error": "not found"})
        with open(path, "rb") as f:
            return self._send(200, f.read(), ctype)

    def do_GET(self):
        url = urlparse(self.path)
        q = parse_qs(url.query)
        if url.path == "/":
            if not self._authed(q):
                return self._send(403, "<h1>Token required</h1><p>Open the link the server printed "
                                  "(the one with ?t=...).</p>", "text/html; charset=utf-8")
            if "t" in q:        # move the token from the address bar into a cookie
                return self._send(303, b"", extra={
                    "Location": "/", "Set-Cookie": f"ds_token={Cfg.token}; Path=/; HttpOnly; SameSite=Strict"})
            with open(os.path.join(WEB_DIR, "index.html"), "rb") as f:
                page = f.read()
            return self._send(200, page, "text/html; charset=utf-8",
                              extra={"Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; "
                                     "style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'"})
        if not self._authed(q):
            return self._send(403, {"error": "token"})
        if url.path.startswith("/static/"):
            return self._static(url.path[len("/static/"):])
        if url.path == "/api/state":
            return self._send(200, state())
        if url.path == "/api/simlut":
            try:
                return self._send(200, sim_tables())
            except (OSError, ValueError, KeyError, zipfile.BadZipFile) as e:
                return self._send(404, {"error": f"disc-probe light model not available: {e}"})
        if url.path == "/api/files":
            return self._send(200, files_list())
        if url.path == "/api/files/layout":
            try:
                return self._send(200, {"layout": files_layout((q.get("geo") or [""])[0], (q.get("at") or ["inner"])[0])})
            except ValueError as e:
                return self._send(400, {"error": str(e)})
        if url.path == "/api/timing-last":
            m = (q.get("media") or ["dvd"])[0]
            return self._send(200, {"timing": timing_last("cd" if m == "cd" else "dvd"), "drive": Cfg.drive})
        if url.path == "/api/capacity":
            if Jobs.current and Jobs.current.status == "running":
                return self._send(409, {"error": "the drive is busy with a job"})
            try:
                return self._send(200, cd_capacity() if (q.get("media") or [""])[0] == "cd" else disc_capacity())
            except ValueError as e:
                return self._send(400, {"error": str(e)})
        if url.path == "/api/about":
            return self._send(200, about_info())
        if url.path == "/api/history":
            return self._send(200, {"history": history_list(), "folder": history_dir()})
        if url.path == "/api/history/file":
            try:
                d = history_dir((q.get("id") or [""])[0])
            except ValueError as e:
                return self._send(404, {"error": str(e)})
            name = (q.get("name") or [""])[0]
            t = HIST_FILES.get(name) or (PHOTO_TYPES_BY_EXT.get(os.path.splitext(name)[1]) if name.startswith("photo.") else None)
            path = os.path.join(d, name)
            if not t or "/" in name or not os.path.isfile(path):
                return self._send(404, {"error": "no such file"})
            with open(path, "rb") as f:
                return self._send(200, f.read(), t)
        if url.path == "/api/shortcut":
            return self._send(200, {"state": shortcut_state(), "paths": shortcut_paths()})
        if url.path == "/api/examples":
            return self._send(200, {"examples": examples_list(), "folder": examples_dir()})
        if url.path == "/api/example":
            data, t = example_bytes((q.get("id") or [""])[0])
            if data is None:
                return self._send(404, {"error": "no such example"})
            return self._send(200, data, t)
        if url.path == "/api/readme":
            return self._send(200, readme_text(), "text/markdown; charset=utf-8")
        if url.path.startswith("/api/colour/"):
            name = url.path.rsplit("/", 1)[1]
            types = {"labels.png": "image/png", "preview.png": "image/png", "lut.json": "application/json"}
            if name in types and os.path.isfile(colour_file(name)):
                with open(colour_file(name), "rb") as f:
                    return self._send(200, f.read(), types[name])
            return self._send(404, {"error": "no colour conversion yet"})
        if url.path == "/api/job":
            job = Jobs.current
            since = int((q.get("since") or ["0"])[0] or 0)
            return self._send(200, job.snapshot(since) if job else {"status": "none"})
        self._send(404, {"error": "not found"})

    def do_POST(self):
        url = urlparse(self.path)
        q = parse_qs(url.query)
        if not self._authed({}):     # POST only with the cookie or header, never with ?t=
            return self._send(403, {"error": "token"})
        try:
            if url.path == "/api/files/put":
                # streamed to disk: a file can be gigabytes
                dest = files_rel((q.get("path") or [""])[0])
                n = int(self.headers.get("Content-Length") or 0)
                if n > 4_700_000_000:
                    raise ValueError("a file this large does not fit on a DVD")
                if files_list()["total"] + n > 4_700_000_000:
                    raise ValueError("the files would not fit on a DVD")
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                part, got = dest + ".part", 0
                with open(part, "wb") as f:
                    while got < n:
                        chunk = self.rfile.read(min(1 << 20, n - got))
                        if not chunk:
                            break
                        f.write(chunk)
                        got += len(chunk)
                if got != n:
                    os.remove(part)
                    raise ValueError("the upload was cut off")
                os.replace(part, dest)
                return self._send(200, files_list())
            if url.path in ("/api/files/delete", "/api/files/clear"):
                p = json.loads(self._body(4096) or b"{}")
                if url.path.endswith("clear"):
                    shutil.rmtree(files_dir(), ignore_errors=True)
                else:
                    target = files_rel(p.get("path", ""))
                    if os.path.isdir(target):
                        shutil.rmtree(target)
                    elif os.path.isfile(target):
                        os.remove(target)
                    d = os.path.dirname(target)          # empty folders go too
                    while d != files_dir() and os.path.isdir(d) and not os.listdir(d):
                        os.rmdir(d)
                        d = os.path.dirname(d)
                return self._send(200, files_list())
            if url.path == "/api/run":
                p = json.loads(self._body(65536) or b"{}")
                title, steps = build(str(p.get("action")), p)
                job = Jobs.start(title, steps, history_for(p, steps))
                if not job:
                    return self._send(409, {"error": "another job is still running"})
                return self._send(200, {"id": job.id})
            if url.path == "/api/quit":
                if Jobs.current and Jobs.current.status == "running":
                    return self._send(409, {"error": "wait until the running job ends"})
                threading.Timer(0.4, lambda: os._exit(0)).start()
                return self._send(200, {"ok": True})
            if url.path == "/api/snapshot":
                media = "cd" if (q.get("media") or [""])[0] == "cd" else "dvd"
                data = self._body(400 << 20)
                if data[:2] != b"PK":
                    raise ValueError("the snapshot is not a zip")
                os.makedirs(iso_dir(), exist_ok=True)
                with open(snapshot_path(media, True), "wb") as f:
                    f.write(data)
                return self._send(200, {"ok": True})
            if url.path == "/api/history/note":
                p = json.loads(self._body(65536) or b"{}")
                note = str(p.get("note", ""))[:2000]
                history_update(str(p.get("id", "")), note=note)
                return self._send(200, {"ok": True})
            if url.path == "/api/history/photo":
                d = history_dir((q.get("id") or [""])[0])
                ext = PHOTO_TYPES.get((self.headers.get("Content-Type") or "").split(";")[0].strip())
                if not ext:
                    raise ValueError("a photo must be JPEG, PNG or WebP")
                data = self._body(40 << 20)
                for n in os.listdir(d):
                    if n.startswith("photo."):
                        os.remove(os.path.join(d, n))
                with open(os.path.join(d, "photo" + ext), "wb") as f:
                    f.write(data)
                return self._send(200, {"photo": "photo" + ext})
            if url.path == "/api/history/photo-delete":
                p = json.loads(self._body(4096) or b"{}")
                d = history_dir(str(p.get("id", "")))
                for n in os.listdir(d):
                    if n.startswith("photo."):
                        os.remove(os.path.join(d, n))
                return self._send(200, {"ok": True})
            if url.path == "/api/history/delete":
                p = json.loads(self._body(4096) or b"{}")
                shutil.rmtree(history_dir(str(p.get("id", ""))))
                return self._send(200, {"ok": True})
            if url.path == "/api/shortcut":
                p = json.loads(self._body(4096) or b"{}")
                want = {k: bool(p.get(k)) for k in ("menu", "desktop", "autostart")}
                return self._send(200, {"state": shortcut_apply(want, bool(p.get("terminal"))), "paths": shortcut_paths()})
            if url.path == "/api/cd-writer":
                p = json.loads(self._body(4096) or b"{}")
                way = str(p.get("way", ""))
                writers = load_settings().get("cd_writer") or {}
                if way in ("", "auto"):
                    writers.pop(Cfg.drive, None)
                elif way in [w[0] for w in CD_WRITERS]:
                    writers[Cfg.drive] = way
                else:
                    raise ValueError("unknown way of writing")
                save_setting("cd_writer", writers)
                return self._send(200, {"way": writers.get(Cfg.drive, "auto")})
            if url.path == "/api/drive":
                p = json.loads(self._body(4096) or b"{}")
                dev = str(p.get("drive", ""))
                if dev not in [d["path"] for d in drives()]:
                    raise ValueError("unknown drive")
                if Jobs.current and Jobs.current.status == "running":
                    return self._send(409, {"error": "wait until the running job ends"})
                Cfg.drive = dev
                save_setting("drive", dev)
                return self._send(200, {"drive": dev})
            if url.path in ("/api/geo-rename", "/api/geo-delete"):
                p = json.loads(self._body(4096) or b"{}")
                gid = str(p.get("id", ""))
                d = geo_dir(gid)
                if not d:
                    raise ValueError("unknown calibration")
                labels = load_settings().get("geo_labels") or {}
                if url.path == "/api/geo-rename":
                    label = re.sub(r"\s+", " ", str(p.get("label", ""))).strip()[:60]
                    if label:
                        labels[gid] = label
                    else:
                        labels.pop(gid, None)
                    save_setting("geo_labels", labels)
                    return self._send(200, {"ok": True})
                if Jobs.current and Jobs.current.status == "running":
                    return self._send(409, {"error": "wait until the running job ends"})
                # not gone for good: moved aside, so a mistake can be undone by hand
                bin_ = os.path.join(Cfg.workdir, "deleted-calibrations")
                os.makedirs(bin_, exist_ok=True)
                shutil.move(d, os.path.join(bin_, f"{os.path.basename(d)}-{time.strftime('%Y%m%d-%H%M%S')}"))
                labels.pop(gid, None)
                save_setting("geo_labels", labels)
                return self._send(200, {"ok": True, "moved_to": bin_})
            if url.path == "/api/cancel":
                if Jobs.current:
                    Jobs.current.cancel()
                return self._send(200, {"ok": True})
            if url.path == "/api/picture":
                data = self._body(MAX_PICTURE_BYTES)
                if not data.startswith(b"\x89PNG\r\n\x1a\n"):
                    raise ValueError("expected a PNG")
                d = os.path.join(Cfg.workdir, "pictures")
                os.makedirs(d, exist_ok=True)
                name = time.strftime("disc-%Y%m%d-%H%M%S.png")
                with open(os.path.join(d, name), "wb") as f:
                    f.write(data)
                return self._send(200, {"picture": name})
            if url.path == "/api/geo-upload":
                data = self._body(MAX_GEO_BYTES)
                folder = save_geo_upload((q.get("name") or [""])[0], (q.get("folder") or [""])[0], data)
                return self._send(200, {"folder": folder})
        except (ValueError, zipfile.BadZipFile, OSError) as e:
            return self._send(400, {"error": str(e)})
        self._send(404, {"error": "not found"})


def lan_addresses():
    """Every IPv4 address of this computer, the one on the default route first."""
    out = []
    for probe in ("192.0.2.1", "10.255.255.255", "172.31.255.255", "192.168.255.255"):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect((probe, 1))     # no packet is sent; this only asks which interface would be used
            out.append(s.getsockname()[0])
            s.close()
        except OSError:
            pass
    try:
        out += subprocess.run(["hostname", "-I"], capture_output=True, text=True, timeout=3).stdout.split()
    except (OSError, subprocess.SubprocessError):
        pass
    seen = []
    for a in out:
        if a.count(".") == 3 and not a.startswith("127.") and a not in seen:
            seen.append(a)
    return seen or ["127.0.0.1"]


def main():
    ap = argparse.ArgumentParser(description=f"Disc Studio {APP_VERSION}: a web front end for disc-probe")
    ap.add_argument("--version", action="version", version=f"Disc Studio {APP_VERSION}")
    ap.add_argument("--discprobe", default=os.path.expanduser("~/Downloads/disc-probe"),
                    help="the disc-probe repository folder")
    ap.add_argument("--python", help="Python of the disc-probe environment (default <discprobe>/.venv/bin/python)")
    ap.add_argument("--drive", help="the DVD drive (default: the last one chosen in the app, else /dev/sr0)")
    ap.add_argument("--workdir", default=os.path.expanduser("~/disc-studio"),
                    help="where ISO files, pictures and uploaded calibrations are kept")
    ap.add_argument("--host", default="0.0.0.0")
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--new-token", action="store_true", help="make a new token (the old link stops working)")
    ap.add_argument("--open", action="store_true", help="open the browser (if the server already runs, only that)")
    a = ap.parse_args()
    Cfg.host, Cfg.port = a.host, a.port
    Cfg.discprobe = os.path.abspath(os.path.expanduser(a.discprobe))
    Cfg.python = a.python or os.path.join(Cfg.discprobe, ".venv", "bin", "python")
    Cfg.workdir = os.path.abspath(os.path.expanduser(a.workdir))
    os.makedirs(Cfg.workdir, exist_ok=True)
    saved = None
    try:
        with open(settings_path()) as f:
            saved = json.load(f).get("drive")
    except (OSError, ValueError):
        pass
    Cfg.drive = a.drive or (saved if saved and os.path.exists(saved) else None) or "/dev/sr0"
    token_file = os.path.join(Cfg.workdir, "token.txt")
    if os.path.isfile(token_file) and not a.new_token:
        with open(token_file) as f:
            Cfg.token = f.read().strip()
    if not Cfg.token:
        Cfg.token = secrets.token_urlsafe(18)
        fd = os.open(token_file, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(Cfg.token)

    local = f"http://127.0.0.1:{a.port}/?t={Cfg.token}"
    if a.open:
        try:            # already running (from the shortcut, a second time): just show it
            with socket.create_connection(("127.0.0.1", a.port), timeout=1):
                pass
            import webbrowser
            webbrowser.open(local)
            return
        except OSError:
            pass
    if not os.path.isdir(os.path.join(Cfg.discprobe, "discprobe")):
        print(f"Warning: disc-probe not found in {Cfg.discprobe} (see --discprobe).")
    if not os.path.isfile(Cfg.python):
        print(f"Warning: {Cfg.python} does not exist (see --python).")
    srv = ThreadingHTTPServer((a.host, a.port), Handler)
    srv.daemon_threads = True
    hosts = lan_addresses() if a.host in ("0.0.0.0", "") else [a.host]
    print(f"Disc Studio {APP_VERSION} is running. Open in a browser:")
    for h in ["127.0.0.1"] + [h for h in hosts if h != "127.0.0.1"]:
        print(f"  http://{h}:{a.port}/?t={Cfg.token}")
    print(f"Work folder: {Cfg.workdir}   Drive: {Cfg.drive}   Ctrl+C to quit.")
    if a.open:
        import webbrowser
        threading.Timer(0.6, lambda: webbrowser.open(local)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nBye.")
        if Jobs.current and Jobs.current.status == "running":
            Jobs.current.cancel()
