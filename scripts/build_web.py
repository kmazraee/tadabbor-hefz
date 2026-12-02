"""Build the two runnable copies of the app from the template + data.

  index.html (site root)                -> web (GitHub Pages, https://ganjineh-tadabbor.ir/); data read from data/
  android/app/src/main/assets/          -> Android app: index.html, fonts, data/pages/ and data/trans/ (offline)

Run from the repo root after scripts/build_quran.py:  python3 scripts/build_web.py
The app downloads translations and content updates from SITE_BASE (set it to your own server's address
to move the app off GitHub Pages):  SITE_BASE=https://example.com/ python3 scripts/build_web.py
Accounts (sign-in and sync) are on by default and use the server in deploy/vps/ACCOUNT_URL; ACCOUNT_URL= (empty) builds a copy without them. ACCOUNT_URL=https://your-worker.workers.dev/ points them at another server in the GitHub Pages copy and the Android app (Cloudflare Worker, deploy/cloudflare-accounts);
or, with PocketBase on your own server (deploy/vps: also SMS-code and Google sign-in), ACCOUNT_URL=https://api.your-domain/ or ACCOUNT_API=1 when it is served next to the app;
scripts/build_server.py always includes them in the web copy it builds. See deploy/pocketbase/README.md.
A web copy always reads from the server it is served from. For your own server see scripts/build_server.py.
"""
import hashlib, json, os, pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
# Account server (sign-in and sync): the address in deploy/vps/ACCOUNT_URL unless ACCOUNT_URL is set; ACCOUNT_URL= (empty) builds a copy without accounts
_acct_file = ROOT / "deploy/vps/ACCOUNT_URL"
ACCOUNT_URL = os.environ.get("ACCOUNT_URL", _acct_file.read_text().strip() if _acct_file.exists() else "").strip()
ACCOUNT_API = os.environ.get("ACCOUNT_API") == "1" or bool(ACCOUNT_URL)
# Address of the AI assistant Worker (deploy/cloudflare/README.md). Empty: the app shows only its local daily summary.
AI_API = os.environ.get("AI_API", (ROOT / "deploy/cloudflare/AI_API").read_text().strip() if (ROOT / "deploy/cloudflare/AI_API").exists() else "")
SITE_BASE = os.environ.get("SITE_BASE", "https://ganjineh-tadabbor.ir/").rstrip("/") + "/"
tpl = (ROOT / "scripts/prototype_src.html").read_text(encoding="utf-8")
meta = (ROOT / "data/meta.base.json").read_text(encoding="utf-8")


_DIG = str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789")
def deck_units(d, total):
    """Top-level units of an institute slide (سیاق / بخش / طلیعه ...) as (start, end, title).
    Only returned when they tile the whole surah without gaps; otherwise the mushaf-ruku split stays."""
    tops = [x for x in d.get("flow", []) if "_" not in x["id"] and x["id"].startswith("r") and "s" not in x]
    units = []
    for x in tops:
        t = x["t"].translate(_DIG)
        ms = list(re.finditer(r"(سیاق[^()—:]*|بخش[^()—:]*|طلیعه|خاتمه|مقدمه)\s*\((?:آیات|آیه)\s*(\d+)(?:\s*تا\s*(\d+))?\)?", t))
        if not ms:
            return None
        m = ms[-1]; a = int(m.group(2)); b = int(m.group(3) or a)
        rest = t[m.end():].lstrip(")").lstrip(" :/—-").strip()
        generic = m.group(1).strip().startswith("بخش")
        units.append((a, b, rest if rest and not generic else "", m.group(1).strip().startswith("سیاق") or m.group(1).strip() in ("طلیعه", "خاتمه", "مقدمه")))
    if not units or units[0][0] != 1 or units[-1][1] != total or any(u[1] + 1 != v[0] for u, v in zip(units, units[1:])):
        return None
    if len(units) < 2 and not units[0][3]:
        return None      # one generic «بخش» over the whole surah says nothing about siyaq boundaries
    return units

# Institute slide decks per surah (data/decks/NNN.json): surah card, guidance flow and direction.
# Where the flow boxes exactly tile a siyaq, they become that siyaq's reference steps.
_m = json.loads(meta)
for f in sorted((ROOT / "data/decks").glob("*.json")):
    d = json.loads(f.read_text(encoding="utf-8"))
    s = next(x for x in _m["surahs"] if x["n"] == int(f.stem))
    s["deck"] = d
    if s["src"] == "book":
        continue
    if s["n"] != 2:
        u = deck_units(d, s["total"])
        if u:      # siyaq boundaries from the slide's top level (no fasl outside Baqarah)
            s["siyaqs"] = [{"n": i + 1, "s": a, "e": b, "title": t or None, "steps": []} for i, (a, b, t, _) in enumerate(u)]
            s["sy"] = "deck"
    s["dir"] = d.get("dir") or s.get("dir")
    s["source"] = d.get("source")
    nodes = sorted([x for x in d.get("flow", []) if "s" in x], key=lambda x: x["s"])
    for q in s["siyaqs"]:
        inside = [x for x in nodes if x["s"] >= q["s"] and x["e"] <= q["e"]]
        tiles = inside and inside[0]["s"] == q["s"] and inside[-1]["e"] == q["e"] and all(
            a["e"] + 1 == b["s"] for a, b in zip(inside, inside[1:]))
        if d.get("steps"):
            q["steps"] = [x for x in d["steps"] if q["s"] <= x["s"] and x["e"] <= q["e"]]
            if q["s"] == 1 and q["e"] == s["total"] and d.get("dir"):
                q["title"] = d["dir"]
                q["sum"] = [d["dirText"]] if d.get("dirText") else []
        elif tiles:
            q["steps"] = [{"s": x["s"], "e": x["e"], "t": x["t"]} for x in inside]
            if q["s"] == 1 and q["e"] == s["total"] and d.get("dir"):
                q["title"] = d["dir"]
                q["sum"] = [d["dirText"]] if d.get("dirText") else []
    print(f"  deck: surah {s['n']} {s['name']}")
# Content version covers the decks too, so a slide or siyaq change reaches installed apps through «بررسی به‌روزرسانی»
_m["v"] = hashlib.sha1(json.dumps(_m["surahs"], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]
meta = json.dumps(_m, ensure_ascii=False, separators=(",", ":"))
# The update check downloads data/meta.json, so it must be the same full copy the page carries
(ROOT / "data/meta.json").write_text(meta, encoding="utf-8")
# Siyaq sizes for the account server's per-user summary in the admin dashboard (surah names, ayat per siyaq)
(ROOT / "deploy/pocketbase/pb_hooks/hefz_siyaq.js").write_text(
    "// Made by scripts/build_web.py: [surah name, [ayat in each siyaq]] for surahs 1..114\nmodule.exports = "
    + json.dumps([[s["name"], [q["e"] - q["s"] + 1 for q in s["siyaqs"]]] for s in sorted(_m["surahs"], key=lambda x: x["n"])], ensure_ascii=False, separators=(",", ":"))
    + ";\n", encoding="utf-8")
# Feature modules kept in their own files and inlined into the page script
tpl = tpl.replace("/*HEFZQUIZ*/", (ROOT / "scripts/quiz_hefz.js").read_text(encoding="utf-8"))
tpl = tpl.replace("/*ACCTALT*/", (ROOT / "scripts/acct_alt.js").read_text(encoding="utf-8"))
tpl = tpl.replace("/*USAGE*/", (ROOT / "scripts/usage_ping.js").read_text(encoding="utf-8"))
tpl = tpl.replace("/*AYAHSHARE*/", (ROOT / "scripts/ayah_share.js").read_text(encoding="utf-8"))
tpl = tpl.replace("/*PICKER*/", (ROOT / "scripts/picker.js").read_text(encoding="utf-8"))
tpl = tpl.replace("/*IOSUI*/", (ROOT / "scripts/ios_ui.js").read_text(encoding="utf-8"))
tpl = tpl.replace("/*IOSCSS*/", (ROOT / "scripts/ios_theme.css").read_text(encoding="utf-8"))
tpl = tpl.replace("/*UPDBANNER*/", (ROOT / "scripts/upd_banner.js").read_text(encoding="utf-8"))
tpl = tpl.replace("/*SIMPLE*/", (ROOT / "scripts/simple_mode.js").read_text(encoding="utf-8"))
# Persian change notes per version (CHANGELOG.md), shown in Settings › Update: [["0.18.6", ["…", …]], …]; "next" = not yet released
_changes, _cur = [], None
for _ln in re.sub(r"<!--.*?-->", "", (ROOT / "CHANGELOG.md").read_text(encoding="utf-8"), flags=re.S).splitlines():
    if _ln.startswith("## "):
        _v = _ln[3:].strip()
        _cur = [_v if re.match(r"^\d+\.\d+\.\d+$", _v) else "next", []]; _changes.append(_cur)
    elif _cur and _ln.startswith("- "):
        _cur[1].append(_ln[2:].strip())
tpl = tpl.replace("/*CHANGES*/[]", json.dumps(_changes, ensure_ascii=False, separators=(",", ":")))
for ph in ("/*DATA*/", "/*DATABASE*/", "/*SITEBASE*/", "/*ACCOUNTURL*/"):
    assert ph in tpl, ph

HEAD = ('<!doctype html>\n<html lang="fa" dir="rtl">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<meta name="theme-color" content="#2F6B4F">\n'
        '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,'
        + __import__("base64").b64encode((pathlib.Path(__file__).resolve().parent.parent / "store/logo.svg").read_bytes()).decode() + '">\n')


def page(pagebase, local_fonts, account=False, web=True):
    """account=True adds the optional sign-in and sync section (needs PocketBase behind /api/ on the same server).
    web=True links the web app manifest, so the site can be installed as an app (PWA)."""
    body = tpl.replace("/*DATA*/", meta).replace("/*DATABASE*/", pagebase).replace("/*SITEBASE*/", SITE_BASE)
    body = body.replace("/*ACCOUNTAPI*/", "1" if account else "").replace("/*ACCOUNTURL*/", ACCOUNT_URL if account else "").replace("/*AIAPI*/", AI_API)
    head_part, rest = body.split("</style>", 1)
    head_part += "</style>\n"
    if local_fonts:
        head_part = re.sub(r'<link rel="(preconnect|stylesheet)" href="https://fonts\.(googleapis|gstatic)\.com[^>]*>\n?', "", head_part)
        assert "fonts.googleapis" not in head_part
        head_part = head_part.replace("<style>", "<style>\n" + FACES + "\n", 1)
    head = HEAD + ('<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-512.png">\n'
                   '<meta name="apple-mobile-web-app-capable" content="yes">\n' if web else "")
    return head + head_part + "</head>\n<body>\n" + rest + "\n</body>\n</html>\n"


AR_RANGE = "U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC"
FACES = "\n".join(
    [f"@font-face{{font-family:'Vazirmatn';font-weight:{w};font-display:swap;src:url('fonts/vazirmatn-arabic-{w}-normal.woff2') format('woff2');unicode-range:{AR_RANGE}}}\n"
     f"@font-face{{font-family:'Vazirmatn';font-weight:{w};font-display:swap;src:url('fonts/vazirmatn-latin-{w}-normal.woff2') format('woff2')}}"
     for w in (400, 500, 700, 800)]
    + ["@font-face{font-family:'Amiri Quran';font-weight:400;font-display:swap;src:url('fonts/amiri-quran-arabic-400-normal.woff2') format('woff2')}",
       "@font-face{font-family:'Scheherazade New';font-weight:400;font-display:swap;src:url('fonts/scheherazade-new-arabic-400-normal.woff2') format('woff2')}",
       "@font-face{font-family:'Scheherazade New';font-weight:700;font-display:swap;src:url('fonts/scheherazade-new-arabic-700-normal.woff2') format('woff2')}"])

# Full text for search: one string per verse, joined from the mushaf page words (simple script with diacritics)
verses = {}
for f in sorted((ROOT / "data/pages").glob("*.json")):
    for ln in json.loads(f.read_text(encoding="utf-8"))["lines"]:
        for w in ln:
            if w[0] == "w":
                verses.setdefault(w[3], []).append(w[4])
surah_meta = json.loads(meta)["surahs"]
quran = [[" ".join(verses[f"{s['n']}:{a}"]) for a in range(1, s["total"] + 1)] for s in surah_meta]
assert sum(map(len, quran)) == 6236 and len(verses) == 6236, "verse text incomplete"
(ROOT / "data/quran.json").write_text(json.dumps(quran, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

# The GitHub Pages copy (site root) has accounts only when ACCOUNT_URL is set. It uses its own fonts (fonts/ next to it), not
# Google Fonts: that stylesheet blocks the page until it loads, and where Google is slow or blocked (Iran) the site never opened.
for f in (ROOT / "android/app/src/main/assets/fonts").glob("*.woff2"):
    (ROOT / "fonts").mkdir(exist_ok=True); shutil.copyfile(f, ROOT / "fonts" / f.name)
(ROOT / "index.html").write_text(page("data/", True, bool(ACCOUNT_URL)), encoding="utf-8")

# Web app manifest: lets the site be installed on the phone or desktop and opened like an app (with sw.js, also offline)
MANIFEST = json.dumps({
    "name": "حفظ تدبری قرآن", "short_name": "حفظ تدبری", "lang": "fa", "dir": "rtl",
    "description": "حفظ قرآن با تدبر، بر پایه سیاق‌ها",
    "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
    "background_color": "#F7F4EC", "theme_color": "#2F6B4F",
    "icons": [{"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}],
}, ensure_ascii=False, indent=1)


def write_web_extras(out):
    """manifest.webmanifest and the icon next to a web copy's index.html."""
    (out / "manifest.webmanifest").write_text(MANIFEST, encoding="utf-8")
    shutil.copy(ROOT / "store/icon-512.png", out / "icon-512.png")


write_web_extras(ROOT)


def service_worker():
    """sw.js for a web copy. Its cache name is a hash of the data, so a data change replaces the cache."""
    h = hashlib.sha1(meta.encode())
    for sub in ("pages", "trans"):
        for f in sorted((ROOT / "data" / sub).glob("*.json")):
            h.update(f.read_bytes())
    for f in ("quran.json", "roots.json", "similar.json"):
        h.update((ROOT / "data" / f).read_bytes())
    return SW.replace("__V__", h.hexdigest()[:12])


SW = """// Generated by scripts/build_web.py. Keeps what the app reads from the server on the device:
// mushaf pages, translations, search data and fonts are read once and then served from the cache.
// «hefz-keep» holds what the reader saved for use without internet (a whole surah with its recitation); it is never
// cleared by an update, and is used when the network is not there.
const CACHE = "hefz-__V__", KEEP = "hefz-keep";
const DATA = /\\/data\\/(pages|trans)\\/[^/]+\\.json$|\\/data\\/(quran|roots|similar)\\.json$|\\/fonts\\/[^/]+\\.woff2$|\\/icon-512\\.png$|\\/manifest\\.webmanifest$/;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith("hefz-") && k !== CACHE && k !== KEEP).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
const keep = (req, res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; };
const saved = r => caches.match(r, {ignoreVary: true});
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  // The old address /prototype/ (bookmarks, installed copies): to the app at the site root, also without internet
  if (r.mode === "navigate" && /\\/prototype\\/(index\\.html)?$/.test(u.pathname)) { e.respondWith(Response.redirect(new URL("./", location.href).href + u.search, 301)); return; }
  // The page itself: always the newest from the server, the saved copy when offline
  // On a very slow connection, the saved copy after 6 s instead of waiting without end (the new page is still saved when it arrives)
  if (r.mode === "navigate") {
    const old = () => saved(r).then(x => x || saved(new URL("./", location.href).href));
    const net = fetch(r).then(res => keep(r, res));
    e.respondWith(new Promise((ok, no) => {
      const t = setTimeout(() => old().then(x => x && ok(x)), 6000);
      net.then(res => { clearTimeout(t); ok(res); }, () => { clearTimeout(t); old().then(x => x ? ok(x) : no(new Error("offline"))); });
    }));
    return;
  }
  // Recitation saved with a surah: from the device; everything else of it streams as before
  if (u.hostname === "everyayah.com") { e.respondWith(caches.open(KEEP).then(c => c.match(r.url)).then(hit => hit || fetch(r))); return; }
  const mine = u.origin === location.origin && DATA.test(u.pathname);
  const cdn = u.hostname === "cdn.jsdelivr.net" && u.pathname.includes("/quran-qcf4@");
  const gf = u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (!mine && !cdn && !gf) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(r)).then(hit => hit || fetch(r).then(res => keep(r, res)).catch(() => saved(r).then(x => x || Promise.reject(new Error("offline"))))));
});
"""
(ROOT / "sw.js").write_text(service_worker(), encoding="utf-8")

# The app used to live at /prototype/. That address now only sends people (and installed copies) to the site root,
# keeping ?query and #hash, and its old service worker removes itself. Saved data stays: same site, same storage.
(ROOT / "prototype").mkdir(exist_ok=True)
for old in ("manifest.webmanifest", "icon-512.png"):
    (ROOT / "prototype" / old).unlink(missing_ok=True)
(ROOT / "prototype/index.html").write_text("""<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>حفظ تدبری</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="https://ganjineh-tadabbor.ir/">
<script>location.replace("../" + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0; url=../">
</head>
<body style="font-family:Tahoma,sans-serif;padding:24px">
<p>آدرس برنامه عوض شده است: <a href="../">ganjineh-tadabbor.ir</a></p>
</body>
</html>
""", encoding="utf-8")
(ROOT / "prototype/sw.js").write_text("""// Generated by scripts/build_web.py. The app moved from /prototype/ to the site root:
// this replaces the old worker of /prototype/ and removes it. Caches are left to the root worker (they hold saved surahs).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.registration.unregister()));
""", encoding="utf-8")

assets = ROOT / "android/app/src/main/assets"
(assets / "index.html").write_text(page("data/", True, ACCOUNT_API, web=False), encoding="utf-8")
BUNDLED_TRANS = ("safavi", "ansarian", "makarem", "fooladvand")   # the rest are downloaded inside the app
for sub in ("pages", "trans"):
    dst = assets / "data" / sub
    if dst.exists():
        shutil.rmtree(dst)
    if sub == "pages":
        shutil.copytree(ROOT / "data" / sub, dst)
    else:
        dst.mkdir(parents=True)
        for tid in BUNDLED_TRANS:
            shutil.copy(ROOT / "data/trans" / f"{tid}.json", dst / f"{tid}.json")
for f in ("quran.json", "roots.json", "similar.json"):      # full text, word roots, similar verses
    shutil.copy(ROOT / "data" / f, assets / "data" / f)
print("built index.html (site root), prototype/ redirect and android assets (index.html, 604 pages, full text for search, 4 bundled translations)")
