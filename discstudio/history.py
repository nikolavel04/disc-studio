"""The burn history: a snapshot of the design goes with each picture; every burn of it is kept in history/."""

import json
import os
import re
import shutil
import time
import zipfile

from .config import Cfg, burn_speed, file_info, iso_dir, iso_path, load_settings


# ---------------------------------------------------------------- files that go on the picture disc (ISO 9660 + Joliet)

# ---------------------------------------------------------------- burn history
# When a picture is made, the browser sends a snapshot of the design (the project, a thumbnail and a few facts).
# It is kept beside the image; every burn of that image copies it into history/<id>/ with what happened.
HIST_ID_RE = re.compile(r"^[0-9]{8}-[0-9]{6}-[0-9a-f]{4,8}$")
HIST_FILES = {"thumb.png": "image/png", "design.dstudio": "application/zip"}
PHOTO_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
PHOTO_TYPES_BY_EXT = {v: k for k, v in PHOTO_TYPES.items()}


def history_for(p, steps):
    """A burn of the picture (made and burned, or burned as it is) is kept in the history; other jobs are not."""
    action = str(p.get("action"))
    if not ((action == "burn" and p.get("file") == "picture") or (action == "image" and p.get("burn"))):
        return None
    first = next((i for i, st in enumerate(steps) if st["kind"] == "burn"), None)
    if first is None:
        return None
    return history_hook("cd" if p.get("media") == "cd" else "dvd", burn_speed(p), first)


def snapshot_path(media, pending=False):
    return os.path.join(iso_dir(), ("cd-" if media == "cd" else "") + "picture-snapshot" + (".pending" if pending else "") + ".zip")


def history_dir(hid=None):
    d = os.path.join(Cfg.workdir, "history")
    if hid is None:
        return d
    if not HIST_ID_RE.match(hid or "") or not os.path.isdir(os.path.join(d, hid)):
        raise ValueError("unknown history entry")
    return os.path.join(d, hid)


def promote_snapshot(media):
    """After the image is made: the pending snapshot becomes the one that belongs to it (or none, if none came)."""
    def step(job):
        pend, snap = snapshot_path(media, True), snapshot_path(media)
        if os.path.exists(pend):
            os.replace(pend, snap)
        elif os.path.exists(snap):
            os.remove(snap)
    return step


def history_hook(media, speed, burn_from):
    """Write a history entry when the job ends, if it got as far as burning."""
    def hook(job):
        if job.step_index < burn_from:
            return
        hid = time.strftime("%Y%m%d-%H%M%S", time.localtime(job.started)) + "-" + job.id
        d = os.path.join(history_dir(), hid)
        os.makedirs(d, exist_ok=True)
        meta = {}
        snap = snapshot_path(media)
        if os.path.isfile(snap):
            shutil.copyfile(snap, os.path.join(d, "design.dstudio"))
            try:
                with zipfile.ZipFile(snap) as z:
                    names = z.namelist()
                    if "meta.json" in names:
                        meta = json.loads(z.read("meta.json").decode("utf-8"))
                    if "thumb.png" in names:
                        with open(os.path.join(d, "thumb.png"), "wb") as f:
                            f.write(z.read("thumb.png"))
            except (zipfile.BadZipFile, ValueError, KeyError):
                pass
        iso = file_info(iso_path("picture", media))
        entry = dict(id=hid, started=job.started, ended=job.ended, status=job.status, media=media, title=job.title,
                     speed=speed, drive=Cfg.drive, iso_size=iso.get("size"), note="",
                     cd_writer=(load_settings().get("cd_writer") or {}).get(Cfg.drive) if media == "cd" else None,
                     meta=meta if isinstance(meta, dict) else {})
        with open(os.path.join(d, "entry.json"), "w", encoding="utf-8") as f:
            json.dump(entry, f, indent=1)
        job.add(f"Saved in the burn history ({hid}).")
    return hook


def history_list():
    out = []
    d = history_dir()
    if os.path.isdir(d):
        for hid in sorted(os.listdir(d), reverse=True):
            p = os.path.join(d, hid, "entry.json")
            if not HIST_ID_RE.match(hid) or not os.path.isfile(p):
                continue
            try:
                with open(p, encoding="utf-8") as f:
                    e = json.load(f)
            except (OSError, ValueError):
                continue
            files = os.listdir(os.path.join(d, hid))
            e["thumb"] = "thumb.png" in files
            e["design"] = "design.dstudio" in files
            e["photo"] = next((n for n in files if n.startswith("photo.")), None)
            out.append(e)
    return out


def history_update(hid, **fields):
    p = os.path.join(history_dir(hid), "entry.json")
    with open(p, encoding="utf-8") as f:
        e = json.load(f)
    e.update(fields)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(e, f, indent=1)
    return e
