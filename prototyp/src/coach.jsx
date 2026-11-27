import { useApp, useState, useEffect, useRef, useLayoutEffect, I, IB, safeInsets, nbsp } from './ui.jsx';
/* icons: hand-pointing question lightbulb x arrow-right sparkle */

// ===================== Nápovedy =====================
// Systém:
//  1. Pri prvom spustení uvítanie: „Ukáž mi to“ alebo „Zvládnem to sám“.
//  2. Na každej obrazovke sa pri prvej návšteve ukážu jej nápovedy postupne (1 z 3, Ďalej, Preskočiť).
//     Nič nezmizne samo – starší človek má čas dočítať. Ťuk mimo bubliny = Ďalej.
//  3. Ťuk priamo na zvýraznený prvok ho normálne použije (napr. otvorí zoznam).
//  4. Tlačidlo „?“ vpravo hore na hlavných obrazovkách prehrá nápovedy danej obrazovky kedykoľvek znova.
//  5. Viac → Nápovedy: zapnúť/vypnúť a ukázať všetky znova.
// Nápoveda sa ukáže len na prvok, ktorý je naozaj na obrazovke a už sa nehýbe.
export const COACH = [
  { id: 'mic', screen: 'home', sel: '.tabbar .tmic', global: true, hand: 'tap', title: 'Hovor namiesto písania', text: 'Ťukni a povedz napríklad „dve mlieka a chlieb“. Hore vyberieš, do ktorého zoznamu sa pridajú.' },
  { id: 'tabs', screen: 'home', sel: '.tabbar', global: true, title: 'Štyri časti appky', text: 'Domov, Nákupy, Recepty a Výdavky. Ťuknutím sa medzi nimi prepínaš.' },
  { id: 'quick', screen: 'home', sel: '.hqa', title: 'Rýchle akcie', text: 'Pridať do nákupu, odfotiť bloček alebo nájsť, čo uvariť – jedným ťuknutím.' },
  { id: 'help', screen: 'home', sel: '.nb .helpb', title: 'Pomoc je vždy tu', text: 'Ťukni na otáznik: ukáže tipy k tejto obrazovke alebo časť ukážky appky.' },
  { id: 'lcard', screen: 'lists', sel: '.lcard', title: 'Tvoj nákupný zoznam', text: 'Ťuknutím ho otvoríš: uvidíš položky a odhad ceny podľa bločkov.' },
  { id: 'lgo', screen: 'lists', sel: '.lgo', hand: 'tap', title: 'Rovno do obchodu', text: 'Košíkom na karte spustíš nákup bez otvárania zoznamu.' },
  { id: 'newlist', screen: 'lists', sel: '.nb .addb', hand: 'tap', title: 'Nový zoznam', text: 'Pomenuj ho, vyber obchod a deň a či ho uvidí celá domácnosť.' },
  { id: 'hist', screen: 'lists', sel: '.histrow', title: 'História nákupov', text: 'Ukončené nákupy: čo sa kúpilo, za koľko a či chýba bloček. Jedným ťuknutím nakúpiš znova.' },
  { id: 'swipe', screen: 'list', sel: '.lst .row', title: 'Rýchla úprava množstva', text: 'Potiahni položku doprava = +1, doľava = −1. Ťuknutím otvoríš detail: množstvo, cenu a presun do iného zoznamu.' },
  { id: 'composer', screen: 'list', sel: '.dock .field', title: 'Pridaj položku', text: 'Napíš napríklad „mlieko 2“ alebo ťukni na mikrofón a povedz, čo treba.' },
  { id: 'shopbtn', screen: 'list', sel: '.est .btn', hand: 'tap', title: 'Si v obchode?', text: 'Ťukni na Nakupovať a odškrtávaj, čo dávaš do košíka.' },
  { id: 'shrow', screen: 'm-shop', sel: '.lst.big .row', modal: true, hand: 'tap', title: 'Je to v košíku?', text: 'Ťukni na položku – presunie sa do časti V košíku. Omyl? Ťukni na ňu tam a vráti sa.' },
  { id: 'shhead', screen: 'm-shop', sel: '.shopnb .snb-seg', modal: true, title: 'Koľko ešte zostáva', text: 'Každý dielik je jedna položka. Keď sú všetky zelené, máš nakúpené.' },
  { id: 'shdone', screen: 'm-shop', sel: '.tgl-g', modal: true, title: 'V košíku', text: 'Tu sú odškrtnuté položky. Ťuknutím ich otvoríš; položku vrátiš ťuknutím na ňu.' },
  { id: 'flive', screen: 'm-follow', sel: '.lst', modal: true, title: 'Nákup naživo', text: 'Čo Lucia vloží do košíka, tu hneď zozelenie. Nič tu neodškrtávaš – len sleduješ.' },
  { id: 'fask', screen: 'm-follow', sel: '.dock .field', modal: true, title: 'Poprosiť o niečo', text: 'Napíš, čo ešte treba. Lucia to uvidí v nákupe ako žiadosť a môže to hneď pridať.' },
  { id: 'cstep', screen: 'm-cook', sel: '.stx', modal: true, title: 'Varenie krok po kroku', text: 'Jeden krok naraz, veľkým písmom. Ďalší krok dole, suroviny cez ikonu vpravo hore.' },
  { id: 'ttimer', screen: 'm-cook', sel: '.cbox', modal: true, title: 'Časovač', text: 'Pri kroku s časom spustíš odpočítavanie. Keď skončí, telefón zavibruje aj na inej obrazovke.' },
  { id: 'tfeed', screen: 'm-taste', sel: '.tst-feed', modal: true, title: 'Listuj ako videá', text: 'Potiahni hore na ďalší recept, do strany na ďalšiu fotku.' },
  { id: 'tlike', screen: 'm-taste', sel: '.tr-b', modal: true, hand: 'tap', title: 'Chcem to uvariť', text: 'Ťukni na srdiečko alebo dvakrát na fotku. Recept sa uloží do časti Moje.' },
  { id: 'vtarget', screen: 'm-voice', sel: '.vx-target', modal: true, title: 'Kam sa položky pridajú', text: 'Ťuknutím vyberieš zoznam. Môžeš ho aj povedať, napríklad „do Lidla“.' },
  { id: 'vorb', screen: 'm-voice', sel: '.vx-orb', modal: true, title: 'Hovor', text: 'Keď guľa pulzuje, appka počúva. Ťuknutím počúvanie pozastavíš.' },
  { id: 'vdone', screen: 'm-voice', sel: '.vx-done', modal: true, title: 'Hotovo', text: 'Keď máš všetko, ťukni na Hotovo. Položky sa uložia do zoznamu.' },
  { id: 'taste', screen: 'recipes', sel: '.tentry', hand: 'tap', title: 'Nevieš, čo variť?', text: 'V Ochutnávači listuješ recepty ako videá. Čo sa páči, označíš srdiečkom.' },
  { id: 'rsearch', screen: 'recipes', sel: '.search', title: 'Hľadaj jedlo aj surovinu', text: 'Napríklad „guláš“ alebo „kuracie“.' },
  { id: 'rtabs', screen: 'recipes', sel: '.seg', title: 'Kniha, Moje a Plán týždňa', text: 'V Moje sú obľúbené a pridané recepty, v Pláne týždňa jedlá na konkrétne dni.' },
  { id: 'recadd', screen: 'recipe', sel: '.dock .dockc .btn', title: 'Suroviny do nákupu', text: 'Jedným ťuknutím pridáš, čo chýba, do zoznamu alebo do nového.' },
  { id: 'ing', screen: 'recipe', sel: '.ings .ing[role="button"]', hand: 'tap', title: 'Čo máš doma?', text: 'Ťukni na surovinu, ktorú máš. Do nákupu sa potom pridá len to, čo chýba.' },
  { id: 'mper', screen: 'money', sel: '.seg', title: 'Obdobie', text: 'Prepni týždeň, mesiac alebo rok. Súčet aj grafy sa prepočítajú.' },
  { id: 'minsight', screen: 'money', sel: '.card.insight', title: 'Oplatí sa vedieť', text: 'Appka porovnáva ceny z tvojich bločkov a ukáže, kde je čo lacnejšie.' },
  { id: 'mrc', screen: 'money', sel: '.mrc', title: 'Chýba bloček', text: 'Tu sú nákupy bez bločku. Odfoť ho a ceny sa priradia samé.' },
  { id: 'scan', screen: 'money', sel: '.rbtns .btn.pri', hand: 'tap', title: 'Odfoť bloček', text: 'Ceny sa zapíšu k položkám a výdavky sa spočítajú samé.' },
  { id: 'mnotif', screen: 'more', sel: '.notifsec', title: 'Upozornenia', text: 'Čo sa v domácnosti zmenilo: kto nakupuje, čo pribudlo, čo treba vybaviť. Nové označí červená bodka na avatare.' },
  { id: 'mhelp', screen: 'more', sel: '.tx-chl.inl', title: 'Pomoc a ukážka', text: 'Tu si kedykoľvek pustíš celú ukážku alebo jednu kapitolu. Tvoje údaje sa pri tom nezmenia.' },
  { id: 'hrow', screen: 'history', sel: '.lst .row', title: 'Ukončený nákup', text: 'Ťukni: uvidíš položky, ceny a bloček. Chýbajúci bloček môžeš odfotiť aj dodatočne.' },
];
export const coachScreens = new Set(COACH.map((c) => c.screen));

// „?“ v hlavičke – prehrá nápovedy obrazovky znova
export function HelpBtn({ screen }) {
  const { sheet } = useApp();
  return <IB n="question" cls="helpb" label="Pomoc" onClick={() => sheet('help', { screen })} />;
}

const PAD = 6, GAP = 14, EDGE = 12;
const finiteRunning = (el) => (el.getAnimations ? el.getAnimations({ subtree: true }).some((a) => { const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {}; return a.playState === 'running' && t.iterations !== Infinity && (t.duration || 0) > 0; }) : false);

const MOVE = 680; // presun svetla (--gd-move v polish.css)
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Choreografia (polish.css „Pohyb nápoved“): jedna vec naraz, aby oko stihlo sledovať.
// 1. stmavne a svetlo sa zúži na prvok (k ďalšiemu sa plynulo presunie), 2. prvok dvakrát zažiari,
// 3. až potom vyjde bublina, 4. rúčka priletí a ťukne najviac 3×. Ťuk mimo bubliny nič nepreskočí.
export function Coach({ screen, blocked, appRef }) {
  const { S, act } = useApp();
  const C = S.coach || {};
  const off = C.off;
  const seen = C.seen || {};
  const [q, setQ] = useState(null); // { list: [ids], i, forced }
  const [box, setBox] = useState(null); // poloha prvku v súradniciach appky
  const [stage, setStage] = useState(1); // 1 = svetlo ide na miesto, 2 = je na mieste
  const [travel, setTravel] = useState(false);
  const [out, setOut] = useState(false);
  const [press, setPress] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [bh, setBh] = useState(0);
  const bubRef = useRef(null);
  const leaveTm = useRef(0);
  const rk = C.replay && C.replay.screen === screen ? C.replay.k : 0;
  const handled = useRef(0);

  const rootFor = (c) => { const app = appRef.current; if (!app) return null; return c.global ? app : c.modal ? app.querySelector('.mdl:not(.out)') : app.querySelector('.scr.top'); };
  const elFor = (c) => { const r = rootFor(c); return r && r.querySelector(c.sel); };
  // poloha prvku: appka môže byť na počítači zmenšená (transform: scale), preto sa delí mierkou
  const measure = (el) => {
    const app = appRef.current; const A = app.getBoundingClientRect(); const s = A.width / app.offsetWidth || 1;
    const r = el.getBoundingClientRect();
    return { x: (r.left - A.left) / s, y: (r.top - A.top) / s, w: r.width / s, h: r.height / s, W: app.offsetWidth, H: app.offsetHeight, rad: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 14 };
  };
  const visible = (c, el) => {
    const m = measure(el); if (m.w < 4 || m.h < 4) return false;
    const app = appRef.current;
    const top = !c.global && !c.modal && !el.closest('.nb') ? (() => { const nb = app.querySelector('.scr.top .nb'); return nb ? measure(nb).y + measure(nb).h : 0; })() : 0;
    const tb = !c.global && !c.modal && !el.closest('.dock') && app.querySelector('.tabbar'); const bottom = tb ? measure(tb).y : m.H;
    return m.y >= top - 1 && m.y + m.h <= bottom + 1 && m.x >= -1 && m.x + m.w <= m.W + 1;
  };

  // zostaví poradie nápovied pre obrazovku (pri „?“ aj už videné)
  useEffect(() => {
    setQ(null); setBox(null);
    if (blocked || !coachScreens.has(screen)) return;
    const replay = rk && rk !== handled.current;
    if (!replay && (off || !C.welcomed)) return;
    let tries = 0; let t;
    const tick = () => {
      const app = appRef.current; if (!app || app.querySelector('.intro')) { t = setTimeout(tick, 400); return; }
      if (finiteRunning(app) && tries++ < 12) { t = setTimeout(tick, 200); return; } // obrazovka ešte prichádza
      const list = COACH.filter((c) => c.screen === screen && (replay || !seen[c.id]) && elFor(c)).map((c) => c.id);
      if (replay) handled.current = rk;
      if (list.length) setQ({ list, i: 0, forced: !!replay });
    };
    t = setTimeout(tick, replay ? 150 : 700);
    return () => clearTimeout(t);
  }, [screen, blocked, off, C.welcomed, rk]);

  const c = q && COACH.find((x) => x.id === q.list[q.i]);
  const markIds = (ids) => act((s) => ({ ...s, coach: { ...(s.coach || {}), seen: { ...((s.coach && s.coach.seen) || {}), ...Object.fromEntries(ids.map((x) => [x, Date.now()])) } } }));
  function next(markIt = true) {
    if (!q || out) return;
    if (markIt) markIds([q.list[q.i]]);
    // bublina najprv odíde, svetlo ostane a presunie sa na ďalší prvok
    setOut(true); clearTimeout(leaveTm.current);
    leaveTm.current = setTimeout(() => {
      setOut(false); setNudge(0);
      if (q.i + 1 < q.list.length) setQ({ ...q, i: q.i + 1 }); else { setQ(null); setBox(null); }
    }, reducedMotion() ? 0 : 200);
  }
  useEffect(() => () => clearTimeout(leaveTm.current), []);
  const nextRef = useRef(next); nextRef.current = next;
  const skip = () => { markIds(q.list.slice(q.i)); setQ(null); setBox(null); };
  const skipRef = useRef(skip); skipRef.current = skip;

  // zameranie: pri „?“ sa prvok plynulo posunie na obrazovku (čaká sa, kým posúvanie dobehne);
  // inak sa čaká, kým ho človek uvidí. Svetlo medzitým ostáva na predchádzajúcom mieste.
  useEffect(() => {
    if (!c) { setBox(null); return; }
    let alive = true; let t; let arrive;
    setStage(1);
    const land = (el) => {
      const m = measure(el);
      setBox((prev) => {
        const far = !prev || Math.abs(prev.x - m.x) + Math.abs(prev.y - m.y) + Math.abs(prev.w - m.w) + Math.abs(prev.h - m.h) > 8;
        setTravel(!!prev && far);
        clearTimeout(arrive);
        arrive = setTimeout(() => { if (!alive) return; setTravel(false); setStage(2); }, reducedMotion() ? 0 : far ? MOVE + 60 : 0);
        return m;
      });
    };
    const settle = (el, last, still = 0, tries = 0) => { // posúvanie dobehlo, keď sa prvok 2× za sebou nepohol (najviac ~1,4 s)
      const r = el.getBoundingClientRect();
      const same = !!last && Math.abs(r.top - last.top) < 1 && Math.abs(r.left - last.left) < 1;
      if ((same && still >= 1) || tries > 15) { land(el); return; }
      t = setTimeout(() => alive && settle(el, r, same ? still + 1 : 0, tries + 1), 90);
    };
    const aim = (n = 0) => {
      if (!alive) return; const el = elFor(c);
      if (!el) { nextRef.current(false); return; }
      if (!visible(c, el)) {
        if (q.forced && n === 0) { el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); t = setTimeout(() => settle(el), 120); return; }
        t = setTimeout(() => aim(n + 1), 600); return; // počká, kým sa k prvku človek posunie
      }
      land(el);
    };
    aim();
    // prvok sa pohol (človek posúva, obsah sa načítal) – svetlo ho dobehne, bez novej choreografie
    const id = setInterval(() => { const el = elFor(c); if (!el || !visible(c, el)) return; const m = measure(el); setBox((b) => (!b || Math.abs(b.x - m.x) + Math.abs(b.y - m.y) + Math.abs(b.w - m.w) + Math.abs(b.h - m.h) > 1 ? m : b)); }, 300);
    const onR = () => { const el = elFor(c); if (el) setBox(measure(el)); };
    window.addEventListener('resize', onR);
    return () => { alive = false; clearTimeout(t); clearTimeout(arrive); clearInterval(id); window.removeEventListener('resize', onR); };
  }, [c && c.id, q && q.i]);
  useLayoutEffect(() => { if (bubRef.current && Math.abs(bubRef.current.offsetHeight - bh) > 1) setBh(bubRef.current.offsetHeight); });
  useEffect(() => {
    if (!c || !box) return;
    const k = (e) => { if (e.key === 'Enter') { e.preventDefault(); nextRef.current(true); } else if (e.key === 'Escape') { e.preventDefault(); skipRef.current(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  if (!c || !box) return null;
  const { W, H } = box;
  const hole = { left: Math.max(4, box.x - PAD), top: Math.max(4, box.y - PAD), width: Math.min(W - 8, box.w + PAD * 2), height: box.h + PAD * 2 };
  const bw = Math.min(340, W - EDGE * 2);
  const hb = bh || 170;
  const spaceBelow = H - (hole.top + hole.height) - GAP - EDGE; const spaceAbove = hole.top - GAP - EDGE;
  const below = spaceBelow >= hb || (spaceBelow >= spaceAbove && spaceAbove < hb);
  let top = below ? hole.top + hole.height + GAP : hole.top - GAP - hb;
  const SA = safeInsets(appRef.current);
  top = Math.max(EDGE + 30, SA.t + EDGE, Math.min(H - EDGE - hb - SA.b, top)); // vždy celá na obrazovke, mimo výrezu displeja
  const cx = box.x + box.w / 2;
  const left = Math.max(EDGE, Math.min(W - EDGE - bw, cx - bw / 2));
  const arrowX = Math.max(22, Math.min(bw - 22, cx - left));
  const arrowOk = below ? top >= hole.top + hole.height + 4 : top + hb <= hole.top - 4; // šípka len keď bublina naozaj susedí s prvkom
  const last = q.i === q.list.length - 1;
  const onBg = (e) => {
    if (stage < 2 || press) return;
    const app = appRef.current; const A = app.getBoundingClientRect(); const s = A.width / app.offsetWidth || 1;
    const x = (e.clientX - A.left) / s, y = (e.clientY - A.top) / s;
    const inHole = x >= hole.left && x <= hole.left + hole.width && y >= hole.top && y <= hole.top + hole.height;
    if (inHole && c.hand) { // prvok sa viditeľne stlačí, vrstva odíde a až potom sa prvok použije
      const el = elFor(c); markIds([c.id]); setPress(true);
      setTimeout(() => { setQ(null); setBox(null); setPress(false); if (el) el.click(); }, reducedMotion() ? 0 : 520);
      return;
    }
    setNudge((n) => n + 1); // ťuk mimo: nič nepreskočí, len pripomenie tlačidlo
  };
  const shown = stage === 2 && !press;
  return (
    <div className={'coach' + (press ? ' leave' : '')} onClick={onBg} role="dialog" aria-modal="true" aria-labelledby="co-t" aria-describedby="co-p">
      <div className={'co-hole' + (travel ? ' travel' : '') + (stage === 2 ? ' here' : '') + (press ? ' press' : '')} style={{ ...hole, borderRadius: Math.min(hole.height / 2, box.rad + PAD) }} />
      {c.hand && shown && !out && <>
        <span className="co-tap" key={'t' + c.id + nudge} style={{ left: cx, top: box.y + box.h / 2 }} aria-hidden="true" />
        <span className="co-hand" key={'h' + c.id + nudge} style={{ left: cx - 12, top: box.y + box.h / 2 - 4 }} aria-hidden="true"><I n="hand-pointing" /></span>
      </>}
      {/* bublina je hneď vykreslená skrytá (zmeria sa jej výška), ukáže sa až keď je svetlo na mieste */}
      {!press && <div ref={bubRef} key={c.id} className={'co-bub ' + (below ? 'b' : 'a') + (out ? ' out' : '') + (shown ? '' : ' pre')} style={{ left, top, width: bw }} onClick={(e) => e.stopPropagation()} aria-hidden={!shown}>
        {arrowOk && <i className="co-arr" style={{ left: arrowX - 8 }} />}
        <div className="co-top"><span className="co-k"><I n="lightbulb" />{q.list.length > 1 ? `Nápoveda ${q.i + 1} z ${q.list.length}` : 'Nápoveda'}</span>{q.list.length > 1 && <span className="co-dots">{q.list.map((_, k) => <i key={k} className={k === q.i ? 'on' : k < q.i ? 'd' : ''} />)}</span>}</div>
        <b id="co-t">{nbsp(c.title)}</b>
        <p id="co-p">{nbsp(c.text)}</p>
        <div className="co-act">
          {!last ? <button type="button" className="co-skip" onClick={skip}>Preskočiť</button> : <span />}
          <button type="button" className={'co-ok' + (nudge ? ' nudge' : '')} key={'ok' + nudge} onClick={() => next(true)} autoFocus>{last ? 'Rozumiem' : <>Ďalej<I n="arrow-right" w="bold" /></>}</button>
        </div>
      </div>}
    </div>
  );
}

// Uvítanie pri prvom spustení
export function CoachWelcome({ blocked }) {
  const { S, act } = useApp();
  const C = S.coach || {};
  if (blocked || C.welcomed || C.off || !S.theme) return null;
  const set = (o) => act((s) => ({ ...s, coach: { ...(s.coach || {}), welcomed: true, ...o } }));
  return (
    <div className="co-wel" role="dialog" aria-modal="true" aria-labelledby="cw-t">
      <div className="co-wcard">
        <span className="co-wi"><I n="sparkle" /></span>
        <h2 id="cw-t">Vitaj v Basket Harmony</h2>
        <p>Ukážeme ti, čo je kde, priamo na obrazovke. Vždy jednu vec naraz a tam, kde ju práve potrebuješ.</p>
        <div className="co-wq"><span className="helpdemo"><I n="question" w="bold" /></span><span>Keď si niečo nebudeš pamätať, ťukni na otáznik vpravo hore. Nápovedy sa ukážu znova.</span></div>
        <button type="button" className="co-ok big" onClick={() => set({})}>Ukáž mi to</button>
        <button type="button" className="co-skip c" onClick={() => set({ off: true })}>Poradím si</button>
      </div>
    </div>
  );
}
