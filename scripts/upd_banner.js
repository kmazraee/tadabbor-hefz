// ---------- update banner: a notice at the top of the home page when a new app version or new siyaq content is out ----------
// The app checks for updates on every launch (and again when it comes back after a while). When something new is found,
// home shows a banner above everything else; «به‌روزرسانی» opens a short confirmation with the details, and only after
// the user confirms does the download/install (APK) or the content refresh start. «بعداً» hides the banner until the next launch.
const ubLater = {app: "", meta: ""};          // what the user put off in this run of the app (version / content hash)
{
  const css = document.createElement("style");
  css.textContent = `
.ubar{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:20px;background:var(--gold-soft);color:var(--ink);border:1px solid color-mix(in srgb,var(--gold) 35%,transparent);animation:ubIn .3s ease-out}
.ubar+.ubar{margin-top:8px}
.ubar .ub-ic{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--gold);color:#fff}
.ubar .ub-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;line-height:1.5}
.ubar .ub-tx b{font-size:15px}
.ubar .ub-tx span{font-size:13px;color:var(--muted)}
.ubar .ub-bt{flex:none;display:flex;gap:6px;align-items:center}
.ubar .ub-bt button{min-height:40px;padding-inline:16px;font-size:14px}
.ubar .ub-later{background:transparent;border:none;color:var(--muted);padding-inline:10px!important}
.ubar-wrap{display:flex;flex-direction:column}
.ubar-wrap .upd-app{border-radius:20px}
@media (max-width:420px){.ubar{flex-wrap:wrap}.ubar .ub-bt{width:100%;justify-content:flex-end}}
.ub-layer{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;justify-content:flex-end}
.ub-scrim{position:absolute;inset:0;background:rgba(8,14,12,.45);animation:ubFade .2s ease-out}
.ub-panel{position:relative;width:100%;max-width:480px;margin-inline:auto;background:var(--paper);color:var(--ink);border-radius:28px 28px 0 0;padding:22px 20px calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px;box-shadow:0 -10px 40px rgba(0,0,0,.22);animation:ubUp .26s cubic-bezier(.2,.8,.25,1);outline:none}
.ub-panel .ub-ic{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--gold-soft);color:var(--gold);align-self:center}
.ub-panel h2{margin:0;font-size:19px;text-align:center}
.ub-panel p{margin:0;line-height:1.8}
.ub-facts{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;padding:12px 14px;border-radius:16px;background:var(--tonal,var(--surface));font-size:14px}
.ub-facts dt{color:var(--muted)}
.ub-facts dd{margin:0;font-weight:700}
.ub-acts{display:flex;gap:10px;margin-top:4px}
.ub-acts button{flex:1;min-height:48px}
@media (min-width:720px){.ub-layer{justify-content:center;align-items:center}.ub-panel{border-radius:28px;max-width:420px;animation:ubFade .2s ease-out}}
@keyframes ubIn{from{opacity:0;transform:translateY(-6px)}}
@keyframes ubUp{from{transform:translateY(100%)}}
@keyframes ubFade{from{opacity:0}}`;
  document.head.appendChild(css);
}
const UB_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 18.5h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// Banner html for the top of home ("" when there is nothing new or the user said «بعداً»)
function updBanner() {
  const out = [], a = upd.app, m = upd.meta;
  if (a && (ubLater.app !== a.v || updDl.state !== "idle")) {
    // Once the user has confirmed, the banner turns into the download card with its progress bar
    if (updDl.state !== "idle") out.push(appUpdHtml());
    else out.push(`<div class="ubar" role="status"><span class="ub-ic">${UB_ICON}</span>
      <span class="ub-tx"><b>نسخه تازه ${FA(a.v)} آماده است${a.test ? " (آزمایشی)" : ""}</b><span>${a.size ? "حجم " + fmtMB(a.size) + " مگابایت · " : ""}داده‌های شما حفظ می‌شود</span></span>
      <span class="ub-bt"><button class="ub-later" data-ublater="app">بعداً</button><button class="btn-main" data-ubask="app">به‌روزرسانی</button></span></div>`);
  }
  if (m && ubLater.meta !== m.v) {
    const n = upd.changed.length;
    out.push(`<div class="ubar" role="status"><span class="ub-ic">${UB_ICON}</span>
      <span class="ub-tx"><b>محتوای تازه سیاق‌ها آماده است</b><span>${n ? FA(n) + " سوره تغییر کرده · " : ""}پیشرفت شما حفظ می‌شود</span></span>
      <span class="ub-bt"><button class="ub-later" data-ublater="meta">بعداً</button><button class="btn-main" data-ubask="meta">به‌روزرسانی</button></span></div>`);
  }
  return out.length ? `<div class="ubar-wrap" aria-label="به‌روزرسانی">${out.join("")}</div>` : "";
}
// Confirmation before anything is downloaded or replaced
function updAsk(kind) {
  const a = upd.app, m = upd.meta;
  if (kind === "app" && !a || kind === "meta" && !m) return;
  let body;
  if (kind === "app") {
    body = `<h2 id="ub-h">به‌روزرسانی برنامه</h2>
      <p>نسخه تازه «حفظ تدبری» منتشر شده است. با تأیید شما دانلود می‌شود و بعد پنجره نصب اندروید باز می‌شود.</p>
      <dl class="ub-facts"><dt>نسخه فعلی</dt><dd class="num">${FA(VERSION)}</dd><dt>نسخه تازه</dt><dd class="num">${FA(a.v)}${a.test ? " (آزمایشی)" : ""}</dd>
        ${a.size ? `<dt>حجم دانلود</dt><dd class="num">${fmtMB(a.size)} مگابایت</dd>` : ""}${a.date ? `<dt>تاریخ انتشار</dt><dd>${esc(shamsi(a.date))}</dd>` : ""}</dl>
      <p class="small muted">داده‌ها، یادداشت‌ها و پیشرفت شما با به‌روزرسانی پاک نمی‌شود.</p>`;
  } else {
    const names = upd.changed.map(n => (m.surahs[n - 1] || {}).name).filter(Boolean);
    body = `<h2 id="ub-h">به‌روزرسانی محتوا</h2>
      <p>محتوای تازه سیاق‌ها آماده است.${names.length ? " سوره‌های تغییرکرده: " + esc(names.join("، ")) + "." : ""} با تأیید شما محتوا دریافت می‌شود و برنامه یک بار دوباره باز می‌شود.</p>
      <p class="small muted">پیشرفت و یادداشت‌های شما حفظ می‌شود.</p>`;
  }
  const layer = document.createElement("div");
  layer.className = "ub-layer";
  layer.innerHTML = `<div class="ub-scrim" data-ubno></div><div class="ub-panel" role="alertdialog" aria-modal="true" aria-labelledby="ub-h" tabindex="-1">
    <span class="ub-ic">${UB_ICON}</span>${body}
    <div class="ub-acts"><button data-ubno>بعداً</button><button class="btn-main" data-ubyes>بله، به‌روزرسانی کن</button></div></div>`;
  const close = () => { layer.remove(); document.removeEventListener("keydown", onKey, true); };
  const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  layer.addEventListener("click", e => {
    if (e.target.closest("[data-ubyes]")) {
      close();
      if (kind === "app") { if (IS_APP) updStart(); else try { window.open(a.page || a.url, "_blank"); } catch (x) {} refresh(); }
      else applyContent();
    } else if (e.target.closest("[data-ubno]")) close();
  });
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(layer);
  const y = layer.querySelector("[data-ubyes]"); try { y.focus({preventScroll: true}); } catch (x) {}
}
// Android back button / browser Back closes the confirmation first
{ const prevBack = window.__back; window.__back = () => { const l = document.querySelector(".ub-layer"); if (l) { l.querySelector("[data-ubno]").click(); return true; } return prevBack ? prevBack() : false; }; }
ACT["data-ubask"] = v => updAsk(v);
ACT["data-ublater"] = v => { if (v === "app" && upd.app) ubLater.app = upd.app.v; if (v === "meta" && upd.meta) ubLater.meta = upd.meta.v; refresh(); };
// Check on every launch; when the app comes back to the front after half an hour or more, check again
// (Android keeps the app alive in the background, so "opening" it is often a resume, not a fresh start).
function updAuto() { if (navigator.onLine !== false) checkUpdates(true); }
setTimeout(updAuto, 2000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - (cfg.lastUpdateCheck || 0) > 30 * 60000) updAuto();
});
