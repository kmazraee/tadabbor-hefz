// ---------- iOS-style app look: compact title bar, soft section changes (CSS in scripts/ios_theme.css, class set by iosLook()) ----------
(function () {
  const nav = document.createElement("div");
  nav.className = "ios-nav"; nav.setAttribute("aria-hidden", "true");
  document.body.appendChild(nav);
  const view = document.getElementById("view");
  let lastTab = null, title = null;
  // the large title of the current section: when it scrolls under the top edge, the compact bar shows the same words
  const paint = () => {
    const on = !!title && document.documentElement.classList.contains("ios") && title.getBoundingClientRect().bottom < 8;
    nav.classList.toggle("on", on);
  };
  const track = () => {
    title = view.querySelector(".topbar h1");
    nav.textContent = title ? title.textContent.trim() : "";
    const t = view.dataset.tab;
    if (t !== lastTab) {
      if (lastTab !== null && t !== "mushaf") { view.classList.remove("ios-in"); void view.offsetWidth; view.classList.add("ios-in"); clearTimeout(track.t); track.t = setTimeout(() => view.classList.remove("ios-in"), 700); }
      lastTab = t;
    }
    paint();
  };
  new MutationObserver(track).observe(view, {childList: true});
  // while a full-screen sheet is open, the bar stays hidden
  const sh = document.getElementById("sheet");
  if (sh) new MutationObserver(() => document.body.classList.toggle("ios-sheet", !!sh.innerHTML.trim())).observe(sh, {childList: true});
  window.addEventListener("scroll", paint, {passive: true});
  track();
})();
