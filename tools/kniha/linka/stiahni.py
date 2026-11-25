"""Stiahne recepty z testovacej DB na prísnu kontrolu (presne.py): riadky receptov + adresy zdrojových stránok.
Kľúč a adresa z prostredia (nikdy nie zo súboru v gite): SUPABASE_URL, SUPABASE_SERVICE_KEY (testovací projekt),
alebo verejný kľúč v SUPABASE_SERVICE_KEY + prihlásenie testovacieho účtu v SUPABASE_TOKEN (stačí na čítanie).

python3 stiahni.py <priečinok> [--batch N | --cat sladke | id …]
  → <priečinok>/rows.json (pre presne.py) a <priečinok>/map.json ({id: url} pre snimok.cjs a struktura.cjs)
"""
import json, os, sys, urllib.parse, urllib.request
URL, KEY = os.environ["SUPABASE_URL"].rstrip("/"), os.environ["SUPABASE_SERVICE_KEY"]
H = {"apikey": KEY, "Authorization": f"Bearer {os.environ.get('SUPABASE_TOKEN') or KEY}"}
def get(path):
    with urllib.request.urlopen(urllib.request.Request(f"{URL}/rest/v1/{path}", headers=H), timeout=60) as r: return json.load(r)
out, args = sys.argv[1], sys.argv[2:]
q = "select=id,name,portions,yield:yield_text,tools,ingredients,steps,verification,image_path"
if args[:1] == ["--batch"]: q += f"&batch=eq.{int(args[1])}"
elif args[:1] == ["--cat"]: q += f"&category=eq.{urllib.parse.quote(args[1])}"
elif args: q += "&id=in.(" + ",".join(urllib.parse.quote(a) for a in args) + ")"
rows = get(f"book_recipes?{q}&order=id")
src = get("book_sources?select=recipe_id,url,is_anchor&recipe_id=in.(" + ",".join(urllib.parse.quote(r["id"]) for r in rows) + ")") if rows else []
m = {}
for s in sorted(src, key=lambda s: not s["is_anchor"]): m.setdefault(s["recipe_id"], s["url"])
os.makedirs(out, exist_ok=True)
json.dump(rows, open(f"{out}/rows.json", "w"), ensure_ascii=False)
json.dump(m, open(f"{out}/map.json", "w"), ensure_ascii=False, indent=1)
print(len(rows), "receptov,", len(m), "adries →", out)
