(function () {
  // Nastavenie od vonkajšej stránky: window.name = {"theme":"dark","go":"/recipes"}
  var cfg = {};
  try { cfg = JSON.parse(window.name || "{}"); } catch (e) {}
  // Hodiny: náhľad sa vždy začína v piatok 15. 1. 2027 o 16:40 a čas normálne beží.
  var R = Date, shift = new R(2027, 0, 15, 16, 40).getTime() - R.now();
  function D(a, b, c, d, e, f, g) {
    if (!(this instanceof D)) return new R(R.now() + shift).toString();
    var n = arguments.length;
    var x = n === 0 ? new R(R.now() + shift) : n === 1 ? new R(a) : new R(a, b, c === undefined ? 1 : c, d || 0, e || 0, f || 0, g || 0);
    Object.setPrototypeOf(x, D.prototype);
    return x;
  }
  D.prototype = Object.create(R.prototype, { constructor: { value: D } });
  D.now = function () { return R.now() + shift; };
  D.parse = R.parse; D.UTC = R.UTC;
  window.Date = D;
  // Pamäť zariadenia len v tejto stránke (localStorage v okne náhľadu nemusí byť dostupná).
  function Store(init) { var m = new Map(Object.entries(init || {})); return { get length() { return m.size; }, key: function (i) { return Array.from(m.keys())[i] || null; }, getItem: function (k) { return m.has(k) ? m.get(k) : null; }, setItem: function (k, v) { m.set(k, String(v)); }, removeItem: function (k) { m.delete(k); }, clear: function () { m.clear(); } }; }
  var ls = Store({ "bh.theme": cfg.theme || "dark", "bh.help": JSON.stringify({ started: true, off: true, seen: {}, chapters: {}, firstHidden: true, invited: true }) }), ss = Store();
  Object.defineProperty(window, "localStorage", { configurable: true, get: function () { return ls; } });
  Object.defineProperty(window, "sessionStorage", { configurable: true, get: function () { return ss; } });
  // Náhľad beží aj v uzavretom okne, kde sa na service worker nedá ani opýtať.
  var sw = { controller: null, ready: new Promise(function () {}), register: function () { return Promise.reject(new Error("nahlad")); }, getRegistration: function () { return Promise.resolve(undefined); }, getRegistrations: function () { return Promise.resolve([]); }, addEventListener: function () {}, removeEventListener: function () {} };
  try { Object.defineProperty(navigator, "serviceWorker", { configurable: true, get: function () { return sw; } }); } catch (e) {}
  // Adresy a história len v pamäti: appka si myslí, že beží na vlastnej adrese.
  var stack = [{ state: null, url: new URL(cfg.go || "/", "https://nahlad.invalid") }], at = 0, subs = new Set();
  var loc = { assign: function (u) { hist.pushState(null, "", u); fire(); }, replace: function (u) { hist.replaceState(null, "", u); fire(); }, reload: function () {} };
  ["href", "pathname", "search", "hash", "origin", "host", "protocol"].forEach(function (k) { Object.defineProperty(loc, k, { get: function () { return stack[at].url[k]; } }); });
  function fire() { var e = { state: stack[at].state }; subs.forEach(function (f) { f(e); }); }
  var hist = {
    scrollRestoration: "manual",
    get state() { return stack[at].state; },
    get length() { return stack.length; },
    pushState: function (s, t, u) { stack = stack.slice(0, at + 1); stack.push({ state: s, url: new URL(u || loc.href, loc.href) }); at++; },
    replaceState: function (s, t, u) { stack[at] = { state: s, url: new URL(u || loc.href, loc.href) }; },
    go: function (n) { setTimeout(function () { var to = at + n; if (!n || to < 0 || to >= stack.length) return; at = to; fire(); }, 0); },
    back: function () { this.go(-1); }, forward: function () { this.go(1); },
  };
  window.__win = { history: hist, location: loc, document: document, addEventListener: function (t, f) { if (t === "popstate") subs.add(f); else window.addEventListener(t, f); }, removeEventListener: function (t, f) { if (t === "popstate") subs.delete(f); else window.removeEventListener(t, f); } };
  window.__cfg = cfg;
  // Povely z vonkajšej stránky: otvoriť obrazovku a ťuknúť na ňu (do = zoznam selektorov, „>“ na začiatku = len ukázať).
  function run(list) {
    var left = list.slice(), tries = 0;
    (function step() {
      if (!left.length) return;
      var show = left[0][0] === ">", el = document.querySelector(show ? left[0].slice(1) : left[0]);
      if (!el) { if (++tries < 80) setTimeout(step, 100); return; }
      left.shift(); tries = 0;
      setTimeout(function () {
        if (show) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - (el.classList.contains("wkx") ? 190 : 130), behavior: "smooth" });
        else el.click();
        setTimeout(step, 500);
      }, 350);
    })();
  }
  if (cfg.do) run(cfg.do);
  window.addEventListener("message", function (e) {
    if (!e.data || e.data.bh !== "go") return;
    hist.pushState({ usr: e.data.state || null, key: Math.random().toString(36).slice(2, 8), idx: (hist.state && hist.state.idx || 0) + 1 }, "", e.data.to);
    fire();
    if (e.data.do) run(e.data.do);
  });
})();
