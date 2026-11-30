# Pozadia farebných tém (src/styles/palettes.css): hladké svetelné vlny s hĺbkou, vinetou a jemným zrnom.
# Spustenie: python3 tools/pozadia.py  → public/bg/<téma>-<dark|light>.webp (720 × 1560, WebP 92 – zrno zabráni pruhom).
# Pri zmene pozadia uprav aj farbu lišty iPhonu (BAR v src/theme/statusBar.ts a index.html) = priemer horných 40 px.
import numpy as np, sys
from PIL import Image
W, H = 900, 1950
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = x / W, y / H
rng = np.random.default_rng(7)

def hexc(h): h = h.lstrip("#"); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255

def blob(cx, cy, rx, ry, rot=0.0):
    c, s = np.cos(rot), np.sin(rot)
    dx, dy = u - cx, (v - cy) * H / W
    a = (dx * c + dy * s) / rx; b = (-dx * s + dy * c) / ry
    return np.exp(-(a * a + b * b))

def band(phase, amp, freq, y0, width, tilt=0.0):
    # mäkká zvlnená svetelná stuha
    center = y0 + tilt * (u - .5) + amp * np.sin(u * freq * np.pi + phase)
    d = (v - center) / width
    return np.exp(-d * d)

def render(base, layers, vignette=.35, grain=2.2, name="x"):
    img = np.ones((H, W, 3), np.float32) * hexc(base)
    for col, mask, alpha, mode in layers:
        m = (mask * alpha)[..., None]
        c = hexc(col)
        if mode == "screen": img = 1 - (1 - img) * (1 - c * m)
        else: img = img * (1 - m) + c * m
    vg = 1 - vignette * (((u - .5) ** 2) * 1.2 + ((v - .45) ** 2) * .9)
    img *= vg[..., None]
    img += (rng.standard_normal((H, W, 1)) * grain / 255).astype(np.float32)
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(name, quality=88)

out = "public/bg"
# 1 Hlboký oceán (tmavá) / Ranná hmla (svetlá)
render("#06122b", [
  ("#0f3b8c", blob(.15, .12, .7, .5, .4), .95, "n"),
  ("#0b7a8f", band(.6, .06, 1.4, .42, .10, -.18), .75, "screen"),
  ("#2b6fe0", band(2.1, .05, 1.1, .58, .07, .12), .55, "screen"),
  ("#5a3fb5", blob(.95, .85, .55, .45, -.3), .55, "n"),
  ("#7fd6ff", band(1.2, .04, 1.6, .47, .018, -.2), .35, "screen"),
], name=f"{out}/ocean-dark.jpg")
render("#e9f0fb", [
  ("#bcd3f6", blob(.1, .1, .8, .5, .4), .9, "n"),
  ("#bfe6ee", band(.6, .06, 1.4, .42, .12, -.18), .7, "n"),
  ("#d6d0f3", blob(.95, .85, .6, .5, -.3), .7, "n"),
  ("#ffffff", band(1.2, .04, 1.6, .47, .03, -.2), .6, "n"),
], vignette=.08, grain=1.6, name=f"{out}/ocean-light.jpg")
# 2 Smaragd (tmavá) / Šalvia (svetlá)
render("#04170f", [
  ("#0d5a3c", blob(.2, .15, .75, .55, .3), .95, "n"),
  ("#1f8f5f", band(.3, .07, 1.2, .45, .11, -.15), .65, "screen"),
  ("#0e6b6b", blob(.9, .8, .55, .5, .2), .65, "n"),
  ("#a8f0c8", band(1.9, .045, 1.5, .5, .02, -.15), .3, "screen"),
], name=f"{out}/smaragd-dark.jpg")
render("#edf3ee", [
  ("#cfe6d6", blob(.15, .1, .85, .55, .3), .9, "n"),
  ("#d9ecd2", band(.3, .07, 1.2, .45, .13, -.15), .7, "n"),
  ("#cfe7e6", blob(.9, .82, .6, .5, .2), .7, "n"),
  ("#ffffff", band(1.9, .045, 1.5, .5, .03, -.15), .55, "n"),
], vignette=.08, grain=1.6, name=f"{out}/smaragd-light.jpg")
# 3 Grafit so svetlom (tmavá) / Perla (svetlá)
render("#0d0e11", [
  ("#2a2d35", blob(.5, .3, .9, .6, 0), .9, "n"),
  ("#cfd6e6", band(.0, .0, 1.0, .35, .16, .55), .16, "screen"),
  ("#f3efe6", band(.0, .0, 1.0, .33, .035, .55), .14, "screen"),
  ("#1b2433", blob(.85, .9, .6, .5, 0), .7, "n"),
], vignette=.45, name=f"{out}/grafit-dark.jpg")
render("#f2f1ee", [
  ("#e3e5ea", blob(.5, .3, .9, .6, 0), .8, "n"),
  ("#ffffff", band(.0, .0, 1.0, .34, .14, .55), .75, "n"),
  ("#e6e2da", blob(.85, .9, .6, .5, 0), .7, "n"),
], vignette=.06, grain=1.4, name=f"{out}/grafit-light.jpg")
# 4 Indigo (tmavá) / Levanduľa (svetlá)
render("#0b0a24", [
  ("#2c2a8f", blob(.2, .15, .75, .55, .4), .95, "n"),
  ("#6b3fc2", band(.9, .07, 1.3, .48, .10, -.2), .6, "screen"),
  ("#1d5bc2", blob(.9, .78, .5, .45, -.2), .6, "n"),
  ("#c9a8ff", band(2.4, .045, 1.5, .52, .02, -.2), .3, "screen"),
], name=f"{out}/indigo-dark.jpg")
render("#efedf8", [
  ("#d8d3f4", blob(.15, .12, .85, .55, .4), .9, "n"),
  ("#e6d6f3", band(.9, .07, 1.3, .48, .12, -.2), .7, "n"),
  ("#d0dcf4", blob(.9, .8, .55, .5, -.2), .7, "n"),
  ("#ffffff", band(2.4, .045, 1.5, .52, .03, -.2), .55, "n"),
], vignette=.08, grain=1.6, name=f"{out}/indigo-light.jpg")
# Jantár (tmavá): teplé svetlo pri okraji, hlboká hnedočierna
render("#0f0906", [
  ("#5a2410", blob(.12, .1, .75, .5, .35), .95, "n"),
  ("#b8521f", band(.5, .06, 1.3, .44, .09, -.2), .55, "screen"),
  ("#7a3a14", blob(.95, .82, .55, .45, -.3), .6, "n"),
  ("#ffb27a", band(1.4, .04, 1.6, .48, .018, -.2), .28, "screen"),
  ("#2a1a2e", blob(.6, 1.0, .7, .35, 0), .6, "n"),
], name=f"{out}/jantar-dark.jpg")
render("#f8f1ea", [
  ("#f3d5bf", blob(.1, .08, .85, .55, .35), .9, "n"),
  ("#f6dfcc", band(.5, .06, 1.3, .44, .12, -.2), .7, "n"),
  ("#ece0ea", blob(.95, .85, .6, .5, -.3), .6, "n"),
  ("#ffffff", band(1.4, .04, 1.6, .48, .03, -.2), .6, "n"),
], vignette=.07, grain=1.5, name=f"{out}/jantar-light.jpg")

# Uloženie do WebP a farba horného okraja pre lištu iPhonu.
import glob, os
for f in sorted(glob.glob(f"{out}/*.jpg")):
    im = Image.open(f).convert("RGB").resize((720, 1560), Image.LANCZOS)
    im.save(f[:-4] + ".webp", "WEBP", quality=92, method=6)
    top = im.crop((0, 0, 720, 40)).resize((1, 1), Image.BOX).getpixel((0, 0))
    print(os.path.basename(f[:-4]), "lišta #%02x%02x%02x" % top)
    os.remove(f)
