# „Gleich, Schatz!“ – Bauvertrag für alle Agenten

Handy-Browserspiel, Hochformat, 2D-Cartoon-Stil, komplett im Code gezeichnet (Canvas 2D, keine Bilder, keine Bibliotheken, keine Netzwerk-Requests, keine externen Fonts).
Alle Texte im Spiel auf **Deutsch**. Ton: liebevoller Ehe-Humor, Michaela ist nie böse.

## Spielidee (Kurzfassung)
Patrick will abends GTA 6 zocken. Er schleicht (Finger halten) von der Küche (links) durch den Flur zum Sofa (rechts). Michaela schaut aus Türen; bewegt er sich, während sie hinschaut → erwischt → kurzes Minispiel (5–8 s). Ein Baby verrät ihn, Spielzeug macht Lärm, das Babyphone löst Rufe aus. Erreicht er das Sofa: Konsole an, Ladebalken bis 99 %, dann beendet IMMER eine neue Ausrede den Abend (er schafft es nie, aber es fühlt sich jedes Mal knapp an). Rekord-Balken „Wie nah an GTA 6“, Gutpunkte, Shop, Ausreden-Album, Hoffnungs-Abende. Abend = 18:00–23:00 Uhr Spielzeit (~2–3 Minuten real).

Figuren: **Patrick** mittellange braune Haare, blaues Shirt. **Michaela** lange braune Haare, orange-rotes Oberteil, an manchen Abenden Brille. **Baby** großer runder Kopf, Haarbüschel, gelber Strampler, Schnuller, rote Bäckchen. Das Baby ist ein Mädchen und heißt **Sarah**: immer `G.BABY_NAME` verwenden, weiblich formulieren („die Kleine“, „sie“, „nach der Kleinen schauen“).

GTA 6 erscheint nur als eigener Schriftzug „GTA 6“ (eigene Gestaltung), nie ein Originallogo, keine Rockstar-Marken.

## Dateien und Ladereihenfolge
Alle Dateien in `/home/claude/gta-spiel/src/`, als klassische Scripts (kein `import`/`export`), alles hängt am globalen `G`:

| Datei | Besitzer |
|---|---|
| `00_base.js` | Integrator (nicht ändern; lesen!) – Konstanten, Farben `G.COLORS`, Helfer, Registries |
| `10_art.js` | Agent ART – Figuren |
| `20_scene.js` | Agent SCENE – Wohnung, Requisiten, Effekte, UI-Helfer |
| `30_mg_house.js` | Agent MG-HAUS – 10 Haushalts-Minispiele |
| `31_mg_baby.js` | Agent MG-BABY – 8 Baby-Minispiele |
| `90_main.js` | Agent ENGINE – Spiellogik, Zustände, HUD, Audio, Speichern |

`python3 /home/claude/gta-spiel/build.py` baut daraus `dist/index.html` (eine Datei). Jeder Agent schreibt NUR seine eigene Datei (+ eigene Testdateien unter `test/<agentname>/`). Fremde Dateien nur lesen.

Screenshot-Werkzeug: `python3 /home/claude/gta-spiel/tools/shot.py <html-datei> <out.png> [--wait ms] [--js "code"] [--taps "x,y;x,y"] [--hold "x,y,ms"]` (Handy-Viewport 390×844, DPR 2, Touch). Schaut euch eure Screenshots mit dem Read-Tool an und verbessert, bis es wirklich gut aussieht. Konsolenfehler werden ausgegeben.

## Koordinaten
- Logische Canvas-Größe `G.W=400` × `G.H=800`. Die Engine skaliert auf den Bildschirm (contain) und rechnet Touch-Koordinaten in diese logischen Koordinaten um.
- Welt (Wohnung) ist 1200 breit, Kamera verschiebt nur in x. Welt-y = Bildschirm-y.
- Szene-Bereich: y `G.scene.TOP_Y=110` bis `G.scene.BOTTOM_Y=680`; Fußboden-Linie `G.scene.FLOOR_Y=600` (Füße der Figuren). Oben (0–110) HUD, unten (680–800) Steuer-/Infofeld – beides zeichnet die Engine.
- Alle Welt-Zeichenfunktionen bekommen **Welt-Koordinaten**; die Engine hat vorher `ctx.translate(-camX, 0)` gemacht.
- Jede Zeichenfunktion muss `ctx.save()`/`ctx.restore()` sauber halten (kein Zustand leaken).

## Agent ART – `10_art.js`
Hochwertige Cartoon-Figuren: kräftige Umrisslinien (`G.COLORS.outline`, ~3 px bei scale 1), weiche Schattierung (zweiter Farbton), große ausdrucksstarke Augen, Chibi-artig (großer Kopf ~ 40 % der Höhe). Gliedmaßen einzeln animiert (Arme, Beine, Kopfneigung, Atmen, Blinzeln).

```
G.art.drawPatrick(ctx, x, y, o)   // x,y = Mitte zwischen den Füßen. Höhe bei scale 1 ≈ 160 px
G.art.drawMichaela(ctx, x, y, o)  // Höhe ≈ 150 px
G.art.drawBaby(ctx, x, y, o)      // sitzend ≈ 60 px hoch, krabbelnd ≈ 45 hoch × 80 lang
G.art.drawPortrait(ctx, who, cx, cy, size, expr) // nur Kopf+Schultern im Kreis, für Dialoge/Minispiel-Header. who: 'patrick'|'michaela'|'baby'
```
`o` (alle optional): `{ t: Sekunden (für Animation), pose, facing: 1 (nach rechts) | -1, scale: 1, holding: null | 'controller' | 'trash' | 'bottle' | 'phone', glasses: bool (nur Michaela), alpha: 1 }`

Posen:
- Patrick: `'idle'` (atmen, blinzeln), `'sneak'` (auf Zehenspitzen, Gehzyklus über t, gebückt, Arme angewinkelt), `'freeze'` (erstarrt mitten im Schritt, verlegenes Grinsen), `'whistle'` (unschuldig pfeifend, Augen nach oben, Hände hinterm Rücken), `'caught'` (zusammengezuckt, Haare stehen ab, Augen groß), `'grimace'` (lustige Grimasse fürs Baby: Zunge raus, Schielen), `'sit'` (auf Sofa sitzend, Füße x,y = Sitzposition-Boden), `'play'` (sitzend, Controller in Händen, glückselig, Augen leuchten), `'sad'` (Schultern hängend, Tränchen), `'cheer'` (Arme hoch), `'task'` (genervt-pflichtbewusst).
- Michaela: `'idle'`, `'walk'` (Gehzyklus), `'peek'` (lehnt sich seitlich in Richtung facing, freundlich), `'suspicious'` (eine Augenbraue hoch, Augen zusammengekniffen), `'call'` (Hand am Mund, ruft „Schaaatz?“), `'happy'` (lächelnd, Herz-Stimmung), `'point'` (zeigt auf etwas), `'sleep'` (sitzend schlafend), `'holdBaby'` (hält das Baby im Arm – Baby mitzeichnen).
- Baby: `'sit'`, `'crawl'` (Krabbelzyklus), `'cry'` (Mund weit offen, Tränenbäche), `'laugh'` (strahlend), `'point'` (zeigt mit Arm Richtung facing, quietscht), `'sleep'` (liegend, Zzz macht SCENE), `'drool'` (Sabber-Faden), `'eat'` (Mund auf).
- Portrait-`expr`: `'neutral'|'happy'|'suspicious'|'call'|'sad'|'caught'|'cry'|'laugh'`.

Haare: Patrick mittellang braun (fällt über die Ohren, Strähnen bewegen sich leicht). Michaela lange braune Haare (bis über die Schultern, schwingen beim Gehen); Brille rund, dünn, wenn `glasses:true`.

## Agent SCENE – `20_scene.js`
Konstanten (genau so setzen):
```
G.scene.WORLD_W = 1200; G.scene.TOP_Y = 110; G.scene.BOTTOM_Y = 680; G.scene.FLOOR_Y = 600;
G.scene.START_X = 80;            // Patricks Start in der Küche
G.scene.SOFA_X = 1000;           // Patrick erreicht das Ziel bei x ≥ 1000 (setzt sich hier hin, Sitz-Boden y = FLOOR_Y)
G.scene.TV_X = 1150;             // Mitte des Fernsehers auf Lowboard rechts
G.scene.DOORS = [ {id:'kitchen', x:190}, {id:'bath', x:560}, {id:'babyroom', x:860} ]; // Türen in der Rückwand, Mitte x, 96 breit, 236 hoch, Unterkante FLOOR_Y
G.scene.ROOMS = [ {id:'kitchen', x0:0, x1:400}, {id:'hall', x0:400, x1:720}, {id:'living', x0:720, x1:1200} ];
```
Funktionen (Welt-Koordinaten):
```
G.scene.drawBackground(ctx, s)   // Wände, Fenster mit Himmel nach Uhrzeit, Boden, Möbel (Küchenzeile, Kühlschrank, Garderobe, Bilder, Pflanzen, Sofa, Lowboard, TV, Konsole), Türen-Öffnungen (dunkles Inneres)
G.scene.drawDoorFronts(ctx, s)   // Türrahmen + Türblatt je nach Öffnungsgrad; wird NACH Michaela gezeichnet, damit sie aus der Tür lugt
G.scene.drawForeground(ctx, s)   // Dinge vor den Figuren (z. B. Sofa-Armlehne vorn, Pflanze vorne), darf dezent sein
// s = { t, evening: 0..1 (18:00→23:00), tvOn: 0..1, doors: {kitchen:0..1, bath:0..1, babyroom:0..1}, babyphone: 0..1 (Wellen-Warnung), lamp: bool }
G.scene.drawToy(ctx, type, x, y, o)   // type 'duck'|'blocks'|'rattle'|'car'; o={t, squash:0..1 (beim Drauftreten)}; y = Boden
G.scene.drawProp(ctx, type, x, y, o)  // 'controller','trash','basket','bottle','pacifier','phone','babyphone','flowers','headphones','sneakers','musicbox','playpen','grandma' (Oma als kleine Figur), y = Unterkante
G.scene.drawTvScreen(ctx, mode, p, t) // zeichnet auf den TV-Bildschirm: mode 'off'|'console'|'loading' (p = 0..1 Fortschritt, „GTA 6“-Schriftzug in eigener Gestaltung, Ladebalken mit %), 'update' (Update-Hinweis), 'black'
```
Effekte (Partikel in Welt- ODER Screen-Ebene):
```
G.fx.speech(ctx, x, y, text, o)  // Comic-Sprechblase, Spitze zeigt auf (x,y); o={age: s seit Erscheinen (Pop-in), maxW: 220, side:'auto'|'left'|'right', color}
G.fx.exclaim(ctx, x, y, age)     // großes „!“ mit Pop
G.fx.question(ctx, x, y, age)    // „?“
G.fx.zzz(ctx, x, y, t)
G.fx.motionLines(ctx, x, y, dir, t)
G.fx.spawn(kind, x, y, layer)    // kind 'confetti'|'puff'|'hearts'|'notes'|'stink'|'sparkle'|'tears'|'dust'; layer 'world'|'screen'
G.fx.update(dt); G.fx.draw(ctx, layer)
```
UI-Helfer (einheitlicher Look für HUD/Menüs; Engine benutzt sie):
```
G.ui.panel(ctx, x, y, w, h, o)               // abgerundet, Cartoon-Umriss, o={fill, r}
G.ui.button(ctx, x, y, w, h, label, o)       // o={fill, pressed, icon, size, disabled}; gibt nichts zurück
G.ui.text(ctx, str, x, y, o)                 // o={size, weight, color, align, baseline, outline (Farbe), maxW}
G.ui.bar(ctx, x, y, w, h, v, o)              // Fortschrittsbalken 0..1, o={fill, bg, marker: 0..1 (Rekordmarke), label}
G.ui.clock(ctx, cx, cy, r, minutes)          // Wanduhr-Look, minutes seit 18:00
G.ui.coin(ctx, cx, cy, r)                    // Gutpunkt-Symbol (Herz-Münze)
G.ui.icon(ctx, name, cx, cy, size)           // 'sound','mute','pause','shop','album','play','back','lock'
```

## Minispiele – `30_mg_house.js` und `31_mg_baby.js`
Registrierung:
```
G.minigames.register({
  id: 'trash', who: 'michaela' | 'baby', title: 'Müll rausbringen',
  instruction: 'Wisch den Sack zur Tür!',      // max ~32 Zeichen
  duration: 7,                                  // Sekunden (5–8)
  create(api) { return { update(dt){}, draw(ctx){}, down(x,y){}, move(x,y){}, up(x,y){} }; }
});
```
`api` = `{ rect: {x:20, y:190, w:360, h:470}, difficulty: 0..1, timeLeft(): s, win(), lose(), sfx(name), done: bool (getter) }`
- Das Minispiel zeichnet NUR innerhalb von `api.rect` (die Engine clippt mit abgerundeten Ecken und zeichnet Header mit Portrait/Titel/Anleitung/Timer oberhalb, y 110–185, sowie Rahmen). Hintergrund des Rechtecks zeichnet das Minispiel selbst (passend zum Thema, Cartoon-Stil).
- Pointer-Koordinaten sind logische Canvas-Koordinaten (nicht relativ zum rect).
- Gewonnen → `api.win()` genau einmal. Zeit abgelaufen → Engine ruft selbst lose. Ein Minispiel darf auch selbst `api.lose()` rufen (z. B. Baby wacht auf). Nach Ende (`api.done`) Eingaben ignorieren, aber weiter zeichnen (Engine zeigt 0,8 s ein Ergebnis-Overlay drüber).
- Muss in der Zeit fair schaffbar sein; `difficulty` (0 = erster Abend, 1 = spät) macht es etwas schwerer.
- Klare visuelle Rückmeldung bei jeder Eingabe (Wackeln, Glitzern, Haken). Große Touch-Ziele (≥ 56 px).
- `api.sfx(name)`: `'tap','pop','swipe','squeak','cry','laugh','win','lose','click','splash','whistle','step'`.
- Figuren in Minispielen gern mit `G.art.*` zeichnen (z. B. Baby in Großaufnahme mit scale 2–3), Requisiten selbst zeichnen. Wenn `G.art` noch nicht vorhanden ist (paralleler Bau), über `if (G.art.drawBaby)` absichern und für eure Tests eigene einfache Stubs in `test/` verwenden.

Haushalt (`who:'michaela'`, ids): `trash` Müll rausbringen (Sack zur Tür wischen), `dishes` Geschirrspüler ausräumen (Teller/Tassen/Besteck ins richtige Fach tippen), `socks` Wäsche aufhängen (3 Sockenpaare finden, Memory), `bulb` Glühbirne wechseln (Kreis wischen zum Eindrehen), `keys` „Schatz, wo ist mein …?“ (Schlüssel im Suchbild), `shopping` Einkaufsliste merken (Reihenfolge nachtippen), `spider` Spinne im Bad (Glas im richtigen Moment drüber), `phone` Telefonat mit der Schwiegermutter (im Takt „Ja“/„Mhm“ tippen), `series` Gemeinsam Serie schauen (wach bleiben: schnell tippen, wenn Augen zufallen), `sofa` Sofa umstellen (halten zum Schieben).

Baby (`who:'baby'`, ids): `diaper` Windel wechseln (Schritte in richtiger Reihenfolge), `bottle` Fläschchen machen (Temperatur im grünen Bereich stoppen), `burp` Bäuerchen (im Takt klopfen), `rock` In den Schlaf schaukeln (gleichmäßig hin und her wischen, zu schnell → wach → lose), `pacifier` Schnuller suchen (Suchbild), `feed` Brei füttern (Löffel, wenn Mund offen), `toys` Spielzeug aufräumen (in die Kiste wischen), `lullaby` Gute-Nacht-Lied (Spieluhr-Töne nachspielen).

## Agent ENGINE – `90_main.js`
Alles andere: Canvas `#game` (existiert im HTML), DPR-scharf, Skalierung, Touch/Maus, Spielschleife, Zustände (Titel → Abend-Intro → Schleichen → Minispiel → Finale → Ergebnis → Shop/Album), HUD (Uhr, Rekord-Balken „Wie nah an GTA 6“, Gutpunkte), Michaela-KI, Baby-KI, Spielzeug, Finale mit Ausreden (Haushalt + Baby), Rekord, Gutpunkte, Shop, Ausreden-Album (≥ 25 Ausreden), Hoffnungs-Abende, Brillen-Abende, steigende Schwierigkeit, Audio (WebAudio-Synth, `G.audio.play(name)` mit obigen Namen plus `'caught','fanfare','bass','door','record','babyphone'`), Ton an/aus, Speichern in localStorage (in try/catch), Vibration (`navigator.vibrate`, abgesichert). Benutzt ausschließlich die oben definierten APIs der anderen Module und muss robust sein, wenn eine Funktion fehlt.
