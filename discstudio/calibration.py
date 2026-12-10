"""Calibrations (disc-probe geometries): listing, uploading, bridging gaps, and the last drive check."""

import glob
import io
import json
import os
import secrets
import shutil
import time
import zipfile

from .config import Cfg, MAX_GEO_BYTES, NAME_RE, load_settings


def geo_roots():
    return [("r", os.path.join(Cfg.discprobe, "results")),
            ("u", os.path.join(Cfg.workdir, "geo-uploads"))]


def geo_dir(gid):
    try:
        kind, name = gid.split("/", 1)
    except ValueError:
        return None
    if not NAME_RE.match(name):
        return None
    for k, root in geo_roots():
        if k == kind:
            d = os.path.join(root, name)
            if os.path.isfile(os.path.join(d, "summary.json")):
                return d
    return None


def geo_list():
    out = []
    labels = load_settings().get("geo_labels") or {}
    for kind, root in geo_roots():
        if not os.path.isdir(root):
            continue
        for name in os.listdir(root):
            d = os.path.join(root, name)
            summary = os.path.join(d, "summary.json")
            if kind == "r" and not name.startswith("geo-"):
                continue
            if not (NAME_RE.match(name) and os.path.isfile(summary)):
                continue
            item = dict(id=f"{kind}/{name}", name=name, label=labels.get(f"{kind}/{name}", ""), uploaded=kind == "u",
                        mtime=os.path.getmtime(summary),
                        correction=os.path.isfile(os.path.join(d, "correction.json")), media="dvd")
            try:
                with open(summary, encoding="utf-8") as f:
                    doc = json.load(f)
                fit = doc.get("fit") or {}
                cov = fit.get("coverage") or {}
                intervals = cov.get("measured_intervals_mm")
                if not intervals and fit.get("measured_span_mm"):
                    intervals = [fit["measured_span_mm"]]
                item.update(intervals=intervals or [],
                            media=(doc.get("setup") or {}).get("family") or fit.get("media"),
                            last_lba=(doc.get("setup") or {}).get("last_lba"),
                            residual=fit.get("residual_rms_deg"),
                            usable=bool(fit.get("u")) and bool(fit.get("v")))
            except (OSError, ValueError, TypeError, AttributeError) as e:
                item.update(error=str(e), intervals=[], usable=False)
            out.append(item)
    out.sort(key=lambda x: x["mtime"], reverse=True)
    return out


# ---------------------------------------------------------------- the last drive check, judged like disc-probe does

GOOD_JITTER_DEG, BAD_JITTER_DEG = 2.0, 5.0     # disc-probe's guide.py


def timing_last(media="dvd"):
    """The newest timing result for the selected drive and media (CD and DVD apart), with a verdict: ok, noisy, bad, clv or failed."""
    root = os.path.join(Cfg.discprobe, "results")
    best = None
    for d in glob.glob(os.path.join(root, "timing-*")):
        if "SIM" in os.path.basename(d):
            continue
        try:
            with open(os.path.join(d, "summary.json")) as f:
                sm = json.load(f)
        except (OSError, ValueError):
            continue
        a = sm.get("args") or {}
        if a.get("sim") or (a.get("drive") and a.get("drive") != Cfg.drive):
            continue
        fam = a.get("media") or (sm.get("setup") or {}).get("family") or "dvd"
        if fam != media:
            continue
        t = os.path.getmtime(d)
        if not best or t > best[0]:
            best = (t, d, sm)
    if not best:
        return None
    t, d, sm = best
    a, setup = sm.get("args") or {}, sm.get("setup") or {}
    mode = ((sm.get("period") or {}).get("rotation") or {}).get("mode")
    jit = [z["jitter_deg"] for z in (sm.get("period") or {}).get("zones") or [] if z.get("jitter_deg") is not None]
    worst = max(jit) if jit else None
    out = dict(path=d, name=os.path.basename(d), when=t, speed=a.get("speed"), sectors=a.get("sectors") or 1,
               mode=mode, jitter=[min(jit), worst] if jit else None, cache=(sm.get("cache") or {}).get("strategy"),
               disc=setup.get("profile_name"), last_lba=setup.get("last_lba"), stopped=sm.get("stopped"))
    span = f"{min(jit):.2f}-{worst:.2f}°" if jit else ""
    if sm.get("stopped") or not mode:
        out.update(level="failed", message=f"The drive check stopped early{': ' + str(sm['stopped']) if sm.get('stopped') else ''}.")
    elif mode != "CAV":
        out.update(level="clv", message=f"The drive turned {mode}, not CAV, at this speed: sector angles cannot be measured. Try another speed.")
    elif worst is None:
        out.update(level="noisy", message="CAV, but no jitter was measured.")
    elif worst <= GOOD_JITTER_DEG:
        out.update(level="ok", message=f"CAV with {span} jitter. This drive looks usable.")
    elif worst <= BAD_JITTER_DEG:
        out.update(level="noisy", message=f"CAV, but {span} jitter is noisy. Another speed, or reading ECC blocks (16), may help.")
    else:
        out.update(level="bad", message=f"CAV, but {span} jitter is too high: drives at this level stopped early or gave a wrong geometry. Try another speed or drive.")
    return out


def bridged_geo(d, max_gap_mm=2.0):
    """A copy of a geometry whose narrow unmeasured rings (up to 2 mm) count as measured: the fitted model runs
    across them unchecked, and the picture is drawn there too. Asked for by the person, per calibration."""
    out = os.path.join(Cfg.workdir, "bridged", os.path.basename(d.rstrip(os.sep)))
    if os.path.isdir(out):
        shutil.rmtree(out)
    shutil.copytree(d, out, ignore=shutil.ignore_patterns("diagnostics*", "*.zip"))
    path = os.path.join(out, "summary.json")
    with open(path, encoding="utf-8") as f:
        doc = json.load(f)
    fit = doc.get("fit") or {}
    cov = fit.setdefault("coverage", {})
    raw = cov.get("measured_intervals_mm") or ([fit["measured_span_mm"]] if fit.get("measured_span_mm") else [])
    iv = sorted([list(map(float, x)) for x in raw])
    merged, bridged = [], []
    for a, z in iv:
        if merged and a - merged[-1][1] <= max_gap_mm:
            if a > merged[-1][1]:
                bridged.append([merged[-1][1], a])
            merged[-1][1] = max(merged[-1][1], z)
        else:
            merged.append([a, z])
    cov["measured_intervals_mm"] = merged
    cov["bridged_gaps_mm"] = bridged          # kept on record: these radii were not measured
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, indent=1)
    return out


def geo_writable(gid):
    """Sectors a disc of this batch holds: the random disc of the calibration was written whole, so its last LBA
    says it (at most a single-layer DVD). The plan and the ISO use the same number, so their layouts match."""
    d = geo_dir(gid) if gid else None
    try:
        with open(os.path.join(d, "summary.json")) as f:
            last = (json.load(f).get("setup") or {}).get("last_lba")
        if last:
            return min(int(last) + 1, 2295104)
    except (OSError, ValueError, TypeError):
        pass
    return 2295104


def save_geo_upload(name, folder, data):
    root = os.path.join(Cfg.workdir, "geo-uploads")
    os.makedirs(root, exist_ok=True)
    base = os.path.basename(name)
    if not NAME_RE.match(base):
        raise ValueError("file names may only contain letters, digits, . _ -")
    if folder:
        if not NAME_RE.match(folder) or not os.path.isdir(os.path.join(root, folder)):
            raise ValueError("unknown folder")
    else:
        folder = time.strftime("upload-%Y%m%d-%H%M%S-") + secrets.token_hex(2)
        os.makedirs(os.path.join(root, folder))
    dest = os.path.join(root, folder)
    if base.lower().endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            members = [m for m in z.infolist() if not m.is_dir()]
            summaries = [m.filename for m in members if os.path.basename(m.filename) == "summary.json"]
            if not summaries:
                raise ValueError("the zip has no summary.json")
            prefix = os.path.dirname(min(summaries, key=len))
            for m in members:
                if prefix and not m.filename.startswith(prefix + "/"):
                    continue
                rel = m.filename[len(prefix) + 1:] if prefix else m.filename
                parts = rel.split("/")
                if len(parts) != 1 or not NAME_RE.match(parts[0]) or m.file_size > MAX_GEO_BYTES:
                    continue        # only the folder's own files, flat, with plain names
                with z.open(m) as src, open(os.path.join(dest, parts[0]), "wb") as out:
                    shutil.copyfileobj(src, out)
    else:
        if base.lower().endswith(".json"):
            json.loads(data.decode("utf-8"))
        with open(os.path.join(dest, base), "wb") as f:
            f.write(data)
    return folder
