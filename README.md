# Gleich, Schatz!

Handyspiel: Patrick will nur GTA 6 zocken – aber Michaela und Baby Sarah haben immer genau jetzt etwas.

## APK holen
Jeder Push auf `main` baut automatisch eine APK (GitHub Actions):
- **Releases** → neueste Version → `GleichSchatz.apk` aufs Handy laden und installieren
  (beim ersten Mal „Installation aus unbekannten Quellen“ für den Browser erlauben).
- Alternativ Branch `apk` → `GleichSchatz.apk` (dort liegen auch `build.log` und `status.txt`).

Neue Versionen einfach drüber installieren – der Spielstand bleibt erhalten.

## Aufbau
- `web/src/*.js` – das Spiel (Canvas 2D, ohne Bibliotheken). `python3 web/build.py` baut daraus `web/dist/index.html`.
- `app/` – Android-Hülle: Vollbild-WebView, lädt `assets/index.html`.
- `app/release.jks` – fester Signierschlüssel (nur für private Installation gedacht).

## iPhone / Web-App
Jeder Push auf `main` stellt das Spiel auch auf GitHub Pages: **https://mhfsim.github.io/patsim/**
Am iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Danach startet es wie eine App ohne Safari-Leiste.
(Einmalig nötig: Settings → Pages → Source „GitHub Actions“.)
