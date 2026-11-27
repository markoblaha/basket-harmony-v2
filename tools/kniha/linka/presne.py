"""Presná kontrola receptu proti štruktúre stránky (struktura.cjs) + doterajšia kontrola (overit.py).

Porovná: skupiny surovín (počet, pri SK aj názvy), počet riadkov surovín celkovo aj v každej skupine,
počet krokov, čísla v každom kroku, tipy zo stránky, zhodu hlavnej fotky (porovnanie obrázkov) a slová
v každom riadku surovín (slovnik.py: nič navyše, nič nechýba; pri preklade z češtiny nahlási aj voľnejší preklad – posúdi človek).
python3 presne.py <rows.json> <struktura/> <snimky/> <public/> [id ...]
"""
import json, re, sys, os, io, hashlib, urllib.request, difflib, unicodedata
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import overit, slovnik
# Odkazy a reklama na stránke (Instagram, video, „naša ponuka“) – nie sú krok ani tip.
PROMO = re.compile(r"\b(IG|Instagram\w*|INSTAGRAM\w*|video ?postup|VIDEO|mrkněte|můj příspěvek|dozviete v sekcii|Recept pro vás připravil|Recept pre vás pripravil|KOMENTÁŘ\w*|komentář\w*|recepty najdete|recepty nájdete|Pozri našu ponuku|Pozri si ako|Pozri sa ako|Pozri ako|Kulinářsk\w* akademi\w*|Recept připravil\w*|videu Kuchyně Lidlu)\b")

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

def vp_struct(snap):
    """Víkendové pečení (blog): za „Recept na …“ a názvom sú riadky surovín, nadpis skupiny = riadok bez čísla
    s veľkým začiatočným písmenom; potom odseky postupu až po „TISK receptu“."""
    L = [l.strip() for l in snap["text"].replace("\u00a0", " ").split("\n") if l.strip()]
    end = next((k for k, l in enumerate(L) if l.startswith("TISK receptu")), len(L))
    s = max((k for k, l in enumerate(L[:end]) if re.match(r"^(Recept|RECEPT) na\b", l) and len(l) < 120 and not l.endswith(".") and not re.search(r"www|web|http", l)), default=None)
    st = {"url": snap["url"], "og": snap.get("og"), "ldImg": None, "groups": [], "steps": [], "tips": []}
    if s is None:
        # starší formát: „Křupavá krusta:“ → suroviny → postup, a znova pre ďalšiu časť
        a0 = next((k for k, l in enumerate(L) if l.startswith("Teď chci péct")), 0)
        b0 = next((k for k, l in enumerate(L) if k > a0 and (l.startswith("Teď chci péct") or l.startswith("TISK receptu"))), len(L))
        cur = None
        for l in L[a0 + 1:b0]:
            if re.search(r"Stáhnout|k tisku|Vytisknout|\?$|^(inspirace|recept na .* z webu|zdroj)\b", l, re.I): continue
            l = re.sub(r"\s*[🙂😊😉]+", "", l).strip()
            if not l: continue
            if l.endswith(":") and len(l) < 90 and not re.match(r"^\d", l):
                cur = {"name": l.rstrip(":"), "items": []}; st["groups"].append(cur); continue
            item = re.match(r"^\d", l) and len(l) <= 140 or len(l) <= 90 and not l.endswith(".")
            if cur is not None and item:
                cur["items"].append(l); continue
            if st["groups"] and (len(l) > 40 or l.endswith(".")): st["steps"].append({"head": "", "text": l})
        return st
    k = s + 1  # za „Recept na …“ môže nasledovať názov receptu (nadpis bez surovín sa nakoniec zahodí)
    for l in L[k:end]:
        if re.search(r"Stáhnout|k tisku|Vytisknout|\?$|^(inspirace|zdroj)\b", l, re.I): continue
        l = re.sub(r"\s*[🙂😊😉]+", "", l).strip()
        if not l: continue
        if len(l) > 90 or l.endswith(".") or l.endswith("!"):
            if st["steps"] and re.match(r"^[a-záčďéěíňóřšťúůýž]", l): st["steps"][-1]["text"] += " " + l  # zalomený odsek
            else: st["steps"].append({"head": "", "text": l})
            continue
        if not re.search(r"\d", l) and l[:1].isupper() and not re.match(r"^(Špetka|Trocha|Kůra|Máslo|Moučkový|Olej|Tuk)\b", l): st["groups"].append({"name": l.rstrip(":"), "items": []})
        else:
            if not st["groups"]: st["groups"].append({"name": "", "items": []})
            st["groups"][-1]["items"].append(l)
    st["groups"] = [g for g in st["groups"] if g["items"]]
    return st

NIE_SUROVINA = re.compile(r"\?|https?://|www\.|:$|^[—–\-_ ]{3,}$|^\+$|^\(.*\)$|^(Příprava|Ešte budeme potrebovať|Servírovanie|Servírování|inspirace|inšpirácia|recept na|zdroj|Jak připravit|Sestavení)", re.I)
def cisti_suroviny(pg, tools, name=""):
    """Riadky surovín zo stránky bez nadpisov v zozname, oddeľovačov, odkazov a pomôcok; riadok rozdelený na dva (Lidl:
    „240 ml smotany“ + „na šľahanie (33 %)“) sa spojí; úvodné „+ “ sa zahodí."""
    pom = {x.strip().lower() for x in tools}
    out = []
    for g in pg:
        items = []
        for it in g["items"]:
            x = re.sub(r"^\+\s*", "", it.strip())
            if x.endswith(":") and len(x) < 40 and not re.search(r"\d", x) and not x.lower().startswith(("příprava", "recept")):
                if items: out.append(dict(g, items=items)); items = []
                g = dict(g, name=x.rstrip(":").strip()); continue  # podnadpis v zozname („Ešte budeme potrebovať:“)
            if not x or NIE_SUROVINA.search(x) or x.lower() in pom: continue
            if not out and not items and not re.match(r"^\d", x) and name and re.search(r"\(.*(\d|forma|porc).*\)", x) \
               and slovnik.podobnost(re.sub(r"\(.*?\)", "", x), name) >= 0.4: continue  # názov receptu v zozname
            if items and re.match(r"^[a-záčďéíľňóšťúýž]", x) and re.match(r"^\d", items[-1]) and len(items[-1].split()) <= 3 \
               and (x.startswith("na ") or re.search(r"(ého|ej|ých|eho)$", items[-1])):
                items[-1] += " " + x; continue
            items.append(x)
        if items: out.append(dict(g, items=items))
    return out

def kroky_stranky(st, host, snap=None, tools=()):
    """(kroky stránky, tipy stránky) – bez rád, odkazov na video a riadku „Zdroj:“."""
    # Odsek začínajúci veľkými písmenami s dvojbodkou („TIPY PRO DOKONALÝ VÝSLEDEK:“) je rada, nie krok.
    rada = re.compile(r"^((?!NA )[A-ZÁČĎÉĚÍĽŇÓÔŘŠŤÚŮÝŽ ]{8,}:|NĚCO NAVÍC|TIP\b|Tip:|Tip [A-ZÁČĎÉĚÍĽŇÓÔŘŠŤÚŮÝŽ]\w*:|Tipy\b|Profi tip|RADA\b|POZOR\b|VARIANTA\b|Tip na obm|\d+ (jednoduchých |zlatých )?(kroků|krokov|tipů|tipov|rad)\b)")
    nfc = lambda x: unicodedata.normalize("NFC", x)  # niektoré stránky majú rozložené znaky (C + mäkčeň)
    st = dict(st, steps=[dict(s, text=nfc(s["text"])) for s in st["steps"] if not re.match(r"^Zdroj:", s["text"])], tips=[nfc(x) for x in st["tips"]])
    # rada vložená na koniec odseku („…nakrájajte na rezy.\nTIPY & TRIKY\n…“) sa oddelí ako tip
    kroky, rady = [], []
    for s in st["steps"]:
        m = re.search(r"\n(?=(TIPY|TIP|NĚCO NAVÍC|RADA|DOBRÁ RADA)\b[^\n]*\n)", s["text"])
        if m and m.start() > 0: kroky.append(dict(s, text=s["text"][:m.start()].strip())); rady.append(s["text"][m.start():].strip())
        else: kroky.append(s)
    st = dict(st, steps=kroky, tips=st["tips"] + rady)
    # nadpis rady je na stránke samostatný riadok, ktorý štruktúra stratí („NĚCO NAVÍC“ nad odsekom) – hľadá sa vo viditeľnom texte
    if snap:
        vis = nfc(snap["text"])
        def pred_nadpis(x):
            i = vis.find(x[:40])
            if i <= 0: return False
            prev = vis[:i].rstrip("\n").rsplit("\n", 1)[-1].strip()
            return prev in ("NĚCO NAVÍC", "Pro vegetariány")
        st = dict(st, steps=[dict(s, text="NĚCO NAVÍC\n" + s["text"]) if pred_nadpis(s["text"]) else s for s in st["steps"]])
    st = dict(st, tips=st["tips"] + [s["text"] for s in st["steps"] if rada.match(s["text"])],
              steps=[s for s in st["steps"] if not rada.match(s["text"])])
    # redakčná rada s otázkou v nadpise („JAK DOBŘE…?“) a odkazy na video/Instagram nie sú kroky
    velky_nadpis = re.compile(r"^(?=[^\n]*(TIP|RAD|TRIK|NÁPLN|NAVÍC|CHYB|VYPLATÍ|ZAJÍMAV|VÝSLED))[A-ZÁČĎÉĚÍĽŇÓÔŘŠŤÚŮÝŽ&+ .]{6,60}\n")  # „TIPY & TRIKY“, „ČTYŘI NÁPLNĚ…“
    otazka = lambda x: (re.match(r"^[^\n]{10,140}\?\s*(\n|$)", x) and len(x) > 200) or nadpis_rady.match(x) or velky_nadpis.match(x) or x.startswith("Na plantáži ")
    promo = PROMO
    nadpis_rady = re.compile(r"^[^\n]{0,40}\b(tipy?|rady|zajímavost\w*|Tipy?|Rady|Zajímavost\w*|Tajemství|tajemství)\b[^\n]{0,40}\n")
    st = dict(st, tips=st["tips"] + [s["text"] for s in st["steps"] if otazka(s["text"])],
              steps=[s for s in st["steps"] if not otazka(s["text"]) and not (promo.search(s["text"]) and len(s["text"]) < 160) and not s["text"].startswith("Recept připravil")])
    ps = [s["text"] for s in st["steps"]]
    pom = {x.strip().lower() for x in tools}
    je_pomocka = lambda x: x.strip().rstrip(".").lower() in pom or (pom and all(p.strip().lower() in pom for p in re.split(r",\s+", x.strip().rstrip("."))))
    if "kuchynalidla" in host and snap:  # Lidl: viditeľný text (štruktúra stránky niekedy odsek oreže)
        txt = snap["text"].replace("\u00a0", " ")
        a = max(txt.find("\nPOSTUP\n"), txt.find("\nPotrebujeme\n"), txt.find("\nPOTREBUJEME\n"))
        b = txt.find("Pridať do kuchárskej knihy", a)
        if a > 0 and b > a:
            lines = [l.strip() for l in txt[a:b].split("\n")]
            out = []
            for l in lines:
                if not l or re.match(r"^(POSTUP|Potrebujeme|POTREBUJEME)$", l): continue
                if len(l) < 60 and not re.search(r"[.!?]$", l) and not re.match(r"^\d+\.", l): continue  # nadpis časti / pomôcka
                if out and not re.search(r"[.!?:)“\"]$", out[-1]) and re.match(r"^[a-záäčďéíĺľňóôŕšťúýž0-9]", l): out[-1] += " " + l
                else: out.append(l)
            while out and not re.search(r"[.!?]$", out[0]): out.pop(0)  # pomôcky za „Potrebujeme“ (bez bodky na konci)
            if out: return [x for x in out if not otazka(x) and not rada.match(x) and not je_pomocka(x) and not (promo.search(x) and len(x) < 160)], st["tips"] + [x for x in out if rada.match(x)]
    if "kuchynalidla" in host:  # starší Lidl: celý postup v odseku s riadkami – porovnáva sa po riadkoch
        ps = [x for s in ps for x in s.split("\n") if x.strip()]
        spoj = []  # riadok zalomený uprostred vety („…vyhriatej na“ / „180 °C približne 30 minút.“) patrí k predošlému
        for x in ps:
            if spoj and not re.search(r"[.!?:)“\"]\s*$", spoj[-1]): spoj[-1] += " " + x.strip()
            else: spoj.append(x.strip())
        ps = spoj
    return ps, st["tips"]

def check(r, st, snap, public):
    errs = []
    if "vikendovepeceni" in snap["url"]: st = vp_struct(snap)
    host = st["url"]
    sk = "kuchynalidla" in host or "oetker.sk" in host
    # --- doterajšia kontrola (riadky s číslami, vety postupu, čas, porcie, hodnotenie)
    e0, _, kind = overit.check(r, snap)
    errs += [x for x in e0 if not x.startswith("počet hlasov") and not x.startswith("hodnotenie")]
    # --- skupiny surovín
    # „Suroviny“ / „Prísady“ je nadpis celého zoznamu, nie skupina – riadky pod ním sú bez skupiny
    pg = [dict(g, name="" if g["name"].strip().lower().rstrip(":") in ("prísady", "přísady", "suroviny") else g["name"]) for g in st["groups"] if g["items"]]
    if "lecker.de" in host:  # lecker.de: „Zutaten“ – dvojice množstvo + názov až po „Utensilien“/„Zubereitung“
        L = [l.strip() for l in snap["text"].split("\n") if l.strip()]
        i = next((k for k, l in enumerate(L) if l == "Zutaten"), None)
        if i is not None:
            j = next((k for k in range(i, len(L)) if L[k] in ("Utensilien", "Zubereitung")), len(L))
            raw = [l for l in L[i + 1:j] if l != "Stücke"]; items, k = [], 0
            while k < len(raw):
                if re.match(r"^[\d½¼¾⅓][\d½¼¾⅓,./\- ]*(\s*(g|kg|ml|l|EL|TL|Pck\.|Stück|Prise))?$", raw[k]) and k + 1 < len(raw):
                    items.append(raw[k] + " " + raw[k + 1]); k += 2
                else: items.append(raw[k]); k += 1
            pg = [{"name": "", "items": items}]
    if "oetker" not in host: pg = cisti_suroviny(pg, r.get("tools") or [], r.get("name") or "")
    if "oetker" in host:  # skupiny Oetkera z viditeľného textu (štruktúra stránky nadpisy stráca)
        pg = []
        for h, line in overit.oetker_groups(snap):
            if not pg or pg[-1]["name"] != h: pg.append({"name": h, "items": []})
            pg[-1]["items"].append(line)
    # „Prísady“ a prvý nadpis, ktorý je len názvom receptu („Dýňový cheesecake (forma 20×20 cm)“), nie sú skupiny
    def titul(k, n):
        n = n.strip().rstrip(":")
        if re.match(r"^(prísady|přísady|suroviny)$", n, re.I): return True
        znak = re.search(r"\(.*(\d|forma|porc).*\)|připravte$|pripravte$", n, re.I)
        return k == 0 and bool(znak) and slovnik.podobnost(re.sub(r"\(.*?\)", "", n), r.get("name") or "") >= 0.4
    pg = [dict(g, name="" if titul(k, g["name"]) else g["name"]) for k, g in enumerate(pg)]
    named = [g for g in pg if g["name"].strip()]
    ours = groups_of(r)
    our_named = [g for g in ours if g[0]]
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
    elif named and len(our_named) == len(named):
        for a, b in zip(named, our_named):
            if len(a["items"]) != b[1]: errs.append(f"skupina „{a['name']}“: stránka {len(a['items'])} riadkov, my {b[1]}")
    # --- slová v riadkoch surovín (po poradí; riadok u nás = riadok na stránke)
    lines = overit.page_parts(snap)[0] if "oetker" in host else [it for g in pg for it in g["items"]]
    if len(lines) == len(r["ingredients"]) and "lecker.de" not in host:  # slovník je len český/slovenský
        for pl, ing in zip(lines, r["ingredients"]):
            extra, miss = slovnik.diff(pl, ing.get("orig") or "", sk)
            if extra or miss:
                errs.append(f"slová: „{ing.get('orig')}“ ⟵ „{pl}“" + (f" navyše {extra}" if extra else "") + (f" chýba {miss}" if miss else ""))
    # --- kroky a tipy (Apetit, Lidl, Recepty.cz)
    if "oetker" not in host and st["steps"]:
        ps, tips = kroky_stranky(st, host, snap, r.get("tools") or ()); st = dict(st, tips=tips)
        os_ = [s["text"] for s in r["steps"]]
        our_tips = [x for s in r["steps"] for k in ("tip", "warn") if s.get(k) for x in s[k].split("\n")]
        if len(ps) > len(os_) and our_tips:  # odsek stránky, ktorý máme ako tip pri kroku, nie je chýbajúci krok
            vsetky_kroky = " ".join(os_)
            ps = [p for p in ps if not (slovnik.pokrytie(p, " ".join(our_tips)) >= 0.5 and slovnik.pokrytie(p, vsetky_kroky) < 0.5)]
        if len(ps) != len(os_):
            errs.append(f"počet krokov: stránka {len(ps)}, my {len(os_)}")
        else:
            for k, (a, b) in enumerate(zip(ps, r["steps"]), 1):
                full = b["text"] + " " + (b.get("tip") or "") + " " + (b.get("warn") or "")
                miss = nums(a) - nums(full)
                if miss: errs.append(f"krok {k}: čísla zo stránky chýbajú {sorted(miss)}")
                # slová: krok stránky musí byť v našom kroku a náš krok na stránke (posunuté vety, vynechaný text)
                if len(slovnik.tok(a)) >= 8 and (slovnik.pokrytie(a, full) < 0.45 or slovnik.pokrytie(b["text"], a) < 0.45):
                    errs.append(f"krok {k}: text sa líši od stránky (pokrytie {slovnik.pokrytie(a, full):.2f}/{slovnik.pokrytie(b['text'], a):.2f})")
        our_tips = [s.get(k) for s in r["steps"] for k in ("tip", "warn") if s.get(k)]
        for tp in st["tips"]:
            body = re.sub(r"^(NĚCO NAVÍC|TIPY[^\n]*\n|TIP( [A-ZÁČĎÉĚÍĽŇÓÔŘŠŤÚŮÝŽ]\w*)?|Tip( [A-ZÁČĎÉĚÍĽŇÓÔŘŠŤÚŮÝŽ]\w*)?|Tipy \+ triky|RADA|DOBRÁ RADA|POZOR|VARIANTA|VYPLATÍ SE VĚDĚT\.*)\s*:?\s*", "", tp).strip()
            if re.match(r"^[^\n]{10,140}\?\s*(\n|$)", tp) or re.match(r"^\d+ (jednoduchých|zlatých)", tp) or tp.startswith(("Na plantáži ", "ZAJÍMAV")) or PROMO.search(tp):
                continue  # redakčná rada pod receptom / zaujímavosť – neprevzaté (rozhodnutie majiteľa)
            if sk:
                ok = any(difflib.SequenceMatcher(None, body.lower(), x.lower()).ratio() > 0.8 or body.lower() in x.lower() for x in our_tips)
            else:
                ok = nums(body) <= nums(" ".join(our_tips)) and slovnik.pokrytie(body, " ".join(our_tips)) >= 0.5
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
