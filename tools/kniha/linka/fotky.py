"""Fotky receptu zo snímku stránky: len fotky z článku receptu (nie súvisiace recepty, bannery, autor),
najvyššie dostupné rozlíšenie (originál bez zmenšenia), kontrola veľkosti a ostrosti.
Výstup: <out>/<id>/kandidati.json + stiahnuté súbory. Výber max. 3 (1 titulná + 2 doplnkové).

python3 fotky.py <priečinok snímkov> <výstup>
"""
import io, json, os, re, sys, glob, hashlib, urllib.request
from PIL import Image, ImageFilter, ImageStat

MIN_LONG = 880        # dlhšia strana aspoň 880 px (aj fotka na výšku 960 × 1280)
MIN_PX = 500_000      # a aspoň 0,5 Mpx – menšie nie sú dosť podrobné na predlohu
MAX_RATIO = 2.2       # širšie pásy sú bannery, nie fotka jedla
MIN_SHARP = 60.0      # 99. percentil hrán – rozmazaná fotka nemá ostré hrany ani v zaostrenej časti

def originals(src):
    """Varianty adresy od najväčšej: originál bez zmenšenia, potom adresa zo stránky."""
    out = []
    m = re.match(r"(https://www\.apetitonline\.cz/sites/default/files)/styles/[^/]+/public/(.+?)\.webp(\?.*)?$", src)
    if m:
        st = re.search(r"/styles/([^/]+)/", src).group(1)
        if not st.endswith("_2x"):
            out.append(src.replace(f"/styles/{st}/", f"/styles/{st}_2x/"))
        out.append(src)
    if "vikendovepeceni.cz/wp-content/uploads" in src:
        base = re.sub(r"\.webp$", "", src)
        base = re.sub(r"-\d+x\d+(\.\w+)$", r"\1", base)
        out.append(base)
    if "oetker" in src and re.search(r"/\d+x\d+/", src):
        out.append(re.sub(r"/\d+x\d+/", "/1920x1080/", src))
    if "images.lecker.de" in src and re.search(r",w=\d+", src):
        out.append(re.sub(r",w=\d+", ",w=1600", src).replace(".webp", ".jpeg"))
    out.append(src)
    return list(dict.fromkeys(out))

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()

def sharp(im):
    """Ostrosť zaostrenej časti: 99. percentil sily hrán na fotke zmenšenej na 1000 px (pozadie môže byť rozmazané)."""
    g = im.convert("L")
    g = g.resize((1000, round(g.height * 1000 / g.width)), Image.LANCZOS)
    h = g.filter(ImageFilter.FIND_EDGES).histogram()
    n, acc = sum(h), 0
    for v in range(255, -1, -1):
        acc += h[v]
        if acc >= n * 0.01:
            return float(v)
    return 0.0

def article_imgs(d):
    """Fotky článku: nad sekciou súvisiacich receptov, dostatočne široko zobrazené, bez bannerov a autora."""
    text = d["text"]
    imgs = d["imgs"]
    # hranica: prvá malá dlaždica súvisiacich receptov (zobrazená šírka < 450) pod hlavnou fotkou
    # dlaždice súvisiacich receptov majú pevnú šírku (Víkendové pečení 243, Apetit 280/416, Oetker 286/591)
    cut = min((i["y"] for i in imgs if i["dispW"] in (243, 280, 286, 416, 591)), default=10**9)
    out = []
    for i in imgs:
        s = i["src"]
        if i["y"] >= cut or re.search(r"banner|logo|NOVA-KUCHARKA|vp-1-1304|shutterstock|AdobeStock|GettyImages|unsplash|widen\.net", s, re.I):
            continue
        if i["dispW"] < 350:
            continue
        out.append(i)
    return out

def main(snap_dir, out_dir):
    for f in sorted(glob.glob(f"{snap_dir}/*.json")):
        d = json.load(open(f))
        rid = d["id"]
        od = f"{out_dir}/{rid}"
        os.makedirs(od, exist_ok=True)
        cands, seen = [], set()
        og = d.get("og")
        order = article_imgs(d)
        if og:
            order = [{"src": og, "y": -1}] + order
        for i in order:
            key = re.sub(r"(\.jpe?g|\.png).*$", "", os.path.basename(i["src"].split("?")[0])).replace("_0", "").replace("-1s", "")
            key = re.sub(r"\.webp$", "", key)
            if key in seen:
                continue
            seen.add(key)
            best = None
            for u in originals(i["src"]):
                try:
                    b = fetch(u)
                    im = Image.open(io.BytesIO(b)); im.load()
                except Exception:
                    continue
                if not best or im.width * im.height > best[1].width * best[1].height:
                    best = (u, im, b)
                if max(im.size) >= 1600:
                    break
            if not best:
                continue
            u, im, b = best
            h = hashlib.md5(b).hexdigest()[:8]
            fn = f"{od}/{len(cands)+1:02d}_{h}.{(im.format or 'jpg').lower()}"
            open(fn, "wb").write(b)
            cands.append({"file": fn, "url": u, "w": im.width, "h": im.height, "sharp": round(sharp(im), 1),
                          "title": i.get("y") == -1, "ok": max(im.size) >= MIN_LONG and im.width * im.height >= MIN_PX
                          and max(im.size) / min(im.size) <= MAX_RATIO and sharp(im) >= MIN_SHARP})
        json.dump(cands, open(f"{od}/kandidati.json", "w"), indent=1)
        print(rid, " ".join(f"{c['w']}x{c['h']}/{c['sharp']}{'' if c['ok'] else '✗'}" for c in cands))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
