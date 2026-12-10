"""What the browser can start (build) and what it is told about the server (state, about)."""

import json
import os
import platform
import shutil
import subprocess
import sys
import time

from .config import (
    APP_AUTHOR, APP_NAME, APP_REPO, APP_VERSION, CD_SECTORS, CD_WRITERS, Cfg, KOFI_URL, NAME_RE, RANGES_RE,
    burn_speed, colour_file, file_info, iso_dir, iso_path, load_settings, media_of, num, opt_speed,
    remove_outputs)
from .jobs import Jobs, dp_step
from .discs import burn_steps, drives, tools, unmount_steps
from .calibration import bridged_geo, geo_dir, geo_list, geo_writable
from .colour import colour_steps
from .discfiles import files_dir, files_list
from .history import promote_snapshot


def about_info():
    """What About shows, and what a bug report needs: versions, the system, the drive, the folders."""
    def git(*args):
        try:
            r = subprocess.run(["git", "-C", Cfg.discprobe, *args], capture_output=True, text=True, timeout=5)
            return r.stdout.strip() if r.returncode == 0 else ""
        except (OSError, subprocess.SubprocessError):
            return ""
    osname = ""
    try:
        with open("/etc/os-release", encoding="utf-8") as f:
            for ln in f:
                if ln.startswith("PRETTY_NAME="):
                    osname = ln.split("=", 1)[1].strip().strip('"')
    except OSError:
        pass
    commit, date = git("rev-parse", "--short", "HEAD"), git("log", "-1", "--format=%cs")
    drive = next((d["name"] for d in drives() if d["path"] == Cfg.drive), "")
    return dict(name=APP_NAME, version=APP_VERSION, repo=APP_REPO, author=APP_AUTHOR, kofi=KOFI_URL,
                python=sys.version.split()[0], os=osname or platform.platform(), kernel=platform.release(),
                discprobe=Cfg.discprobe, discprobe_version=(f"{commit} ({date})" if commit else "unknown (not a git folder)"),
                drive=Cfg.drive, drive_name=drive, workdir=Cfg.workdir, port=Cfg.port, started=STARTED)


STARTED = time.time()


def state():
    job = Jobs.current
    return dict(drive=Cfg.drive, drives=drives(), discprobe=Cfg.discprobe,
                cd_writer=(load_settings().get("cd_writer") or {}).get(Cfg.drive, "auto"), cd_ways=[w[0] for w in CD_WRITERS], python=Cfg.python,
                python_ok=os.path.isfile(Cfg.python),
                discprobe_ok=os.path.isdir(os.path.join(Cfg.discprobe, "discprobe")),
                root=hasattr(os, "geteuid") and os.geteuid() == 0, tools=tools(),
                files=dict(random=file_info(iso_path("random")), picture=file_info(iso_path("picture")),
                           cd_random=file_info(iso_path("random", "cd")), cd_picture=file_info(iso_path("picture", "cd"))),
                geos=geo_list(), colour=dict(ready=os.path.isfile(colour_file("lut.json")),
                                             mtime=os.path.getmtime(colour_file("lut.json"))
                                             if os.path.isfile(colour_file("lut.json")) else None),
                job=None if not job else dict(id=job.id, title=job.title, status=job.status))


def build(action, p):
    """Turn a request from the browser into a fixed list of steps. Nothing from the browser reaches a shell."""
    os.makedirs(iso_dir(), exist_ok=True)
    drive = Cfg.drive
    if action == "info":
        steps = [dp_step("Disc information (disc-probe)", "info", "--drive", drive)]
        if shutil.which("dvd+rw-mediainfo"):
            steps.append(dict(label="dvd+rw-mediainfo", kind="optional", argv=["dvd+rw-mediainfo", drive]))
        return "Disc information", steps
    if action == "eject":
        return "Eject", [dict(label="Eject the disc", kind="plain", argv=["eject", drive])]
    media = media_of(p)
    if action == "blank":
        if media == "cd":
            if shutil.which("wodim"):
                return "Blank CD-RW", unmount_steps(drive) + [dict(label="Blank (CD-RW, fast)", kind="format", argv=["wodim", "-v", f"dev={drive}", "blank=fast"])]
            if not shutil.which("cdrdao"):
                raise ValueError("no CD tool: sudo apt install wodim")
            return "Blank CD-RW", unmount_steps(drive) + [dict(label="Blank (CD-RW, minimal)", kind="format",
                                        argv=["cdrdao", "blank", "--device", drive, "--blank-mode", "minimal"])]
        return "Blank DVD-RW", unmount_steps(drive) + [dict(label="Full blank (DVD-RW)", kind="format",
                                     argv=["dvd+rw-format", "-blank=full", drive])]
    if action == "random_make":
        if media == "cd":
            sectors = num(p, "sectors", 20000, CD_SECTORS, cast=int)
        else:
            sectors = num(p, "sectors", 100000, 12500000, cast=int)
        out = iso_path("random", media)

        def remove_old(job):
            remove_outputs(out, job)
        args = ["random", "--sectors", sectors, "--output", out] + (["--media", "cd"] if media == "cd" else [])
        steps = [dict(label="Prepare", kind="func", func=remove_old), dp_step("Make " + os.path.basename(out), *args)]
        if p.get("burn"):
            steps += burn_steps("random", burn_speed(p), media)
        return ("Random-data CD" if media == "cd" else "Random-data disc"), steps
    if action == "burn":
        kind = p.get("file")
        if kind not in ("random", "picture"):
            raise ValueError("unknown file")
        if not os.path.isfile(iso_path(kind, media)):
            raise ValueError(f"{os.path.basename(iso_path(kind, media))} does not exist yet")
        return f"Burn {os.path.basename(iso_path(kind, media))}", burn_steps(kind, burn_speed(p), media)
    if action in ("timing", "geo"):
        args = [action, "--drive", drive] + (["--media", "cd"] if media == "cd" else [])
        if media == "cd" and action == "geo":
            hd = num(p, "host_delay", 0, 200) if p.get("host_delay") not in (None, "") else 35
            args += ["--host-delay-ms", f"{hd:g}"]     # what disc-probe's CD route uses
        if opt_speed(p):
            args += ["--speed", opt_speed(p)]
        if str(p.get("sectors", "1")) == "16":
            args += ["--sectors", 16]
        if action == "timing":
            return "Drive check (timing)", [dp_step("timing", *args)]
        ranges = (p.get("ranges") or "").strip()
        if ranges:
            if not RANGES_RE.match(ranges):
                raise ValueError("LBA range must look like 20000-1950000")
            args += ["--ranges", ranges]
        if p.get("no_correction"):
            args.append("--no-auto-correction")
        return "Geometry measurement (geo)", [dp_step("geo", *args)]
    if action == "geo_resume":
        # read the radii a geometry run left out, on the same disc, in the same drive, at the same speed
        d = geo_dir(str(p.get("geo", "")))
        if not d:
            raise ValueError("choose the calibration whose gaps should be measured")
        args = ["geo", "--resume", os.path.join(d, "summary.json"), "--drive", drive] + (["--media", "cd"] if media == "cd" else [])
        return "Geometry measurement (geo): the missing parts", [dp_step("geo --resume", *args)]
    if action == "colour":
        return "Colour conversion", colour_steps(p)
    if action == "image":
        d = geo_dir(str(p.get("geo", "")))
        if not d:
            raise ValueError("choose a calibration first")
        colour = bool(p.get("colour"))
        pic = str(p.get("picture", ""))
        if not NAME_RE.match(pic) or not os.path.isfile(os.path.join(Cfg.workdir, "pictures", pic)):
            raise ValueError("the picture was not uploaded")
        r_in = num(p, "r_in", 22.0, 50.0)
        r_max = num(p, "r_max", 30.0, 58.5)
        if r_max <= r_in + 2:
            raise ValueError("the outer radius must be at least 2 mm larger than the inner one")
        # The uploaded PNG is the whole 120 mm disc, already black and white, so --diameter-mm 120.
        if p.get("bridge_gaps"):
            d = bridged_geo(d)
        args = ["image", "--geo", os.path.join(d, "summary.json")]
        if os.path.isfile(os.path.join(d, "correction.json")):
            args += ["--correction", os.path.join(d, "correction.json")]
        if colour:
            # textures are read after compose has run, so the list is passed to disc-probe by a small step
            args += ["--design-npy", colour_file("design.npy")]
        else:
            args += ["--picture", os.path.join(Cfg.workdir, "pictures", pic), "--diameter-mm", "120"]
        if media == "cd":
            if colour or p.get("files"):
                raise ValueError("a CD picture is black and white, without files")
            # CD: no random inner part (disc-probe: DVD only); the along-track constant the timing cannot see
            args = [a for a in args] + ["--media", "cd"]
            frames = p.get("along_track")
            if frames not in (None, "", 0, "0"):
                args += ["--along-track-frames", f"{num(p, 'along_track', -2000, 2000):g}"]
        elif p.get("files"):
            if not files_list()["files"]:
                raise ValueError("there are no files to put on the disc (Disc → Files on the disc)")
            at = str(p.get("files_at") or "inner")
            if at not in ("inner", "outer"):
                raise ValueError("files go inner or outer")
            # a data disc with a picture: ISO 9660 + Joliet, the files on their own radii, the picture on the rest
            args += ["--files", files_dir(), "--files-at", at, "--writable-sectors", str(geo_writable(str(p.get("geo", ""))))]
        else:
            args += ["--random-below-mm", f"{r_in:.3f}"]
        args += ["--r-max", f"{r_max:.3f}", "--output", iso_path("picture", media)]
        out = iso_path("picture", media)
        image_step = dp_step("Make " + os.path.basename(out), *args)

        def add_textures(job):
            with open(colour_file("design.textures.json"), encoding="utf-8") as f:
                textures = json.load(f)["textures"]
            image_step["argv"] += ["--textures", *textures]
            job.add(f"{len(textures)} textures.")

        def remove_old(job):
            remove_outputs(out, job)

        def check(job):
            info = file_info(out)
            if not info["exists"]:
                raise RuntimeError(os.path.basename(out) + " was not made")
            if media == "cd" and not os.path.exists(os.path.splitext(out)[0] + ".toc"):
                raise RuntimeError("the cdrdao toc was not written next to the CD image")
            job.add(f"{os.path.basename(out)}: {info['size'] / 1e6:.0f} MB" if media == "cd" else f"picture.iso: {info['size'] / 1e9:.2f} GB")
        steps = colour_steps(p) if colour else []
        steps.append(dict(label="Prepare", kind="func", func=remove_old))
        if colour:
            steps.append(dict(label="Texture list", kind="func", func=add_textures))
        steps += [image_step, dict(label="Check", kind="func", func=check),
                  dict(label="Snapshot", kind="func", func=promote_snapshot(media))]
        if p.get("burn"):
            steps += burn_steps("picture", burn_speed(p), media)
        return "Colour disc picture" if colour else ("CD picture" if media == "cd" else "Disc picture"), steps
    raise ValueError("unknown action")
