"""The drive and the disc: optical drives, capacity, unmounting, and the steps that burn a DVD or a CD."""

import glob
import json
import os
import re
import shlex
import shutil
import subprocess

from .config import CD_SECTORS, CD_WRITERS, Cfg, iso_path, load_settings
from .jobs import dp


def unmount_steps(drive):
    """The desktop mounts a written disc by itself, and a mounted disc cannot be opened for writing or blanking.
    udisksctl unmounts what the desktop mounted (plain umount needs root for that); umount is the fallback."""
    q, pat = shlex.quote(drive), shlex.quote("^" + drive + " ")
    script = (f"if grep -q {pat} /proc/mounts; then "
              f"udisksctl unmount -b {q} 2>/dev/null || umount {q}; "
              f"if grep -q {pat} /proc/mounts; then echo 'The disc is still mounted: eject it from the file manager or run: udisksctl unmount -b {drive}'; exit 1; fi; "
              f"echo 'Unmounted {drive}.'; else echo 'The disc is not mounted.'; fi")
    return [dict(label="Unmount the disc", kind="optional", argv=["sh", "-c", script])]


def cd_burn_steps(kind, speed):
    iso = iso_path(kind, "cd")
    toc = os.path.splitext(iso)[0] + ".toc"
    have = [w for w in CD_WRITERS if shutil.which(w[1])]
    if not have:
        raise ValueError("no CD burner: sudo apt install wodim (or cdrdao)")
    known = (load_settings().get("cd_writer") or {}).get(Cfg.drive)
    order = sorted(have, key=lambda w: w[0] != known)          # the way that worked on this drive goes first
    steps = []
    steps += unmount_steps(Cfg.drive)
    steps.append(dict(label="Burn " + os.path.basename(iso), kind="burn", argv=order[0][2](toc, iso, speed),
                      cd_ways=[(n, w(toc, iso, speed)) for n, _, w in order], cd_known=known))
    return steps


def burn_steps(kind, speed, media="dvd"):
    if media == "cd":
        return cd_burn_steps(kind, speed)
    path = iso_path(kind)
    # growisofs refuses to overwrite a disc that already holds a file system unless it runs in a terminal.
    # The server has no terminal, so say that this is intended (the page asks for confirmation first).
    argv = ["growisofs", "-dvd-compat", "-use-the-force-luke=tty"]
    if speed:
        argv.append(f"-speed={speed}")
    argv += ["-Z", f"{Cfg.drive}={path}"]
    steps = []
    steps += unmount_steps(Cfg.drive)
    steps.append(dict(label="Burn " + os.path.basename(path), kind="burn", argv=argv))
    return steps


def tools():
    found = {t: bool(shutil.which(t)) for t in ("growisofs", "dvd+rw-format", "dvd+rw-mediainfo", "eject", "umount", "cdrdao", "wodim")}
    found["cdburn"] = found["cdrdao"] or found["wodim"]
    return found


# ---------------------------------------------------------------- drives and disc capacity

def drives():
    """The optical drives of this computer: /dev/sr0, /dev/sr1, ... with their names."""
    out = []
    for dev in sorted(glob.glob("/dev/sr[0-9]*"), key=lambda d: int(re.sub(r"\D", "", d) or 0)):
        name = os.path.basename(dev)
        parts = []
        for f in ("vendor", "model"):
            try:
                with open(f"/sys/block/{name}/device/{f}") as fh:
                    parts.append(fh.read().strip())
            except OSError:
                pass
        out.append(dict(path=dev, name=" ".join(p for p in parts if p) or dev))
    if Cfg.drive and Cfg.drive not in [d["path"] for d in out]:
        out.append(dict(path=Cfg.drive, name="(not found right now)"))
    return out


def cd_capacity():
    """A CD's size from its ATIP lead-out (wodim -atip: quick, and right on a written disc too), else disc-probe info."""
    if shutil.which("wodim"):
        try:
            r = subprocess.run(["wodim", f"dev={Cfg.drive}", "-atip"], capture_output=True, text=True, timeout=40)
            t = (r.stdout or "") + (r.stderr or "")
            m = re.search(r"ATIP start of lead out:\s*(\d+)", t)
            if m and int(m.group(1)) > 20000:
                sectors = min(int(m.group(1)), CD_SECTORS)
                kind = "CD-RW" if "Is erasable" in t else "CD-R"
                sub = re.search(r"Disk sub type:\s*(.+?)\s*(?:\(|$)", t, re.M)
                return dict(sectors=max(20000, sectors - 250), disc_sectors=sectors, source="ATIP (wodim)",
                            media=kind + (f" · {sub.group(1)}" if sub else ""), status="", note="")
        except subprocess.TimeoutExpired:
            pass
    return cd_capacity_info()


def cd_capacity_info():
    """A blank CD's writable sectors, as disc-probe's info reads them (ATIP / disc information)."""
    out = os.path.join(Cfg.workdir, "info")
    env = dict(os.environ, DISCPROBE_PLAIN="1", PYTHONUNBUFFERED="1")
    try:
        r = subprocess.run(dp("info", "--drive", Cfg.drive, "--out", out), cwd=Cfg.discprobe, capture_output=True,
                           text=True, timeout=90, env=env)
    except subprocess.TimeoutExpired:
        raise ValueError("the drive did not answer in time")
    found = sorted(glob.glob(os.path.join(out, "*", "info.json")) + glob.glob(os.path.join(out, "info.json")), key=os.path.getmtime)
    if not found:
        raise ValueError(((r.stderr or r.stdout).strip().splitlines() or ["disc-probe info gave nothing"])[-1])
    with open(found[-1]) as f:
        rep_ = json.load(f)
    cw = rep_.get("capacity_words") or {}
    # the whole disc (ATIP lead-out) first: a track's free blocks can be short on a CD-RW (here 250,320 of 359,849)
    sectors = cw.get("geometric_total_sectors") or cw.get("blank_writable_sectors")
    if sectors:
        sectors = min(int(sectors), CD_SECTORS)
    media = str((rep_.get("profile") or {}).get("name") or rep_.get("profile_name") or "CD")
    if not sectors:
        raise ValueError("the capacity of this CD could not be read (is it blank?)")
    # leave room for the lead-out: a 359,847-sector disc refused 359,800 and took 359,600
    use = max(20000, int(sectors) - 250)
    note = "" if cw.get("blank_writable_sectors") else "Not a blank disc: this is the whole disc's size."
    return dict(sectors=use, disc_sectors=int(sectors), source="disc-probe info", media=media, status="", note=note)


def disc_capacity():
    """How many 2048-byte sectors can be written on the disc in the drive, from dvd+rw-mediainfo."""
    if not shutil.which("dvd+rw-mediainfo"):
        raise ValueError("dvd+rw-mediainfo is missing (sudo apt install dvd+rw-tools)")
    try:
        r = subprocess.run(["dvd+rw-mediainfo", Cfg.drive], capture_output=True, text=True, timeout=40)
    except subprocess.TimeoutExpired:
        raise ValueError("the drive did not answer in time")
    text = (r.stdout or "") + "\n" + (r.stderr or "")
    media = re.search(r"Mounted Media:\s*\w+,\s*(.+)", text)
    status = re.search(r"Disc status:\s*(\w+)", text)
    if not media:
        raise ValueError("no disc in the drive, or the drive could not read it")
    media = media.group(1).strip()
    # the first track: free blocks on a blank disc, otherwise its size; then the read capacity
    first = re.split(r"READ TRACK INFORMATION\[#2\]", text)[0]
    found = None
    for label, rx in (("free blocks", r"Free Blocks:\s*(\d+)\*2K"), ("track size", r"Track Size:\s*(\d+)\*2K"),
                      ("read capacity", r"READ CAPACITY:\s*(\d+)\*2048"), ("lead-out", r"Legacy lead-out at:\s*(\d+)\*2K")):
        m = re.search(rx, first) or re.search(rx, text)
        if m and int(m.group(1)) > 0:
            found = (int(m.group(1)), label)
            break
    if not found:
        raise ValueError("the capacity of this disc could not be read")
    st = status.group(1).lower() if status else ""
    write_once = re.search(r"-R\b|\+R\b", media) and "RW" not in media
    note = ""
    if write_once and st and st != "blank":
        note = "This write-once disc is already written; a new random disc needs a blank one."
    return dict(sectors=found[0], source=found[1], media=media, status=st, note=note)
