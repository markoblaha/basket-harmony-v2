"""Kontrola receptu voči pôvodnej stránke (po linka.py, pred importom). Hlási všetko, čo nesedí s originálom:

  1. suroviny po riadkoch – každý riadok stránky (číslo + jednotka) má svoj riadok u nás a naopak; rovnaký počet surovín
  2. postup – slovenský zdroj: každá veta stránky je u nás takmer doslovne (vynechaná / zmenená veta);
     preložený zdroj: všetky čísla (časy, teploty, rozmery) a primeraná dĺžka (vynechaná časť postupu)
  3. údaje – porcie/kusy, čas a náročnosť zo stránky, hodnotenie a počet hlasov

python3 overit.py <pracovný priečinok so snimky/> <rows.json>
"""
import difflib, json, re, sys

UNIT = [  # (trieda, regex jednotky na stránke CZ/SK/DE, regex v našom riadku)
    ("g", r"g|gramov|gramů", r"g"), ("kg", r"kg", r"kg"), ("ml", r"ml", r"ml"), ("l", r"l", r"l"), ("dl", r"dl", r"dl"),
    ("pl", r"PL|lžíc\S*|lžíce|polievkov\S* lyžic\S*|lyžic\S*|lyžíc|EL", r"(polievkov\S* )?lyžic\S*|(polievkov\S* )?lyžíc"),
    ("cl", r"ČL|KL|lžičk\S*|lžičky|lyžičk\S*|lyžičiek|kávov\S* lyžičk\S*|čajov\S* lyžičk\S*|TL", r"(čajov\S* |kávov\S* )?lyžič\S*"),
    ("bal", r"bal\.?|balíč\S*|balen\S*|Pck\.?|kypriaci prášok|vanilínový cukor", r"balíč\S*|balen\S*|kypriaci prášok|vanilínový cukor"),
    ("hrn", r"hrn\S*", r"hrnč\S*|hrnček\S*"), ("stip", r"špetk\S*|štipk\S*|Prise", r"štipk\S*"),
    ("hrst", r"hrst\S*|hrsť", r"hrs\S*"), ("plat", r"plát\S*|plátek", r"plát\S*"), ("ks", r"ks|kus\S*|Stück", r""),
]
NUM = r"(\d+(?:[,.]\d+)?(?:\s*[/]\s*\d+)?|½|¼|¾|⅓)"

def norm_num(x):
    x = x.replace(" ", "").replace(",", ".")
    return {"½": "0.5", "¼": "0.25", "¾": "0.75", "⅓": "0.33", "1/2": "0.5", "1/4": "0.25", "3/4": "0.75", "1/3": "0.33"}.get(x, x.rstrip("0").rstrip(".") if "." in x else x)

def amount(line, page=True):
    """(číslo, trieda jednotky) zo začiatku riadku suroviny, alebo None."""
    m = re.match(rf"^\s*(?:asi |cca |ca\. |zhruba |\+ ?)?{NUM}(?:\s*[–-]\s*{NUM})?\s*(.*)$", line)
    if not m: return None
    n, rest = norm_num(m.group(1)), m.group(3)
    for cls, pg, ours in UNIT:
        rx = pg if page else (ours or r"$^")
        if cls == "ks": continue
        if re.match(rf"({rx})(\s|$|\)|,)", rest, re.I) if rx else False: return (n, cls)
    return (n, "ks")

def ld_last_step(d):
    """Text posledného kroku receptu v JSON-LD stránky (prázdny, ak nie je) – určí, kde na stránke recept končí."""
    for x in d.get("ld") or []:
        try: j = json.loads(x)
        except Exception: continue
        for o in (j if isinstance(j, list) else j.get("@graph", [j])):
            if isinstance(o, dict) and o.get("@type") == "Recipe" and isinstance(o.get("recipeInstructions"), list):
                x = o["recipeInstructions"][-1] if o["recipeInstructions"] else ""
                return re.sub(r"\s+", " ", (x.get("text") if isinstance(x, dict) else str(x)) or "").strip()
    return ""

def oetker_lines(raw):
    """Oetker: [(nadpis skupiny, riadok suroviny)] z riadkov za „Prísady“ – dvojice „400 g“ + „hladká múka“
    alebo samotný riadok bez množstva; nadpis = riadok veľkými písmenami, pomôcky sa vynechajú."""
    ing, k, head = [], 0, ""
    while k < len(raw):  # dvojice „400 g“ + „hladká múka“, alebo samotný riadok bez množstva
        if re.match(rf"^(asi |)?{NUM}(\s*[–-]\s*{NUM})?(\s+(g|kg|ml|l|ks|PL|KL|ČL|zarovnan\S*|vrchovat\S*|balíč\S*|balen\S*|plátk\S*|plátok|polievkov\S*|kávov\S*|lyžic\S*|lyžičk\S*|kus\S*|polovic\S*|hviezdič\S*))*$|^(štipka|špetka|polovica|polovina|trochu)( balíčk\S*| balen\S*| KL| ČL| PL)?$", raw[k]) and len(raw[k]) < 30 and k + 1 < len(raw):
            if raw[k + 1].isupper(): k += 1; continue  # osamotené číslo pred nadpisom skupiny (počet pomôcok)
            if not re.search(r"košíčk|forma|plech(?!ovk)|papier|pohár|dóz|misk", raw[k + 1], re.I): ing.append((head, raw[k] + " " + raw[k + 1]))
            k += 2
        else:
            if raw[k].isupper() or re.search(r"forma|plech(?!ovk)|dóz|zmrzlinovač|pohár|šľahač|šlehač|váľok|valček|mixér|vrecko|sáček|misk|hrniec|panvica|pánev|pánvi|pistol|pištoľ|teploměr|teplomer|sitko|síto|košíčk|rádielko|formičk|trubičk|papier|fóli|vykrajovač|vykrajovan|pečiatk|vytláčan", raw[k], re.I):
                if raw[k].isupper(): head = raw[k].rstrip(":").strip()
                k += 1; continue  # nadpis skupiny alebo pomôcka
            ing.append((head, raw[k])); k += 1
    return ing

def oetker_groups(d):
    """Oetker: [(nadpis skupiny, riadok)] z viditeľného textu."""
    t = re.sub(r"\n\s*\n+", "\n", d["text"]); L = [l.strip() for l in t.split("\n") if l.strip()]
    i = next((k for k, l in enumerate(L) if l in ("Prísady", "Přísady")), None)
    if i is None: return []
    j = next((k for k in range(i + 1, len(L)) if L[k].startswith("Zobrazi")), len(L))
    return oetker_lines(L[i + 1:j])

def page_parts(d):
    """(riadky surovín, text postupu, metaúdaje) z viditeľného textu stránky."""
    t = re.sub(r"\n\s*\n+", "\n", d["text"]); u = d["url"]
    L = [l.strip() for l in t.split("\n") if l.strip()]
    meta = {}
    def between(a, bs, start=0):
        i = next((k for k in range(start, len(L)) if re.match(a, L[k])), None)
        if i is None: return [], None
        j = next((k for k in range(i + 1, len(L)) if any(re.match(b, L[k]) for b in bs)), len(L))
        return L[i + 1:j], j
    if "kuchynalidla" in u:
        y = next((k for k, l in enumerate(L) if re.match(r"^\d+ porci", l)), None)
        meta["portions"] = re.match(r"\d+", L[y]).group(0) if y is not None else None
        meta["time"] = L[y - 1] if y else None
        ing, j = between(r"^\d+ porci", [r"^Poslať nákupný zoznam"])
        ing = [l.lstrip("•· ").strip() for l in ing if l != "Suroviny"]
        steps, _ = between(r"^Poslať nákupný zoznam", [r"^Pridať do kuchárskej knihy"])
        out, tools = [], False  # pomôcky za „Potrebujeme(:)“ až po prvú vetu krokov
        for l in steps:
            if re.match(r"^(POTREBUJEME|Potrebujeme):?$", l): tools = True; continue
            if tools and not re.search(r"[.!?,]$|[.!?] [A-ZÁČĎÉÍĽŇÓŠŤÚÝŽ]", l): continue
            tools = False; out.append(l)
        steps = out
        steps = [l for l in steps if not re.match(r"^(POSTUP|Postup|POTREBUJEME|Potrebujeme|Čas \w+:)", l)]
        return ing, steps, meta, "sk"
    if "kuchynelidlu" in u:
        # Kuchyně Lidlu CZ: „Počet porcí“ / „Doba přípravy“ / „Obtížnost“ s hodnotou na ďalšom riadku.
        for k, l in enumerate(L[:-1]):
            u = l.upper()  # nový vzhľad stránky píše nadpisy veľkými písmenami (PORCE / ČAS / NÁROČNOST)
            if u in ("POČET PORCÍ", "PORCE") and "portions" not in meta: meta["portions"] = (re.search(r"\d+", L[k + 1]) or [None])[0]
            if u in ("DOBA PŘÍPRAVY", "ČAS") and "time" not in meta: meta["time"] = L[k + 1]
            if u in ("OBTÍŽNOST", "NÁROČNOST") and "difficulty" not in meta: meta["difficulty"] = {"ZAČÁTEČNÍK": 1, "POKROČILÝ": 2, "EXPERT": 3, "MISTR": 3}.get(L[k + 1].upper())
        a = next((k for k, l in enumerate(L) if l.startswith("Zadejte počet porcí")), None)
        b = next((k for k, l in enumerate(L) if l.startswith("Přidat recept do nákupního")), None)
        ing = [l for l in L[a + 1:b] if not re.match(r"^Recept na ", l)] if a is not None and b else []
        c = next((k for k, l in enumerate(L) if l == "Vytisknout recept"), None)
        e = next((k for k, l in enumerate(L) if l.startswith("Chutnalo?")), None)
        steps = [l for l in L[c + 1:e] if not re.fullmatch(r"\d{2}", l)] if c is not None and e else []
        return ing, steps, meta, "cs"
    if "oetker" in u:
        sk = "oetker.sk" in u
        h = next((k for k, l in enumerate(L) if re.match(r"^\d+ HODNOTEN", l) or "HODNOTEN" in l), None)
        if h is not None:
            meta["portions"] = (re.search(r"\d+", L[h + 2]) or [None])[0] if h + 2 < len(L) else None
            meta["difficulty"] = {"JEDNODUCHÉ": 1, "STREDNE NÁROČNÉ": 2, "NÁROČNÉ": 3, "SNADNÉ": 1, "STŘEDNĚ NÁROČNÉ": 2}.get(L[h + 3]) if h + 3 < len(L) else None
            meta["time"] = L[h + 4] if h + 4 < len(L) else None
        raw, _ = between(r"^(Prísady|Přísady)$", [r"^Zobrazi"])
        ing = [line for _, line in oetker_lines(raw)]
        steps, _ = between(r"^(Príprava|Příprava):$", [r"^(PROSÍME|OHODNOŤTE|SÚVISIACE|SOUVISEJÍCÍ)"])
        steps = [l for l in steps if not re.match(r"^(CELKOVO|CELKEM|PRÍPRAVA|PŘÍPRAVA|DOBA PEČEN|ODPOČINOK|UKÁŽ|\d+$|\d+ MIN)", l)]
        return ing, steps, meta, "sk" if sk else "cs"
    if "recepty.cz" in u:
        # Hlavička: „autor: …“, hodnotenie, „hodnotilo: N“, „doba přípravy:“ / „obtížnost:“ s hodnotou na ďalšom riadku.
        for k, l in enumerate(L):
            if l.startswith("hodnotilo:"): meta["votes"] = re.sub(r"\D", "", l); meta["rating"] = L[k - 1].replace(",", ".")
            if l == "doba přípravy:" and k + 1 < len(L): meta["time"] = L[k + 1]
            if l == "obtížnost:" and k + 1 < len(L): meta["difficulty"] = {"snadná": 1, "střední": 2, "náročná": 3}.get(L[k + 1])
        s = next((k for k, l in enumerate(L) if l == "Suroviny" and k + 1 < len(L) and re.search(r"porc", L[k + 1])), None)
        e = next((k for k, l in enumerate(L) if l.startswith("Postup přípravy")), None)
        if s is None or e is None: return [], [], meta, "cs"
        meta["portions"] = (re.search(r"\d+", L[s + 1]) or [None])[0]
        ing = [l for l in L[s + 2:e] if not l.endswith(":")]
        steps = []
        for l in L[e + 1:]:
            if re.match(r"^(Podělte se|Podobné recepty|Komentáře)", l): break
            if re.fullmatch(r"\d+", l) or l.startswith("RADA:"): continue  # číslo kroku, odkaz na iný článok
            steps.append(l)
        return ing, steps, meta, "cs"
    if "apetitonline" in u:
        for k, l in enumerate(L):
            if re.match(r"^\(\d+x\)$", l):
                meta["votes"] = l.strip("()x"); meta["rating"] = L[k - 1].replace(",", ".")
                meta["time"] = L[k - 2]; meta["difficulty"] = {"Velmi snadné": 1, "Snadné": 1, "Středně náročné": 2, "Pro zkušené": 3}.get(L[k - 3])
                break
        ing, _ = between(r"^Suroviny$", [r"^Zkopírovat neoznačené"])
        if ing: meta["yield"] = ing[0]; ing = ing[1:]
        if meta.get("yield") == "Porce" and ing: meta["yield"] = "Porce " + ing[0]; ing = ing[1:]
        steps, _ = between(r"^Postup přípravy$", [r"^Autor:"])
        steps = [l for l in steps if (re.search(r"[.!:]$", l) or len(l) > 90 or re.match(r"^NĚCO NAVÍC\s*$", l) or TIPNADPIS.match(l)) and not re.match(r"^\d+x ", l)]  # bez odkazov na články (nadpis „Něco navíc“ ostáva)
        # Pod receptom býva článok (história, rady redakcie): kroky receptu podľa počtu krokov v dátach stránky,
        # za nimi ešte rámčeky „Něco navíc“ / „Tip“, ktoré k receptu patria.
        last = ld_last_step(d)
        k = next((i + 1 for i in range(len(steps) - 1, -1, -1) if last and last[-30:] in steps[i]), 0)
        if k:
            # aj rámček „Tajemství …“ s radami v tvare „Sušené houby – …“ (nadpis bez bodky už vypadol)
            if k < len(steps) and TIPNADPIS.match(steps[k]): k = len(steps)  # rámček rád („TIPY & TRIKY“, „Tipy redakce“) až do konca
            while k < len(steps) and re.match(r"^(NĚCO NAVÍC|TIP|RADA|POZOR|VARIANTA|Tajemství)|^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][^–\n]{1,30} – ", steps[k]):
                k += 2 if re.match(r"^NĚCO NAVÍC\s*$", steps[k]) else 1  # samostatný nadpis + odsek pod ním
            steps = steps[:k]
        return ing, steps, meta, "cs"
    if "vikendovepeceni" in u:
        i = next((k for k, l in enumerate(L) if l == "MÍŠA LANDOVÁ"), 0)
        j = next((k for k in range(i + 4, len(L)) if L[k].startswith(("Podobné recepty", "Teď chci péct", "Recept k vytištění", "RECEPT K TISKU")) or re.match(r"^\d+ KOMENTÁŘ", L[k])), len(L))
        body = [l for l in L[i + 2:j] if not re.match(r"^\d+(\.\d+)* ", l)]  # bez počtu komentárov a obsahu článku
        return body, [], meta, "cs-vp"
    if "lecker" in u:
        return [], [], meta, "de"
    return [], [], meta, "?"

TIPNADPIS = re.compile(r"^((?=[^\n]*(TIP|TRIK|VÝSLED|PŘÍLOH))[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ&+ .:]{6,40}|Tipy redakce|Další nápady)\s*$")

def is_heading(l, groups):
    return l.rstrip(":").lower() in groups or (len(l) < 40 and not re.search(r"\d", l) and re.match(r"^(Na |Pro |Für |Zum )", l))

def check(r, d):
    errs, notes = [], []
    ing, steps, meta, kind = page_parts(d)
    groups = {(i.get("group") or "").lower() for i in r["ingredients"]}
    ours = [i.get("orig", "") for i in r["ingredients"]]
    if kind in ("sk", "cs"):
        page_lines = [l for l in ing if not is_heading(l, groups) and not re.match(r"^(Poleva|Kokosová|Citrónová)$", l)]
        # 1. suroviny po riadkoch
        pa = [amount(l) for l in page_lines]; oa = [amount(o, page=False) for o in ours]
        free = list(range(len(ours)))
        for l, a in zip(page_lines, pa):
            if not a: continue
            hit = next((k for k in free if oa[k] and oa[k][0] == a[0] and (oa[k][1] == a[1] or a[1] == "ks" or oa[k][1] == "ks")), None)
            if hit is None: errs.append(f"surovina zo stránky bez páru u nás: „{l}“")
            else: free.remove(hit)
        for k in free:
            if oa[k] and not any(p and p[0] == oa[k][0] for p in pa): errs.append(f"naša surovina bez páru na stránke: „{ours[k]}“")
        if len(page_lines) != len(ours): notes.append(f"počet surovín: stránka {len(page_lines)}, my {len(ours)}")
        # 2. postup
        our_text = " ".join(s["text"] + " " + s.get("tip", "") + " " + s.get("warn", "") for s in r["steps"]) + " " + (r.get("yield") or "") + " " + " ".join(r.get("tools", []))
        page_text = " ".join(steps)
        if kind == "sk":
            ours_s = re.split(r"(?<=[.!?])\s+", our_text)
            flat = re.sub(r"[^\w°]+", " ", our_text.lower())
            tools = {t.lower() for t in r.get("tools", [])}
            sents = [x for line in steps if (re.search(r"[.!?:]$", line) or len(line) > 45) and line.lower() not in tools and not all(p.strip().lower() in tools for p in re.split(r",\s+", line))
                     for x in re.split(r"(?<=[.!?])\s+", line)]
            for sent in sents:
                sent = re.sub(r"^Tip:\s*", "", sent).strip()
                # slovník kuchyne (pokyn majiteľa 26. 11.): „v robote / do robota“ píšeme „v kuchynskom robote / do kuchynského robota“
                sent = re.sub(r"\bv robote\b", "v kuchynskom robote", re.sub(r"\bdo robota\b", "do kuchynského robota", sent))
                if len(sent) < 15: continue
                if re.search(r"nájdete\s+(tu|TU|na|v)\b|celý recept nájdete|vy[zs]kúšajte napríklad|dozviete v sekcii|pozri našu ponuku|pozri si ako|pozri sa ako|pozri ako", sent, re.I): continue  # odkaz na iný článok / reklama výrobku
                if re.sub(r"[^\w°]+", " ", sent.lower()).strip() in flat: continue
                best = max((difflib.SequenceMatcher(None, sent.lower(), o.lower()).ratio() for o in ours_s), default=0)
                if best < 0.8: errs.append(f"veta stránky nie je v postupe ({best:.2f}): „{sent[:90]}“")
        else:
            ratio = len(our_text) / max(1, len(page_text))
            if not 0.8 <= ratio <= 1.35: errs.append(f"dĺžka postupu {ratio:.2f}× stránky – niečo chýba alebo pribudlo")
        pn = {norm_num(x) for x in re.findall(r"\d+(?:[,.]\d+)?", page_text)}
        on = {norm_num(x) for x in re.findall(r"\d+(?:[,.]\d+)?", our_text + " " + " ".join(ours))}
        miss = sorted(pn - on - {"1", "2"})
        if miss: errs.append(f"čísla z postupu stránky chýbajú: {miss}")
    elif kind == "cs-vp":
        body = " ".join(ing)
        pn = {norm_num(x) for x in re.findall(r"\d+(?:[,.]\d+)?", body)}
        on = {norm_num(x) for x in re.findall(r"\d+(?:[,.]\d+)?", " ".join(ours) + " " + (r.get("yield") or "") + " " + " ".join(s["text"] + " " + s.get("tip", "") + " " + s.get("warn", "") for s in r["steps"]))}
        miss = sorted(x for x in pn - on - {"1", "2"} if not re.fullmatch(r"20\d\d|\d+\.\d+", x))
        if miss: notes.append(f"čísla z článku, ktoré u nás nie sú (úvod/obsah/komentáre?): {miss}")
    # 3. údaje
    page = r["verification"].get("page", {})
    if meta.get("portions") and meta["portions"] not in (r.get("yield") or "") and str(r["portions"]) != meta["portions"]:
        errs.append(f"porcie: stránka {meta['portions']}, my {r['portions']} / „{r.get('yield')}“")
    if meta.get("time") and page.get("time"):
        a = re.sub(r"\D", "", meta["time"].replace(" m", "")); b = re.sub(r"\D", "", page["time"])
        if a != b: errs.append(f"čas: stránka „{meta['time']}“, my „{page['time']}“")
    if meta.get("difficulty") and page.get("difficulty") and meta["difficulty"] != page["difficulty"]:
        errs.append(f"náročnosť: stránka {meta['difficulty']}, my {page['difficulty']}")
    src = r["verification"]["source"]
    if meta.get("votes") and str(src.get("votes")) != meta["votes"]: errs.append(f"počet hlasov: stránka {meta['votes']}, my {src.get('votes')}")
    if meta.get("rating") and src.get("rating") is not None and abs(float(meta["rating"]) - float(src["rating"])) > 0.051:
        errs.append(f"hodnotenie: stránka {meta['rating']}, my {src.get('rating')}")
    return errs, notes, kind

def main(work, rows_path):
    bad = 0
    for r in json.load(open(rows_path)):
        d = json.load(open(f"{work}/snimky/{r['id']}.json"))
        errs, notes, kind = check(r, d)
        bad += bool(errs)
        print(f"{'OK ' if not errs else 'CHYBA'} {r['id']:28s} [{kind}]")
        for e in errs: print("   ✗", e)
        for n in notes: print("   ·", n)
    print(f"{bad} receptov nesedí s pôvodnou stránkou")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
