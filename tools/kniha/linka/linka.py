"""Linka receptov v1 – recept zo súboru (preklad zo snímku stránky) → kontroly → fotky → riadky do DB.

Kroky (každý recept rovnako):
  1. snimok.cjs  – snímok stránky (viditeľný text, fotky)        → <pracovný>/snimky/<id>.json
  2. fotky.py    – fotky z článku, originálne rozlíšenie, ostrosť → <pracovný>/fotky/<id>/
  3. pilot/*.txt – recept po slovensky presne podľa stránky (formát nižšie, píše sa ručne / prekladom)
  4. linka.py    – kontroly + fotky do public/kniha/v2 + riadky do DB (JSON)

Formát receptu:
  === id
  nazov: …   pod: <podkategória>   vytazok: text | porcie: N | scale: piece|whole|free
  stranka: cas=…; narocnost=1-3      (len ak stránka uvádza)
  zdroj: url | web | autor | hodnotenie | počet
  jazyk: sk                           (ak je zdroj po slovensky, inak cs)
  [suroviny]   orig | label | food | qty | unit | skupina
  [postup]     riadok = krok;  [Skupina] = skrytá skupina surovín;  ### Nadpis zo stránky;  TIP: rada / trik zo stránky;  POZOR: upozornenie zo stránky (na čo si dať pozor)

python3 linka.py <pracovný priečinok> <výstup.json>
"""
import glob, io, json, os, re, subprocess, sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
FOODS = set(re.findall(r"^\s*([a-z0-9_]+): f\(", open(f"{ROOT}/src/features/recipes/foods.ts").read(), re.M))
UNITS = {"g", "ml", "ks", "lyzica", "lyzicka", "pack", "stipka", "hrncek", "hrst", ""}
CZ = re.compile(r"\b(troub|mouk|máslo|másla|vejce|smetan|lednic|těst|nechte|přidejte|mísy|míse|ořech|žloutk|bílk|šlehač|pečicí|rendlík|krupicov|lžíc|lžič|smíchej|vyšlehej)", re.I)

def parse(path):
    out = []
    for blk in open(path).read().split("=== ")[1:]:
        lines = blk.strip().split("\n")
        r = {"id": lines[0].strip(), "ings": [], "steps": [], "lang": "cs", "page": {}}
        mode, grp, vg = None, "", None
        for l in lines[1:]:
            l = l.rstrip()
            if not l.strip():
                continue
            if l == "[suroviny]": mode = "i"; continue
            if l == "[postup]": mode = "s"; continue
            if mode is None:
                k, _, v = l.partition(":")
                v = v.strip()
                if k == "nazov": r["name"] = v
                elif k == "pod": r["sub"] = v
                elif k == "jazyk": r["lang"] = v
                elif k == "fotky": r["photos"] = [int(x) for x in v.split(",")]   # ručný výber kandidátov (poradie = titulná prvá)
                elif k == "fotka_overena": r["seen"] = True   # hladké jedlo (knedľa) má nízku „ostrosť“, fotka prezretá ručne a je ostrá
                elif k == "male_fotky": r["small"] = True   # majiteľ 24. 11.: pri kvalitnom recepte stačí aj menšia (ostrá) fotka
                elif k == "vytazok":
                    y, p, sc = [x.strip() for x in v.split("|")]
                    r["yield"], r["portions"], r["scale"] = y, int(p.split(":")[1]), sc.split(":")[1].strip()
                elif k == "stranka":
                    for part in filter(None, (x.strip() for x in v.split(";"))):
                        a, b = part.split("=")
                        r["page"]["time" if a == "cas" else "difficulty"] = b if a == "cas" else int(b)
                elif k == "zdroj":
                    u, site, author, rat, vot = [x.strip() for x in v.split("|")]
                    r["src"] = {"url": u, "site": site, "author": author, "rating": float(rat) if rat else None, "votes": int(vot) if vot else None}
                continue
            if mode == "i":
                if l.startswith("## "): grp = l[3:].strip(); continue
                p = [x.strip() for x in l.split("|")]
                while len(p) < 6: p.append("")
                r["ings"].append({"orig": p[0], "label": p[1], "food": p[2], "qty": float(p[3] or 0), "unit": p[4], "group": p[5] or grp})
            else:
                if l.startswith("### "): vg = l[4:].strip(); continue
                if l.startswith("TIP:") or l.startswith("POZOR:"):
                    k, v = ("tip", l[4:]) if l.startswith("TIP:") else ("warn", l[6:])
                    st0 = r["steps"][-1]
                    st0[k] = (st0[k] + "\n" if k in st0 else "") + v.strip(); continue
                st = {"src": "A"}
                m = re.match(r"\[([^\]]+)\]\s*(.*)", l)
                if m: st["ingGroup"], l = m.group(1), m.group(2)
                st["text"] = l
                if vg: st["group"] = vg
                t = timer(l)
                if t: st["timerMin"] = t
                r["steps"].append(st)
        out.append(r)
    return out

def timer(t):
    if re.search(r"pred začatím|pred začiatkom", t): return None
    # čas v podmienke („Ak šľaháte ručne, trvá to asi 40 minút“) nie je časovač kroku
    if re.search(r"(^|[.!?]\s+)(Ak|Pokiaľ|Keby)\b[^.]*\d+\s*(minút|minúty|hodín|hodiny)", t): return None
    # číslo aj so zlomkom („1 a 1/2 hodiny“, „1,5 hodiny“, „1/2 hodiny“); čas slovom („pol hodiny“, „štvrťhodinu“, „hodinu“)
    # sa ráta ako ďalší čas – pri dvoch časoch v kroku nie je jasné, ktorý je časovač
    num = r"(?<![\d/,.])(\d+ a \d/\d|\d+/\d+|\d+(?:[,.]\d+)?)"
    m = re.findall(num + r"(?:\s*[–-]\s*\d+(?:[,.]\d+)?)?\s*(minút|minúty|minútu|min\b|hodín|hodiny|hodinu)", t)
    slovom = re.findall(r"(?<!\d )(?<![\d\w])(pol\s*hodin\w*|polhodin\w*|štvrť\s*hodin\w*|štvrťhodin\w*|trištvrte\s*hodin\w*|hodinu|hodinku|minútku|pol minúty)", t)
    if len(m) + len(slovom) != 1 or not m: return None
    x = m[0][0]
    if " a " in x: a, f = x.split(" a "); v = int(a) + int(f.split("/")[0]) / int(f.split("/")[1])
    elif "/" in x: v = int(x.split("/")[0]) / int(x.split("/")[1])
    else: v = float(x.replace(",", "."))
    v = round(v * (60 if m[0][1].startswith("hod") else 1))
    return v if 0 < v <= 180 else None

def nums(s):
    return {x.replace(",", ".") for x in re.findall(r"\d+(?:[.,]\d+)?", s)}

def check(r, snap):
    err, warn = [], []
    src = snap["text"]
    srcnums = nums(src)
    if r["src"]["url"] != snap["url"]: err.append("adresa receptu ≠ snímok")
    gs = {i["group"] for i in r["ings"]}
    for i in r["ings"]:
        if i["food"] not in FOODS: err.append(f"neznáma potravina {i['food']} ({i['orig']})")
        if i["unit"] not in UNITS: err.append(f"neznáma jednotka {i['unit']} ({i['orig']})")
        miss = {n for n in nums(i["orig"]) if n not in srcnums and n not in {"1", "2"}}
        if miss: err.append(f"čísla {sorted(miss)} nie sú na stránke ({i['orig']})")
        if i["qty"] == 0 and re.match(r"\d", i["orig"]): warn.append(f"množstvo 0, hoci riadok má číslo ({i['orig']})")
    for s in r["steps"]:
        if s.get("ingGroup") and s["ingGroup"] not in gs: err.append(f"skupina [{s['ingGroup']}] nie je v surovinách")
        for t in (s["text"], s.get("tip", ""), s.get("warn", "")):
            for n in re.findall(r"(\d+)\s*°C|(\d+)\s*stup", t):
                n = n[0] or n[1]
                if n not in srcnums: err.append(f"teplota {n} °C nie je na stránke")
            # „krupicový cukor“ je aj slovenské slovo – v slovenskom zdroji (Lidl) je v poriadku
            cz = [m.group(0) for m in CZ.finditer(t) if not (r["lang"] == "sk" and m.group(0).lower().startswith("krupicov"))]
            if cz: err.append(f"české slovo v texte: {cz[0]}")
    if not r["steps"]: err.append("bez postupu")
    # Profesionálny zdroj: žiadna ilustračná fotka, na Apetite autor z redakcie a vlastná fotka (nie fotobanka).
    if re.search(r"ilustra[čc]n", src, re.I): err.append("stránka uvádza ilustračnú fotku")
    if "apetitonline" in snap["url"]:
        lines = [l.strip() for l in src.split("\n") if l.strip()]
        for k, l in enumerate(lines):
            if re.match(r"^\(\d+x\)$", l):
                credit = lines[k + 3] if k + 3 < len(lines) and re.match(r"\d+\. \d+\. \d{4}", lines[k + 2]) else ""
                if re.search(r"shutterstock|unsplash|getty|adobe|pexels|pixabay|image professionals|stockfood|profimedia|isifa", credit, re.I): err.append(f"fotka z fotobanky ({credit})")
                break
        a = re.search(r"Autor:\s*([^\n,]+)", src)
        if not a or not re.search(r"redakc|apetit", a.group(1), re.I):
            warn.append(f"autor nie je redakcia: {a.group(1).strip() if a else '?'} – over, či ide o profesionála")
    for k in ("name", "sub", "yield", "portions", "scale"):
        if k not in r: err.append(f"chýba {k}")
    return err, warn

def dhash(path, n=8):
    g = Image.open(path).convert("L").resize((n + 1, n), Image.LANCZOS)
    px = list(g.getdata())
    return sum(1 << i for i in range(n * n) if px[(i // n) * (n + 1) + i % n] > px[(i // n) * (n + 1) + i % n + 1])

def photos(rid, fotodir, outdir, choice=None, small=False, seen=False):
    cands = json.load(open(f"{fotodir}/{rid}/kandidati.json"))
    if seen:  # titulná fotka prezretá ručne: veľkosť sa kontroluje, ostrosť nie
        for c in cands:
            c["ok"] = c["ok"] or (c["title"] and max(c["w"], c["h"]) >= 880)
    if small:  # menšia fotka (aspoň 550 px), stále ostrá a nie banner
        for c in cands:
            c["ok"] = c["ok"] or (max(c["w"], c["h"]) >= 550 and c["sharp"] >= 60 and max(c["w"], c["h"]) / min(c["w"], c["h"]) <= 2.2)
    ok = [c for c in cands if c["ok"]]
    title = [c for c in ok if c["title"]] or ok[:1]
    if choice:  # fotka zo stránky nezobrazuje samotné jedlo – vybrané ručne pri kontrole
        ok = [cands[i - 1] for i in choice if cands[i - 1]["ok"]]
        title = ok[:1]
    pick = []
    for c in title + [c for c in ok if c not in title]:
        h = dhash(c["file"])
        # takmer rovnaká fotka (iný výrez tej istej scény) sa neberie dvakrát
        if any(bin(h ^ dhash(p["file"])).count("1") <= 12 for p in pick):
            continue
        pick.append(c)
        if len(pick) == 3:
            break
    # poistka: fotka už uložená v gite patrí receptu z inej dávky (rovnaké id) – neprepisovať
    first = f"{outdir}/{rid}_p-1.webp"
    if not os.environ.get("LINKA_PREPIS") and subprocess.run(["git", "ls-files", "--error-unmatch", first], cwd=outdir, capture_output=True).returncode == 0:
        raise SystemExit(f"{rid}: fotka {first} už je v repozitári – id má iný recept? Premenuj id, alebo pri oprave tej istej dávky spusti s LINKA_PREPIS=1")
    for k, c in enumerate(pick, 1):
        im = Image.open(c["file"]).convert("RGB")
        # plná fotka 1400 px (telefón na celú šírku potrebuje ~1180 px), náhľad na karty (-1s) 560 px/kvalita 72 (~23 kB)
        for w, suf in ((1400, f"-{k}"), (560, f"-{k}s")):
            if suf.endswith("s") and k > 1: continue
            x = im if im.width <= w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            x.save(f"{outdir}/{rid}_p{suf}.webp", "WEBP", quality=72 if suf.endswith("s") else 88, method=6)
    return [{"url": c["url"], "w": c["w"], "h": c["h"], "sharp": c["sharp"]} for c in pick]

EQUIP = re.compile(r"forma|plech(?!ovk)|dóz|zmrzlinovač|dezertn\S* pohár|pohár\S* sklenen|šľahač|šlehač|váľok|valček|mixér|robot|vrecko|sáček|misk|hrniec|kastról|panvic|košíčk|rádielko|formičk|trubičk|papier|fóli|strúhadl|teplomer|stierk|metličk|sitko|pučidl|škrabk|špajdľ|pierko|utierk|podložk|pištoľ|nádob|tvoriteľ|vykrajovačk", re.I)

def pomocky(snap, stop=()):
    """Pomôcky presne zo stránky: Lidl – zoznam „Potrebujeme“, Dr. Oetker – pomôcky medzi prísadami."""
    L = [l.replace("\u00a0", " ").strip() for l in snap["text"].split("\n") if l.strip()]
    out = []
    if "kuchynalidla" in snap["url"]:
        i = next((k for k, l in enumerate(L) if l.lower().rstrip(":") == "potrebujeme"), None)
        if i is not None:
            for l in L[i + 1:]:
                if re.match(r"^(POSTUP|Postup|Čas \w+:)", l) or l.endswith(".") or (len(l) > 90 and "," not in l): break
                if l in ("Cesto", "Muffiny", "Krém", "Korpus", "Suroviny") or l in stop: break  # nadpis prvého kroku
                out += [x.strip() for x in re.split(r",\s+", l) if x.strip()]
    elif "oetker" in snap["url"]:
        a = next((k for k, l in enumerate(L) if l in ("Prísady", "Přísady")), None)
        b = next((k for k, l in enumerate(L) if l.startswith("Zobrazi")), None)
        if a is not None and b is not None:
            for k in range(a + 1, b):
                l = L[k]
                prev_amount = k > a + 1 and re.match(r"^(asi )?\d|^(štipka|polovica|trochu)", L[k - 1]) and not EQUIP.search(L[k - 1])
                if EQUIP.search(l) and not l.isupper() and not prev_amount:
                    out.append(l)
                elif re.match(r"^\d+$", l) and k + 1 < b and EQUIP.search(L[k + 1]):
                    out.append(f"{l} {L[k + 1]}"); L[k + 1] = ""
    return [x for x in out if x]

def row(r, ph, snap=None):
    page = r["page"]
    t = page.get("time", "")
    h = re.search(r"(\d+)\s*h", t)
    m = re.search(r"(\d+)\s*min", t)
    minutes = (int(h.group(1)) * 60 if h else 0) + (int(m.group(1)) if m else 0) or 60
    ver = {"kind": "copy", "pipeline": "linka v1", "lang": "sk", "source_lang": r["lang"],
           "method": "recept presne podľa viditeľného textu stránky, preložený do slovenčiny; suroviny a množstvá ako v origináli",
           "source": {"site": r["src"]["site"], "author": r["src"]["author"], "rating": r["src"]["rating"], "votes": r["src"]["votes"]},
           "photos": {"status": "source", "note": "fotky zo stránky receptu – len pre testovaciu appku a ako predloha", "items": ph, **({"small": True} if r.get("small") else {})},
           "time_estimated": False}
    if page: ver["page"] = page
    return {"id": r["id"], "name": r["name"], "sub": r["sub"], "minutes": max(1, minutes), "difficulty": page.get("difficulty"),
            "portions": r["portions"], "scale": r["scale"], "yield": r["yield"], "tools": pomocky(snap, {i.get("group") for i in r["ings"]} | {s.get("group") for s in r["steps"]}) if snap else [],
            "ingredients": [{k: v for k, v in i.items() if v not in ("", None)} | {"qty": i["qty"]} for i in r["ings"]],
            "steps": r["steps"], "verification": ver, "image_path": f"/kniha/v2/{r['id']}_p-1.webp", "image_count": len(ph),
            "src": r["src"]}

def main(work, out, txt="pilot"):
    rows, bad = [], 0
    for f in sorted(glob.glob(f"{os.path.dirname(os.path.abspath(__file__))}/{txt}/*.txt")):
        for r in parse(f):
            snap = json.load(open(f"{work}/snimky/{r['id']}.json"))
            err, warn = check(r, snap)
            ph = photos(r["id"], f"{work}/fotky", f"{ROOT}/public/kniha/v2", r.get("photos"), r.get("small", False), r.get("seen", False)) if not err else []
            if not ph: err.append("žiadna fotka nespĺňa kontrolu (min. 880 px a 0,5 Mpx, ostrá)")
            print(f"{'OK ' if not err else 'CHYBA'} {r['id']:26s} suroviny {len(r['ings']):2d}, kroky {len(r['steps']):2d}, fotky {len(ph)}")
            for e in err: print("   ✗", e)
            for w in warn: print("   ·", w)
            if err: bad += 1; continue
            rows.append(row(r, ph, snap))
    json.dump(rows, open(out, "w"), ensure_ascii=False)
    print(f"{len(rows)} receptov pripravených, {bad} s chybou")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], *(sys.argv[3:4]))
