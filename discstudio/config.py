"""Settings shared by every part: the paths, the app version, the command-line configuration and settings.json."""

import glob
import json
import os
import re


NAME_RE = re.compile(r"^[A-Za-z0-9._-]{1,120}$")
RANGES_RE = re.compile(r"^\d{1,8}-\d{1,8}(,\d{1,8}-\d{1,8}){0,15}$")
ANSI_RE = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07|\x1b[()][A-Za-z0-9]")
SPEEDS_KBS = (2770, 5540, 8310, 11080, 16620, 22160)
CD_SPEEDS_KBS = (705, 1411, 2822, 4234)   # CD 4x, 8x, 16x, 24x (1x = 176.4 kB/s)
MAX_PICTURE_BYTES = 80 * 1024 * 1024
MAX_GEO_BYTES = 300 * 1024 * 1024
MAX_LOG_LINES = 6000


# Where Disc Studio itself lives: the folder with disc_studio.py, README.md, web/, examples/ and assets/
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB_DIR = os.path.join(ROOT, "web")
STATIC_TYPES = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8",
                ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon"}


def readme_text():
    """The README, shown by Help → README in the app."""
    try:
        with open(os.path.join(ROOT, "README.md"), encoding="utf-8") as f:
            return f.read()
    except OSError:
        return "# Disc Studio\n\nREADME.md is missing next to disc_studio.py."


APP_NAME = "Disc Studio"
APP_VERSION = "1.0.0"
APP_REPO = "https://github.com/nikolavel04/disc-studio"
APP_AUTHOR = ""          # shown in About when set
KOFI_URL = "https://ko-fi.com/nikolavel"


class Cfg:
    discprobe = ""
    python = ""
    drive = "/dev/sr0"
    workdir = ""
    token = ""
    host = "0.0.0.0"
    port = 8080


def colour_dir():
    return os.path.join(Cfg.workdir, "colour")


def colour_file(name):
    return os.path.join(colour_dir(), name)


def iso_dir():
    return os.path.join(Cfg.workdir, "iso")


def iso_path(kind, media="dvd"):
    """DVD and CD images live side by side; a CD image has a cdrdao .toc next to it."""
    name = ("random" if kind == "random" else "picture") + ".iso"
    return os.path.join(iso_dir(), ("cd-" + name) if media == "cd" else name)


def remove_outputs(iso, job):
    """An image and everything disc-probe writes beside it (.toc, .image.json, .preview.png, .tiles.json, ...):
    for a CD it refuses to write over any of them."""
    base = os.path.splitext(iso)[0]
    gone = [f for f in glob.glob(glob.escape(base) + ".*") if os.path.isfile(f)]
    for f in gone:
        os.remove(f)
    if gone:
        job.add(f"Old {os.path.basename(iso)} and its side files removed ({len(gone)}).")


def media_of(p):
    m = str(p.get("media") or "dvd")
    if m not in ("dvd", "cd"):
        raise ValueError("media is dvd or cd")
    return m


CD_SECTORS = 359849          # 80 min CD-R (disc-probe's cd.CAPACITY)


# CD burning: drives differ in which write mode they take for Mode 2 Form 1 (the sector layout disc-probe
# pre-scrambles for). An iHAS122, for one, refuses it in session-at-once from both cdrdao and wodim, and writes it
# track-at-once. So the ways are tried in order until one starts writing, and the one that worked is remembered.
CD_WRITERS = [
    ("cdrdao SAO", "cdrdao", lambda toc, iso, sp: ["cdrdao", "write", "--device", Cfg.drive, "-n"] + (["--speed", str(sp)] if sp else []) + [toc]),
    ("cdrdao raw", "cdrdao", lambda toc, iso, sp: ["cdrdao", "write", "--device", Cfg.drive, "-n", "--driver", "generic-mmc-raw"] + (["--speed", str(sp)] if sp else []) + [toc]),
    ("wodim SAO", "wodim", lambda toc, iso, sp: ["wodim", "-v", f"dev={Cfg.drive}", "-dao", "-xa"] + ([f"speed={sp}"] if sp else []) + [iso]),
    ("wodim TAO", "wodim", lambda toc, iso, sp: ["wodim", "-v", f"dev={Cfg.drive}", "-tao", "-xa"] + ([f"speed={sp}"] if sp else []) + [iso]),
    ("wodim raw", "wodim", lambda toc, iso, sp: ["wodim", "-v", f"dev={Cfg.drive}", "-raw96r", "-xa"] + ([f"speed={sp}"] if sp else []) + [iso]),
]
# printed once data is really going onto the disc: after that a failure is not tried again another way
CD_WRITING_RE = re.compile(r"Wrote\s+\d+\s+of|Track\s+\d+:\s+\d+\s+of\s+\d+\s+MB written|Writing track \d+", re.I)


def file_info(path):
    try:
        st = os.stat(path)
        return dict(exists=True, size=st.st_size, mtime=st.st_mtime)
    except OSError:
        return dict(exists=False)


def load_settings():
    try:
        with open(settings_path()) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def settings_path():
    return os.path.join(Cfg.workdir, "settings.json")


def save_setting(key, value):
    try:
        with open(settings_path()) as f:
            st = json.load(f)
    except (OSError, ValueError):
        st = {}
    st[key] = value
    with open(settings_path(), "w") as f:
        json.dump(st, f, indent=1)


# ---------------------------------------------------------------- actions

def num(params, key, lo, hi, default=None, cast=float):
    v = params.get(key, default)
    if v in (None, ""):
        if default is None:
            raise ValueError(f"{key} is missing")
        v = default
    try:
        v = cast(v)
    except (TypeError, ValueError):
        raise ValueError(f"{key} is not a number")
    if not lo <= v <= hi:
        raise ValueError(f"{key} must be between {lo} and {hi}")
    return v


def opt_speed(params, key="speed"):
    v = params.get(key)
    if v in (None, "", "auto"):
        return None
    v = int(v)
    if v not in SPEEDS_KBS and v not in CD_SPEEDS_KBS:
        raise ValueError("unknown read speed")
    return v


def burn_speed(params):
    v = params.get("burn_speed")
    return None if v in (None, "", "auto") else num(params, "burn_speed", 1, 24, cast=int)
