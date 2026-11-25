"""Presná kontrola receptu proti štruktúre stránky (struktura.cjs) + doterajšia kontrola (overit.py).

Porovná: skupiny surovín (počet, pri SK aj názvy), počet riadkov surovín celkovo aj v každej skupine,
počet krokov, čísla v každom kroku, tipy zo stránky a zhodu hlavnej fotky (porovnanie obrázkov).
python3 presne.py <rows.json> <struktura/> <snimky/> <public/> [id ...]
"""
import json, re, sys, os, io, hashlib, urllib.request, difflib
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import overit

CACHE = os.environ.get("FOTO_CACHE", "/tmp/presne-foto")
os.makedirs(CACHE, exist_ok=True)

def nums(s):
    return {overit.norm_num(x) for x in re.findall(r"\d+(?:[,.]\d+)?", s or "")} - {"1", "2"}

def dhash(im, n=12):
    g = im.convert("L").resize((n + 1, n), Image.LANCZOS); px = list(g.get_flattened_data()) if hasattr(g, 'get_flattened_data') else list(g.getdata())
    return [px[r * (n + 1) + c] > px[r * (n + 1) + c + 1] for r in range(n) for c in range(n)]

def crops(im):
    """Fotka u nás môže byť orezaná inak ako na stránke: porovná sa aj stred a horná časť."""
    w, h = im.size; out = [im]
    for r in (16 / 9, 4 / 3, 1.0, 3 / 4):
        if w / h > r: nw = int(h * r); out.append(im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h)))
        else:
            nh = int(w / r); out.append(im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))); out.append(im.crop((0, 0, w, nh)))
    return out

def fetch(url):
    f = f"{CACHE}/{hashlib.md5(url.encode()).hexdigest()}"
    if not os.path.exists(f):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            open(f, "wb").write(urllib.request.urlopen(req, timeout=30).read())
        except Exception:
            return None
    try: return Image.open(f).convert("RGB")
    except Exception: return None

def photo_dist(ours, urls):
    best = 999
    oh = [dhash(c) for c in crops(ours)]
    for u in urls:
        im = fetch(u)
        if im is None: continue
        for c in crops(im):
            ph = dhash(c)
            best = min(best, min(sum(a != b for a, b in zip(ph, x)) for x in oh))
    return best

def groups_of(r):
    out = []
    for i in r["ingredients"]:
        g = i.get("group") or ""
        if not out or out[-1][0] != g: out.append([g, 0])
        out[-1][1] += 1
    return out

def check(r, st, snap, public):
    errs = []
    host = st["url"]
    sk = "kuchynalidla" in host or "oetker.sk" in host
    # --- doterajšia kontrola (riadky s číslami, vety postupu, čas, porcie, hodnotenie)
    e0, _, kind = overit.check(r, snap)
    errs += [x for x in e0 if not x.startswith("počet hlasov") and not x.startswith("hodnotenie")]
    # --- skupiny surovín
    pg = [g for g in st["groups"] if g["items"] and g["name"].strip().lower() not in ("prísady", "přísady", "suroviny")]
    named = [g for g in pg if g["name"].strip()]
    ours = groups_of(r)
    our_named = [g for g in ours if g[0]]
    if "recepty.cz" in host and len(pg) > 1: named = pg  # názvy skupín Recepty.cz sa nečítajú, rozhoduje počet
    if not named and our_named:
        errs.append(f"vlastné skupiny, stránka žiadne nemá: {[g[0] for g in our_named]}")
    elif named and len(our_named) != len(named):
        errs.append(f"počet skupín: stránka {len(named)} {[g['name'] for g in named]}, my {len(our_named)} {[g[0] for g in our_named]}")
    elif named and sk:
        for a, b in zip(named, our_named):
            if a["name"].strip().rstrip(":").casefold() != b[0].casefold(): errs.append(f"názov skupiny: stránka „{a['name']}“, my „{b[0]}“")
    # --- riadky surovín (Oetker má v štruktúre množstvo a názov zvlášť – počet z overit.page_parts)
    if "oetker" in host:
        page_items = len(overit.page_parts(snap)[0])
    else:
        page_items = sum(len(g["items"]) for g in pg)
    if page_items != len(r["ingredients"]):
        errs.append(f"počet riadkov surovín: stránka {page_items}, my {len(r['ingredients'])}")
    elif named and len(our_named) == len(named) and "oetker" not in host:
        for a, b in zip(named, our_named):
            if len(a["items"]) != b[1]: errs.append(f"skupina „{a['name']}“: stránka {len(a['items'])} riadkov, my {b[1]}")
    # --- kroky a tipy (Apetit, Lidl, Recepty.cz)
    if "oetker" not in host and st["steps"]:
        # Odsek začínajúci veľkými písmenami s dvojbodkou („TIPY PRO DOKONALÝ VÝSLEDEK:“) je rada, nie krok.
        rada = re.compile(r"^[A-ZÁČĎÉĚÍĽŇÓÔŘŠŤÚŮÝŽ ]{8,}:")
        st = dict(st, tips=st["tips"] + [s["text"] for s in st["steps"] if rada.match(s["text"])],
                  steps=[s for s in st["steps"] if not rada.match(s["text"])])
        ps = [s["text"] for s in st["steps"]]
        os_ = [s["text"] for s in r["steps"]]
        if len(ps) != len(os_):
            errs.append(f"počet krokov: stránka {len(ps)}, my {len(os_)}")
        else:
            for k, (a, b) in enumerate(zip(ps, r["steps"]), 1):
                miss = nums(a) - nums(b["text"] + " " + (b.get("tip") or "") + " " + (b.get("warn") or ""))
                if miss: errs.append(f"krok {k}: čísla zo stránky chýbajú {sorted(miss)}")
        our_tips = [s.get(k) for s in r["steps"] for k in ("tip", "warn") if s.get(k)]
        for tp in st["tips"]:
            body = re.sub(r"^(NĚCO NAVÍC|TIP|RADA|POZOR|VARIANTA)\s*:?\s*", "", tp).strip()
            if sk:
                ok = any(difflib.SequenceMatcher(None, body.lower(), x.lower()).ratio() > 0.8 or body.lower() in x.lower() for x in our_tips)
            else:
                ok = any(nums(body) <= nums(x) and 0.5 <= len(x) / max(1, len(body)) <= 2 for x in our_tips)
            if not ok: errs.append(f"tip zo stránky chýba: „{body[:90]}“")
    # --- hlavná fotka
    path = public + r["image_path"] if r.get("image_path") else None
    if path and os.path.exists(path):
        urls = [u for u in (st.get("ldImg"), st.get("og")) if u] + [i["src"] for i in snap.get("imgs", [])[:6] if i.get("w", 0) >= 400]
        d = photo_dist(Image.open(path).convert("RGB"), urls)
        if d > 22: errs.append(f"fotka sa nezhoduje s fotkami stránky (rozdiel {d})")
    return errs

def main(rows_path, sdir, snapdir, public, only):
    bad = 0
    for r in json.load(open(rows_path)):
        if only and r["id"] not in only: continue
        f = f"{sdir}/{r['id']}.json"
        if not os.path.exists(f) or not os.path.exists(f"{snapdir}/{r['id']}.json"):
            print(f"?    {r['id']:30s} bez štruktúry alebo snímky"); continue
        errs = check(r, json.load(open(f)), json.load(open(f"{snapdir}/{r['id']}.json")), public)
        bad += bool(errs)
        print(f"{'OK ' if not errs else 'CHYBA'} {r['id']}")
        for e in errs: print("   ✗", e)
    print(f"{bad} receptov nesedí so stránkou")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], set(sys.argv[5:]))
