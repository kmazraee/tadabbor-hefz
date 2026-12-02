// ---------- picker: every <select> in the app opens a designed list instead of the system dropdown ----------
// Phones get a bottom sheet (handle, title, search for long lists, check mark on the current choice);
// the wide website gets a popover next to the field. The native <select> stays in the page, hidden, and keeps
// its id, value and "change" listeners, so the rest of the app does not need to know about this module.
// Opt out with <select data-native>. An <option data-ph> is a placeholder ("سال", "انتخاب کنید"): shown in the field, not in the list.
(() => {
  const CHECK = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const CHEV = `<svg class="pk-chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const LOUPE = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  const css = document.createElement("style");
  css.textContent = `
.pk-native{position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;opacity:0!important;pointer-events:none!important;clip-path:inset(50%)!important;overflow:hidden!important}
.pk-btn{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:10px 14px 10px 12px;border-radius:18px;background:var(--tonal);color:var(--ink);text-align:start;font-weight:500;cursor:pointer;transition:background .15s}
.pk-btn[aria-expanded="true"]{background:var(--tonal2);box-shadow:inset 0 0 0 2px var(--lapis)}
.pk-btn:disabled{opacity:.55;cursor:default}
.pk-btn .pk-bv{flex:1;min-width:0;display:flex;align-items:center;gap:10px}
.pk-btn .pk-bt{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pk-btn .pk-bt small{display:block;font-size:12px;color:var(--muted);font-weight:400;line-height:1.3}
.pk-btn.pk-ph .pk-bt{color:var(--muted);font-weight:400}
.pk-btn .pk-chev{flex:none;color:var(--muted);transition:transform .2s}
.pk-btn[aria-expanded="true"] .pk-chev{transform:rotate(180deg)}
.pk-btn .pk-av{width:32px;height:32px;font-size:14px}
.wform .pk-btn,.gate .wform .pk-btn{background:var(--surface);border-radius:12px;padding:10px 12px;font-size:16px;min-width:0;gap:4px}
.gate .wform .pk-btn{box-shadow:inset 0 0 0 1px var(--line)}
.wform .pk-btn .pk-chev{width:16px}
.pk-layer{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;justify-content:flex-end}
.pk-scrim{position:absolute;inset:0;background:rgba(8,14,12,.42);animation:pkFade .2s ease-out}
.pk-panel{position:relative;display:flex;flex-direction:column;max-height:min(82vh,calc(100% - 48px));width:100%;max-width:480px;margin-inline:auto;background:var(--paper);color:var(--ink);border-radius:28px 28px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.22);padding-bottom:env(safe-area-inset-bottom,0px);animation:pkUp .26s cubic-bezier(.2,.8,.25,1);outline:none;touch-action:pan-y}
.pk-grab{flex:none;padding:10px 0 2px;display:flex;justify-content:center;cursor:grab;touch-action:none}
.pk-grab::before{content:"";width:40px;height:5px;border-radius:99px;background:var(--line)}
.pk-head{flex:none;display:flex;align-items:center;gap:8px;padding:4px 18px 10px;touch-action:none}
.pk-head h2{flex:1;font-size:17px;font-weight:800;margin:0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pk-head .pk-cnt{font-size:12px;color:var(--muted);font-weight:500}
.pk-x{flex:none;width:38px;height:38px;min-height:0;padding:0;border-radius:50%;background:var(--tonal);color:var(--muted);font-size:15px;display:grid;place-items:center}
.pk-sq{flex:none;margin:0 14px 10px;display:flex;align-items:center;gap:8px;padding:0 14px;border-radius:16px;background:var(--surface);color:var(--muted);box-shadow:inset 0 0 0 1px var(--line)}
.pk-sq:focus-within{box-shadow:inset 0 0 0 2px var(--lapis)}
.pk-sq input::-webkit-search-cancel-button{filter:grayscale(1);opacity:.6}
.pk-sq input{flex:1;min-width:0;border:none!important;background:none!important;padding:0!important;min-height:46px;font-size:15px;color:var(--ink);outline:none;box-shadow:none}
.pk-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 12px 14px;-webkit-overflow-scrolling:touch}
.pk-list{display:flex;flex-direction:column;background:var(--surface);border-radius:22px;padding:4px}
.pk-gh{position:sticky;top:0;z-index:1;padding:12px 14px 6px;font-size:12px;font-weight:800;color:var(--lapis);background:var(--surface);letter-spacing:0;border-radius:18px 18px 0 0}
.pk-gh:not(:first-child){margin-top:4px;border-top:1px solid var(--line);border-radius:0}
.pk-opt{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:8px 12px;border-radius:16px;background:none;color:var(--ink);text-align:start;font-weight:500;font-size:15px;-webkit-tap-highlight-color:transparent;transition:background .12s}
.pk-opt+.pk-opt::before{content:"";position:absolute;top:0;inset-inline:14px;border-top:1px solid var(--line);opacity:.7}
.pk-opt.pk-has-av+.pk-opt::before{inset-inline-start:58px}
.pk-layer [hidden]{display:none!important}
@media (hover:hover){.pk-opt:hover{background:var(--tonal)}.pk-btn:hover{background:var(--tonal2)}}
.pk-opt:active{background:var(--tonal2)}
.pk-opt:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--gold)}
.pk-opt[aria-selected="true"]{background:var(--lapis-soft);font-weight:800}
.pk-opt[aria-selected="true"]::before,.pk-opt[aria-selected="true"]+.pk-opt::before{opacity:0}
.pk-opt[aria-disabled="true"]{opacity:.45}
.pk-ot{flex:1;min-width:0;line-height:1.45}
.pk-ot small{display:block;font-size:12px;font-weight:400;color:var(--muted)}
.pk-ck{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;color:transparent;box-shadow:inset 0 0 0 1.5px var(--line)}
.pk-opt[aria-selected="true"] .pk-ck{background:var(--lapis);color:var(--on-lapis);box-shadow:none}
.pk-av{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:16px;color:var(--av,var(--lapis));background:color-mix(in srgb,var(--av,var(--lapis)) 15%,var(--surface));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--av,var(--lapis)) 35%,transparent)}
.pk-av[data-g="ir"]{--av:var(--lapis)}.pk-av[data-g="tr"]{--av:var(--st-solid)}.pk-av[data-g="mj"]{--av:var(--gold)}.pk-av[data-g="edu"]{--av:var(--st-due)}.pk-av[data-g="fa"]{--av:#8E5BB5}
.pk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:8px;padding:2px 2px 4px}
.pk-grid .pk-opt{justify-content:center;min-height:48px;padding:6px;border-radius:14px;background:var(--surface);text-align:center;font-size:15px;box-shadow:inset 0 0 0 1px var(--line)}
.pk-grid .pk-opt::before{display:none}
.pk-grid .pk-opt[aria-selected="true"]{background:var(--lapis);color:var(--on-lapis);box-shadow:none}
.pk-grid .pk-ck{display:none}
.pk-grid .pk-gh{grid-column:1/-1;background:none;border:none;padding:8px 6px 0}
.pk-dl{display:inline-block;margin-inline-start:6px;padding:0 7px;border-radius:99px;font-size:11px;line-height:18px;font-weight:700;color:var(--st-solid);background:color-mix(in srgb,var(--st-solid) 14%,transparent);vertical-align:1px}
.pk-dl.part{color:var(--gold);background:color-mix(in srgb,var(--gold) 16%,transparent)}
.pk-ot small .pk-dl:first-child{margin-inline-start:0}
.pk-none{padding:22px 12px;text-align:center;color:var(--muted);font-size:14px}
.pk-pop{justify-content:flex-start}
.pk-pop .pk-scrim{background:transparent;animation:none}
.pk-pop .pk-panel{position:fixed;margin:0;width:auto;max-width:none;border-radius:20px;box-shadow:0 14px 44px rgba(0,0,0,.24),0 0 0 1px var(--line);padding-bottom:0;animation:pkPop .14s ease-out}
.pk-pop .pk-grab{display:none}
.pk-pop .pk-head{padding:12px 14px 8px}
.pk-pop .pk-head h2{font-size:15px}
.pk-pop .pk-body{padding:0 8px 8px}
.pk-pop .pk-opt{min-height:44px}
@keyframes pkUp{from{transform:translateY(100%)}to{transform:none}}
@keyframes pkFade{from{opacity:0}to{opacity:1}}
@keyframes pkPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.pk-panel,.pk-scrim{animation:none!important}}
`;
  document.head.appendChild(css);

  const RC = typeof RECITERS !== "undefined" ? RECITERS : [];
  const RG = typeof RECITER_GROUPS !== "undefined" ? Object.fromEntries(RECITER_GROUPS) : {};
  const rec = v => RC.find(x => x[0] === v);
  const DIG = {"۰": 0, "۱": 1, "۲": 2, "۳": 3, "۴": 4, "۵": 5, "۶": 6, "۷": 7, "۸": 8, "۹": 9, "٠": 0, "١": 1, "٢": 2, "٣": 3, "٤": 4, "٥": 5, "٦": 6, "٧": 7, "٨": 8, "٩": 9};
  const norm = s => String(s || "").replace(/[۰-۹٠-٩]/g, d => DIG[d]).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه")
    .replace(/[ً-ٰٟ‌‍ـ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  const escH = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);
  // "محمود خلیل الحصری (ترتیل)" → name + small style line
  const split = t => { const m = String(t).match(/^(.*?)\s*\(([^)]*)\)\s*$/); return m ? [m[1], m[2]] : [t, ""]; };
  const initial = t => { const w = String(t).replace(/^(ال|ترجمه گویای)\s*/, "").trim(); return w ? w[0] : "•"; };
  const isRec = sel => { const v = [...sel.options].map(o => o.value).filter(Boolean); return v.length > 1 && v.every(rec); };

  const btnOf = new WeakMap();
  let seq = 0, open = null;

  // The field's title: its <label for>, the label it sits in, or its aria-label
  function titleOf(sel) {
    if (sel.getAttribute("aria-label")) return sel.getAttribute("aria-label");
    const l = (sel.id && document.querySelector(`label[for="${CSS.escape(sel.id)}"],label[for="${CSS.escape(sel.id)}-pk"]`)) || sel.closest("label");
    if (!l) return "";
    return [...l.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && !/^(SELECT|BUTTON)$/.test(n.tagName) && !n.classList.contains("pk-btn"))).map(n => n.textContent).join(" ").replace(/\s+/g, " ").trim();
  }

  function sync(sel) {
    const b = btnOf.get(sel); if (!b) return;
    const o = sel.options[sel.selectedIndex], ph = !o || o.hasAttribute("data-ph");
    const t = o ? o.textContent.trim() : "", r = o && rec(o.value);
    let inner;
    if (r) { const [n, sub] = split(t); inner = `<span class="pk-av" data-g="${r[3]}" aria-hidden="true">${escH(initial(n))}</span><span class="pk-bt">${escH(n)}<small${sub ? ' class="pk-sub"' : ""}>${escH(sub || RG[r[3]] || "")}</small></span>`; }
    else inner = `<span class="pk-bt">${escH(t || "انتخاب کنید")}</span>`;
    const v = b.querySelector(".pk-bv"); if (v.innerHTML !== inner) v.innerHTML = inner;
    b.classList.toggle("pk-ph", ph);
    b.disabled = sel.disabled;
    const ti = titleOf(sel); b.setAttribute("aria-label", (ti ? ti + "، " : "") + (t || "انتخاب نشده"));
  }

  function enhance(sel) {
    if (btnOf.has(sel) || sel.multiple || sel.hasAttribute("data-native") || sel.size > 1) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "pk-btn"; b.id = (sel.id || "pk" + ++seq) + "-pk";
    b.setAttribute("aria-haspopup", "listbox"); b.setAttribute("aria-expanded", "false");
    const st = sel.getAttribute("style"); if (st) b.setAttribute("style", st);
    b.innerHTML = `<span class="pk-bv"></span>${CHEV}`;
    sel.before(b);
    sel.classList.add("pk-native"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
    if (sel.id) { const l = document.querySelector(`label[for="${CSS.escape(sel.id)}"]`); if (l) l.htmlFor = b.id; }
    btnOf.set(sel, b); sel.__pk = true;
    sync(sel);
    sel.addEventListener("change", () => sync(sel));
    b.addEventListener("click", () => openPicker(sel, b));
    b.addEventListener("keydown", e => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); openPicker(sel, b); } });
  }
  const scan = root => { (root || document).querySelectorAll("select:not(.pk-native)").forEach(enhance); };

  // Code that sets .value or .selectedIndex directly updates the visible field too
  for (const p of ["value", "selectedIndex"]) {
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, p);
    if (d && d.set) Object.defineProperty(HTMLSelectElement.prototype, p, {...d, set(v) { d.set.call(this, v); if (this.__pk) sync(this); }});
  }

  new MutationObserver(ms => {
    let add = false;
    for (const m of ms) {
      if (m.type === "attributes") { if (m.target.tagName === "SELECT") sync(m.target); continue; }
      const t = m.target, s = t.tagName === "SELECT" ? t : t.tagName === "OPTGROUP" ? t.parentNode : null;
      if (s && s.__pk) { sync(s); continue; }
      for (const n of m.addedNodes) if (n.nodeType === 1 && (n.tagName === "SELECT" || n.firstElementChild)) { add = true; break; }
    }
    if (add) scan();
  }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"]});
  scan();

  function close(back) {
    if (!open) return;
    const {layer, btn, onKey} = open; open = null;
    document.removeEventListener("keydown", onKey, true);
    removeEventListener("resize", closeOnResize);
    btn.setAttribute("aria-expanded", "false");
    layer.remove();
    if (back !== false && btn.isConnected) try { btn.focus({preventScroll: true}); } catch (e) {}
  }
  const closeOnResize = () => { if (open && open.pop) close(); };

  function choose(sel, idx) {
    const id = sel.id, changed = sel.selectedIndex !== idx;
    close(false);
    if (changed) {
      sel.selectedIndex = idx;
      sel.dispatchEvent(new Event("input", {bubbles: true}));
      sel.dispatchEvent(new Event("change", {bubbles: true}));
    }
    // A change often redraws the sheet the field lives in: put focus back on the new copy of the field
    setTimeout(() => { const b = (sel.isConnected && btnOf.get(sel)) || (id && document.getElementById(id + "-pk")); if (b && b.isConnected) try { b.focus({preventScroll: true}); } catch (e) {} }, 0);
  }

  function openPicker(sel, btn) {
    if (sel.disabled) return;
    close(false);
    const title = titleOf(sel) || "انتخاب کنید";
    let opts = [...sel.options].map((o, i) => ({o, i, g: o.parentNode.tagName === "OPTGROUP" ? o.parentNode.label : ""}))
      .filter(x => !x.o.hasAttribute("data-ph"));
    const reciters = isRec(sel);
    // The app can name reciters to list first (the player: those with the current surah downloaded), with a badge each
    const have = reciters && typeof window.pickerRecHave === "function" ? window.pickerRecHave(sel) : null;
    if (have && have.have.length) {
      const top = have.have.map(([v, badge]) => { const x = opts.find(y => y.o.value === v); return x && {...x, g: have.label, dl: badge, from: x.g}; }).filter(Boolean);
      const on = new Set(top.map(x => x.i));
      opts = top.concat(opts.filter(x => !on.has(x.i)));
    }
    const short = !reciters && opts.length >= 5 && opts.every(x => x.o.textContent.trim().length <= 7);
    const search = short ? opts.length > 40 : opts.length > 12;
    const wide = document.documentElement.classList.contains("site") && innerWidth >= 700;
    let g0 = null;
    const rows = opts.map(({o, i, g, dl, from}) => {
      let head = "";
      if (g !== g0) { g0 = g; if (g) head = `<div class="pk-gh" role="presentation" data-gh="${escH(g)}">${escH(g)}</div>`; }
      const t = o.textContent.trim(), r = reciters && rec(o.value), on = i === sel.selectedIndex;
      const [n, sub] = r ? split(t) : [t, ""];
      const desc = o.dataset.desc || (dl ? sub || from || "" : sub && !(g || "").includes(sub) ? sub : "");
      return head + `<button type="button" role="option" class="pk-opt${r ? " pk-has-av" : ""}" data-i="${i}" data-g="${escH(g)}" data-q="${escH(norm(t + " " + (g || "") + " " + (from || "")))}" aria-selected="${on}"${o.disabled ? ` aria-disabled="true"` : ""} tabindex="-1">
        ${r ? `<span class="pk-av" data-g="${r[3]}" aria-hidden="true">${escH(initial(n))}</span>` : ""}<span class="pk-ot">${escH(n)}${desc || dl ? `<small>${desc ? escH(desc) : ""}${dl ? `<span class="pk-dl${dl[0] === "✓" ? "" : " part"}">${escH(dl)}</span>` : ""}</small>` : ""}</span><span class="pk-ck" aria-hidden="true">${CHECK}</span></button>`;
    }).join("");
    const layer = document.createElement("div");
    layer.className = "pk-layer" + (wide ? " pk-pop" : "");
    const tid = "pk-t" + ++seq;
    layer.innerHTML = `<div class="pk-scrim"></div>
      <div class="pk-panel" role="dialog" aria-modal="true" aria-labelledby="${tid}" tabindex="-1">
        <div class="pk-grab" aria-hidden="true"></div>
        <div class="pk-head"><h2 id="${tid}">${escH(title)}</h2>${opts.length > 8 ? `<span class="pk-cnt num">${typeof FA === "function" ? FA(opts.length) : opts.length} مورد</span>` : ""}<button type="button" class="pk-x" aria-label="بستن">✕</button></div>
        ${search ? `<label class="pk-sq">${LOUPE}<input type="search" autocomplete="off" placeholder="جستجو در ${escH(title)}" aria-label="جستجو"></label>` : ""}
        <div class="pk-body"><div class="${short ? "pk-grid" : "pk-list"}" role="listbox" aria-labelledby="${tid}">${rows}</div><p class="pk-none" hidden>موردی پیدا نشد.</p></div>
      </div>`;
    document.body.appendChild(layer);
    const panel = layer.querySelector(".pk-panel"), body = layer.querySelector(".pk-body"), list = body.firstElementChild;
    const items = [...list.querySelectorAll(".pk-opt")], heads = [...list.querySelectorAll(".pk-gh")], q = layer.querySelector(".pk-sq input");
    const visible = () => items.filter(x => !x.hidden);

    if (wide) {   // popover under (or above) the field, as wide as the field
      // screen pixels from getBoundingClientRect / innerWidth; the panel lives in <body>, zoomed by «اندازه متن برنامه»
      const z = typeof zf === "function" ? zf() : 1, R = btn.getBoundingClientRect(), r = {top: R.top / z, bottom: R.bottom / z, right: R.right / z, width: R.width / z}, vw = innerWidth / z, vh = innerHeight / z;
      const w = Math.min(Math.max(r.width, short ? 340 : 300), 420, vw - 24);
      const below = vh - r.bottom - 12, above = r.top - 12, up = below < 300 && above > below;
      panel.style.width = w + "px";
      panel.style.maxHeight = Math.max(220, Math.min(460, up ? above : below)) + "px";
      panel.style.left = Math.min(Math.max(12, r.right - w), vw - w - 12) + "px";
      if (up) panel.style.bottom = (vh - r.top + 6) + "px"; else panel.style.top = (r.bottom + 6) + "px";
      addEventListener("resize", closeOnResize);
    }
    btn.setAttribute("aria-expanded", "true");
    if (q && !wide) panel.style.height = panel.offsetHeight + "px";   // the sheet keeps its height while the search narrows the list

    const cur = items.find(x => x.getAttribute("aria-selected") === "true");
    if (cur) cur.tabIndex = 0; else if (items[0]) items[0].tabIndex = 0;
    if (cur) { const top = cur.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 2 + cur.offsetHeight / 2; body.scrollTop = Math.max(0, top); }
    const coarse = matchMedia("(pointer: coarse)").matches;
    try { (q && !coarse ? q : cur || items[0] || panel).focus({preventScroll: true}); } catch (e) {}

    const move = (from, d) => { const v = visible(); if (!v.length) return; let k = v.indexOf(from);
      k = d === "home" ? 0 : d === "end" ? v.length - 1 : k < 0 ? 0 : Math.min(v.length - 1, Math.max(0, k + d));
      items.forEach(x => { x.tabIndex = -1; }); v[k].tabIndex = 0; v[k].focus(); v[k].scrollIntoView({block: "nearest"}); };
    const cols = () => { if (!short) return 1; const v = visible(); if (v.length < 2) return 1; const t0 = v[0].offsetTop; let c = 0; while (c < v.length && v[c].offsetTop === t0) c++; return c || 1; };
    const onKey = e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === "Tab") {   // keep focus inside
        const f = [q, ...visible().filter(x => x.tabIndex === 0), layer.querySelector(".pk-x")].filter(Boolean);
        const k = f.indexOf(document.activeElement); e.preventDefault();
        f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); return;
      }
      const a = document.activeElement;
      if (a === q) { if (e.key === "ArrowDown") { e.preventDefault(); move(null, "home"); } else if (e.key === "Enter") { e.preventDefault(); const f = visible()[0]; if (f) f.click(); } return; }
      if (!a || !a.classList.contains("pk-opt")) return;
      const c = cols(), rtl = getComputedStyle(list).direction === "rtl";
      const map = {ArrowDown: c, ArrowUp: -c, Home: "home", End: "end", PageDown: 8, PageUp: -8, ArrowLeft: short ? (rtl ? 1 : -1) : 0, ArrowRight: short ? (rtl ? -1 : 1) : 0};
      if (e.key in map && map[e.key]) { e.preventDefault(); if (e.key === "ArrowUp" && q && visible().indexOf(a) < c) q.focus(); else move(a, map[e.key]); }
      else if (q && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { q.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    open = {layer, btn, onKey, pop: wide};

    layer.querySelector(".pk-scrim").addEventListener("click", () => close());
    layer.querySelector(".pk-x").addEventListener("click", () => close());
    list.addEventListener("click", e => { const o = e.target.closest(".pk-opt"); if (!o || o.getAttribute("aria-disabled") === "true") return; choose(sel, +o.dataset.i); });
    if (q) q.addEventListener("input", () => {
      const w = norm(q.value); let n = 0;
      items.forEach(x => { const ok = !w || x.dataset.q.includes(w); x.hidden = !ok; if (ok) n++; });
      heads.forEach(h => { h.hidden = !items.some(x => !x.hidden && x.dataset.g === h.dataset.gh); });
      layer.querySelector(".pk-none").hidden = n > 0; body.scrollTop = 0;
      const v = visible(); items.forEach(x => { x.tabIndex = -1; }); if (v[0]) v[0].tabIndex = 0;
    });

    // Drag the top of the sheet down to close it
    if (!wide) {
      let y0 = null, dy = 0;
      const grip = [layer.querySelector(".pk-grab"), layer.querySelector(".pk-head")];
      grip.forEach(g => {
        g.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; dy = 0; panel.style.transition = "none"; }, {passive: true});
        g.addEventListener("touchmove", e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); panel.style.transform = `translateY(${dy}px)`; }, {passive: true});
        g.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; panel.style.transition = "transform .18s ease-out";
          if (dy > 90) { panel.style.transform = "translateY(100%)"; setTimeout(() => close(), 160); } else panel.style.transform = ""; });
      });
    }
  }

  // Android back button closes the picker first
  const prevBack = window.__back;
  window.__back = () => { if (open) { close(); return true; } return prevBack ? prevBack() : false; };
  window.pickerClose = close;
})();
