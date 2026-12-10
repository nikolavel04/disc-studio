"""Shortcuts: the applications menu, the desktop and start at login (freedesktop .desktop files)."""

import os
import re
import shutil
import subprocess
import sys

from .config import Cfg, ROOT


# ---------------------------------------------------------------- shortcuts
# A launcher in the applications menu, on the desktop, and (if wanted) one that starts the server at login.
# The launcher runs this file with --open: it starts the server if it is not running and opens the browser.
APP_ID = "disc-studio"
LOGO_FILE = os.path.join(ROOT, "assets", "disc-studio.png")


def shortcut_paths():
    home = os.path.expanduser("~")
    desk = os.path.join(home, "Desktop")
    try:
        r = subprocess.run(["xdg-user-dir", "DESKTOP"], capture_output=True, text=True, timeout=5)
        if r.returncode == 0 and r.stdout.strip():
            desk = r.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        pass
    data = os.environ.get("XDG_DATA_HOME") or os.path.join(home, ".local", "share")
    conf = os.environ.get("XDG_CONFIG_HOME") or os.path.join(home, ".config")
    return dict(menu=os.path.join(data, "applications", APP_ID + ".desktop"),
                desktop=os.path.join(desk, APP_ID + ".desktop"),
                autostart=os.path.join(conf, "autostart", APP_ID + ".desktop"),
                icon=os.path.join(data, "icons", "hicolor", "256x256", "apps", APP_ID + ".png"))


def shortcut_state():
    p = shortcut_paths()
    return {k: os.path.isfile(p[k]) for k in ("menu", "desktop", "autostart")}


def desktop_quote(arg):
    """One argument of a .desktop Exec line: double quotes when needed, with \\ " ` $ escaped, and % doubled."""
    arg = arg.replace("%", "%%")
    if re.search(r'[\s"\'\\><~|&;$*?#()`]', arg):
        arg = '"' + re.sub(r'(["`$\\])', r'\\\1', arg) + '"'
    return arg.replace("\\", "\\\\")      # the .desktop string escape comes on top of the Exec quoting


def desktop_entry(open_browser, terminal):
    args = [sys.executable, os.path.abspath(sys.argv[0]), "--discprobe", Cfg.discprobe, "--python", Cfg.python,
            "--workdir", Cfg.workdir, "--port", str(Cfg.port), "--host", Cfg.host] + (["--open"] if open_browser else [])
    exec_ = " ".join(desktop_quote(a) for a in args)
    return ("[Desktop Entry]\nType=Application\nVersion=1.0\nName=Disc Studio\n"
            "GenericName=Pictures on CDs and DVDs\nComment=Design and burn pictures on the data side of CDs and DVDs\n"
            f"Exec={exec_}\nIcon={shortcut_paths()['icon']}\nTerminal={'true' if terminal else 'false'}\n"
            "Categories=Graphics;AudioVideo;DiscBurning;\nStartupNotify=false\n"
            + ("" if open_browser else "X-GNOME-Autostart-enabled=true\n"))


def shortcut_apply(want, terminal=False):
    p = shortcut_paths()
    os.makedirs(os.path.dirname(p["icon"]), exist_ok=True)
    shutil.copyfile(LOGO_FILE, p["icon"])
    done = []
    for k in ("menu", "desktop", "autostart"):
        path = p[k]
        if want.get(k):
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                f.write(desktop_entry(k != "autostart", terminal and k != "autostart"))
            os.chmod(path, 0o755)
            if k == "desktop":      # so the desktop runs it without asking whether to trust it
                try:
                    subprocess.run(["gio", "set", path, "metadata::trusted", "true"], capture_output=True, timeout=5)
                except (OSError, subprocess.SubprocessError):
                    pass
            done.append(k)
        elif os.path.isfile(path):
            os.remove(path)
    try:
        subprocess.run(["update-desktop-database", os.path.dirname(p["menu"])], capture_output=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        pass
    return shortcut_state()
