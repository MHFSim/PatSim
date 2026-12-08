// 90_main.js – ENGINE für „Gleich, Schatz!“
// Spiellogik, Zustände, HUD, Michaela-/Baby-KI, Finale mit Ausreden, Shop, Album, Audio, Speichern.
// Benutzt nur die Vertrags-APIs von G.art / G.scene / G.fx / G.ui / G.minigames und ist robust, wenn etwas fehlt.
(function () {
  'use strict';

  const C = G.COLORS;
  const W = G.W || 400, H = G.H || 800;
  const TAU = Math.PI * 2;
  const clamp = G.clamp, lerp = G.lerp, rand = G.rand, pick = G.pick;

  // ------------------------------------------------------------------ Robustheit
  const NOPE = { nope: true };
  const warned = Object.create(null);
  let anyFail = false;
  function fail(name, e) {
    anyFail = true;
    if (!warned[name]) { warned[name] = 1; try { console.error('[Gleich, Schatz! Engine] ' + name + ':', e); } catch (_) { /* egal */ } }
  }
  function call(obj, name, a, b, c, d, e, f, g, h) {
    const fn = obj && obj[name];
    if (typeof fn !== 'function') return NOPE;
    try { return fn.call(obj, a, b, c, d, e, f, g, h); } catch (err) { fail(name, err); return NOPE; }
  }
  function has(obj, name) { return !!obj && typeof obj[name] === 'function'; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  const nm = () => G.BABY_NAME || 'Sarah';
  const tx = s => (s && s.indexOf('{N}') >= 0 ? s.replace(/\{N\}/g, nm()) : s);
  function sgn(v) { return v < 0 ? -1 : 1; }

  // ------------------------------------------------------------------ Szene-Konstanten
  const SCN = G.scene || {};
  const WORLD_W = num(SCN.WORLD_W, 1200);
  const TOP_Y = num(SCN.TOP_Y, 110), BOTTOM_Y = num(SCN.BOTTOM_Y, 680), FLOOR_Y = num(SCN.FLOOR_Y, 600);
  const START_X = num(SCN.START_X, 80), SOFA_X = num(SCN.SOFA_X, 1000), TV_X = num(SCN.TV_X, 1150);
  const DOORS = (Array.isArray(SCN.DOORS) && SCN.DOORS.length) ? SCN.DOORS
    : [{ id: 'kitchen', x: 190 }, { id: 'bath', x: 560 }, { id: 'babyroom', x: 860 }];
  const DOOR_BY = {};
  DOORS.forEach(d => { DOOR_BY[d.id] = d; });
  const BABYDOOR = DOOR_BY.babyroom || DOORS[DOORS.length - 1];
  const CAM_MAX = Math.max(0, WORLD_W - W);
  const CLOCK_END = 300;          // Minuten 18:00 → 23:00
  const CLOCK_RATE = 300 / 110;   // ~110 s real

  // ------------------------------------------------------------------ Canvas & Skalierung
  let canvas = document.getElementById('game');
  if (!canvas) { canvas = document.createElement('canvas'); canvas.id = 'game'; document.body.appendChild(canvas); }
  const ctx = canvas.getContext('2d');
  const view = { dpr: 1, cw: W, ch: H, scale: 1, ox: 0, oy: 0 };
  function resize() {
    const r = canvas.getBoundingClientRect();
    const cw = Math.max(1, r.width || window.innerWidth || W), ch = Math.max(1, r.height || window.innerHeight || H);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    view.dpr = dpr; view.cw = cw; view.ch = ch;
    const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    view.scale = Math.min(cw / W, ch / H);
    view.ox = (cw - W * view.scale) / 2;
    view.oy = (ch - H * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  resize();

  // ------------------------------------------------------------------ Speichern
  const SAVE_KEY = 'gleichSchatz.v1';
  function defSave() {
    return { v: 1, record: 0, coins: 0, owned: {}, cons: { flowers: 0, pacifier: 0, grandma: 0 }, album: [], evening: 1, sound: true,
      stats: { evenings: 0, caught: 0, wins: 0 } };
  }
  function loadSave() {
    const s = defSave();
    try {
      const raw = window.localStorage && localStorage.getItem(SAVE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          s.record = clamp(num(d.record, 0), 0, 0.99999);
          s.coins = Math.max(0, Math.floor(num(d.coins, 0)));
          if (d.owned && typeof d.owned === 'object') for (const k in d.owned) if (d.owned[k]) s.owned[k] = true;
          if (d.cons && typeof d.cons === 'object') for (const k in s.cons) s.cons[k] = Math.max(0, Math.floor(num(d.cons[k], 0)));
          if (Array.isArray(d.album)) s.album = d.album.filter(x => typeof x === 'string');
          s.evening = Math.max(1, Math.floor(num(d.evening, 1)));
          s.sound = d.sound !== false;
          if (d.stats && typeof d.stats === 'object') for (const k in s.stats) s.stats[k] = Math.max(0, Math.floor(num(d.stats[k], 0)));
        }
      }
    } catch (e) { /* kaputter Speicher → neu anfangen */ }
    return s;
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* privat-Modus o. ä. */ } }
  const save = loadSave();

  // ------------------------------------------------------------------ Audio (WebAudio-Synth)
  const AU = { ctx: null, master: null, nb: null, last: Object.create(null) };
  function auUnlock() {
    if (!AU.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        AU.ctx = new AC();
        AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.42; AU.master.connect(AU.ctx.destination);
        const len = Math.floor(AU.ctx.sampleRate);
        const buf = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        AU.nb = buf;
      } catch (e) { AU.ctx = null; return; }
    }
    if (AU.ctx.state !== 'running' && !document.hidden) { try { AU.ctx.resume(); } catch (e) { /* egal */ } }
  }
  // iPhone/iPad: Audio wird erst nach touchend/click wirklich freigegeben – stummen Puffer abspielen
  function iosUnlock() {
    auUnlock();
    try { if (AU.ctx && !AU.iosOk) { const src = AU.ctx.createBufferSource(); src.buffer = AU.ctx.createBuffer(1, 1, 22050); src.connect(AU.ctx.destination); src.start(0); AU.iosOk = true; } } catch (e) { /* egal */ }
  }
  document.addEventListener('touchend', iosUnlock, { passive: true });
  document.addEventListener('click', iosUnlock);
  function tone(f0, f1, dur, type, vol, delay, vibHz, vibAmt) {
    const c = AU.ctx, t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(AU.master);
    if (vibHz) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = vibHz; lg.gain.value = vibAmt || 20;
      l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05);
    }
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, f0, f1, q, type, delay) {
    const c = AU.ctx, t0 = c.currentTime + (delay || 0);
    const s = c.createBufferSource(); s.buffer = AU.nb;
    const fl = c.createBiquadFilter(); fl.type = type || 'bandpass';
    fl.frequency.setValueAtTime(f0, t0);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    fl.Q.value = q || 1;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(AU.master);
    s.start(t0, Math.random() * 0.4); s.stop(t0 + dur + 0.05);
  }
  function notes(list, step, dur, type, vol, delay) {
    for (let i = 0; i < list.length; i++) tone(list[i], list[i], i === list.length - 1 ? dur * 2 : dur, type, vol, (delay || 0) + i * step);
  }
  const SFX = {
    tap() { tone(880, 660, 0.06, 'triangle', 0.16); },
    click() { noise(0.03, 0.2, 3000, 0, 2, 'highpass'); tone(1500, 1100, 0.03, 'square', 0.04); },
    pop() { tone(300, 900, 0.09, 'sine', 0.28); },
    swipe() { noise(0.18, 0.18, 600, 3000, 1.2, 'bandpass'); },
    squeak() { tone(1100, 1750, 0.09, 'square', 0.09); tone(1750, 950, 0.13, 'square', 0.08, 0.09); },
    cry() { tone(560, 430, 0.75, 'sawtooth', 0.06, 0, 7, 40); tone(600, 470, 0.6, 'sawtooth', 0.05, 0.8, 7, 40); },
    laugh() { tone(600, 720, 0.08, 'sine', 0.18); tone(760, 860, 0.08, 'sine', 0.18, 0.11); tone(650, 780, 0.08, 'sine', 0.18, 0.22); tone(820, 980, 0.12, 'sine', 0.18, 0.33); },
    win() { notes([523, 659, 784, 1047], 0.08, 0.16, 'triangle', 0.18); },
    lose() { tone(392, 370, 0.18, 'triangle', 0.18); tone(330, 311, 0.18, 'triangle', 0.18, 0.18); tone(262, 196, 0.45, 'triangle', 0.18, 0.36); },
    splash() { noise(0.4, 0.28, 2200, 350, 0.8, 'lowpass'); },
    whistle() { tone(1300, 1900, 0.18, 'sine', 0.1, 0, 9, 25); tone(1900, 1450, 0.28, 'sine', 0.1, 0.2, 9, 25); },
    step() { noise(0.05, 0.08, 320, 0, 1, 'lowpass'); },
    caught() { tone(988, 494, 0.22, 'square', 0.08); tone(220, 110, 0.4, 'triangle', 0.26, 0.04); noise(0.12, 0.12, 2000, 500, 2, 'bandpass'); },
    fanfare() { notes([523, 659, 784], 0.11, 0.12, 'triangle', 0.2); notes([659, 784, 988], 0.11, 0.12, 'square', 0.04); tone(1047, 1047, 0.6, 'triangle', 0.22, 0.36); tone(784, 784, 0.6, 'triangle', 0.12, 0.36); },
    bass() { tone(80, 42, 1.1, 'sine', 0.55); noise(0.6, 0.08, 140, 60, 1, 'lowpass'); },
    door() { tone(170, 250, 0.32, 'sawtooth', 0.025, 0, 18, 12); noise(0.3, 0.06, 500, 900, 5, 'bandpass'); noise(0.05, 0.15, 900, 0, 1, 'lowpass', 0.32); },
    record() { notes([1047, 1319, 1568, 2093], 0.06, 0.1, 'sine', 0.14); tone(2637, 2637, 0.25, 'sine', 0.06, 0.26); },
    babyphone() { tone(1000, 1000, 0.1, 'square', 0.05); tone(1320, 1320, 0.14, 'square', 0.05, 0.13); tone(1000, 1000, 0.1, 'square', 0.05, 0.4); tone(1320, 1320, 0.14, 'square', 0.05, 0.53); },
    heartbeat() { tone(62, 45, 0.13, 'sine', 0.5); tone(56, 40, 0.15, 'sine', 0.38, 0.19); },
    bell() { tone(660, 660, 0.6, 'sine', 0.22); tone(523, 523, 0.9, 'sine', 0.22, 0.38); },
    beep() { tone(2100, 2100, 0.09, 'square', 0.05); },
    coin() { tone(988, 988, 0.07, 'square', 0.06); tone(1319, 1319, 0.2, 'square', 0.06, 0.07); }
  };
  function play(name, minGap) {
    if (save.sound === false || !AU.ctx || AU.ctx.state !== 'running') return;
    const fn = SFX[name]; if (!fn) return;
    const now = AU.ctx.currentTime;
    if (AU.last[name] != null && now - AU.last[name] < (minGap || 0.05)) return;
    AU.last[name] = now;
    try { fn(); } catch (e) { fail('audio ' + name, e); }
  }
  G.audio.play = n => play(n);
  G.audio.unlock = auUnlock;
  Object.defineProperty(G.audio, 'muted', {
    configurable: true, enumerable: true,
    get() { return save.sound === false; },
    set(v) { save.sound = !v; persist(); }
  });
  G.audio.toggle = () => { save.sound = !save.sound; persist(); if (save.sound) { auUnlock(); play('pop'); } };
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* egal */ } }

  // ------------------------------------------------------------------ Daten: Shop
  const SHOP = [
    { id: 'headphones', name: 'Kopfhörer', desc: 'Einmal pro Abend überhörst du einen Ruf.', price: 30, prop: 'headphones', cons: false },
    { id: 'flowers', name: 'Blumenstrauß', desc: 'Nächster Abend: Michaela schaut seltener.', price: 15, prop: 'flowers', cons: true },
    { id: 'sneakers', name: 'Turnschuhe', desc: 'Leise Sohlen: du schleichst schneller.', price: 40, prop: 'sneakers', cons: false },
    { id: 'early', name: '„Ich muss morgen früh raus“', desc: 'Die Uhr läuft gefühlt langsamer.', price: 35, prop: null, cons: false },
    { id: 'musicbox', name: 'Spieluhr', desc: '{N} schläft länger durch.', price: 30, prop: 'musicbox', cons: false },
    { id: 'pacifier', name: 'Schnuller-Vorrat', desc: 'Stoppt einmal das Weinen.', price: 10, prop: 'pacifier', cons: true },
    { id: 'playpen', name: 'Laufgitter', desc: '{N} krabbelt nicht mehr herum.', price: 45, prop: 'playpen', cons: false },
    { id: 'grandma', name: 'Oma als Babysitterin', desc: 'Nächster Abend ohne {N} … fast.', price: 25, prop: 'grandma', cons: true }
  ];
  const SHOP_BY = {}; SHOP.forEach(s => { SHOP_BY[s.id] = s; });

  // ------------------------------------------------------------------ Daten: Sprüche
  const CAUGHT_LINES = ['Schatz, hast du kurz Zeit?', 'Ach, wo du gerade stehst …', 'Bevor du dich hinsetzt …', 'Nur ganz kurz, versprochen!',
    'Oh, gut, dass du schon auf bist!', 'Schatz? Dauert nur zwei Minuten!', 'Du, ich hätte da eine Kleinigkeit …'];
  const WIN_LINES = ['Danke, Schatz! Du bist der Beste.', 'Was würd ich nur ohne dich machen?', 'Super! Ich hab dich lieb.',
    'Perfekt! Siehst du, ging doch schnell.', 'Mein Held! Danke dir.'];
  const LOSE2_LINES = ['Ach, macht nichts. Ich hab dich trotzdem lieb.', 'Fast! Danke fürs Helfen, Schatz.', 'Halb so wild – Hauptsache zusammen.'];
  const PEEK_LINES = ['Schatz?', 'Alles gut bei dir?', 'Hm?', 'Hab ich was gehört?', 'Was machst du da?', 'Bist du in der Küche?'];
  const BABYCALL_LINES = ['Kannst du mal nach der Kleinen schauen?', 'Schatz? {N} weint – du bist dran!', 'Ich hab grad die Hände voll – schaust du nach {N}?'];
  const BABYWIN_LINES = ['Wie machst du das nur? Sie schläft wie ein Engel.', '{N} lacht – du bist ein Zauberer!', 'Danke! Sie liebt ihren Papa.'];
  const BABYLOSE_LINES = ['Na ja, sie hat dich trotzdem lieb.', 'Ich übernehm kurz. Danke, Schatz!'];
  const OUCH_LINES = ['Autsch!', 'Psst!', 'Oh nein …', 'Pssssst!'];
  const FLAVOR = ['Im Flur liegt verdächtig viel Spielzeug.', 'Der Geschirrspüler ist voll. Er weiß es. Sie weiß es.',
    'Michaela sucht schon wieder ihr Handy.', 'Heute ist Waschtag. Überall Socken.', 'GTA 6 ist installiert. Patrick hat die Konsole gestreichelt.',
    'Michaela will heute „nur kurz was besprechen“.', '{N} hat heute schon dreimal „Ba“ gesagt.', 'Der Controller ist voll geladen. Patrick auch.',
    'Michaela hat Duftkerzen gekauft. Gefahr!', 'Patrick hat den ganzen Tag an GTA 6 gedacht.'];
  const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const HOPE = {
    away: { title: 'Michaela fährt zu ihrer Mutter!', sub: 'Und nimmt {N} mit. Freie Bahn … vorerst.' },
    babysleep: { title: '{N} schläft endlich!', sub: 'Aber psst: Jedes Quietschen kann sie wecken.' },
    bath: { title: 'Michaela nimmt ein Schaumbad!', sub: 'Sie lugt nur ab und zu aus dem Bad.' },
    oma: { title: 'Oma nimmt {N}!', sub: 'Heute kein Babyalarm. Nur Michaela.' }
  };

  // ------------------------------------------------------------------ Daten: Ausreden (29)
  // Schritte: [Zeit, Befehl, a, b, c]. Befehle: m/b/o (Figur), mx, p (Patrick-Pose, holding), say (wer, Text), tv, fx, snd, dark, shake, babyphone
  const MD = BABYDOOR.x; // Michaela kommt aus der Kinderzimmertür
  const MX = MD + 45, BX = SOFA_X + 70, BTV = TV_X - 40, FY = FLOOR_Y;
  const EXCUSES = [
    { id: 'film', kind: 'house', title: 'Wir wollten doch den Film schauen!', steps: [
      [0, 'snd', 'door'], [0, 'm', { x: MD, to: MX, pose: 'point' }], [0.6, 'say', 'm', 'Schatz! Wir wollten doch heute den Film schauen!'],
      [2.5, 'p', 'sad', 'controller'], [2.6, 'say', 'p', '… den mit drei Stunden Überlänge?'],
      [4.3, 'm', { pose: 'happy' }], [4.4, 'say', 'm', 'Ich mach uns Popcorn!'], [4.4, 'fx', 'hearts', MX, FY - 170]] },
    { id: 'update', kind: 'house', title: 'Pflicht-Update: 48 GB', steps: [
      [0, 'tv', 'update'], [0, 'snd', 'beep'], [0.4, 'say', 'tv', 'Pflicht-Update: 48 GB. Noch 3 Std. 12 Min.'],
      [2.3, 'p', 'sad', 'controller'], [2.4, 'say', 'p', 'Jetzt?! JETZT?!'],
      [3.8, 'snd', 'door'], [3.8, 'm', { x: MD, to: MX, pose: 'happy' }], [4.4, 'say', 'm', 'Oh, dann hast du ja Zeit für uns!']] },
    { id: 'akku', kind: 'house', title: 'Controller-Akku leer', steps: [
      [0, 'snd', 'click'], [0.1, 'fx', 'puff', SOFA_X + 15, FY - 90], [0.3, 'p', 'sad', 'controller'],
      [0.5, 'say', 'p', 'Akku leer?! Das Kabel liegt … in der Küche.'],
      [2.7, 'say', 'off', 'Wenn du eh in die Küche gehst …'], [4.4, 'p', 'task', null], [4.5, 'say', 'p', '… nehm ich den Müll mit. Klar.']] },
    { id: 'strom', kind: 'house', title: 'Stromausfall', steps: [
      [0.2, 'snd', 'bass'], [0.3, 'dark', 1], [0.3, 'tv', 'black'], [0.8, 'say', 'p', '…'],
      [1.9, 'say', 'off', 'Ups! Ich hab nur kurz den Föhn angemacht!'], [3.9, 'say', 'p', 'Wo war nochmal der Sicherungskasten?']] },
    { id: 'oma', kind: 'house', title: 'Schwiegermutter vor der Tür', steps: [
      [0, 'snd', 'bell'], [0.5, 'o', { x: 790, to: MX - 10 }], [1.6, 'say', 'o', 'Überraschung! Ich hab Kuchen mitgebracht!'],
      [3.3, 'p', 'task', null], [3.4, 'say', 'p', 'Hallo … liebe Schwiegermama!'], [5.0, 'say', 'o', 'Und danach schauen wir Urlaubsfotos!']] },
    { id: 'schlaf', kind: 'house', title: 'Michaela ist auf dem Sofa eingeschlafen', steps: [
      [0, 'm', { x: MD, to: SOFA_X - 55, pose: 'sleep' }], [0.5, 'say', 'm', 'Ich setz mich nur gaaanz kurz zu dir …'],
      [3.0, 'say', 'p', '(flüstert) Sie schläft …'], [4.5, 'p', 'sit', null], [4.6, 'say', 'p', 'Ich kann sie doch jetzt nicht wecken.'],
      [4.6, 'fx', 'hearts', SOFA_X - 25, FY - 150]] },
    { id: 'wlan', kind: 'house', title: 'Das WLAN ist weg', steps: [
      [0, 'tv', 'black'], [0.2, 'say', 'p', 'Verbindung verloren?!'], [1.8, 'snd', 'door'], [1.8, 'm', { x: MD, to: MX, pose: 'happy' }],
      [2.4, 'say', 'm', 'Ich hab den Router ausgesteckt – für die Lichterkette! Schön, oder?'], [2.4, 'fx', 'sparkle', MX, FY - 180],
      [4.6, 'p', 'sad', 'controller'], [4.7, 'say', 'p', '… wunderschön, Schatz.']] },
    { id: 'paket', kind: 'house', title: 'Der Paketbote klingelt', steps: [
      [0, 'snd', 'bell'], [0.6, 'say', 'off', 'Schaaatz? Machst du auf? Ich hab Gesichtsmaske drauf!'],
      [2.7, 'p', 'task', null], [2.8, 'say', 'p', 'Ein Paket … für die Nachbarn.'], [4.4, 'say', 'off', 'Bringst du’s gleich rüber? Die sind so nett!']] },
    { id: 'waesche', kind: 'house', title: 'Die Waschmaschine piept', steps: [
      [0, 'snd', 'beep'], [0.35, 'snd', 'beep'], [0.7, 'snd', 'beep'], [1.0, 'say', 'off', 'Die Wäsche ist fertig! Die muss sofort raus, sonst müffelt sie!'],
      [3.1, 'p', 'task', null], [3.2, 'say', 'p', 'Sofort-sofort? Oder 99-Prozent-sofort?'], [4.8, 'say', 'off', 'Sofort-sofort! ♥']] },
    { id: 'urlaub', kind: 'house', title: 'Urlaubsplanung, jetzt sofort', steps: [
      [0, 'm', { x: MD, to: MX + 15, pose: 'happy', holding: 'phone' }], [0.8, 'say', 'm', 'Schau mal! Ferienhäuser! Ich hab nur 40 Tabs offen.'],
      [2.8, 'say', 'p', '… vierzig?'], [4.2, 'p', 'task', null], [4.3, 'say', 'm', 'Und alle haben einen Pool! Komm, wir gehen sie durch.']] },
    { id: 'muell', kind: 'house', title: 'Morgen ist Müllabfuhr', steps: [
      [0, 'snd', 'door'], [0, 'm', { x: MD, to: MX, pose: 'point' }], [0.6, 'say', 'm', 'Ach, morgen ist Müllabfuhr! Die Tonne muss noch raus.'],
      [2.7, 'p', 'task', 'trash'], [2.8, 'say', 'p', 'Die Tonne. Natürlich. Die Tonne.'], [4.3, 'm', { pose: 'happy' }], [4.4, 'say', 'm', 'Du bist mein Held!']] },
    { id: 'mitspielen', kind: 'house', title: 'Michaela will auch mal', steps: [
      [0, 'm', { x: MD, to: SOFA_X - 55, pose: 'happy' }], [0.8, 'say', 'm', 'Darf ich auch mal? Wie geht das?'],
      [2.5, 'p', 'sit', null], [2.5, 'm', { holding: 'controller' }], [2.7, 'say', 'p', 'Du drückst … ja, genau, den da.'],
      [4.3, 'say', 'm', 'Ooh, ein Pferd! Ich reite jetzt einfach ein bisschen herum.']] },
    { id: 'steuer', kind: 'house', title: 'Die Steuererklärung', steps: [
      [0, 'snd', 'door'], [0, 'm', { x: MD, to: MX, pose: 'point' }], [0.6, 'say', 'm', 'Schatz! Die Steuererklärung muss bis morgen raus!'],
      [2.6, 'p', 'caught', null], [2.7, 'say', 'p', 'Bis MORGEN?!'], [4.0, 'm', { pose: 'happy' }], [4.1, 'say', 'm', 'Ich koch uns Tee. Wird gemütlich!']] },
    { id: 'rauch', kind: 'house', title: 'Der Rauchmelder piept', steps: [
      [0, 'snd', 'beep'], [1.2, 'snd', 'beep'], [1.3, 'say', 'p', '… war das …?'], [2.4, 'snd', 'beep'],
      [2.6, 'say', 'off', 'Der Rauchmelder piept wieder! Du kommst doch so gut hoch, Schatz!'],
      [4.7, 'p', 'task', null], [4.7, 'snd', 'beep'], [4.8, 'say', 'p', 'Ich hol die Leiter.']] },
    { id: 'spinne', kind: 'house', title: 'Spinnen-Alarm im Bad', steps: [
      [0.2, 'say', 'off', 'SCHAAATZ! SPINNE! SO GROSS!'], [0.2, 'shake', 8], [0.3, 'p', 'caught', null],
      [2.2, 'p', 'cheer', null], [2.3, 'say', 'p', 'Ich komme, mein Schatz!'], [3.9, 'say', 'off', 'Aber tu ihr nicht weh! Bring sie raus!']] },
    { id: 'video', kind: 'house', title: 'Videoanruf von der Schwiegermama', steps: [
      [0, 'm', { x: MD, to: MX + 15, pose: 'happy', holding: 'phone' }], [0.7, 'say', 'm', 'Mama ist am Telefon! Sag mal Hallo!'],
      [2.5, 'p', 'task', null], [2.6, 'say', 'p', 'Hallo! Ja … mir geht’s gut … ja, ich esse genug.'],
      [4.6, 'say', 'm', 'Sie will dir noch ihre neuen Gardinen zeigen.']] },
    { id: 'pizza', kind: 'house', title: 'Heißhunger auf Pizza', steps: [
      [0, 'm', { x: MD, to: MX, pose: 'happy' }], [0.6, 'say', 'm', 'Ich hätte sooo Lust auf Pizza.'], [2.2, 'say', 'p', 'Ich bestell uns eine!'],
      [3.7, 'say', 'm', 'Von dem kleinen Laden. Der, der nicht liefert.'], [5.2, 'p', 'task', null]] },
    { id: 'zurueck', kind: 'house', hope: 'away', title: '„Ich bin früher zurück!“', steps: [
      [0, 'snd', 'door'], [0.3, 'm', { x: 790, to: MX, pose: 'holdBaby' }], [1.4, 'say', 'm', 'Überraschung! Wir sind früher zurück!'],
      [1.4, 'fx', 'hearts', MX, FY - 170], [3.0, 'p', 'freeze', null], [3.1, 'say', 'p', 'Wie … schön!'], [4.5, 'say', 'm', 'Wir haben dich so vermisst!']] },
    // ---- Baby
    { id: 'wach', kind: 'baby', title: '{N} wacht genau jetzt auf', steps: [
      [0, 'snd', 'babyphone'], [0, 'babyphone', 1], [0.9, 'snd', 'cry'], [1.0, 'say', 'off', 'Uäääh!'],
      [2.6, 'm', { x: MD, to: MX, pose: 'call' }], [2.9, 'say', 'm', 'Schatz? Du bist dran – ich war gestern!'], [4.6, 'p', 'sad', 'controller']] },
    { id: 'sabber', kind: 'baby', title: 'Controller angesabbert', steps: [
      [0, 'b', { x: 820, to: BX, pose: 'drool' }], [0.3, 'say', 'p', 'Was krabbelt denn da …?'], [2.4, 'p', 'sit', null],
      [2.4, 'b', { holding: 'controller' }], [2.4, 'snd', 'squeak'], [2.6, 'say', 'b', 'Ba-ba-ba!'],
      [4.1, 'say', 'p', 'Der Controller ist … angesabbert. Komplett.'], [4.1, 'fx', 'sparkle', BX, FY - 40]] },
    { id: 'aus', kind: 'baby', title: '{N} drückt den Ausschaltknopf', steps: [
      [0, 'b', { x: 820, to: BTV, pose: 'laugh' }], [0.3, 'say', 'p', 'Nicht … nicht zur Konsole …'],
      [2.9, 'snd', 'click'], [2.9, 'tv', 'off'], [3.0, 'say', 'b', 'Ba!'], [3.3, 'p', 'sad', 'controller'], [3.4, 'say', 'p', 'NEIIIN! Bei 99 Prozent!']] },
    { id: 'windel', kind: 'baby', title: 'Volle Windel', steps: [
      [0, 'b', { x: 820, to: BX, pose: 'sit' }], [1.9, 'fx', 'stink', BX, FY - 50], [2.0, 'say', 'p', 'Riechst du das auch?'],
      [2.4, 'fx', 'stink', BX, FY - 50], [3.3, 'm', { x: MD, to: MX, pose: 'point' }], [3.7, 'say', 'm', 'Oh ja. Du bist dran, Schatz!'],
      [3.7, 'fx', 'stink', BX, FY - 50], [5.2, 'p', 'task', null]] },
    { id: 'papa', kind: 'baby', title: 'Sie hat zum ersten Mal Papa gesagt!', steps: [
      [0, 'b', { x: 820, to: BX, pose: 'sit' }], [2.0, 'b', { pose: 'laugh' }], [2.1, 'say', 'b', 'Pa … pa!'], [2.4, 'fx', 'hearts', BX, FY - 70],
      [2.7, 'p', 'cheer', null], [2.8, 'say', 'p', 'Hast du das gehört?! PAPA!'], [3.0, 'fx', 'hearts', SOFA_X, FY - 170], [3.0, 'snd', 'laugh'],
      [4.6, 'm', { x: MD, to: MX, pose: 'happy' }], [4.8, 'say', 'm', 'Endlich! GTA läuft ja nicht weg.'], [4.8, 'fx', 'hearts', MX, FY - 170]] },
    { id: 'zahn', kind: 'baby', title: 'Der erste Zahn kommt', steps: [
      [0, 'b', { x: 820, to: BX, pose: 'cry' }], [0.5, 'snd', 'cry'], [1.8, 'fx', 'tears', BX, FY - 50],
      [2.0, 'm', { x: MD, to: MX, pose: 'call' }], [2.4, 'say', 'm', 'Der erste Zahn! Holst du den Beißring aus dem Kühlschrank?'],
      [4.5, 'p', 'task', null], [4.6, 'say', 'p', 'Der Kühlschrank. In der Küche. Ganz links.']] },
    { id: 'kuschel', kind: 'baby', title: 'Sie schläft nur bei Papa ein', steps: [
      [0, 'm', { x: MD, to: MX + 15, pose: 'holdBaby' }], [0.8, 'say', 'm', '{N} will heute nur bei Papa einschlafen.'],
      [2.7, 'm', { pose: 'happy' }], [2.7, 'b', { x: SOFA_X + 45, y: -48, pose: 'sleep' }], [2.8, 'p', 'sit', null],
      [3.3, 'say', 'p', '(flüstert) Okay … ich beweg mich nie wieder.'], [3.3, 'fx', 'hearts', SOFA_X + 30, FY - 150]] },
    { id: 'klotz', kind: 'baby', title: 'Bauklotz im Laufwerk', steps: [
      [0, 'b', { x: 820, to: BTV, pose: 'laugh' }], [2.7, 'snd', 'click'], [2.8, 'tv', 'black'], [2.9, 'say', 'b', 'Da!'],
      [3.6, 'p', 'caught', null], [3.7, 'say', 'p', 'Warum ist da ein Bauklotz im Laufwerk?!'], [5.3, 'say', 'b', 'Ba-ba!']] },
    { id: 'flasche', kind: 'baby', title: 'Fläschchen-Zeit', steps: [
      [0, 'snd', 'babyphone'], [0, 'babyphone', 1], [0.8, 'snd', 'cry'], [0.9, 'say', 'off', 'Uäh … uäh …'],
      [2.3, 'm', { x: MD, to: MX, pose: 'happy', holding: 'bottle' }], [2.8, 'say', 'm', 'Fläschchen-Zeit! Machst du heute? Du machst das so schön.'],
      [4.8, 'p', 'task', null]] },
    { id: 'spuck', kind: 'baby', title: 'Bäuerchen mit Extra', steps: [
      [0, 'm', { x: MD, to: SOFA_X - 60, pose: 'holdBaby' }], [0.9, 'say', 'm', 'Halt sie mal kurz!'],
      [1.9, 'm', { to: MD, pose: 'idle', hide: true }], [1.9, 'b', { x: SOFA_X + 45, y: -48, pose: 'laugh' }], [1.9, 'p', 'sit', null],
      [2.8, 'snd', 'splash'], [2.8, 'fx', 'puff', SOFA_X + 20, FY - 120], [3.0, 'say', 'p', 'Mein Shirt …'],
      [4.4, 'say', 'off', 'Spucktuch! Ich bring ein Spucktuch!']] },
    { id: 'lied', kind: 'baby', title: 'Nur Papas Lied hilft', steps: [
      [0, 'snd', 'babyphone'], [0, 'babyphone', 1], [0.8, 'snd', 'cry'], [0.9, 'say', 'off', 'Uäääh!'],
      [2.2, 'm', { x: MD, to: MX, pose: 'call' }], [2.5, 'say', 'm', 'Ich hab alles probiert. {N} will nur dein Lied!'],
      [4.5, 'p', 'task', null], [4.5, 'fx', 'notes', SOFA_X, FY - 170], [4.6, 'say', 'p', 'Laaa-lee-luuu …']] }
  ];
  const EX_BY = {}; EXCUSES.forEach((e, i) => { e.no = i + 1; EX_BY[e.id] = e; });

  // ------------------------------------------------------------------ Spielzustand
  const S = {
    state: 'title', back: 'title', t: 0, st: 0, timeScale: 1, slow: 1, paused: false,
    evening: 1, diff: 0, cfg: null, clock: 0,
    px: START_X, hopY: 0, hop: null, moving: false, wasMoving: false, pose: 'idle', poseT: 0, pHolding: null,
    walkT: 0, stepT: 0, whistleCD: 0, susp: 0, suspHold: 0, lastTap: -9, exclaimT: -9, holdAny: false,
    mich: { mode: 'hidden', door: DOORS[0], target: null, x: 0, t: 0, timer: 5, warn: 1, dur: 2, facing: 1, sees: false },
    baby: { mode: 'none', x: 500, tx: 500, t: 0, pose: 'sit', facing: 1, cd: 0, pointT: -1, laughT: 0, pause: 0, warn: 0, cryT: 30, hasCtrl: false, theft: 0, theftAt: 999 },
    doors: {}, doorTarget: {}, babyphone: 0,
    toys: [], bubbles: [], floaters: [],
    hope: 0, wins: 0, losses: 0, chain: 0, headphonesLeft: 0, recentMg: [], lastExcuse: null, forceExcuse: null,
    cut: null, mg: null, fin: null, result: null, toast: null,
    camX: 0, zoom: 1, shake: 0, albumSel: null, shopShake: null, introLines: null, noCtrlSaid: false
  };
  DOORS.forEach(d => { S.doors[d.id] = 0; S.doorTarget[d.id] = 0; });
  // „View“ = was gezeichnet wird (wird von Sneak/Finale gefüllt)
  const V = {
    pat: { x: START_X, y: 0, pose: 'idle', holding: null, facing: 1, vis: true },
    mich: { vis: false, x: 0, pose: 'peek', behind: true, facing: 1, holding: null },
    baby: { vis: false, x: 0, y: 0, pose: 'sit', facing: 1, holding: null, pen: false },
    oma: { vis: false, x: 0, facing: 1 },
    tv: 'off', tvP: 0, tvOn: 0, dark: 0
  };

  // ------------------------------------------------------------------ Eingabe
  const ptrs = new Map();
  let btns = [], btnsNext = [];
  let pressedBtn = null;
  let LX = 0, LY = 0;
  function toLogical(cx, cy) {
    const r = canvas.getBoundingClientRect();
    LX = (cx - r.left - view.ox) / view.scale;
    LY = (cy - r.top - view.oy) / view.scale;
  }
  function regBtn(id, x, y, w, h, fn) { btnsNext.push({ id, x, y, w, h, fn }); }
  function hitBtn(x, y) {
    for (let i = btns.length - 1; i >= 0; i--) {
      const b = btns[i];
      if (S.paused && b.id.indexOf('pz') !== 0) continue;
      if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) return b;
    }
    return null;
  }
  function realNow() { return performance.now() / 1000; }

  function onDown(id, x, y) {
    auUnlock();
    const b = hitBtn(x, y);
    const rec = { x, y, sx: x, sy: y, t: realNow(), btn: b ? b.id : null, game: false };
    ptrs.set(id, rec);
    if (b) { pressedBtn = b.id; return; }
    if (S.paused) return;
    switch (S.state) {
      case 'sneak': rec.game = true; break;
      case 'mg': if (S.mg && S.mg.ready <= 0 && !S.mg.done) call(S.mg.inst, 'down', x, y); break;
      case 'cut': cutTap(); break;
      case 'finale': finaleTap(); break;
      case 'album': if (S.albumSel) S.albumSel = null; break;
      default: break;
    }
  }
  function onMove(id, x, y) {
    const rec = ptrs.get(id);
    if (rec) { rec.x = x; rec.y = y; }
    if (S.paused) return;
    if (S.state === 'mg' && S.mg && S.mg.ready <= 0 && !S.mg.done && rec && !rec.btn) call(S.mg.inst, 'move', x, y);
  }
  function onUp(id, x, y, cancel) {
    const rec = ptrs.get(id);
    ptrs.delete(id);
    if (!rec) return;
    if (rec.btn) {
      const b = hitBtn(x, y);
      pressedBtn = null;
      if (!cancel && b && b.id === rec.btn) { play('click'); try { b.fn(); } catch (e) { fail('button ' + b.id, e); } }
      return;
    }
    if (S.paused) return;
    if (S.state === 'mg' && S.mg && S.mg.ready <= 0 && !S.mg.done) call(S.mg.inst, 'up', x, y);
    if (S.state === 'sneak' && rec.game && !cancel) {
      const dur = realNow() - rec.t;
      const dd = Math.abs(x - rec.sx) + Math.abs(y - rec.sy);
      if (dur < 0.18 && dd < 30) sneakTap();
    }
  }
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
    toLogical(e.clientX, e.clientY); onDown(e.pointerId, LX, LY);
  }, { passive: false });
  canvas.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; e.preventDefault(); toLogical(e.clientX, e.clientY); onMove(e.pointerId, LX, LY); }, { passive: false });
  canvas.addEventListener('pointerup', e => { e.preventDefault(); toLogical(e.clientX, e.clientY); onUp(e.pointerId, LX, LY, false); }, { passive: false });
  canvas.addEventListener('pointercancel', e => { toLogical(e.clientX, e.clientY); onUp(e.pointerId, LX, LY, true); });
  const stop = e => { if (e.cancelable) e.preventDefault(); };
  document.addEventListener('touchmove', stop, { passive: false });
  document.addEventListener('touchstart', e => { if (e.touches && e.touches.length > 1) stop(e); }, { passive: false });
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('dblclick', stop, { passive: false });
  document.addEventListener('contextmenu', stop);
  document.addEventListener('wheel', e => { if (e.ctrlKey) stop(e); }, { passive: false });
  // Tastatur (Desktop): Leertaste = halten
  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); onDown('key', W / 2, 400); }
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  });
  window.addEventListener('keyup', e => { if (e.code === 'Space') { e.preventDefault(); onUp('key', W / 2, 400, false); } });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (isPlaying()) S.paused = true;
      ptrs.clear();
      if (AU.ctx && AU.ctx.state === 'running') { try { AU.ctx.suspend(); } catch (e) { /* egal */ } }
    } else if (AU.ctx && AU.ctx.state !== 'running') { try { AU.ctx.resume(); } catch (e) { /* egal */ } }
    lastFrame = 0;
  });
  window.addEventListener('blur', () => { if (isPlaying()) S.paused = true; ptrs.clear(); });
  function isPlaying() { return S.state === 'sneak' || S.state === 'mg' || S.state === 'cut' || S.state === 'finale'; }
  function togglePause() { if (isPlaying()) { S.paused = !S.paused; ptrs.clear(); } }
  function holdActive() {
    const now = realNow();
    for (const r of ptrs.values()) if (r.game && now - r.t > 0.12) return true;
    return false;
  }

  // ------------------------------------------------------------------ Zeichen-Wrapper mit Fallbacks
  function setFont(size, weight) { ctx.font = (weight || 700) + ' ' + size + 'px ' + G.FONT; }
  function uText(str, x, y, o) {
    if (!o) o = { baseline: 'middle' }; else if (o.baseline == null) o.baseline = 'middle';
    if (call(G.ui, 'text', ctx, str, x, y, o) !== NOPE) return;
    o = o || {};
    ctx.save();
    setFont(o.size || 18, o.weight || 700);
    ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.baseline || 'middle';
    if (o.outline) { ctx.lineWidth = Math.max(2, (o.size || 18) / 5); ctx.strokeStyle = o.outline; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y, o.maxW); }
    ctx.fillStyle = o.color || C.ink; ctx.fillText(str, x, y, o.maxW);
    ctx.restore();
  }
  function uPanel(x, y, w, h, o) {
    if (call(G.ui, 'panel', ctx, x, y, w, h, o) !== NOPE) return;
    ctx.save(); G.roundRect(ctx, x, y, w, h, (o && o.r) || 16);
    ctx.fillStyle = (o && o.fill) || C.cream; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.outline; ctx.stroke(); ctx.restore();
  }
  function uButton(x, y, w, h, label, o) {
    if (call(G.ui, 'button', ctx, x, y, w, h, label, o) !== NOPE) return;
    const p = o && o.pressed;
    uPanel(x, y + (p ? 3 : 0), w, h, { fill: (o && o.fill) || C.accent, r: 14 });
    uText(label, x + w / 2, y + h / 2 + (p ? 3 : 0), { size: (o && o.size) || 20, color: '#fff', align: 'center', weight: 800, maxW: w - 16 });
  }
  function uBar(x, y, w, h, v, o) {
    if (call(G.ui, 'bar', ctx, x, y, w, h, v, o) !== NOPE) return;
    ctx.save();
    G.roundRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = (o && o.bg) || '#e6dccd'; ctx.fill();
    if (v > 0) { G.roundRect(ctx, x, y, Math.max(h, w * clamp(v, 0, 1)), h, h / 2); ctx.fillStyle = (o && o.fill) || C.good; ctx.fill(); }
    G.roundRect(ctx, x, y, w, h, h / 2); ctx.lineWidth = 2.5; ctx.strokeStyle = C.outline; ctx.stroke();
    if (o && o.marker != null && o.marker > 0) { const mx = x + w * o.marker; ctx.fillStyle = C.outline; ctx.fillRect(mx - 1.5, y - 4, 3, h + 8); }
    ctx.restore();
    if (o && o.label) uText(o.label, x + w / 2, y + h / 2, { size: o.labelSize || 14, weight: 900, align: 'center', color: '#fff', outline: C.outline });
  }
  function uClock(cx, cy, r, minutes) {
    if (call(G.ui, 'clock', ctx, cx, cy, r, minutes) !== NOPE) return;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.outline; ctx.stroke();
    const hAng = ((6 + minutes / 60) / 12) * TAU - Math.PI / 2, mAng = (minutes / 60) * TAU - Math.PI / 2;
    ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hAng) * r * 0.5, cy + Math.sin(hAng) * r * 0.5); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(mAng) * r * 0.8, cy + Math.sin(mAng) * r * 0.8); ctx.stroke();
    ctx.restore();
  }
  function uCoin(cx, cy, r) {
    if (call(G.ui, 'coin', ctx, cx, cy, r) !== NOPE) return;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = C.warn; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.outline; ctx.stroke();
    ctx.fillStyle = C.accent; setFont(r * 1.2, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', cx, cy + 1); ctx.restore();
  }
  function uIcon(name, cx, cy, size) {
    if (call(G.ui, 'icon', ctx, name, cx, cy, size) !== NOPE) return;
    const g = { sound: '♪', mute: '×', pause: 'II', shop: '$', album: '▤', play: '▶', back: '◀', lock: '🔒' }[name] || '?';
    uText(g, cx, cy, { size: size * 0.8, align: 'center', color: C.ink, weight: 900 });
  }
  function fxSpawn(kind, x, y, layer) { call(G.fx, 'spawn', kind, x, y, layer || 'world'); }
  function fxSpeech(x, y, text, o) {
    if (call(G.fx, 'speech', ctx, x, y, text, o) !== NOPE) return;
    const lines = wrap(text, (o && o.maxW) || 200, 15, 700);
    const w = 0; let mw = 0;
    setFont(15, 700); for (const l of lines) mw = Math.max(mw, ctx.measureText(l).width);
    const bw = mw + 20 + w, bh = lines.length * 18 + 12;
    const bx = clamp(x - bw / 2, S.camX + 4, S.camX + W - bw - 4), by = y - bh - 12;
    uPanel(bx, by, bw, bh, { fill: '#fff', r: 10 });
    for (let i = 0; i < lines.length; i++) uText(lines[i], bx + bw / 2, by + 15 + i * 18, { size: 15, align: 'center' });
  }

  // Figuren
  const OP = { t: 0, pose: 'idle', facing: 1, scale: 1, holding: null, alpha: 1, glasses: false };
  const OM = { t: 0, pose: 'peek', facing: 1, scale: 1, holding: null, alpha: 1, glasses: false };
  const OB = { t: 0, pose: 'sit', facing: 1, scale: 1, holding: null, alpha: 1 };
  function fbFig(x, y, o, color, h, dx) {
    ctx.save(); h *= (o && o.scale) || 1;
    ctx.fillStyle = color; ctx.strokeStyle = C.outline; ctx.lineWidth = 3;
    G.roundRect(ctx, x - h * 0.2, y - h * 0.6, h * 0.4, h * 0.6, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + (dx || 0), y - h * 0.78, h * 0.2, 0, TAU); ctx.fillStyle = C.skin; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawPatrick(x, y, pose, holding, facing, scale) {
    OP.t = S.t; OP.pose = pose; OP.holding = holding || null; OP.facing = facing || 1; OP.scale = scale || 1;
    if (call(G.art, 'drawPatrick', ctx, x, y, OP) === NOPE) fbFig(x, y, OP, C.patrick, 160);
  }
  function drawMichaela(x, y, pose, facing, holding, glasses, scale) {
    OM.t = S.t; OM.pose = pose; OM.facing = facing || 1; OM.holding = holding || null; OM.glasses = !!glasses; OM.scale = scale || 1;
    if (call(G.art, 'drawMichaela', ctx, x, y, OM) === NOPE) fbFig(x, y, OM, C.michaela, 150);
  }
  function drawBaby(x, y, pose, facing, scale) {
    OB.t = S.t; OB.pose = pose; OB.facing = facing || 1; OB.scale = scale || 1;
    if (call(G.art, 'drawBaby', ctx, x, y, OB) === NOPE) fbFig(x, y, OB, C.baby, 60);
  }
  function drawProp(type, x, y, o) {
    if (call(G.scene, 'drawProp', ctx, type, x, y, o || PROPO) === NOPE) {
      ctx.save(); ctx.fillStyle = C.furniture; ctx.strokeStyle = C.outline; ctx.lineWidth = 2;
      G.roundRect(ctx, x - 14, y - 24, 28, 24, 6); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  const PROPO = { t: 0 };
  function drawPortrait(who, cx, cy, size, expr, glasses) {
    if (call(G.art, 'drawPortrait', ctx, who, cx, cy, size, expr, { t: S.t, glasses: !!glasses }) === NOPE) {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, TAU);
      ctx.fillStyle = who === 'baby' ? C.baby : who === 'michaela' ? C.michaela : C.patrick; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = C.outline; ctx.stroke(); ctx.restore();
    }
  }

  // Text umbrechen (gecacht)
  const wrapCache = new Map();
  function wrap(str, maxW, size, weight) {
    const key = str + '|' + maxW + '|' + size + '|' + (weight || 700);
    let res = wrapCache.get(key);
    if (res) return res;
    ctx.save(); setFont(size, weight || 700);
    res = [];
    const paras = String(str).split('\n');
    for (const p of paras) {
      const words = p.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) { res.push(line); line = w; } else line = test;
      }
      res.push(line);
    }
    ctx.restore();
    if (wrapCache.size > 600) wrapCache.clear();
    wrapCache.set(key, res);
    return res;
  }
  function textBlock(str, x, y, maxW, o, lh) {
    const lines = wrap(str, maxW, o.size || 16, o.weight || 700);
    lh = lh || (o.size || 16) * 1.25;
    for (let i = 0; i < lines.length; i++) uText(lines[i], x, y + i * lh, o);
    return lines.length * lh;
  }

  // Icons als Bitmap cachen (Props/Porträts), damit Shop/Album/HUD günstig zeichnen
  const bmpCache = new Map();
  function bitmap(key, drawFn) {
    if (bmpCache.has(key)) return bmpCache.get(key);
    let res = null;
    try {
      const K = 2, L = 320;
      const cv = document.createElement('canvas'); cv.width = cv.height = L * K;
      const c = cv.getContext('2d'); c.scale(K, K);
      const ok = drawFn(c, L / 2, L * 0.85);
      if (ok !== false) {
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
        for (let y = 0; y < cv.height; y += 2) {
          for (let x = 0; x < cv.width; x += 2) {
            if (d[(y * cv.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
        }
        if (x1 > x0 && y1 > y0) {
          x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(cv.width - 1, x1 + 2); y1 = Math.min(cv.height - 1, y1 + 2);
          const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
          out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
          res = out;
        }
      }
    } catch (e) { fail('bitmap ' + key, e); }
    bmpCache.set(key, res);
    return res;
  }
  function propIcon(type) {
    return bitmap('prop:' + type, (c, x, y) => {
      if (!has(G.scene, 'drawProp')) return false;
      try { G.scene.drawProp(c, type, x, y, { t: 0 }); } catch (e) { fail('drawProp ' + type, e); return false; }
      return true;
    });
  }
  function clockIcon() {
    return bitmap('clockicon', (c, x, y) => {
      if (!has(G.ui, 'clock')) return false;
      try { G.ui.clock(c, x, y - 60, 50, 0); } catch (e) { return false; }
      return true;
    });
  }
  function portraitIcon(who, expr) {
    return bitmap('por:' + who + expr, (c, x) => {
      if (!has(G.art, 'drawPortrait')) return false;
      try { G.art.drawPortrait(c, who, x, 160, 140, expr, { t: 0.3 }); } catch (e) { return false; }
      return true;
    });
  }
  function drawBmp(bmp, cx, cy, box) {
    if (!bmp) return false;
    const s = box / Math.max(bmp.width, bmp.height);
    ctx.drawImage(bmp, cx - bmp.width * s / 2, cy - bmp.height * s / 2, bmp.width * s, bmp.height * s);
    return true;
  }
  function itemIcon(item, cx, cy, box) {
    let ok = false;
    if (item.prop) ok = drawBmp(propIcon(item.prop), cx, cy, box);
    else ok = drawBmp(clockIcon(), cx, cy, box * 0.9);
    if (!ok) { if (item.prop) drawProp(item.prop, cx, cy + box / 2); else uClock(cx, cy, box * 0.4, 0); }
  }

  // ------------------------------------------------------------------ Hilfsfunktionen Spiel
  function fmtPct(p) {
    const v = clamp(p, 0, 0.99999) * 100;
    let s;
    if (v >= 99.9) s = (Math.floor(v * 1000 + 1e-6) / 1000).toFixed(3);
    else if (v >= 99) s = (Math.floor(v * 100 + 1e-6) / 100).toFixed(2);
    else s = (Math.floor(v * 10 + 1e-6) / 10).toFixed(1);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s.replace('.', ',') + ' %';
  }
  function fmtTime(min) {
    const m = Math.floor(clamp(min, 0, CLOCK_END));
    const h = 18 + Math.floor(m / 60), mm = m % 60;
    return h + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function addCoins(n, x, y) {
    save.coins += n; persist();
    S.floaters.push({ text: '+' + n, x: x == null ? 140 : x, y: y == null ? 82 : y, t: 0 });
    play('coin');
  }
  // Lesezeit: Texte bleiben lange genug stehen (ca. 15 Zeichen pro Sekunde + Grundzeit)
  const TEXT_SLOW = 1.6;
  function readTime(text) { return 1.4 + 0.065 * String(text || '').length; }
  function toast(text, dur) { text = tx(text); S.toast = { text, t: 0, dur: Math.max((dur || 2.2) * 1.5, readTime(text)) }; }
  function addBubble(who, text, life) {
    text = tx(text);
    for (let i = S.bubbles.length - 1; i >= 0; i--) if (S.bubbles[i].who === who) S.bubbles.splice(i, 1);
    S.bubbles.push({ who, text, t: 0, life: Math.max((life || 2) * TEXT_SLOW, readTime(text)) });
    if (S.bubbles.length > 3) S.bubbles.shift();
  }
  let AX = 0, AY = 0;
  function anchor(who) {
    switch (who) {
      case 'p': AX = V.pat.x; AY = FLOOR_Y + V.pat.y - (isSitting(V.pat.pose) ? 140 : 172); break;
      case 'm': AX = V.mich.x; AY = FLOOR_Y - (V.mich.pose === 'sleep' ? 125 : 162); break;
      case 'b': AX = V.baby.x; AY = FLOOR_Y + V.baby.y - 64; break;
      case 'o': AX = V.oma.x; AY = FLOOR_Y - 120; break;
      case 'tv': AX = TV_X; AY = FLOOR_Y - 215; break;
      case 'off': default: {
        let d = BABYDOOR;
        if (S.state !== 'finale' && S.state !== 'result') d = nearestDoor(S.px);
        AX = d.x; AY = FLOOR_Y - 236; break;
      }
    }
  }
  function isSitting(p) { return p === 'sit' || p === 'play'; }
  function nearestDoor(x) {
    let best = DOORS[0], bd = 1e9;
    for (const d of DOORS) { const dd = Math.abs(d.x - x); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }

  // ------------------------------------------------------------------ Abend aufsetzen
  function setupEvening(n) {
    n = Math.max(1, Math.floor(n || 1));
    S.evening = n; S.diff = clamp((n - 1) / 10, 0, 1);
    const hopeTypes = ['away', 'babysleep', 'bath', 'oma'];
    const hope = (n % 4 === 0) ? hopeTypes[(n / 4 - 1) % 4] : null;
    const cfg = { hope, glasses: false, babyMode: 'sleep', babyLater: null, cries: true, toys: 1, flowers: false, oma: false, theft: false, flavor: '' };
    cfg.glasses = n >= 3 && hope !== 'bath' && Math.random() < 0.35;
    if (n === 1) { cfg.babyMode = 'sleep'; cfg.cries = false; }
    else if (n === 2) cfg.babyMode = 'sit';
    else { const r = Math.random(); cfg.babyMode = r < 0.5 ? 'crawl' : r < 0.75 ? 'sit' : 'sleep'; }
    if (hope === 'babysleep') { cfg.babyMode = 'sleep'; cfg.cries = true; }
    if (hope === 'oma') cfg.babyMode = 'none';
    if (hope === 'away') { cfg.babyLater = cfg.babyMode === 'crawl' ? 'sit' : (cfg.babyMode === 'sleep' ? 'sit' : cfg.babyMode); cfg.babyMode = 'none'; }
    if (cfg.babyMode === 'crawl' && save.owned.playpen) cfg.babyMode = 'pen';
    if (save.cons.flowers > 0) { save.cons.flowers--; cfg.flowers = true; }
    if (save.cons.grandma > 0 && cfg.babyMode !== 'none') { save.cons.grandma--; cfg.oma = true; cfg.babyLater = cfg.babyMode === 'pen' ? 'pen' : 'sit'; cfg.babyMode = 'none'; }
    cfg.toys = n === 1 ? 1 : Math.min(5, 1 + Math.floor(n / 2)) + (hope === 'babysleep' ? 1 : 0);
    cfg.theft = cfg.babyMode === 'crawl' && n >= 3 && Math.random() < 0.4;
    cfg.flavor = tx(pick(FLAVOR));
    S.cfg = cfg;
    persist();

    S.clock = 0; S.px = START_X; S.hop = null; S.hopY = 0; S.moving = false; S.wasMoving = false; S.pose = 'idle'; S.poseT = 0; S.pHolding = null;
    S.whistleCD = 0; S.susp = 0; S.suspHold = 0; S.lastTap = -9; S.exclaimT = -9; S.walkT = 0; S.stepT = 0;
    S.hope = 0; S.wins = 0; S.losses = 0; S.chain = 0; S.headphonesLeft = save.owned.headphones ? 1 : 0;
    S.cut = null; S.mg = null; S.fin = null; S.result = null; S.bubbles.length = 0; S.noCtrlSaid = false;
    S.camX = 0; S.zoom = 1; S.shake = 0; S.babyphone = 0; S.slow = 1;
    DOORS.forEach(d => { S.doors[d.id] = 0; S.doorTarget[d.id] = 0; });
    const m = S.mich;
    m.mode = hope === 'away' ? 'away' : 'hidden'; m.t = 0; m.timer = n === 1 ? 5 : 3.5; m.sees = false; m.door = DOORS[0]; m.target = null;
    setupBaby(cfg.babyMode, true);
    // Spielzeug verteilen
    S.toys.length = 0;
    const types = ['duck', 'blocks', 'rattle', 'car'];
    let tries = 0;
    while (S.toys.length < cfg.toys && tries++ < 200) {
      const x = rand(270, SOFA_X - 70);
      if (S.toys.some(t => Math.abs(t.x - x) < 130)) continue;
      if (n === 1 && x < 330) continue;
      S.toys.push({ type: pick(types), x, done: false, squash: 0 });
    }
    S.toys.sort((a, b) => a.x - b.x);
    buildIntro();
  }
  function setupBaby(mode, fresh) {
    const b = S.baby;
    b.mode = mode; b.t = 0; b.cd = fresh ? 2 : 4; b.pointT = -1; b.laughT = 0; b.pause = rand(1, 3); b.warn = 0;
    b.hasCtrl = false; b.facing = -1; b.pose = 'sit';
    b.cryT = rand(20, 38) * (save.owned.musicbox ? 1.7 : 1) * (S.cfg.hope === 'babysleep' ? 1.5 : 1);
    if (mode === 'sit') b.x = rand(470, 680);
    else if (mode === 'crawl') b.x = rand(460, 900);
    else if (mode === 'pen') b.x = 760;
    else b.x = BABYDOOR.x;
    b.tx = b.x;
    b.theft = 0; b.theftAt = S.cfg.theft ? rand(40, 140) : 1e9;
  }
  function buildIntro() {
    const c = S.cfg, L = [];
    if (c.hope) {
      L.push({ t: 'Hoffnungs-Abend!', size: 22, color: C.accent, w: 900 });
      L.push({ t: tx(HOPE[c.hope].title), size: 20, color: C.ink, w: 800 });
      L.push({ t: tx(HOPE[c.hope].sub), size: 15, color: C.inkSoft, w: 700 });
    } else L.push({ t: c.flavor, size: 17, color: C.ink, w: 700 });
    if (c.glasses) L.push({ t: 'Michaela trägt heute Brille – sie sieht den ganzen Raum!', size: 15, color: C.bad, w: 800 });
    const bm = { sleep: c.cries ? '{N} schläft – aber das Babyphone ist an.' : '{N} schläft tief und fest.', sit: '{N} sitzt im Flur und passt auf.',
      crawl: '{N} krabbelt fröhlich herum.', pen: '{N} sitzt im Laufgitter.', none: '' }[c.babyMode];
    if (c.oma) L.push({ t: 'Oma passt auf {N} auf. Hoffentlich bis zum Schluss …', size: 15, color: C.good, w: 800 });
    else if (bm) L.push({ t: bm, size: 15, color: C.inkSoft, w: 700 });
    if (c.flowers) L.push({ t: 'Die Blumen wirken: Michaela schaut seltener.', size: 15, color: C.good, w: 800 });
    if (S.evening === 1) {
      L.push({ t: '• Finger halten = schleichen', size: 16, color: C.ink, w: 800, gap: 6 });
      L.push({ t: '• Loslassen, wenn Michaela schaut!', size: 16, color: C.ink, w: 800 });
      L.push({ t: '• Kurz tippen = über Spielzeug hüpfen', size: 16, color: C.ink, w: 800 });
      L.push({ t: '• Doppeltippen = unschuldig pfeifen', size: 16, color: C.ink, w: 800 });
    } else if (S.evening === 2) {
      L.push({ t: '• Zeigt {N} auf dich? Doppeltippen für eine Grimasse!', size: 16, color: C.ink, w: 800, gap: 6 });
    }
    L.forEach(l => { l.t = tx(l.t); });
    S.introLines = L;
  }

  // ------------------------------------------------------------------ Zustandswechsel
  function setState(st) { S.state = st; S.st = 0; ptrs.forEach(r => { r.game = false; }); }
  function goTitle() { S.paused = false; setState('title'); }
  function goIntro() { setupEvening(save.evening); setState('intro'); }
  function startSneak() { setState('sneak'); play('pop'); }
  function openShop(from) { S.back = from || S.state; setState('shop'); }
  function openAlbum(from) { S.back = from || S.state; S.albumSel = null; setState('album'); }

  // ------------------------------------------------------------------ Schleichen
  function sneakTap() {
    const t = S.t;
    if (t - S.lastTap < 0.4) { S.lastTap = -9; doubleTap(); return; }
    S.lastTap = t;
    if (S.hop || S.baby.pointT >= 0) return;
    const toy = toyAhead();
    if (toy) {
      S.hop = { t: 0, x0: S.px, x1: toy.x + 46, dur: 0.55 };
      play('swipe');
    }
  }
  function toyAhead() {
    for (const t of S.toys) { if (t.done) continue; const d = t.x - S.px; if (d > 6 && d < 95) return t; }
    return null;
  }
  function doubleTap() {
    const b = S.baby;
    if (b.pointT >= 0) {
      b.pointT = -1; b.cd = 7; b.laughT = 1.6;
      S.pose = 'grimace'; S.poseT = 1.1;
      play('laugh'); fxSpawn('sparkle', b.x, FLOOR_Y - 60);
      addBubble('b', 'Hihi!', 1.2);
      return;
    }
    if (S.hop) return;
    if (S.whistleCD > 0) { toast('Kurz Luft holen …', 1.0); return; }
    S.whistleCD = 3; S.pose = 'whistle'; S.poseT = 1.3;
    play('whistle'); fxSpawn('notes', S.px + 10, FLOOR_Y - 175);
    S.susp = Math.max(0, S.susp - 0.45); S.suspHold = 1.5;
    const m = S.mich;
    if (m.mode === 'peek' && m.sees) { m.dur = Math.min(m.dur, m.t + 0.7); if (Math.random() < 0.5) addBubble('m', pick(['Na, du?', 'Hach, du Pfeifer.', 'Hmm … na gut.']), 1.2); }
  }

  function updateSneak(dt) {
    const cfg = S.cfg, m = S.mich, b = S.baby;
    S.clock += dt * CLOCK_RATE * (save.owned.early ? 0.75 : 1);
    if (S.clock >= CLOCK_END) { S.clock = CLOCK_END; bedtime(); return; }
    if (cfg.hope === 'away' && m.mode === 'away' && S.clock >= 150) { michReturn(); return; }
    if (cfg.oma && b.mode === 'none' && cfg.babyLater && S.clock >= 195) { omaReturn(); return; }

    S.poseT -= dt; S.whistleCD -= dt; S.suspHold -= dt;
    const hold = holdActive();
    let moved = 0;
    const speed = (save.owned.sneakers ? 66 : 52);
    if (S.hop) {
      const h = S.hop; h.t += dt;
      const u = clamp(h.t / h.dur, 0, 1);
      const nx = lerp(h.x0, h.x1, u);
      moved = nx - S.px; S.px = nx; S.hopY = -Math.sin(u * Math.PI) * 42;
      if (u >= 1) { S.hop = null; S.hopY = 0; play('step'); fxSpawn('dust', S.px, FLOOR_Y); }
    } else if (hold) {
      moved = speed * dt; S.px += moved;
      S.walkT += dt; S.stepT -= dt;
      if (S.stepT <= 0) { S.stepT = 0.42; play('step'); }
    }
    // Ohne Controller kein Sofa
    if (S.px >= SOFA_X && b.hasCtrl) {
      moved -= S.px - (SOFA_X - 1); S.px = SOFA_X - 1;
      if (!S.noCtrlSaid) { S.noCtrlSaid = true; addBubble('p', 'Wo ist der Controller?!', 1.8); }
    }
    S.px = clamp(S.px, 0, WORLD_W - 40);
    S.moving = moved > 0.001;
    if (!S.moving && S.wasMoving && S.poseT <= 0) { S.pose = 'freeze'; S.poseT = 0.45; }
    S.wasMoving = S.moving;

    // Spielzeug
    for (const t of S.toys) {
      t.squash = Math.max(0, t.squash - dt * 2.5);
      if (!t.done && S.moving && !S.hop && S.px + 14 >= t.x && S.px + 14 - moved < t.x) squeak(t);
    }
    // Controller vom Baby zurückholen
    if (b.hasCtrl && b.mode !== 'none' && Math.abs(S.px - b.x) < 48 && b.pointT < 0) {
      b.hasCtrl = false; S.pHolding = 'controller'; play('pop'); addBubble('b', 'Da!', 1.0); b.laughT = 1.2;
      toast('Controller zurück!', 1.4);
    }
    if (S.px >= SOFA_X && !b.hasCtrl) { startFinale(); return; }

    updateMich(dt);
    if (S.state !== 'sneak') return;
    updateBaby(dt);
    if (S.state !== 'sneak') return;
    if (m.mode !== 'peek' && m.mode !== 'walk') S.susp = Math.max(0, S.susp - dt * 0.1);
    S.hope = Math.max(S.hope, 0.8 * clamp((S.px - START_X) / (SOFA_X - START_X), 0, 1));
  }

  function squeak(t) {
    t.done = true; t.squash = 1;
    play('squeak'); vib(40); fxSpawn('dust', t.x, FLOOR_Y);
    addBubble('p', pick(OUCH_LINES), 1.0);
    const b = S.baby, m = S.mich;
    if (b.mode === 'sleep' && S.cfg.cries && b.warn <= 0) { b.warn = 0.6; play('babyphone'); }
    if (m.mode === 'hidden') { startPeek(nearestDoor(S.px), 0.5); addBubble('off', 'Was war das?', 1.0); }
    else if (m.mode === 'warn') m.warn = Math.min(m.warn, m.t + 0.3);
  }

  // ------------------------------------------------------------------ Michaela-KI
  function nextPeekDelay() {
    const d = S.diff;
    let v = lerp(4.6, 2.2, d) + rand(0, lerp(2.8, 1.3, d));
    if (S.cfg.flowers) v *= 1.5;
    if (S.cfg.hope === 'bath') v *= 1.6;
    if (S.cfg.hope === 'babysleep') v *= 1.15;
    if (S.evening === 1) v += 1.5;
    return v;
  }
  function chooseDoor() {
    if (S.cfg.hope === 'bath' && DOOR_BY.bath) return DOOR_BY.bath;
    let sum = 0;
    const w = DOORS.map(d => { const k = 1 / (1 + Math.pow(Math.abs(d.x - S.px) / 260, 2)); sum += k; return k; });
    let r = Math.random() * sum;
    for (let i = 0; i < DOORS.length; i++) { r -= w[i]; if (r <= 0) return DOORS[i]; }
    return DOORS[DOORS.length - 1];
  }
  function startPeek(door, warnDur) {
    const m = S.mich;
    m.mode = 'warn'; m.door = door; m.t = 0; m.sees = false;
    m.warn = warnDur != null ? warnDur : (S.evening === 1 ? 1.3 : lerp(0.9, 0.5, S.diff));
    if (warnDur == null && S.evening >= 2 && Math.random() < lerp(0.1, 0.3, S.diff)) m.warn = 0.22; // Überraschungsblick
    m.dur = rand(1.2, 2.5) * (S.cfg.flowers ? 0.8 : 1);
    m.x = door.x; m.facing = S.px < door.x ? -1 : 1;
    play('door'); play('step');
  }
  function startWalk() {
    const sorted = DOORS.slice().sort((a, b) => a.x - b.x);
    if (sorted.length < 2) { startPeek(chooseDoor()); return; }
    let bi = 0, bd = 1e9;
    for (let i = 0; i < sorted.length - 1; i++) {
      const mid = (sorted[i].x + sorted[i + 1].x) / 2, d = Math.abs(mid - S.px);
      if (d < bd) { bd = d; bi = i; }
    }
    const a = sorted[bi], c = sorted[bi + 1];
    const fwd = Math.random() < 0.5;
    const m = S.mich;
    m.door = fwd ? a : c; m.target = fwd ? c : a; m.mode = 'walkOut'; m.t = 0; m.x = m.door.x; m.facing = fwd ? 1 : -1; m.sees = false;
    play('door');
  }
  function michSees() {
    const m = S.mich;
    if (m.mode === 'peek') {
      if (S.cfg.glasses) return true;
      return Math.abs(S.px - m.door.x) < 380;
    }
    if (m.mode === 'walk') {
      const rel = (S.px - m.x) * m.facing;
      return rel > -60 && (S.cfg.glasses || rel < 380);
    }
    return false;
  }
  function michLook(dt) {
    const m = S.mich;
    m.sees = michSees();
    if (!m.sees) return;
    if (S.moving && (m.mode !== 'peek' || m.t > 0.15)) { caught('michaela'); return; }
    if (!S.moving && S.suspHold <= 0) {
      const ref = m.mode === 'peek' ? m.door.x : m.x;
      const close = 1 - clamp(Math.abs(S.px - ref) / 380, 0, 1);
      const rate = (0.08 + 0.42 * Math.pow(close, 1.5)) * lerp(0.7, 1.3, S.diff);
      S.susp += rate * dt;
      if (S.susp >= 1) { S.susp = 1; caught('michaela'); }
    }
  }
  function updateMich(dt) {
    const m = S.mich;
    m.t += dt;
    switch (m.mode) {
      case 'hidden':
        m.timer -= dt;
        if (m.timer <= 0) {
          if (S.evening >= 2 && S.cfg.hope !== 'bath' && Math.random() < 0.25) startWalk();
          else startPeek(chooseDoor());
        }
        break;
      case 'warn':
        S.doorTarget[m.door.id] = 0.2;
        if (m.t >= m.warn) {
          m.mode = 'peek'; m.t = 0; m.facing = S.px < m.door.x ? -1 : 1;
          if (Math.random() < 0.3) addBubble('m', pick(PEEK_LINES), 1.3);
        }
        break;
      case 'peek':
        S.doorTarget[m.door.id] = 0.8;
        m.facing = S.px < m.door.x ? -1 : 1; m.x = m.door.x + m.facing * 14;
        michLook(dt);
        if (S.state === 'sneak' && m.t >= m.dur) { m.mode = 'leave'; m.t = 0; m.sees = false; }
        break;
      case 'leave':
        S.doorTarget[m.door.id] = 0;
        if (m.t > 0.4) { m.mode = 'hidden'; m.timer = nextPeekDelay() + (m.extra || 0); m.extra = 0; }
        break;
      case 'walkOut':
        S.doorTarget[m.door.id] = 0.95;
        if (m.t > 0.85) { m.mode = 'walk'; m.t = 0; }
        break;
      case 'walk':
        m.x += m.facing * 85 * dt;
        if (Math.abs(m.x - m.door.x) > 55) S.doorTarget[m.door.id] = 0;
        if (Math.abs(m.target.x - m.x) < 80) S.doorTarget[m.target.id] = 0.95;
        michLook(dt);
        if (S.state === 'sneak' && (m.target.x - m.x) * m.facing <= 0) { m.x = m.target.x; m.mode = 'walkIn'; m.t = 0; m.sees = false; }
        break;
      case 'walkIn':
        if (m.t > 0.35) { m.door = m.target; m.mode = 'leave'; m.t = 0; }
        break;
      default: break; // 'away', 'cut'
    }
  }
  function michAppear(door, pose) {
    const m = S.mich;
    if (m.mode === 'peek' || m.mode === 'walk' || m.mode === 'cut') { m.mode = 'cut'; m.pose = pose; michStepOut(); return; }
    m.door = door; m.mode = 'cut'; m.pose = pose; m.t = 0; m.facing = S.px < door.x ? -1 : 1; m.x = door.x + m.facing * 14;
    S.doorTarget[door.id] = 0.85; play('door');
    michStepOut();
  }
  function michStepOut() {
    // Steht Patrick direkt vor der Tür, tritt Michaela neben ihn, damit beide gut sichtbar sind
    const m = S.mich;
    if (Math.abs(S.px - m.door.x) < 85) {
      const side = S.px > 160 ? -1 : 1;
      m.x = clamp(S.px + side * 78, 40, WORLD_W - 40); m.facing = -side;
    }
  }
  function michHide(extra) {
    const m = S.mich;
    if (m.mode === 'away') return;
    m.mode = 'leave'; m.t = 0; m.sees = false;
    S.doorTarget[m.door.id] = 0;
    if (Math.abs(m.x - m.door.x) > 30) m.x = m.door.x;
    // nach 'leave' setzt updateMich den Timer neu; Extrapause merken
    m.extra = extra || 0;
  }

  // ------------------------------------------------------------------ Baby-KI
  function updateBaby(dt) {
    const b = S.baby;
    b.t += dt; b.cd -= dt; b.laughT -= dt;
    if (b.mode === 'none') return;
    if (b.mode === 'sleep') {
      if (!S.cfg.cries) return;
      if (b.warn > 0) {
        b.warn -= dt; S.babyphone = 1;
        if (b.warn <= 0) babyCry();
      } else {
        b.cryT -= dt;
        if (b.cryT <= 0) { b.warn = 1.0; play('babyphone'); }
      }
      return;
    }
    // sichtbar: sitzen / krabbeln / Laufgitter
    if (b.mode === 'crawl' && b.pointT < 0) {
      if (b.theft === 0 && S.clock >= b.theftAt) { b.theft = 1; b.tx = TV_X - 50; }
      const d = b.tx - b.x;
      if (Math.abs(d) > 2) {
        const sp = b.theft ? 55 : 36;
        b.x += sgn(d) * Math.min(Math.abs(d), sp * dt); b.facing = sgn(d); b.pose = 'crawl';
      } else {
        if (b.theft === 1) {
          b.theft = 2; b.hasCtrl = true; b.tx = rand(470, 760); play('laugh');
          addBubble('b', 'Hihi!', 1.2); toast('{N} hat den Controller stibitzt!', 2.4);
        } else if (b.theft === 2) { b.theft = 3; }
        b.pause -= dt; b.pose = b.laughT > 0 ? 'laugh' : 'sit';
        if (b.pause <= 0 && b.theft !== 1) { b.pause = rand(2, 4.5); b.tx = clamp(b.x + rand(-180, 180), 440, 960); }
      }
    } else if (b.pointT < 0) b.pose = b.laughT > 0 ? 'laugh' : 'sit';

    if (b.pointT >= 0) {
      b.pointT += dt; b.pose = 'point'; b.facing = sgn(S.px - b.x);
      const lim = S.evening <= 2 ? 1.5 : 1.0;
      if (b.pointT >= lim) { b.pointT = -1; b.cd = 10; caught('baby'); }
    } else if (b.cd <= 0 && Math.abs(S.px - b.x) < 160 && S.state === 'sneak') {
      b.pointT = 0; b.facing = sgn(S.px - b.x);
      play('squeak'); vib(30); addBubble('b', 'Da! Da!', 1.1);
    }
  }
  function babyCry() {
    play('cry');
    const b = S.baby;
    b.cryT = rand(24, 42) * (save.owned.musicbox ? 1.7 : 1) * (S.cfg.hope === 'babysleep' ? 1.3 : 1);
    if (save.cons.pacifier > 0) {
      save.cons.pacifier--; persist();
      toast('Schnuller rein – Ruhe!', 1.8); fxSpawn('notes', BABYDOOR.x, FLOOR_Y - 200);
      return;
    }
    babyCall();
  }

  // ------------------------------------------------------------------ Zwischenszenen
  // beat = { who, text, dur, ppose, mpose, bpose, on() }
  function cut(beats, then) {
    S.cut = { beats, i: -1, t: 0, then };
    setState('cut');
    nextBeat();
  }
  function nextBeat() {
    const c = S.cut;
    if (!c) return;
    c.i++; c.t = 0;
    if (c.i >= c.beats.length) {
      S.cut = null;
      S.bubbles.length = 0;
      try { c.then && c.then(); } catch (e) { fail('cut.then', e); setState('sneak'); }
      return;
    }
    const bt = c.beats[c.i];
    if (bt.ppose) { S.pose = bt.ppose; S.poseT = 99; }
    if (bt.mpose) S.mich.pose = bt.mpose;
    if (bt.bpose) S.baby.pose = bt.bpose;
    if (bt.snd) play(bt.snd);
    if (bt.on) { try { bt.on(); } catch (e) { fail('beat.on', e); } }
    if (bt.text) { bt.dur = Math.max(bt.dur * TEXT_SLOW, readTime(tx(bt.text))); addBubble(bt.who, bt.text, bt.dur + 0.2); }
  }
  function updateCut(dt) {
    const c = S.cut;
    if (!c) { setState('sneak'); return; }
    c.t += dt;
    if (c.t >= c.beats[c.i].dur) nextBeat();
  }
  function cutTap() { const c = S.cut; if (c && c.t > 0.35) nextBeat(); }

  function resumeSneak() {
    S.pose = 'idle'; S.poseT = 0; S.hop = null; S.hopY = 0;
    if (S.baby.pointT >= 0) { S.baby.pointT = -1; S.baby.cd = Math.max(S.baby.cd, 5); }
    setState('sneak');
  }
  function afterChore(minutes, push, extraBreak) {
    S.clock += minutes;
    S.floaters.push({ text: '+' + minutes + ' Min.', x: 52, y: 118, t: 0 });
    S.px = Math.max(START_X, S.px - push);
    fxSpawn('puff', S.px, FLOOR_Y - 60);
    S.susp = 0;
    michHide(extraBreak);
    if (S.baby.mode !== 'none') S.baby.cd = Math.max(S.baby.cd, 4);
    resumeSneak();
    if (S.clock >= CLOCK_END) { S.clock = CLOCK_END; bedtime(); }
  }
  function absorbWithHeadphones(kind) {
    if (S.headphonesLeft <= 0) return false;
    S.headphonesLeft = 0;
    const door = nearestDoor(S.px);
    michAppear(door, 'call');
    cut([
      { who: 'm', text: kind === 'baby' ? 'Schatz? Kannst du nach der Kleinen …?' : 'Schatz? Hast du kurz …?', dur: 1.5 },
      { who: 'p', text: '♪ ♫ ♪', dur: 1.0, ppose: 'whistle', on() { fxSpawn('notes', S.px, FLOOR_Y - 175); } },
      { who: 'm', text: '… ach, die Kopfhörer. Na gut, ich mach’s selbst.', dur: 1.8, mpose: 'happy' }
    ], () => { toast('Kopfhörer: Ruf überhört!', 1.8); S.susp = 0; michHide(3); if (S.baby.mode === 'sleep') S.baby.warn = 0; resumeSneak(); });
    return true;
  }
  function caught(by, forceId) {
    if (S.state !== 'sneak') return;
    save.stats.caught++;
    S.exclaimT = S.t; S.hop = null; S.hopY = 0; S.moving = false;
    play('caught'); vib([60, 40, 120]);
    S.pose = 'caught'; S.poseT = 99;
    if (absorbWithHeadphones(by)) { S.pose = 'caught'; return; }
    const m = S.mich;
    const door = by === 'baby' ? nearestDoor(S.baby.x) : (m.mode === 'peek' || m.mode === 'walk' ? m.door : nearestDoor(S.px));
    michAppear(door, by === 'baby' ? 'suspicious' : 'call');
    const beats = [{ who: 'p', text: '', dur: 0.7, ppose: 'caught' }];
    if (by === 'baby') {
      beats.push({ who: 'm', text: 'Was zeigst du denn da, {N}? Ach, Schatz! Wo du gerade da bist …', dur: 2.4, mpose: 'call' });
    } else beats.push({ who: 'm', text: pick(CAUGHT_LINES), dur: 2.0, mpose: 'call' });
    cut(beats, () => startMinigame('michaela', forceId, won => choreResult(won)));
  }
  function choreResult(won) {
    if (won) {
      S.wins++; save.stats.wins++; addCoins(5);
      S.mich.pose = 'happy';
      cut([{ who: 'm', text: pick(WIN_LINES), dur: 1.8, mpose: 'happy', on() { fxSpawn('hearts', S.mich.x, FLOOR_Y - 170); } }],
        () => { S.chain = 0; afterChore(20, 200, 5); });
    } else {
      S.losses++;
      if (!S.chain) {
        S.chain = 1;
        cut([{ who: 'm', text: 'Und wenn du schon dabei bist …', dur: 1.8, mpose: 'call' }],
          () => startMinigame('michaela', null, won2 => {
            S.chain = 0;
            if (won2) { S.wins++; save.stats.wins++; addCoins(5); }
            cut([{ who: 'm', text: won2 ? 'Danke! Jetzt hast du dir eine Pause verdient.' : pick(LOSE2_LINES), dur: 1.8, mpose: 'happy' }],
              () => afterChore(30, 200, won2 ? 5 : 2));
          }));
      } else { S.chain = 0; afterChore(30, 200, 2); }
    }
  }
  function babyCall() {
    if (S.state !== 'sneak') return;
    if (absorbWithHeadphones('baby')) return;
    const door = nearestDoor(S.px);
    michAppear(door, 'call');
    cut([{ who: 'off', text: 'Uäääh!', dur: 0.9 }, { who: 'm', text: pick(BABYCALL_LINES), dur: 2.0, mpose: 'call', ppose: 'sad' }],
      () => startMinigame('baby', null, won => {
        if (won) { S.wins++; save.stats.wins++; addCoins(5); }
        S.baby.cryT = rand(26, 44) * (save.owned.musicbox ? 1.7 : 1);
        cut([{ who: 'm', text: pick(won ? BABYWIN_LINES : BABYLOSE_LINES), dur: 1.8, mpose: 'happy' }],
          () => afterChore(won ? 15 : 25, 150, 3));
      }));
  }
  function bedtime() {
    if (S.state !== 'sneak') return;
    const m = S.mich;
    if (m.mode === 'away') { m.mode = 'hidden'; }
    michAppear(nearestDoor(S.px), 'call');
    cut([
      { who: 'm', text: 'Kommst du ins Bett, Schatz? Es ist schon elf.', dur: 2.2, mpose: 'call', snd: 'door' },
      { who: 'p', text: '… gleich, Schatz!', dur: 1.6, ppose: 'sad' }
    ], () => endEvening({ kind: 'bed' }));
  }
  function michReturn() {
    const m = S.mich, door = DOOR_BY.kitchen || DOORS[0];
    m.mode = 'hidden';
    michAppear(door, S.cfg.babyLater ? 'holdBaby' : 'happy');
    cut([{ who: 'm', text: 'Ich bin früher zurück! Mama lässt grüßen.', dur: 2.2 },
      { who: 'p', text: 'Wie … schön, Schatz!', dur: 1.4, ppose: 'freeze' }], () => {
      if (S.cfg.babyLater) { setupBaby(S.cfg.babyLater, false); S.baby.x = clamp(door.x + 120, 300, 900); S.baby.tx = S.baby.x; S.cfg.babyLater = null; }
      michHide(2); resumeSneak();
    });
  }
  function omaReturn() {
    const door = DOOR_BY.kitchen || DOORS[0];
    V.oma.vis = true; V.oma.x = door.x;
    S.doorTarget[door.id] = 0.9; play('bell');
    cut([{ who: 'o', text: 'Huhu! Ich hab doch heute noch Aquagymnastik! Hier ist {N}!', dur: 2.6 },
      { who: 'p', text: 'Danke … Schwiegermama.', dur: 1.4, ppose: 'freeze' }], () => {
      V.oma.vis = false; S.doorTarget[door.id] = 0;
      setupBaby(S.cfg.babyLater || 'sit', false); S.baby.x = door.x + 110; S.baby.tx = S.baby.x; S.cfg.babyLater = null;
      resumeSneak();
    });
  }

  // ------------------------------------------------------------------ Minispiele
  const FALLBACK_MG = {
    id: '_tap', who: 'any', title: 'Schnell helfen!', instruction: 'Tippe 8-mal auf das Herz!', duration: 6,
    create(api) {
      let n = 0, pop = 0;
      return {
        update(dt) { pop = Math.max(0, pop - dt * 4); },
        draw(c) {
          const r = api.rect;
          c.save(); c.fillStyle = C.cream; c.fillRect(r.x, r.y, r.w, r.h);
          c.beginPath(); c.arc(r.x + r.w / 2, r.y + r.h / 2, 60 + pop * 14, 0, TAU); c.fillStyle = C.accent; c.fill();
          c.lineWidth = 4; c.strokeStyle = C.outline; c.stroke();
          c.fillStyle = '#fff'; c.font = '900 40px ' + G.FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(n + '/8', r.x + r.w / 2, r.y + r.h / 2); c.restore();
        },
        down() { if (api.done) return; n++; pop = 1; api.sfx('tap'); if (n >= 8) api.win(); },
        move() {}, up() {}
      };
    }
  };
  function pickMinigame(who, forceId) {
    const reg = G.minigames;
    const list = (reg && Array.isArray(reg.list)) ? reg.list : [];
    if (forceId) { const d = list.find(x => x.id === forceId); if (d) return d; }
    let cand = list.filter(d => d && d.who === who && typeof d.create === 'function');
    if (!cand.length) cand = list.filter(d => d && typeof d.create === 'function');
    if (!cand.length) return FALLBACK_MG;
    const fresh = cand.filter(d => S.recentMg.indexOf(d.id) < 0);
    const d = pick(fresh.length ? fresh : cand);
    S.recentMg.push(d.id);
    while (S.recentMg.length > Math.min(5, Math.max(1, cand.length - 1))) S.recentMg.shift();
    return d;
  }
  function startMinigame(who, forceId, onDone) {
    const def = pickMinigame(who, forceId);
    const dur = clamp(num(def.duration, 6), 3, 12);
    const mg = { def, who: def.who === 'baby' ? 'baby' : (def.who === 'michaela' ? 'michaela' : who), inst: null, time: dur, dur,
      done: false, won: false, selfLost: false, ready: 1.0, over: 0, onDone, t: 0 };
    const api = {
      rect: { x: 20, y: 190, w: 360, h: 470 },
      difficulty: S.diff,
      timeLeft() { return Math.max(0, mg.time); },
      win() { if (mg.done) return; mg.done = true; mg.won = true; play('win', 0.3); },
      lose() { if (mg.done) return; mg.done = true; mg.won = false; mg.selfLost = true; play('lose', 0.3); },
      sfx(n) { play(n); },
      get done() { return mg.done; }
    };
    mg.api = api;
    try { mg.inst = def.create(api) || {}; } catch (e) {
      fail('minigame ' + def.id + '.create', e);
      if (def !== FALLBACK_MG) { mg.def = FALLBACK_MG; mg.inst = FALLBACK_MG.create(api); }
    }
    S.mg = mg;
    S.bubbles.length = 0;
    setState('mg');
  }
  function updateMg(dt) {
    const mg = S.mg; if (!mg) return;
    mg.t += dt;
    if (mg.ready > 0) { mg.ready -= dt; return; }
    call(mg.inst, 'update', dt);
    if (!mg.done) {
      mg.time -= dt;
      if (mg.time <= 0) { mg.time = 0; mg.done = true; mg.won = false; play('lose', 0.3); }
    } else {
      mg.over += dt;
      if (mg.over >= 0.8) {
        S.mg = null;
        const fn = mg.onDone;
        try { fn && fn(mg.won); } catch (e) { fail('minigame onDone', e); resumeSneak(); }
      }
    }
  }

  // ------------------------------------------------------------------ Finale
  function nextPeak() {
    const rec = save.record;
    let p;
    if (rec < 0.88) p = rand(0.885, 0.915);
    else {
      const gap = 1 - rec;
      const hopeEve = !!S.cfg.hope;
      if (Math.random() < (hopeEve ? 0.95 : 0.82)) p = rec + gap * (hopeEve ? rand(0.5, 0.7) : rand(0.35, 0.6));
      else p = rec - gap * rand(0.3, 1.2);
    }
    return clamp(p, 0.5, 0.99999);
  }
  function chooseExcuse() {
    if (S.forceExcuse && EX_BY[S.forceExcuse]) { const e = EX_BY[S.forceExcuse]; S.forceExcuse = null; return e; }
    if (S.mich.mode === 'away') return EX_BY.zurueck;
    const bm = S.baby.mode;
    const SLEEPY = { wach: 1, flasche: 1, lied: 1, kuschel: 1 };
    const pool = EXCUSES.filter(e => !e.hope && (e.kind !== 'baby' || (bm !== 'none' && (bm !== 'sleep' || SLEEPY[e.id]))));
    const unseen = pool.filter(e => save.album.indexOf(e.id) < 0);
    if (unseen.length) return pick(unseen);
    const others = pool.filter(e => e.id !== S.lastExcuse);
    return pick(others.length ? others : pool);
  }
  function startFinale() {
    S.px = SOFA_X; S.hop = null; S.hopY = 0; S.bubbles.length = 0;
    const F = {
      t: 0, phase: 'sit', peak: nextPeak(), p: 0, ex: null, si: 0, et: 0, ct: 0, lt: 0, hb: 0, recHit: false, isNew: false,
      pat: { pose: 'sit', holding: null },
      mich: { vis: false, x: MD, tx: null, pose: 'idle', end: 'idle', holding: null, facing: 1, hide: false },
      baby: { vis: false, x: 820, y: 0, tx: null, pose: 'sit', end: 'sit', holding: null, facing: 1 },
      oma: { vis: false, x: 790, tx: null, facing: 1 },
      tv: 'off', dark: 0, babyphone: 0, doorOpen: 0
    };
    F.ex = chooseExcuse();
    S.fin = F;
    S.mich.mode = 'cut'; S.mich.sees = false;
    DOORS.forEach(d => { S.doorTarget[d.id] = 0; });
    S.slow = 0.45;
    play('bass'); vib(80);
    setState('finale');
  }
  function finMove(a, dt, speed, movePose) {
    if (a.tx == null) return;
    const d = a.tx - a.x;
    if (Math.abs(d) < 2) {
      a.x = a.tx; a.tx = null; a.pose = a.end; a.facing = 1;
      if (a.hide) { a.vis = false; a.hide = false; }
    } else { a.x += sgn(d) * Math.min(Math.abs(d), speed * dt); a.facing = sgn(d); a.pose = movePose; }
  }
  function finActor(a, o) {
    if (o.x != null) { a.x = o.x; a.vis = true; }
    if (!a.vis) { a.vis = true; }
    if (o.y != null) a.y = o.y;
    if (o.holding !== undefined) a.holding = o.holding;
    if (o.hide) a.hide = true;
    if (o.pose) a.end = o.pose;
    if (o.to != null) { a.tx = o.to; } else if (o.pose) { a.pose = o.pose; }
  }
  function runStep(F, s) {
    const cmd = s[1], a = s[2], b = s[3], c = s[4];
    switch (cmd) {
      case 'm':
        if (a.x != null && Math.abs(a.x - MD) < 40) { F.doorOpen = 1.2; play('door'); }
        finActor(F.mich, a); break;
      case 'mx': F.mich.vis = false; break;
      case 'b': finActor(F.baby, a); break;
      case 'o': finActor(F.oma, a); break;
      case 'p': F.pat.pose = a; if (b !== undefined) F.pat.holding = b; break;
      case 'say':
        addBubble(a, b, 2.4);
        if (a === 'off') F.doorOpen = Math.max(F.doorOpen, 1.6);
        break;
      case 'tv': F.tv = a; break;
      case 'fx': fxSpawn(a, b, c, 'world'); break;
      case 'snd': play(a); break;
      case 'dark': F.dark = a; break;
      case 'shake': S.shake = a; vib(120); break;
      case 'babyphone': F.babyphone = 1.2; break;
      default: break;
    }
  }
  function updateFinale(dt) {
    const F = S.fin; if (!F) return;
    F.t += dt;
    if (F.babyphone > 0) F.babyphone -= dt;
    if (F.doorOpen > 0) F.doorOpen -= dt;
    S.doorTarget[BABYDOOR.id] = F.doorOpen > 0 ? 0.85 : 0;
    S.babyphone = F.babyphone > 0 ? 1 : 0;
    finMove(F.mich, dt, 110, 'walk');
    finMove(F.baby, dt, 120, 'crawl');
    finMove(F.oma, dt, 70, 'walk');
    switch (F.phase) {
      case 'sit':
        if (F.t > 0.5) { S.slow = 1; }
        if (F.t > 1.1) { F.phase = 'tvon'; F.pat.pose = 'play'; F.tv = 'console'; play('pop'); }
        break;
      case 'tvon':
        V.tvOn = Math.min(1, V.tvOn + dt * 2);
        if (F.t > 2.2) { F.phase = 'loading'; F.lt = 0; F.tv = 'loading'; }
        break;
      case 'loading': {
        V.tvOn = 1;
        F.lt += dt;
        const LD = 5.2;
        const u = clamp(F.lt / LD, 0, 1);
        F.p = F.peak * (1 - Math.pow(1 - u, 3.2));
        S.hope = Math.max(S.hope, F.p);
        if (F.p > 0.75) { F.hb -= dt; if (F.hb <= 0) { F.hb = lerp(0.9, 0.45, u); play('heartbeat'); vib(25); } }
        if (!F.recHit && save.record > 0.05 && F.p > save.record) {
          F.recHit = true; play('record'); fxSpawn('sparkle', TV_X, FLOOR_Y - 230); toast('Neuer Rekord!', 1.6);
        }
        if (F.lt >= LD + 0.8) { F.phase = 'excuse'; F.et = 0; F.si = 0; }
        break;
      }
      case 'excuse': {
        F.et += dt * 0.62; // Ausreden-Szenen langsamer abspielen, damit man die Texte lesen kann
        const st = F.ex.steps;
        while (F.si < st.length && st[F.si][0] <= F.et) { runStep(F, st[F.si]); F.si++; }
        const last = st.length ? st[st.length - 1][0] : 0;
        if (F.si >= st.length && F.et > last + 2.3) showCard(F);
        break;
      }
      case 'card': F.ct += dt; break;
      default: break;
    }
    S.zoom = lerp(S.zoom, F.phase === 'card' ? 1 : 1.1, Math.min(1, dt * 2));
  }
  function showCard(F) {
    if (F.phase === 'card') return;
    F.phase = 'card'; F.ct = 0;
    F.isNew = save.album.indexOf(F.ex.id) < 0;
    if (F.isNew) { save.album.push(F.ex.id); persist(); }
    S.lastExcuse = F.ex.id;
    play('pop');
  }
  function finaleTap() {
    const F = S.fin; if (!F) return;
    if (F.phase === 'excuse' && F.et > 0.8) {
      // zur nächsten Sprechblase springen
      const st = F.ex.steps;
      let nextSay = -1;
      for (let i = F.si; i < st.length; i++) if (st[i][1] === 'say') { nextSay = st[i][0]; break; }
      if (nextSay < 0) { while (F.si < st.length) { runStep(F, st[F.si]); F.si++; } showCard(F); }
      else { F.et = nextSay; }
    } else if (F.phase === 'card' && F.ct > 0.6) {
      endEvening({ kind: 'excuse', ex: F.ex, isNew: F.isNew });
    }
  }

  // ------------------------------------------------------------------ Abend-Ende / Ergebnis
  function endEvening(info) {
    const old = save.record;
    const peak = S.hope;
    const newRecord = peak > old + 1e-9;
    const progressPts = Math.floor(peak * 10);
    const recordBonus = newRecord ? 5 : 0;
    save.coins += progressPts + recordBonus;
    if (newRecord) save.record = Math.min(0.99999, peak);
    save.evening = S.evening + 1;
    save.stats.evenings++;
    persist();
    S.result = { kind: info.kind, ex: info.ex || null, isNew: !!info.isNew, peak, old, newRecord, progressPts, recordBonus,
      wins: S.wins, evening: S.evening };
    S.bubbles.length = 0; S.paused = false;
    setState('result');
    if (newRecord) {
      play('fanfare');
      for (let i = 0; i < 4; i++) fxSpawn('confetti', 60 + i * 95, 150, 'screen');
    } else play(info.kind === 'bed' ? 'lose' : 'pop');
  }

  // ------------------------------------------------------------------ Shop-Logik
  function buy(item) {
    if (!item.cons && save.owned[item.id]) { toast('Hast du schon!', 1.2); return; }
    if (save.coins < item.price) {
      S.shopShake = { id: item.id, t: 0 }; play('lose', 0.2);
      toast('Noch ' + (item.price - save.coins) + ' Gutpunkte – ab an die Hausarbeit!', 2);
      return;
    }
    save.coins -= item.price;
    if (item.cons) save.cons[item.id] = (save.cons[item.id] || 0) + 1; else save.owned[item.id] = true;
    persist();
    play('win', 0.2); fxSpawn('sparkle', 340, 0, 'screen');
    toast(tx(item.name) + ' gekauft!', 1.6);
  }

  // ------------------------------------------------------------------ View synchronisieren
  function syncSneakView() {
    const pv = V.pat, m = S.mich, b = S.baby;
    pv.x = S.px; pv.y = S.hopY; pv.facing = 1; pv.holding = S.pHolding;
    if (S.hop || S.moving) pv.pose = 'sneak';
    else if (S.poseT > 0) pv.pose = S.pose;
    else pv.pose = 'idle';
    const mv = V.mich;
    mv.vis = m.mode === 'peek' || m.mode === 'walk' || m.mode === 'cut' || m.mode === 'walkIn';
    mv.x = m.mode === 'peek' ? m.door.x + m.facing * 14 : m.x;
    mv.facing = m.facing; mv.holding = null;
    if (m.mode === 'peek') mv.pose = S.susp > 0.45 ? 'suspicious' : 'peek';
    else if (m.mode === 'walk' || m.mode === 'walkIn') mv.pose = 'walk';
    else if (m.mode === 'cut') { mv.pose = m.pose || 'call'; mv.x = m.x; }
    mv.behind = (m.mode !== 'walk' && m.mode !== 'cut') || Math.abs(m.x - m.door.x) < 34 || (m.mode === 'walk' && m.target && Math.abs(m.x - m.target.x) < 34);
    if (m.mode === 'walkIn') mv.behind = true;
    const bv = V.baby;
    bv.vis = b.mode === 'sit' || b.mode === 'crawl' || b.mode === 'pen';
    bv.x = b.x; bv.y = 0; bv.pose = b.pose; bv.facing = b.facing; bv.holding = b.hasCtrl ? 'controller' : null; bv.pen = b.mode === 'pen';
    V.tv = 'off'; V.tvOn = 0; V.dark = 0;
    S.babyphone = (b.mode === 'sleep' && b.warn > 0) ? 1 : 0;
  }
  function syncFinaleView() {
    const F = S.fin, pv = V.pat;
    pv.x = SOFA_X; pv.y = 0; pv.facing = 1; pv.pose = F.pat.pose; pv.holding = F.pat.holding;
    const mv = V.mich;
    mv.vis = F.mich.vis; mv.x = F.mich.x; mv.pose = F.mich.pose; mv.facing = F.mich.facing; mv.holding = F.mich.holding;
    mv.behind = Math.abs(F.mich.x - MD) < 30;
    const bv = V.baby;
    bv.vis = F.baby.vis; bv.x = F.baby.x; bv.y = F.baby.y; bv.pose = F.baby.pose; bv.facing = F.baby.facing; bv.holding = F.baby.holding; bv.pen = false;
    V.oma.vis = F.oma.vis; V.oma.x = F.oma.x; V.oma.facing = F.oma.facing;
    V.tv = F.tv; V.tvP = F.phase === 'loading' || F.phase === 'excuse' || F.phase === 'card' ? F.p : 0; V.dark = F.dark;
  }

  // ------------------------------------------------------------------ Update
  function update(dt) {
    S.t += dt; S.st += dt;
    call(G.fx, 'update', dt);
    for (const id in S.doors) S.doors[id] += (S.doorTarget[id] - S.doors[id]) * Math.min(1, dt * 9);
    for (let i = S.bubbles.length - 1; i >= 0; i--) { const b = S.bubbles[i]; b.t += dt; if (b.t > b.life && S.state !== 'cut') S.bubbles.splice(i, 1); }
    for (let i = S.floaters.length - 1; i >= 0; i--) { const f = S.floaters[i]; f.t += dt; if (f.t > 1.3) S.floaters.splice(i, 1); }
    if (S.toast) { S.toast.t += dt; if (S.toast.t > S.toast.dur) S.toast = null; }
    if (S.shopShake) { S.shopShake.t += dt; if (S.shopShake.t > 0.5) S.shopShake = null; }
    S.shake = Math.max(0, S.shake - dt * 14);
    switch (S.state) {
      case 'sneak': updateSneak(dt); break;
      case 'cut': updateCut(dt); if (S.mich.mode !== 'cut') updateMichDoorsOnly(); break;
      case 'mg': updateMg(dt); break;
      case 'finale': updateFinale(dt); break;
      default: break;
    }
    // Kamera
    if (S.state === 'finale' || (S.state === 'result' && S.result && S.result.kind === 'excuse')) S.camX += (CAM_MAX - S.camX) * Math.min(1, dt * 3);
    else if (S.state === 'result') { /* Kamera bleibt bei Patrick */ }
    else if (S.state === 'intro') S.camX = clamp(S.px - 150, 0, CAM_MAX);
    else if (S.state !== 'title') S.camX += (clamp(S.px - 150, 0, CAM_MAX) - S.camX) * Math.min(1, dt * 4);
    if (S.state !== 'finale') S.zoom += (1 - S.zoom) * Math.min(1, dt * 3);
    if (S.state === 'finale') syncFinaleView();
    else if (S.state === 'sneak' || S.state === 'cut' || S.state === 'intro' || S.state === 'mg') syncSneakView();
  }
  function updateMichDoorsOnly() { /* Türen laufen über doorTarget weiter */ }

  // ------------------------------------------------------------------ Zeichnen: Welt
  const SS = { t: 0, evening: 0, tvOn: 0, doors: S.doors, babyphone: 0, lamp: false };
  const TOYO = { t: 0, squash: 0 };
  function fallbackBackground() {
    ctx.save();
    for (const r of [{ x0: 0, x1: 400, c: C.wallKitchen }, { x0: 400, x1: 720, c: C.wallHall }, { x0: 720, x1: 1200, c: C.wallLiving }]) {
      ctx.fillStyle = r.c; ctx.fillRect(r.x0, TOP_Y, r.x1 - r.x0, FLOOR_Y - TOP_Y);
    }
    ctx.fillStyle = C.floor; ctx.fillRect(0, FLOOR_Y, WORLD_W, BOTTOM_Y - FLOOR_Y);
    for (const d of DOORS) { ctx.fillStyle = '#3a3040'; ctx.fillRect(d.x - 48, FLOOR_Y - 236, 96, 236); }
    ctx.fillStyle = C.sofa; ctx.fillRect(SOFA_X - 70, FLOOR_Y - 70, 140, 70);
    ctx.fillStyle = C.tv; ctx.fillRect(TV_X - 50, FLOOR_Y - 190, 100, 64);
    ctx.restore();
  }
  function fallbackDoors() {
    ctx.save();
    for (const d of DOORS) {
      const o = S.doors[d.id] || 0;
      ctx.fillStyle = C.wood; ctx.strokeStyle = C.outline; ctx.lineWidth = 3;
      const w = 96 * (1 - o * 0.8);
      ctx.fillRect(d.x - 48, FLOOR_Y - 236, w, 236); ctx.strokeRect(d.x - 48, FLOOR_Y - 236, 96, 236);
    }
    ctx.restore();
  }
  function drawWorld() {
    SS.t = S.t; SS.evening = clamp(S.clock / CLOCK_END, 0, 1); SS.tvOn = V.tvOn; SS.babyphone = S.babyphone; SS.lamp = S.clock > 80;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, TOP_Y, W, BOTTOM_Y - TOP_Y); ctx.clip();
    ctx.fillStyle = C.wallHall; ctx.fillRect(0, TOP_Y, W, BOTTOM_Y - TOP_Y);
    let sx = 0, sy = 0;
    if (S.shake > 0) { sx = (Math.random() - 0.5) * S.shake; sy = (Math.random() - 0.5) * S.shake; }
    if (S.zoom > 1.001) {
      const cx = SOFA_X - S.camX, cy = FLOOR_Y - 90;
      ctx.translate(cx, cy); ctx.scale(S.zoom, S.zoom); ctx.translate(-cx, -cy);
    }
    ctx.translate(-Math.round(S.camX * 2) / 2 + sx, sy);
    if (call(G.scene, 'drawBackground', ctx, SS) === NOPE) fallbackBackground();
    call(G.scene, 'drawTvScreen', ctx, V.tv, V.tvP, S.t);
    const mv = V.mich;
    if (mv.vis && mv.behind) drawMichaela(mv.x, FLOOR_Y, mv.pose, mv.facing, mv.holding, S.cfg && S.cfg.glasses);
    if (call(G.scene, 'drawDoorFronts', ctx, SS) === NOPE) fallbackDoors();
    // Spielzeug
    for (const t of S.toys) {
      if (S.state === 'finale' || S.state === 'result') break;
      TOYO.t = S.t; TOYO.squash = t.squash;
      if (call(G.scene, 'drawToy', ctx, t.type, t.x, FLOOR_Y, TOYO) === NOPE) {
        ctx.save(); ctx.fillStyle = C.warn; ctx.beginPath(); ctx.arc(t.x, FLOOR_Y - 10, 10, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    // Baby
    const bv = V.baby;
    if (bv.vis) {
      drawBaby(bv.x, FLOOR_Y + bv.y, bv.pose, bv.facing);
      if (bv.holding === 'controller') drawProp('controller', bv.x + bv.facing * 26, FLOOR_Y + bv.y - 4);
      if (bv.pen) drawProp('playpen', bv.x, FLOOR_Y + 2);
    }
    if (V.oma.vis) drawProp('grandma', V.oma.x, FLOOR_Y);
    if (mv.vis && !mv.behind) drawMichaela(mv.x, FLOOR_Y, mv.pose, mv.facing, mv.holding, S.cfg && S.cfg.glasses);
    // Patrick
    const pv = V.pat;
    drawPatrick(pv.x, FLOOR_Y + pv.y, pv.pose, pv.holding, pv.facing);
    call(G.scene, 'drawForeground', ctx, SS);
    if (mv.vis && mv.pose === 'sleep') call(G.fx, 'zzz', ctx, mv.x + 10, FLOOR_Y - 140, S.t);
    if (bv.vis && bv.pose === 'sleep') call(G.fx, 'zzz', ctx, bv.x + 10, FLOOR_Y + bv.y - 50, S.t);
    call(G.fx, 'draw', ctx, 'world');
    // Marker: Warnung, Ausruf, Verdacht
    const m = S.mich;
    if ((S.state === 'sneak' || S.state === 'cut') && (m.mode === 'warn' || m.mode === 'walkOut')) {
      call(G.fx, 'question', ctx, m.door.x, FLOOR_Y - 250, m.t);
    }
    if (S.t - S.exclaimT < 1.4) call(G.fx, 'exclaim', ctx, pv.x, FLOOR_Y + pv.y - 190, S.t - S.exclaimT);
    if (S.baby.pointT >= 0 && bv.vis && S.state === 'sneak') call(G.fx, 'exclaim', ctx, bv.x, FLOOR_Y - 80, S.baby.pointT);
    if (S.susp > 0.02 && (S.state === 'sneak' || S.state === 'cut')) drawSuspicion(pv.x, FLOOR_Y + pv.y - 200);
    if (V.dark > 0) {
      // Stromausfall: alles dunkel, nur ein Handy-Lichtschein am Sofa
      ctx.fillStyle = 'rgba(12,10,24,0.86)'; ctx.fillRect(S.camX - 100, TOP_Y - 100, W + 200, BOTTOM_Y - TOP_Y + 200);
      const g = ctx.createRadialGradient(SOFA_X, FLOOR_Y - 120, 10, SOFA_X, FLOOR_Y - 120, 120);
      g.addColorStop(0, 'rgba(255,240,200,0.25)'); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.fillRect(SOFA_X - 130, FLOOR_Y - 250, 260, 260);
    }
    // Sprechblasen (im sichtbaren Bereich halten)
    const zm = S.zoom > 1.001 ? 30 : 8;
    SPO.minX = S.camX + zm; SPO.maxX = S.camX + W - zm; SPO.minY = TOP_Y + 8;
    for (const b of S.bubbles) {
      if (!b.text) continue;
      anchor(b.who);
      SPO.age = b.t;
      fxSpeech(AX, AY, b.text, SPO);
    }
    ctx.restore();
  }
  const SPO = { age: 0, maxW: 210, side: 'auto', minX: 0, maxX: W, minY: TOP_Y };
  function drawBabyphoneAlert() {
    if (!(S.babyphone > 0) || (S.state !== 'sneak' && S.state !== 'cut')) return;
    const p = 1 + Math.sin(S.t * 14) * 0.08;
    ctx.save(); ctx.translate(W - 44, TOP_Y + 46); ctx.scale(p, p);
    uPanel(-30, -30, 60, 62, { fill: '#fff', r: 16 });
    if (!drawBmp(propIcon('babyphone'), 0, -2, 40)) uText('((•))', 0, 0, { size: 16, align: 'center' });
    ctx.restore();
  }
  function drawSuspicion(x, y) {
    const v = clamp(S.susp, 0, 1);
    ctx.save();
    const w = 64, h = 12, bx = x - w / 2;
    G.roundRect(ctx, bx - 22, y - 11, w + 30, 22, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.outline; ctx.stroke();
    // Auge
    ctx.beginPath(); ctx.ellipse(bx - 9, y, 8, 5, 0, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(bx - 9, y, 2.6, 0, TAU); ctx.fillStyle = C.outline; ctx.fill();
    G.roundRect(ctx, bx + 2, y - h / 2, w, h, h / 2); ctx.fillStyle = '#eadfd2'; ctx.fill();
    if (v > 0.01) { G.roundRect(ctx, bx + 2, y - h / 2, Math.max(h, w * v), h, h / 2); ctx.fillStyle = G.mixColor(C.warn, C.bad, v); ctx.fill(); }
    G.roundRect(ctx, bx + 2, y - h / 2, w, h, h / 2); ctx.stroke();
    ctx.restore();
  }

  // ------------------------------------------------------------------ Zeichnen: HUD & Steuerfeld
  function drawHUD() {
    uPanel(4, 4, W - 8, 102, { fill: C.cream, r: 18 });
    uClock(46, 46, 33, S.clock);
    uText(fmtTime(S.clock), 46, 92, { size: 15, weight: 800, align: 'center', color: S.clock > 260 ? C.bad : C.ink });
    uText('Wie nah an GTA 6', 92, 24, { size: 14, weight: 800, color: C.ink });
    const hp = S.state === 'finale' && S.fin ? Math.max(S.hope, S.fin.p) : S.hope;
    uBar(92, 34, 222, 26, hp, { fill: C.accent, marker: save.record > 0 ? save.record : null, label: fmtPct(hp), labelSize: 15, t: S.t });
    uCoin(102, 82, 11);
    uText(String(save.coins), 118, 83, { size: 18, weight: 900, color: C.ink });
    uText('Rekord ' + fmtPct(save.record), 314, 83, { size: 12, weight: 700, align: 'right', color: C.inkSoft });
    // Pause & Ton
    iconBtn('hudPause', 336, 12, 52, 40, 'pause', () => togglePause());
    iconBtn('hudSound', 336, 58, 52, 40, save.sound ? 'sound' : 'mute', () => G.audio.toggle());
  }
  function iconBtn(id, x, y, w, h, icon, fn) {
    const p = pressedBtn === id;
    uPanel(x, y + (p ? 2 : 0), w, h, { fill: p ? '#efe2cf' : '#fff', r: 12 });
    uIcon(icon, x + w / 2, y + h / 2 + (p ? 2 : 0), 24);
    regBtn(id, x, y, w, h, fn);
  }
  function currentHint() {
    const m = S.mich, b = S.baby;
    if (S.state === 'cut') return { t: 'Tippen = weiter', c: C.inkSoft };
    if (S.state === 'finale') {
      const F = S.fin;
      if (!F) return null;
      if (F.phase === 'loading') return { t: F.p > 0.9 ? 'GLEICH … GLEICH …!!!' : 'Gleich … gleich …', c: C.accent };
      if (F.phase === 'excuse') return { t: '… oder auch nicht.', c: C.inkSoft };
      if (F.phase === 'card') return { t: 'Tippen = weiter', c: C.inkSoft };
      return { t: 'Endlich! Das Sofa!', c: C.good };
    }
    if (S.state === 'mg') return { t: 'Schnell erledigen – dann geht’s weiter!', c: C.inkSoft };
    if (b.pointT >= 0) return { t: 'Doppeltippen! Grimasse schneiden!', c: C.bad, pulse: true };
    if (m.mode === 'peek' && m.sees && (S.moving || holdActive())) return { t: 'Loslassen! Michaela schaut!', c: C.bad, pulse: true };
    if (m.mode === 'walk' && m.sees) return { t: 'Nicht bewegen! Michaela läuft durch!', c: C.bad, pulse: true };
    if (m.mode === 'warn' || m.mode === 'walkOut') return { t: 'Achtung! Gleich schaut sie!', c: C.warn, pulse: true };
    if (m.mode === 'peek' && m.sees) return S.susp > 0.4 ? { t: 'Doppeltippen = unschuldig pfeifen!', c: C.warn } : { t: 'Nicht bewegen …', c: C.ink };
    if (m.mode === 'peek' && !m.sees) return { t: 'Sie sieht dich nicht – weiter!', c: C.good };
    if (b.babyCtrlHint || (b.hasCtrl && S.px > SOFA_X - 120)) return { t: tx('{N} hat den Controller! Hol ihn dir!'), c: C.warn };
    if (toyAhead()) return { t: 'Kurz tippen = über das Spielzeug hüpfen', c: C.ink };
    if (b.mode === 'sleep' && b.warn > 0) return { t: 'Das Babyphone! Oh nein …', c: C.warn, pulse: true };
    if (S.clock > 255) return { t: 'Gleich ist Schlafenszeit – beeil dich!', c: C.bad };
    if (S.evening === 1 && S.clock < 30) return { t: 'Halten = schleichen', c: C.ink };
    return { t: 'Halten = schleichen · Loslassen = erstarren', c: C.inkSoft };
  }
  function drawBottom() {
    uPanel(4, 684, W - 8, 112, { fill: C.cream, r: 18 });
    const h = currentHint();
    if (h) {
      const sc = h.pulse ? 1 + Math.sin(S.t * 12) * 0.04 : 1;
      ctx.save(); ctx.translate(W / 2, 712); ctx.scale(sc, sc);
      uText(h.t, 0, 0, { size: 18, weight: 900, align: 'center', color: h.c, maxW: 370 });
      ctx.restore();
    }
    drawMinimap(30, 745, 340);
    drawHelpers(778);
  }
  function drawMinimap(x, y, w) {
    ctx.save();
    const k = w / WORLD_W;
    G.roundRect(ctx, x, y - 4, w, 8, 4); ctx.fillStyle = '#eadfd2'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.outline; ctx.stroke();
    // Ziel
    G.roundRect(ctx, x + SOFA_X * k - 8, y - 9, 22, 12, 4); ctx.fillStyle = C.sofa; ctx.fill(); ctx.stroke();
    const m = S.mich;
    for (const d of DOORS) {
      const active = (S.state === 'sneak' || S.state === 'cut') && m.door === d && (m.mode === 'peek' || m.mode === 'warn' || m.mode === 'cut');
      ctx.fillStyle = active ? C.bad : C.woodDark;
      ctx.fillRect(x + d.x * k - 4, y - 12, 8, 12);
    }
    if (S.state !== 'finale') {
      ctx.fillStyle = C.warn;
      for (const t of S.toys) if (!t.done) { ctx.beginPath(); ctx.arc(x + t.x * k, y, 3, 0, TAU); ctx.fill(); }
      if (V.baby.vis) { ctx.beginPath(); ctx.arc(x + V.baby.x * k, y, 5, 0, TAU); ctx.fillStyle = C.baby; ctx.fill(); ctx.stroke(); }
      if (m.mode === 'walk') { ctx.beginPath(); ctx.arc(x + m.x * k, y, 5, 0, TAU); ctx.fillStyle = C.michaela; ctx.fill(); ctx.stroke(); }
    }
    ctx.beginPath(); ctx.arc(x + V.pat.x * k, y, 6.5, 0, TAU); ctx.fillStyle = C.patrick; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawHelpers(y) {
    const list = [];
    if (save.owned.headphones) list.push(['headphones', S.headphonesLeft > 0 ? '' : '✓']);
    if (save.owned.sneakers) list.push(['sneakers', '']);
    if (save.owned.early) list.push(['early', '']);
    if (save.owned.musicbox) list.push(['musicbox', '']);
    if (save.owned.playpen) list.push(['playpen', '']);
    if (S.cfg && S.cfg.flowers) list.push(['flowers', '']);
    if (S.cfg && S.cfg.oma) list.push(['grandma', '']);
    if (save.cons.pacifier > 0) list.push(['pacifier', '×' + save.cons.pacifier]);
    if (!list.length) {
      uText('Abend ' + S.evening + (S.cfg && S.cfg.hope ? ' · Hoffnungs-Abend' : '') + (S.cfg && S.cfg.glasses ? ' · Brille!' : ''), W / 2, y, { size: 13, weight: 700, align: 'center', color: C.inkSoft });
      return;
    }
    uText('Helfer:', 20, y, { size: 13, weight: 800, color: C.inkSoft });
    let x = 82;
    for (const [id, badge] of list) {
      const used = badge === '✓';
      ctx.save(); if (used) ctx.globalAlpha = 0.35;
      itemIcon(SHOP_BY[id], x, y, 26);
      ctx.restore();
      if (badge && !used) uText(badge, x + 14, y + 8, { size: 11, weight: 900, color: C.ink });
      x += 36;
    }
  }

  // ------------------------------------------------------------------ Zeichnen: Titel
  function drawTitle() {
    // Szene im Wohnzimmer als Kulisse
    S.camX = 760;
    SS.t = S.t; SS.evening = 0.55; SS.tvOn = 1; SS.babyphone = 0; SS.lamp = true;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, TOP_Y, W, BOTTOM_Y - TOP_Y); ctx.clip();
    ctx.translate(-S.camX, 0);
    if (call(G.scene, 'drawBackground', ctx, SS) === NOPE) fallbackBackground();
    call(G.scene, 'drawTvScreen', ctx, 'loading', 0.42 + 0.5 * (0.5 + 0.5 * Math.sin(S.t * 0.6)), S.t);
    const cyc = (S.t % 6) / 6;
    S.doors[BABYDOOR.id] = cyc > 0.45 && cyc < 0.85 ? 0.75 : 0.0;
    if (cyc > 0.5 && cyc < 0.82) drawMichaela(BABYDOOR.x + 14, FLOOR_Y, 'suspicious', 1, null, false);
    if (call(G.scene, 'drawDoorFronts', ctx, SS) === NOPE) fallbackDoors();
    drawBaby(1075, FLOOR_Y, cyc > 0.5 && cyc < 0.82 ? 'point' : 'laugh', -1);
    drawPatrick(980, FLOOR_Y, cyc > 0.5 && cyc < 0.82 ? 'whistle' : 'sneak', 'controller', 1);
    call(G.scene, 'drawForeground', ctx, SS);
    if (cyc > 0.5 && cyc < 0.82) call(G.fx, 'question', ctx, BABYDOOR.x + 10, FLOOR_Y - 200, (cyc - 0.5) * 6);
    call(G.fx, 'draw', ctx, 'world');
    ctx.restore();
    // Kopfbereich
    const g = ctx.createLinearGradient(0, 0, 0, 250);
    g.addColorStop(0, C.sky23); g.addColorStop(0.7, 'rgba(29,33,71,0.85)'); g.addColorStop(1, 'rgba(29,33,71,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 250);
    const bob = Math.sin(S.t * 2.2) * 3;
    ctx.save(); ctx.translate(W / 2, 92 + bob); ctx.rotate(-0.04);
    uText('Gleich, Schatz!', 0, 0, { size: 50, weight: 900, align: 'center', color: '#fff', outline: C.accent });
    ctx.restore();
    uText('Patrick will nur GTA 6 zocken', W / 2, 140, { size: 19, weight: 800, align: 'center', color: C.cream, outline: C.outline });
    if (save.record > 0 || save.evening > 1) {
      uPanel(W / 2 - 120, 162, 240, 36, { fill: C.cream, r: 17 });
      uText('Rekord: ' + fmtPct(save.record) + '  ·  Abend ' + save.evening, W / 2, 178, { size: 15, weight: 800, align: 'center', color: C.ink });
    }
    // Münzen + Ton
    uPanel(10, 10, 84, 36, { fill: C.cream, r: 18 });
    uCoin(30, 28, 11); uText(String(save.coins), 46, 29, { size: 17, weight: 900 });
    iconBtn('tSound', W - 62, 8, 52, 40, save.sound ? 'sound' : 'mute', () => G.audio.toggle());
    // Knöpfe
    ctx.fillStyle = C.outline; ctx.fillRect(0, BOTTOM_Y, W, H - BOTTOM_Y);
    button('tPlay', 50, 690, 300, 58, save.evening > 1 ? 'Abend ' + save.evening + ' spielen' : 'Spielen', { fill: C.accent, size: 24, icon: 'play' }, () => goIntro());
    button('tShop', 50, 756, 145, 38, 'Shop', { fill: C.good, size: 18, icon: 'shop' }, () => openShop('title'));
    button('tAlbum', 205, 756, 145, 38, 'Album', { fill: C.patrick, size: 18, icon: 'album' }, () => openAlbum('title'));
  }
  function button(id, x, y, w, h, label, o, fn) {
    o = o || {}; o.pressed = pressedBtn === id;
    uButton(x, y, w, h, label, o);
    regBtn(id, x, y, w, h, fn);
  }

  // ------------------------------------------------------------------ Zeichnen: Intro-Karte
  function drawIntro() {
    drawWorld(); drawHUD(); drawBottom();
    ctx.save(); ctx.fillStyle = 'rgba(43,34,51,0.45)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const a = G.easeOutBack(clamp(S.st / 0.45, 0, 1));
    const L = S.introLines || [];
    // Höhe vorberechnen
    let h = 120;
    for (const l of L) h += wrap(l.t, 290, l.size, l.w).length * l.size * 1.25 + 8 + (l.gap || 0);
    h = Math.max(300, h + 80);
    const y0 = clamp(400 - h / 2, 120, 200);
    ctx.save(); ctx.translate(W / 2, y0 + h / 2); ctx.scale(a, a); ctx.translate(-W / 2, -(y0 + h / 2));
    uPanel(28, y0, W - 56, h, { fill: C.cream, r: 22 });
    uText('Abend ' + S.evening, W / 2, y0 + 44, { size: 40, weight: 900, align: 'center', color: C.ink });
    uText(DAYS[(S.evening - 1) % 7] + ', 18:00 Uhr', W / 2, y0 + 80, { size: 15, weight: 700, align: 'center', color: C.inkSoft });
    if (S.cfg && S.cfg.glasses) drawPortrait('michaela', W - 76, y0 + 52, 56, 'suspicious', true);
    let y = y0 + 116;
    for (const l of L) {
      y += l.gap || 0;
      y += textBlock(l.t, W / 2, y, 290, { size: l.size, weight: l.w, color: l.color, align: 'center' }) + 8;
    }
    ctx.restore();
    if (S.st > 0.3) button('iGo', 80, y0 + h - 70, 240, 54, 'Los geht’s!', { fill: C.good, size: 22, icon: 'play' }, () => startSneak());
  }

  // ------------------------------------------------------------------ Zeichnen: Minispiel-Rahmen
  function drawMg() {
    const mg = S.mg; if (!mg) return;
    ctx.save(); ctx.fillStyle = 'rgba(43,34,51,0.62)'; ctx.fillRect(0, TOP_Y, W, BOTTOM_Y - TOP_Y); ctx.restore();
    // Kopf
    uPanel(10, 112, W - 20, 72, { fill: C.cream, r: 16 });
    const expr = mg.who === 'baby' ? (mg.done ? (mg.won ? 'laugh' : 'cry') : 'cry') : (mg.done ? (mg.won ? 'happy' : 'sad') : 'call');
    drawPortrait(mg.who === 'baby' ? 'baby' : 'michaela', 50, 148, 58, expr, mg.who !== 'baby' && S.cfg && S.cfg.glasses);
    uText(tx(mg.def.title || 'Minispiel'), 88, 132, { size: 19, weight: 900, color: C.ink, maxW: 290 });
    uText(tx(mg.def.instruction || ''), 88, 156, { size: 14, weight: 700, color: C.inkSoft, maxW: 290 });
    const tv = mg.time / mg.dur;
    uBar(88, 168, 286, 10, tv, { fill: tv < 0.3 ? C.bad : C.good });
    // Rahmen + Inhalt
    uPanel(14, 184, W - 28, 482, { fill: C.outline, r: 20 });
    const r = mg.api.rect;
    ctx.save();
    G.roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.clip();
    ctx.fillStyle = C.cream; ctx.fillRect(r.x, r.y, r.w, r.h);
    call(mg.inst, 'draw', ctx);
    ctx.restore();
    // Bereit-Overlay
    if (mg.ready > 0) {
      const a = clamp(mg.ready / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = Math.min(1, a + 0.2) * 0.75; ctx.fillStyle = C.outline; G.roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill(); ctx.restore();
      ctx.save(); ctx.globalAlpha = clamp(mg.ready / 0.2, 0, 1);
      textBlock(tx(mg.def.instruction || ''), W / 2, 380, 300, { size: 26, weight: 900, align: 'center', color: '#fff', outline: C.outline });
      uText(mg.ready > 0.45 ? 'Bereit?' : 'Los!', W / 2, 480, { size: 38, weight: 900, align: 'center', color: C.warn, outline: C.outline });
      ctx.restore();
    }
    if (mg.done) {
      const a = G.easeOutBack(clamp(mg.over / 0.3, 0, 1));
      ctx.save(); ctx.fillStyle = 'rgba(43,34,51,0.35)'; G.roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.translate(W / 2, 425); ctx.scale(a, a);
      uPanel(-140, -44, 280, 88, { fill: mg.won ? C.good : C.bad, r: 22 });
      uText(mg.won ? 'Geschafft!' : (mg.selfLost ? 'Hoppla!' : 'Zu langsam!'), 0, 2, { size: 36, weight: 900, align: 'center', color: '#fff', outline: C.outline });
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------ Zeichnen: Finale-Karte
  function drawFinaleOverlay() {
    const F = S.fin; if (!F) return;
    if (F.phase === 'sit' && F.t < 1.0) {
      // Zeitlupe-Vignette
      ctx.save(); ctx.globalAlpha = 0.35 * (1 - F.t); ctx.fillStyle = '#000'; ctx.fillRect(0, TOP_Y, W, 30); ctx.fillRect(0, BOTTOM_Y - 30, W, 30); ctx.restore();
    }
    if (F.phase !== 'card') return;
    const a = G.easeOutBack(clamp(F.ct / 0.45, 0, 1));
    ctx.save(); ctx.fillStyle = 'rgba(43,34,51,' + (0.45 * clamp(F.ct / 0.3, 0, 1)) + ')'; ctx.fillRect(0, TOP_Y, W, BOTTOM_Y - TOP_Y); ctx.restore();
    const title = tx(F.ex.title);
    const lines = wrap(title, 290, 26, 900);
    const h = 120 + lines.length * 32;
    const y0 = 200;
    ctx.save(); ctx.translate(W / 2, y0 + h / 2); ctx.rotate((1 - a) * -0.3 - 0.02); ctx.scale(a, a); ctx.translate(-W / 2, -(y0 + h / 2));
    uPanel(30, y0, W - 60, h, { fill: '#fff', r: 18 });
    uText('Ausrede #' + F.ex.no, W / 2, y0 + 32, { size: 18, weight: 900, align: 'center', color: C.accent });
    for (let i = 0; i < lines.length; i++) uText(lines[i], W / 2, y0 + 70 + i * 32, { size: 26, weight: 900, align: 'center', color: C.ink });
    uText(F.ex.kind === 'baby' ? 'Baby-Ausrede' : 'Haushalts-Ausrede', W / 2, y0 + h - 26, { size: 13, weight: 700, align: 'center', color: C.inkSoft });
    if (F.isNew) {
      ctx.save(); ctx.translate(W - 62, y0 + 8); ctx.rotate(0.25);
      uPanel(-34, -16, 68, 32, { fill: C.warn, r: 12 }); uText('NEU!', 0, 1, { size: 16, weight: 900, align: 'center', color: C.ink });
      ctx.restore();
    }
    ctx.restore();
    if (F.ct > 0.8 && Math.sin(S.t * 5) > -0.3) uText('Tippen zum Weitermachen', W / 2, y0 + h + 28, { size: 15, weight: 800, align: 'center', color: '#fff', outline: C.outline });
  }

  // ------------------------------------------------------------------ Zeichnen: Ergebnis
  function drawResult() {
    drawWorld(); drawHUD();
    ctx.save(); ctx.fillStyle = 'rgba(43,34,51,0.55)'; ctx.fillRect(0, TOP_Y, W, H - TOP_Y); ctx.restore();
    const R = S.result; if (!R) return;
    const a = G.easeOutBack(clamp(S.st / 0.4, 0, 1));
    ctx.save(); ctx.translate(W / 2, 400); ctx.scale(a, a); ctx.translate(-W / 2, -400);
    uPanel(18, 118, W - 36, R.ex && R.isNew ? 442 : 380, { fill: C.cream, r: 22 });
    uText('Abend ' + R.evening + ' ist vorbei', W / 2, 150, { size: 26, weight: 900, align: 'center' });
    let reason;
    if (R.kind === 'excuse' && R.ex) reason = 'Ausrede #' + R.ex.no + ': ' + tx(R.ex.title);
    else reason = '„Kommst du ins Bett?“ – 23:00 Uhr.';
    let y = 182;
    y += textBlock(reason, W / 2, y, 320, { size: 16, weight: 800, align: 'center', color: C.inkSoft });
    y += 14;
    uText('Am nächsten dran:', W / 2, y, { size: 16, weight: 800, align: 'center', color: C.ink }); y += 42;
    const pulse = R.newRecord ? 1 + Math.sin(S.t * 6) * 0.04 : 1;
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(pulse, pulse);
    uText(fmtPct(R.peak), 0, 0, { size: 46, weight: 900, align: 'center', color: C.accent, outline: '#fff' });
    ctx.restore();
    y += 36;
    uBar(48, y, W - 96, 22, R.peak, { fill: C.accent, marker: Math.max(R.old, 0) || null }); y += 34;
    uText(R.newRecord ? 'Alter Rekord: ' + fmtPct(R.old) : 'Rekord: ' + fmtPct(save.record), W / 2, y, { size: 13, weight: 700, align: 'center', color: C.inkSoft }); y += 26;
    if (R.newRecord) {
      ctx.save(); ctx.translate(W / 2, y + 4); ctx.rotate(Math.sin(S.t * 4) * 0.05);
      uText('Neuer Rekord!', 0, 0, { size: 28, weight: 900, align: 'center', color: C.warn, outline: C.outline });
      ctx.restore(); y += 40;
    } else { uText(R.kind === 'bed' ? 'Schlaf gut, Patrick. Morgen ist auch ein Abend.' : 'So knapp! Morgen klappt’s bestimmt …', W / 2, y + 2, { size: 15, weight: 800, align: 'center', color: C.ink }); y += 32; }
    // Gutpunkte
    const total = R.wins * 5 + R.progressPts + R.recordBonus;
    uCoin(110, y + 2, 12);
    uText('+' + total + ' Gutpunkte', 128, y + 3, { size: 20, weight: 900, color: C.ink }); y += 26;
    let det = 'Fortschritt +' + R.progressPts;
    if (R.wins) det = 'Hausarbeit ' + R.wins + '×5 · ' + det;
    if (R.recordBonus) det += ' · Rekord +' + R.recordBonus;
    uText(det, W / 2, y, { size: 13, weight: 700, align: 'center', color: C.inkSoft }); y += 22;
    if (R.ex && R.isNew) {
      uPanel(50, y, W - 100, 62, { fill: '#fff', r: 14 });
      drawBmp(portraitIcon(R.ex.kind === 'baby' ? 'baby' : 'michaela', R.ex.kind === 'baby' ? 'laugh' : 'happy'), 84, y + 31, 46) ||
        drawPortrait(R.ex.kind === 'baby' ? 'baby' : 'michaela', 84, y + 31, 46, 'happy');
      uText('Neu im Album!', 116, y + 18, { size: 13, weight: 900, color: C.accent });
      uText('#' + R.ex.no + ' ' + tx(R.ex.title), 116, y + 41, { size: 14, weight: 800, color: C.ink, maxW: 220 });
    } else if (R.ex) {
      uText('Diese Ausrede kennst du schon.', W / 2, y + 22, { size: 13, weight: 700, align: 'center', color: C.inkSoft });
    }
    ctx.restore();
    if (S.st > 0.4) {
      button('rNext', 50, 690, 300, 54, 'Nächster Abend', { fill: C.accent, size: 22, icon: 'play' }, () => goIntro());
      button('rShop', 50, 752, 145, 40, 'Shop', { fill: C.good, size: 18, icon: 'shop' }, () => openShop('result'));
      button('rAlbum', 205, 752, 145, 40, 'Album', { fill: C.patrick, size: 18, icon: 'album' }, () => openAlbum('result'));
    }
  }

  // ------------------------------------------------------------------ Zeichnen: Shop
  function screenBg(c1) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, c1); g.addColorStop(1, C.outline);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function drawShop() {
    screenBg('#4a3a5c');
    uText('Gutpunkte-Laden', W / 2, 44, { size: 32, weight: 900, align: 'center', color: '#fff', outline: C.accent });
    uPanel(W / 2 - 60, 68, 120, 36, { fill: C.cream, r: 18 });
    uCoin(W / 2 - 36, 86, 12); uText(String(save.coins), W / 2 - 18, 87, { size: 19, weight: 900 });
    textBlock('Patrick macht Hausarbeit, um sich von Hausarbeit freizukaufen.', W / 2, 122, 340, { size: 13, weight: 700, align: 'center', color: C.cream });
    let y = 152;
    for (const it of SHOP) {
      const owned = !it.cons && save.owned[it.id];
      const cnt = it.cons ? (save.cons[it.id] || 0) : 0;
      let dx = 0;
      if (S.shopShake && S.shopShake.id === it.id) dx = Math.sin(S.shopShake.t * 50) * 6 * (1 - S.shopShake.t / 0.5);
      const p = pressedBtn === 'shop_' + it.id;
      ctx.save(); ctx.translate(dx, p ? 2 : 0);
      uPanel(14, y, W - 28, 60, { fill: owned ? '#e3f5e9' : C.cream, r: 14 });
      itemIcon(it, 46, y + 30, 42);
      uText(tx(it.name), 80, y + 19, { size: 15, weight: 900, color: C.ink, maxW: 206 });
      uText(tx(it.desc), 80, y + 41, { size: 11.5, weight: 700, color: C.inkSoft, maxW: 206 });
      if (owned) {
        uText('✓ Hast du', 340, y + 30, { size: 15, weight: 900, align: 'center', color: C.good });
      } else {
        const afford = save.coins >= it.price;
        uPanel(294, y + 12, 82, 36, { fill: afford ? C.warn : '#d9cfc2', r: 12 });
        uCoin(312, y + 30, 9);
        uText(String(it.price), 342, y + 31, { size: 17, weight: 900, align: 'center', color: C.ink });
        if (cnt > 0) uText('×' + cnt, 286, y + 49, { size: 12, weight: 900, align: 'right', color: C.good });
      }
      ctx.restore();
      regBtn('shop_' + it.id, 14, y, W - 28, 60, () => buy(it));
      y += 65;
    }
    button('sBack', 110, 724, 180, 50, 'Zurück', { fill: C.patrick, size: 20, icon: 'back' }, () => { setState(S.back === 'result' ? 'result' : 'title'); S.st = 1; });
  }

  // ------------------------------------------------------------------ Zeichnen: Album
  function drawAlbum() {
    screenBg('#3b4a6b');
    uText('Ausreden-Album', W / 2, 42, { size: 32, weight: 900, align: 'center', color: '#fff', outline: C.patrick });
    const n = EXCUSES.filter(e => save.album.indexOf(e.id) >= 0).length;
    uPanel(W / 2 - 70, 66, 140, 34, { fill: C.cream, r: 17 });
    uText(n + ' von ' + EXCUSES.length, W / 2, 84, { size: 17, weight: 900, align: 'center' });
    uText('Jede Ausrede ist ein Abend, an dem es fast geklappt hätte.', W / 2, 116, { size: 12, weight: 700, align: 'center', color: C.cream, maxW: 370 });
    const cols = 3, cw = 120, ch = 54, gx = 6, gy = 4, x0 = (W - (cols * cw + (cols - 1) * gx)) / 2, y0 = 134;
    for (let i = 0; i < EXCUSES.length; i++) {
      const e = EXCUSES[i], col = i % cols, row = Math.floor(i / cols);
      const x = x0 + col * (cw + gx), y = y0 + row * (ch + gy);
      const un = save.album.indexOf(e.id) >= 0;
      uPanel(x, y, cw, ch, { fill: un ? (e.kind === 'baby' ? '#fff4c2' : '#ffe3d2') : '#5a5068', r: 10 });
      uText('#' + e.no, x + 7, y + 11, { size: 10, weight: 900, color: un ? C.accent : '#a89cb8' });
      if (un) {
        const lines = wrap(tx(e.title), cw - 12, 11, 800);
        for (let k = 0; k < Math.min(3, lines.length); k++) uText(lines[k], x + cw / 2, y + 23 + k * 12 - (lines.length > 2 ? 4 : 0), { size: 11, weight: 800, align: 'center', color: C.ink, maxW: cw - 8 });
        regBtn('alb_' + e.id, x, y, cw, ch, () => { S.albumSel = e; });
      } else {
        uIcon('lock', x + cw / 2 - 18, y + ch / 2 + 3, 18);
        uText('???', x + cw / 2 + 12, y + ch / 2 + 3, { size: 16, weight: 900, align: 'center', color: '#a89cb8' });
      }
    }
    button('aBack', 110, 728, 180, 50, 'Zurück', { fill: C.patrick, size: 20, icon: 'back' }, () => { setState(S.back === 'result' ? 'result' : 'title'); S.st = 1; });
    if (S.albumSel) {
      const e = S.albumSel;
      ctx.save(); ctx.fillStyle = 'rgba(20,16,30,0.7)'; ctx.fillRect(0, 0, W, H); ctx.restore();
      uPanel(36, 250, W - 72, 270, { fill: '#fff', r: 20 });
      drawBmp(portraitIcon(e.kind === 'baby' ? 'baby' : 'michaela', e.kind === 'baby' ? 'laugh' : 'call'), W / 2, 302, 72) ||
        drawPortrait(e.kind === 'baby' ? 'baby' : 'michaela', W / 2, 302, 72, 'happy');
      uText('Ausrede #' + e.no, W / 2, 356, { size: 16, weight: 900, align: 'center', color: C.accent });
      textBlock(tx(e.title), W / 2, 386, 290, { size: 22, weight: 900, align: 'center', color: C.ink });
      const q = e.steps.find(s => s[1] === 'say' && s[2] !== 'p');
      if (q) textBlock('„' + tx(q[3]) + '“', W / 2, 446, 290, { size: 14, weight: 700, align: 'center', color: C.inkSoft });
      uText('Tippen zum Schließen', W / 2, 505, { size: 12, weight: 700, align: 'center', color: C.inkSoft });
    }
  }

  // ------------------------------------------------------------------ Pause & Overlays
  function drawPause() {
    ctx.save(); ctx.fillStyle = 'rgba(20,16,30,0.72)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    uPanel(50, 250, 300, 300, { fill: C.cream, r: 22 });
    uText('Pause', W / 2, 292, { size: 34, weight: 900, align: 'center' });
    uText('Michaela wartet geduldig.', W / 2, 326, { size: 14, weight: 700, align: 'center', color: C.inkSoft });
    button('pzGo', 80, 352, 240, 52, 'Weiter', { fill: C.good, size: 22, icon: 'play' }, () => { S.paused = false; });
    button('pzSound', 80, 414, 240, 46, save.sound ? 'Ton: an' : 'Ton: aus', { fill: C.patrick, size: 18, icon: save.sound ? 'sound' : 'mute' }, () => G.audio.toggle());
    button('pzTitle', 80, 470, 240, 46, 'Zum Titel', { fill: C.inkSoft, size: 18, icon: 'back' }, () => { S.paused = false; S.mg = null; S.cut = null; goTitle(); });
  }
  function drawOverlays() {
    for (const f of S.floaters) {
      const a = 1 - clamp((f.t - 0.8) / 0.5, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      uText(f.text, f.x, f.y - f.t * 26, { size: 17, weight: 900, align: 'center', color: C.good, outline: '#fff' });
      ctx.restore();
    }
    if (S.toast) {
      const t = S.toast, a = clamp(t.t / 0.15, 0, 1) * clamp((t.dur - t.t) / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      setFont(16, 800);
      const w = Math.min(360, ctx.measureText(t.text).width + 36);
      const y = (S.state === 'shop' || S.state === 'album') ? 690 : 628;
      uPanel(W / 2 - w / 2, y - 20, w, 40, { fill: C.outline, r: 20 });
      uText(t.text, W / 2, y + 1, { size: 16, weight: 800, align: 'center', color: '#fff', maxW: 340 });
      ctx.restore();
    }
  }

  function draw() {
    if (anyFail && typeof ctx.reset === 'function') { try { ctx.reset(); } catch (e) { /* egal */ } }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = C.outline; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const k = view.dpr * view.scale;
    ctx.setTransform(k, 0, 0, k, view.ox * view.dpr, view.oy * view.dpr);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    ctx.fillStyle = C.outline; ctx.fillRect(0, 0, W, H);
    switch (S.state) {
      case 'title': drawTitle(); break;
      case 'intro': drawIntro(); break;
      case 'sneak': case 'cut': drawWorld(); drawBabyphoneAlert(); drawHUD(); drawBottom(); break;
      case 'mg': drawWorld(); drawHUD(); drawMg(); drawBottom(); break;
      case 'finale': drawWorld(); drawHUD(); drawBottom(); drawFinaleOverlay(); break;
      case 'result': drawResult(); break;
      case 'shop': drawShop(); break;
      case 'album': drawAlbum(); break;
      default: break;
    }
    call(G.fx, 'draw', ctx, 'screen');
    drawOverlays();
    if (S.paused) drawPause();
    ctx.restore();
    // Buttons für nächsten Frame übernehmen
    const tmp = btns; btns = btnsNext; btnsNext = tmp; btnsNext.length = 0;
  }

  // ------------------------------------------------------------------ Hauptschleife
  let lastFrame = 0;
  function frame(now) {
    call(G.scene, 'prewarm', view.dpr * view.scale);
  requestAnimationFrame(frame);
    const tnow = now / 1000;
    let dt = lastFrame ? tnow - lastFrame : 1 / 60;
    lastFrame = tnow;
    dt = clamp(dt, 0, 0.1);
    try {
      if (!S.paused) {
        let rest = dt * S.timeScale;
        let n = 0;
        while (rest > 1e-6 && n < 8) {
          const step = Math.min(rest, 1 / 30);
          update(step * (S.state === 'finale' ? S.slow : 1));
          rest -= step; n++;
        }
      }
      draw();
    } catch (e) { fail('frame', e); }
  }
  requestAnimationFrame(frame);

  // ------------------------------------------------------------------ Debug-Hooks für automatische Tests
  G.debug = {
    state() {
      return {
        state: S.state, paused: S.paused, evening: S.evening, clock: Math.round(S.clock), time: fmtTime(S.clock), px: Math.round(S.px),
        hope: S.hope, peak: S.fin ? S.fin.peak : null, finalePhase: S.fin ? S.fin.phase : null, excuse: S.fin && S.fin.ex ? S.fin.ex.id : null,
        record: save.record, coins: save.coins, owned: Object.assign({}, save.owned), cons: Object.assign({}, save.cons), album: save.album.slice(),
        mich: S.mich.mode, michSees: S.mich.sees, babyPointing: S.baby.pointT >= 0, toyAhead: !!(S.state === 'sneak' && toyAhead()), babyHasController: S.baby.hasCtrl, glasses: !!(S.cfg && S.cfg.glasses), hopeEvening: S.cfg ? S.cfg.hope : null, baby: S.baby.mode, susp: S.susp,
        minigame: S.mg ? S.mg.def.id : null, cut: !!S.cut, wins: S.wins, excusesTotal: EXCUSES.length,
        minigames: (G.minigames.list || []).map(d => d.id), errors: Object.keys(warned)
      };
    },
    startEvening(n) { S.paused = false; setupEvening(n || save.evening); setState('sneak'); return this.state(); },
    catchNow(id) { if (S.state !== 'sneak') this.startEvening(); caught('michaela', id); return true; },
    babyCall() { if (S.state !== 'sneak') this.startEvening(); babyCall(); return true; },
    reachSofa() { if (S.state !== 'sneak') this.startEvening(); S.baby.hasCtrl = false; S.px = SOFA_X; startFinale(); return S.fin.ex.id; },
    setTimeScale(n) { S.timeScale = clamp(num(n, 1), 0, 20); return S.timeScale; },
    skipToResult() {
      if (S.state === 'finale' && S.fin) { const F = S.fin; F.p = F.peak; S.hope = Math.max(S.hope, F.peak); if (F.phase !== 'card') showCard(F); endEvening({ kind: 'excuse', ex: F.ex, isNew: F.isNew }); }
      else { if (!S.cfg) setupEvening(save.evening); endEvening({ kind: 'bed' }); }
      return this.state();
    },
    give(c) { save.coins += Math.floor(num(c, 0)); persist(); return save.coins; },
    go(name) { if (name === 'shop') openShop('title'); else if (name === 'album') openAlbum('title'); else if (name === 'intro') goIntro(); else goTitle(); return S.state; },
    excuse(id) { S.forceExcuse = id; return !!EX_BY[id]; },
    tweak(o) {
      o = o || {};
      if (!S.cfg) setupEvening(save.evening);
      if (o.clock != null) S.clock = o.clock;
      if (o.px != null) S.px = o.px;
      if (o.glasses != null) S.cfg.glasses = !!o.glasses;
      if (o.cries != null) S.cfg.cries = !!o.cries;
      if (o.babyMode) setupBaby(o.babyMode, true);
      if (o.babyX != null) { S.baby.x = o.babyX; S.baby.tx = o.babyX; }
      if (o.babyCd != null) S.baby.cd = o.babyCd;
      if (o.cryIn != null) S.baby.cryT = o.cryIn;
      if (o.michTimer != null) { S.mich.mode = 'hidden'; S.mich.timer = o.michTimer; }
      if (o.noToys) S.toys.length = 0;
      if (o.toyAt != null) { S.toys.push({ type: 'duck', x: o.toyAt, done: false, squash: 0 }); S.toys.sort((a, b) => a.x - b.x); }
      return this.state();
    },
    winMinigame() { if (S.mg) S.mg.api.win(); },
    loseMinigame() { if (S.mg) S.mg.api.lose(); },
    peek() { if (S.state === 'sneak') startPeek(nearestDoor(S.px), 0.3); },
    reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* egal */ } const d = defSave(); for (const k in d) save[k] = d[k]; goTitle(); },
    btns() { return btns.map(b => ({ id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2 })); },
    excuses: EXCUSES.map(e => e.id)
  };
})();
