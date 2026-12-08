// 20_scene.js – Agent SCENE: Wohnung, Requisiten, Effekte, UI-Helfer für „Gleich, Schatz!“
// Klassisches Script, hängt alles an G.scene / G.fx / G.ui. Canvas 2D, keine Bilder.
(function () {
  'use strict';
  const S = G.scene, C = G.COLORS, OL = C.outline;
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = G.clamp, lerp = G.lerp;
  const NO = Object.freeze({});

  // ------------------------------------------------------------------ Konstanten (Vertrag)
  S.WORLD_W = 1200; S.TOP_Y = 110; S.BOTTOM_Y = 680; S.FLOOR_Y = 600;
  S.START_X = 80;
  S.SOFA_X = 1000;
  S.TV_X = 1150;
  S.DOORS = [{ id: 'kitchen', x: 190 }, { id: 'bath', x: 560 }, { id: 'babyroom', x: 860 }];
  S.ROOMS = [{ id: 'kitchen', x0: 0, x1: 400 }, { id: 'hall', x0: 400, x1: 720 }, { id: 'living', x0: 720, x1: 1200 }];
  // Zusätzliche (optionale) Infos für die Engine
  S.DOOR_W = 96; S.DOOR_H = 236;
  S.TV_RECT = { x: 1106, y: 466, w: 88, h: 50 };   // Bildschirmfläche des Fernsehers (Welt)
  S.SEAT_Y = 560;                                   // Oberkante Sitzpolster

  const TOP = 110, FLOOR = 600, H = 570, DOOR_TOP = 364;

  // ------------------------------------------------------------------ Farb-Helfer
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const _mc = new Map();
  function mix(a, b, t) {
    const k = a + b + t;
    let v = _mc.get(k);
    if (v === undefined) {
      v = (HEX.test(a) && HEX.test(b)) ? G.mixColor(a, b, clamp(t, 0, 1)) : a;
      if (_mc.size > 4000) _mc.clear();
      _mc.set(k, v);
    }
    return v;
  }
  const dk = (c, t) => mix(c, OL, t == null ? 0.2 : t);
  const lt = (c, t) => mix(c, '#ffffff', t == null ? 0.35 : t);
  const q200 = e => Math.round(e * 200) / 200;
  function mix3(c0, c1, c2, e) {
    e = q200(clamp(e, 0, 1));
    return e < 0.5 ? mix(c0, c1, q200(e * 2)) : mix(c1, c2, q200((e - 0.5) * 2));
  }
  function rgba(hex, a) {
    return 'rgba(' + parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16) + ',' + a.toFixed(3) + ')';
  }
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  // ------------------------------------------------------------------ Zeichen-Helfer
  function fs(ctx, fill, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OL; ctx.stroke(); }
  }
  function box(ctx, x, y, w, h, r, fill, o) {
    o = o || NO;
    G.roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill; ctx.fill();
    if (o.sb || o.sr || o.sl || o.hl) {
      ctx.save(); ctx.clip();
      ctx.fillStyle = o.sc || dk(fill, 0.16);
      if (o.sb) ctx.fillRect(x, y + h - o.sb, w, o.sb);
      if (o.sr) ctx.fillRect(x + w - o.sr, y, o.sr, h);
      if (o.sl) ctx.fillRect(x, y, o.sl, h);
      if (o.hl) { ctx.fillStyle = o.hc || lt(fill, 0.4); ctx.fillRect(x, y, w, o.hl); }
      ctx.restore();
    }
    const lw = o.lw == null ? 3 : o.lw;
    if (lw > 0) { G.roundRect(ctx, x, y, w, h, r); ctx.lineWidth = lw; ctx.strokeStyle = o.stroke || OL; ctx.stroke(); }
  }
  function circle(ctx, x, y, r, fill, lw) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); fs(ctx, fill, lw); }
  function ell(ctx, x, y, rx, ry, fill, lw, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); fs(ctx, fill, lw); }
  function line(ctx, x1, y1, x2, y2, col, lw) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
  }
  function poly(ctx, pts) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  }
  // doppelter Strich (Umriss + Farbe) für Stangen, Kabel usw.
  function rod(ctx, pts, col, w, closed) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    if (closed) ctx.closePath();
    ctx.lineWidth = w + 4; ctx.strokeStyle = OL; ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
  }
  function heartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.35, y - s * 0.05, x - s * 0.62, y - s * 1.12, x, y - s * 0.38);
    ctx.bezierCurveTo(x + s * 0.62, y - s * 1.12, x + s * 1.35, y - s * 0.05, x, y + s * 0.9);
    ctx.closePath();
  }
  function starPath(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (rot || 0) - PI / 2 + i * PI / n, r = i % 2 ? r2 : r1;
      if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }
  function sparklePath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.closePath();
  }
  function shadowEll(ctx, x, y, rx, ry, a) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fillStyle = 'rgba(43,34,51,' + (a == null ? 0.2 : a) + ')'; ctx.fill();
  }
  function font(size, weight, italic) { return (italic ? 'italic ' : '') + (weight || 800) + ' ' + size + 'px ' + G.FONT; }
  function grain(ctx, x, y, w, h, col, r, n) {
    ctx.strokeStyle = col; ctx.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const yy = y + 3 + r() * (h - 6), x0 = x + r() * w * 0.5, len = w * (0.2 + r() * 0.45);
      ctx.beginPath(); ctx.moveTo(x0, yy);
      ctx.quadraticCurveTo(x0 + len * 0.5, yy + (r() - 0.5) * 3, Math.min(x + w - 2, x0 + len), yy);
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------------ Fenster / Licht-Geometrie
  const WINDOWS = [
    { x: 278, y: 223, w: 84, h: 124, panes: [[278, 223, 38, 124], [324, 223, 38, 124]], seed: 3 },
    { x: 945, y: 204, w: 80, h: 140, panes: [[945, 204, 36, 140], [989, 204, 36, 140]], seed: 7 }
  ];
  // Pro Fenster vorberechnete Sterne, Häuser, Wolken
  WINDOWS.forEach(W => {
    const r = rng(W.seed);
    W.stars = [];
    for (let i = 0; i < 16; i++) W.stars.push(r() * W.w, r() * W.h * 0.62, 0.7 + r() * 1.1, r() * 6);
    W.bld = [];
    let x = -4;
    while (x < W.w + 4) {
      const bw = 12 + r() * 16, bh = 14 + r() * W.h * 0.3;
      const lit = [];
      for (let yy = 5; yy < bh - 5; yy += 7) for (let xx = 3; xx < bw - 4; xx += 6) if (r() < 0.6) lit.push(xx, yy, 0.25 + r() * 0.7);
      W.bld.push({ x: x, w: bw, h: bh, lit: lit, ant: r() < 0.25 });
      x += bw + 1 + r() * 3;
    }
    W.clouds = [r() * W.w, 0.18 + r() * 0.2, 0.8 + r() * 0.4, r() * W.w, 0.35 + r() * 0.15, 0.6 + r() * 0.3];
  });

  const LIGHT_CLIP = (typeof Path2D !== 'undefined') ? (() => {
    const p = new Path2D();
    p.rect(-20, TOP, 1240, H);
    WINDOWS.forEach(W => W.panes.forEach(q => p.rect(q[0], q[1], q[2], q[3])));
    const R = S.TV_RECT; p.rect(R.x, R.y, R.w, R.h);
    return p;
  })() : null;

  // Lichtfarbe (Multiply) über den Abend
  const LK = [[0, 255, 248, 236], [0.35, 246, 222, 204], [0.7, 198, 174, 210], [1, 148, 134, 192]];
  const _ls = new Map();
  function lightStr(e, pw) {
    const q = Math.round(clamp(e, 0, 1) * 100);
    const key = q * 1000 + Math.round(pw * 100);
    let v = _ls.get(key);
    if (v) return v;
    const ee = q / 100;
    let i = 0; while (i < LK.length - 2 && ee > LK[i + 1][0]) i++;
    const a = LK[i], b = LK[i + 1], tt = clamp((ee - a[0]) / (b[0] - a[0]), 0, 1);
    const ch = k => Math.round(255 * Math.pow(lerp(a[k], b[k], tt) / 255, pw));
    v = 'rgb(' + ch(1) + ',' + ch(2) + ',' + ch(3) + ')';
    _ls.set(key, v);
    return v;
  }
  function lightRGB(e, pw, out) {
    const ee = clamp(e, 0, 1);
    let i = 0; while (i < LK.length - 2 && ee > LK[i + 1][0]) i++;
    const a = LK[i], b = LK[i + 1], tt = clamp((ee - a[0]) / (b[0] - a[0]), 0, 1);
    for (let k = 0; k < 3; k++) out[k] = Math.pow(lerp(a[k + 1], b[k + 1], tt) / 255, pw);
    return out;
  }
  function clipLight(ctx) {
    if (LIGHT_CLIP) ctx.clip(LIGHT_CLIP, 'evenodd');
  }
  function applyMultiply(ctx, col) {
    if (col === 'rgb(255,255,255)') return;
    ctx.save();
    clipLight(ctx);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = col;
    ctx.fillRect(-20, TOP, 1240, H);
    ctx.restore();
  }
  // Getönte Farben für Türen (gleiches Licht wie Hintergrund)
  let _tintKey = -1; const _tint = new Map(); const _lrgb = [1, 1, 1];
  function tintFor(e) {
    const key = Math.round(clamp(e, 0, 1) * 100);
    if (key !== _tintKey) { _tintKey = key; _tint.clear(); lightRGB(key / 100, 0.7, _lrgb); }
    return function (c) {
      let v = _tint.get(c);
      if (v === undefined) {
        if (!HEX.test(c)) return c;
        v = '#' + [1, 3, 5].map((p, i) => Math.round(parseInt(c.slice(p, p + 2), 16) * _lrgb[i]).toString(16).padStart(2, '0')).join('');
        _tint.set(c, v);
      }
      return v;
    };
  }

  // ------------------------------------------------------------------ Statische Wohnung (wird gecacht)
  const WALL_TRIM = '#fff6ea', CUT = '#efe0cf', CAB = '#86b9a4';

  function walls(ctx) {
    ctx.fillStyle = C.wallKitchen; ctx.fillRect(-4, TOP, 404, 490);
    ctx.fillStyle = C.wallHall; ctx.fillRect(400, TOP, 320, 490);
    ctx.fillStyle = C.wallLiving; ctx.fillRect(720, TOP, 484, 490);
    // Küche: kleine Rauten
    ctx.fillStyle = dk(C.wallKitchen, 0.07);
    for (let y = 152, r = 0; y < 430; y += 28, r++) {
      for (let x = (r % 2) * 14 + 6; x < 400; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 3); ctx.lineTo(x - 3, y); ctx.closePath(); ctx.fill();
      }
    }
    // Flur: Streifen + Pünktchen
    ctx.fillStyle = dk(C.wallHall, 0.05);
    for (let x = 404; x < 720; x += 26) ctx.fillRect(x, TOP, 12, 360);
    ctx.fillStyle = lt(C.wallHall, 0.35);
    for (let x = 422; x < 720; x += 26) for (let y = 150; y < 466; y += 22) ctx.fillRect(x - 1, y, 2, 2);
    // Wohnzimmer: Zweiglein-Muster
    for (let y = 150, r = 0; y < 590; y += 34, r++) {
      for (let x = 732 + (r % 2) * 18; x < 1200; x += 36) {
        ctx.fillStyle = lt(C.wallLiving, 0.4);
        ctx.beginPath(); ctx.ellipse(x - 3, y, 3, 1.6, -0.6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + 3, y, 3, 1.6, 0.6, 0, TAU); ctx.fill();
        ctx.fillStyle = dk(C.wallLiving, 0.06);
        ctx.fillRect(x - 0.6, y, 1.2, 5);
      }
    }
    // Flur: Wandvertäfelung
    ctx.fillStyle = '#fbeee4'; ctx.fillRect(400, 474, 320, 112);
    for (let x = 410; x < 712; x += 78) {
      box(ctx, x, 488, 64, 82, 6, '#f7e4d6', { lw: 1.6, stroke: dk('#fbeee4', 0.18), sb: 4, sc: '#f0d9c8' });
    }
    box(ctx, 398, 464, 324, 11, 3, WALL_TRIM, { lw: 2.5, sb: 3 });
    // Wohnzimmer: Bilderleiste
    box(ctx, 720, 470, 484, 8, 2, WALL_TRIM, { lw: 2, sb: 2 });
    // Schatten unter Decke, Bodennähe
    let g = ctx.createLinearGradient(0, 124, 0, 250);
    g.addColorStop(0, 'rgba(43,34,51,0.16)'); g.addColorStop(1, 'rgba(43,34,51,0)');
    ctx.fillStyle = g; ctx.fillRect(-4, 124, 1208, 126);
    g = ctx.createLinearGradient(0, 530, 0, 584);
    g.addColorStop(0, 'rgba(43,34,51,0)'); g.addColorStop(1, 'rgba(43,34,51,0.10)');
    ctx.fillStyle = g; ctx.fillRect(-4, 530, 1208, 54);
    // Fußleiste
    box(ctx, -6, 582, 1212, 18, 0, WALL_TRIM, { lw: 2.5, sb: 5 });
  }

  function floorStrip(ctx) {
    const r = rng(11);
    // Küche: Fliesen
    for (let row = 0; row < 4; row++) {
      const y = 600 + row * 18;
      for (let c = 0; c < 17; c++) {
        const x = c * 25 - 6 + (row % 2 ? 0 : 0);
        ctx.fillStyle = (c + row) % 2 ? '#f3e6d1' : '#e2ab84';
        ctx.fillRect(x, y, 25, 18);
        ctx.fillStyle = (c + row) % 2 ? '#fff4e2' : '#eabd9a';
        ctx.fillRect(x + 2, y + 2, 10, 2);
      }
    }
    ctx.strokeStyle = '#c99a78'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let row = 1; row < 4; row++) { ctx.moveTo(-6, 600 + row * 18); ctx.lineTo(400, 600 + row * 18); }
    for (let c = 1; c < 17; c++) { ctx.moveTo(c * 25 - 6, 600); ctx.lineTo(c * 25 - 6, 672); }
    ctx.stroke();
    // Holzdielen Flur + Wohnzimmer
    const woods = [C.floor, '#c48a5b', '#cf9667', '#c38557'];
    for (let row = 0; row < 4; row++) {
      const y = 600 + row * 18;
      let x = 400 - r() * 80;
      while (x < 1204) {
        const len = 70 + r() * 80;
        const x0 = Math.max(400, x), x1 = Math.min(1206, x + len);
        if (x1 > x0) {
          const col = woods[Math.floor(r() * woods.length)];
          ctx.fillStyle = col; ctx.fillRect(x0, y, x1 - x0, 18);
          ctx.fillStyle = lt(col, 0.18); ctx.fillRect(x0, y + 1, x1 - x0, 2);
          grain(ctx, x0, y, x1 - x0, 18, dk(col, 0.12), r, 2);
          if (x + len < 1200) line(ctx, x + len, y, x + len, y + 18, dk(C.floor, 0.35), 1.5);
        }
        x += len;
      }
      line(ctx, 400, y, 1206, y, dk(C.floor, 0.32), 1.4);
    }
    // Übergänge
    box(ctx, 396, 600, 8, 72, 0, C.woodDark, { lw: 1.5 });
    box(ctx, 716, 600, 8, 72, 0, C.woodDark, { lw: 1.5 });
    // Wand-Kontaktschatten
    const g = ctx.createLinearGradient(0, 600, 0, 626);
    g.addColorStop(0, 'rgba(43,34,51,0.28)'); g.addColorStop(1, 'rgba(43,34,51,0)');
    ctx.fillStyle = g; ctx.fillRect(-6, 600, 1212, 26);
    line(ctx, -6, 600, 1206, 600, OL, 2.5);
    // Teppiche
    // Küchenmatte
    box(ctx, 286, 618, 76, 26, 6, '#7fb7c9', { lw: 2.5, sb: 5 });
    for (let x = 294; x < 360; x += 10) { ctx.fillStyle = '#f4f0e6'; ctx.fillRect(x, 622, 4, 16); }
    // Flur-Läufer
    box(ctx, 424, 616, 272, 44, 8, '#c95b6e', { lw: 2.5, sb: 6 });
    box(ctx, 434, 622, 252, 30, 5, '#e98e7d', { lw: 1.6, stroke: dk('#c95b6e', 0.3) });
    ctx.fillStyle = '#ffe4c7';
    for (let x = 452; x < 680; x += 26) { ctx.beginPath(); ctx.moveTo(x, 637); ctx.lineTo(x + 7, 630); ctx.lineTo(x + 14, 637); ctx.lineTo(x + 7, 644); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = '#f3e3cc'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let y = 620; y < 658; y += 4) { ctx.moveTo(424, y); ctx.lineTo(418, y + 1); ctx.moveTo(696, y); ctx.lineTo(702, y + 1); }
    ctx.stroke();
    // Wohnzimmer: runder Teppich
    ell(ctx, 1010, 640, 124, 24, '#f2e3cc', 2.5);
    ell(ctx, 1010, 640, 106, 18, null, 0);
    ctx.lineWidth = 5; ctx.strokeStyle = C.sofa; ctx.stroke();
    ell(ctx, 1010, 640, 84, 13, null, 0);
    ctx.lineWidth = 4; ctx.strokeStyle = '#f29a8f'; ctx.stroke();
    ell(ctx, 1010, 640, 60, 8, '#f7d26b', 0);
    // Vorderkante (Puppenhaus-Schnitt)
    box(ctx, -6, 672, 1212, 10, 0, '#7a5236', { lw: 2.5, hl: 2, hc: '#9a6c4a' });
  }

  function ceiling(ctx) {
    box(ctx, -6, TOP - 4, 1212, 18, 0, CUT, { lw: 2.5, sb: 4 });
    box(ctx, -6, 124, 1212, 9, 2, WALL_TRIM, { lw: 2, sb: 3 });
    // Zwischenwände (Schnittkante über dem Durchgang)
    [400, 720].forEach(x => {
      const g = ctx.createLinearGradient(x + 8, 0, x + 26, 0);
      g.addColorStop(0, 'rgba(43,34,51,0.14)'); g.addColorStop(1, 'rgba(43,34,51,0)');
      ctx.fillStyle = g; ctx.fillRect(x + 8, 124, 18, 230);
      box(ctx, x - 9, TOP, 18, 248, 0, CUT, { lw: 3, sr: 4 });
      // kleine Bogen-Konsolen
      ctx.beginPath(); ctx.moveTo(x - 9, 330); ctx.quadraticCurveTo(x - 9, 356, x - 22, 358); ctx.lineTo(x - 9, 358); ctx.closePath(); fs(ctx, CUT, 2.5);
      ctx.beginPath(); ctx.moveTo(x + 9, 330); ctx.quadraticCurveTo(x + 9, 356, x + 22, 358); ctx.lineTo(x + 9, 358); ctx.closePath(); fs(ctx, CUT, 2.5);
    });
  }

  function subway(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#fdfaf4'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dcc9b2'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let yy = y, r = 0; yy < y + h; yy += 11, r++) {
      ctx.moveTo(x, yy); ctx.lineTo(x + w, yy);
      for (let xx = x + (r % 2) * 11; xx < x + w; xx += 22) { ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 11); }
    }
    ctx.stroke();
    ctx.restore();
    line(ctx, x, y, x + w, y, dk('#fdfaf4', 0.25), 1.5);
  }

  function windowFrame(ctx, W, fx, fy, fw, fh) {
    box(ctx, fx, fy, fw, fh, 4, WALL_TRIM, { lw: 3, sb: 6, sc: '#efe1cf' });
    W.panes.forEach(q => {
      ctx.clearRect(q[0], q[1], q[2], q[3]);
      // Glas-Spiegelung (halbtransparent über dem Himmel)
      ctx.save(); ctx.beginPath(); ctx.rect(q[0], q[1], q[2], q[3]); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      poly(ctx, [q[0] + 4, q[1] + q[3], q[0] + 18, q[1] + q[3], q[0] + q[2], q[1] + q[3] * 0.35, q[0] + q[2], q[1] + q[3] * 0.1]); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      poly(ctx, [q[0], q[1] + q[3] * 0.62, q[0] + q[2] * 0.6, q[1], q[0] + q[2] * 0.75, q[1], q[0], q[1] + q[3] * 0.8]); ctx.fill();
      ctx.restore();
      ctx.lineWidth = 2.5; ctx.strokeStyle = OL; ctx.strokeRect(q[0], q[1], q[2], q[3]);
    });
  }

  function jacket(ctx, cx, top, w, len, col, o) {
    o = o || NO;
    const sh = dk(col, 0.2);
    if (o.hood) { ctx.beginPath(); ctx.ellipse(cx, top + 9, w * 0.34, 11, 0, PI, 0); ctx.closePath(); fs(ctx, sh, 2.5); }
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.2, top + 3);
    ctx.quadraticCurveTo(cx - w * 0.52, top + 6, cx - w * 0.5, top + 24);
    ctx.lineTo(cx - w * 0.45, top + len - 4);
    ctx.quadraticCurveTo(cx, top + len + 4, cx + w * 0.45, top + len - 4);
    ctx.lineTo(cx + w * 0.5, top + 24);
    ctx.quadraticCurveTo(cx + w * 0.52, top + 6, cx + w * 0.2, top + 3);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = sh; ctx.fillRect(cx + w * 0.16, top, w, len + 10); ctx.restore();
    ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
    // Kragen
    ctx.beginPath(); ctx.moveTo(cx - w * 0.2, top + 3); ctx.lineTo(cx, top + 16); ctx.lineTo(cx + w * 0.2, top + 3); fs(ctx, lt(col, 0.2), 2);
    // Reißverschluss/Knöpfe
    line(ctx, cx, top + 16, cx, top + len - 2, dk(col, 0.4), 1.6);
    if (o.buttons) for (let i = 0; i < 4; i++) circle(ctx, cx + 4, top + 28 + i * (len - 40) / 3, 2, lt(col, 0.5), 1.2);
    // Tasche
    box(ctx, cx - w * 0.38, top + len * 0.6, w * 0.26, 10, 3, sh, { lw: 1.6 });
    // Ärmel vorn
    box(ctx, cx + w * 0.3, top + 14, w * 0.27, len * 0.62, 7, col, { lw: 2.4, sr: 4, sc: sh });
    box(ctx, cx + w * 0.3, top + 14 + len * 0.62 - 7, w * 0.27, 7, 3, lt(col, 0.15), { lw: 2 });
    // Aufhänger
    ctx.beginPath(); ctx.arc(cx, top + 1, 3.2, PI, 0); ctx.lineWidth = 2; ctx.strokeStyle = OL; ctx.stroke();
  }

  function leaf(ctx, x, y, ang, len, wid, col, lw) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = dk(col, 0.18); ctx.fillRect(0, 0, len, wid); ctx.restore();
    ctx.lineWidth = lw || 2.2; ctx.strokeStyle = OL; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(len * 0.1, 0); ctx.lineTo(len * 0.85, 0);
    ctx.lineWidth = 1.2; ctx.strokeStyle = dk(col, 0.4); ctx.stroke();
    ctx.restore();
  }
  function monstera(ctx, x, y, ang, s) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
    const col = '#4fae6a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-20, -6, -22, -34, 0, -40);
    ctx.bezierCurveTo(22, -34, 20, -6, 0, 0);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = dk(col, 0.18); ctx.fillRect(0, -44, 30, 50); ctx.restore();
    ctx.lineWidth = 2.4 / s; ctx.strokeStyle = OL; ctx.stroke();
    ctx.strokeStyle = dk(col, 0.45); ctx.lineWidth = 1.3 / s;
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -36);
    for (let i = 0; i < 3; i++) {
      const yy = -10 - i * 9;
      ctx.moveTo(0, yy); ctx.lineTo(-13 + i * 2, yy - 6);
      ctx.moveTo(0, yy); ctx.lineTo(13 - i * 2, yy - 6);
    }
    ctx.stroke();
    // Schlitze (Wandfarbe wäre falsch -> helle Linien)
    ctx.strokeStyle = C.wallLiving; ctx.lineWidth = 2 / s;
    ctx.beginPath(); ctx.moveTo(-17, -16); ctx.lineTo(-9, -18); ctx.moveTo(17, -22); ctx.lineTo(9, -23); ctx.stroke();
    ctx.restore();
  }

  function kitchen(ctx) {
    const r = rng(21);
    subway(ctx, 76, 418, 60, 92);
    subway(ctx, 248, 418, 144, 90);
    // Fenster
    windowFrame(ctx, WINDOWS[0], 268, 213, 104, 146);
    box(ctx, 260, 356, 120, 10, 3, WALL_TRIM, { lw: 2.5, sb: 3 });
    // Volant
    ctx.save(); ctx.translate(-10, 0);
    line(ctx, 270, 205, 390, 205, '#b07a4f', 3);
    ctx.beginPath();
    ctx.moveTo(272, 202);
    ctx.lineTo(388, 202);
    ctx.lineTo(388, 216);
    for (let x = 388; x > 272; x -= 14.5) ctx.quadraticCurveTo(x - 7.25, 228, x - 14.5, 216);
    ctx.closePath(); fs(ctx, '#f27d6b', 0);
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#fff1e6';
    for (let x = 276; x < 388; x += 9) for (let y = 206; y < 226; y += 8) { ctx.beginPath(); ctx.arc(x + ((y / 8) % 2) * 4, y, 1.5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = dk('#f27d6b', 0.2); ctx.fillRect(272, 202, 116, 3);
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = OL; ctx.stroke();
    circle(ctx, 268, 205, 4, '#b07a4f', 2); circle(ctx, 392, 205, 4, '#b07a4f', 2);
    ctx.restore();

    // Oberschrank über Herd
    box(ctx, 76, 186, 60, 94, 4, CAB, { sb: 8, hl: 3 });
    line(ctx, 106, 190, 106, 276, OL, 2);
    box(ctx, 80, 190, 22, 82, 3, lt(CAB, 0.08), { lw: 1.4, stroke: dk(CAB, 0.3) });
    box(ctx, 110, 190, 22, 82, 3, lt(CAB, 0.08), { lw: 1.4, stroke: dk(CAB, 0.3) });
    circle(ctx, 101, 258, 2.6, '#f2c14e', 1.6); circle(ctx, 111, 258, 2.6, '#f2c14e', 1.6);
    // Gläser oben drauf
    box(ctx, 82, 166, 18, 20, 4, '#e8f3f2', { lw: 2.2 }); box(ctx, 82, 160, 18, 7, 2, '#e2574c', { lw: 2 });
    ctx.fillStyle = '#f0c27a'; ctx.fillRect(84, 174, 14, 10);
    box(ctx, 104, 170, 14, 16, 4, '#e8f3f2', { lw: 2.2 }); box(ctx, 104, 165, 14, 6, 2, '#86b9a4', { lw: 2 });
    ctx.fillStyle = '#8a5a36'; ctx.fillRect(106, 177, 10, 7);
    box(ctx, 121, 174, 12, 12, 3, '#ffd84d', { lw: 2 });

    // Pfannen-Stange
    rod(ctx, [80, 318, 132, 318], '#b9c3cc', 3);
    circle(ctx, 80, 318, 3, '#8c96a0', 1.6); circle(ctx, 132, 318, 3, '#8c96a0', 1.6);
    // Pfanne
    line(ctx, 92, 318, 92, 324, OL, 2);
    box(ctx, 89, 322, 6, 26, 3, '#3d3a45', { lw: 2 });
    circle(ctx, 92, 362, 15, '#3d3a45', 2.6); circle(ctx, 92, 362, 10.5, '#5a5664', 0);
    ctx.beginPath(); ctx.arc(92, 362, 10.5, PI * 1.1, PI * 1.6); ctx.strokeStyle = '#7d7889'; ctx.lineWidth = 2; ctx.stroke();
    // Kelle
    line(ctx, 114, 318, 114, 324, OL, 2);
    rod(ctx, [114, 324, 114, 352], '#b9c3cc', 2.5);
    ctx.beginPath(); ctx.arc(114, 354, 7, 0, PI); ctx.closePath(); fs(ctx, '#b9c3cc', 2.2);
    // Pfannenwender
    line(ctx, 127, 318, 127, 324, OL, 2);
    rod(ctx, [127, 324, 127, 344], '#f27d6b', 2.5);
    box(ctx, 122, 343, 10, 14, 3, '#f27d6b', { lw: 2 });

    // Kühlschrank
    shadowEll(ctx, 41, 601, 36, 4, 0.25);
    box(ctx, 8, 372, 66, 224, 10, '#eaf2f4', { sr: 10, hl: 4 });
    line(ctx, 9, 438, 73, 438, OL, 2.5);
    box(ctx, 60, 392, 6, 34, 3, '#b8c4cc', { lw: 2 });
    box(ctx, 60, 450, 6, 62, 3, '#b8c4cc', { lw: 2 });
    box(ctx, 12, 590, 58, 8, 2, '#5b5466', { lw: 2 });
    // Magnete, Foto, Kinderbild
    box(ctx, 18, 456, 24, 30, 2, '#ffffff', { lw: 2 });
    box(ctx, 21, 459, 18, 18, 1, '#ffd9e0', { lw: 0 });
    heartPath(ctx, 30, 468, 5); fs(ctx, C.accent, 1.2);
    circle(ctx, 30, 455, 3, '#3cc47c', 1.5);
    box(ctx, 24, 500, 30, 36, 1, '#fffdf6', { lw: 2 });
    ctx.save(); ctx.translate(39, 518); ctx.rotate(0.05);
    circle(ctx, -6, -8, 5, '#ffd84d', 0);
    ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-10, 10); ctx.quadraticCurveTo(0, 2, 10, 10); ctx.stroke();
    ctx.strokeStyle = '#f0643c'; ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(4, 8); ctx.moveTo(1, 2); ctx.lineTo(7, 2); ctx.stroke();
    ctx.restore();
    circle(ctx, 39, 499, 3, '#ff4f7b', 1.5);
    heartPath(ctx, 22, 402, 5); fs(ctx, '#f0643c', 1.6);
    circle(ctx, 40, 410, 4, '#7fd1ae', 1.6);
    box(ctx, 16, 548, 14, 14, 2, '#ffd84d', { lw: 1.6 });
    // Auf dem Kühlschrank: Pflanze + Müslipackung
    box(ctx, 44, 342, 22, 30, 2, '#ffd84d', { lw: 2.2, sr: 5 });
    box(ctx, 47, 352, 16, 8, 2, '#f27d6b', { lw: 0 });
    box(ctx, 16, 356, 20, 16, 3, '#e2865c', { lw: 2.2, sb: 4 });
    leaf(ctx, 26, 356, -2.2, 22, 6, '#5fb874'); leaf(ctx, 26, 356, -1.2, 18, 5, '#4fa265');
    leaf(ctx, 22, 360, 2.4, 26, 5, '#5fb874'); leaf(ctx, 18, 362, 1.9, 22, 5, '#4fa265');

    // Kranz + Kalender links oben
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU;
      circle(ctx, 41 + Math.cos(a) * 17, 214 + Math.sin(a) * 17, 6.5, i % 2 ? '#5aa469' : '#4a8f5a', 1.8);
    }
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; circle(ctx, 41 + Math.cos(a) * 17, 214 + Math.sin(a) * 17, 2.4, '#e5484d', 1.2); }
    ctx.beginPath(); ctx.moveTo(41, 232); ctx.lineTo(31, 226); ctx.lineTo(31, 238); ctx.closePath(); fs(ctx, '#ff6f91', 1.8);
    ctx.beginPath(); ctx.moveTo(41, 232); ctx.lineTo(51, 226); ctx.lineTo(51, 238); ctx.closePath(); fs(ctx, '#ff6f91', 1.8);
    circle(ctx, 41, 232, 3, '#ff4f7b', 1.6);
    box(ctx, 18, 262, 46, 56, 3, '#ffffff', { lw: 2.4 });
    box(ctx, 18, 262, 46, 13, 3, '#e5484d', { lw: 2.4 });
    ctx.fillStyle = '#ffffff'; ctx.font = font(8, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DEZ', 41, 269);
    ctx.fillStyle = '#d6c8d8';
    for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 5; xx++) ctx.fillRect(23 + xx * 8, 280 + yy * 9, 5, 5);
    heartPath(ctx, 49, 300, 4); fs(ctx, C.accent, 1.2);
    circle(ctx, 41, 260, 2.4, '#b8c4cc', 1.4);

    // Herd
    box(ctx, 74, 508, 64, 12, 3, C.wood, { sb: 3, hl: 2 });
    box(ctx, 78, 520, 56, 72, 3, '#edf1f3', { sr: 8 });
    box(ctx, 78, 520, 56, 11, 2, '#d5dde2', { lw: 2 });
    for (let i = 0; i < 4; i++) circle(ctx, 86 + i * 13, 525.5, 2.6, '#5b5466', 1.2);
    box(ctx, 86, 535, 40, 5, 2.5, '#b8c4cc', { lw: 2 });
    box(ctx, 85, 544, 42, 34, 4, '#3a3546', { lw: 2.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; poly(ctx, [90, 574, 96, 574, 112, 548, 106, 548]); ctx.fill();
    box(ctx, 80, 592, 52, 8, 0, '#5b5466', { lw: 2 });
    // Topf
    box(ctx, 90, 486, 34, 22, 5, '#e2574c', { sb: 7, hl: 3 });
    box(ctx, 85, 491, 6, 5, 2, '#c94338', { lw: 2 }); box(ctx, 123, 491, 6, 5, 2, '#c94338', { lw: 2 });
    ell(ctx, 107, 486, 19, 4, '#f06a5d', 2.4);
    box(ctx, 103, 478, 8, 5, 2, '#3a3546', { lw: 1.8 });

    // Arbeitsplatte rechts
    shadowEll(ctx, 320, 601, 74, 4, 0.22);
    box(ctx, 250, 520, 142, 72, 4, CAB, { sb: 10, hl: 3 });
    for (let i = 0; i < 3; i++) {
      const x = 254 + i * 46;
      box(ctx, x, 538, 42, 50, 4, lt(CAB, 0.08), { lw: 1.6, stroke: dk(CAB, 0.3) });
      box(ctx, x + 13, 528, 16, 4, 2, '#f2c14e', { lw: 1.4 });
    }
    line(ctx, 252, 534, 390, 534, dk(CAB, 0.3), 1.6);
    box(ctx, 252, 592, 138, 8, 0, dk(CAB, 0.45), { lw: 2 });
    box(ctx, 244, 508, 152, 12, 3, C.wood, { sb: 3, hl: 2 });
    grain(ctx, 246, 509, 148, 10, dk(C.wood, 0.15), r, 4);
    // Spüle + Wasserhahn
    box(ctx, 296, 505, 50, 4, 2, '#b8c4cc', { lw: 2 });
    rod(ctx, [320, 505, 320, 472, 321, 466, 326, 462, 334, 462, 338, 466, 338, 472], '#c9d3db', 3.2);
    box(ctx, 314, 498, 12, 8, 2, '#b8c4cc', { lw: 2 });
    rod(ctx, [326, 500, 330, 496], '#c9d3db', 2.5);
    // Schneidebrett mit Brot
    box(ctx, 254, 500, 40, 8, 3, '#d9a46d', { lw: 2.2, sb: 2 });
    ell(ctx, 272, 492, 14, 8, '#e0a35c', 2.4);
    ctx.strokeStyle = dk('#e0a35c', 0.3); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(264, 488); ctx.lineTo(267, 494); ctx.moveTo(271, 486); ctx.lineTo(274, 493); ctx.moveTo(278, 487); ctx.lineTo(281, 494); ctx.stroke();
    // Obstschale
    circle(ctx, 362, 494, 6, '#e5484d', 2); circle(ctx, 374, 492, 6, '#7cc46a', 2); circle(ctx, 384, 496, 5.5, '#e5484d', 2);
    ctx.beginPath(); ctx.moveTo(362, 486); ctx.quadraticCurveTo(376, 476, 388, 486); ctx.lineWidth = 6.5; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffd84d'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(354, 496); ctx.quadraticCurveTo(374, 518, 394, 496); ctx.closePath(); fs(ctx, '#f6f1ea', 2.4);
    line(ctx, 358, 500, 390, 500, '#7fb7c9', 2);

    // Pendelleuchte (aus)
    line(ctx, 200, 133, 200, 212, OL, 2);
    ctx.beginPath(); ctx.moveTo(176, 236); ctx.quadraticCurveTo(177, 210, 200, 208); ctx.quadraticCurveTo(223, 210, 224, 236); ctx.closePath();
    fs(ctx, '#f27d6b', 0);
    ctx.save(); ctx.clip(); ctx.fillStyle = dk('#f27d6b', 0.18); ctx.fillRect(206, 200, 30, 40); ctx.fillStyle = lt('#f27d6b', 0.3); ctx.fillRect(176, 206, 30, 4); ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = OL; ctx.stroke();
    box(ctx, 196, 204, 8, 6, 2, '#3a3546', { lw: 1.6 });
  }

  function hall(ctx) {
    const r = rng(31);
    // Garderobe: Hutablage
    box(ctx, 412, 286, 90, 8, 2, C.wood, { lw: 2.4, sb: 2 });
    ctx.beginPath(); ctx.moveTo(420, 294); ctx.lineTo(420, 306); ctx.lineTo(430, 294); ctx.closePath(); fs(ctx, C.woodDark, 2);
    ctx.beginPath(); ctx.moveTo(494, 294); ctx.lineTo(494, 306); ctx.lineTo(484, 294); ctx.closePath(); fs(ctx, C.woodDark, 2);
    // Mütze
    ctx.beginPath(); ctx.moveTo(432, 286); ctx.quadraticCurveTo(434, 262, 450, 262); ctx.quadraticCurveTo(466, 262, 468, 286); ctx.closePath(); fs(ctx, '#3a7fd1', 2.4);
    box(ctx, 430, 280, 40, 7, 3, '#2a5fc0', { lw: 2 });
    circle(ctx, 450, 259, 5, '#ffd84d', 2);
    // Strohhut
    ell(ctx, 486, 284, 13, 3, '#f0d08a', 2); ctx.beginPath(); ctx.ellipse(486, 282, 7, 7, 0, PI, 0); fs(ctx, '#f0d08a', 2);
    line(ctx, 479, 281, 493, 281, '#f27d6b', 2);
    // Hakenleiste
    box(ctx, 414, 312, 86, 12, 3, C.wood, { lw: 2.4, sb: 3, hl: 2 });
    [430, 458, 486].forEach(x => circle(ctx, x, 318, 3, '#f2c14e', 1.6));
    jacket(ctx, 458, 320, 38, 140, '#f0643c', { buttons: true });
    jacket(ctx, 430, 320, 36, 108, '#3b82f6', { hood: true });
    // Schal
    box(ctx, 482, 320, 8, 90, 3, '#ffd84d', { lw: 2.2 });
    box(ctx, 489, 320, 8, 74, 3, '#ffcc33', { lw: 2.2 });
    ctx.fillStyle = C.sofa;
    for (let y = 330; y < 406; y += 14) { ctx.fillRect(483.5, y, 5, 5); if (y < 390) ctx.fillRect(490.5, y + 6, 5, 5); }
    // Bank
    shadowEll(ctx, 458, 601, 48, 4, 0.22);
    box(ctx, 416, 548, 8, 50, 2, C.woodDark, { lw: 2 });
    box(ctx, 492, 548, 8, 50, 2, C.woodDark, { lw: 2 });
    box(ctx, 430, 558, 56, 38, 7, '#e0b27a', { sb: 6 });
    ctx.strokeStyle = dk('#e0b27a', 0.25); ctx.lineWidth = 1.4;
    ctx.beginPath(); for (let y = 566; y < 594; y += 7) { ctx.moveTo(433, y); ctx.lineTo(483, y); } ctx.stroke();
    box(ctx, 410, 538, 96, 11, 3, C.wood, { sb: 3, hl: 2 });
    // Sitzkissen
    box(ctx, 420, 528, 46, 11, 5, '#9ad0c2', { lw: 2.2, sb: 3 });
    // Schuhe
    sneaker(ctx, 434, 612, 1, '#ffffff', '#3b82f6');
    sneaker(ctx, 446, 614, 1, '#ffffff', '#3b82f6');
    boot(ctx, 476, 612); boot(ctx, 488, 614);

    // Galerie
    frame(ctx, 628, 184, 56, 66, '#e8b64c', () => {
      ctx.fillStyle = '#ffd9e0'; ctx.fillRect(634, 190, 44, 54);
      // zwei Köpfe
      ctx.beginPath(); ctx.ellipse(670, 226, 11, 18, 0, PI, 0); ctx.lineTo(681, 244); ctx.lineTo(659, 244); ctx.closePath(); fs(ctx, C.hair, 0);
      circle(ctx, 646, 226, 9, C.skin, 1.6); circle(ctx, 669, 226, 9, C.skin, 1.6);
      ctx.beginPath(); ctx.arc(646, 224, 9.5, PI * 1.05, PI * 1.95); ctx.closePath(); fs(ctx, C.hair, 1.4);
      ctx.beginPath(); ctx.arc(669, 224, 9.5, PI * 1.0, PI * 2); ctx.closePath(); fs(ctx, C.hair, 1.4);
      ctx.fillStyle = C.patrick; ctx.fillRect(636, 236, 20, 8); ctx.fillStyle = C.michaela; ctx.fillRect(659, 236, 20, 8);
      heartPath(ctx, 657, 203, 6); fs(ctx, C.accent, 1.4);
    });
    frame(ctx, 692, 192, 22, 30, '#fff6ea', () => {
      ctx.fillStyle = '#2f2c3a'; ctx.fillRect(696, 196, 14, 22);
      ctx.beginPath(); ctx.arc(703, 207, 4.5, 0.3, PI * 1.7); ctx.strokeStyle = '#e8e6f0'; ctx.lineWidth = 1.3; ctx.stroke();
    });
    frame(ctx, 632, 262, 70, 46, '#3a3546', () => {
      ctx.fillStyle = '#9fd3ef'; ctx.fillRect(637, 267, 60, 36);
      circle(ctx, 684, 276, 5, '#ffd84d', 0);
      poly(ctx, [637, 303, 652, 280, 664, 294, 676, 282, 697, 303]); fs(ctx, '#6aa66f', 0);
      poly(ctx, [648, 286, 652, 280, 656, 286]); fs(ctx, '#ffffff', 0);
      ctx.fillStyle = '#4f8f5a'; ctx.fillRect(637, 299, 60, 4);
    });
    // Herzschild an Schnur
    line(ctx, 703, 230, 698, 240, OL, 1.4); line(ctx, 703, 230, 708, 240, OL, 1.4);
    heartPath(ctx, 703, 249, 9); fs(ctx, '#f29a8f', 2.2);
    // Konsolentisch
    shadowEll(ctx, 666, 601, 40, 4, 0.2);
    rod(ctx, [636, 528, 630, 598], C.woodDark, 3); rod(ctx, [696, 528, 702, 598], C.woodDark, 3);
    box(ctx, 634, 570, 64, 6, 2, C.wood, { lw: 2 });
    box(ctx, 624, 518, 84, 11, 3, C.wood, { sb: 3, hl: 2 });
    grain(ctx, 626, 519, 80, 9, dk(C.wood, 0.15), r, 2);
    // Post-Stapel unten
    box(ctx, 646, 562, 26, 8, 1, '#ffffff', { lw: 1.8 }); box(ctx, 650, 556, 22, 6, 1, '#f3e1a8', { lw: 1.8 });
    // Schlüsselschale
    ctx.beginPath(); ctx.moveTo(636, 512); ctx.quadraticCurveTo(649, 524, 662, 512); ctx.closePath(); fs(ctx, '#7fb7c9', 2.2);
    circle(ctx, 646, 509, 3.5, null, 0); ctx.lineWidth = 1.8; ctx.strokeStyle = '#d9a72c'; ctx.stroke();
    box(ctx, 648, 505, 9, 3, 1, '#d9a72c', { lw: 1.2 });
    // Vase mit Tulpen
    const stems = [[684, 460, -0.2], [690, 452, 0], [697, 462, 0.25]];
    stems.forEach((s, i) => {
      rod(ctx, [690, 500, s[0], s[1] + 8], '#5aa469', 1.6);
      leaf(ctx, 690, 492, -1.9 + i * 0.6, 16, 4, '#5aa469', 1.6);
      ctx.beginPath(); ctx.moveTo(s[0] - 6, s[1]); ctx.lineTo(s[0] - 6, s[1] + 8); ctx.quadraticCurveTo(s[0], s[1] + 14, s[0] + 6, s[1] + 8); ctx.lineTo(s[0] + 6, s[1]); ctx.lineTo(s[0] + 3, s[1] + 4); ctx.lineTo(s[0], s[1] - 1); ctx.lineTo(s[0] - 3, s[1] + 4); ctx.closePath();
      fs(ctx, ['#e5484d', '#ffd84d', '#ff7aa2'][i], 1.8);
    });
    box(ctx, 682, 490, 16, 28, 7, '#5fb0c9', { sr: 5, hl: 3 });
    // Flur-Laterne
    line(ctx, 560, 133, 560, 236, OL, 2);
    box(ctx, 548, 236, 24, 6, 2, '#3a3546', { lw: 2 });
    poly(ctx, [550, 242, 570, 242, 574, 270, 546, 270]); fs(ctx, '#fff1cf', 2.4);
    line(ctx, 560, 242, 560, 270, '#3a3546', 2);
    box(ctx, 544, 270, 32, 6, 2, '#3a3546', { lw: 2 });
    // Hängepflanze
    line(ctx, 650, 133, 650, 152, OL, 1.6);
    ctx.beginPath(); ctx.moveTo(640, 152); ctx.lineTo(660, 152); ctx.lineTo(656, 166); ctx.lineTo(644, 166); ctx.closePath(); fs(ctx, '#e2865c', 2);
    for (let i = 0; i < 3; i++) {
      const vx = 642 + i * 8, vl = 20 + i * 8;
      ctx.beginPath(); ctx.moveTo(vx, 160); ctx.quadraticCurveTo(vx - 4, 160 + vl / 2, vx + 1, 160 + vl); ctx.lineWidth = 1.4; ctx.strokeStyle = '#3d7a4a'; ctx.stroke();
      for (let k = 0; k < 3; k++) leaf(ctx, vx - 1, 164 + k * vl / 3, 1.2 + (k % 2) * 0.8, 8, 3.5, '#5fb874', 1.4);
    }
  }
  function frame(ctx, x, y, w, h, col, inner) {
    shadowEll(ctx, x + w / 2 + 3, y + h + 2, w / 2, 3, 0.12);
    box(ctx, x, y, w, h, 2, col, { lw: 2.6, sb: 3 });
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, w - 8, h - 8); ctx.clip();
    inner();
    ctx.restore();
    ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  }
  function sneaker(ctx, x, y, s, col, stripe) {
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y); ctx.lineTo(x - 12 * s, y - 7); ctx.quadraticCurveTo(x - 10 * s, y - 11, x - 3 * s, y - 10);
    ctx.lineTo(x + 2 * s, y - 6); ctx.quadraticCurveTo(x + 12 * s, y - 6, x + 13 * s, y - 2); ctx.lineTo(x + 13 * s, y); ctx.closePath();
    fs(ctx, col, 2);
    line(ctx, x - 7 * s, y - 5, x + 4 * s, y - 3, stripe, 2);
    box(ctx, x - 13, y - 2.5, 27, 4, 2, '#e5484d', { lw: 1.6 });
  }
  function boot(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 7, y); ctx.lineTo(x - 7, y - 26); ctx.lineTo(x + 2, y - 26); ctx.lineTo(x + 2, y - 8); ctx.quadraticCurveTo(x + 11, y - 7, x + 11, y); ctx.closePath();
    fs(ctx, '#9a5a3a', 2);
    box(ctx, x - 8, y - 28, 11, 5, 2, '#f4e3cc', { lw: 1.6 });
    line(ctx, x - 7, y - 1.5, x + 11, y - 1.5, '#5b3a26', 2);
  }

  function living(ctx) {
    const r = rng(41);
    // Lichterkette (Kabel + Fassungen)
    ctx.beginPath();
    for (let i = 0; i < FAIRY_ANCH.length - 1; i++) {
      const a = FAIRY_ANCH[i], b = FAIRY_ANCH[i + 1];
      if (!i) ctx.moveTo(a, 140);
      ctx.quadraticCurveTo((a + b) / 2, 140 + 2 * 18, b, 140);
    }
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#4a7a52'; ctx.stroke();
    FAIRY_ANCH.forEach(a => circle(ctx, a, 140, 2.4, '#4a7a52', 1.2));
    for (let i = 0; i < FAIRY.length; i += 3) {
      box(ctx, FAIRY[i] - 2, FAIRY[i + 1] - 1, 4, 4, 1, '#4a7a52', { lw: 0 });
      ell(ctx, FAIRY[i], FAIRY[i + 1] + 6, 3, 4.2, lt(FAIRY_COL[FAIRY[i + 2]], 0.45), 1.3);
    }
    // Bild links
    frame(ctx, 742, 168, 56, 64, '#fff6ea', () => {
      ctx.fillStyle = '#fbe3cf'; ctx.fillRect(746, 172, 48, 56);
      circle(ctx, 760, 190, 10, '#f29a8f', 0);
      ctx.beginPath(); ctx.arc(782, 222, 18, PI, PI * 1.5); ctx.lineTo(782, 222); ctx.closePath(); fs(ctx, '#4fb3a5', 0);
      ctx.fillStyle = '#ffd84d'; ctx.fillRect(748, 208, 18, 18);
      ctx.beginPath(); ctx.arc(778, 186, 7, 0, PI); ctx.lineWidth = 2.5; ctx.strokeStyle = '#6b5f73'; ctx.stroke();
    });
    // Wandregal mit Büchern
    const books = [[8, 30, '#e5484d'], [6, 26, '#3b82f6'], [9, 32, '#ffd84d'], [7, 28, '#4fb3a5'], [6, 24, '#f29a8f'], [8, 30, '#8e98b3']];
    let bx = 732;
    books.forEach((b, i) => {
      if (i === 4) { ctx.save(); ctx.translate(bx + 2, 296); ctx.rotate(0.35); box(ctx, 0, -b[1], b[0], b[1], 1.5, b[2], { lw: 2, sr: 2 }); ctx.restore(); bx += 14; return; }
      box(ctx, bx, 296 - b[1], b[0], b[1], 1.5, b[2], { lw: 2, sr: 2 });
      line(ctx, bx + 1.5, 296 - b[1] + 5, bx + b[0] - 1.5, 296 - b[1] + 5, lt(b[2], 0.5), 1.4);
      bx += b[0] + 1;
    });
    box(ctx, 784, 282, 14, 14, 3, '#f2efe9', { lw: 2 });
    leaf(ctx, 791, 283, -1.2, 12, 4, '#5fb874', 1.6); leaf(ctx, 791, 283, -2.1, 11, 4, '#4fa265', 1.6);
    box(ctx, 726, 296, 78, 8, 2, WALL_TRIM, { lw: 2.4, sb: 2 });
    ctx.beginPath(); ctx.moveTo(734, 304); ctx.lineTo(734, 316); ctx.lineTo(744, 304); ctx.closePath(); fs(ctx, '#d9cbe6', 2);
    ctx.beginPath(); ctx.moveTo(796, 304); ctx.lineTo(796, 316); ctx.lineTo(786, 304); ctx.closePath(); fs(ctx, '#d9cbe6', 2);
    // Monstera
    shadowEll(ctx, 762, 601, 26, 4, 0.22);
    rod(ctx, [760, 556, 748, 470], '#3d7a4a', 2); rod(ctx, [762, 556, 780, 440], '#3d7a4a', 2); rod(ctx, [758, 556, 736, 520], '#3d7a4a', 2);
    rod(ctx, [764, 556, 790, 506], '#3d7a4a', 2); rod(ctx, [761, 556, 762, 410], '#3d7a4a', 2);
    monstera(ctx, 748, 474, -0.5, 1.05);
    monstera(ctx, 780, 444, 0.35, 1.0);
    monstera(ctx, 762, 414, -0.05, 0.95);
    monstera(ctx, 737, 522, -1.1, 0.85);
    monstera(ctx, 790, 510, 1.0, 0.85);
    ctx.beginPath(); ctx.moveTo(740, 552); ctx.lineTo(784, 552); ctx.lineTo(778, 598); ctx.lineTo(746, 598); ctx.closePath(); fs(ctx, '#e2865c', 3);
    ctx.save(); ctx.clip(); ctx.fillStyle = dk('#e2865c', 0.15); ctx.fillRect(768, 550, 20, 50); ctx.restore();
    ctx.beginPath(); ctx.moveTo(740, 552); ctx.lineTo(784, 552); ctx.lineTo(778, 598); ctx.lineTo(746, 598); ctx.closePath(); ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    box(ctx, 737, 548, 50, 10, 3, '#ee9a70', { lw: 2.5 });

    // Fenster mit Vorhängen
    windowFrame(ctx, WINDOWS[1], 937, 196, 96, 158);
    box(ctx, 929, 352, 112, 10, 3, WALL_TRIM, { lw: 2.5, sb: 3 });
    rod(ctx, [914, 186, 1058, 186], '#b07a4f', 3);
    circle(ctx, 913, 186, 4.5, '#f2c14e', 2); circle(ctx, 1059, 186, 4.5, '#f2c14e', 2);
    curtain(ctx, 920, 944, 1);
    curtain(ctx, 1026, 1050, -1);

    // Poster über TV
    frame(ctx, 1112, 230, 78, 98, '#fff6ea', () => {
      const g = ctx.createLinearGradient(0, 234, 0, 324);
      g.addColorStop(0, '#6b4e9b'); g.addColorStop(0.55, '#ff7aa2'); g.addColorStop(0.8, '#ffb36b'); g.addColorStop(1, '#ffb36b');
      ctx.fillStyle = g; ctx.fillRect(1116, 234, 70, 90);
      circle(ctx, 1151, 296, 17, '#ffe08a', 0);
      ctx.fillStyle = '#ff9b8a'; for (let i = 0; i < 3; i++) ctx.fillRect(1132, 292 + i * 5, 40, 1.6 + i * 0.6);
      ctx.fillStyle = '#4b2a6e'; ctx.fillRect(1116, 304, 70, 20);
      ctx.fillStyle = '#ffb36b'; for (let i = 0; i < 4; i++) ctx.fillRect(1140 + (i % 2) * 6, 308 + i * 4, 18 - i * 3, 1.5);
      palmSil(ctx, 1126, 324, 50, 0.25, '#2b1640');
    });
    // Regal über TV
    box(ctx, 1092, 398, 112, 8, 2, WALL_TRIM, { lw: 2.4, sb: 2 });
    ctx.beginPath(); ctx.moveTo(1100, 406); ctx.lineTo(1100, 418); ctx.lineTo(1110, 406); ctx.closePath(); fs(ctx, '#d9cbe6', 2);
    ctx.beginPath(); ctx.moveTo(1192, 406); ctx.lineTo(1192, 418); ctx.lineTo(1182, 406); ctx.closePath(); fs(ctx, '#d9cbe6', 2);
    // Efeutute
    for (let i = 0; i < 3; i++) {
      const vx = 1104 + i * 7, vl = 26 + i * 12;
      ctx.beginPath(); ctx.moveTo(vx, 392); ctx.quadraticCurveTo(vx - 6, 392 + vl / 2, vx - 2, 392 + vl); ctx.lineWidth = 1.4; ctx.strokeStyle = '#3d7a4a'; ctx.stroke();
      for (let k = 0; k < 4; k++) leaf(ctx, vx - 3, 400 + k * vl / 4, 1.5 + (k % 2) * 0.9 - 0.4, 9, 4, k % 2 ? '#5fb874' : '#7cc46a', 1.4);
    }
    box(ctx, 1100, 378, 22, 20, 5, '#f2efe9', { sb: 4 });
    leaf(ctx, 1111, 380, -1.9, 14, 5, '#5fb874', 1.6); leaf(ctx, 1111, 380, -1.1, 13, 5, '#7cc46a', 1.6);
    box(ctx, 1138, 390, 34, 8, 1.5, '#e5484d', { lw: 2 }); box(ctx, 1140, 383, 30, 7, 1.5, '#4fb3a5', { lw: 2 }); box(ctx, 1137, 377, 32, 6, 1.5, '#ffd84d', { lw: 2 });
    box(ctx, 1178, 376, 16, 22, 2, '#3a3546', { lw: 2 });
    ctx.fillStyle = '#ffd9e0'; ctx.fillRect(1181, 379, 10, 16); heartPath(ctx, 1186, 387, 3.5); fs(ctx, C.accent, 0);

    // Stehlampe (aus)
    ell(ctx, 1060, 597, 17, 4.5, '#3a3546', 2.4);
    rod(ctx, [1060, 596, 1060, 410], '#c9a14a', 3);
    line(ctx, 1070, 410, 1070, 428, '#c9a14a', 1.4); circle(ctx, 1070, 430, 2, '#c9a14a', 1.2);
    lampShade(ctx, '#fff1cf', 0);

    // Sofa (Profil, Blick nach rechts zum TV)
    drawSofa(ctx);

    // Lowboard
    shadowEll(ctx, 1140, 601, 64, 4, 0.25);
    rod(ctx, [1090, 588, 1086, 599], C.woodDark, 3); rod(ctx, [1190, 588, 1194, 599], C.woodDark, 3);
    box(ctx, 1078, 538, 126, 52, 4, C.wood, { sb: 7, hl: 3 });
    grain(ctx, 1080, 540, 120, 48, dk(C.wood, 0.12), r, 6);
    box(ctx, 1084, 546, 50, 36, 3, dk(C.wood, 0.5), { lw: 2.2 });
    box(ctx, 1138, 546, 28, 36, 3, lt(C.wood, 0.06), { lw: 2 });
    box(ctx, 1168, 546, 28, 36, 3, lt(C.wood, 0.06), { lw: 2 });
    circle(ctx, 1161, 564, 2.4, '#f2c14e', 1.4); circle(ctx, 1173, 564, 2.4, '#f2c14e', 1.4);
    // Konsole
    box(ctx, 1090, 558, 40, 24, 5, '#f4f2f7', { sb: 5, hl: 2 });
    line(ctx, 1094, 566, 1112, 566, '#c9c3d6', 2);
    box(ctx, 1088, 580, 44, 2, 1, '#3a3546', { lw: 0 });
    // Controller liegt drin
    ctx.save(); ctx.translate(1110, 550); ctx.scale(0.5, 0.5); propController(ctx, 0, 0); ctx.restore();
    // TV
    box(ctx, 1124, 532, 52, 6, 3, '#3a3546', { lw: 2.2 });
    box(ctx, 1144, 522, 12, 12, 0, '#3a3546', { lw: 2.2 });
    box(ctx, 1100, 460, 100, 64, 6, C.tv, { lw: 3, hl: 2, hc: '#3d3846' });
    S.drawTvScreen(ctx, 'off', 0, 0);
    ctx.lineWidth = 2; ctx.strokeStyle = '#0f0d13';
    const R = S.TV_RECT; ctx.strokeRect(R.x, R.y, R.w, R.h);
  }
  function curtain(ctx, x0, x1, dir) {
    const w = x1 - x0, top = 188, bot = 394, waist = 332;
    const cx = dir > 0 ? x0 + 4 : x1 - 4;
    ctx.beginPath();
    ctx.moveTo(x0, top); ctx.lineTo(x1, top);
    if (dir > 0) {
      ctx.quadraticCurveTo(x1 + 2, waist - 60, cx + 8, waist);
      ctx.quadraticCurveTo(x1 + 4, waist + 30, x1 + 2, bot);
      ctx.lineTo(x0, bot);
    } else {
      ctx.lineTo(x1, bot); ctx.lineTo(x0 - 2, bot);
      ctx.quadraticCurveTo(x0 - 4, waist + 30, cx - 8, waist);
      ctx.quadraticCurveTo(x0 - 2, waist - 60, x0, top);
    }
    ctx.closePath();
    const col = '#f2b84b';
    ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = dk(col, 0.18); ctx.lineWidth = 3;
    for (let x = x0 + 5; x < x1 + 4; x += 7) { ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(x + (cx - x) * 0.7, waist, x, bot); ctx.stroke(); }
    ctx.fillStyle = dk(col, 0.12); ctx.fillRect(x0 - 4, bot - 8, w + 8, 8);
    ctx.restore();
    ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
    // Raffhalter
    box(ctx, cx - 6 + (dir > 0 ? 4 : -4), waist - 3, 12, 6, 3, '#f27d6b', { lw: 2 });
    for (let x = x0 + 2; x < x1; x += 6) circle(ctx, x + 1, top + 1, 2.2, '#b07a4f', 1.2);
  }
  function lampShade(ctx, col, lit) {
    poly(ctx, [1042, 370, 1078, 370, 1088, 410, 1032, 410]);
    ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip();
    if (!lit) { ctx.fillStyle = dk(col, 0.1); ctx.fillRect(1062, 368, 30, 44); }
    ctx.strokeStyle = lit ? 'rgba(255,200,90,0.6)' : dk(col, 0.12); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(1030, 382); ctx.lineTo(1090, 382); ctx.moveTo(1030, 398); ctx.lineTo(1090, 398); ctx.stroke();
    ctx.restore();
    poly(ctx, [1042, 370, 1078, 370, 1088, 410, 1032, 410]); ctx.lineWidth = 2.8; ctx.strokeStyle = OL; ctx.stroke();
    if (lit) ell(ctx, 1060, 410, 27, 3.2, '#fff8dc', 2);
  }
  function sofaArm(ctx, T) {
    const col = T(C.sofa), sh = T(C.sofaDark);
    box(ctx, 1026, 532, 26, 60, 12, col, { sr: 7, sc: sh, hl: 4, hc: T(lt(C.sofa, 0.3)) });
    ctx.beginPath(); ctx.arc(1039, 545, 7, 0, TAU); ctx.lineWidth = 1.6; ctx.strokeStyle = T(dk(C.sofa, 0.35)); ctx.stroke();
    ctx.beginPath(); ctx.arc(1039, 545, 2.5, 0, TAU); ctx.fillStyle = sh; ctx.fill();
  }
  function drawSofa(ctx) {
    const col = C.sofa, sh = C.sofaDark;
    shadowEll(ctx, 984, 601, 70, 5, 0.28);
    // Füße
    rod(ctx, [924, 588, 920, 599], C.woodDark, 3.4); rod(ctx, [1042, 588, 1046, 599], C.woodDark, 3.4);
    // Rückenlehne
    box(ctx, 914, 458, 40, 118, 20, col, { sl: 12, sc: sh, hl: 6 });
    for (let i = 0; i < 3; i++) circle(ctx, 936, 484 + i * 22, 2.2, sh, 1.2);
    // Decke über der Lehne
    ctx.save(); ctx.translate(-31, 0);
    const blanket = () => {
      ctx.beginPath();
      ctx.moveTo(940, 488); ctx.quadraticCurveTo(944, 456, 966, 456); ctx.quadraticCurveTo(988, 456, 990, 476);
      ctx.lineTo(984, 498); ctx.lineTo(976, 490); ctx.lineTo(968, 498); ctx.quadraticCurveTo(954, 484, 950, 520); ctx.lineTo(938, 540); ctx.closePath();
    };
    blanket();
    ctx.fillStyle = '#f29a8f'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = '#ffd3c6'; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(930, 470 + i * 12); ctx.lineTo(1000, 450 + i * 12); ctx.stroke(); }
    ctx.restore();
    blanket();
    ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
    for (let i = 0; i < 4; i++) line(ctx, 940 - i * 0.5, 542, 938 + i * 2, 552, '#f29a8f', 1.8);
    ctx.restore();
    // Kissen
    ctx.save(); ctx.translate(958, 538); ctx.rotate(0.22);
    box(ctx, -12, -22, 22, 32, 9, '#f2b84b', { sr: 5 });
    circle(ctx, -1, -6, 2.2, dk('#f2b84b', 0.25), 1.2);
    ctx.restore();
    // Sockel
    box(ctx, 914, 566, 136, 26, 10, sh, { sb: 6 });
    // Sitzpolster (Oberkante = SEAT_Y + 2)
    box(ctx, 928, 560, 54, 18, 9, col, { sb: 5, sc: sh, hl: 4 });
    box(ctx, 978, 560, 54, 18, 9, col, { sb: 5, sc: sh, hl: 4 });
    ctx.setLineDash([3, 3]); line(ctx, 920, 584, 1046, 584, lt(sh, 0.25), 1.4); ctx.setLineDash([]);
    sofaArm(ctx, c => c);
  }
  function palmSil(ctx, x, y, h, lean, col) {
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round';
    const tx = x + h * lean, ty = y - h;
    ctx.lineWidth = h * 0.07;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + h * lean * 0.2, y - h * 0.6, tx, ty); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = -PI + i * PI / 5 + (i > 2 ? 0.2 : -0.2);
      const L = h * (0.42 + (i % 2) * 0.1);
      const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.5 + L * 0.35;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty - L * 0.25, ex, ey);
      ctx.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty - L * 0.08, tx, ty);
      ctx.fill();
    }
    ctx.restore();
  }

  // Lichterkette
  const FAIRY_ANCH = [732, 826, 920, 1014, 1108, 1196];
  const FAIRY = [];
  const FAIRY_COL = ['#ffd36b', '#ff8fa3', '#8fe3ff', '#b7ff9a', '#ffb36b'];
  (function () {
    let k = 0;
    for (let i = 0; i < FAIRY_ANCH.length - 1; i++) {
      const a = FAIRY_ANCH[i], b = FAIRY_ANCH[i + 1];
      for (let j = 1; j < 6; j++) {
        const u = j / 6;
        // Quadratische Kurve: y = 140 + 2*u*(1-u)*36
        FAIRY.push(lerp(a, b, u), 140 + 2 * u * (1 - u) * 36 + 1, (k++) % FAIRY_COL.length);
      }
    }
  })();

  // Tür-Innenräume (dunkel mit warmem Schein)
  function doorInterior(ctx, d) {
    const x0 = d.x - 48, y0 = DOOR_TOP;
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, 96, 236); ctx.clip();
    const pal = { kitchen: ['#3a2a3c', '#5b4049'], bath: ['#21364a', '#3a5670'], babyroom: ['#1f2348', '#353a6e'] }[d.id];
    let g = ctx.createLinearGradient(0, y0, 0, 600);
    g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    ctx.fillStyle = g; ctx.fillRect(x0, y0, 96, 236);
    if (d.id === 'kitchen') {
      // Vorratskammer
      for (let i = 0; i < 3; i++) {
        const y = 420 + i * 56;
        ctx.fillStyle = '#6a4c5a'; ctx.fillRect(x0, y, 96, 5);
        for (let k = 0; k < 4; k++) {
          const jx = x0 + 10 + k * 21 + (i % 2) * 6, jh = 18 + ((k + i) % 3) * 6;
          G.roundRect(ctx, jx, y - jh, 14, jh, 3); ctx.fillStyle = k % 2 ? '#7d5a62' : '#86656a'; ctx.fill();
        }
      }
      ctx.save(); ctx.translate(x0 + 78, 600); ctx.rotate(-0.15);
      ctx.fillStyle = '#8a6a55'; ctx.fillRect(-2, -150, 4, 130);
      ctx.fillStyle = '#b08a55'; poly(ctx, [-10, 0, 10, 0, 6, -22, -6, -22]); ctx.fill();
      ctx.restore();
    } else if (d.id === 'bath') {
      ctx.strokeStyle = 'rgba(160,210,230,0.18)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let y = y0 + 8; y < 600; y += 16) { ctx.moveTo(x0, y); ctx.lineTo(x0 + 96, y); }
      for (let x = x0 + 8; x < x0 + 96; x += 16) { ctx.moveTo(x, 470); ctx.lineTo(x, 600); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(160,210,230,0.12)'; ctx.fillRect(x0, 470, 96, 130);
      ell(ctx, x0 + 60, 420, 18, 24, '#4e6f8c', 0);
      ell(ctx, x0 + 60, 420, 14, 20, '#7ea6c2', 0);
      ctx.fillStyle = '#5b7a96'; ctx.fillRect(x0 + 14, 452, 22, 3);
      G.roundRect(ctx, x0 + 16, 455, 18, 34, 4); ctx.fillStyle = '#b8667a'; ctx.fill();
      G.roundRect(ctx, x0 + 40, 520, 56, 40, 8); ctx.fillStyle = '#4f6f8a'; ctx.fill();
    } else {
      // Kinderzimmer bei Nacht
      ctx.fillStyle = 'rgba(255,240,180,0.55)';
      const r = rng(5);
      for (let i = 0; i < 14; i++) { sparklePath(ctx, x0 + r() * 96, y0 + 10 + r() * 130, 1.5 + r() * 2); ctx.fill(); }
      // Mobile
      ctx.strokeStyle = 'rgba(200,200,240,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0 + 34, y0); ctx.lineTo(x0 + 34, y0 + 28); ctx.moveTo(x0 + 18, y0 + 28); ctx.lineTo(x0 + 50, y0 + 28);
      ctx.moveTo(x0 + 18, y0 + 28); ctx.lineTo(x0 + 18, y0 + 44); ctx.moveTo(x0 + 50, y0 + 28); ctx.lineTo(x0 + 50, y0 + 50); ctx.moveTo(x0 + 34, y0 + 28); ctx.lineTo(x0 + 34, y0 + 40); ctx.stroke();
      ctx.fillStyle = '#ffd36b'; starPath(ctx, x0 + 18, y0 + 48, 5, 2.2, 5); ctx.fill();
      ctx.fillStyle = '#8fe3ff'; ctx.beginPath(); ctx.arc(x0 + 50, y0 + 54, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff9fb0'; heartPath(ctx, x0 + 34, y0 + 44, 4); ctx.fill();
      // Gitterbett
      ctx.fillStyle = '#4e5394';
      ctx.fillRect(x0 + 4, 516, 64, 5); ctx.fillRect(x0 + 4, 578, 64, 4);
      for (let x = x0 + 6; x < x0 + 68; x += 8) ctx.fillRect(x, 516, 3, 70);
      // Nachtlicht
      g = ctx.createRadialGradient(x0 + 82, 560, 2, x0 + 82, 560, 60);
      g.addColorStop(0, 'rgba(255,214,130,0.55)'); g.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.fillStyle = g; ctx.fillRect(x0, 480, 96, 120);
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x0 + 82, 560, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.arc(x0 + 85, 558, 5, 0, TAU); ctx.fill();
    }
    if (d.id !== 'babyroom') {
      g = ctx.createRadialGradient(x0 + 70, 440, 4, x0 + 70, 440, 120);
      g.addColorStop(0, 'rgba(255,190,110,0.42)'); g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, 96, 236);
    }
    // Boden innen + Deckenschatten
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x0, 584, 96, 16);
    g = ctx.createLinearGradient(0, y0, 0, y0 + 40);
    g.addColorStop(0, 'rgba(10,6,20,0.5)'); g.addColorStop(1, 'rgba(10,6,20,0)');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, 96, 40);
    // Seitenlaibung (Wandstärke)
    ctx.fillStyle = 'rgba(10,6,20,0.35)'; ctx.fillRect(x0, y0, 7, 236); ctx.fillRect(x0 + 89, y0, 7, 236);
    ctx.restore();
  }

  function drawStatic(ctx, x0, x1) {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    walls(ctx);
    S.DOORS.forEach(d => { if (d.x + 70 > x0 && d.x - 70 < x1) doorInterior(ctx, d); });
    if (x0 < 410) kitchen(ctx);
    if (x1 > 390 && x0 < 730) hall(ctx);
    if (x1 > 710) living(ctx);
    floorStrip(ctx);
    ceiling(ctx);
    ctx.restore();
  }

  // ------------------------------------------------------------------ Cache
  const TILES = [[-6, 408], [398, 404], [798, 408]];
  let cache = null, cacheScale = 0;
  function ensureCache(ctx) {
    if (typeof document === 'undefined') return false;
    let sc = 2;
    try { const m = ctx.getTransform(); sc = Math.hypot(m.a, m.b); } catch (err) { sc = 2; }
    sc = clamp(Math.ceil(sc * 4) / 4, 1, 3);
    if (cache && sc <= cacheScale + 0.01) return true;
    if (cache && sc < cacheScale * 1.12) return true;
    try {
      cache = TILES.map(tl => {
        const cv = document.createElement('canvas');
        cv.width = Math.ceil(tl[1] * sc); cv.height = Math.ceil(H * sc);
        const c2 = cv.getContext('2d');
        c2.setTransform(sc, 0, 0, sc, -tl[0] * sc, -TOP * sc);
        drawStatic(c2, tl[0], tl[0] + tl[1]);
        return { cv: cv, x: tl[0], w: cv.width / sc, h: cv.height / sc };
      });
      cacheScale = sc;
      return true;
    } catch (err) { cache = null; return false; }
  }
  S.invalidate = function () { cache = null; cacheScale = 0; };
  S.prewarm = function (scale) {
    const cv = document.createElement('canvas').getContext('2d');
    cv.setTransform(scale || 2, 0, 0, scale || 2, 0, 0);
    ensureCache(cv);
  };

  // ------------------------------------------------------------------ Himmel
  const SKY_TOP = ['#ff9a7a', '#6b4e9b', '#10133a'];
  const SKY_MID = [C.sky18, '#c86b8a', C.sky23];
  const SKY_HOR = ['#ffe08a', '#ffa36b', '#3b3466'];
  function drawSky(ctx, e, t) {
    for (let wi = 0; wi < WINDOWS.length; wi++) {
      const W = WINDOWS[wi];
      ctx.save();
      ctx.beginPath(); for (let i = 0; i < W.panes.length; i++) { const q = W.panes[i]; ctx.rect(q[0], q[1], q[2], q[3]); }
      ctx.clip();
      const top = mix3(SKY_TOP[0], SKY_TOP[1], SKY_TOP[2], e), mid = mix3(SKY_MID[0], SKY_MID[1], SKY_MID[2], e), hor = mix3(SKY_HOR[0], SKY_HOR[1], SKY_HOR[2], e);
      const g = ctx.createLinearGradient(0, W.y, 0, W.y + W.h);
      g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, hor);
      ctx.fillStyle = g; ctx.fillRect(W.x, W.y, W.w, W.h);
      // Sterne
      const sa = clamp((e - 0.45) / 0.35, 0, 1);
      if (sa > 0) {
        for (let i = 0; i < W.stars.length; i += 4) {
          const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + W.stars[i + 3]);
          ctx.globalAlpha = sa * tw;
          ctx.fillStyle = '#fff8e0';
          const sx = W.x + W.stars[i], sy = W.y + W.stars[i + 1], sr = W.stars[i + 2];
          if (sr > 1.5) { sparklePath(ctx, sx, sy, sr * 1.8); ctx.fill(); } else ctx.fillRect(sx - sr / 2, sy - sr / 2, sr, sr);
        }
        ctx.globalAlpha = 1;
      }
      // Mond
      const ma = clamp((e - 0.55) / 0.25, 0, 1);
      if (ma > 0) {
        const mx = W.x + W.w * 0.3, my = W.y + 22 + (1 - e) * 26;
        ctx.globalAlpha = ma;
        const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 26);
        mg.addColorStop(0, 'rgba(255,246,210,0.35)'); mg.addColorStop(1, 'rgba(255,246,210,0)');
        ctx.fillStyle = mg; ctx.fillRect(mx - 26, my - 26, 52, 52);
        circle(ctx, mx, my, 9, '#fff3c8', 0);
        circle(ctx, mx + 5, my - 3, 8, top, 0);
        ctx.globalAlpha = 1;
      }
      // Sonne
      if (e < 0.42) {
        const k = e / 0.42;
        const sx = W.x + W.w * 0.62, sy = W.y + W.h * (0.5 + 0.48 * k);
        const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 42);
        sg.addColorStop(0, 'rgba(255,240,170,' + (0.75 * (1 - k)).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(255,200,120,0)');
        ctx.fillStyle = sg; ctx.fillRect(sx - 42, sy - 42, 84, 84);
        circle(ctx, sx, sy, 13, mix('#fff2b0', '#ff9a5c', q200(k)), 0);
      }
      // Wolken
      const ca = 0.85 - e * 0.55;
      const ccol = mix3('#ffd6c4', '#d987a6', '#3e3d72', e);
      for (let i = 0; i < 2; i++) {
        const span = W.w + 70;
        const cx = W.x - 35 + ((W.clouds[i * 3] + t * (3 + i * 2)) % span);
        const cy = W.y + W.h * W.clouds[i * 3 + 1], s = W.clouds[i * 3 + 2];
        ctx.globalAlpha = ca;
        ctx.fillStyle = ccol;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 16 * s, 5 * s, 0, 0, TAU);
        ctx.ellipse(cx - 6 * s, cy - 4 * s, 8 * s, 6 * s, 0, 0, TAU);
        ctx.ellipse(cx + 5 * s, cy - 5 * s, 9 * s, 7 * s, 0, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Hügel + Skyline
      const base = W.y + W.h;
      ctx.fillStyle = mix3('#f0a890', '#9a5a8e', '#2a2a5a', e);
      ctx.beginPath(); ctx.moveTo(W.x, base);
      ctx.quadraticCurveTo(W.x + W.w * 0.3, base - W.h * 0.42, W.x + W.w * 0.6, base - W.h * 0.28);
      ctx.quadraticCurveTo(W.x + W.w * 0.85, base - W.h * 0.2, W.x + W.w, base - W.h * 0.3);
      ctx.lineTo(W.x + W.w, base); ctx.closePath(); ctx.fill();
      const bcol = mix3('#c86a7e', '#5a3a78', '#181638', e);
      const la = clamp((e - 0.2) / 0.5, 0, 1);
      for (let i = 0; i < W.bld.length; i++) {
        const b = W.bld[i];
        ctx.fillStyle = bcol;
        ctx.fillRect(W.x + b.x, base - b.h, b.w, b.h);
        if (b.ant) ctx.fillRect(W.x + b.x + b.w / 2 - 0.5, base - b.h - 6, 1, 6);
        if (la > 0) {
          ctx.fillStyle = '#ffd36b';
          for (let k = 0; k < b.lit.length; k += 3) {
            const a = clamp((la - b.lit[k + 2] * 0.8) * 3, 0, 1);
            if (a <= 0) continue;
            ctx.globalAlpha = a;
            ctx.fillRect(W.x + b.x + b.lit[k], base - b.h + b.lit[k + 1], 2.4, 3);
          }
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------ drawBackground
  S.drawBackground = function (ctx, s) {
    s = s || NO;
    const e = clamp(+s.evening || 0, 0, 1), t = +s.t || 0;
    const tv = clamp(+s.tvOn || 0, 0, 1);
    const lampOn = s.lamp == null ? e > 0.3 : !!s.lamp;
    const doors = s.doors || NO;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    drawSky(ctx, e, t);
    if (ensureCache(ctx)) {
      for (let i = 0; i < cache.length; i++) { const c = cache[i]; ctx.drawImage(c.cv, c.x, TOP, c.w, c.h); }
    } else {
      drawStatic(ctx, -10, 1210);
    }
    applyMultiply(ctx, lightStr(e, 0.7));

    // Lichtschein aus offenen Türen auf dem Boden
    for (let i = 0; i < S.DOORS.length; i++) {
      const d = S.DOORS[i], a = clamp(+doors[d.id] || 0, 0, 1);
      if (a < 0.01) continue;
      const k = Math.min(1, a * 1.6);
      const warm = d.id === 'babyroom' ? '255,214,140' : '255,196,120';
      const g = ctx.createLinearGradient(0, 600, 0, 664);
      g.addColorStop(0, 'rgba(' + warm + ',' + (0.42 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + warm + ',0)');
      ctx.fillStyle = g;
      poly(ctx, [d.x - 46 + 30 * (1 - k), 600, d.x + 46, 600, d.x + 46 + 30 * k, 664, d.x - 46 - 10 * k + 30 * (1 - k), 664]);
      ctx.fill();
    }
    // Pendelleuchten / Laterne an
    const pk = clamp((e - 0.25) / 0.3, 0, 1);
    if (pk > 0) {
      ctx.globalAlpha = pk;
      ell(ctx, 200, 238, 16, 4, '#fff3c4', 0);
      circle(ctx, 200, 240, 5, '#fffbe6', 1.6);
      poly(ctx, [551, 244, 569, 244, 572, 268, 548, 268]); ctx.fillStyle = '#ffe9a8'; ctx.fill();
      circle(ctx, 560, 258, 4, '#fffbe6', 0);
      ctx.globalAlpha = 1;
    }
    // Lichterkette
    const fk = clamp((e - 0.1) / 0.35, 0, 1);
    if (fk > 0) {
      for (let i = 0; i < FAIRY.length; i += 3) {
        const tw = 0.7 + 0.3 * Math.sin(t * 3 + i * 1.7);
        ctx.globalAlpha = fk * tw;
        const col = FAIRY_COL[FAIRY[i + 2]];
        circle(ctx, FAIRY[i], FAIRY[i + 1] + 6, 7, rgba(col, 0.25), 0);
        ell(ctx, FAIRY[i], FAIRY[i + 1] + 6, 3, 4.2, col, 1.3);
        circle(ctx, FAIRY[i] - 1, FAIRY[i + 1] + 4.5, 1.2, '#ffffff', 0);
      }
      ctx.globalAlpha = 1;
    }
    // Stehlampe an
    if (lampOn) {
      line(ctx, 1060, 410, 1060, 412, OL, 1);
      lampShade(ctx, '#ffe7a3', 1);
    }
    // Konsolen-LED
    if (tv > 0.05) {
      circle(ctx, 1124, 571, 4, 'rgba(120,190,255,0.35)', 0);
      circle(ctx, 1124, 571, 2, '#8fd0ff', 0);
    } else {
      circle(ctx, 1124, 571, 1.6, '#ff6a6a', 0);
    }
    circle(ctx, 1150, 520, 1.2, tv > 0.05 ? '#9fe6a0' : '#ff6a6a', 0);
    // Dampf aus dem Topf
    ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.45 + i * 0.5) % 1;
      const yb = 474 - ph * 34, xb = 102 + i * 10;
      ctx.globalAlpha = Math.sin(ph * PI) * 0.8;
      ctx.beginPath(); ctx.moveTo(xb, yb + 10);
      ctx.bezierCurveTo(xb - 5, yb + 5, xb + 5, yb, xb, yb - 6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Babyphone auf dem Lowboard
    S.drawProp(ctx, 'babyphone', 1090, 538, { t: t, level: +s.babyphone || 0, scale: 0.85 });
    ctx.restore();
  };

  // ------------------------------------------------------------------ Türen
  const DOOR_STYLE = {
    kitchen: { leaf: '#f4ecdf', panel: '#ece1cf' },
    bath: { leaf: '#bfe1e4', panel: '#acd5da' },
    babyroom: { leaf: '#cdebd9', panel: '#b9dfc9' }
  };
  const _L = { x: 0, yt: 0, yb: 0 }, _R = { x: 0, yt: 0, yb: 0 }, _P = { x: 0, y: 0 };
  function dmap(lx, ly) {
    const u = lx / 96;
    _P.x = _L.x + (_R.x - _L.x) * u;
    const yt = _L.yt + (_R.yt - _L.yt) * u, yb = _L.yb + (_R.yb - _L.yb) * u;
    _P.y = yt + (ly / 236) * (yb - yt);
    return _P;
  }
  function dquad(ctx, x0, y0, x1, y1) {
    ctx.beginPath();
    let p = dmap(x0, y0); ctx.moveTo(p.x, p.y);
    p = dmap(x1, y0); ctx.lineTo(p.x, p.y);
    p = dmap(x1, y1); ctx.lineTo(p.x, p.y);
    p = dmap(x0, y1); ctx.lineTo(p.x, p.y);
    ctx.closePath();
  }
  function dlocal(ctx, cx, cy) {
    const p0 = dmap(cx, cy), ax = p0.x, ay = p0.y;
    const p1 = dmap(cx + 1, cy), bx = p1.x - ax, by = p1.y - ay;
    const p2 = dmap(cx, cy + 1), cxx = p2.x - ax, cyy = p2.y - ay;
    ctx.transform(bx, by, cxx, cyy, ax, ay);
  }

  function drawDoor(ctx, d, a, T, t) {
    const x0 = d.x - 48, x1 = d.x + 48;
    const st = DOOR_STYLE[d.id] || DOOR_STYLE.kitchen;
    // Rahmen
    ctx.beginPath();
    ctx.rect(x0 - 10, DOOR_TOP - 11, 116, 247);
    ctx.rect(x0, DOOR_TOP, 96, 236);
    ctx.fillStyle = T(WALL_TRIM); ctx.fill('evenodd');
    ctx.save(); ctx.clip('evenodd');
    ctx.fillStyle = T('#efe1cf'); ctx.fillRect(x1, DOOR_TOP, 10, 236); ctx.fillRect(x0 - 10, DOOR_TOP - 11, 116, 3);
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = OL;
    ctx.strokeRect(x0 - 10, DOOR_TOP - 11, 116, 247);
    ctx.lineWidth = 2.2; ctx.strokeRect(x0, DOOR_TOP, 96, 236);
    box(ctx, x0 - 16, DOOR_TOP - 22, 128, 12, 3, T(WALL_TRIM), { lw: 2.6, sb: 3, sc: T('#efe1cf') });
    // Türblatt
    const th = a * 1.78, c = Math.cos(th), sn = Math.sin(th);
    const grow = 1 + 0.16 * sn;
    const yb = 600 + 12 * sn, yt = yb - 236 * grow;
    _R.x = x1; _R.yt = DOOR_TOP; _R.yb = 600;
    _L.x = x1 - 96 * c; _L.yt = yt; _L.yb = yb;
    // Schatten des Blatts auf dem Boden
    if (sn > 0.05) {
      ctx.fillStyle = 'rgba(20,12,30,' + (0.22 * sn).toFixed(3) + ')';
      poly(ctx, [x1, 600, _L.x, yb, _L.x + 10 * sn, yb + 6, x1 + 4, 603]); ctx.fill();
    }
    const front = c >= 0;
    const leafCol = front ? T(mix(st.leaf, dk(st.leaf, 0.3), q200(sn * 0.45))) : T(dk(st.leaf, 0.3));
    // Kante (Türstärke)
    if (sn > 0.06 && front) {
      const ew = 6 * sn;
      poly(ctx, [_L.x, _L.yt, _L.x - ew, _L.yt + 2, _L.x - ew, _L.yb - 2, _L.x, _L.yb]);
      fs(ctx, T(dk(st.leaf, 0.42)), 2.2);
    }
    dquad(ctx, 0, 0, 96, 236);
    ctx.fillStyle = leafCol; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    if (!front || c < 0.06) return;
    const panelCol = T(mix(st.panel, dk(st.panel, 0.3), q200(sn * 0.45)));
    const lineCol = T(dk(st.leaf, 0.28));
    // Paneele
    if (d.id === 'kitchen') {
      dquad(ctx, 14, 18, 82, 112);
      ctx.fillStyle = T('#d6e8ef'); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = OL; ctx.stroke();
      // Milchglas-Rauten
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2;
      for (let k = -100; k < 100; k += 12) { const p = dmap(14 + Math.max(0, k), 18 + Math.max(0, -k)); const q = dmap(82, 18 + 68 - k); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; dquad(ctx, 20, 24, 34, 106); ctx.fill();
      ctx.restore();
      dquad(ctx, 14, 128, 82, 220); ctx.fillStyle = panelCol; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = lineCol; ctx.stroke();
    } else {
      dquad(ctx, 14, 18, 82, 108); ctx.fillStyle = panelCol; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = lineCol; ctx.stroke();
      dquad(ctx, 14, 124, 82, 220); ctx.fillStyle = panelCol; ctx.fill(); ctx.stroke();
      dquad(ctx, 16, 20, 80, 24); ctx.fillStyle = T(lt(st.panel, 0.35)); ctx.fill();
      dquad(ctx, 16, 126, 80, 130); ctx.fill();
    }
    // Schild
    if (d.id === 'bath') {
      ctx.save(); dlocal(ctx, 48, 62);
      circle(ctx, 0, 0, 15, T('#ffffff'), 2.2);
      ctx.fillStyle = T('#ffd84d');
      ctx.beginPath(); ctx.ellipse(1, 4, 9, 5.5, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.stroke();
      circle(ctx, -4, -3, 5, T('#ffd84d'), 1.6);
      ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(-13, -1.5); ctx.lineTo(-9, 0); ctx.closePath(); fs(ctx, T('#ff9a3c'), 1.2);
      circle(ctx, -5, -4, 1, OL, 0);
      ctx.restore();
    } else if (d.id === 'babyroom') {
      ctx.save(); dlocal(ctx, 48, 60);
      line(ctx, -10, -24, 0, -32, OL, 1.4); line(ctx, 10, -24, 0, -32, OL, 1.4); circle(ctx, 0, -32, 1.8, T('#f2c14e'), 1);
      ctx.beginPath();
      ctx.moveTo(-26, 12); ctx.quadraticCurveTo(-34, 12, -32, 2); ctx.quadraticCurveTo(-34, -14, -18, -14);
      ctx.quadraticCurveTo(-12, -26, 2, -22); ctx.quadraticCurveTo(14, -28, 20, -16);
      ctx.quadraticCurveTo(34, -16, 32, 0); ctx.quadraticCurveTo(34, 12, 24, 12); ctx.closePath();
      fs(ctx, T('#ffffff'), 2.2);
      ctx.fillStyle = T('#7a6cc9'); ctx.font = font(11, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(G.BABY_NAME || 'Baby', 0, -1, 56);
      ctx.fillStyle = T('#ffd84d'); starPath(ctx, -24, -14, 5, 2.2, 5); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OL; ctx.stroke();
      ctx.beginPath(); ctx.arc(26, -12, 5, PI * 0.6, PI * 1.9); ctx.quadraticCurveTo(22, -12, 23.5, -7.5); ctx.closePath(); fs(ctx, T('#ffd84d'), 1.2);
      ctx.restore();
      // kleines „Psst“
      ctx.save(); dlocal(ctx, 48, 92);
      ctx.fillStyle = T('#5f8f76'); ctx.font = font(8, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('psst …', 0, 0);
      ctx.restore();
    }
    // Klinke
    ctx.save(); dlocal(ctx, 12, 126);
    box(ctx, -3.5, -10, 7, 22, 3, T('#e0b44a'), { lw: 1.6 });
    box(ctx, -2, -2, 12, 4.4, 2.2, T('#f2c14e'), { lw: 1.6 });
    ctx.restore();
  }

  S.drawDoorFronts = function (ctx, s) {
    s = s || NO;
    const doors = s.doors || NO;
    const T = tintFor(+s.evening || 0);
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let i = 0; i < S.DOORS.length; i++) {
      const d = S.DOORS[i];
      drawDoor(ctx, d, clamp(+doors[d.id] || 0, 0, 1), T, +s.t || 0);
    }
    ctx.restore();
  };

  // ------------------------------------------------------------------ Vordergrund + Licht
  function glow(ctx, x, y, r, col, a) {
    if (a <= 0.003) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + col + ',' + a.toFixed(3) + ')');
    g.addColorStop(0.45, 'rgba(' + col + ',' + (a * 0.45).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = g;
    const y0 = Math.max(TOP, y - r), y1 = Math.min(TOP + H, y + r);
    ctx.fillRect(x - r, y0, r * 2, y1 - y0);
  }
  S.drawForeground = function (ctx, s) {
    s = s || NO;
    const e = clamp(+s.evening || 0, 0, 1), t = +s.t || 0;
    const tv = clamp(+s.tvOn || 0, 0, 1);
    const lampOn = s.lamp == null ? e > 0.3 : !!s.lamp;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (s.sofaArm !== false) sofaArm(ctx, tintFor(e));
    applyMultiply(ctx, lightStr(e, 0.3));
    // Lichter (Screen-Blending, Fenster und TV-Bild ausgespart)
    ctx.save();
    ctx.beginPath(); ctx.rect(-20, TOP, 1240, H); ctx.clip();
    clipLight(ctx);
    ctx.globalCompositeOperation = 'screen';
    // Abendsonne durch die Fenster
    const sb = clamp(1 - e / 0.45, 0, 1);
    if (sb > 0) {
      for (let i = 0; i < WINDOWS.length; i++) {
        const W = WINDOWS[i];
        const g = ctx.createLinearGradient(W.x, W.y, W.x - 120, 640);
        g.addColorStop(0, 'rgba(255,190,110,' + (0.28 * sb).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,170,100,0)');
        ctx.fillStyle = g;
        poly(ctx, [W.x, W.y + 4, W.x + W.w, W.y + 4, W.x + W.w - 130, 650, W.x - 150, 650]);
        ctx.fill();
      }
    }
    const pk = clamp((e - 0.25) / 0.3, 0, 1);
    glow(ctx, 200, 246, 190, '255,200,130', 0.3 * pk);
    glow(ctx, 560, 262, 170, '255,200,130', 0.26 * pk);
    const fk = clamp((e - 0.1) / 0.35, 0, 1);
    if (fk > 0) {
      const g = ctx.createLinearGradient(0, 130, 0, 210);
      g.addColorStop(0, 'rgba(255,210,150,' + (0.22 * fk).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,210,150,0)');
      ctx.fillStyle = g; ctx.fillRect(724, 130, 480, 80);
    }
    if (lampOn) {
      glow(ctx, 1060, 400, 260, '255,190,105', 0.34);
      const g = ctx.createLinearGradient(0, 410, 0, 610);
      g.addColorStop(0, 'rgba(255,214,140,0.30)'); g.addColorStop(1, 'rgba(255,214,140,0.04)');
      ctx.fillStyle = g;
      poly(ctx, [1034, 410, 1086, 410, 1150, 606, 970, 606]); ctx.fill();
    }
    if (tv > 0) {
      const fl = 0.84 + 0.1 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 17.9 + 1);
      const a = tv * fl;
      const g = ctx.createRadialGradient(1150, 492, 0, 1150, 492, 400);
      g.addColorStop(0, 'rgba(150,195,255,' + (0.55 * a).toFixed(3) + ')');
      g.addColorStop(0.18, 'rgba(100,160,255,' + (0.3 * a).toFixed(3) + ')');
      g.addColorStop(0.5, 'rgba(90,150,255,' + (0.12 * a).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(90,150,255,0)');
      ctx.fillStyle = g; ctx.fillRect(750, TOP, 450, H);
    }
    ctx.restore();
    // Puppenhaus-Seitenschnitt
    box(ctx, -12, TOP - 4, 16, H + 4, 0, CUT, { lw: 3, sr: 4 });
    box(ctx, 1196, TOP - 4, 16, H + 4, 0, CUT, { lw: 3, sl: 4 });
    ctx.restore();
  };

  // ------------------------------------------------------------------ Spielzeug
  S.drawToy = function (ctx, type, x, y, o) {
    o = o || NO;
    const sq = clamp(+o.squash || 0, 0, 1), t = +o.t || 0, sc = o.scale || 1;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.translate(x, y);
    shadowEll(ctx, 0, 0, 17 * sc * (1 + sq * 0.3), 3.5 * sc, 0.22);
    ctx.scale(sc * (1 + sq * 0.28), sc * (1 - sq * 0.38));
    if (o.facing === -1) ctx.scale(-1, 1);
    const bob = sq > 0 ? 0 : 0;
    switch (type) {
      case 'duck': {
        ctx.translate(0, bob);
        ctx.beginPath();
        ctx.moveTo(-15, -10); ctx.quadraticCurveTo(-18, -18, -12, -16);
        ctx.quadraticCurveTo(-4, -12, 2, -12);
        ctx.quadraticCurveTo(14, -12, 14, -5);
        ctx.quadraticCurveTo(13, 0, 0, 0); ctx.lineTo(-10, 0);
        ctx.quadraticCurveTo(-16, -2, -15, -10); ctx.closePath();
        ctx.fillStyle = '#ffd84d'; ctx.fill();
        ctx.save(); ctx.clip(); ctx.fillStyle = '#f2b92c'; ctx.fillRect(-20, -5, 40, 6); ctx.restore();
        ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, -9); ctx.quadraticCurveTo(0, -4, 6, -8); ctx.lineWidth = 2; ctx.stroke();
        circle(ctx, 6, -20, 8, '#ffd84d', 2.6);
        ctx.beginPath(); ctx.moveTo(12, -21); ctx.quadraticCurveTo(20, -22, 19, -18); ctx.quadraticCurveTo(16, -15, 12, -17); ctx.closePath(); fs(ctx, '#ff8a3c', 2);
        circle(ctx, 8, -22, 1.7, OL, 0); circle(ctx, 8.6, -22.6, 0.6, '#ffffff', 0);
        circle(ctx, 4, -17, 1.8, 'rgba(242,154,143,0.8)', 0);
        circle(ctx, 3, -24, 1.8, 'rgba(255,255,255,0.7)', 0);
        break;
      }
      case 'blocks': {
        const blk = (bx, by, s, col, ch, rot) => {
          ctx.save(); ctx.translate(bx, by); ctx.rotate(rot || 0);
          box(ctx, -s / 2, -s, s, s, 3, col, { lw: 2.4, sr: 3, hl: 2 });
          box(ctx, -s / 2 + 3, -s + 3, s - 6, s - 6, 2, lt(col, 0.3), { lw: 1.4 });
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = OL; ctx.lineWidth = 2.2;
          ctx.font = font(s * 0.62, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.strokeText(ch, 0, -s / 2 + 1); ctx.fillText(ch, 0, -s / 2 + 1);
          ctx.restore();
        };
        blk(-8, 0, 16, '#e5484d', 'A');
        blk(9, 0, 16, '#3b82f6', 'B');
        blk(1, -16, 15, '#3cc47c', 'C', 0.12);
        break;
      }
      case 'rattle': {
        ctx.rotate(-0.25);
        box(ctx, -16, -7, 18, 6, 3, '#7fd1ae', { lw: 2.2 });
        circle(ctx, -17, -4, 4.5, null, 0); ctx.lineWidth = 4.5; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#ff7aa2'; ctx.stroke();
        circle(ctx, 9, -9, 9, '#ffd84d', 2.4);
        ctx.save(); ctx.beginPath(); ctx.arc(9, -9, 9, 0, TAU); ctx.clip();
        ctx.fillStyle = '#ff7aa2'; ctx.fillRect(0, -11, 20, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(6, -13, 2.5, 0, TAU); ctx.fill();
        ctx.restore();
        circle(ctx, 9, -9, 9, null, 2.4);
        break;
      }
      case 'car': {
        ctx.beginPath();
        ctx.moveTo(-17, -6); ctx.lineTo(-17, -13); ctx.quadraticCurveTo(-16, -15, -11, -15); ctx.lineTo(-7, -23);
        ctx.quadraticCurveTo(-5, -25, 2, -25); ctx.lineTo(7, -25); ctx.lineTo(11, -15); ctx.quadraticCurveTo(18, -15, 18, -10); ctx.lineTo(18, -6); ctx.closePath();
        ctx.fillStyle = '#e5484d'; ctx.fill();
        ctx.save(); ctx.clip(); ctx.fillStyle = '#c4353a'; ctx.fillRect(-20, -10, 40, 5); ctx.restore();
        ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
        poly(ctx, [-5, -16, -3, -22, 1, -22, 1, -16]); fs(ctx, '#bfe6ff', 1.8);
        poly(ctx, [4, -16, 4, -22, 6, -22, 8.5, -16]); fs(ctx, '#bfe6ff', 1.8);
        circle(ctx, 16, -12, 1.8, '#ffe08a', 1.2);
        [-10, 10].forEach(wx => { circle(ctx, wx, -5, 5.5, '#3a3546', 2.4); circle(ctx, wx, -5, 2.2, '#d5dde2', 0); });
        break;
      }
      default:
        circle(ctx, 0, -8, 8, '#ff7aa2', 2.4);
    }
    ctx.restore();
    if (sq > 0.25) {
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.globalAlpha = Math.min(1, (sq - 0.25) * 2);
      for (let i = 0; i < 3; i++) {
        const a = -PI / 2 + (i - 1) * 0.7, r0 = 24 * sc, r1 = 32 * sc;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y - 12 * sc + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y - 12 * sc + Math.sin(a) * r1); ctx.stroke();
      }
      ctx.restore();
    }
  };

  // ------------------------------------------------------------------ Requisiten
  function propController(ctx, x, y) {
    // y = Unterkante, ~38x24
    ctx.save(); ctx.translate(x, y - 12);
    ctx.beginPath();
    ctx.moveTo(-12, -9); ctx.lineTo(12, -9);
    ctx.quadraticCurveTo(20, -9, 21, 0); ctx.quadraticCurveTo(23, 12, 15, 12); ctx.quadraticCurveTo(10, 12, 7, 5);
    ctx.lineTo(-7, 5); ctx.quadraticCurveTo(-10, 12, -15, 12); ctx.quadraticCurveTo(-23, 12, -21, 0); ctx.quadraticCurveTo(-20, -9, -12, -9);
    ctx.closePath();
    ctx.fillStyle = '#3a3546'; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = '#4c465c'; ctx.fillRect(-24, -10, 48, 6); ctx.restore();
    ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
    ctx.fillStyle = '#d5dde2'; ctx.fillRect(-15, -3, 8, 2.6); ctx.fillRect(-12.3, -5.7, 2.6, 8);
    circle(ctx, 12, -5, 1.9, '#3cc47c', 0); circle(ctx, 16, -2, 1.9, '#e5484d', 0); circle(ctx, 8, -2, 1.9, '#3b82f6', 0); circle(ctx, 12, 1, 1.9, '#ffd84d', 0);
    circle(ctx, -5, 3, 3, '#26222e', 1.4); circle(ctx, 5, 3, 3, '#26222e', 1.4);
    circle(ctx, 0, -5, 1.4, '#8fd0ff', 0);
    ctx.restore();
  }
  function grandma(ctx, t, o) {
    const bob = Math.sin(t * 2) * 1;
    const talk = o.talk ? (Math.sin(t * 14) > 0) : false;
    // Schuhe, Beine
    ell(ctx, -8, -3, 7, 3.5, '#5b3a26', 2); ell(ctx, 8, -3, 7, 3.5, '#5b3a26', 2);
    box(ctx, -10, -20, 6, 16, 2, '#e8c7b0', { lw: 2 }); box(ctx, 4, -20, 6, 16, 2, '#e8c7b0', { lw: 2 });
    ctx.translate(0, bob);
    // Rock
    poly(ctx, [-16, -52, 16, -52, 21, -17, -21, -17]); fs(ctx, '#7a6a9c', 2.6);
    line(ctx, -14, -24, 14, -24, '#9a8abd', 2);
    // Strickjacke
    box(ctx, -18, -80, 36, 32, 10, '#b48ac7', { sr: 7, hl: 3 });
    line(ctx, 0, -76, 0, -50, dk('#b48ac7', 0.3), 1.6);
    for (let i = 0; i < 3; i++) circle(ctx, 3, -72 + i * 8, 1.7, '#fff6ea', 1);
    // Arme + Handtasche
    box(ctx, -24, -76, 9, 26, 4, '#b48ac7', { lw: 2.2 }); circle(ctx, -19.5, -48, 4, C.skin, 1.8);
    box(ctx, 15, -76, 9, 24, 4, '#b48ac7', { lw: 2.2 }); circle(ctx, 19.5, -50, 4, C.skin, 1.8);
    ctx.beginPath(); ctx.arc(22, -44, 6, PI, 0); ctx.lineWidth = 2; ctx.strokeStyle = OL; ctx.stroke();
    box(ctx, 14, -44, 17, 14, 4, '#c0574a', { sb: 3 });
    circle(ctx, 22.5, -40, 1.6, '#f2c14e', 1);
    // Kragen
    poly(ctx, [-8, -80, 0, -72, 8, -80]); fs(ctx, '#ffffff', 1.8);
    // Kopf
    ctx.save(); ctx.translate((o.facing === -1 ? -1 : 1) * 1, 0);
    circle(ctx, 0, -126, 9, '#d9d4e2', 2.4);   // Dutt
    circle(ctx, 0, -103, 22, C.skin, 2.8);
    ctx.beginPath(); ctx.arc(0, -106, 22.5, PI * 1.02, PI * 1.98); ctx.quadraticCurveTo(10, -112, 0, -114); ctx.quadraticCurveTo(-12, -112, -22.3, -104); ctx.closePath(); fs(ctx, '#d9d4e2', 2.4);
    circle(ctx, -21, -99, 5, '#d9d4e2', 2); circle(ctx, 21, -99, 5, '#d9d4e2', 2);
    // Augen (lächelnd) + Brille
    ctx.lineWidth = 2; ctx.strokeStyle = OL;
    ctx.beginPath(); ctx.arc(-8, -101, 3, PI * 1.1, PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(8, -101, 3, PI * 1.1, PI * 1.9); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#8a5a36';
    ctx.beginPath(); ctx.arc(-8, -101, 6.5, 0, TAU); ctx.moveTo(14.5, -101); ctx.arc(8, -101, 6.5, 0, TAU); ctx.moveTo(-1.5, -102); ctx.lineTo(1.5, -102); ctx.stroke();
    circle(ctx, -13, -93, 3.2, 'rgba(242,154,143,0.75)', 0); circle(ctx, 13, -93, 3.2, 'rgba(242,154,143,0.75)', 0);
    if (talk) { ell(ctx, 0, -89, 3.5, 3, '#a8434a', 1.6); }
    else { ctx.beginPath(); ctx.arc(0, -92, 4, 0.2, PI - 0.2); ctx.lineWidth = 2; ctx.strokeStyle = OL; ctx.stroke(); }
    ctx.restore();
  }

  S.drawProp = function (ctx, type, x, y, o) {
    o = o || NO;
    const t = +o.t || 0, sc = o.scale || 1;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (o.alpha != null) ctx.globalAlpha *= clamp(o.alpha, 0, 1);
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(sc * (o.facing === -1 ? -1 : 1), sc);
    switch (type) {
      case 'controller':
        if (!o.noShadow) shadowEll(ctx, 0, 0, 18, 3, 0.2);
        propController(ctx, 0, 0);
        break;
      case 'trash': {
        if (!o.noShadow) shadowEll(ctx, 0, 0, 20, 4, 0.22);
        ctx.beginPath();
        ctx.moveTo(-6, -36);
        ctx.quadraticCurveTo(-22, -30, -21, -14); ctx.quadraticCurveTo(-21, 0, 0, 0); ctx.quadraticCurveTo(21, 0, 21, -14);
        ctx.quadraticCurveTo(22, -30, 6, -36); ctx.closePath();
        ctx.fillStyle = '#3d4a5c'; ctx.fill();
        ctx.save(); ctx.clip(); ctx.fillStyle = '#2e3848'; ctx.fillRect(6, -40, 20, 42); ctx.restore();
        ctx.lineWidth = 2.8; ctx.strokeStyle = OL; ctx.stroke();
        ctx.strokeStyle = '#6a7a90'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-13, -24); ctx.quadraticCurveTo(-15, -14, -10, -6); ctx.moveTo(-4, -30); ctx.quadraticCurveTo(-6, -24, -3, -20); ctx.stroke();
        poly(ctx, [-6, -36, -11, -46, -2, -40, 0, -48, 3, -40, 11, -45, 6, -36]); fs(ctx, '#3d4a5c', 2.4);
        box(ctx, -5, -39, 10, 5, 2, '#ffd84d', { lw: 1.6 });
        break;
      }
      case 'basket': {
        if (!o.noShadow) shadowEll(ctx, 0, 0, 32, 4, 0.22);
        // Wäsche
        ctx.beginPath(); ctx.moveTo(-22, -32); ctx.quadraticCurveTo(-14, -48, -2, -40); ctx.quadraticCurveTo(8, -50, 20, -38); ctx.lineTo(22, -32); ctx.closePath(); fs(ctx, '#ffffff', 2.2);
        ctx.beginPath(); ctx.moveTo(-8, -34); ctx.quadraticCurveTo(-4, -46, 6, -42); ctx.lineTo(10, -34); ctx.closePath(); fs(ctx, '#3b82f6', 2);
        box(ctx, 12, -48, 7, 16, 3, '#ff7aa2', { lw: 2 }); box(ctx, 12, -36, 12, 6, 3, '#ff7aa2', { lw: 2 });
        // Korb
        poly(ctx, [-30, -34, 30, -34, 25, 0, -25, 0]); fs(ctx, '#7fc8d9', 2.8);
        ctx.save(); poly(ctx, [-30, -34, 30, -34, 25, 0, -25, 0]); ctx.clip();
        ctx.fillStyle = dk('#7fc8d9', 0.2);
        for (let i = -3; i <= 3; i++) G.roundRect(ctx, i * 8 - 2.5, -26, 5, 18, 2.5), ctx.fill();
        ctx.fillStyle = '#6ab3c4'; ctx.fillRect(12, -36, 20, 40);
        ctx.restore();
        box(ctx, -32, -38, 64, 7, 3, '#94d4e3', { lw: 2.4 });
        box(ctx, -8, -36, 16, 4, 2, dk('#7fc8d9', 0.35), { lw: 0 });
        break;
      }
      case 'bottle': {
        if (!o.noShadow) shadowEll(ctx, 0, 0, 9, 2.5, 0.2);
        // Sauger
        ctx.beginPath(); ctx.moveTo(-4, -30); ctx.quadraticCurveTo(-4, -40, 0, -40); ctx.quadraticCurveTo(4, -40, 4, -30); ctx.closePath(); fs(ctx, '#f3c79a', 2);
        box(ctx, -8, -31, 16, 6, 2, C.babyAccent, { lw: 2.2 });
        box(ctx, -7, -26, 14, 26, 5, '#f3f6fb', { lw: 2.4 });
        ctx.save(); G.roundRect(ctx, -7, -26, 14, 26, 5); ctx.clip();
        ctx.fillStyle = '#fff5dc'; ctx.fillRect(-7, -15 + (o.level != null ? (1 - o.level) * 10 : 0), 14, 26);
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-4.5, -23, 2.2, 18);
        ctx.restore();
        G.roundRect(ctx, -7, -26, 14, 26, 5); ctx.lineWidth = 2.4; ctx.strokeStyle = OL; ctx.stroke();
        for (let i = 0; i < 3; i++) line(ctx, 3, -20 + i * 5, 6, -20 + i * 5, '#8fb7d9', 1.3);
        break;
      }
      case 'pacifier': {
        circle(ctx, 0, -14, 6, null, 0); ctx.lineWidth = 6; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff7aa2'; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -6, 11, 6, 0, 0, TAU); fs(ctx, C.babyAccent, 2.2);
        ctx.beginPath(); ctx.ellipse(-4, -8, 3, 1.6, -0.3, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
        ell(ctx, 0, -1, 4, 2.4, '#f3c79a', 1.8);
        break;
      }
      case 'phone': {
        if (!o.noShadow) shadowEll(ctx, 0, 0, 10, 2.5, 0.2);
        box(ctx, -9, -32, 18, 32, 4, '#3a3546', { lw: 2.4 });
        const g = ctx.createLinearGradient(0, -29, 0, -3);
        g.addColorStop(0, '#7fd1ff'); g.addColorStop(1, '#b48ac7');
        G.roundRect(ctx, -7, -29, 14, 26, 2); ctx.fillStyle = g; ctx.fill();
        box(ctx, -3, -28, 6, 2, 1, '#3a3546', { lw: 0 });
        if (o.ring) { heartPath(ctx, 0, -17, 4); fs(ctx, '#ffffff', 0); }
        else { box(ctx, -5, -22, 4, 4, 1, '#ffd84d', { lw: 0 }); box(ctx, 1, -22, 4, 4, 1, '#3cc47c', { lw: 0 }); box(ctx, -5, -15, 4, 4, 1, '#ff7aa2', { lw: 0 }); box(ctx, 1, -15, 4, 4, 1, '#ffffff', { lw: 0 }); }
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; poly(ctx, [-7, -12, 2, -29, 6, -29, -7, -6]); ctx.fill();
        break;
      }
      case 'babyphone': {
        const lv = clamp(+o.level || 0, 0, 1);
        if (lv > 0.6) ctx.translate(Math.sin(t * 60) * 1.2 * (lv - 0.6) * 2.5, 0);
        if (!o.noShadow) shadowEll(ctx, 0, 0, 11, 2.5, 0.2);
        // Wellen
        if (lv > 0.02) {
          const n = Math.ceil(lv * 3);
          for (let i = 0; i < n; i++) {
            const ph = (t * 1.6 + i / n) % 1;
            const rr = 13 + ph * 16;
            ctx.globalAlpha = (1 - ph) * Math.min(1, lv * 2);
            const wc = lv > 0.66 ? C.bad : lv > 0.33 ? C.warn : C.good;
            ctx.lineWidth = 2.6; ctx.strokeStyle = wc;
            ctx.beginPath(); ctx.arc(0, -16, rr, -0.6, 0.6); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, -16, rr, PI - 0.6, PI + 0.6); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        rod(ctx, [6, -26, 7, -36], '#d5dde2', 2.2);
        circle(ctx, 7, -37, 2.4, C.babyAccent, 1.4);
        box(ctx, -10, -28, 20, 28, 8, '#f7f4fb', { sr: 4, hl: 3 });
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) circle(ctx, -4 + c * 4, -21 + r * 4, 0.9, '#9a93a8', 0);
        // LED-Leiste
        const cols = ['#3cc47c', '#3cc47c', '#ffb020', '#ffb020', '#e5484d'];
        for (let i = 0; i < 5; i++) {
          const on = lv * 5 > i + 0.2;
          box(ctx, -7.5 + i * 3.2, -7, 2.4, 4, 1, on ? cols[i] : '#d9d4e2', { lw: 0 });
        }
        heartPath(ctx, 6, -24, 1.6); fs(ctx, '#ff7aa2', 0);
        break;
      }
      case 'flowers': {
        const fc = ['#ff4f7b', '#ffd84d', '#ff8a5c', '#b48ac7', '#ff7aa2'];
        for (let i = 0; i < 5; i++) {
          const a = -PI / 2 + (i - 2) * 0.32, L = 34 + (i % 2) * 6;
          const fx = Math.cos(a) * L, fy = -22 + Math.sin(a) * L * 0.9;
          rod(ctx, [0, -20, fx * 0.9, fy + 4], '#5aa469', 1.5);
          for (let k = 0; k < 5; k++) { const pa = k / 5 * TAU + i; circle(ctx, fx + Math.cos(pa) * 4.5, fy + Math.sin(pa) * 4.5, 3.8, fc[i], 1.6); }
          circle(ctx, fx, fy, 2.8, '#fff6b0', 1.4);
        }
        leaf(ctx, 0, -26, -2.4, 16, 5, '#5aa469', 1.8); leaf(ctx, 0, -26, -0.7, 16, 5, '#4a8f5a', 1.8);
        poly(ctx, [-14, -30, 14, -30, 4, 0, -4, 0]); fs(ctx, '#ffd9e0', 2.6);
        ctx.save(); poly(ctx, [-14, -30, 14, -30, 4, 0, -4, 0]); ctx.clip(); ctx.fillStyle = '#ffc2cf'; ctx.fillRect(2, -32, 14, 34); ctx.restore();
        poly(ctx, [-14, -30, 14, -30, 4, 0, -4, 0]); ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
        box(ctx, -7, -16, 14, 4, 2, C.accent, { lw: 1.6 });
        break;
      }
      case 'headphones': {
        if (!o.noShadow) shadowEll(ctx, 0, 0, 16, 3, 0.2);
        ctx.beginPath(); ctx.arc(0, -16, 14, PI * 1.05, PI * 1.95);
        ctx.lineWidth = 8; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 4.5; ctx.strokeStyle = '#3a3546'; ctx.stroke();
        box(ctx, -19, -18, 10, 18, 5, C.accent, { sl: 3 });
        box(ctx, 9, -18, 10, 18, 5, C.accent, { sr: 3 });
        box(ctx, -12, -16, 4, 14, 2, '#3a3546', { lw: 1.6 }); box(ctx, 8, -16, 4, 14, 2, '#3a3546', { lw: 1.6 });
        break;
      }
      case 'sneakers':
        if (!o.noShadow) shadowEll(ctx, 0, 0, 20, 3, 0.2);
        sneaker(ctx, -4, -1, 1, '#ffffff', C.accent);
        sneaker(ctx, 6, 0, 1, '#ffffff', C.accent);
        break;
      case 'musicbox': {
        if (!o.noShadow) shadowEll(ctx, 0, 0, 18, 3, 0.2);
        // Kurbel
        const ca = t * 4;
        rod(ctx, [16, -10, 22, -10], '#c9a14a', 2);
        rod(ctx, [22, -10, 22 + Math.cos(ca) * 5, -10 + Math.sin(ca) * 5], '#c9a14a', 2);
        circle(ctx, 22 + Math.cos(ca) * 5, -10 + Math.sin(ca) * 5, 2, '#e5484d', 1.2);
        box(ctx, -17, -20, 34, 20, 4, '#f7d6df', { sb: 4, hl: 2 });
        box(ctx, -19, -25, 38, 7, 3, '#f2b8c8', { lw: 2.4 });
        heartPath(ctx, 0, -10, 4.5); fs(ctx, '#ff4f7b', 1.6);
        circle(ctx, -11, -10, 1.8, '#f2c14e', 1); circle(ctx, 11, -10, 1.8, '#f2c14e', 1);
        // drehender Stern
        ctx.save(); ctx.translate(0, -33); ctx.scale(Math.cos(t * 3), 1);
        starPath(ctx, 0, 0, 7, 3, 5); fs(ctx, '#ffd84d', 1.8);
        ctx.restore();
        line(ctx, 0, -25, 0, -28, OL, 1.6);
        break;
      }
      case 'playpen': {
        const part = o.part || 'all';
        const W2 = 58, Ht = 70;
        if (part !== 'front') {
          if (!o.noShadow) shadowEll(ctx, 0, 2, W2 + 8, 6, 0.22);
          box(ctx, -W2 + 4, -Ht + 4, (W2 - 4) * 2, 8, 4, lt('#9ad0c2', 0.2), { lw: 2 });
          ctx.strokeStyle = 'rgba(43,34,51,0.35)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); for (let xx = -W2 + 10; xx < W2 - 4; xx += 9) { ctx.moveTo(xx, -Ht + 10); ctx.lineTo(xx, -10); } ctx.stroke();
          box(ctx, -W2, -12, W2 * 2, 12, 5, '#cdeef0', { lw: 2.4, sb: 3 });
          for (let xx = -W2 + 10; xx < W2; xx += 18) circle(ctx, xx, -6, 2.4, '#ffd84d', 0);
        }
        if (part !== 'back') {
          ctx.strokeStyle = OL; ctx.lineWidth = 3.2;
          ctx.beginPath(); for (let xx = -W2 + 12; xx < W2 - 6; xx += 12) { ctx.moveTo(xx, -Ht + 6); ctx.lineTo(xx, -12); } ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
          box(ctx, -W2 - 4, -Ht - 2, 10, Ht + 2, 4, '#9ad0c2', { sr: 3 });
          box(ctx, W2 - 6, -Ht - 2, 10, Ht + 2, 4, '#9ad0c2', { sr: 3 });
          box(ctx, -W2 - 2, -Ht, W2 * 2 + 4, 10, 5, '#ffb3c4', { sb: 3, hl: 2 });
          box(ctx, -W2 - 2, -14, W2 * 2 + 4, 6, 3, '#9ad0c2', { lw: 2.2 });
        }
        break;
      }
      case 'grandma':
        if (!o.noShadow) shadowEll(ctx, 0, 0, 24, 4.5, 0.22);
        grandma(ctx, t, o);
        break;
      default:
        circle(ctx, 0, -10, 10, '#ff7aa2', 2.4);
    }
    ctx.restore();
  };

  // ------------------------------------------------------------------ TV-Bildschirm
  S.formatPct = function (p) {
    const v = clamp(+p || 0, 0, 1) * 100;
    if (v >= 99 && v < 100) {
      const f = Math.floor(v * 10) / 10;
      return (f % 1 === 0 ? f.toFixed(0) : f.toFixed(1).replace('.', ',')) + ' %';
    }
    if (v > 0 && v < 10) return (Math.floor(v * 10) / 10).toFixed(1).replace('.', ',') + ' %';
    return Math.floor(v) + ' %';
  };
  function tvText(ctx, str, x, y, size, col, align, weight, outline, ow) {
    ctx.font = font(size, weight || 800);
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (outline) { ctx.lineWidth = ow || size * 0.25; ctx.strokeStyle = outline; ctx.strokeText(str, x, y); }
    ctx.fillStyle = col; ctx.fillText(str, x, y);
  }
  function tvOff(ctx) {
    const g = ctx.createLinearGradient(0, 0, 192, 108);
    g.addColorStop(0, '#2a2633'); g.addColorStop(1, '#16131c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 192, 108);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    poly(ctx, [20, 108, 60, 108, 150, 0, 110, 0]); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    poly(ctx, [70, 108, 82, 108, 172, 0, 160, 0]); ctx.fill();
  }
  function tvBar(ctx, x, y, w, h, p, t, c0, c1) {
    G.roundRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = 'rgba(15,6,30,0.75)'; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,230,250,0.85)'; ctx.stroke();
    const fw = Math.max(h - 2, (w - 2) * clamp(p, 0, 1));
    ctx.save();
    G.roundRect(ctx, x + 1, y + 1, fw, h - 2, (h - 2) / 2); ctx.clip();
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    const off = (t * 14) % 8;
    for (let xx = x - 8 + off; xx < x + fw + 8; xx += 8) poly(ctx, [xx, y + h, xx + 4, y + h, xx + 8, y, xx + 4, y]), ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x, y + 1, w, h * 0.3);
    ctx.restore();
  }
  function tvLoading(ctx, p, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, 72);
    sky.addColorStop(0, '#1d0b3a'); sky.addColorStop(0.45, '#6b1f6e'); sky.addColorStop(0.8, '#ff5f7e'); sky.addColorStop(1, '#ffb36b');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 192, 72);
    // Sterne
    ctx.fillStyle = 'rgba(255,240,255,0.8)';
    for (let i = 0; i < 14; i++) { const sx = (i * 53.7) % 192, sy = (i * 23.3) % 34; ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 3 + i); ctx.fillRect(sx, sy, 1.2, 1.2); }
    ctx.globalAlpha = 1;
    // Sonne mit Streifen
    const sg = ctx.createLinearGradient(0, 38, 0, 72);
    sg.addColorStop(0, '#fff0a0'); sg.addColorStop(0.5, '#ff9a5c'); sg.addColorStop(1, '#ff3f8e');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(96, 72, 32, PI, 0); ctx.fill();
    ctx.fillStyle = sky;
    for (let i = 0; i < 6; i++) { const yy = 52 + i * 3.6 + ((t * 3) % 3.6); ctx.fillRect(60, yy, 72, 0.6 + i * 0.35); }
    // Meer
    const sea = ctx.createLinearGradient(0, 72, 0, 108);
    sea.addColorStop(0, '#3a1257'); sea.addColorStop(1, '#12061f');
    ctx.fillStyle = sea; ctx.fillRect(0, 72, 192, 36);
    ctx.fillStyle = 'rgba(255,140,170,0.55)';
    for (let i = 0; i < 6; i++) { const ww = 46 - i * 6 + Math.sin(t * 2 + i) * 4; ctx.fillRect(96 - ww / 2, 74 + i * 4, ww, 1.2); }
    // Palmen
    palmSil(ctx, 12, 108, 62, 0.25, '#14061f');
    palmSil(ctx, 30, 108, 44, 0.35, '#1d0a2c');
    palmSil(ctx, 182, 108, 58, -0.28, '#14061f');
    // Titel „GTA 6“
    ctx.save();
    ctx.font = font(36, 900, true);
    const wG = ctx.measureText('GTA').width;
    ctx.font = font(50, 900, true);
    const w6 = ctx.measureText('6').width;
    const x0 = 96 - (wG + 5 + w6) / 2, by = 46;
    // Extrusion
    ctx.font = font(36, 900, true); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    for (let i = 4; i > 0; i--) { ctx.fillStyle = i > 2 ? '#1a0830' : '#3a1257'; ctx.fillText('GTA', x0 + i * 0.7, by + i * 0.9); }
    ctx.lineWidth = 4.5; ctx.strokeStyle = '#1a0830'; ctx.strokeText('GTA', x0, by);
    const tg = ctx.createLinearGradient(0, by - 28, 0, by);
    tg.addColorStop(0, '#fff6b8'); tg.addColorStop(0.35, '#ffb347'); tg.addColorStop(0.7, '#ff5fa2'); tg.addColorStop(1, '#b04bff');
    ctx.fillStyle = tg; ctx.fillText('GTA', x0, by);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.strokeText('GTA', x0, by);
    // „6“ in Neon
    const x6 = x0 + wG + 5, b6 = by + 4;
    ctx.font = font(50, 900, true);
    for (let i = 4; i > 0; i--) { ctx.fillStyle = '#1a0830'; ctx.fillText('6', x6 + i * 0.7, b6 + i * 0.9); }
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,79,216,0.25)'; ctx.strokeText('6', x6, b6);
    ctx.lineWidth = 5; ctx.strokeStyle = '#1a0830'; ctx.strokeText('6', x6, b6);
    const g6 = ctx.createLinearGradient(x6, b6 - 38, x6 + w6, b6);
    g6.addColorStop(0, '#7ef9ff'); g6.addColorStop(0.5, '#6a7cff'); g6.addColorStop(1, '#ff4fd8');
    ctx.fillStyle = g6; ctx.fillText('6', x6, b6);
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.strokeText('6', x6, b6);
    // Glanz-Funkeln
    const gp = (t * 0.5) % 1;
    if (gp < 0.35) {
      const k = Math.sin(gp / 0.35 * PI);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.95 * k).toFixed(3) + ')';
      sparklePath(ctx, x0 + 8 + gp / 0.35 * (wG + w6), by - 24 + Math.sin(gp * 20) * 4, 3 + 3 * k); ctx.fill();
    }
    ctx.restore();
    // Ladebalken
    tvBar(ctx, 30, 86, 132, 7, p, t, '#ff4f9a', '#ffb36b');
    tvText(ctx, 'LÄDT …', 30, 80, 6.5, '#ffe3f3', 'left', 800);
    const near = p >= 0.99;
    const ps = near ? 1 + 0.08 * Math.sin(t * 12) : 1;
    ctx.save(); ctx.translate(162, 80); ctx.scale(ps, ps);
    tvText(ctx, S.formatPct(p), 0, 0, 8, near ? '#fff3a8' : '#ffffff', 'right', 900, '#1a0830', 2);
    ctx.restore();
    tvText(ctx, 'Tipp: Leise schleichen lohnt sich.', 96, 101, 5.2, 'rgba(255,220,240,0.75)', 'center', 700);
  }
  function tvConsole(ctx, p, t) {
    const g = ctx.createLinearGradient(0, 0, 0, 108);
    g.addColorStop(0, '#141a3c'); g.addColorStop(1, '#2c1f5a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 192, 108);
    const rg = ctx.createRadialGradient(96, 46, 2, 96, 46, 70);
    rg.addColorStop(0, 'rgba(140,160,255,0.35)'); rg.addColorStop(1, 'rgba(140,160,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, 192, 108);
    const a = clamp(p * 2.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(96, 44);
    const s = 0.85 + 0.15 * G.easeOutBack(a);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(-18, -14); ctx.lineTo(18, -14);
    ctx.quadraticCurveTo(30, -14, 31, 0); ctx.quadraticCurveTo(33, 18, 22, 18); ctx.quadraticCurveTo(14, 18, 10, 8);
    ctx.lineTo(-10, 8); ctx.quadraticCurveTo(-14, 18, -22, 18); ctx.quadraticCurveTo(-33, 18, -31, 0); ctx.quadraticCurveTo(-30, -14, -18, -14);
    ctx.closePath();
    ctx.fillStyle = '#f4f2ff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#9aa6ff'; ctx.stroke();
    const hb = 1 + 0.1 * Math.sin(t * 5);
    ctx.save(); ctx.scale(hb, hb); heartPath(ctx, 0, -2, 7); ctx.fillStyle = '#ff4f7b'; ctx.fill(); ctx.restore();
    ctx.fillStyle = '#9aa6ff'; ctx.fillRect(-23, -3, 9, 3); ctx.fillRect(-20, -6, 3, 9);
    circle(ctx, 20, -5, 2, '#3cc47c', 0); circle(ctx, 24, -1, 2, '#ffb020', 0); circle(ctx, 16, -1, 2, '#3b82f6', 0);
    ctx.restore();
    ctx.globalAlpha = a;
    ctx.font = font(9, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#dfe4ff'; ctx.fillText('S O F A S T A T I O N', 96, 74);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const k = 0.5 + 0.5 * Math.sin(t * 6 - i * 0.9);
      circle(ctx, 88 + i * 8, 87, 1.6 + k * 1.2, 'rgba(200,210,255,' + (0.4 + 0.6 * k).toFixed(3) + ')', 0);
    }
    if (p > 0.4) {
      ctx.globalAlpha = clamp((p - 0.4) * 4, 0, 1);
      tvText(ctx, 'Hallo, Patrick! ♥', 96, 100, 7, '#ffd1e0', 'center', 800);
      ctx.globalAlpha = 1;
    }
  }
  function tvUpdate(ctx, p, t) {
    const g = ctx.createLinearGradient(0, 0, 0, 108);
    g.addColorStop(0, '#10182e'); g.addColorStop(1, '#22305a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 192, 108);
    // Wolke mit Pfeil
    ctx.save(); ctx.translate(34, 40);
    ctx.fillStyle = '#9fb6ff';
    ctx.beginPath(); ctx.arc(-8, 2, 9, 0, TAU); ctx.arc(4, -4, 12, 0, TAU); ctx.arc(14, 3, 8, 0, TAU); ctx.fill();
    ctx.fillRect(-8, 2, 22, 9);
    const bounce = Math.abs(Math.sin(t * 3)) * 3;
    ctx.fillStyle = '#10182e';
    poly(ctx, [1, -4 + bounce, 7, -4 + bounce, 7, 4 + bounce, 11, 4 + bounce, 4, 12 + bounce, -3, 4 + bounce, 1, 4 + bounce]); ctx.fill();
    ctx.restore();
    tvText(ctx, 'Pflicht-Update', 60, 32, 15, '#ffffff', 'left', 900);
    const hrs = Math.max(1, Math.round(9 * (1 - clamp(p, 0, 1))));
    tvText(ctx, '48 GB – noch ' + hrs + ' Std.', 60, 49, 9, '#9fb6ff', 'left', 800);
    const pv = Math.max(0.003, clamp(p, 0, 1));
    tvBar(ctx, 20, 66, 152, 7, pv, t, '#4f8bff', '#7ef9ff');
    tvText(ctx, S.formatPct(pv), 172, 80, 7, '#ffffff', 'right', 900);
    tvText(ctx, 'Herunterladen …', 20, 80, 6.5, '#c9d6ff', 'left', 700);
    tvText(ctx, 'Bitte Konsole nicht ausschalten.', 96, 97, 6, 'rgba(200,214,255,0.7)', 'center', 700);
    // Spinner
    ctx.save(); ctx.translate(176, 18);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + t * 5;
      ctx.globalAlpha = (i + 1) / 8;
      circle(ctx, Math.cos(a) * 5, Math.sin(a) * 5, 1.2, '#9fb6ff', 0);
    }
    ctx.restore();
  }
  function tvContent(ctx, mode, p, t) {
    if (mode === 'black') { ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, 192, 108); return; }
    if (mode === 'off' || !mode) { tvOff(ctx); return; }
    if (mode === 'console') tvConsole(ctx, p, t);
    else if (mode === 'update') tvUpdate(ctx, p, t);
    else tvLoading(ctx, p, t);
    // Scanlines + Vignette + Glas
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    for (let y = 0; y < 108; y += 3) ctx.fillRect(0, y, 192, 1);
    const v = ctx.createRadialGradient(96, 54, 40, 96, 54, 115);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, 192, 108);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    poly(ctx, [20, 108, 50, 108, 140, 0, 110, 0]); ctx.fill();
  }
  S.drawTvScreenAt = function (ctx, mode, p, t, x, y, w, h) {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.translate(x, y); ctx.scale(w / 192, h / 108);
    tvContent(ctx, mode, +p || 0, +t || 0);
    ctx.restore();
  };
  S.drawTvScreen = function (ctx, mode, p, t) {
    const R = S.TV_RECT;
    S.drawTvScreenAt(ctx, mode, p, t, R.x, R.y, R.w, R.h);
  };

  // ================================================================== G.fx
  const FX = G.fx;
  const wrapCache = new Map();
  function wrapText(ctx, text, maxW, key) {
    let r = wrapCache.get(key);
    if (r) return r;
    const lines = []; let w = 0;
    const paras = String(text).split('\n');
    for (let p = 0; p < paras.length; p++) {
      const words = paras[p].split(' ');
      let cur = '';
      for (let i = 0; i < words.length; i++) {
        const test = cur ? cur + ' ' + words[i] : words[i];
        if (!cur || ctx.measureText(test).width <= maxW) cur = test;
        else { lines.push(cur); cur = words[i]; }
      }
      lines.push(cur);
    }
    for (let i = 0; i < lines.length; i++) w = Math.max(w, ctx.measureText(lines[i]).width);
    r = { lines: lines, w: w };
    if (wrapCache.size > 300) wrapCache.clear();
    wrapCache.set(key, r);
    return r;
  }
  FX.speech = function (ctx, x, y, text, o) {
    o = o || NO;
    const age = o.age == null ? 10 : +o.age;
    if (age < 0) return;
    const size = o.size || 16, maxW = o.maxW || 220;
    const padX = 13, padY = 9, tail = o.tail || 16;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.font = font(size, 800);
    const wr = wrapText(ctx, text, maxW - padX * 2, size + '|' + maxW + '|' + text);
    const lh = Math.round(size * 1.18);
    const bw = Math.ceil(wr.w) + padX * 2, bh = wr.lines.length * lh + padY * 2;
    const side = o.side || 'auto';
    let bx;
    if (side === 'right') bx = x - 24;
    else if (side === 'left') bx = x - bw + 24;
    else {
      bx = x - bw / 2;
      if (o.maxX != null) bx = Math.min(bx, o.maxX - bw);
      if (o.minX != null) bx = Math.max(bx, o.minX);
    }
    let below = !!o.below;
    let by = y - tail - bh;
    if (!below && o.minY != null && by < o.minY) below = true;
    if (below) by = y + tail;
    const r = Math.min(16, bh / 2);
    const tx = clamp(x, bx + r + 6, bx + bw - r - 6);
    const k = age < 0.28 ? Math.max(0.01, G.easeOutBack(clamp(age / 0.28, 0, 1))) : 1;
    ctx.globalAlpha *= clamp(age / 0.08, 0, 1);
    ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
    const fill = o.color || '#ffffff';
    // Schatten
    ctx.fillStyle = 'rgba(43,34,51,0.2)';
    G.roundRect(ctx, bx + 2, by + 5, bw, bh, r); ctx.fill();
    // Schwanz-Pfad
    const baseY = below ? by : by + bh;
    const inset = below ? 2.5 : -2.5;
    const mx = lerp(tx, x, 0.5), my = lerp(baseY, y, 0.5);
    const tailPath = (closed) => {
      ctx.beginPath();
      ctx.moveTo(tx - 9, baseY + (closed ? inset : 0));
      ctx.quadraticCurveTo(mx - 3, my, x, y);
      ctx.quadraticCurveTo(mx + 5, my, tx + 9, baseY + (closed ? inset : 0));
      if (closed) ctx.closePath();
    };
    tailPath(true); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    G.roundRect(ctx, bx, by, bw, bh, r); ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
    // Glanz
    ctx.save(); G.roundRect(ctx, bx, by, bw, bh, r); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; G.roundRect(ctx, bx + 6, by + 4, Math.min(40, bw * 0.3), 4, 2); ctx.fill();
    ctx.restore();
    tailPath(true); ctx.fillStyle = fill; ctx.fill();
    tailPath(false); ctx.lineWidth = 3; ctx.stroke();
    // Text
    ctx.fillStyle = o.textColor || C.ink;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < wr.lines.length; i++) ctx.fillText(wr.lines[i], bx + bw / 2, by + padY + lh * (i + 0.5) + 1);
    ctx.restore();
  };
  function popScale(age, dur) { return age < dur ? Math.max(0.01, G.easeOutBack(clamp(age / dur, 0, 1))) : 1; }
  FX.exclaim = function (ctx, x, y, age) {
    age = age == null ? 10 : +age;
    if (age < 0) return;
    ctx.save();
    ctx.lineJoin = 'round';
    const k = popScale(age, 0.25) * (1 + 0.05 * Math.sin(age * 9));
    const wob = Math.sin(age * 22) * Math.exp(-age * 5) * 0.35;
    ctx.translate(x, y); ctx.rotate(wob); ctx.scale(k, k);
    starPath(ctx, 0, -2, 30, 19, 11, age * 0.4); fs(ctx, '#ffd84d', 3);
    starPath(ctx, 0, -2, 22, 15, 11, age * 0.4 + 0.2); ctx.fillStyle = '#ffe98a'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6.5, -22); ctx.quadraticCurveTo(0, -26, 6.5, -22); ctx.lineTo(3.5, 4); ctx.lineTo(-3.5, 4); ctx.closePath();
    fs(ctx, C.bad, 3);
    circle(ctx, 0, 12, 5, C.bad, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-3.5, -20, 2.2, 10);
    ctx.restore();
  };
  FX.question = function (ctx, x, y, age) {
    age = age == null ? 10 : +age;
    if (age < 0) return;
    ctx.save();
    const k = popScale(age, 0.25);
    ctx.translate(x, y); ctx.rotate(Math.sin(age * 3) * 0.12); ctx.scale(k, k);
    ctx.font = font(46, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9; ctx.strokeStyle = '#ffffff'; ctx.strokeText('?', 0, 0);
    ctx.lineWidth = 4.5; ctx.strokeStyle = OL; ctx.strokeText('?', 0, 0);
    ctx.fillStyle = '#8a6bff'; ctx.fillText('?', 0, 0);
    ctx.restore();
  };
  FX.zzz = function (ctx, x, y, t) {
    t = +t || 0;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.55 + i / 3) % 1;
      const sz = 10 + ph * 12;
      ctx.globalAlpha = Math.sin(ph * PI);
      ctx.font = font(sz, 900);
      const zx = x + ph * 22 + Math.sin(ph * 7 + i) * 4, zy = y - ph * 42;
      ctx.lineWidth = sz * 0.28; ctx.strokeStyle = OL; ctx.strokeText('Z', zx, zy);
      ctx.fillStyle = '#bcd7ff'; ctx.fillText('Z', zx, zy);
    }
    ctx.restore();
  };
  FX.motionLines = function (ctx, x, y, dir, t) {
    t = +t || 0; dir = dir < 0 ? -1 : 1;
    ctx.save();
    ctx.lineCap = 'round'; ctx.strokeStyle = OL;
    for (let i = 0; i < 3; i++) {
      const ph = (t * 3 + i * 0.37) % 1;
      const len = 14 + (i === 1 ? 10 : 0);
      const ox = x - dir * (14 + ph * 16), oy = y - 14 + i * 14;
      ctx.globalAlpha = 0.65 * (1 - ph);
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox - dir * len, oy); ctx.stroke();
    }
    ctx.restore();
  };

  // ------------------------------------------------------------------ Partikel (Pool)
  const KINDS = { confetti: 0, puff: 1, hearts: 2, notes: 3, stink: 4, sparkle: 5, tears: 6, dust: 7 };
  const COUNTS = [28, 9, 6, 4, 5, 10, 8, 7];
  const CONF_COL = ['#ff4f7b', '#ffd84d', '#3cc47c', '#3b82f6', '#b48ac7', '#ff8a3c', '#7fd1ae'];
  const POOL = 420;
  const P = [];
  for (let i = 0; i < POOL; i++) P.push({ on: false, k: 0, l: 0, x: 0, y: 0, vx: 0, vy: 0, a: 0, m: 1, r: 0, vr: 0, s: 1, c: '#fff', p: 0 });
  let cursor = 0, liveCount = 0;
  function grab() {
    for (let n = 0; n < POOL; n++) {
      const i = (cursor + n) % POOL;
      if (!P[i].on) { cursor = (i + 1) % POOL; return P[i]; }
    }
    const q = P[cursor]; cursor = (cursor + 1) % POOL; return q;
  }
  const R = G.rand;
  FX.spawn = function (kind, x, y, layer) {
    const k = KINDS[kind];
    if (k == null) return;
    const l = layer === 'screen' ? 1 : 0;
    const n = COUNTS[k];
    for (let i = 0; i < n; i++) {
      const q = grab();
      q.on = true; q.k = k; q.l = l; q.x = x; q.y = y; q.a = 0; q.r = 0; q.vr = 0; q.p = Math.random() * TAU;
      switch (k) {
        case 0: q.vx = R(-170, 170); q.vy = R(-340, -140); q.m = R(1.4, 2.2); q.s = R(7, 11); q.c = CONF_COL[i % CONF_COL.length]; q.vr = R(-12, 12); q.r = R(0, TAU); break;
        case 1: { const a = i / n * TAU + R(-0.2, 0.2), v = R(40, 85); q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v * 0.6 - 12; q.m = R(0.45, 0.7); q.s = R(7, 12); q.c = i % 3 ? '#ffffff' : '#f3ebf8'; break; }
        case 2: q.x += R(-10, 10); q.vx = R(-40, 40); q.vy = R(-95, -55); q.m = R(1.2, 1.8); q.s = R(6, 10); q.c = i % 2 ? C.accent : '#ff8fb1'; break;
        case 3: q.x += R(-10, 10); q.vx = R(-35, 35); q.vy = R(-75, -45); q.m = R(1.3, 1.9); q.s = R(0.9, 1.3); q.c = ['#7b5cff', '#ff4f7b', '#2b9bd8'][i % 3]; q.vr = Math.random() < 0.5 ? 1 : 0; break;
        case 4: q.x += R(-16, 16); q.vx = R(-8, 8); q.vy = R(-38, -22); q.m = R(1.4, 2.0); q.s = R(1.0, 1.5); q.c = i % 2 ? '#8fcf5a' : '#6aa63f'; break;
        case 5: { const a = R(0, TAU), v = R(50, 150); q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v; q.m = R(0.55, 0.95); q.s = R(6, 11); q.c = ['#fff6b0', '#ffffff', '#ffd84d'][i % 3]; q.vr = R(-4, 4); break; }
        case 6: q.vx = R(-110, 110); q.vy = R(-170, -60); q.m = R(0.8, 1.1); q.s = R(3, 4.5); q.c = '#6ec6ff'; break;
        case 7: q.x += R(-12, 12); q.vx = R(-55, 55); q.vy = R(-30, -6); q.m = R(0.6, 1.0); q.s = R(3, 6.5); q.c = i % 2 ? '#d8c8b0' : '#c2b09a'; break;
      }
    }
  };
  FX.update = function (dt) {
    dt = clamp(+dt || 0, 0, 0.1);
    let live = 0;
    for (let i = 0; i < POOL; i++) {
      const q = P[i];
      if (!q.on) continue;
      q.a += dt;
      if (q.a >= q.m) { q.on = false; continue; }
      live++;
      switch (q.k) {
        case 0: q.vy += 560 * dt; q.vx *= 1 - 1.8 * dt; if (q.vy > 120) q.vy = 120; q.r += q.vr * dt; break;
        case 1: q.vx *= 1 - 4 * dt; q.vy *= 1 - 4 * dt; break;
        case 2: case 3: q.vy *= 1 - 0.6 * dt; q.x += Math.sin(q.a * 5 + q.p) * 20 * dt; break;
        case 4: q.x += Math.sin(q.a * 4 + q.p) * 12 * dt; break;
        case 5: q.vx *= 1 - 5 * dt; q.vy *= 1 - 5 * dt; q.r += q.vr * dt; break;
        case 6: q.vy += 520 * dt; break;
        case 7: q.vx *= 1 - 3 * dt; q.vy *= 1 - 2 * dt; break;
      }
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    liveCount = live;
  };
  FX.count = function () { return liveCount; };
  FX.clear = function () { for (let i = 0; i < POOL; i++) P[i].on = false; liveCount = 0; };
  FX.draw = function (ctx, layer) {
    const l = layer === 'screen' ? 1 : 0;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const baseA = ctx.globalAlpha;
    for (let i = 0; i < POOL; i++) {
      const q = P[i];
      if (!q.on || q.l !== l) continue;
      const u = q.a / q.m;
      switch (q.k) {
        case 0: { // Konfetti
          ctx.globalAlpha = baseA * (u > 0.8 ? (1 - u) * 5 : 1);
          const fl = Math.cos(q.a * 9 + q.p);
          const w = q.s, h = q.s * 0.55 * fl;
          const c = Math.cos(q.r), s = Math.sin(q.r);
          ctx.beginPath();
          ctx.moveTo(q.x + (-w * c - -h * s) / 2, q.y + (-w * s + -h * c) / 2);
          ctx.lineTo(q.x + (w * c - -h * s) / 2, q.y + (w * s + -h * c) / 2);
          ctx.lineTo(q.x + (w * c - h * s) / 2, q.y + (w * s + h * c) / 2);
          ctx.lineTo(q.x + (-w * c - h * s) / 2, q.y + (-w * s + h * c) / 2);
          ctx.closePath();
          ctx.fillStyle = fl > 0 ? q.c : dk(q.c, 0.2); ctx.fill();
          break;
        }
        case 1: { // Staubwolke
          ctx.globalAlpha = baseA * (1 - u);
          const r = q.s * (1 + u * 0.9);
          circle(ctx, q.x, q.y, r, q.c, 2);
          circle(ctx, q.x - r * 0.3, q.y - r * 0.3, r * 0.35, 'rgba(255,255,255,0.8)', 0);
          break;
        }
        case 2: { // Herzen
          ctx.globalAlpha = baseA * (u > 0.7 ? (1 - u) / 0.3 : 1);
          const s = q.s * Math.min(1, q.a * 8);
          heartPath(ctx, q.x, q.y, s); fs(ctx, q.c, 2);
          circle(ctx, q.x - s * 0.4, q.y - s * 0.35, s * 0.18, 'rgba(255,255,255,0.75)', 0);
          break;
        }
        case 3: { // Noten
          ctx.globalAlpha = baseA * (u > 0.7 ? (1 - u) / 0.3 : 1);
          const s = q.s * Math.min(1, q.a * 8);
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(Math.sin(q.a * 4 + q.p) * 0.25); ctx.scale(s, s);
          ctx.beginPath();
          if (q.vr) {
            ctx.moveTo(-1, 0); ctx.lineTo(-1, -14); ctx.lineTo(11, -17); ctx.lineTo(11, -3);
            ctx.lineWidth = 6; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = q.c; ctx.stroke();
            ell(ctx, -4, 0, 4.5, 3.4, q.c, 2, -0.4); ell(ctx, 8, -3, 4.5, 3.4, q.c, 2, -0.4);
          } else {
            ctx.moveTo(2, 0); ctx.lineTo(2, -16); ctx.quadraticCurveTo(4, -10, 10, -9);
            ctx.lineWidth = 6; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = q.c; ctx.stroke();
            ell(ctx, -1.5, 0, 4.8, 3.6, q.c, 2, -0.4);
          }
          ctx.restore();
          break;
        }
        case 4: { // Gestank
          ctx.globalAlpha = baseA * Math.min(1, Math.sin(u * PI) * 1.6);
          const L = 18 * q.s;
          ctx.beginPath();
          for (let j = 0; j <= 8; j++) {
            const yy = q.y - j / 8 * L, xx = q.x + Math.sin(j * 0.9 + q.a * 6 + q.p) * 3.5;
            if (j) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
          }
          ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(43,34,51,0.5)'; ctx.stroke();
          ctx.lineWidth = 3; ctx.strokeStyle = q.c; ctx.stroke();
          circle(ctx, q.x + Math.sin(q.p) * 5, q.y + 4, 5 + u * 9, rgba(q.c, 0.4), 1.5);
          break;
        }
        case 5: { // Glitzer
          ctx.globalAlpha = baseA * (1 - u);
          const s = q.s * (0.6 + 0.4 * Math.sin(q.a * 20 + q.p));
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r);
          sparklePath(ctx, 0, 0, s); fs(ctx, q.c, 1.4);
          ctx.restore();
          break;
        }
        case 6: { // Tränen
          ctx.globalAlpha = baseA * (u > 0.75 ? (1 - u) * 4 : 1);
          const r = q.s;
          ctx.beginPath();
          ctx.moveTo(q.x, q.y - r * 2.2);
          ctx.quadraticCurveTo(q.x + r * 1.1, q.y - r * 0.6, q.x + r, q.y);
          ctx.arc(q.x, q.y, r, 0, PI);
          ctx.quadraticCurveTo(q.x - r * 1.1, q.y - r * 0.6, q.x, q.y - r * 2.2);
          ctx.closePath();
          fs(ctx, q.c, 1.6);
          circle(ctx, q.x - r * 0.35, q.y - r * 0.2, r * 0.3, 'rgba(255,255,255,0.8)', 0);
          break;
        }
        case 7: { // Staub
          ctx.globalAlpha = baseA * (1 - u) * 0.85;
          circle(ctx, q.x, q.y, q.s * (1 + u * 0.6), q.c, 0);
          break;
        }
      }
    }
    ctx.restore();
  };

  // ================================================================== G.ui
  const UI = G.ui;
  function shadeOf(c, t) { return HEX.test(c) ? dk(c, t) : 'rgba(43,34,51,0.35)'; }
  function lightOf(c, t) { return HEX.test(c) ? lt(c, t) : 'rgba(255,255,255,0.3)'; }

  UI.panel = function (ctx, x, y, w, h, o) {
    o = o || NO;
    const fill = o.fill || C.cream, r = o.r == null ? 18 : o.r, lip = o.lip == null ? 6 : o.lip;
    const lw = o.lw == null ? 3 : o.lw;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OL; ctx.lineWidth = lw;
    if (o.shadow !== false) { G.roundRect(ctx, x + 3, y + 6, w, h, r); ctx.fillStyle = 'rgba(43,34,51,0.18)'; ctx.fill(); }
    if (lip > 0) { G.roundRect(ctx, x, y, w, h, r); ctx.fillStyle = shadeOf(fill, 0.28); ctx.fill(); if (lw) ctx.stroke(); }
    G.roundRect(ctx, x, y, w, h - lip, r); ctx.fillStyle = fill; ctx.fill();
    if (lw) ctx.stroke();
    if (w > 12 && h - lip > 12) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, Math.min(h - lip, r * 1.6 + 6)); ctx.clip();
    G.roundRect(ctx, x + 4.5, y + 4.5, w - 9, h - lip - 9, Math.max(1, r - 4.5));
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.restore();
    }
    ctx.restore();
  };

  UI.text = function (ctx, str, x, y, o) {
    o = o || NO;
    str = String(str);
    let size = o.size || 18;
    const weight = o.weight || 800;
    ctx.save();
    ctx.font = font(size, weight);
    if (o.maxW) {
      const w = ctx.measureText(str).width;
      if (w > o.maxW) { size = Math.max(6, size * o.maxW / w); ctx.font = font(size, weight); }
    }
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.baseline || 'alphabetic';
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (o.outline) {
      ctx.lineJoin = 'round'; ctx.miterLimit = 2;
      ctx.lineWidth = o.outlineW || Math.max(2, size * 0.24);
      ctx.strokeStyle = o.outline; ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || C.ink;
    ctx.fillText(str, x, y);
    ctx.restore();
  };

  UI.button = function (ctx, x, y, w, h, label, o) {
    o = o || NO;
    const dis = !!o.disabled;
    const fill = dis ? '#bdb5c8' : (o.fill || C.accent);
    const pressed = !!o.pressed && !dis;
    const lip = pressed ? 2 : 7, dy = pressed ? 5 : 0;
    const r = o.r == null ? Math.min(h * 0.4, 22) : o.r;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!pressed) { G.roundRect(ctx, x + 2, y + 7, w, h - 4, r); ctx.fillStyle = 'rgba(43,34,51,0.2)'; ctx.fill(); }
    G.roundRect(ctx, x, y + dy, w, h - dy, r); ctx.fillStyle = shadeOf(fill, 0.32); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    const bh = h - lip - dy;
    G.roundRect(ctx, x, y + dy, w, bh, r); ctx.fillStyle = fill; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = lightOf(fill, 0.2); ctx.fillRect(x, y + dy, w, bh * 0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    G.roundRect(ctx, x + Math.min(12, r * 0.6), y + dy + 5, Math.min(w * 0.32, 56), 5, 2.5); ctx.fill();
    circle(ctx, x + Math.min(12, r * 0.6) + Math.min(w * 0.32, 56) + 7, y + dy + 7.5, 2.5, 'rgba(255,255,255,0.45)', 0);
    ctx.restore();
    G.roundRect(ctx, x, y + dy, w, bh, r); ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    // Inhalt
    const size = o.size || clamp(Math.round(bh * 0.42), 12, 30);
    const cy = y + dy + bh / 2 + 1;
    const txtCol = o.color || (dis ? '#f4f1f8' : '#ffffff');
    const outCol = dis ? '#9890a6' : shadeOf(fill, 0.5);
    const isz = Math.min(bh * 0.6, size * 1.35);
    label = label == null ? '' : String(label);
    ctx.font = font(size, 900);
    let tw = label ? ctx.measureText(label).width : 0;
    const maxTw = w - 20 - (o.icon ? isz + 8 : 0);
    let fsz = size;
    if (tw > maxTw && tw > 0) { fsz = Math.max(9, size * maxTw / tw); ctx.font = font(fsz, 900); tw = ctx.measureText(label).width; }
    const total = (o.icon ? isz + (label ? 8 : 0) : 0) + tw;
    let cx = x + w / 2 - total / 2;
    if (o.icon) { UI.icon(ctx, o.icon, cx + isz / 2, cy, isz, txtCol); cx += isz + 8; }
    if (label) {
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.5, fsz * 0.26); ctx.strokeStyle = outCol;
      ctx.strokeText(label, cx, cy);
      ctx.fillStyle = txtCol; ctx.fillText(label, cx, cy);
    }
    ctx.restore();
  };

  UI.bar = function (ctx, x, y, w, h, v, o) {
    o = o || NO;
    v = clamp(+v || 0, 0, 1);
    const fill = o.fill || C.good, bg = o.bg || '#4a3f57';
    const r = o.r == null ? h / 2 : o.r, pad = Math.max(2, Math.min(4, h * 0.16));
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    G.roundRect(ctx, x, y, w, h, r); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
    const iw = w - pad * 2, ih = h - pad * 2, ir = Math.max(0, r - pad);
    ctx.save();
    G.roundRect(ctx, x + pad, y + pad, iw, ih, ir); ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, y, w, ih * 0.35 + pad);
    if (v > 0) {
      const fw = Math.max(ih, iw * v);
      G.roundRect(ctx, x + pad, y + pad, fw, ih, ir); ctx.fillStyle = fill; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = shadeOf(fill, 0.15); ctx.fillRect(x, y + pad + ih * 0.62, w, ih);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      const off = ((+o.t || 0) * 24) % 16;
      for (let xx = x - 16 + off; xx < x + pad + fw; xx += 16) { poly(ctx, [xx, y + h, xx + 7, y + h, xx + 7 + h, y, xx + h, y]); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; G.roundRect(ctx, x + pad + 4, y + pad + 2, Math.max(0, fw - 8), Math.max(2, ih * 0.22), 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    if (o.marker != null && o.marker > 0) {
      const mx = x + pad + iw * clamp(o.marker, 0, 1);
      line(ctx, mx, y - 4, mx, y + h + 3, OL, 4);
      line(ctx, mx, y - 2, mx, y + h + 1, '#ffffff', 1.6);
      poly(ctx, [mx, y - 4, mx + 12, y - 9, mx, y - 14]); fs(ctx, C.warn, 2.2);
      line(ctx, mx, y - 15, mx, y - 3, OL, 2.2);
    }
    if (o.label) UI.text(ctx, o.label, x + w / 2, y + h / 2 + 1, { size: o.labelSize || Math.max(10, Math.round(h * 0.6)), weight: 900, color: '#ffffff', align: 'center', baseline: 'middle', outline: OL, maxW: w - 16 });
    ctx.restore();
  };

  UI.clock = function (ctx, cx, cy, r, minutes) {
    minutes = +minutes || 0;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    circle(ctx, cx + 2, cy + 4, r, 'rgba(43,34,51,0.2)', 0);
    circle(ctx, cx, cy, r, '#ff8a5c', Math.max(2.5, r * 0.09));
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
    ctx.fillStyle = '#e56d42'; ctx.fillRect(cx - r, cy + r * 0.3, r * 2, r);
    ctx.restore();
    circle(ctx, cx, cy, r, null, Math.max(2.5, r * 0.09));
    circle(ctx, cx, cy, r * 0.8, C.cream, Math.max(2, r * 0.07));
    // Ticks
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, big = i % 3 === 0;
      const r0 = r * (big ? 0.58 : 0.66), r1 = r * 0.73;
      line(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, big ? OL : C.inkSoft, Math.max(1.2, r * (big ? 0.07 : 0.04)));
    }
    const total = 18 * 60 + minutes;
    const ha = ((total / 60) % 12) / 12 * TAU - PI / 2;
    const ma = (total % 60) / 60 * TAU - PI / 2;
    const hw = Math.max(2.5, r * 0.11);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * r * 0.42, cy + Math.sin(ha) * r * 0.42);
    ctx.lineWidth = hw + 2.5; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = hw; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * r * 0.62, cy + Math.sin(ma) * r * 0.62);
    ctx.lineWidth = hw * 0.7 + 2; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = hw * 0.7; ctx.strokeStyle = C.accent; ctx.stroke();
    circle(ctx, cx, cy, Math.max(2.5, r * 0.1), C.warn, 1.6);
    // Glanz
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, PI * 1.15, PI * 1.45);
    ctx.lineWidth = Math.max(1.5, r * 0.06); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    ctx.restore();
  };

  UI.coin = function (ctx, cx, cy, r) {
    ctx.save();
    ctx.lineJoin = 'round';
    const lw = Math.max(2, r * 0.15);
    circle(ctx, cx, cy + r * 0.12, r, '#d98f16', lw);
    circle(ctx, cx, cy, r, '#ffc93c', lw);
    circle(ctx, cx, cy, r * 0.72, null, 0); ctx.lineWidth = Math.max(1, r * 0.1); ctx.strokeStyle = '#eaa521'; ctx.stroke();
    heartPath(ctx, cx, cy + r * 0.05, r * 0.42); fs(ctx, C.accent, Math.max(1.2, r * 0.09));
    circle(ctx, cx - r * 0.15, cy - r * 0.1, r * 0.08, 'rgba(255,255,255,0.8)', 0);
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, PI * 1.1, PI * 1.45);
    ctx.lineWidth = Math.max(1.2, r * 0.12); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke();
    ctx.restore();
  };

  UI.icon = function (ctx, name, cx, cy, size, color) {
    const col = color || '#ffffff';
    ctx.save();
    ctx.translate(cx, cy);
    const k = size / 40;
    ctx.scale(k, k);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const lw = clamp(2.6 / k, 2.6, 5);
    const thick = (draw, w) => { draw(); ctx.lineWidth = w + lw * 2; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); };
    const speaker = () => { poly(ctx, [-16, -6, -8, -6, 2, -15, 2, 15, -8, 6, -16, 6]); fs(ctx, col, lw); };
    switch (name) {
      case 'play':
        ctx.beginPath(); ctx.moveTo(-10, -15); ctx.lineTo(15, 0); ctx.lineTo(-10, 15); ctx.closePath(); fs(ctx, col, lw);
        break;
      case 'pause':
        box(ctx, -12, -15, 9, 30, 3, col, { lw: lw }); box(ctx, 3, -15, 9, 30, 3, col, { lw: lw });
        break;
      case 'sound':
        speaker();
        thick(() => { ctx.beginPath(); ctx.arc(2, 0, 9, -0.8, 0.8); }, 3.5);
        thick(() => { ctx.beginPath(); ctx.arc(2, 0, 16, -0.8, 0.8); }, 3.5);
        break;
      case 'mute':
        speaker();
        thick(() => { ctx.beginPath(); ctx.moveTo(8, -7); ctx.lineTo(18, 7); ctx.moveTo(18, -7); ctx.lineTo(8, 7); }, 4);
        break;
      case 'shop':
        thick(() => { ctx.beginPath(); ctx.arc(0, -8, 7, PI, 0); }, 3.5);
        poly(ctx, [-14, -7, 14, -7, 16, 16, -16, 16]); fs(ctx, col, lw);
        heartPath(ctx, 0, 4, 6); fs(ctx, C.accent, 1.8);
        break;
      case 'album':
        box(ctx, -14, -16, 28, 32, 3, col, { lw: lw });
        box(ctx, -14, -16, 7, 32, 2, lightOf(C.accent, 0.1), { lw: lw });
        starPath(ctx, 3, 0, 8, 3.8, 5); fs(ctx, C.warn, 1.8);
        break;
      case 'back':
        poly(ctx, [-16, 0, -2, -14, -2, -6, 15, -6, 15, 6, -2, 6, -2, 14]); fs(ctx, col, lw);
        break;
      case 'lock':
        thick(() => { ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-8, -8); ctx.arc(0, -8, 8, PI, 0); ctx.lineTo(8, -2); }, 4);
        box(ctx, -14, -3, 28, 20, 4, col, { lw: lw });
        circle(ctx, 0, 5, 3, OL, 0); box(ctx, -1.5, 5, 3, 7, 1, OL, { lw: 0 });
        break;
      case 'home':
        poly(ctx, [-16, 0, 0, -15, 16, 0, 12, 0, 12, 15, -12, 15, -12, 0]); fs(ctx, col, lw);
        box(ctx, -4, 4, 8, 11, 2, C.accent, { lw: 1.8 });
        break;
      case 'heart':
        heartPath(ctx, 0, 0, 16); fs(ctx, col, lw);
        break;
      case 'star':
        starPath(ctx, 0, 1, 17, 8, 5); fs(ctx, col, lw);
        break;
      default:
        circle(ctx, 0, 0, 12, col, lw);
    }
    ctx.restore();
  };
})();
