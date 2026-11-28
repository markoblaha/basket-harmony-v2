#!/usr/bin/env python3
"""Vygeneruje ISSUE_REGISTER.md zo zdroja pravdy issues.json (register zistení auditu).

Spustenie: python3 docs/product-audit/register.py
Zistenie v issues.json: id, category, severity (P0–P4), title, status, area, description, expected, actual,
repro, files, evidence, root_cause, impact, fix, risk, complexity, source, confidence (confirmed|hypothesis).
"""
import json
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
SEV = ["P0", "P1", "P2", "P3", "P4"]
STATUSES = ["Open", "Confirmed", "In Progress", "Fixed", "Verified", "Requires Approval", "Blocked", "Not Tested", "Not Applicable"]
CATS = ["UI", "UX", "A11Y", "FRONTEND", "BACKEND", "DATABASE", "SECURITY", "PERFORMANCE", "FUNCTIONAL", "PRIVACY",
        "CONTENT", "DEVOPS", "COMMERCIAL", "MARKETPLACE"]


def main() -> None:
    data = json.loads((HERE / "issues.json").read_text(encoding="utf-8"))
    issues = data["issues"]
    ids = [i["id"] for i in issues]
    dup = [k for k, n in Counter(ids).items() if n > 1]
    assert not dup, f"duplicitné ID: {dup}"
    for i in issues:
        assert i["severity"] in SEV, i["id"]
        assert i["status"] in STATUSES, i["id"]
        assert i["category"] in CATS, i["id"]
        assert i["id"].startswith(i["category"] + "-"), i["id"]
    issues.sort(key=lambda i: (SEV.index(i["severity"]), i["id"]))

    by_sev = Counter(i["severity"] for i in issues)
    by_status = Counter(i["status"] for i in issues)
    by_cat = Counter(i["category"] for i in issues)
    out = [
        "# Register zistení",
        "",
        f"Vygenerované z `issues.json` (`python3 docs/product-audit/register.py`) – **needitovať ručne**. Stav k {data['updated']}.",
        "",
        "| Závažnosť | " + " | ".join(SEV) + " | Spolu |",
        "|---|" + "---|" * (len(SEV) + 1),
        "| Počet | " + " | ".join(str(by_sev.get(s, 0)) for s in SEV) + f" | {len(issues)} |",
        "",
        "Stavy: " + ", ".join(f"{s} {by_status[s]}" for s in STATUSES if by_status.get(s)) + ".  ",
        "Kategórie: " + ", ".join(f"{c} {by_cat[c]}" for c in CATS if by_cat.get(c)) + ".",
        "",
        "| ID | Záv. | Stav | Názov | Istota |",
        "|---|---|---|---|---|",
    ]
    for i in issues:
        out.append(f"| [{i['id']}](#{i['id'].lower()}) | {i['severity']} | {i['status']} | {i['title']} | {i.get('confidence', '')} |")
    out.append("")
    labels = [("area", "Oblasť / komponent"), ("description", "Popis"), ("expected", "Očakávané"), ("actual", "Aktuálne"),
              ("repro", "Reprodukcia"), ("files", "Súbory"), ("evidence", "Dôkaz"), ("root_cause", "Príčina"),
              ("impact", "Dopad"), ("fix", "Oprava"), ("risk", "Riziko opravy"), ("complexity", "Náročnosť"),
              ("source", "Zdroj"), ("notes", "Poznámky")]
    for i in issues:
        out += ["", f"## {i['id']}", "", f"**{i['title']}** · {i['category']} · {i['severity']} · {i['status']} · istota: {i.get('confidence', '?')}", ""]
        for key, label in labels:
            v = i.get(key)
            if not v:
                continue
            if isinstance(v, list):
                v = ", ".join(f"`{x}`" for x in v)
            out.append(f"- **{label}:** {v}")
    (HERE / "ISSUE_REGISTER.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"{len(issues)} zistení → ISSUE_REGISTER.md")


if __name__ == "__main__":
    main()
