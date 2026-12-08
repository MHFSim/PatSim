#!/usr/bin/env python3
"""Baut dist/index.html aus src/*.js (Reihenfolge nach Dateiname)."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)

TEMPLATE = """<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<meta name="theme-color" content="#2b2233">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Gleich, Schatz!">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<title>Gleich, Schatz!</title>
<meta name="claude:search" content="Ein Cartoon-Handyspiel im Browser: Patrick schleicht durch die Wohnung zum Sofa, um GTA 6 zu zocken, während Michaela aus den Türen schaut und Baby Sarah ihn verrät. Finger halten zum Schleichen, loslassen wenn jemand schaut, Minispiele wie Windel wechseln oder Müll rausbringen. Schleich- und Reaktionsspiel mit Rekord, Shop und Ausreden-Album.">
<style>
  html, body { margin: 0; padding: 0; height: 100%; background: #2b2233; overflow: hidden;
    touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent; overscroll-behavior: none; }
  canvas#game { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; height: 100dvh; display: block; touch-action: none; }
</style>
</head>
<body>
<canvas id="game"></canvas>
__SCRIPTS__
<script>
// ==== App-Hülle: automatisch Vollbild + Hochformat, Offline-Cache ====
(function () {
  var standalone = (window.matchMedia && (matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches)) || navigator.standalone === true;
  var el = document.documentElement;
  var req = el.requestFullscreen || el.webkitRequestFullscreen;
  var isFs = function () { return !!(document.fullscreenElement || document.webkitFullscreenElement); };
  var lockPortrait = function () { try { var o = screen.orientation; if (o && o.lock) o.lock('portrait').catch(function () {}); } catch (e) {} };
  var wantFs = true, lastTry = 0;
  function goFullscreen() {
    if (standalone || !wantFs || isFs() || !req) { lockPortrait(); return; }
    var now = Date.now(); if (now - lastTry < 800) return; lastTry = now;
    try {
      var r = req.call(el, { navigationUI: 'hide' });
      if (r && r.then) r.then(lockPortrait).catch(function () { wantFs = false; });
      else lockPortrait();
    } catch (e) { wantFs = false; }
  }
  // Beim ersten Tippen (und nach Rückkehr in die App) Vollbild anfordern – Browser erlauben das nur nach einer Berührung
  window.addEventListener('pointerup', goFullscreen, true);
  window.addEventListener('touchend', goFullscreen, true);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { wantFs = true; lastTry = 0; } });
  // Offline-Cache (nur auf eigenem Server mit HTTPS aktiv)
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
  }
})();
</script>
</body>
</html>
"""


def build(files=None, out=DIST / "index.html"):
    files = files or sorted(SRC.glob("*.js"))
    parts = []
    for f in files:
        code = pathlib.Path(f).read_text(encoding="utf-8")
        code = code.replace("</script", "<\\/script")
        parts.append(f"<script>\n// ==== {pathlib.Path(f).name} ====\n{code}\n</script>")
    out = pathlib.Path(out)
    out.write_text(TEMPLATE.replace("__SCRIPTS__", "\n".join(parts)), encoding="utf-8")
    # PWA-Dateien (Manifest, Service Worker, Icons) daneben legen
    import shutil, time
    pwa = ROOT / "pwa"
    if pwa.exists():
        for f in pwa.iterdir():
            if f.name == "sw.js":
                (out.parent / "sw.js").write_text(f.read_text(encoding="utf-8").replace("__BUILD__", str(int(time.time()))), encoding="utf-8")
            else:
                shutil.copy(f, out.parent / f.name)
    return out


if __name__ == "__main__":
    p = build()
    print(f"gebaut: {p} ({p.stat().st_size // 1024} KB)")
