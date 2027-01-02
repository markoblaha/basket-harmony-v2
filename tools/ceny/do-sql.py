#!/usr/bin/env python3
"""Mapa druhov (druhy.txt) → SQL pre tabuľku shop_kinds. Použitie: python3 tools/ceny/do-sql.py > vystup.sql
Celé názvy kategórií (c3584-maslo) doplní z verejnej mapy stránok Košíka. Zmena mapy = nová migrácia s týmto výstupom."""
import pathlib, re, sys, urllib.request

req = urllib.request.Request("https://www.kosik.sk/categories.xml", headers={"User-Agent": "Mozilla/5.0"})
xml = urllib.request.urlopen(req, timeout=60).read().decode()
slugs = {m[2]: m[1] for m in re.finditer(r"/((c(?:\d+))-[^<\s/]*)<", xml) for m in [(m[0], m[1], m[2][1:])]}
q = lambda s: "'" + s.replace("'", "''") + "'" if s else "null"
out = []
for line in (pathlib.Path(__file__).parent / "druhy.txt").read_text(encoding="utf8").splitlines():
    if not line.strip() or line.startswith("#"):
        continue
    # „ | “ oddeľuje stĺpce; zvislá čiara bez medzier patrí vzoru
    names, food, cat, inc, exc, category = ([c.strip() for c in re.split(r" \|(?= |$)", line)] + [""] * 6)[:6]
    names = [n.strip() for n in names.split(",")]
    if not food and not category:
        raise SystemExit(f"Druh bez potraviny aj kategórie: {line}")
    if cat not in slugs:
        # mimo sezóny Košík prázdnu kategóriu zo svojej mapy vynechá (kaleráb v zime) – riadok v databáze ostáva
        print(f"Kategória {cat} teraz v mape nie je, vynechané: {names[0]}", file=sys.stderr)
        continue
    out.append(f"  ({q(names[0])}, array[{', '.join(map(q, names))}], {q(food)}, {q(slugs[cat])}, {q(inc)}, {q(exc)}, {q(category)})")
print("insert into public.shop_kinds (id, names, food, slug, inc, exc, category_id) values\n" + ",\n".join(out))
print("on conflict (id) do update set names = excluded.names, food = excluded.food, slug = excluded.slug,\n  inc = excluded.inc, exc = excluded.exc, category_id = excluded.category_id, checked_at = null;")
