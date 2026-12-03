// ---------- simple mode: a calm start for newcomers (one big button, three plain choices); full mode keeps everything ----------
// cfg.simple: true = simple home, 4 tabs, fewer tools per screen. New users start in it; people who already used the app stay in full mode.
// cfg.goal: what the person chose in the first-run intro: "read" | "listen" | "hefz"
if (cfg.simple === undefined) { cfg.simple = !cfg.seenIntro && !Object.keys(st.items).length && !Object.keys(st.notes).length; saveCfg(); }
const SM_GOALS = {
  read:   {ic: "📖", t: "قرآن بخوانم", d: "صفحه‌های مصحف را ورق بزنید و بخوانید"},
  listen: {ic: "🎧", t: "قرآن گوش بدهم", d: "قاری می‌خواند و آیه‌ها روی صفحه رنگی می‌شوند"},
  hefz:   {ic: "🌱", t: "قرآن حفظ کنم", d: "هر روز چند آیه، قدم‌به‌قدم و با مرور"}
};
function simpleSync() {
  document.documentElement.classList.toggle("simple", !!cfg.simple);
  const b = document.querySelector('.tabs button[data-tab="path"]');
  if (b) { const tn = [...b.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); if (tn) tn.textContent = cfg.simple ? "حفظ" : "مسیر"; }
}
function setSimple(on, quiet) {
  cfg.simple = !!on; saveCfg(); simpleSync();
  if (!quiet) toast(on ? "حالت ساده روشن شد" : "همه امکانات روشن شد. برای برگشت به حالت ساده: تنظیمات");
  if (!on && tab === "home") window.scrollTo(0, 0);
  render();
}
// Where each choice goes
function smLastPage() { return (st.last && st.last.page) || 1; }
function smGo(goal) {
  if (goal !== cfg.goal) { cfg.goal = goal; saveCfg(); }
  document.getElementById("sheet").innerHTML = "";
  if (goal === "read") { tab = "mushaf"; mushafPage = smLastPage(); render(); window.scrollTo(0, 0); return; }
  if (goal === "listen") {
    const at = mp.cur || firstOnPage(smLastPage());
    tab = "mushaf"; mushafPage = pageOf(at[0], at[1]); render(); window.scrollTo(0, 0); mpStart(at[0], at[1]); return;
  }
  const a = smHefzAction();
  if (a.choose) return smHefzChoice();
  if (a.k) return startSession(a.k, a.mode);
  if (a.level) return openLevel(a.level);
  tab = "path"; render(); window.scrollTo(0, 0);
}
function smHefzAction() {
  const due = siyaqs().filter(x => status(x.k) === "due");
  if (due.length) return {k: due[0].k, mode: "review", t: "مرور امروز", d: `${FA(due.length)} بخش برای مرور آماده است`};
  if (!passed("intro") && !cfg.freePath) return {choose: true, t: "شروع حفظ", d: "از کجا شروع کنید؟ خودتان انتخاب کنید"};
  const nx = nextToLearn();
  if (nx) { const it = st.items[nx.k]; return {k: nx.k, mode: "learn", t: it ? "ادامه حفظ" : "حفظ بخش تازه", d: `سوره ${nx.s.name} · آیات ${FA(nx.q.s)} تا ${FA(nx.q.e)}`}; }
  return {t: "مسیر حفظ", d: "قدم بعدی را ببینید"};
}
function smPrimary() {
  const g = cfg.goal || "read";
  if (g === "hefz") { const a = smHefzAction(); return {t: a.t, d: a.d, ic: SM_GOALS.hefz.ic}; }
  const p = smLastPage(), [sn] = firstOnPage(p), started = !!(st.last && st.last.page);
  if (g === "listen") return {ic: SM_GOALS.listen.ic, t: started || mp.cur ? "ادامه گوش دادن" : "گوش دادن به قرآن", d: `سوره ${S[mp.cur ? mp.cur[0] : sn].name}${mp.cur ? "" : " · صفحه " + FA(p)}`};
  return {ic: SM_GOALS.read.ic, t: started ? "ادامه خواندن" : "شروع خواندن قرآن", d: `صفحه ${FA(p)} · سوره ${S[sn].name}`};
}
function simpleHome(hello, updTop) {
  simpleSync();
  const g = cfg.goal || "read", pr = smPrimary();
  const others = Object.keys(SM_GOALS).filter(k => k !== g);
  return `${hello}${updTop}${qcfCard()}
  <button class="sm-main" data-smgo="${g}"><span class="sm-ic" aria-hidden="true">${pr.ic}</span><span class="sm-tx"><b>${pr.t}</b><span>${esc(pr.d)}</span></span><span class="sm-arrow" aria-hidden="true">‹</span></button>
  <h2 class="sm-h">یا کار دیگری:</h2>
  <div class="sm-list">
    ${others.map(k => `<button class="sm-row" data-smgo="${k}"><span class="sm-ic" aria-hidden="true">${SM_GOALS[k].ic}</span><span class="sm-tx"><b>${SM_GOALS[k].t}</b><span>${SM_GOALS[k].d}</span></span></button>`).join("")}
    <button class="sm-row" data-goto="map"><span class="sm-ic" aria-hidden="true">🔎</span><span class="sm-tx"><b>پیدا کردن یک سوره</b><span>فهرست ۱۱۴ سوره با نام و شماره</span></span></button>
  </div>
  <button class="sm-more" data-smfull>همه امکانات برنامه (تدبر، تمرین، دستیار و…)</button>`;
}
// Memorizing for the first time: the person picks the way in, foundations first or straight to the verses (cfg.freePath)
function smHefzChoice() {
  lastDraw = () => {}; sheet.navDraw = smHefzChoice;
  sheet(`<div class="sheet" role="dialog" aria-modal="true" aria-label="شروع حفظ">
    <header><button class="icon-btn btn-ghost" data-close aria-label="بستن">✕</button><h2>شروع حفظ</h2></header>
    <div class="body"><p class="sm-q">دوست دارید از کجا شروع کنید؟</p>
    <div class="sm-list">
      <button class="sm-row" data-smhefz="direct"><span class="sm-ic" aria-hidden="true">🌱</span><span class="sm-tx"><b>مستقیم حفظ را شروع کنم</b><span>از سوره حمد: اول معنای آیات، بعد شنیدن و حفظ. همه سوره‌ها باز می‌شوند.</span></span></button>
      <button class="sm-row" data-smhefz="intro"><span class="sm-ic" aria-hidden="true">🎬</span><span class="sm-tx"><b>اول با تدبر آشنا شوم</b><span>چند فیلم کوتاه یا کتاب «مبانی تدبر»، بعد حفظ قدم‌به‌قدم</span></span></button>
    </div>
    <p class="small muted">بعداً از تنظیمات (گزینه «مسیر آزاد») قابل تغییر است.</p></div></div>`);
}
ACT["data-smhefz"] = v => {
  document.getElementById("sheet").innerHTML = "";
  if (v === "intro") return openLevel("intro");
  cfg.freePath = true; saveCfg();
  const nx = nextToLearn(); if (nx) startSession(nx.k, "learn"); else { tab = "path"; render(); }
};
// Me page and settings: the switch between the two modes
const simpleCard = () => cfg.simple ? `<section class="card sm-note"><b>حالت ساده روشن است</b><p class="small">فقط خواندن، گوش دادن و حفظ دیده می‌شود. تدبر، تمرین، آزمون و دستیار هوشمند با «همه امکانات» باز می‌شوند.</p><div class="row"><button class="btn-main" data-smfull>همه امکانات</button></div></section>` : "";
const simpleSetting = () => `<section class="card"><h3>نوع نمایش</h3>
  <label class="switch small"><span>حالت ساده<br><span class="muted">صفحه اول یک دکمه بزرگ دارد و فقط خواندن، گوش دادن و حفظ دیده می‌شود. خاموش: همه امکانات.</span></span><input type="checkbox" id="simple-mode" ${cfg.simple ? "checked" : ""}></label></section>`;
document.addEventListener("change", e => { if (e.target && e.target.id === "simple-mode") { cfg.simple = e.target.checked; saveCfg(); simpleSync(); render(); toast(cfg.simple ? "حالت ساده روشن شد" : "همه امکانات روشن شد"); } });
ACT["data-smgo"] = v => smGo(v);
ACT["data-smfull"] = () => setSimple(false);

// First run in simple mode: three big-print steps (welcome, what do you want to do, text size), then straight to that choice
function simpleIntro(i = 0) {
  const box = document.getElementById("intro");
  const dots = `<div class="dots">${[0, 1, 2].map(j => `<i class="${j === i ? "on" : ""}"></i>`).join("")}</div>`;
  const nm = myName();
  let body;
  if (i === 0) body = `<h1>${nm ? "سلام " + esc(nm) + "،" : "سلام،"} خوش آمدید</h1>
    <p>با این برنامه می‌توانید قرآن را <b>بخوانید</b>، <b>بشنوید</b> و کم‌کم <b>حفظ کنید</b>.</p>
    <p>هر وقت گم شدید، دکمه «امروز» پایین صفحه شما را به صفحه اول برمی‌گرداند.</p>
    <div class="row"><button class="sm-big" id="si-next">بعدی</button></div>`;
  else if (i === 1) body = `<h1>امروز می‌خواهید چه کار کنید؟</h1>
    <div class="sm-pick">${Object.entries(SM_GOALS).map(([k, x]) => `<button data-sipick="${k}"><span class="sm-ic" aria-hidden="true">${x.ic}</span><span class="sm-tx"><b>${x.t}</b><span>${x.d}</span></span></button>`).join("")}</div>
    <p class="small">بعداً هم هر کدام را از صفحه اول می‌توانید انتخاب کنید.</p>`;
  else body = `<h1>اندازه نوشته‌ها خوب است؟</h1>
    <p>اگر نوشته‌ها ریز است، بزرگ‌ترش کنید:</p>
    <div class="sm-size">${UISIZES.filter(([v]) => v >= 1).map(([v, l]) => `<button data-sisize="${v}" aria-pressed="${cfg.ui === v}">${l}</button>`).join("")}</div>
    <div class="row"><button class="sm-big" id="si-go">${SM_GOALS[cfg.goal || "read"].ic} ${SM_GOALS[cfg.goal || "read"].t}</button></div>`;
  box.innerHTML = `<div class="intro sintro" role="dialog" aria-modal="true" aria-label="شروع کار با برنامه">${dots}${body}
    <button class="sm-skip" id="si-full">${i === 0 ? "با برنامه آشنا هستم؛ همه امکانات را می‌خواهم" : "رد شدن"}</button></div>`;
  const done = () => { cfg.seenIntro = true; saveCfg(); box.innerHTML = ""; simpleSync(); render(); };
  const on = (sel, f) => { const el = box.querySelector(sel); if (el) el.addEventListener("click", f); };
  on("#si-next", () => simpleIntro(1));
  box.querySelectorAll("[data-sipick]").forEach(b => b.addEventListener("click", () => { cfg.goal = b.dataset.sipick; saveCfg(); simpleIntro(2); }));
  box.querySelectorAll("[data-sisize]").forEach(b => b.addEventListener("click", () => { cfg.ui = +b.dataset.sisize; saveCfg(); applySettings(); simpleIntro(2); }));
  on("#si-go", () => { done(); smGo(cfg.goal || "read"); });
  on("#si-full", () => { if (i === 0) { cfg.simple = false; saveCfg(); simpleSync(); showIntro(0); } else done(); });
  const f = box.querySelector("#si-next, [data-sipick], #si-go"); if (f) setTimeout(() => f.focus(), 50);
}

(function () {
  const css = `
  .sm-main{display:flex;align-items:center;gap:14px;width:100%;text-align:start;background:var(--lapis);color:var(--on-lapis);border:none;border-radius:24px;padding:22px 20px;min-height:96px;box-shadow:0 6px 18px color-mix(in srgb,var(--lapis) 28%,transparent)}
  .sm-main .sm-tx b{font-size:22px}
  .sm-main .sm-tx span{opacity:.9;font-size:15px}
  .sm-main .sm-tx span{color:inherit}
  .sm-main .sm-arrow{font-size:28px;margin-inline-start:auto;opacity:.85}
  .sm-ic{font-size:30px;line-height:1;flex:none;width:44px;text-align:center}
  .sm-tx{display:flex;flex-direction:column;gap:4px;min-width:0}
  .sm-tx b{font-size:18px;font-weight:800}
  .sm-tx span{font-size:14px;color:var(--muted);line-height:1.6}
  .sm-h{font-size:16px;margin:10px 4px 0;color:var(--muted);font-weight:700}
  .sm-list{display:flex;flex-direction:column;gap:10px}
  .sm-row{display:flex;align-items:center;gap:14px;width:100%;text-align:start;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:20px;padding:16px;min-height:76px}
  .sm-more{background:transparent;color:var(--lapis);font-weight:700;margin-top:6px;text-decoration:underline;text-underline-offset:4px}
  .sm-note{border:2px solid var(--lapis)}
  .sm-q{font-size:19px;font-weight:700;margin:4px 0 12px}
  html.simple .tabs button[data-tab="review"]{display:none}
  html.simple .tabs{grid-template-columns:repeat(4,minmax(0,1fr))}
  html.simple main[data-tab="home"] .counters,html.simple main[data-tab="map"] .qtools,html.simple .card.tip{display:none}
  .sintro{gap:18px;overflow-y:auto}
  .sintro h1{font-size:30px;line-height:1.5}
  .sintro p{font-size:19px;line-height:1.9}
  .sintro p.small{font-size:15px}
  .sintro .sm-big{font-size:20px;padding:14px 30px;min-height:56px;border-radius:999px}
  .sintro .sm-skip{background:transparent;color:inherit;opacity:.85;font-weight:400;font-size:15px;text-decoration:underline;text-underline-offset:4px;align-self:flex-start;padding:10px 0;min-height:44px}
  .sm-pick{display:flex;flex-direction:column;gap:12px}
  .sm-pick button{display:flex;align-items:center;gap:14px;text-align:start;padding:16px;border-radius:20px;min-height:84px}
  .sm-pick .sm-tx b{font-size:20px}
  .sm-pick .sm-tx span{color:inherit;opacity:.75;font-size:15px}
  .sm-size{display:flex;flex-wrap:wrap;gap:10px}
  .sm-size button{flex:1 1 40%;font-size:18px;min-height:56px;background:transparent;color:inherit;border:2px solid currentColor;opacity:.85}
  .sm-size button[aria-pressed="true"]{background:var(--on-lapis);color:var(--lapis);opacity:1}
  html.site .sintro{max-width:none}`;
  const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
  simpleSync();
})();
