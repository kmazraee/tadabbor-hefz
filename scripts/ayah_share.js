// ---------- verse share menu: hold a finger on a verse in the mushaf ----------
// A long press (or a right click on a computer) on a verse opens a small menu beside it:
// copy the text, share the text with its translation, share a picture of the verse, share its recitation.
// The picture is drawn on a canvas with the mushaf's own Uthman Taha (QCF4) glyphs, so the Quran text looks
// exactly as it does on the page. It can carry the translation, the verse's tadabbur or a note.
// Inlined by build_web.py at /*AYAHSHARE*/; wireAyahShare(box) is called from wireMushaf().
const AYS_PAL = [
  ["lapis", "لاجوردی", "#0B5E9C", "#FFFFFF", "#FFFFFF"],
  ["green", "سبز تدبر", "#1B5E43", "#F8F4E9", "#D9B66A"],
  ["night", "شب", "#101614", "#EEE7D6", "#C9A24A"],
  ["paper", "کاغذی", "#F6EEDB", "#3A2E1F", "#9A6516"],
  ["white", "سفید", "#FFFFFF", "#17261E", "#1B5E43"],
  ["maroon", "عنابی", "#6E2433", "#FBEFF1", "#E6C07B"],
];
const AYS_TPL = [["tazhib", "تذهیب"], ["katibe", "کتیبه"], ["sade", "ساده"]];
const AYS_SIZE = [["post", "۴:۵", 1350], ["square", "مربع", 1080], ["story", "استوری", 1920]];
const AYS_MODE = [["ayah", "فقط آیه"], ["trans", "با ترجمه"], ["tad", "با تدبر"], ["note", "با نکته"]];
const AYS_CHEV = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const AYS_SVG = {
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h2"/></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/></svg>`,
  image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M3.5 18l5.5-5.5 4 4 3-3 4.5 4.5"/></svg>`,
  audio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 12v4M11.5 10.5v7M14 13v2"/></svg>`,
};

// ---- what can go on the card ----
// Tadabbur: the siyaq's message (from the institute's slides) and the step of the siyaq that holds this verse;
// the reader's own siyaq title when the institute has none.
function aysTad(sn, ay) {
  const s = S[sn], q = siyaqOf(sn, ay); if (!q) return "";
  const out = [], t = q.title || ((st.notes[key(sn, q.n)] || {}).title || "").trim();
  if (t) out.push(t);
  let stp = (q.steps || []).find(x => x.s <= ay && ay <= x.e && x.t);
  if (!stp && s.deck) stp = (s.deck.flow || []).filter(x => x.s && x.s <= ay && ay <= x.e && x.t).sort((a, b) => (a.e - a.s) - (b.e - b.s))[0];
  if (stp && stp.t && stp.t.trim() !== t) out.push(stp.t.trim());
  return out.join("\n");
}
// A note: the reader's own note on this verse; otherwise the siyaq's summary from the institute
function aysNote(sn, ay) {
  const mine = vnoteOf(key(sn, ay)).trim(); if (mine) return mine;
  const q = siyaqOf(sn, ay); return q && (q.sum || []).length ? q.sum.join("\n") : "";
}
const aysRef = (sn, ay) => `سوره ${S[sn].name} · آیه ${FA(ay)}`;
const aysPlain = (sn, ay) => vplain(sn, ay) || vtext(sn, ay);

// ---- copy and share text ----
function aysCopy(sn, ay) {
  const ar = aysPlain(sn, ay), text = `﴿${ar}﴾\n(سوره ${S[sn].name}، آیه ${FA(ay)})`;
  const ok = () => toast("متن آیه کپی شد");
  if (window.Android && Android.copyText) { try { Android.copyText(text); ok(); return; } catch (e) {} }
  const old = () => { try { const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0;top:0"; document.body.appendChild(t); t.select(); const r = document.execCommand("copy"); t.remove(); r ? ok() : toast("کپی در این دستگاه ممکن نشد"); } catch (e) { toast("کپی در این دستگاه ممکن نشد"); } };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, old); else old();
}

// ---- share the recitation of one verse (the reciter chosen in the app) ----
async function aysAudio(sn, ay) {
  const r = cfg.reciter, name = `quran-${P3(sn)}${P3(ay)}-${r}.mp3`, url = remoteAudio(r, sn, ay);
  const cap = `${aysRef(sn, ay)} · قاری: ${reciterName(r)}\nاز برنامه «حفظ تدبری»`;
  if (window.Android && Android.shareAudio) { Android.shareAudio(url, localAudio(r, sn, ay), name, cap); return; }
  toast("در حال آماده کردن صوت آیه…");
  let blob = null;
  try { const res = await fetch(url, {mode: "cors"}); if (res.ok) blob = await res.blob(); } catch (e) {}
  if (blob) {
    const file = new File([blob], name, {type: "audio/mpeg"});
    try { if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], text: cap}); return; } }
    catch (e) { if (e && e.name === "AbortError") return; }
    aysDownload(blob, name); toast("فایل صوت آیه ذخیره شد"); return;
  }
  // the recitation site does not let a web page read the file: open it so the browser can save or share it
  const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  toast("فایل صوت آیه در برگه تازه باز شد؛ از منوی مرورگر آن را ذخیره کنید", 4200);
}
function aysDownload(blob, name) {
  const a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}

// ---- the menu beside the verse ----
let aysMenuVk = null;
function closeAyMenu() {
  const m = document.getElementById("ays-menu"); if (!m) return false;
  m.remove(); aysMenuVk = null;
  document.querySelectorAll("#mushaf-page .ays-hold").forEach(e => e.classList.remove("ays-hold", "sel")); hlBands();
  if (selVk) markSel(selVk);
  return true;
}
function openAyMenu(vk) {
  closeAyMenu();
  const els = [...document.querySelectorAll(`#mushaf-page [data-vk="${vk}"]`)]; if (!els.length) return;
  const [sn, ay] = parseVk(vk); aysMenuVk = vk;
  // the held verse is marked like a selection; the reciting highlight (.playing) is left alone
  document.querySelectorAll("#mushaf-page .sel").forEach(e => e.classList.remove("sel"));
  els.forEach(e => e.classList.add("sel", "ays-hold")); hlBands();
  const rs = els.map(e => e.getBoundingClientRect()), top = Math.min(...rs.map(r => r.top)), bot = Math.max(...rs.map(r => r.bottom));
  const lineMid = rr => rr.reduce((a, r) => a + (r.left + r.right) / 2, 0) / rr.length;
  const m = document.createElement("div"); m.id = "ays-menu";
  m.innerHTML = `<div class="ays-veil" data-ays-x></div><div class="ays-pop" role="menu" aria-label="${esc(aysRef(sn, ay))}">
    <div class="ays-head small">${esc(aysRef(sn, ay))}</div>
    <div class="ays-grid">
      <button role="menuitem" data-ays="share">${AYS_SVG.share}<span>اشتراک متن<br>و ترجمه</span></button>
      <button role="menuitem" data-ays="copy">${AYS_SVG.copy}<span>کپی متن</span></button>
      <button role="menuitem" data-ays="audio">${AYS_SVG.audio}<span>اشتراک صوت</span></button>
      <button role="menuitem" data-ays="image">${AYS_SVG.image}<span>اشتراک تصویر</span></button>
    </div><i class="ays-tip"></i></div>`;
  document.body.appendChild(m);
  // worked out in screen pixels, then set in the CSS pixels of <body> (zoomed by «اندازه متن برنامه»)
  const z = zf(), pop = m.querySelector(".ays-pop"), tip = m.querySelector(".ays-tip");
  pop.style.width = Math.min(300, (innerWidth - 20) / z) + "px";
  const pw = pop.offsetWidth * z, ph = pop.offsetHeight * z;
  const vw = innerWidth, vh = innerHeight, below = bot + 12 + ph < vh - 8 || top - 12 - ph < 8;
  // the menu points at the verse's last line when it opens below it, at its first line when above
  const cx = lineMid(below ? rs.filter(r => r.bottom >= bot - 4) : rs.filter(r => r.top <= top + 4));
  const left = Math.max(10, Math.min(vw - pw - 10, cx - pw / 2));
  let y = below ? bot + 12 : top - 12 - ph; y = Math.max(8, Math.min(vh - ph - 8, y));
  pop.style.left = left / z + "px"; pop.style.top = y / z + "px";
  tip.classList.add(below ? "up" : "down"); tip.style.left = Math.max(18, Math.min(pw - 18, cx - left)) / z + "px";
  // the finger that opened the menu is still down: the click or context menu its lifting makes must not close it
  const t0 = Date.now(), veil = m.querySelector("[data-ays-x]");
  veil.addEventListener("click", () => { if (Date.now() - t0 > 450) closeAyMenu(); });
  veil.addEventListener("contextmenu", e => { e.preventDefault(); if (Date.now() - t0 > 450) closeAyMenu(); });
  m.querySelectorAll("[data-ays]").forEach(b => b.addEventListener("click", () => {
    if (Date.now() - t0 < 300) return;
    const k = b.dataset.ays; closeAyMenu();
    if (k === "copy") aysCopy(sn, ay);
    else if (k === "share") shareVerse(sn, ay);
    else if (k === "audio") aysAudio(sn, ay);
    else openAyShare(sn, ay);
  }));
  try { pop.querySelector("button").focus({preventScroll: true}); } catch (e) {}
}
addEventListener("keydown", e => { if (e.key === "Escape" && closeAyMenu()) e.stopPropagation(); }, true);
addEventListener("resize", () => closeAyMenu());
{ const ob = window.__back; window.__back = () => closeAyMenu() || (ob ? ob() : false); }

// Long press on a verse. A tap still opens the word bar, a swipe still turns the page, scrolling cancels the press.
let aysCancel = () => {};
addEventListener("scroll", () => aysCancel(), {passive: true, capture: true});
function wireAyahShare(box) {
  let t = null, x0 = 0, y0 = 0;
  const cancel = aysCancel = () => { clearTimeout(t); t = null; };
  box.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const w = e.target.closest("[data-vk]"); if (!w) return;
    x0 = e.clientX; y0 = e.clientY; cancel();
    t = setTimeout(() => {
      t = null; box.dataset.lp = "1"; setTimeout(() => { delete box.dataset.lp; }, 700);
      try { navigator.vibrate && navigator.vibrate(18); } catch (er) {}
      openAyMenu(w.dataset.vk);
    }, 520);
  });
  box.addEventListener("pointermove", e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancel(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => box.addEventListener(ev, cancel));
  box.addEventListener("contextmenu", e => {
    const w = e.target.closest("[data-vk]"); e.preventDefault(); if (!w) return;
    if (aysMenuVk !== w.dataset.vk) { cancel(); box.dataset.lp = "1"; setTimeout(() => { delete box.dataset.lp; }, 700); openAyMenu(w.dataset.vk); }
  });
}

// ---------- the picture of a verse ----------
const ays = {sn: 1, ay: 1, text: {}, busy: 0};
const aysCfg = () => Object.assign({tpl: "tazhib", col: "lapis", size: "post", mode: "trans", tr2: false, brand: true}, cfg.ayShare || {});
function aysSet(k, v) { cfg.ayShare = Object.assign(aysCfg(), {[k]: v}); saveCfg(); }
function aysAvail(sn, ay) { return {ayah: true, trans: cfg.trans !== "none", tad: !!aysTad(sn, ay), note: !!aysNote(sn, ay)}; }
function aysMode(sn, ay) { const c = aysCfg(), av = aysAvail(sn, ay); return av[c.mode] ? c.mode : av.trans ? "trans" : "ayah"; }
const aysExtra = (sn, ay, mode) => { const k = mode + ":" + key(sn, ay); return k in ays.text ? ays.text[k] : (mode === "tad" ? aysTad(sn, ay) : aysNote(sn, ay)); };

function openAyShare(sn, ay) {
  ays.sn = sn; ays.ay = ay;
  lastDraw = () => openAyShare(ays.sn, ays.ay);
  const c = aysCfg(), av = aysAvail(sn, ay), mode = aysMode(sn, ay), extra = mode === "tad" || mode === "note";
  const why = {trans: "ترجمه در تنظیمات خاموش است", tad: "برای این آیه تدبری ثبت نشده است", note: "برای این آیه نکته یا یادداشتی نیست"};
  const chips = (list, cur, attr, dis = {}) => list.map(([id, l]) => `<button class="ays-chip" data-${attr}="${id}" aria-pressed="${cur === id}"${dis[id] ? ` disabled title="${esc(dis[id])}"` : ""}>${l}</button>`).join("");
  const dis = Object.fromEntries(Object.keys(why).filter(k => !av[k]).map(k => [k, why[k]]));
  const prev = prevV(sn, ay), next = nextV(sn, ay);
  const box = sheet(`<div class="sheet ays-sheet" role="dialog" aria-modal="true" aria-label="اشتراک‌گذاری تصویر آیه">
    <header><button class="icon-btn btn-ghost" data-close aria-label="بستن">✕</button><h2>اشتراک‌گذاری تصویر آیه</h2></header>
    <div class="body">
      <div class="ays-prev"><canvas id="ays-cv" role="img" aria-label="پیش‌نمایش تصویر ${esc(aysRef(sn, ay))}"></canvas></div>
      <div class="ays-nav"><button class="icon-btn btn-ghost" id="ays-p" aria-label="آیه قبل"${prev ? "" : " disabled"}>${AYS_CHEV("M9 6l6 6-6 6")}</button><b>${esc(S[sn].name)}: ${FA(ay)}</b><button class="icon-btn btn-ghost" id="ays-n" aria-label="آیه بعد"${next ? "" : " disabled"}>${AYS_CHEV("M15 6l-6 6 6 6")}</button></div>
      <div class="ays-row"><span class="small muted">محتوا</span><div class="ays-chips">${chips(AYS_MODE, mode, "aysm", dis)}</div></div>
      ${Object.keys(dis).length ? `<p class="small muted ays-why">${Object.keys(dis).map(k => why[k]).join("؛ ")}.</p>` : ""}
      ${extra ? `<div class="field ays-edit"><label class="small" for="ays-tx">${mode === "tad" ? "متن تدبر" : "متن نکته"} (می‌توانید ویرایش کنید)</label><textarea id="ays-tx" rows="3">${esc(aysExtra(sn, ay, mode))}</textarea>
        ${av.trans ? `<label class="ays-check small"><input type="checkbox" id="ays-tr2"${c.tr2 ? " checked" : ""}> ترجمه آیه هم بیاید</label>` : ""}</div>` : ""}
      <div class="ays-row"><span class="small muted">قالب</span><div class="ays-chips">${chips(AYS_TPL, c.tpl, "ayst")}</div></div>
      <div class="ays-row"><span class="small muted">رنگ</span><div class="ays-chips">${AYS_PAL.map(([id, l, bg, ink, orn]) => `<button class="ays-dot" data-aysc="${id}" aria-pressed="${c.col === id}" aria-label="${l}" title="${l}" style="--bg:${bg};--orn:${orn}"></button>`).join("")}</div></div>
      <div class="ays-row"><span class="small muted">اندازه</span><div class="ays-chips">${chips(AYS_SIZE, c.size, "aysz")}</div></div>
      <label class="ays-check small"><input type="checkbox" id="ays-brand"${c.brand ? " checked" : ""}> لوگو و نام برنامه پایین تصویر</label>
      <div class="ays-acts"><button class="btn-main" id="ays-go">${AYS_SVG.share}<span>اشتراک‌گذاری</span></button>${IS_APP ? "" : `<button id="ays-dl">ذخیره تصویر</button>`}</div>
    </div></div>`);
  const on = (sel, f) => box.querySelectorAll(sel).forEach(b => b.addEventListener("click", () => f(b)));
  on("[data-aysm]", b => { aysSet("mode", b.dataset.aysm); openAyShare(sn, ay); });
  on("[data-ayst]", b => { aysSet("tpl", b.dataset.ayst); openAyShare(sn, ay); });
  on("[data-aysc]", b => { aysSet("col", b.dataset.aysc); openAyShare(sn, ay); });
  on("[data-aysz]", b => { aysSet("size", b.dataset.aysz); openAyShare(sn, ay); });
  const go = v => { if (v) openAyShare(...v); };
  box.querySelector("#ays-p").addEventListener("click", () => go(prev));
  box.querySelector("#ays-n").addEventListener("click", () => go(next));
  const tx = box.querySelector("#ays-tx");
  if (tx) tx.addEventListener("input", () => { ays.text[mode + ":" + key(sn, ay)] = tx.value; clearTimeout(ays.tt); ays.tt = setTimeout(aysPaint, 250); });
  const tr2 = box.querySelector("#ays-tr2"); if (tr2) tr2.addEventListener("change", () => { aysSet("tr2", tr2.checked); aysPaint(); });
  box.querySelector("#ays-brand").addEventListener("change", e => { aysSet("brand", e.target.checked); aysPaint(); });
  box.querySelector("#ays-go").addEventListener("click", () => aysExport(true));
  const dl = box.querySelector("#ays-dl"); if (dl) dl.addEventListener("click", () => aysExport(false));
  aysPaint();
}

// The verse's words as the mushaf draws them: one QCF glyph (with its page font) per word, then the end marker
async function aysWords(sn, ay) {
  const vk = key(sn, ay), s = S[sn], pages = [...new Set([s.vp[ay - 1], ...((s.split || {})[ay] || [])])].sort((a, b) => a - b);
  const pgs = [];
  for (const p of pages) {
    let pg = getPage(p);
    for (let i = 0; !pg && i < 40; i++) { try { await PAGE_LOADING[p]; } catch (e) {} await new Promise(r => setTimeout(r, 150)); pg = getPage(p); }
    if (pg) pgs.push(pg);
  }
  const ws = pgs.flatMap(pg => pg.lines.flat().filter(w => (w[0] === "w" || w[0] === "e") && w[3] === vk));
  const fonts = [...new Set(ws.map(w => w[2]))];
  let qcf = cfg.qfont === "qcf" && ws.length && ensureFonts(fonts);
  for (let i = 0; cfg.qfont === "qcf" && ws.length && !qcf && i < 50 && !fonts.some(f => fontState[f] === "fail"); i++) { await new Promise(r => setTimeout(r, 150)); qcf = ensureFonts(fonts); }
  if (qcf) return ws.map(w => ({t: w[1], f: `'${w[2]}'`, q: 1}));
  // another mushaf font chosen in the settings (or the QCF fonts could not be had): its text, in that font
  const ff = getComputedStyle(document.documentElement).getPropertyValue("--f-q").trim() || "serif";
  const words = ws.length ? ws.filter(w => w[0] === "w").map(w => w[4]) : aysPlain(sn, ay).split(/\s+/).filter(Boolean);
  return words.map(t => ({t, f: ff})).concat([{t: `﴿${AR(ay)}﴾`, f: ff}]);
}

function aysWrapFa(ctx, text, maxW) {
  const out = [];
  String(text).split(/\n+/).forEach(par => {
    let line = "";
    par.trim().split(/\s+/).filter(Boolean).forEach(w => { const t = line ? line + " " + w : w; if (line && ctx.measureText(t).width > maxW) { out.push(line); line = w; } else line = t; });
    if (line) out.push(line);
  });
  return out;
}
function aysWrapAr(ctx, words, size, maxW) {
  const gap = size * 0.22, lines = []; let cur = [], w = 0;
  words.forEach(x => { ctx.font = `${size}px ${x.f}`; const ww = ctx.measureText(x.t).width; if (cur.length && w + gap + ww > maxW) { lines.push({ws: cur, w}); cur = []; w = 0; } w += (cur.length ? gap : 0) + ww; cur.push({...x, w: ww}); });
  if (cur.length) lines.push({ws: cur, w});
  return {lines, gap};
}
// An eight-pointed star (two squares), the ornament of the cards
function aysStar(ctx, x, y, r, fill) {
  ctx.save(); ctx.translate(x, y); ctx.beginPath();
  for (let i = 0; i < 16; i++) { const a = Math.PI / 8 * i - Math.PI / 2, rr = i % 2 ? r * 0.62 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); fill ? ctx.fill() : ctx.stroke(); ctx.restore();
}
function aysCorner(ctx, s) {
  // a scroll that curls into the corner, with two leaves running along the edges
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2.6, r = 34 * s * (1 - i / 75); ctx.lineTo(62 * s + Math.cos(a + 3.9) * r, 62 * s + Math.sin(a + 3.9) * r); }
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14 * s, 150 * s); ctx.bezierCurveTo(10 * s, 70 * s, 70 * s, 10 * s, 150 * s, 14 * s); ctx.stroke();
  ctx.beginPath(); ctx.arc(62 * s, 62 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
  [[120, 34, -0.5], [34, 120, 2.07]].forEach(([x, y, a]) => { ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, 22 * s, 7 * s, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
  [[178, 14], [14, 178]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * s, y * s, 4 * s, 0, Math.PI * 2); ctx.fill(); });
}
function aysFrame(ctx, W, H, tpl, pal) {
  const [, , bg, ink, orn] = pal;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = orn; ctx.fillStyle = orn; ctx.lineWidth = 3;
  if (tpl === "tazhib") {
    const m = 56, cs = 1.15;
    ctx.beginPath();
    ctx.moveTo(m + 220, m); ctx.lineTo(W - m - 220, m); ctx.moveTo(m + 220, H - m); ctx.lineTo(W - m - 220, H - m);
    ctx.moveTo(m, m + 220); ctx.lineTo(m, H - m - 220); ctx.moveTo(W - m, m + 220); ctx.lineTo(W - m, H - m - 220); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(m + 26, m + 300); ctx.lineTo(m + 26, H - m - 300); ctx.moveTo(W - m - 26, m + 300); ctx.lineTo(W - m - 26, H - m - 300); ctx.stroke();
    ctx.lineWidth = 3;
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => { ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); aysCorner(ctx, cs); ctx.restore(); });
    aysStar(ctx, W / 2, m, 14, true); aysStar(ctx, W / 2, H - m, 14, true);
  } else if (tpl === "katibe") {
    const b = 120;
    ctx.save(); ctx.globalAlpha = 0.14; ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.restore();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, b); ctx.lineTo(W, b); ctx.moveTo(0, H - b); ctx.lineTo(W, H - b); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, b - 12); ctx.lineTo(W, b - 12); ctx.moveTo(0, H - b + 12); ctx.lineTo(W, H - b + 12); ctx.stroke();
    ctx.lineWidth = 2.5;
    for (let x = 60; x < W; x += 120) { aysStar(ctx, x, b / 2 - 6, 26, false); aysStar(ctx, x, H - b / 2 + 6, 26, false); aysStar(ctx, x + 60, b / 2 - 6, 6, true); aysStar(ctx, x + 60, H - b / 2 + 6, 6, true); }
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(44, b + 30); ctx.lineTo(44, H - b - 30); ctx.moveTo(W - 44, b + 30); ctx.lineTo(W - 44, H - b - 30); ctx.stroke();
  } else {
    ctx.save(); ctx.globalAlpha = 0.06; ctx.lineWidth = 6;
    for (let r = 520; r > 60; r -= 90) aysStar(ctx, W - 120, 150, r, false);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
    const m = 40, rr = 36; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(m, m, W - 2 * m, H - 2 * m, rr) : ctx.rect(m, m, W - 2 * m, H - 2 * m); ctx.stroke(); ctx.restore();
  }
  return {ink, orn};
}
// the app's logo as an image for the canvas, made once from LOGO_SVG (inline, so it works offline and never taints the canvas)
let AYS_LOGO = null;
function aysLogo() {
  if (!AYS_LOGO) AYS_LOGO = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(LOGO_SVG); });
  return AYS_LOGO;
}
// logo, and «حفظ تدبری» under it, centred; by is the bottom of the block
const AYS_BRAND_H = 118;
function aysBrand(ctx, W, by, logo, ink, orn, FU) {
  const ls = 64, ly = by - AYS_BRAND_H + 4;
  if (logo) {
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.22)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 2;
    ctx.drawImage(logo, W / 2 - ls / 2, ly, ls, ls); ctx.restore();
    // a thin ring in the card's ornament colour keeps the tile apart from a dark card
    ctx.save(); ctx.strokeStyle = orn; ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(W / 2 - ls / 2 - 1, ly - 1, ls + 2, ls + 2, ls * 0.22 + 1) : ctx.rect(W / 2 - ls / 2 - 1, ly - 1, ls + 2, ls + 2); ctx.stroke(); ctx.restore();
  }
  ctx.save(); ctx.textAlign = "center"; ctx.fillStyle = ink; ctx.globalAlpha = 0.9; ctx.font = `700 30px ${FU}`;
  ctx.fillText("حفظ تدبری", W / 2, by - 20); ctx.restore();
}
function aysDivider(ctx, cx, y, orn) {
  ctx.save(); ctx.strokeStyle = orn; ctx.fillStyle = orn; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.moveTo(cx - 150, y); ctx.lineTo(cx - 26, y); ctx.moveTo(cx + 26, y); ctx.lineTo(cx + 150, y); ctx.stroke();
  aysStar(ctx, cx, y, 13, true); ctx.restore();
}

async function aysDraw(cv, sn, ay) {
  const c = aysCfg(), mode = aysMode(sn, ay), pal = AYS_PAL.find(x => x[0] === c.col) || AYS_PAL[0], tpl = c.tpl;
  const W = 1080, H0 = (AYS_SIZE.find(x => x[0] === c.size) || AYS_SIZE[0])[2];
  const words = await aysWords(sn, ay);
  if (cfg.trans !== "none" && trans(sn, ay) === "" && TR_LOADING[cfg.trans]) { try { await TR_LOADING[cfg.trans]; } catch (e) {} }
  const tr = (mode === "trans" || ((mode === "tad" || mode === "note") && c.tr2)) ? (trans(sn, ay) || "") : "";
  const ex = mode === "tad" || mode === "note" ? aysExtra(sn, ay, mode).trim() : "";
  const FU = "Vazirmatn, Tahoma, sans-serif";
  try { await Promise.all(["400", "500", "700"].map(w => document.fonts.load(`${w} 32px Vazirmatn`, "حفظ تدبری آیه"))); } catch (e) {}
  const logo = c.brand ? await aysLogo() : null;
  const ctx = cv.getContext("2d"); ctx.direction = "rtl"; ctx.textBaseline = "middle";
  const inset = tpl === "katibe" ? 92 : 118, maxW = W - inset * 2;
  // the bottom of the text area: inside the frame, above the reference and the app's name
  const edge = tpl === "katibe" ? 150 : 104, topM = tpl === "katibe" ? 170 : 150;
  const footH = () => edge + 56 + (tr && !ex ? 36 : 0) + (c.brand ? AYS_BRAND_H + 10 : 0), foot = footH() + 20;
  // shrink the type until everything fits the card; a very long verse makes the card taller instead
  let az = words.length > 40 ? 58 : 72, fz = 38, H = H0, lay;
  const layout = () => {
    const ar = aysWrapAr(ctx, words, az, maxW), alh = az * 1.85;
    ctx.font = `400 ${fz}px ${FU}`; const trl = tr ? aysWrapFa(ctx, tr, maxW - 20) : [];
    ctx.font = `400 ${fz}px ${FU}`; const exl = ex ? aysWrapFa(ctx, ex, maxW - 20) : [];
    const flh = fz * 1.75, gap = 56;
    const h = ar.lines.length * alh + (trl.length ? gap + trl.length * flh : 0) + (exl.length ? gap + 44 + exl.length * flh : 0) + ((trl.length && exl.length) ? 30 : 0);
    return {ar, alh, trl, exl, flh, gap, h};
  };
  for (let i = 0; i < 40; i++) { lay = layout(); if (lay.h <= H - topM - foot) break; az = Math.max(30, az * 0.94); fz = Math.max(25, fz * 0.96); if (az === 30 && fz === 25) break; }
  if (lay.h > H - topM - foot) H = Math.ceil(lay.h + topM + foot);
  cv.width = W; cv.height = H;
  ctx.direction = "rtl"; ctx.textBaseline = "middle";
  const {ink, orn} = aysFrame(ctx, W, H, tpl, pal);
  let y = topM + Math.max(0, (H - topM - foot - lay.h) / 2);
  ctx.fillStyle = ink;
  lay.ar.lines.forEach(ln => {
    let x = W / 2 + ln.w / 2; const yy = y + lay.alh / 2;
    ln.ws.forEach(w => { ctx.font = `${az}px ${w.f}`; ctx.textAlign = "right"; ctx.fillText(w.t, x, yy); x -= w.w + lay.ar.gap; });
    y += lay.alh;
  });
  const faBlock = (lines, alpha) => { ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = alpha; ctx.font = `400 ${fz}px ${FU}`; ctx.textAlign = "center"; lines.forEach(l => { ctx.fillText(l, W / 2, y + lay.flh / 2); y += lay.flh; }); ctx.restore(); };
  if (lay.trl.length) { aysDivider(ctx, W / 2, y + lay.gap / 2, orn); y += lay.gap; faBlock(lay.trl, 0.95); }
  if (lay.exl.length) {
    y += lay.trl.length ? 30 : 0;
    aysDivider(ctx, W / 2, y + lay.gap / 2, orn); y += lay.gap;
    ctx.save(); ctx.fillStyle = orn; ctx.font = `700 ${Math.round(fz * 0.8)}px ${FU}`; ctx.textAlign = "center";
    ctx.fillText(mode === "tad" ? "تدبر" : "نکته", W / 2, y + 22); ctx.restore(); y += 44;
    faBlock(lay.exl, 0.92);
  }
  // the reference, and the app's name, from the bottom of the frame upwards
  ctx.save(); ctx.textAlign = "center"; ctx.fillStyle = ink;
  let by = H - edge;
  if (c.brand) { aysBrand(ctx, W, by, logo, ink, orn, FU); by -= AYS_BRAND_H + 10; }
  if (tr && !ex) { ctx.save(); ctx.globalAlpha = 0.6; ctx.font = `400 22px ${FU}`; ctx.fillText(`ترجمه: ${transName()}`, W / 2, by - 14); ctx.restore(); by -= 36; }
  ctx.font = `700 36px ${FU}`; ctx.fillText(`${S[sn].name} - ${FA(ay)}`, W / 2, by - 24);
  ctx.restore();
  return {mode, tr};
}
async function aysPaint() {
  const cv = document.getElementById("ays-cv"); if (!cv) return;
  const n = ++ays.busy, off = document.createElement("canvas");
  await aysDraw(off, ays.sn, ays.ay);
  if (n !== ays.busy || !document.getElementById("ays-cv")) return;
  cv.width = off.width; cv.height = off.height; cv.getContext("2d").drawImage(off, 0, 0);
}
async function aysExport(share) {
  const cv = document.createElement("canvas"), {sn, ay} = ays;
  await aysDraw(cv, sn, ay);
  const name = `ayah-${P3(sn)}${P3(ay)}.png`, cap = `${aysRef(sn, ay)}\nاز برنامه «حفظ تدبری»`;
  if (window.Android && Android.shareImage) { Android.shareImage(name, cv.toDataURL("image/png").split(",")[1], cap); return; }
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  if (!blob) { toast("ساخت تصویر ممکن نشد"); return; }
  if (share) {
    const file = new File([blob], name, {type: "image/png"});
    try { if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], text: cap}); return; } }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  aysDownload(blob, name); toast(share ? "اشتراک فایل در این مرورگر ممکن نیست؛ تصویر دانلود شد" : "تصویر آیه ذخیره شد", 3200);
}

{ const css = document.createElement("style"); css.textContent = `
#mushaf-page .mpage{-webkit-touch-callout:none}
#ays-menu{position:fixed;inset:0;z-index:60}
#ays-menu .ays-veil{position:absolute;inset:0}
.ays-pop{position:absolute;width:min(300px,calc(100vw - 20px));background:var(--surface);color:var(--ink);border-radius:20px;box-shadow:0 10px 34px rgba(0,0,0,.28),0 0 0 1px color-mix(in srgb,var(--ink) 8%,transparent);padding:8px 8px 10px;animation:ays-in .14s ease-out;font-family:var(--f-ui)}
@keyframes ays-in{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
.ays-head{text-align:center;color:var(--muted);padding:2px 0 4px}
.ays-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px}
.ays-grid button{display:flex;flex-direction:column;align-items:center;gap:6px;background:none;border:none;border-radius:14px;padding:12px 6px;color:var(--ink);font:inherit;font-size:14px;line-height:1.5;min-height:86px;cursor:pointer;box-shadow:none}
.ays-grid button:active,.ays-grid button:hover,.ays-grid button:focus-visible{background:color-mix(in srgb,var(--gold) 14%,transparent)}
.ays-grid svg{width:30px;height:30px;color:var(--gold)}
.ays-tip{position:absolute;width:16px;height:16px;background:var(--surface);transform:translateX(-50%) rotate(45deg);border-radius:3px}
.ays-tip.up{top:-7px}.ays-tip.down{bottom:-7px}
.ays-sheet .ays-prev{display:flex;justify-content:center;padding:4px 0 2px}
.ays-sheet canvas{display:block;width:auto;max-width:100%;max-height:min(56vh,560px);border-radius:16px;box-shadow:0 6px 24px rgba(0,0,0,.22);background:var(--line)}
.ays-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0 2px}
.ays-nav .icon-btn{display:grid;place-items:center}
.ays-row{display:flex;align-items:center;gap:10px;margin:10px 0}
.ays-row>.small{min-width:44px}
.ays-chips{display:flex;flex-wrap:wrap;gap:6px;flex:1}
.ays-chip{border-radius:999px;padding:6px 12px;font-size:13.5px;min-height:34px}
.ays-chip[aria-pressed="true"]{background:var(--lapis);color:var(--on-lapis);border-color:var(--lapis)}
.ays-chip:disabled{opacity:.4}
.ays-dot{width:34px;height:34px;min-height:0;border-radius:50%;padding:0;background:var(--bg);border:3px solid var(--orn);box-shadow:0 0 0 1px var(--line)}
.ays-dot[aria-pressed="true"]{box-shadow:0 0 0 3px var(--surface),0 0 0 5px var(--lapis)}
.ays-why{margin:-4px 0 6px}
.ays-edit textarea{width:100%;box-sizing:border-box;font:inherit;font-size:14px;line-height:1.8;border-radius:12px;padding:10px;background:var(--surface);color:var(--ink);border:1px solid var(--line)}
.ays-check{display:flex;align-items:center;gap:8px;margin:8px 0}
.ays-acts{display:flex;gap:8px;margin:14px 0 6px}
.ays-acts button{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;font-size:16px}
.ays-acts svg{width:22px;height:22px}
`; document.head.appendChild(css); }
