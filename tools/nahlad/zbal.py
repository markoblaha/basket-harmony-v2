"""Zmenší počet súborov náhľadu: drobné obrázky idú priamo do štýlov, ilustrácie do spoločného a/p.css (načíta sa popri appke).
Použitie: python3 tools/nahlad/zbal.py <priečinok s now/, new/ a a/>"""
import base64, pathlib, re, shutil, sys

site = pathlib.Path(sys.argv[1])
data = lambda p: "url(data:image/webp;base64," + base64.b64encode(p.read_bytes()).decode() + ")"
pics = {}
for v in ("now", "new"):
    css = site / v / "style.css"
    s = css.read_text()
    s = re.sub(r"url\(\.\./(a/mk/em/[\w.-]+)\)", lambda m: data(site / m[1]), s)
    s = re.sub(r"url\(\.\./(a/mk/pic/([\w-]+)\.webp)\)", lambda m: pics.setdefault(m[2], m[1]) and f"var(--p-{m[2]})", s)
    css.write_text(s)
    html = site / v / "index.html"
    h = html.read_text()
    link = '<link rel="stylesheet" href="../a/p.css" media="print" onload="this.media=\'all\'">'
    if link not in h:
        html.write_text(h.replace("</head>", link + "</head>"))
if pics:
    (site / "a/p.css").write_text(":root{" + "".join(f"--p-{k}:{data(site / p)};" for k, p in sorted(pics.items())) + "}")
    shutil.rmtree(site / "a/mk")
# krátke mená fotiek receptov (malá verzia má na konci „s“)
v2 = site / "a/kniha/v2"
big = sorted(p.stem for p in v2.glob("*_p-1.webp"))
js = {v: (site / v / "app.js").read_text() for v in ("now", "new")}
for i, k in enumerate(big):
    for v in js:
        js[v] = js[v].replace(f"v2/{k}.webp", f"v2/{i}_p-1.webp")
    (v2 / f"{k}.webp").rename(v2 / f"{i}_p-1.webp")
    (v2 / f"{k}s.webp").rename(v2 / f"{i}_p-1s.webp")
    for p in v2.glob(k.removesuffix("_p-1") + "_p-2*.webp"):
        p.rename(v2 / p.name.replace(k.removesuffix("_p-1"), str(i)))
for v in js:
    (site / v / "app.js").write_text(js[v])

# uzavreté okno: obyčajný skript namiesto modulu, písma priamo v štýloch (moduly a písma by inak potrebovali povolenie servera)
font = lambda p: "data:font/woff2;base64," + base64.b64encode(p.read_bytes()).decode()
for v in ("now", "new"):
    d = site / v
    app = (d / "app.js").read_text().replace("import.meta.url", "document.baseURI")
    (d / "app.js").write_text("(async()=>{" + app + "\n})();")
    css = (d / "style.css").read_text()
    css = re.sub(r"url\((?:\./)?([\w-]+\.woff2)\)", lambda m: f"url({font(d / m[1])})" if (d / m[1]).exists() else m[0], css)
    (d / "style.css").write_text(css)
    h = (d / "index.html").read_text().replace('<script type="module" crossorigin', "<script defer").replace('rel="stylesheet" crossorigin', 'rel="stylesheet"')
    (d / "index.html").write_text(h)
out = site / "index.html"
if out.exists():
    out.write_text(re.sub(r"url\(\"\./(new/[\w-]+\.woff2)\"\)", lambda m: f"url({font(site / m[1])})", out.read_text()))
for v in ("now", "new"):
    for p in (site / v).glob("*.woff2"):
        p.unlink()
