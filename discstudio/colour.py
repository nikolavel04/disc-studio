"""Colour pictures: disc-probe colour-design and the light-model tables for the browser preview."""

import json
import os
import zipfile

from .config import Cfg, NAME_RE, colour_dir, colour_file, num
from .jobs import dp_step


# Run with disc-probe's own Python (numpy, Pillow) from its folder: turns compose's labels into what the
# browser needs for the colour preview, a small label image and the light model of each texture in use.
COLOUR_HELPER = r'''
import json, sys
import numpy as np
from PIL import Image
from discprobe import simulate, editor_colour
work, npy, texj, out_png, out_json = sys.argv[1:6]
labels = np.load(npy, mmap_mode="r")
step = max(1, labels.shape[0] // 3000)
Image.fromarray(np.ascontiguousarray(labels[step // 2::step, step // 2::step]).astype(np.uint8), "L").save(out_png, optimize=True)
tex = json.load(open(texj))["textures"]
single, groove = simulate._tables()[0], simulate._tables()[1]
used = sorted(int(v) for v in np.unique(labels[::2, ::2]))
zero = np.zeros(single.shape[1:])
rows = [(single.mean(0) if t == "RND" else simulate._texture_table(t) if i in used else zero).reshape(-1)
        for i, t in enumerate(tex)]
doc = json.load(open(work))
pose = editor_colour.rig_pose(doc["scene"]["rig"])
json.dump(dict(textures=tex, steps=int(single.shape[1]),
               rows=[np.round(r, 5).tolist() for r in rows],
               random=np.round(single.mean(0).reshape(-1), 5).tolist(),
               groove=np.round(np.asarray(groove).reshape(-1), 5).tolist(),
               camera=[float(v) for v in pose["camera"]], flash=[float(v) for v in pose["flash"]],
               used=used), open(out_json, "w"))
print(f"colour preview data: {len(tex)} textures, labels {labels.shape[0] // step} px")
# The colour model disc-probe uses to predict a colour work (simulate_a3, as in its editor preview):
# XYZ light per texture against the along-track factor, on a fixed grid, for the textures in use.
from discprobe import simulate_a3
from discprobe.editor_colour import active_table
table = active_table(doc)
missing = {simulate_a3.canonical(m["spec"]) for m in doc["materials"]} - table["specs"].keys()
if missing:
    fallback = simulate_a3.load_table(simulate_a3.TABLE)
    if missing - fallback["specs"].keys():
        fallback = simulate_a3.tables()
    table = {**table, "fallback": fallback}
by_spec = {m["spec"].upper(): m for m in doc["materials"]}
grid = np.arange(0, 401) * 0.0025
scale = float(table.get("delta_scale", 1.0))
ref = float(simulate_a3.reference_y(table))
curves, att, skipped = [], [], []
for i, spec in enumerate(tex):
    m = by_spec.get(spec.upper(), {"spec": spec})
    c = np.zeros((len(grid), 3))
    if i in used:
        try:
            c = simulate_a3.material_xyz(m, grid * scale, table) / ref
        except ValueError:
            skipped.append(spec)
    curves.append(np.round(c.reshape(-1), 6).tolist())
    att.append(1.0 if simulate_a3.canonical(spec) == "A5" else simulate_a3.OTHER_DARK)
k = {n: getattr(simulate_a3, n) for n in ("PITCH_UM", "TEX_GAIN", "DESATURATE", "VEIL", "VEIL_RGB", "GLARE_GAIN",
                                           "RAINBOW_GAIN", "ZERO_ORDER_DARK", "OTHER_DARK")}
a3 = dict(fitted=bool(table.get("fitted")), step=0.0025, n=len(grid), xyz=curves, att=att,
          m=np.asarray(table["m"], float).ravel().tolist(), cmf_first=float(table["cmf_nm"][0]),
          cmf_last=float(table["cmf_nm"][-1]), cmf=np.asarray(table["cmf"], float).ravel().tolist(),
          annulus=doc.get("annulus_mm", [24, 58]), constants=k, skipped=skipped,
          lo=float(table["delta"][0]), hi=float(table["delta"][-1]), scale=scale)
with open(out_json) as f:
    data = json.load(f)
data["a3"] = a3
data["hybrid"] = len(sys.argv) > 6 and sys.argv[6] == "1"
with open(out_json, "w") as f:
    json.dump(data, f)
print(f"colour model: {'fitted' if a3['fitted'] else 'lamp'} table, {len(used)} textures in use" + (f", no curve for {skipped}" if skipped else ""))
'''
# Hybrid mode: where no texture can send colour to the camera from the chosen pose (disc-probe hatches those
# zones and leaves them empty), write the same picture in black and white instead: A5 darkens the disc's mirror
# more than B9, so it shows as darker and lighter mirror, like the black and white discs.
HYBRID_HELPER = r'''
import json, sys
import numpy as np
from PIL import Image
from discprobe import simulate, simulate_a3
from discprobe.editor_colour import active_table, rig_pose
work, npy, texj, picture = sys.argv[1:5]
doc = json.load(open(work))
pose = rig_pose(doc["scene"]["rig"])
table = active_table(doc)
lo, hi, scale = float(table["delta"][0]), float(table["delta"][-1]), float(table.get("delta_scale", 1.0))
tex = [t.upper() for t in json.load(open(texj))["textures"]]
if "A5" not in tex or "B9" not in tex:
    raise SystemExit("hybrid: the texture list has no A5 or B9")
dark, light = tex.index("A5"), tex.index("B9")
keep = [i for i, t in enumerate(tex) if t == "RND"]          # the direction arrow stays as it is
labels = np.load(npy)
n = labels.shape[0]
annulus = doc.get("annulus_mm", [24, 58])
# the same picture, in grey, on the label grid; ordered dither in 2x2-cell blocks (40 um) so the tone shows
grey = np.asarray(Image.open(picture).convert("L").resize((n, n), Image.BILINEAR), dtype=np.float32) / 255
bayer = np.array([[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38],
                  [60, 28, 52, 20, 62, 30, 54, 22], [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25],
                  [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]], np.float32)
bayer = (bayer + .5) / 64
cols = np.arange(n)
x = (cols + .5) * 120 / n - 60
changed = 0
for r0 in range(0, n, 400):
    rows = np.arange(r0, min(n, r0 + 400))
    y = 60 - (rows[:, None] + .5) * 120 / n
    xx = np.broadcast_to(x[None, :], (len(rows), n))
    yy = np.broadcast_to(y, (len(rows), n))
    radius = np.hypot(xx, yy)
    dt = simulate.along_track(xx, yy, pose["camera"], pose["flash"]) * scale
    unseen = ((dt < lo) | (dt > hi)) & (radius >= annulus[0]) & (radius < annulus[1])
    if keep:
        unseen &= ~np.isin(labels[rows], keep)
    thr = bayer[(rows[:, None] // 2) % 8, (cols[None, :] // 2) % 8]
    fill = np.where(grey[rows] < thr, dark, light).astype(np.uint8)
    block = labels[rows]
    block[unseen] = fill[unseen]
    labels[rows] = block
    changed += int(unseen.sum())
np.save(npy, labels)
print(f"hybrid: {changed * 100 / (np.pi * (annulus[1] ** 2 - annulus[0] ** 2) / (120 / n) ** 2):.0f}% of the disc filled in black and white (A5/B9)")
'''
PHONES = ("custom", "iphone17pro")
HEIGHTS_CM = (22.3, 30.0, 40.0, 50.0, 70.0)


def _npy(data):
    """Read a plain .npy array (uint8 or float32) without numpy: returns (shape, flat list)."""
    import ast
    import struct
    if data[:6] != b"\x93NUMPY":
        raise ValueError("not a .npy file")
    if data[6] == 1:
        hlen, start = struct.unpack("<H", data[8:10])[0], 10
    else:
        hlen, start = struct.unpack("<I", data[8:12])[0], 12
    head = ast.literal_eval(data[start:start + hlen].decode("latin1"))
    if head.get("fortran_order"):
        raise ValueError("fortran-ordered array")
    body, shape, descr = data[start + hlen:], tuple(head["shape"]), head["descr"]
    count = 1
    for s in shape:
        count *= s
    if descr in ("|u1", "u1"):
        return shape, list(body[:count])
    if descr == "<f4":
        return shape, list(struct.unpack(f"<{count}f", body[:4 * count]))
    raise ValueError(f"unsupported dtype {descr}")


SIM_CACHE = {}


def sim_tables(dark="A5", light="B9"):
    """The light model from disc-probe's simulate.py: measured colour of each texture by the along-track angle
    term, the mean of all bytes (random data), and the grooves' rainbow. All in linear light, 261 steps of 0.005."""
    path = os.path.join(Cfg.discprobe, "discprobe", "simulate_lut.npz")
    key = (path, os.path.getmtime(path), dark, light)
    if key in SIM_CACHE:
        return SIM_CACHE[key]
    with zipfile.ZipFile(path) as z:
        (nb, ni, nc), single = _npy(z.read("single.npy"))
        gshape, groove = _npy(z.read("groove.npy"))
    lin = lambda v: (v / 255.0) ** 2 - 0.02
    row = lambda byte: [lin(v) for v in single[byte * ni * nc:(byte + 1) * ni * nc]]
    mean = [0.0] * (ni * nc)
    for b in range(nb):
        base = b * ni * nc
        for i in range(ni * nc):
            mean[i] += lin(single[base + i])
    mean = [m / nb for m in mean]
    out = dict(steps=ni, dark=row(int(dark, 16)), light=row(int(light, 16)), random=mean,
               groove=[float(v) for v in groove], camera=[0.0, 70.0, 330.0], flash=[-43.66, 89.79, 330.0])
    SIM_CACHE.clear()
    SIM_CACHE[key] = out
    return out


def colour_steps(p):
    """colour-design -> fit the layer to the whole disc -> compose -> data for the browser preview."""
    pic = str(p.get("picture", ""))
    if not NAME_RE.match(pic) or not os.path.isfile(os.path.join(Cfg.workdir, "pictures", pic)):
        raise ValueError("the picture was not uploaded")
    phone = p.get("phone", "custom")
    if phone not in PHONES:
        raise ValueError("unknown phone")
    height = num(p, "height", 20, 80)
    if not any(abs(height - h) < 0.01 for h in HEIGHTS_CM):
        raise ValueError("height must be one of " + ", ".join(f"{h:g}" for h in HEIGHTS_CM) + " cm")
    mapping = p.get("mapping", "perceptual")
    dither = p.get("dither", "ordered")
    if mapping not in ("perceptual", "vivid") or dither not in ("ordered", "nearest"):
        raise ValueError("unknown colour option")
    args = ["colour-design", os.path.join(Cfg.workdir, "pictures", pic), "--phone", phone, "--height", f"{height:g}",
            "--mapping", mapping, "--dither", dither, "-o", colour_file("work.json")]
    if phone == "custom":
        args += ["--flash-mm", num(p, "flash_mm", 10, 60, cast=int)]
    if not p.get("arrow", True):
        args.append("--no-arrow")

    def prepare(job):
        os.makedirs(colour_dir(), exist_ok=True)
        for f in os.listdir(colour_dir()):
            os.remove(colour_file(f))

    def whole_disc(job):
        # colour-design fits the picture to 116 mm; ours already is the whole 120 mm disc, centred
        with open(colour_file("work.json"), encoding="utf-8") as f:
            doc = json.load(f)
        for layer in doc.get("layers", []):
            if layer.get("id") == 1 and layer.get("kind") == "image":
                layer.update(x=0, y=0, width=120.0)
        with open(colour_file("work.json"), "w", encoding="utf-8") as f:
            json.dump(doc, f)
        job.add("The picture covers the whole disc (120 mm).")

    return [dict(label="Prepare", kind="func", func=prepare),
            dp_step("Map colours to disc textures (colour-design)", *args),
            dict(label="Fit to the disc", kind="func", func=whole_disc),
            dp_step("Predicted photo (simulate)", "simulate", "--work", colour_file("work.json"),
                    "--output", colour_file("preview.png"), "--size", 900),
            dp_step("Texture labels (compose)", "compose", colour_file("work.json"), "--out", colour_file("design.npy")),
            *([dict(label="Hybrid: black and white where colour cannot show", kind="plain", cwd=Cfg.discprobe,
                    show="python (Disc Studio helper: fill the zones without colour with A5/B9)",
                    argv=[Cfg.python, "-c", HYBRID_HELPER, colour_file("work.json"), colour_file("design.npy"),
                          colour_file("design.textures.json"), os.path.join(Cfg.workdir, "pictures", pic)])]
              if p.get("hybrid") else []),
            dict(label="Data for the colour preview", kind="plain", cwd=Cfg.discprobe,
                 show="python (Disc Studio helper: labels and light model for the colour preview)",
                 argv=[Cfg.python, "-c", COLOUR_HELPER, colour_file("work.json"), colour_file("design.npy"),
                       colour_file("design.textures.json"), colour_file("labels.png"), colour_file("lut.json"),
                       "1" if p.get("hybrid") else "0"])]
