"""Files on a picture DVD: the files to write beside the picture and where they go on the disc."""

import json
import os
import subprocess

from .config import Cfg
from .jobs import dp
from .calibration import geo_dir, geo_writable


def files_dir():
    d = os.path.join(Cfg.workdir, "disc-files")
    os.makedirs(d, exist_ok=True)
    return d


def files_rel(rel):
    """A path inside disc-files, from what the page sends: no '..', no absolute paths, names Joliet can hold."""
    parts = [x for x in str(rel).replace("\\", "/").split("/") if x not in ("", ".")]
    if not parts or len(parts) > 8:
        raise ValueError("bad file path")
    for x in parts:
        if x == ".." or len(x) > 64 or any(ord(c) < 32 for c in x) or x.upper() == "DISCPROBE.ID":
            raise ValueError(f"this name cannot go on the disc: {x}")
    return os.path.join(files_dir(), *parts)


def files_list():
    root, out, total = files_dir(), [], 0
    for dirpath, dirs, names in os.walk(root):
        dirs.sort()
        for n in sorted(names):
            if n.endswith(".part"):
                continue
            full = os.path.join(dirpath, n)
            size = os.path.getsize(full)
            total += size
            out.append(dict(path=os.path.relpath(full, root).replace(os.sep, "/"), size=size))
    return dict(files=out, total=total)


def files_layout(gid, at):
    """disc-probe's own plan: which radii the files take and which are left for the picture. No drive access."""
    if not files_list()["files"]:
        return None
    if at not in ("inner", "outer"):
        raise ValueError("files go inner or outer")
    args = ["files-layout", "--files", files_dir(), "--files-at", at]
    d = geo_dir(gid) if gid else None
    if d:
        args += ["--geo", os.path.join(d, "summary.json")]
    args += ["--writable-sectors", str(geo_writable(gid))]
    env = dict(os.environ, DISCPROBE_PLAIN="1", PYTHONUNBUFFERED="1")
    try:
        r = subprocess.run(dp(*args), cwd=Cfg.discprobe, capture_output=True, text=True, timeout=180, env=env)
    except subprocess.TimeoutExpired:
        raise ValueError("planning the files took too long")
    if r.returncode != 0:
        raise ValueError((r.stderr or r.stdout).strip().splitlines()[-1] if (r.stderr or r.stdout).strip() else "files-layout failed")
    out = json.loads(r.stdout[r.stdout.index("{"):])
    out.pop("files", None)
    return out
