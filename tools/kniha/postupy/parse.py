import json,re,sys,glob
S=sys.argv[1]
plan={p["id"]:p for p in json.load(open(f"{S}/kroky/plan.json"))}
rec={r["id"]:r for r in json.load(open(f"{S}/recepty_full.json"))}
out={}
def sents(t): return len([x for x in re.split(r"(?<=[.!?])\s+(?=[A-ZÁČĎÉÍĽĹŇÓÔŔŠŤÚÝŽ])",t.strip()) if x])
def timer(t):
    if re.search(r"pred začatím|pred začiatkom", t): return None
    m=re.findall(r"(\d+)(?:\s*[–-]\s*\d+)?\s*(minút|minúty|minútu|min\b|hodín|hodiny|hodinu)",t)
    if len(m)!=1: 
        if re.search(r"\bhodinu\b",t) and not m: return 60
        return None
    n,u=int(m[0][0]),m[0][1]
    v=n*60 if u.startswith("hod") else n
    return v if v<=180 else None
for f in sorted(glob.glob(f"{S}/kroky/sk/*.txt")):
    for blk in open(f).read().split("\n## ")[0:]:
        blk=blk.strip().removeprefix("## ")
        if not blk: continue
        lines=blk.split("\n"); rid=lines[0].strip(); steps=[]; vg=None
        gs={i.get("group") or "" for i in rec[rid]["ingredients"]}
        for l in lines[1:]:
            l=l.strip()
            if not l: continue
            if l.startswith("### "):
                vg=l[4:].strip(); continue
            if l.startswith("TIP:"):
                steps[-1]["tip"]=l[4:].strip(); continue
            if l.startswith("POZOR:"):
                steps[-1]["warn"]=l[6:].strip(); continue
            st={"src":"A"}
            m=re.match(r"\[([^\]]+)\]\s*(.*)",l)
            if m:
                if m.group(1) not in gs: print("!! skupina",rid,m.group(1))
                st["ingGroup"]=m.group(1); l=m.group(2)
            st["text"]=l
            if vg: st["group"]=vg
            tm=timer(l)
            if tm: st["timerMin"]=tm
            steps.append(st)
        src=[x for x in plan[rid]["src"] if not re.match(r"\s*tip\b",x[1],re.I)] if rid in plan else None
        if src:
            if len(src)!=len(steps): print("!! počet krokov",rid,len(src),len(steps))
            else:
                for k,((g,t),s) in enumerate(zip(src,steps)):
                    a,b=sents(t),sents(s["text"])
                    if a!=b: print(f"?  vety {rid}#{k+1}: {a}→{b}")
        out[rid]=steps
json.dump(out,open(f"{S}/kroky/nove.json","w"),ensure_ascii=False)
print(len(out),"receptov")
