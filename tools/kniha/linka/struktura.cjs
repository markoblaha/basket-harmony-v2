// Štruktúra receptu z vykreslenej stránky: skupiny surovín, každý riadok, kroky, tipy, hlavná fotka.
// Na presnú kontrolu (presne.py) – nie na preberanie. node struktura.cjs <mapa.json {id: url}> <výstupný priečinok>
const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const list = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const OUT = process.argv[3];
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, locale: "cs-CZ" });
  for (const [id, url] of Object.entries(list)) {
    if (fs.existsSync(`${OUT}/${id}.json`) && !process.env.ZNOVA) continue;
    const p = await ctx.newPage();
    try {
      await p.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await p.waitForTimeout(3000);
      const data = await p.evaluate(() => {
        const T = (e) => (e ? e.innerText.replace(/ /g, " ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim() : "");
        const og = document.querySelector('meta[property="og:image"]')?.content || null;
        let ldImg = null;
        for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
          try {
            const j = JSON.parse(s.textContent); const all = Array.isArray(j) ? j : j["@graph"] || [j];
            for (const o of all) if (o && o["@type"] === "Recipe" && o.image) { const im = Array.isArray(o.image) ? o.image[0] : o.image; ldImg = typeof im === "string" ? im : im.url; }
          } catch {}
        }
        const groups = []; const steps = []; const tips = [];
        const add = (name) => groups.push({ name, items: [] });
        const item = (txt) => { if (!txt) return; if (!groups.length) add(""); groups[groups.length - 1].items.push(txt); };
        const host = location.hostname;
        if (host.includes("apetitonline")) {
          for (const e of document.querySelectorAll("h3.recipe-card__subtitle, li.recipe-card__ingredient")) {
            if (e.closest(".recipe-card--how")) continue;
            if (e.tagName === "H3") add(T(e)); else item(T(e));
          }
          let head = "";
          for (const e of document.querySelectorAll(".recipe-card--how h3, .recipe-card--how li.recipe-card__step")) {
            if (e.tagName === "H3") { head = T(e); continue; }
            const parts = T(e).split(/\n(?=(?:NĚCO NAVÍC|TIP|RADA|POZOR|VARIANTA)\b)/);
            steps.push({ head, text: parts[0] }); head = "";
            parts.slice(1).forEach((x) => tips.push(x));
          }
        } else if (host.includes("kuchynalidla")) {
          for (const e of document.querySelectorAll("div.ing h2, div.ing li")) e.tagName === "H2" ? add(T(e)) : item(T(e));
          const art = document.querySelector("div.article-content");
          let head = "", after = false, tools = false;
          for (const e of art ? art.children : []) {
            if (e.classList.contains("ing")) { after = true; continue; }
            if (!after) continue;
            const t = T(e); if (!t) continue;
            if (/^Pridať do kuchárskej knihy/.test(t)) break;
            if (/^(Potrebujeme|POTREBUJEME):?$/.test(t)) { tools = true; continue; }
            if (/^(H\d)$/.test(e.tagName) || (e.tagName === "P" && t.length < 45 && !/[.!?]$/.test(t))) { tools = false; head = t; continue; }
            if (e.tagName === "UL" || e.tagName === "OL") continue;
            if (tools && !/[.!?]$/.test(t)) continue;
            tools = false;
            if (/^Tip:/.test(t)) { tips.push(t.replace(/^Tip:\s*/, "")); continue; }
            steps.push({ head, text: t }); head = "";
          }
        } else if (host.includes("kuchynelidlu")) {
          // Kuchyně Lidlu CZ: nadpis bloku surovín (h2) je často len „Recept na …“ – skupina len ak nezačína „Recept“.
          const box = document.querySelector("ul[data-shopping-list-items]")?.parentElement;
          for (const e of box ? box.querySelectorAll("h2, h3, ul[data-shopping-list-items] > li") : []) {
            if (e.tagName === "LI") item(T(e).replace(/\s+/g, " ")); else if (!/^Recept/i.test(T(e))) add(T(e));
          }
          let head = "", tools = false;
          for (const e of document.querySelectorAll(".detail-block__texts > *")) {
            if (e.classList.contains("alert")) { const t = T(e); if (t) tips.push(t.replace(/^(Tip|TIP):?\s*/, "")); continue; }
            const st = e.querySelector(".cooking-step-text");
            if (st) { const t = T(st); if (/^(Tip|TIP)\b/.test(t)) tips.push(t.replace(/^(Tip|TIP):?\s*/, "")); else steps.push({ head, text: t }); head = ""; }
            else if (/^H\d$/.test(e.tagName) && T(e)) { head = T(e); tools = /^Potřebujeme/i.test(head); if (tools || /^Postup$/i.test(head)) head = ""; }
            else if (e.tagName === "P" && T(e) && !tools) { const t = T(e); if (/^(Tip|TIP)\b/.test(t)) tips.push(t.replace(/^(Tip|TIP):?\s*/, "")); else steps.push({ head, text: t }); head = ""; }
          }
        } else if (host.includes("oetker")) {
          for (const w of document.querySelectorAll(".ingredientWrapper")) {
            for (const line of T(w).split("\n")) {
              if (/^[A-ZÁČĎÉÍĽŇÓÔŠŤÚÝŽ ,]+$/.test(line) && !/\d/.test(line) && line.length > 2) add(line);
              else groups.length ? groups[groups.length - 1].items.push(line) : item(line);
            }
          }
          const ri = document.querySelector(".recipeInstructions");
          if (ri) steps.push(...T(ri).split("\n").map((t) => ({ head: "", text: t })));
        } else if (host.includes("recepty.cz")) {
          for (const g of document.querySelectorAll("li.ingredient-assignment__group")) {
            // názov skupiny je priamy text položky (napr. „těsto“, „sníh“), nie samostatný prvok
            const own = [...g.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
            const name = own || T(g.querySelector(":scope > span, :scope > strong, :scope > h3, :scope > p"));
            add(name || "");
            for (const it of g.querySelectorAll("li.ingredient-assignment__item")) item(T(it).replace(/\n/g, " "));
          }
          for (const it of document.querySelectorAll(".cooking-process__item .cooking-process__text")) {
            const c = it.cloneNode(true); c.querySelectorAll(".cooking-process-tip").forEach((x) => x.remove());
            const t = T(c).replace(/^\d+\n/, ""); if (t) steps.push({ head: "", text: t });
          }
        }
        return { url: location.href, og, ldImg, groups, steps, tips };
      });
      fs.writeFileSync(`${OUT}/${id}.json`, JSON.stringify(data, null, 1));
      console.log(id, data.groups.length, "skupín,", data.groups.reduce((s, g) => s + g.items.length, 0), "surovín,", data.steps.length, "krokov,", data.tips.length, "tipov");
    } catch (e) {
      console.log(id, "CHYBA", String(e).slice(0, 120));
    }
    await p.close();
  }
  await b.close();
})();
