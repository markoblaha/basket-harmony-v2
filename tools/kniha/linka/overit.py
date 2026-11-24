"""Opačná kontrola receptu voči stránke: každé číslo zo surovín a z postupu na stránke musí byť aj v našom recepte
(odhalí vynechanú surovinu, čas, teplotu či rozmer). Čísla v našom recepte, ktoré na stránke nie sú, kontroluje linka.py.

python3 overit.py <pracovný priečinok so snimky/> <rows.json>
"""
import json, re, sys

def blocks(d):
    """(suroviny, postup) – viditeľný text stránky rozdelený podľa webu."""
    t = re.sub(r"\n\s*\n+", "\n", d["text"])
    u = d["url"]
    def cut(a, bs, start=0):
        i = t.find(a, start)
        if i < 0: return "", -1
        js = [j for j in (t.find(b, i + len(a)) for b in bs) if j > 0]
        return t[i:min(js) if js else len(t)], i
    if "kuchynalidla" in u:
        ing, i = cut("porci", ["Poslať nákupný zoznam"])
        steps, _ = cut("Poslať nákupný zoznam", ["Pridať do kuchárskej knihy"])
        steps = re.sub(r"Čas \w+: [^\n]*", "", steps)
    elif "oetker" in u:
        ing, _ = cut("Prísady" if "oetker.sk" in u else "Přísady", ["Zobraziť výrobky", "Zobrazit výrobky"])
        steps, _ = cut("Príprava:" if "oetker.sk" in u else "Příprava:", ["PROSÍME VÁS", "OHODNOŤTE", "SÚVISIACE", "SOUVISEJÍCÍ"])
        steps = re.sub(r"(CELKOVO|CELKEM|PRÍPRAVA|PŘÍPRAVA|DOBA PEČENIA|DOBA PEČENÍ|ODPOČINOK)\s*:?\s*\n?\d+\s*MIN", "", steps)
        steps = re.sub(r"^\d+\n", "", steps, flags=re.M)  # čísla krokov
    elif "apetit" in u:
        ing, _ = cut("Suroviny", ["Zkopírovat neoznačené"])
        steps, _ = cut("Postup přípravy", ["Autor:"])
    elif "vikendovepeceni" in u:
        i = t.find("MÍŠA LANDOVÁ")
        ps = [m.start() for m in re.finditer("Podobné recepty", t) if m.start() > i + 1500]
        body = t[i:ps[0] if ps else len(t)]
        return body, ""  # suroviny a postup sú premiešané – celé telo receptu ako suroviny
    elif "lecker" in u:
        ing, _ = cut("Zutaten", ["Utensilien", "Zubereitung"])
        steps, _ = cut("Zubereitung", ["Nährwerte"])
    else:
        return "", ""
    return ing, steps

def clean(s):
    """Bez riadkov, ktoré nie sú receptom: odkazy na články („5 tipů…“), obsah článku („2.1 Kakaový plát“), počty komentárov."""
    out = []
    for l in s.split("\n"):
        l = l.strip()
        if re.fullmatch(r"\d+", l) or re.match(r"^\d+(\.\d+)+ ", l) or re.match(r"^\d+ (Dezert|Recept|RECEPT|TISK|Likérová|Návrat)", l):
            continue
        if re.search(r"\d+\+? ?x? ?(receptů|recepty|tipů|rad|důvodů|ověřených|švestkových|čokoládových|nebeských|báječné|povidla|oblíbených|lahodných)", l):
            continue
        if re.match(r"^(Zubereitungszeit|Čas \w+:)", l):
            continue
        out.append(l)
    return "\n".join(out)

def nums(s):
    s = s.replace("½", " 1/2").replace("¼", " 1/4").replace("¾", " 3/4")
    return {x.replace(",", ".") for x in re.findall(r"\d+(?:[.,]\d+)?", s)}

def main(work, rows_path):
    bad = 0
    for r in json.load(open(rows_path)):
        d = json.load(open(f"{work}/snimky/{r['id']}.json"))
        ing, steps = (clean(x) for x in blocks(d))
        ours_ing = " ".join(i.get("orig", "") for i in r["ingredients"]) + " " + (r.get("yield") or "")
        ours_all = ours_ing + " " + " ".join(s["text"] + " " + s.get("tip", "") + " " + s.get("warn", "") for s in r["steps"])
        if "vikendovepeceni" in d["url"]:
            miss_i, miss_s = sorted(nums(ing) - nums(ours_all) - {"1", "2"}), []
        else:
            miss_i = sorted(nums(ing) - nums(ours_ing) - {"1", "2"})
            miss_s = sorted(nums(steps) - nums(ours_all) - {"1", "2"})
        flag = "OK " if not miss_i and not miss_s else "?? "
        if flag != "OK ": bad += 1
        print(f"{flag}{r['id']:28s} suroviny: {miss_i or '-'}   postup: {miss_s or '-'}")
    print(f"{bad} receptov s číslom zo stránky, ktoré u nás chýba (over ručne)")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
