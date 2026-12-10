<!-- github-only -->
<p align="center">
  <img src="assets/disc-studio.png" width="120" alt="Disc Studio logo">
</p>

<h1 align="center">Disc Studio</h1>

<p align="center"><b>Design pictures for the data side of CDs and DVDs, preview how they catch the light, and burn them.</b></p>

<p align="center">
  <a href="https://github.com/nikolavel04/disc-studio/releases/latest"><img src="https://img.shields.io/github/v/release/nikolavel04/disc-studio?label=version&color=7c5cd6" alt="version"></a>
  <img src="https://img.shields.io/badge/python-3.9%2B-3776AB" alt="Python 3.9+">
  <img src="https://img.shields.io/badge/platform-Linux-e07ad9" alt="platform Linux">
  <img src="https://img.shields.io/badge/discs-DVD%20%7C%20CD-6fd3ff" alt="discs DVD | CD">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/nikolavel04/disc-studio?color=6fd39b" alt="license"></a>
  <a href="https://github.com/nikolavel04/disc-studio/stargazers"><img src="https://img.shields.io/github/stars/nikolavel04/disc-studio?color=555" alt="stars"></a>
  <a href="https://ko-fi.com/nikolavel"><img src="https://img.shields.io/badge/Ko--fi-support-ff5e5b?logo=ko-fi&logoColor=white" alt="Ko-fi"></a>
</p>

---
<!-- /github-only -->
<!-- app: # Disc Studio -->

Disc Studio lays out pictures, text and drawings for the **data side of a DVD or CD**, shows how the disc will catch the light, and burns the result. Nothing is printed: the picture is written into the data itself, so it appears in the rainbow sheen of the disc when you tilt it under a light.

The disc work is done by [disc-probe](https://github.com/Ashley-QwQ/disc-probe). It measures your disc and drive, converts colours, models the light and writes the image. Disc Studio is where you design, preview, calibrate and burn, from any browser on your network.

> Disc Studio is an unofficial web front end for disc-probe. It is not related to DiscImageStudio.
>
> Everything runs on the computer with the disc drive. The browser can be on that computer, or on another computer, a tablet or a phone.

<!-- github-only -->
## Screenshots

<p align="center">
  <img src="docs/images/real-preview.png" width="860" alt="The real preview: the design as the disc shows it under a light">
  <br><sub>The real preview: the design as the disc will show it under a light, from disc-probe's measured light model</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/editor.png" alt="The editor"><br><sub><b>Editor</b>: layers, tools, properties and the console</sub></td>
    <td width="50%"><img src="docs/images/3d.png" alt="The 3D view"><br><sub><b>3D</b>: turn the disc and move the lamp</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/examples.png" alt="Example pictures"><br><sub><b>Example pictures</b>: ready to burn, fitted to your disc</sub></td>
    <td width="50%"><img src="docs/images/templates.png" alt="Templates"><br><sub><b>Templates</b>: mixtape, birthday and gift discs</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/history.png" alt="Burn history"><br><sub><b>Burn history</b>: every disc with its design and notes</sub></td>
    <td width="50%"><img src="docs/images/calibration.png" alt="Calibration"><br><sub><b>Calibration</b>: your disc type, measured on your drive</sub></td>
  </tr>
</table>
<!-- /github-only -->

---

## Contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Starting Disc Studio](#starting-disc-studio)
- [Your first disc](#your-first-disc)
- [The window](#the-window)
- [Calibration](#calibration)
- [Fine-tune from a photo](#fine-tune-from-a-photo)
- [Designing](#designing)
- [Example pictures](#example-pictures)
- [Templates](#templates)
- [Panorama ring](#panorama-ring)
- [Test patterns](#test-patterns)
- [Mosaic across discs](#mosaic-across-discs)
- [Small pictures to cut out](#small-pictures-to-cut-out)
- [Black and white or colour](#black-and-white-or-colour)
- [Real preview and 3D](#real-preview-and-3d)
- [Making and burning the disc](#making-and-burning-the-disc)
- [CD discs](#cd-discs)
- [Files on a picture DVD](#files-on-a-picture-dvd)
- [Burn history](#burn-history)
- [Projects](#projects)
- [Keyboard and mouse](#keyboard-and-mouse)
- [Files and folders](#files-and-folders)
- [Project layout](#project-layout)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Credits](#credits)

---

## Requirements

| What | Why |
| --- | --- |
| Linux with a DVD or CD writer | burning and measuring; tested with a Lite-On iHAS122 |
| Python 3.9 or newer | runs Disc Studio itself (standard library only) |
| disc-probe in its own Python environment | calibration, colour, light model, images |
| `dvd+rw-tools` (`growisofs`, `dvd+rw-format`, `dvd+rw-mediainfo`) | burning DVDs, blanking DVD-RW, disc details |
| `wodim` and `cdrdao` | burning and blanking CDs (only needed for CD) |
| `udisks2` (`udisksctl`) | unmounting a disc the desktop mounted, before it is written |
| A modern browser with WebGL | the real preview and 3D |

**Blank discs:** rewritable discs (**DVD+RW**, **DVD-RW**, **CD-RW**) are ideal while you learn, because every try can be written over. DVD-R gives strong contrast but can be written only once. Every disc type needs its own calibration (see [Calibration](#calibration)).

## Installation

Install the tools and disc-probe:

```bash
sudo apt install -y git python3-venv dvd+rw-tools wodim cdrdao udisks2
cd ~/Downloads
git clone https://github.com/Ashley-QwQ/disc-probe
cd disc-probe
python3 -m venv .venv
.venv/bin/pip install numpy pillow scipy opencv-python-headless
.venv/bin/python -m discprobe selftest
```

If the self test stops with **Illegal instruction**, your processor is older than the ready-made packages expect. Use the distribution's packages instead:

```bash
sudo apt install -y python3-numpy python3-scipy python3-pil python3-opencv
rm -rf .venv
python3 -m venv --system-site-packages .venv
.venv/bin/python -m discprobe selftest
```

Your user needs access to the drive. If *Disc information* cannot open it, run `sudo usermod -aG cdrom $USER`, then log out and in again. Do not start Disc Studio with `sudo`: files made as root cannot be changed later by your user (see [Troubleshooting](#troubleshooting)).

## Starting Disc Studio

Get Disc Studio itself (any folder will do) and start it:

```bash
cd ~/Downloads
git clone https://github.com/nikolavel04/disc-studio      # or unpack the zip
cd disc-studio
python3 disc_studio.py --discprobe ~/Downloads/disc-probe
```

It prints links with an access token, for example `http://192.168.1.18:8080/?t=…`. Open one in a browser. The token is kept in the work folder, so the link stays the same between starts.

| Option | Default | Meaning |
| --- | --- | --- |
| `--discprobe` | `~/Downloads/disc-probe` | the disc-probe folder |
| `--python` | `<discprobe>/.venv/bin/python` | the Python that has disc-probe's packages |
| `--drive` | last chosen, else `/dev/sr0` | the drive (it can also be chosen in the app: Disc → Drive…) |
| `--workdir` | `~/disc-studio` | images, pictures, uploads, settings, the token |
| `--host` / `--port` | `0.0.0.0` / `8080` | where the server listens |
| `--new-token` | | make a new token; old links stop working |
| `--open` | | open the app in the browser; if the server is already running, only that |
| `--version` | | print the version and exit |

**A shortcut instead of the terminal.** **File → Create shortcut…** puts a Disc Studio icon in the applications menu (Graphics) and on the desktop. It starts the server with the same settings as now, if it is not running yet, and opens the app in the browser. *Start the server when I log in* also starts it at login, without a browser window, so the link on your phone works right away. **File → Stop the Disc Studio server…** stops a server that runs without a terminal.

## Your first disc

1. Choose **DVD** or **CD** in the option bar (*Disc*).
2. Calibrate this disc type on this drive: **Calibration → Calibrations…**, tabs 1 to 3 (random disc, drive check, geometry). This is done once per disc type.
3. Pick a picture: **Layer → Example pictures…** gives ready-made ring pictures that fit the disc at once, **Layer → Templates…** a mixtape, birthday or gift disc, or add your own image, text and drawings.
4. Look at it in the **Real preview** (key `2`).
5. **File → Make and burn…**, put in a blank disc, and wait for the window that says the disc is burned.
6. Look at the disc under a single light, tilting it slowly.

## The window

- **Menu bar**: File, Edit, Layer, View, Colour, Calibration, Disc, Help.
- **Option bar**: *Disc* (DVD or CD), *Along-track* (CD only, see [CD discs](#cd-discs)), *Output* (black and white or colour), the *Calibration* in use, the drawing *Zone* with *Fit*, and the *Background*. While a tool or a mosaic is active, its options appear here too.
- **Toolbar** on the left:
  - undo and redo;
  - the move, draw, eraser and crop tools;
  - new image, text and drawing layers, mosaic, example pictures, templates, panorama ring and test patterns;
  - the three views: edit, real preview and 3D.
- **Canvas** in the middle: the disc as seen from its shiny side.
- **Panels** on the right: *Light* (in the previews), *Properties* of the selected layer, *Layers* and the *Console*. The console shows every job with two progress bars (the current step and the whole job) and its full log.
- **Status bar**: zoom, view rotation, the drive in use (click it to change), the tools that were found (✓) or are missing (×), and the server's state.

Calibration, colour, burning and the other settings live in their own windows, opened from the menus. Windows can be moved by their title bar, and close with ×, `Esc` or a click outside them. Right-click anywhere for a menu that fits the spot. Hover over a button to see what it does.

**Panels** can be arranged:

- Click a panel's title to fold it.
- Drag a panel by its title to change the order, or out of the side panel to give it its own window. Drag that window back onto the side panel, or click its dock button, to attach it again.
- The **View** menu shows and hides panels completely; *Reset panels* puts everything back.
- The layout is remembered in this browser.

## Calibration

Every disc type and drive has its own geometry: where the spiral starts and how tightly it is wound. Without it the picture smears into rings. disc-probe measures it by timing reads on a disc full of random data. Open **Calibration → Calibrations…**; the steps are its tabs.

1. **Random disc.** Make `random.iso` and burn it. The number of sectors is read from the disc in the drive when the tab opens (*Read from the disc* reads it again), so the image always fits the disc.
2. **Drive check (timing).** You want **CAV** with jitter below about 2°. If it says CLV, or the jitter is high, try another speed. An iHAS drive was CAV at 8x (11 080 kB/s) with about 0.6° jitter, but CLV at 4x. When the check ends, a window gives the verdict (CAV or not; jitter fine, noisy or too high, by disc-probe's own limits), and the tabs keep showing the last result for DVD and CD separately.
3. **Geometry.** Run it at the speed that gave CAV. When the track pitch varies, disc-probe measures extra points for a smooth correction; that can take more than an hour. If the drive check failed, was CLV, was too noisy, or ran at another speed or read size, Disc Studio asks before it starts.

Speeds are shown both ways, for example *8x (11 080 kB/s)*; for a CD, 1x is 176.4 kB/s. The calibration window closes by itself when a job starts, so you can follow it in the console.

**The calibration list** (first tab) shows the calibrations of the disc type you are in (DVD or CD):

- The **selected** one is used for every picture. Your choice is remembered for DVD and for CD separately, also after a reload.
- A new geometry is selected and its zone applied as soon as it is measured.
- **Rename** a calibration to say what it is for, for example "Verbatim DVD+RW · iHAS". **Delete** moves it to `deleted-calibrations` in the work folder, so nothing is lost by mistake.
- **Load calibration…** takes a calibration made elsewhere: a zip of its `results/geo-…` folder, or `summary.json` together with `correction.json`.

**Gaps.** A geometry can leave radii unmeasured where the drive could not read. They are listed under the calibration and drawn as red rings on the disc. A zone across a gap is refused, as disc-probe would refuse it. There are two ways out:

- **Measure the gaps** runs `geo --resume` on the same measuring disc. It reads only those radii and gives a new, complete calibration. disc-probe cannot resume a geometry that has a correction pass, so the button is off for those.
- **Draw across the gaps** makes a bridged copy of the calibration that spans gaps up to 2 mm. When the same gaps come back every time (it happens on some drives with CD-RW), this is the practical answer; burned pictures showed no rings where the gaps were.

**The zone.** The picture is drawn between the two radii in the option bar. Choosing a calibration sets them from its measured range, 0.1 mm inside on each end; *Fit* sets them again. A zone outside what the calibration measured, across a gap, or outside the recordable area of the disc turns red, and the picture cannot be made until it is fixed.

> One calibration fits one kind of disc on one drive. Another brand, batch or drive needs a new measurement.

## Fine-tune from a photo

If burned radial lines come out wavy or twisted, the calibration can be fine-tuned from a photo (**Calibration → 4. Fine-tune from a photo…**):

1. **Burn the Spokes test pattern.** It has an arrow at 12 o'clock and a dot at about 3 o'clock.
2. **Photograph the disc** and add the photo.
3. **Mark the disc on the photo.** Click 6 or more points on the outer edge of the disc and 5 or more on the edge of the centre hole, all around. Then click the tip of the arrow and the dot, or skip the dot. The photo is straightened from these, as if it was taken straight from above. Check that the dashed circles and spokes sit on it.
4. **Mark the lines.** Choose one of two ways; you can switch between *Auto* and *By hand* at any time:
   - *Trace the lines automatically*: click a traced line to leave it out, or click elsewhere to add a point.
   - *Click points by hand* along the burned lines: `Shift`-click removes a point, `Backspace` the last one.

While fine-tuning, only the photo is shown, so its edges are easy to click; *Show it* brings the design back.

Disc Studio measures the angle error at each radius. When the spokes show that the error also changes around the disc, it measures that too (*Detail around the disc*: auto, or 0–4). Pink shows where the lines came out, blue where they should be.

From then on, every picture is turned back by that error before it is burned. *Show it* previews what will really be burned, and the console says whether the fine-tune was applied. The fine-tune belongs to the selected calibration and is kept in this browser. Burn the pattern again to check; a second round adds to the first.

## Designing

Add layers with the toolbar, the **Layer** menu, a right click on the canvas, or by **dropping pictures from a folder** straight onto the disc. Each dropped picture becomes a new image layer where you dropped it; dropping a `.dstudio` file opens that project.

**Layer types:**

- **Image**: any picture, several at once. In black and white each image has its own picture mode, threshold, contrast, brightness, invert and mirror. *White is transparent* lets a logo sit on top of other layers. *Use: reference only* shows a picture as it is and never burns it, for tracing or comparing.
- **Text**: several lines, any installed font, size in millimetres, letter spacing, bold and italic. **Curved** bends it around the centre; **Bottom arc** reads the right way up at the bottom.
- **Drawing**: freehand with the draw tool, in dark or light ink.

**Working with layers:**

- Click a layer to select it; click outside every layer to clear the selection.
- Drag inside the box to move. **Edges** resize, **corners** rotate (`Shift`: 15° steps).
- **Radial** turns a layer so its top faces the centre or the rim, and keeps it so while you move it around the disc.
- **Fit picture**, **Fill with picture**, **Centre** and **Rotation 0°** are in the Layer menu and the right-click menu.
- **Drag a row in the layer list** to change the order: the top of the list is drawn last. Hide, duplicate and delete from there too.
- **Undo** and **redo** go back and forth through every change to the design.

**Tools.** Their options appear in the option bar while they are active.

- **Draw** (`B`): brush size and ink (or colour, in colour mode). The cursor is a circle as big as the brush; `[` and `]` change the size.
- **Eraser** (`E`): erases from the selected layer, whatever it is: a picture, text or a drawing. The erasing belongs to the layer, so it moves, turns and resizes with it. *Restore erased parts* brings everything back.
- **Crop** (`C`, or double-click a picture): drag the edges or corners to cut the picture. The rest of it shows faintly, so you see what is cut away. *Reset crop* brings the whole picture back.

**Picture modes** (black and white):

- threshold;
- error diffusion: Floyd–Steinberg, Atkinson, Jarvis–Judice–Ninke, Stucki, Sierra and Burkes;
- ordered Bayer and random noise;
- screens measured in millimetres on the disc: halftone dots, lines, rings and a spiral, with their spacing and angle.

**Grey view** (View → Show pictures in grey, off by default) shows pictures as plain grey while editing, with their brightness and contrast, as in disc-probe's own editor. The picture mode is applied when the picture is made, and the real preview shows it. With grey view off you see the dithered black and white while editing. The choice is remembered.

**The view** only changes how you look at the disc, never the design:

- Zoom with `Ctrl` + wheel (30% to 1200%).
- Turn the view with `Alt` + wheel or by dragging the small **triangle at 12 o'clock**. The disc always turns around its own centre, even when you have panned away.
- Pan by dragging an empty spot.

## Example pictures

**Layer → Example pictures…** (or the ring button in the toolbar) opens 15 ready-made ring pictures: suns, forests, a labyrinth, a dragon, koi, film strips and more.

- **Automatic fit.** The picture you pick is fitted to the writable zone of the disc mode you are in (CD or DVD). Disc Studio finds the ring in the picture (its centre, outer and inner edge) and scales it so the outer edge sits just inside the zone. The console says how big the ring came out; if the ring is too wide for the zone, a window says so.
- **Ready to burn.** The picture is set to black and white with a plain threshold, so *Add and burn…* makes and burns it right away.
- **Options.** *Replace the current design* is on by default; undo brings the old design back. *Invert* gives a light picture on a dark ring.
- **Your own pictures** appear in the same window if you put PNG or JPG files in `~/disc-studio/examples`. Black art on white works best.

## Templates

**Layer → Templates…** (or the toolbar) lays out a whole disc from a few lines you type. The preview changes as you type.

| Template | You fill in | On the disc |
| --- | --- | --- |
| **Mixtape** | title, a line under it, the tracks (one per line), numbers, font | the title curved along the top; the tracks under it down to the hub, then on from the hub towards the rim, so the list reads from top to bottom |
| **Birthday** | greeting, name, age, date, stars, font | the greeting at the top, the age on both sides, the name and date at the bottom, stars around |
| **Gift** | for whom, the dedication (one line each), from, date, hearts, font | "For …" at the top, the dedication at the bottom with the signature last, hearts on both sides |

Lines that are too long for their arc are made smaller to fit; lines that do not fit at all are left out, and the console says so. *Replace the current design* is on by default (undo brings the old one back). Everything becomes ordinary text layers, so you can move, resize or change any of them afterwards.

## Panorama ring

**Layer → Panorama ring…** (or the toolbar) wraps a wide picture around the disc as a ring: a panorama, a skyline, a row of faces. The picture's left edge starts at the *Start angle* and it runs clockwise.

- **Outer** and **inner radius**: the ring starts as the drawing zone.
- **Proportions: keep** sets the inner radius so the picture is neither stretched nor squeezed. When a new picture is chosen, the number of copies that fits it best is chosen too.
- **Top of picture**: *towards the rim* (the sky outside), or *towards the centre*. Then it runs the other way, so it still reads upright at the bottom.
- **Around the disc**: once, or up to four copies.
- **Seam**: *blend the ends* cross-fades where the end meets the start; *mirror every other copy* makes the seam disappear completely; *as it is* leaves it.
- **Picture mode**, **Threshold**, **Contrast** and **Brightness**, with a live black-and-white preview.

The note under the preview says how the picture fits and warns when the ring leaves the zone. The ring becomes an image layer. Select it and open *Panorama ring…* again to change it (*Update the ring*) while the page is open.

## Test patterns

**Layer → Insert test pattern…** (or the toolbar) draws lines for checking the geometry and the contrast of a disc:

- crosses around the disc;
- a big cross;
- a grid;
- spokes (with the arrow and dot used by the fine-tune);
- rings.

You choose the line width, count, size or radius, and ink. The lines stay inside the drawing zone and become an ordinary drawing layer.

## Mosaic across discs

**Layer → Mosaic across discs…** (or the mosaic button in the toolbar) cuts one big picture into square tiles, four on each disc. A tile is about 27–29 mm on a whole DVD zone, so a 2×2 picture fits on one disc.

**Rotation.** Every tile is burned turned by the angle of its place on the disc. After cutting, turn each tile so its ▲ points up. Then all tiles have their tracks the same way to the picture and catch the light alike.

**The mosaic window:**

- **Columns** and **Rows**.
- **Tile size**: the largest that fits the zone is worked out for you.
- **Cut margin**.
- **Cut guide**: corner marks or an outline.
- **Labels**: A1, B3 … ▲, next to each tile.
- **Picture mode**, **Threshold**, **Contrast** and **Brightness**.
- **Preview: how it burns** shows the tiles in black and white with these settings, live.
- **Reset to defaults** puts every setting back.

**After the mosaic is made,** the option bar shows:

- **Mosaic disc**: choose which disc to see and edit.
- **Burn all…**: burns the discs one after another, asking for the next blank disc in between.
- **Map…**: shows where each tile goes, and downloads the map as a PNG to print.
- **Settings…** and **✕**: change the mosaic, or leave mosaic mode. The tiles then stay as ordinary layers.

## Small pictures to cut out

- **Frame on the disc** (picture properties): an outline or corner marks just outside the picture, burned dark with it (line width 0.2–3 mm). Use it to cut a small picture out of the disc.
- **Picture bounds** (View → Show picture bounds, off by default, remembered): a dashed frame around every picture with corner marks and its size in mm on a dark tag. It is only a guide on the screen and is not burned.

## Black and white or colour

**Black and white** writes two textures: a dark one (A5) and a light one (B9). It works from almost every angle and shows the most contrast. CD pictures are always black and white.

**Colour** (DVD only) converts the design to disc-probe's palette of textures (16 colours and 5 greys). On a disc, colour comes from diffraction, so it is right only from **one camera position**: your phone held flat above the disc, flash on, at the height you choose. Set it in **Colour → Colour settings…**:

| Setting | Meaning |
| --- | --- |
| Phone | *My phone* with the distance from the main lens to the flash in mm, or the built-in iPhone 17 Pro |
| Shooting height | 22.3, 30, 40, 50 or 70 cm above the disc |
| Mapping | *Perceptual* keeps colours truer, *Vivid* brighter |
| Dither | *Ordered* mixes textures for in-between colours, *None* uses the nearest one |
| Direction arrow | an arrow at 12 o'clock showing how to hold the phone |
| Hybrid | fills the zones that cannot show colour with the same picture in black and white |

**Zones without colour.** Above and below the centre, along the line from the phone to the flash, no texture can send colour to the camera. Those zones are hatched in the converted view.

- Lower shooting heights make them smaller. For a 15 mm flash distance they cover about 22% of the disc at 22.3 cm, 30% at 30 cm and 41% at 40 cm.
- With **Hybrid** on, they show the picture as darker and lighter mirror instead of staying empty.
- Put faces and text to the left and right of the centre.

**Convert colours** runs the conversion; *Show converted* then shows disc-probe's predicted photo. *Make picture.iso* in colour mode converts again by itself.

> The palette was measured on DVD-R and is not yet confirmed by photos. A DVD±RW shows paler colours.

## Real preview and 3D

**Real preview** (key `2`) renders the disc with disc-probe's measured light model. Move the mouse over the disc to move the light. *Phone* moves the camera and flash together; *Lamp* moves only the lamp. *Room light* adds the room's reflection, which is how the hybrid zones show.

**3D** (key `3`) puts the same model on a disc in perspective:

- Drag to turn it all the way round; the back shows the label side.
- `Shift` + drag moves the lamp, and the wheel sets the distance.
- *Orbit* turns it slowly by itself.

Both previews follow your edits. In colour mode they show the last conversion. The light model was measured on DVD, so for a CD it is only a guide. **File → Export preview image…** saves what you see.

## Making and burning the disc

1. Pick the calibration in the option bar and check the **zone**: it must be inside the measured range (the green circles). The fine-tune, if there is one, is applied by itself.
2. **File → Make picture.iso** (for a CD: `cd-picture.iso`). The console shows each step; a colour picture takes about 4 minutes before burning.
3. **File → Burn existing picture.iso…**, or **Make and burn…** to do both. Every burn asks first, because it overwrites the disc.

**Before burning,** Disc Studio unmounts the disc if the desktop mounted it (with `udisksctl`, no root needed). A mounted disc cannot be written or blanked.

**When the burn ends,** a window says so and offers to eject the disc. The same happens for any long job.

**Burn settings** (Disc → Burning and drawing zone):

- **Burn speed**: auto, or a fixed speed.
- **CD writing way**: auto, or one fixed way (see [CD discs](#cd-discs)).

**Rewritable discs:**

- A **DVD+RW** is simply written over and never needs blanking.
- A **DVD-RW** can be blanked fully with **Disc → Blank DVD-RW…**.
- A **CD-RW** must be blanked before it is written again: **Disc → Blank CD-RW…** (`wodim blank=fast`).

**Other Disc menu items:**

- **Disc information** shows what disc-probe reads from the disc in the drive.
- **Eject**.
- **Drive…** lists the optical drives of the computer with their names. The choice is remembered.

Look at the disc under a single light, tilting it slowly. For a colour disc, take the photo from the height you chose, with the flash on.

## CD discs

Choose **CD** in the option bar (*Disc*). Everything works as for DVD, with these differences:

- **Images.** The random disc and the pictures are made as `cd-random.iso` / `cd-picture.iso` with a cdrdao `.toc` beside them. They are burned in Mode 2 Form 1, the layout disc-probe pre-scrambles for.
- **Writing way.** Drives differ in the write mode they accept for this layout. On *auto*, Disc Studio tries these in turn until one starts writing:
  1. cdrdao session-at-once;
  2. cdrdao raw;
  3. wodim session-at-once;
  4. wodim track-at-once;
  5. wodim raw.

  The way that works is remembered for the drive. An iHAS122 takes cdrdao session-at-once, once the CD-RW is blank. Disc → Burning and drawing zone shows and changes it.
- **Capacity.** The random disc's size is read from the disc's lead-out (`wodim -atip`); an 80-minute disc has about 359 600 usable sectors.
- **Calibration.** Drive check and geometry offer CD speeds (8x = 1411 kB/s is what disc-probe recommends). The geometry runs with `--host-delay-ms 35` over 2000–356000. CD calibrations are listed only in CD mode.
- **Zone.** The area inside 26 mm is kept for the file system.
- **Pictures.** A CD picture is black and white, without data files.
- **Along-track frames.** This is the one constant the timing cannot see on a CD: where the data sits along the track. If radial lines on a burned Spokes disc are twisted (more near the centre than at the rim), it is off. The fine-tune from a photo corrects exactly that twist. disc-probe prints "Photo L not applied: no_photo" when it has no photo-based value of this constant; that is only information.

## Files on a picture DVD

**Disc → Files on the disc…** makes a data DVD with your picture on it:

1. Add files or a whole folder. They are copied to the computer with the drive.
2. Tick *Put these files on the picture disc*.

disc-probe writes the files as a normal ISO 9660 + Joliet disc that any computer opens. They go on their own ring of the disc, either inner (from the hole) or outer (at the edge), and the picture uses the rest.

The window shows which radii the files take, and the ring is shown on the disc. If the files reach into the picture's zone, it says so before the picture is made. Large files push the picture outwards: about 300 MB take the radii from 24 to 27.5 mm.

## Burn history

**Disc → Burn history…** lists every picture you have burned, newest first, with:

- a picture of the design, and the date;
- DVD or CD, and whether the burn finished, failed or was cancelled;
- the calibration, zone, fine-tune, speed, how long it took, and (for a CD) the writing way;
- the layers, and for a mosaic which disc of how many it was.

For every entry you can:

- **write notes**, for example how it came out, under which light, what to change;
- **add a photo** of the burned disc, to compare later (click a picture to see it large);
- **open the design** it was made from, exactly as it was burned, to burn it again or change it;
- **delete** the entry.

How it works: when a picture is made, a snapshot of the design goes with it (`iso/picture-snapshot.zip`). Every burn of that picture, also *Burn existing picture.iso…* later, copies the snapshot into `history/`. A burn of a picture made before this feature has no design. *Filter* shows only DVD or only CD.

## Projects

**File → Save** writes a `.dstudio` file. It is a zip with:

- `project.json`: every layer (position, size, rotation, text, strokes, settings), the output mode, colour settings, zone and calibration;
- `assets/`: the original pictures at full quality.

**File → Open** reads it back. The design is also saved in the browser all the time; after a reload, **File → Restore last design** brings it back. **File → New design** starts over.

## Keyboard and mouse

| Keys | Action |
| --- | --- |
| `Ctrl` `Z` / `Ctrl` `Shift` `Z` or `Ctrl` `Y` | undo / redo |
| `V` / `B` / `E` / `C` | move / draw / eraser / crop tool |
| `[` / `]` | smaller / larger brush or eraser |
| `Esc`, `Enter` | back to the move tool (`Enter` finishes cropping) |
| `1` `2` `3` | edit / real preview / 3D |
| `Ctrl` `S` / `Ctrl` `O` | save / open a project |
| `Ctrl` `J`, `Del` | duplicate, delete the layer |
| `Ctrl` `]` / `Ctrl` `[` | bring forward / send backward |
| `Ctrl` `+` `−` `0` | zoom in, out, reset the view |
| Arrows (with `Shift`) | nudge 0.5 mm (2 mm) |
| Wheel | size of the selected layer, or zoom when nothing is selected |
| `Shift` + wheel / `Alt` + wheel | rotate the layer / turn the view |
| Drag an empty spot | pan the view |
| Right click | menu for the spot |
| In drop-down lists | arrows, `Enter`, `Esc`, or type the first letters |

## Files and folders

Everything Disc Studio makes goes into the work folder (`~/disc-studio`):

```text
token.txt               the access token
settings.json           the drive, the CD writing way, calibration names
iso/random.iso          the random-data DVD for calibration
iso/picture.iso         the DVD picture
iso/cd-random.iso       the random-data CD (with cd-random.toc)
iso/cd-picture.iso      the CD picture (with cd-picture.toc)
pictures/               designs uploaded from the browser
colour/                 the last colour conversion (work.json, design.npy, previews)
disc-files/             files to put on a picture DVD
history/                the burn history: entry.json, thumb.png, design.dstudio, photo per burn
iso/*picture-snapshot.zip  the design that the current picture was made from
examples/               your own example pictures
geo-uploads/            calibrations loaded from files
bridged/                calibrations drawn across their gaps
deleted-calibrations/   calibrations you deleted
info/                   disc information read from the drive
jobs/                   progress events of running jobs
```

Calibrations measured here stay in disc-probe's own `results/` folder.

## Project layout

Disc Studio needs only Python's standard library. The folder you downloaded looks like this:

```text
disc_studio.py          start here: python3 disc_studio.py
discstudio/             the server, in parts (each one uses only the ones above it)
  config.py             paths, version, the command-line configuration, settings.json
  jobs.py               jobs: steps run one after another, with a log and progress
  discs.py              drives, disc capacity, unmounting, burning a DVD or a CD
  calibration.py        disc-probe geometries, gaps, the drive check
  colour.py             colour pictures and the light model for the preview
  discfiles.py          files on a picture DVD
  history.py            the burn history
  shortcuts.py          the applications menu, desktop and start at login
  examples.py           example pictures
  actions.py            what the browser can start, and what it is told
  server.py             the HTTP server, the API and main()
web/                    the page
  index.html
  css/app.css
  img/favicon.svg
  js/core/              dialogs, the API, jobs, project files
  js/editor/            layers, properties, rendering, the view, tools, undo
  js/preview/           the real preview and 3D (WebGL)
  js/calibration/       the drive, the drive check, fine-tune from a photo
  js/features/          colour, CD, files on a DVD, mosaic, examples, history, panorama, templates
  js/ui/                menus, windows, panels, controls, the status bar, About
examples/               the example pictures (NNN-name.png)
assets/                 the logo (for the shortcut icon)
docs/images/            the screenshots in this README
README.md               this file, also shown in the app (Help → README)
LICENSE                 GNU GPL v3
```

The page's scripts are plain JavaScript files loaded in order by `index.html`, with no build step: change a file and reload the page. The Python parts are imported by `disc_studio.py`; restart it after changing them.

## Security

- The server listens on the whole network so other devices can use it. **Without the token nothing works.** The token travels once in the link and then in a cookie.
- The browser can only start fixed actions (calibrate, convert, make, burn…). No command or file path from the browser reaches a shell.
- Burning and blanking overwrite the disc, so they always ask first.
- If a link with the token was shared by mistake, start with `--new-token`.

## Troubleshooting

| Message | What to do |
| --- | --- |
| `Illegal instruction` | the processor is too old for pip's packages; see [Installation](#installation) |
| `Permission denied` on `.lock` or other files | they were made by a run with `sudo`; give them back: `sudo chown -R $USER: ~/disc-studio ~/Downloads/disc-probe/results` |
| `rotation is CLV, not CAV` | try a higher read speed in the drive check |
| `EXTRAPOLATION: requested radii … outside measured intervals` | keep the zone inside the green circles, or across no red gap; see [Gaps](#calibration) |
| `… blocks are free, … to be written` | the image is larger than the disc; read the sector count from the disc |
| `already carries isofs` | the disc already holds data; Disc Studio writes over it after you confirm |
| `illegal command-line option for this media` (dvd+rw-format) | the disc is a DVD+RW: it never needs blanking |
| `Device or resource busy`, `seems to be mounted` | the desktop mounted the disc; Disc Studio unmounts it by itself, or run `udisksctl unmount -b /dev/sr0` |
| `Cannot set write parameters mode page` (cdrdao) | blank the CD-RW first; on auto, the next writing way is tried |
| `Photo L not applied: no_photo` | only information; see [CD discs](#cd-discs) |
| The disc shows only rings | the geometry does not match; measure this disc type on this drive |
| Radial lines are wavy or twisted | [fine-tune from a photo](#fine-tune-from-a-photo) |
| Hatched zones in colour | physics, not a fault: see [Black and white or colour](#black-and-white-or-colour) |

## Credits

- **disc-probe** by Ashley-QwQ and contributors (GPL-3.0): measurement, colour, light model and image writing. The Linux support started with bczhc's port.
- **DiscImageStudio** by JiaFeiMiao-K-Cat, where the idea of pictures on the data side comes from.
- **growisofs** and dvd+rw-tools by Andy Polyakov; **wodim** (cdrkit) and **cdrdao** for CDs.
