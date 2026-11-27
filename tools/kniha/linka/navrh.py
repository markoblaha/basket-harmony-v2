"""Návrh receptu zo slovenskej stránky (Kuchyňa Lidla, Dr. Oetker SK): suroviny a postup doslova zo snímku,
potravina/množstvo/jednotka odhadom. Návrh treba vždy prejsť ručne (potravina, podkategória, skupiny krokov).

python3 navrh.py <priečinok snímkov> <výstup.txt> id:podkategória [id:podkategória …]
"""
import json, re, sys

BRANDS = r"\s+(Nautica|Sol & Mar|Royal Greenland|Ni[Xx]e|Corrida|Alpenfest|Nitran|Salumeo|Di Pi[úù]|Ice ?[Ff]ield|Laschinger|Valley Spr?ire|Primdonna|Lovill?io|Lovilo|Horti|Danieli|Saguaro|Belabke|La Caldera|Duc De Co(u?eur|er)|De ?[Vv]ito|Nordwaldtaler|James Cook|Vita ?[´']?D[´']?or|Palouček|Grill ?& ?Fun|Ch[eê]ne d[´'’] ?[Aa]rgent|Belbake|Pilos|Kania|Alesto( Fine)?|Fin Carr[ée]|Vita D[´'’]or|Milbona|Maribel|Sympathica|Freshona|Tastino|Mikado|Promienna|Uniferm|Gardis|Confeira|Italiamo|Lovilio|Flaggis|Bellarom|Pikok|Alliance|Primadonna|Dr\. ?Oetker(?= |$)|Alpenmark|Deluxe|Solevita|Snack Day|Crownfield|Baresa|Combino|Vitasia|Kuchyňa Lidla|Lidl|Fairglobe|Way to Go|Bellarom|Dulano|Cien|Confiserie Firenze|Campo Largo|Gelatelli|Vemondo|Milbonaa?|Queen Margot|Armilar|Sondey|Chef Select( & You)?|Vita D‘or|Mlekovita|Harvin|Green Grocer[´'’]s|Acentino|Goldessa( [Cc]lassic)?|Vitafit|Choco Nussa|Basini|Lupilu|McEnnedy|Toppo|Casstello|Fin Car[eé]+|Crusti Croc|J\. D\. Gross|Sir Edward Tea|(?<=syra\s)Classic|(?<=kávy\s)Gold|Favorina|Bon Gelati|Cachet|Fin Carre|Ballino|Mister Choc|Rapeseed|Bio Organic|Cornfarm|Rivercote|Slovenskô|Luccese|Ocean Sea|Tiradell|Maestic|Baroni|Chira|Duc [Dd]e Coeur|Faxe|Argus|Selection|Symphatica|Allini|Primadona|Golden Sun|Bluedino|Nostia|Ice Field|Eridanous|Goldbrand|Priamadonna|El Tequito|Inisvale|Rival|Valey Spire|Ch[eê]ne d´Argent|Pagusa|Majestät|Biotrend|Marlene|Suntree|Western Gold|Duc De Couer|Primandonna)(?=\s|$|,)"
FOODS = [  # (regex v názve, potravina) – prvá zhoda vyhráva
    (r"sušien|keks|praclík", "susienky"), (r"džem|lekvár|marmelád", "dzem"), (r"kôr\S* z .{0,8}citrón|šťava a kôra z \d+ citr", "citron_kora"), (r"kondenz", "kondenz"), (r"mang[oa]", "mango"), (r"vloč", "ovsene_vlocky"), (r"mät|mát", "mata"), (r"zrnkov\S* káv", "kava"),
    (r"smotanov\S* nátierk", "kremovy_syr"), (r"pralink", "cukrove_zdobenie"), (r"zemiakov\S* škrob|kukuričn\S* škrob", "skrob"), (r"hrozn|ríbez|physalis|kiwi|mandarínk|figy|figa", "ovocie"),
    (r"cmar", "cmar"), (r"ocot|octu", "ocot"), (r"amarett", "amaretto"), (r"^(?!.*kôr).*pomaranč", "pomaranc"), (r"karamelov\S* polev", "karamelova_omacka"), (r"karamelk", "karamelky"),
    (r"nugát", "lieskove_oriesky"), (r"nátierk\S* z čerstv\S* syr|čerstv\S* syr", "kremovy_syr"), (r"stuh|sviečk", "cukrove_zdobenie"), (r"limet", "limetka"), (r"marakuj|maracuj", "maracuja"),
    (r"arašidov\S* masl", "arasidove_maslo"), (r"cvikl", "ovocie"), (r"mrkv", "mrkva"), (r"lístkov\S* cest", "listkove_cesto"),
    (r"perníkov\S* koreni|korenie spekulatius", "pernikove_korenie"), (r"rozpustn\S* káv|instantn\S* káv", "instantna_kava"), (r"kávov\S* zŕn|espress|mlet\S* káv", "kava"),
    (r"pomaranč\S* kôr|kôr\S* z \d* ?pomaranč", "pomarancova_kora"), (r"farbiv|farba gél", "farbivo"), (r"smeta-fix|stužovač", "stuzovac"),
    (r"polev\S* svetl|svetl\S* polev|biel\S* polev|zdobiac\S* polev", "cokolada_biela"), (r"(?<!na o)(?<!na )zdobeni|perličk|posýpk\S* farebn", "cukrove_zdobenie"),
    (r"fondán", "fondan"), (r"aníz", "aniz"), (r"rozmarín", "rozmarin"), (r"masť", "mast"), (r"ananás", "ovocie"), (r"vanilkov\S* extrakt", "vanilka"),
    (r"lístkov\S* cest|cesto lístkov", "listkove_cesto"), (r"mal[ií]n", "maliny"), (r"zemiak", "zemiaky"), (r"javorov", "javorovy_sirup"), (r"mät", "mata"),
    (r"krupicov\S* cuk", "cukor"), (r"krupic", "krupica"), (r"granátov", "ovocie"), (r"vanilkov\S* struk|vanilkový lusk", "vanilka"), (r"klinč", "klincek"), (r"solamyl|gustin", "skrob"), (r"nektarin", "ovocie"),
    (r"ovsen\S* vločk", "ovsene_vlocky"), (r"mango", "mango"), (r"pšen", "pseno"), (r"vianočk", "vianocka"), (r"zmrzlin", "zmrzlina"), (r"čerešn", "ceresne"), (r"kompót višň|višňov\S* kompót", "visne"), (r"zlat\S* stebl", "skrob"), (r"kefír", "kefir"),
    (r"kysl\S* smotan|smotana kysl", "kysla_smotana"), (r"poleva mliečn|mliečn\S* polev", "cokolada_mliecna"), (r"trstinov\S* cukor s rum", "cukor"),
    (r"kôr\S* z \d* ?citrón", "citron_kora"), (r"strúhank", "struhanka"),
    (r"vanil[ií]nov\S* cuk|vanilkov\S* cuk", "cukor_vanil"), (r"škoricov\S* cukor", "skoricovy_cukor"), (r"práškov\S* cuk|cukor práškov", "cukor_mly"),
    (r"polohrub\S* múk|múka polohrub", "muka_polohruba"), (r"hrub\S* múk|múka hrub", "muka_hruba"), (r"špaldov\S* múk", "muka_spaldova"), (r"múk|múka", "muka"),
    (r"kypriac|prášok do pečiva|prášku do pečiva", "prasok"), (r"sód", "soda"), (r"droždi", "drozdie"), (r"žĺt|žlt", "zltok"), (r"bielk|bielok", "bielok"), (r"vaj", "vajce"),
    (r"smotan\S* na šľahanie|šľahačk", "smotana_sladka"), (r"kysl\S* smotan", "kysla_smotana"), (r"mascarpone", "mascarpone"), (r"ricott", "ricotta"),
    (r"smotanov\S* syr|krémov\S* syr|cottage", "kremovy_syr"), (r"tvaroh", "tvaroh"), (r"gréck\S* jogurt|jogurt\S* gréck", "jogurt_grecky"), (r"jogurt", "jogurt_biely"), (r"mliek", "mlieko"), (r"masl", "maslo"),
    (r"bielej čokolád|biela čokolád", "cokolada_biela"), (r"mliečn\S* čokolád", "cokolada_mliecna"), (r"čokolád|poleva tmav|polevy tmav", "cokolada_horka"), (r"kaka", "kakao"),
    (r"pudin|zlatý klas s|creme", "puding"), (r"zlat\S* klas|škrob", "skrob"), (r"želatín", "zelatina"), (r"tortov\S* želé", "tortove_zele"),
    (r"mak", "mak"), (r"lieskov", "lieskove_oriesky"), (r"mand", "mandle"), (r"pistáci", "pistacie"), (r"orech|oriešk", "orechy"), (r"hrozien", "hrozienka"),
    (r"rum|tuzemák", "rum"), (r"škoric", "skorica"), (r"citrónov\S* kôr|kôr\S* z\S* citrón", "citron_kora"), (r"citrón", "citron"),
    (r"lekvár|džem|marmelád", "dzem"), (r"višn", "visne"), (r"slivk", "slivky"), (r"marhu", "marhule"), (r"jah[oô]d", "jahody"), (r"malin", "maliny"),
    (r"čučoried", "cucoriedky"), (r"jablk|jabĺk", "jablko"), (r"banán", "banan"), (r"kokosov\S* olej", "kokosovy_olej"), (r"kokos", "kokos"), (r"olej", "olej"),
    (r"vod", "voda"), (r"med", "med"), (r"piškót", "piskoty"), (r"sušienk|keks", "susienky"), (r"gaštan", "gastanove_pyre"), (r"marcipán", "marcipan"),
    (r"soľ|sol[ií]\b", "sol"), (r"cukr|cukor", "cukor"), (r"kondenz", "kondenz"), (r"ovoci|brosk", "ovocie"),
]
UNITS = [(r"kg\b", "g", 1000), (r"g\b", "g", 1), (r"l\b", "ml", 1000), (r"ml\b", "ml", 1), (r"(zarovnan\S* |vrchovat\S* |kopcov\S* )?(PL|polievkov\S* lyžic\S*|lyžic\S*|lyžíc)\b", "lyzica", 1),
         (r"(zarovnan\S* |kopcov\S* )?(KL|ČL|lyžičk\S*|lyžičiek|kávov\S* lyžičk\S*)\b", "lyzicka", 1), (r"(balíč\S*|balen\S*|balík\S*)\b|(?=vanil[ií]nov\S* cukr)|(?=\S+ pudin)|(?=kypriaci prášok)|(?=vanilínový cukor)", "pack", 1), (r"štipk\S*", "stipka", 1),
         (r"hrnč\S*|hrnček", "hrncek", 1), (r"hrs\S*", "hrst", 1), (r"ks\b|kus\S*", "ks", 1)]

def num(s):
    s = s.replace(",", ".").replace("½", "0.5").replace("¼", "0.25").replace("¾", "0.75").replace("polovica", "0.5")
    m = re.match(r"(\d+(?:\.\d+)?)(?:\s*/\s*(\d+))?", s)
    if not m: return 0
    return float(m.group(1)) / float(m.group(2)) if m.group(2) else float(m.group(1))

import os
NAMES = dict(re.findall(r'^\s*([a-z0-9_]+): f\("([^"]+)"', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../src/features/recipes/foods.ts")).read(), re.M))

def guess(orig):
    o = re.sub(r"^(asi|cca)\s+", "", orig)
    o = re.sub(r"^(\d+) a (½|1/2)", lambda m: str(int(m.group(1))) + ".5", o)
    q, unit, rest = 0, "", o
    m = re.match(r"^(\d+(?:[,.]\d+)?(?:\s*/\s*\d+)?|½|¼|¾|polovica)(?:\s*[–-]\s*\d+(?:[,.]\d+)?)?\s*(.*)$", o)
    if m:
        q, rest = num(m.group(1)), m.group(2)
        unit = "ks"
        for rx, u, f in UNITS:
            mm = re.match(rf"({rx})\s*(.*)$", rest, re.I)
            if mm: unit, q, rest = u, q * f, mm.group(mm.lastindex); break
    elif re.match(r"^štipk", o): q, unit = 1, "stipka"
    elif re.search(r"(kôr\S*|šťav\S*) zo? (\d+) ?\S", o): q, unit = int(re.search(r"(kôr\S*|šťav\S*) zo? (\d+)", o).group(2)), "ks"
    food = next((f for rx, f in FOODS if re.search(rx, rest, re.I)), "?")
    label = NAMES.get(food, "") if food not in ("ovocie", "cukrove_zdobenie", "?") else ""
    label = label or re.sub(r"\(.*?\)|Dr\. ?Oetker", "", rest).strip(" ,")
    if re.search(r"šťav", rest) and food in ("citron", "pomaranc", "limetka"): label = {"citron": "citrónová šťava", "pomaranc": "pomarančová šťava", "limetka": "limetková šťava"}[food]
    label = label[0].lower() + label[1:] if label else label
    q = round(q, 3)
    return label, food, (int(q) if q == int(q) else q), unit

def strip_brands(l):
    return re.sub(r"\s{2,}", " ", re.sub(BRANDS, "", l)).strip()

def lidl(d, rid, sub):
    L = [l.replace("\u00a0", " ").strip() for l in d["text"].split("\n") if l.strip()]
    y = next(k for k, l in enumerate(L) if re.match(r"^\d+ porci", l))
    title, time, portions = L[y - 2], L[y - 1], int(re.match(r"\d+", L[y]).group(0))
    author = next((L[k] for k in range(y - 3, 0, -1) if not re.fullmatch(r"\d+|Bezlepkové|Vegánske|Bez laktózy", L[k])), "")
    e = next(k for k, l in enumerate(L) if l.startswith("Poslať nákupný zoznam"))
    ings, grp, groups = [], "", []
    for l in L[y + 1:e]:
        if l == "Suroviny": continue
        if not re.search(r"\d", l) and len(l) < 25 and not re.search(r"\b(na|olej|soľ|maslo|cukor|múka)\b", l, re.I) and l[0].isupper() or re.fullmatch(r"Na (ozdob\S*|dozdob\S*|zdob\S*|posypanie|potretie|polevu|servírovanie|dokončenie)( a \S+)?", l):
            grp = l.rstrip(":"); groups.append(grp); continue
        ings.append((strip_brands(l.lstrip("•· ").strip()), grp))
    end = next(k for k, l in enumerate(L) if l.startswith("Pridať do kuchárskej knihy"))
    steps, head, skip = [], None, False
    for l in L[e + 1:end]:
        if re.match(r"^(POSTUP|Postup)$", l): skip = False; continue
        if re.match(r"^(POTREBUJEME|Potrebujeme):?$", l): skip = True; continue
        if re.match(r"^Čas \w+:", l): continue
        if skip and l in groups: skip = False; head = l; continue  # nadpis kroku = názov skupiny surovín hneď za pomôckami
        if skip and not re.search(r"[.!?,]$|[.!?] [A-ZÁČĎÉÍĽŇÓŠŤÚÝŽ]", l): continue  # pomôcky nekončia bodkou ani nemajú vetu vnútri, krok áno
        skip = False
        if steps and steps[-1][0] == "S" and steps[-1][1].endswith(",") and l[:1].islower():  # krok rozdelený na dva riadky
            steps[-1] = ("S", steps[-1][1] + " " + l, steps[-1][2]); continue
        if l.startswith("Tip:"): steps.append(("TIP", l[4:].strip(), head)); continue
        if not re.search(r"[.!?]$", l) and len(l) < 45: head = l; continue
        steps.append(("S", l, head))
    t = time.replace(" m", " min") if re.search(r"\d m$", time) else time
    return dict(id=rid, sub=sub, title=title, time=t, diff=None, portions=portions, yield_=f"{portions} porcií", site="Kuchyňa Lidla", author=author,
                rating="", votes="", url=d["url"], ings=ings, groups=groups, steps=steps)

def oetker(d, rid, sub):
    L = [l.replace("\u00a0", " ").strip() for l in d["text"].split("\n") if l.strip()]
    h = next(k for k, l in enumerate(L) if "HODNOTEN" in l)
    title, yld, diff, time = L[h + 1], L[h + 2], L[h + 3], L[h + 4]
    rating = re.search(r"Current rating (\d+(?:\.\d+)?)", d["text"]); votes = re.match(r"(\d+) HODNOTEN", L[h])
    a = next(k for k, l in enumerate(L) if l == "Prísady"); b = next(k for k, l in enumerate(L) if l.startswith("Zobrazi"))
    ings, grp, groups, k = [], "", [], a + 1
    EQ = r"forma|plech(?!ovk)|dóz|zmrzlinovač|dezertn\S* pohár|sklenen\S* pohár|šľahač|váľok|valček|mixér|vrecko|misk|hrniec|kastról|panvic|košíčk|rádielko|formičk|trubičk|papier|fóli|strúhadl|teplomer|metličk|sitko|podložk|nádob"
    while k < b:
        l = L[k]
        if l.isupper() and not re.search(r"\d", l): grp = l.capitalize(); groups.append(grp); k += 1; continue
        if re.match(r"^(asi |)?(\d+(?:[,.]\d+)?|polovica|štipka|trochu)(\s*[–-]\s*\d+)?(\s+(g|kg|ml|l|ks|PL|KL|ČL|zarovnan\S*|vrchovat\S*|balíč\S*|balen\S*|plátk\S*|plátok|polievkov\S*|kávov\S*|lyžic\S*|lyžičk\S*|kusov|kusy))*$", l) and len(l) < 30 and k + 1 < b and not re.search(EQ, L[k + 1], re.I):
            ings.append((f"{l} {L[k + 1]}", grp)); k += 2; continue
        if re.search(EQ, l, re.I) or (re.match(r"^\d+$", l) and k + 1 < b and re.search(EQ, L[k + 1], re.I)):
            k += 2 if re.match(r"^\d+$", l) else 1; continue
        ings.append((l, grp)); k += 1
    s = next(k for k, l in enumerate(L) if l == "Príprava:")
    end = next((k for k in range(s, len(L)) if re.match(r"^(PROSÍME|OHODNOŤTE|SÚVISIACE)", L[k])), len(L))
    steps, head, k = [], None, s + 1
    while k < end:
        l = L[k]
        if re.match(r"^(CELKOVO|PRÍPRAVA|DOBA PEČENIA|ODPOČINOK|UKÁŽ)", l) or re.fullmatch(r"\d+( MIN)?", l): k += 1; continue
        if l == "Náš tip" and k + 1 < end: steps.append(("TIP", L[k + 1], head)); k += 2; continue
        if re.match(r"^(Elektrická|Teplovzdušná|Plynová) rúra", l) and steps:  # rúra bez riadku „Doba pečenia“
            parts = [l]
            while k + 1 < end and re.match(r"^(Elektrická|Teplovzdušná|Plynová) rúra", L[k + 1]): k += 1; parts.append(L[k])
            kind, txt, hd = steps[-1]; steps[-1] = (kind, txt + " " + ", ".join(parts[:1] + [p[0].lower() + p[1:] for p in parts[1:]]) + ".", hd); k += 1; continue
        if re.match(r"Doba (pečenia|sušenia):", l) and steps:
            parts = [l.rstrip(".")]
            while k + 1 < end and re.match(r"^(Elektrická|Teplovzdušná|Plynová) rúra", L[k + 1]): k += 1; parts.append(L[k])
            bake = parts[0] + ". " + ", ".join(parts[1:2] + [p[0].lower() + p[1:] for p in parts[2:]]) + ("." if len(parts) > 1 else "")
            kind, txt, hd = steps[-1]; steps[-1] = (kind, txt + " " + bake, hd); k += 1; continue
        if not re.search(r"[.!?]$", l) and len(l) < 50: head = l; k += 1; continue
        steps.append(("S", l, head)); k += 1
    diffn = {"JEDNODUCHÉ": 1, "STREDNE NÁROČNÉ": 2, "NÁROČNÉ": 3}.get(diff)
    pm = re.search(r"\d+", yld)
    return dict(id=rid, sub=sub, title=title, time=time.replace("MINÚT", "min").replace("MIN", "min"), diff=diffn, portions=int(pm.group(0)) if pm else 1,
                yield_=yld.lower().replace(" ks", " ks"), site="Dr. Oetker", author="Dr. Oetker", rating=rating.group(1) if rating and votes and votes.group(1) != "0" else "",
                votes=votes.group(1) if votes and votes.group(1) != "0" else "", url=d["url"], ings=ings, groups=groups, steps=steps)

# Pečivo a dezerty sa prepočítavajú po kusoch/formách, varené jedlá (polievky, hlavné jedlá) voľne po porciách.
SWEET = {"torty", "cheesecaky", "kolace_rezy", "kysnute", "zakusky", "cukrovie", "muffiny", "dezerty", "sladke_jedla"}

def render(r):
    out = [f"=== {r['id']}", f"nazov: {r['title']}", f"pod: {r['sub']}",
           f"vytazok: {r['yield_']} | porcie: {r['portions']} | scale: {'piece' if r['sub'] in SWEET else 'free'}"]
    st = "; ".join(x for x in [f"cas={r['time']}" if r["time"] else "", f"narocnost={r['diff']}" if r["diff"] else ""] if x)
    if st: out.append(f"stranka: {st}")
    out += [f"zdroj: {r['url']} | {r['site']} | {r['author']} | {r['rating']} | {r['votes']}", "jazyk: sk", "[suroviny]"]
    cur = None
    for orig, g in r["ings"]:
        if g != cur and g: out.append(f"## {g}"); cur = g
        label, food, q, u = guess(orig)
        out.append(f"{orig} | {label} | {food} | {q} | {u}" + (f" | {g}" if g else ""))
    out.append("[postup]")
    curh = None
    for kind, txt, head in r["steps"]:
        if kind == "TIP": out.append(f"TIP: {txt}"); continue
        if head and head != curh: out.append(f"### {head}"); curh = head
        g = next((x for x in r["groups"] if head and x.lower() == head.lower()), None)
        out.append((f"[{g}] " if g else "") + txt)
    return "\n".join(out) + "\n"

def main(snaps, out, specs):
    blocks = []
    for spec in specs:
        rid, sub = spec.split(":")
        d = json.load(open(f"{snaps}/{rid}.json"))
        r = lidl(d, rid, sub) if "kuchynalidla" in d["url"] else oetker(d, rid, sub)
        blocks.append(render(r))
    open(out, "w").write("\n".join(blocks))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
