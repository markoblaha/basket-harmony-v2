"""Pixelové porovnanie dvoch priečinkov snímok (testy/snimky.cjs). Vypíše obrazovky s rozdielom a uloží
obrázky rozdielov (červené miesta) do <po>/rozdiel/.   python3 testy/porovnaj.py <pred> <po> [prah %]"""
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
lim = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
os.makedirs(os.path.join(b, "rozdiel"), exist_ok=True)
bad = 0
for f in sorted(os.listdir(a)):
    if not f.endswith(".png") or not os.path.exists(os.path.join(b, f)):
        continue
    x, y = Image.open(os.path.join(a, f)).convert("RGB"), Image.open(os.path.join(b, f)).convert("RGB")
    if x.size != y.size:
        print(f"{f}: iná veľkosť {x.size} → {y.size}"); bad += 1; continue
    d = ImageChops.difference(x, y).convert("L").point(lambda v: 255 if v > 24 else 0)
    n = sum(d.histogram()[255:])
    pct = 100 * n / (x.size[0] * x.size[1])
    if pct > lim:
        bad += 1
        print(f"{f}: {pct:.2f} % pixelov ({n})")
        red = Image.new("RGB", x.size, (255, 0, 0))
        Image.composite(red, y, d).save(os.path.join(b, "rozdiel", f))
print(f"obrazoviek s rozdielom: {bad}")
