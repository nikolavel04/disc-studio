#!/usr/bin/env python3
"""Disc Studio: design pictures for the data side of CDs and DVDs, and burn them with disc-probe.

Run:
    python3 disc_studio.py --discprobe ~/Downloads/disc-probe

The server listens on 0.0.0.0:8080 and prints a link with an access token. Open it in a
browser on this computer or any other one on the network. Without the token nothing works.

Only the Python standard library is needed. disc-probe runs from its own .venv; burning
uses growisofs (dvd+rw-tools) for DVD and cdrdao or wodim for CD.

The code is in discstudio/, the page in web/, the example pictures in examples/.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from discstudio.server import main  # noqa: E402

if __name__ == "__main__":
    main()
