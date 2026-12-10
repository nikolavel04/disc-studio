"""Example pictures: the ones that come with Disc Studio, and the user's own from <workdir>/examples."""

import os
import re

from .config import Cfg, ROOT


EXAMPLE_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}


def examples_dir():
    return os.path.join(Cfg.workdir, "examples")


def examples_builtin():
    """The example pictures that come with Disc Studio: examples/NNN-name.png next to disc_studio.py."""
    d = os.path.join(ROOT, "examples")
    out = []
    if os.path.isdir(d):
        for n in sorted(os.listdir(d)):
            if n.lower().endswith(".png") and os.path.isfile(os.path.join(d, n)):
                stem = os.path.splitext(n)[0]
                out.append((n, re.sub(r"^\d+[-_ ]*", "", stem).replace("-", " ").strip().capitalize() or stem))
    return out


def examples_list():
    """The built-in example pictures, then the user's own from <workdir>/examples."""
    out = [dict(id="b:" + n, name=name, own=False) for n, name in examples_builtin()]
    d = examples_dir()
    if os.path.isdir(d):
        for n in sorted(os.listdir(d), key=str.lower):
            if os.path.splitext(n)[1].lower() in EXAMPLE_TYPES and os.path.isfile(os.path.join(d, n)):
                out.append(dict(id="u:" + n, name=os.path.splitext(n)[0], own=True))
    return out


def example_bytes(eid):
    if eid.startswith("b:"):
        n = os.path.basename(eid[2:])
        p = os.path.join(ROOT, "examples", n)
        if n.lower().endswith(".png") and os.path.isfile(p):
            with open(p, "rb") as f:
                return f.read(), "image/png"
    elif eid.startswith("u:"):
        n = os.path.basename(eid[2:])
        p = os.path.join(examples_dir(), n)
        t = EXAMPLE_TYPES.get(os.path.splitext(n)[1].lower())
        if t and os.path.isfile(p):
            with open(p, "rb") as f:
                return f.read(), t
    return None, None
