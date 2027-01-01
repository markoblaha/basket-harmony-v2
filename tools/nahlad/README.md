# Náhľad appky bez databázy

Zostaví skutočnú appku (kód zo `src`) tak, aby bežala samostatne v prehliadači s vymyslenou ukážkovou domácnosťou.
Databázu nahrádza `mock.ts` (rovnaké volania, údaje len v pamäti), dáta sú v `seed.ts`, recepty z knihy v `recipes.json`.
Ceny a nákupy sú vymyslené. Náhľad sa na žiadnu databázu nepripája a s testovacou appkou nie je nijako spojený.

    npx vite build -c tools/nahlad/vite.config.ts            # kód z tohto priečinka
    SRC=/cesta/k/inej/verzii OUT=/kam npx vite build -c tools/nahlad/vite.config.ts

`stranka/index.html` je vonkajšia stránka: telefón s prepínačom Dnes / S vylepšeniami a dokumentácia. Čaká priečinky `now/`, `new/`,
obrázky v `a/` a snímky v `img/` vedľa seba. `zbal.py` pred odoslaním zmenší počet súborov.

## Pred nasadením vylepšení treba migráciu

Kód vylepšení počíta s údajmi, ktoré v žiadnej databáze zatiaľ nie sú. Bez nich appka proti databáze nepobeží správne:

- `recipe_plans.leftover_of uuid` → `recipe_plans(id)`, pri zmazaní varenia sa zruší aj zvyšok; `plan_leftover(p_plan_id, p_day)`
- `plan_recipes` zachová alebo presunie zvyšok, keď sa plán nahradí; `cook_recipe` zvyšok neráta ako varenie
- `recipe_taste` (domácnosť, recept, `again`, `note`) a `set_taste(p_household_id, p_recipe_key, p_again, p_note)`
- `used_up` (domácnosť, `name_key`, `bought_on`) a `set_used_up(p_household_id, p_name_key, p_bought_on, p_used)`
- RLS: čítanie aj zmena len pre členov domácnosti, testy do `supabase/tests/core_test.sql`
