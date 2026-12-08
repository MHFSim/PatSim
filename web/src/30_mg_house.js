// 30_mg_house.js – Agent MG-HAUS: 10 Haushalts-Minispiele (who:'michaela') für „Gleich, Schatz!“
// Klassisches Script, alles hängt an G. Jedes Spiel zeichnet nur innerhalb von api.rect.
(function () {
  'use strict';
  const C = G.COLORS, OL = C.outline, TAU = Math.PI * 2;
  const clamp = G.clamp, lerp = G.lerp, rnd = G.rand;
  const dark = (c, t) => G.mixColor(c, '#2b2233', t);
  const light = (c, t) => G.mixColor(c, '#ffffff', t);
  const hasArt = name => !!(G.art && typeof G.art[name] === 'function');

  // ───────────────────────── Zeichen-Helfer ─────────────────────────
  function stroke(ctx, lw, col) { ctx.lineWidth = lw; ctx.strokeStyle = col || OL; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  function paint(ctx, fill, lw, col) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (lw !== 0) stroke(ctx, lw == null ? 3 : lw, col); }
  function rr(ctx, x, y, w, h, r, fill, lw, col) { G.roundRect(ctx, x, y, w, h, r); paint(ctx, fill, lw, col); }
  function circ(ctx, x, y, r, fill, lw, col) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); paint(ctx, fill, lw, col); }
  function ell(ctx, x, y, rx, ry, rot, fill, lw, col) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); paint(ctx, fill, lw, col); }
  function seg(ctx, x1, y1, x2, y2, col, lw) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); stroke(ctx, lw || 3, col); }
  function shadow(ctx, x, y, rx, ry, a) { ell(ctx, x, y, rx, ry, 0, 'rgba(43,34,51,' + (a == null ? 0.2 : a) + ')', 0); }
  function gloss(ctx, x, y, rx, ry, rot, a) { ell(ctx, x, y, rx, ry, rot, 'rgba(255,255,255,' + (a == null ? 0.55 : a) + ')', 0); }
  function text(ctx, s, x, y, o) {
    o = o || {};
    const size = Math.max(1, o.size || 20);
    ctx.save();
    ctx.font = (o.weight || 800) + ' ' + size + 'px ' + G.FONT;
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.baseline || 'middle';
    if (o.rot) { ctx.translate(x, y); ctx.rotate(o.rot); x = 0; y = 0; }
    if (o.outline) { ctx.lineWidth = o.olw || Math.max(3, size * 0.24); ctx.strokeStyle = o.outline; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y, o.maxW); }
    ctx.fillStyle = o.color || OL; ctx.fillText(s, x, y, o.maxW);
    ctx.restore();
  }
  function star4(ctx, x, y, r, rot, fill) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.3 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  }
  function heart(ctx, x, y, s, col, lw) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.45, y - s * 0.1, x - s * 0.7, y - s * 1.15, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.15, x + s * 1.45, y - s * 0.1, x, y + s * 0.9);
    paint(ctx, col, lw == null ? 2 : lw);
  }
  function checkMark(ctx, x, y, s) {
    circ(ctx, x, y, s, C.good, 3);
    ctx.beginPath(); ctx.moveTo(x - s * 0.45, y + s * 0.02); ctx.lineTo(x - s * 0.12, y + s * 0.36); ctx.lineTo(x + s * 0.48, y - s * 0.32);
    stroke(ctx, s * 0.24, '#ffffff');
  }
  function crossMark(ctx, x, y, s) {
    circ(ctx, x, y, s, C.bad, 3);
    seg(ctx, x - s * 0.36, y - s * 0.36, x + s * 0.36, y + s * 0.36, '#ffffff', s * 0.24);
    seg(ctx, x + s * 0.36, y - s * 0.36, x - s * 0.36, y + s * 0.36, '#ffffff', s * 0.24);
  }
  // Comic-Sprechblase; (tx,ty) = Spitze (oben/unten/links/rechts automatisch)
  function bubble(ctx, x, y, w, h, tx, ty, o) {
    o = o || {};
    const fill = o.fill || '#ffffff', r = Math.min(18, h / 2);
    ctx.save();
    if (o.scale != null && o.scale !== 1) { ctx.translate(tx, ty); ctx.scale(o.scale, o.scale); ctx.translate(-tx, -ty); }
    let b1, b2, inn;
    if (ty > y + h) { const bx = clamp(tx, x + r + 10, x + w - r - 10); b1 = [bx - 10, y + h]; b2 = [bx + 10, y + h]; inn = [0, -3.5]; }
    else if (ty < y) { const bx = clamp(tx, x + r + 10, x + w - r - 10); b1 = [bx - 10, y]; b2 = [bx + 10, y]; inn = [0, 3.5]; }
    else if (tx < x) { const by = clamp(ty, y + r, y + h - r); b1 = [x, by - 9]; b2 = [x, by + 9]; inn = [3.5, 0]; }
    else { const by = clamp(ty, y + r, y + h - r); b1 = [x + w, by - 9]; b2 = [x + w, by + 9]; inn = [-3.5, 0]; }
    G.roundRect(ctx, x, y, w, h, r); paint(ctx, fill, 3);
    ctx.beginPath(); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(tx, ty); ctx.lineTo(b2[0], b2[1]); paint(ctx, fill, 3);
    ctx.beginPath(); ctx.moveTo(b1[0] + inn[0], b1[1] + inn[1]); ctx.lineTo(lerp(b1[0], tx, 0.3) + inn[0], lerp(b1[1], ty, 0.3) + inn[1]); ctx.lineTo(lerp(b2[0], tx, 0.3) + inn[0], lerp(b2[1], ty, 0.3) + inn[1]); ctx.lineTo(b2[0] + inn[0], b2[1] + inn[1]); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (o.text) {
      const lines = o.text.split('\n'), size = o.size || 16;
      lines.forEach((l, i) => text(ctx, l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.15, { size, weight: o.weight || 800, color: o.color || OL, maxW: w - 16 }));
    }
    ctx.restore();
  }
  // Zeigehand (Fingerspitze bei x,y)
  function hand(ctx, x, y, s, press) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35);
    const k = s * (press ? 0.88 : 1); ctx.scale(k, k);
    if (press) { ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); stroke(ctx, 3, 'rgba(255,255,255,0.8)'); }
    rr(ctx, -9, -2, 18, 46, 9, '#ffffff', 3);
    rr(ctx, -14, 28, 50, 44, 16, '#ffffff', 3);
    seg(ctx, 9, 30, 9, 40, OL, 2.5); seg(ctx, 22, 31, 22, 42, OL, 2.5);
    ell(ctx, -14, 50, 9, 14, -0.4, '#ffffff', 3);
    rr(ctx, -10, 67, 44, 14, 5, C.accent, 3);
    ctx.restore();
  }
  // Hintergründe
  function planks(ctx, x, y, w, h, c1, c2, ph) {
    ph = ph || 30;
    ctx.fillStyle = c1; ctx.fillRect(x, y, w, h);
    ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = c2;
    let row = 0;
    for (let yy = y; yy < y + h; yy += ph, row++) {
      ctx.fillStyle = row % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)'; ctx.fillRect(x, yy, w, ph);
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
      const off = (row * 97) % 140;
      for (let xx = x - off; xx < x + w; xx += 140) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + ph); ctx.stroke(); }
    }
    ctx.restore();
  }
  function tiles(ctx, x, y, w, h, s, c1, c2, grout) {
    ctx.fillStyle = grout; ctx.fillRect(x, y, w, h);
    let r = 0;
    for (let yy = y; yy < y + h; yy += s, r++) {
      let c = 0;
      for (let xx = x; xx < x + w; xx += s, c++) {
        ctx.fillStyle = (r + c) % 2 ? c1 : c2;
        G.roundRect(ctx, xx + 1.5, yy + 1.5, s - 3, s - 3, 4); ctx.fill();
      }
    }
  }
  function stripes(ctx, x, y, w, h, col, sw, gap) {
    ctx.fillStyle = col;
    for (let xx = x + gap / 2; xx < x + w; xx += sw + gap) ctx.fillRect(xx, y, sw, h);
  }
  function vignette(ctx, R, a) {
    const g = ctx.createRadialGradient(R.x + R.w / 2, R.y + R.h / 2, R.h * 0.3, R.x + R.w / 2, R.y + R.h / 2, R.h * 0.75);
    g.addColorStop(0, 'rgba(43,34,51,0)'); g.addColorStop(1, 'rgba(43,34,51,' + (a || 0.22) + ')');
    ctx.fillStyle = g; ctx.fillRect(R.x, R.y, R.w, R.h);
  }
  function baseboard(ctx, x, y, w, col) {
    ctx.fillStyle = col || '#fff6e8'; ctx.fillRect(x, y - 12, w, 12);
    seg(ctx, x, y - 12, x + w, y - 12, OL, 2.5); seg(ctx, x, y, x + w, y, OL, 3);
  }

  // ───────────────────────── Partikel ─────────────────────────
  function makeFx() {
    const P = [];
    const add = p => { p.life = 0; P.push(p); if (P.length > 180) P.shift(); };
    return {
      P,
      spark(x, y, n, cols) { cols = cols || ['#fff3a0', '#ffffff', '#ffd84d']; for (let i = 0; i < (n || 8); i++) { const a = rnd(0, TAU), sp = rnd(70, 230); add({ k: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 4, max: rnd(0.35, 0.7), s: rnd(6, 12), rot: rnd(0, TAU), vr: rnd(-6, 6), col: G.pick(cols) }); } },
      puff(x, y, n, col) { for (let i = 0; i < (n || 6); i++) add({ k: 'puff', x: x + rnd(-10, 10), y: y + rnd(-6, 6), vx: rnd(-60, 60), vy: rnd(-50, -5), drag: 3, max: rnd(0.4, 0.7), s: rnd(7, 14), col: col || '#ffffff' }); },
      hearts(x, y, n) { for (let i = 0; i < (n || 3); i++) add({ k: 'heart', x: x + rnd(-24, 24), y: y + rnd(-6, 6), vx: rnd(-20, 20), vy: rnd(-100, -55), max: rnd(0.8, 1.2), s: rnd(8, 13), col: C.accent }); },
      drops(x, y, n, col) { for (let i = 0; i < (n || 6); i++) add({ k: 'drop', x, y, vx: rnd(-120, 120), vy: rnd(-260, -120), g: 800, max: rnd(0.4, 0.7), s: rnd(3, 6), col: col || '#9fd8ff' }); },
      word(x, y, str, col, size) { add({ k: 'word', x, y, vx: 0, vy: -60, drag: 1.6, max: 0.95, str, col: col || '#ffffff', s: size || 24 }); },
      check(x, y, s) { add({ k: 'check', x, y, vx: 0, vy: -24, max: 0.75, s: s || 24 }); },
      cross(x, y, s) { add({ k: 'cross', x, y, vx: 0, vy: -10, max: 0.6, s: s || 22 }); },
      ring(x, y, col, r) { add({ k: 'ring', x, y, vx: 0, vy: 0, max: 0.45, s: r || 30, col: col || '#ffffff' }); },
      zzz(x, y) { add({ k: 'word', x, y, vx: 18, vy: -40, max: 1.2, str: 'z', col: '#ffffff', s: rnd(18, 26) }); },
      update(dt) {
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i]; p.life += dt;
          if (p.life >= p.max) { P.splice(i, 1); continue; }
          if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
          if (p.g) p.vy += p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.vr) p.rot += p.vr * dt;
        }
      },
      draw(ctx) {
        ctx.save();
        for (const p of P) {
          const u = p.life / p.max;
          ctx.globalAlpha = clamp((1 - u) * 1.6, 0, 1);
          switch (p.k) {
            case 'spark': star4(ctx, p.x, p.y, p.s * (1 - u * 0.5), p.rot, p.col); break;
            case 'puff': circ(ctx, p.x, p.y, p.s * (0.6 + u), p.col, 2, 'rgba(43,34,51,0.35)'); break;
            case 'heart': heart(ctx, p.x + Math.sin(p.life * 8) * 5, p.y, p.s, p.col); break;
            case 'drop': ell(ctx, p.x, p.y, p.s * 0.7, p.s, Math.atan2(p.vy, p.vx) + Math.PI / 2, p.col, 1.5); break;
            case 'word': { const sc = u < 0.18 ? Math.max(0.05, G.easeOutBack(u / 0.18)) : 1; text(ctx, p.str, p.x, p.y, { size: p.s * sc, color: p.col, outline: OL, weight: 900 }); break; }
            case 'check': checkMark(ctx, p.x, p.y, p.s * Math.max(0.05, G.easeOutBack(Math.min(1, u / 0.2)))); break;
            case 'cross': crossMark(ctx, p.x + Math.sin(p.life * 50) * 3 * (1 - u), p.y, p.s * Math.max(0.05, G.easeOutBack(Math.min(1, u / 0.2)))); break;
            case 'ring': ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (0.4 + u * 1.3), 0, TAU); stroke(ctx, 6 * (1 - u) + 0.5, p.col); break;
          }
        }
        ctx.restore();
      }
    };
  }
  // gedämpfte Feder für Wackeln/Squash
  function spring(k, d) {
    return {
      x: 0, v: 0, k: k || 240, d: d || 13,
      kick(a) { this.v += a; },
      update(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * this.x - this.d * this.v) * h; this.x += this.v * h; } }
    };
  }
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const inBox = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  function mkSfx(api) { return n => { try { if (api.sfx) api.sfx(n); } catch (e) { /* egal */ } }; }

  // ───────────────────────── Figuren-Nahaufnahmen (eigene, für Lider etc.) ─────────────────────────
  function drawPatrickHead(ctx, x, y, r, o) {
    o = o || {};
    const lid = clamp(o.lid || 0, 0, 1), lw = Math.max(2.5, r * 0.045);
    const look = o.look || { x: 0, y: 0 };
    ctx.save(); ctx.translate(x, y); ctx.rotate(o.tilt || 0);
    // Haare hinten (mittellang, über die Ohren)
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, r * 0.42);
    ctx.bezierCurveTo(-r * 1.2, -r * 0.55, -r * 0.65, -r * 1.2, 0, -r * 1.12);
    ctx.bezierCurveTo(r * 0.65, -r * 1.2, r * 1.2, -r * 0.55, r * 0.96, r * 0.42);
    ctx.quadraticCurveTo(r * 0.8, r * 0.55, r * 0.66, r * 0.3);
    ctx.lineTo(-r * 0.66, r * 0.3);
    ctx.quadraticCurveTo(-r * 0.8, r * 0.55, -r * 0.96, r * 0.42);
    paint(ctx, C.hairDark, lw);
    // Gesicht
    ell(ctx, 0, r * 0.06, r * 0.84, r * 0.9, 0, C.skin, lw);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.84, r * 0.9, 0, 0, TAU); ctx.clip();
    ctx.globalAlpha = 0.55; ell(ctx, r * 0.78, r * 0.25, r * 0.32, r * 0.95, -0.15, C.skinShade, 0); ctx.globalAlpha = 1;
    ctx.restore();
    ell(ctx, 0, r * 0.06, r * 0.84, r * 0.9, 0, null, lw);
    // Bäckchen
    ell(ctx, -r * 0.5, r * 0.36, r * 0.15, r * 0.09, 0, 'rgba(242,154,143,0.55)', 0);
    ell(ctx, r * 0.5, r * 0.36, r * 0.15, r * 0.09, 0, 'rgba(242,154,143,0.55)', 0);
    // Augen
    const ery = r * 0.21 * (o.eyeScale || 1), erx = r * 0.17 * (o.eyeScale || 1);
    for (const sx of [-1, 1]) {
      const ex = sx * r * 0.33, ey = r * 0.03;
      ell(ctx, ex, ey, erx, ery, 0, '#ffffff', 0);
      ctx.save(); ctx.beginPath(); ctx.ellipse(ex, ey, erx, ery, 0, 0, TAU); ctx.clip();
      const px = ex + look.x * erx * 0.45, py = ey + look.y * ery * 0.4 + lid * ery * 0.35;
      circ(ctx, px, py, r * 0.1 * (o.pupil || 1), C.pupil, 0);
      circ(ctx, px - r * 0.035, py - r * 0.04, r * 0.035, '#ffffff', 0);
      if (lid > 0.01) {
        const ly = ey - ery + lid * ery * 2;
        ctx.fillStyle = C.skin; ctx.fillRect(ex - erx - 2, ey - ery - 2, erx * 2 + 4, ly - (ey - ery) + 2);
        ctx.fillStyle = 'rgba(227,165,130,0.6)'; ctx.fillRect(ex - erx - 2, ly - ery * 0.25, erx * 2 + 4, ery * 0.25);
        ctx.beginPath(); ctx.moveTo(ex - erx - 2, ly - 1); ctx.quadraticCurveTo(ex, ly + ery * 0.25, ex + erx + 2, ly - 1);
        stroke(ctx, lw * 1.2);
      }
      ctx.restore();
      ell(ctx, ex, ey, erx, ery, 0, null, lw);
      if (lid > 0.6) for (let i = -1; i <= 1; i++) { const lx = ex + i * erx * 0.55, ly = ey - ery + lid * ery * 2 + 1; seg(ctx, lx, ly, lx + i * 2, ly + r * 0.06, OL, lw * 0.6); }
      // Augenbraue
      const by = ey - ery - r * 0.12 + lid * r * 0.06, droop = (o.brow != null ? o.brow : lid * 0.6) * r * 0.08;
      ctx.beginPath(); ctx.moveTo(ex - sx * erx * 1.0, by - droop * 0.2); ctx.quadraticCurveTo(ex, by - r * 0.06, ex + sx * erx * 1.1, by + droop);
      stroke(ctx, lw * 1.6, C.hairDark);
    }
    // Nase
    ctx.beginPath(); ctx.moveTo(-r * 0.05, r * 0.24); ctx.quadraticCurveTo(r * 0.08, r * 0.3, -r * 0.02, r * 0.34); stroke(ctx, lw * 0.8, C.skinShade);
    // Mund
    const my = r * 0.55, m = o.mouth || 'smile';
    if (m === 'smile') { ctx.beginPath(); ctx.arc(0, my - r * 0.1, r * 0.2, 0.25 * Math.PI, 0.75 * Math.PI); stroke(ctx, lw); }
    else if (m === 'o') ell(ctx, 0, my, r * 0.09, r * 0.12 * (o.mouthOpen || 1), 0, '#7a2f3a', lw);
    else if (m === 'flat') seg(ctx, -r * 0.13, my, r * 0.13, my + r * 0.02, OL, lw);
    else if (m === 'bored') { ctx.beginPath(); ctx.moveTo(-r * 0.15, my + r * 0.02); ctx.quadraticCurveTo(-r * 0.05, my - r * 0.03, r * 0.03, my + r * 0.01); ctx.quadraticCurveTo(r * 0.1, my + r * 0.04, r * 0.16, my - r * 0.02); stroke(ctx, lw); }
    else if (m === 'grin') { ctx.beginPath(); ctx.moveTo(-r * 0.22, my - r * 0.05); ctx.quadraticCurveTo(0, my + r * 0.3, r * 0.22, my - r * 0.05); ctx.closePath(); paint(ctx, '#7a2f3a', lw); ctx.save(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(-r * 0.22, my - r * 0.06, r * 0.44, r * 0.07); ctx.restore(); }
    else if (m === 'sad') { ctx.beginPath(); ctx.arc(0, my + r * 0.12, r * 0.15, 1.2 * Math.PI, 1.8 * Math.PI); stroke(ctx, lw); }
    // Pony / vordere Strähnen
    ctx.beginPath();
    ctx.moveTo(-r * 0.97, r * 0.3);
    ctx.bezierCurveTo(-r * 1.05, -r * 0.7, -r * 0.5, -r * 1.12, r * 0.08, -r * 1.06);
    ctx.bezierCurveTo(r * 0.7, -r * 1.02, r * 1.08, -r * 0.6, r * 0.97, r * 0.3);
    ctx.quadraticCurveTo(r * 0.88, -r * 0.1, r * 0.74, -r * 0.22);
    ctx.quadraticCurveTo(r * 0.62, -r * 0.36, r * 0.5, -r * 0.3);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.5, r * 0.18, -r * 0.36);
    ctx.quadraticCurveTo(r * 0.0, -r * 0.56, -r * 0.16, -r * 0.4);
    ctx.quadraticCurveTo(-r * 0.36, -r * 0.6, -r * 0.5, -r * 0.34);
    ctx.quadraticCurveTo(-r * 0.68, -r * 0.4, -r * 0.76, -r * 0.18);
    ctx.quadraticCurveTo(-r * 0.86, -r * 0.05, -r * 0.97, r * 0.3);
    paint(ctx, C.hair, lw);
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.9); ctx.quadraticCurveTo(-r * 0.2, -r * 0.98, r * 0.15, -r * 0.92); stroke(ctx, lw * 1.3, C.hairLight);
    ctx.beginPath(); ctx.moveTo(r * 0.45, -r * 0.8); ctx.quadraticCurveTo(r * 0.7, -r * 0.6, r * 0.78, -r * 0.35); stroke(ctx, lw, C.hairLight);
    ctx.restore();
  }
  function drawMichaelaHead(ctx, x, y, r, o) {
    o = o || {};
    const lw = Math.max(2.5, r * 0.045), part = o.part || 'all';
    ctx.save(); ctx.translate(x, y); ctx.rotate(o.tilt || 0);
    if (part !== 'front') {
    // lange Haare hinten
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, r * 0.2);
    ctx.bezierCurveTo(-r * 1.2, -r * 0.8, -r * 0.5, -r * 1.2, 0, -r * 1.12);
    ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.25, -r * 0.7, r * 1.0, r * 0.4);
    ctx.bezierCurveTo(r * 1.1, r * 1.0, r * 1.25, r * 1.5, r * 0.95, r * 1.8);
    ctx.quadraticCurveTo(r * 0.7, r * 1.6, r * 0.5, r * 1.85);
    ctx.lineTo(-r * 0.5, r * 1.85);
    ctx.quadraticCurveTo(-r * 0.75, r * 1.6, -r * 1.0, r * 1.8);
    ctx.bezierCurveTo(-r * 1.3, r * 1.4, -r * 1.1, r * 0.8, -r * 0.9, r * 0.2);
    paint(ctx, C.hair, lw);
    ctx.beginPath(); ctx.moveTo(r * 0.98, r * 0.5); ctx.quadraticCurveTo(r * 1.12, r * 1.1, r * 0.92, r * 1.6); stroke(ctx, lw, C.hairLight);
    }
    if (part === 'back') { ctx.restore(); return; }
    // Hals
    rr(ctx, -r * 0.22, r * 0.6, r * 0.44, r * 0.6, r * 0.1, C.skinShade, lw);
    // Gesicht
    ell(ctx, 0, r * 0.06, r * 0.8, r * 0.88, 0, C.skin, lw);
    ell(ctx, -r * 0.45, r * 0.38, r * 0.16, r * 0.1, 0, 'rgba(242,154,143,0.7)', 0);
    ell(ctx, r * 0.45, r * 0.38, r * 0.16, r * 0.1, 0, 'rgba(242,154,143,0.7)', 0);
    // glücklich geschlossene Augen
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sx * r * 0.32, r * 0.12, r * 0.13, 1.15 * Math.PI, 1.85 * Math.PI); stroke(ctx, lw * 1.2);
      seg(ctx, sx * r * 0.32 + sx * r * 0.13, r * 0.06, sx * r * 0.32 + sx * r * 0.2, r * 0.02, OL, lw * 0.8);
    }
    if (o.glasses) for (const sx of [-1, 1]) circ(ctx, sx * r * 0.32, r * 0.08, r * 0.2, null, lw * 0.6);
    ctx.beginPath(); ctx.arc(0, r * 0.4, r * 0.17, 0.2 * Math.PI, 0.8 * Math.PI); stroke(ctx, lw);
    // Pony seitlich
    ctx.beginPath();
    ctx.moveTo(-r * 0.86, r * 0.25);
    ctx.bezierCurveTo(-r * 1.0, -r * 0.8, -r * 0.3, -r * 1.12, r * 0.2, -r * 1.05);
    ctx.bezierCurveTo(r * 0.8, -r * 0.95, r * 1.0, -r * 0.4, r * 0.88, r * 0.1);
    ctx.quadraticCurveTo(r * 0.6, -r * 0.45, r * 0.1, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.4, -r * 0.45, -r * 0.62, -r * 0.1);
    ctx.quadraticCurveTo(-r * 0.75, r * 0.05, -r * 0.86, r * 0.25);
    paint(ctx, C.hair, lw);
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.88); ctx.quadraticCurveTo(r * 0.1, -r * 0.98, r * 0.5, -r * 0.8); stroke(ctx, lw * 1.2, C.hairLight);
    // vordere Strähnen über die Schultern
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * r * 0.86, r * 0.05);
      ctx.bezierCurveTo(sx * r * 1.05, r * 0.6, sx * r * 1.0, r * 1.2, sx * r * 1.08, r * 1.6);
      ctx.quadraticCurveTo(sx * r * 0.86, r * 1.5, sx * r * 0.74, r * 1.62);
      ctx.bezierCurveTo(sx * r * 0.8, r * 1.1, sx * r * 0.74, r * 0.6, sx * r * 0.66, r * 0.3);
      ctx.closePath(); paint(ctx, C.hair, lw);
    }
    ctx.restore();
  }
  // Ersatz-Patrick (nur falls G.art.drawPatrick fehlt), x,y = zwischen den Füßen
  function drawGuy(ctx, x, y, s, t, facing, pushing) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * facing, s);
    const step = pushing ? Math.sin(t * 10) : 0;
    rr(ctx, -16 + step * 4, -58, 15, 56, 7, C.pants, 3);
    rr(ctx, 1 - step * 4, -58, 15, 56, 7, C.pantsShade, 3);
    rr(ctx, -20 + step * 4, -8, 24, 10, 5, OL, 0); rr(ctx, -2 - step * 4, -8, 24, 10, 5, OL, 0);
    ctx.rotate(pushing ? 0.22 : 0);
    rr(ctx, -24, -122, 48, 70, 18, C.patrick, 3);
    rr(ctx, 4, -116, 14, 60, 7, C.patrickShade, 0);
    ctx.beginPath(); ctx.moveTo(10, -108); ctx.lineTo(pushing ? 46 : 18, pushing ? -88 : -66); stroke(ctx, 14, OL); ctx.beginPath(); ctx.moveTo(10, -108); ctx.lineTo(pushing ? 46 : 18, pushing ? -88 : -66); stroke(ctx, 9, C.patrick);
    circ(ctx, pushing ? 48 : 18, pushing ? -88 : -64, 7, C.skin, 2.5);
    drawPatrickHead(ctx, 4, -150, 32, { mouth: pushing ? 'flat' : 'smile', lid: pushing ? 0.35 : 0, look: { x: 0.6, y: 0 } });
    ctx.restore();
  }
  function patrickFull(ctx, x, y, o) {
    if (hasArt('drawPatrick')) { ctx.save(); try { G.art.drawPatrick(ctx, x, y, o); } catch (e) { /* fremdes Modul */ } ctx.restore(); }
    else drawGuy(ctx, x, y, o.scale || 1, o.t || 0, o.facing || 1, o.pose === 'sneak' || o.pose === 'task');
  }

  // Wrapper: done-Check für Eingaben, _s für Tests
  function reg(def) { G.minigames.register(def); }

  // ════════════════════════════════════════════════════════════════
  // 1) MÜLL RAUSBRINGEN
  // ════════════════════════════════════════════════════════════════
  function drawJunk(ctx, type, x, y, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    if (type === 'banana') {
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.quadraticCurveTo(-6, -6, 0, -14); ctx.quadraticCurveTo(4, -6, 16, -2); ctx.quadraticCurveTo(4, 2, 0, -2); ctx.quadraticCurveTo(-6, 4, -16, 0);
      paint(ctx, '#ffd84d', 2.5); circ(ctx, 0, -14, 2.5, '#6b4226', 0);
      ctx.beginPath(); ctx.moveTo(-10, -1); ctx.quadraticCurveTo(-4, -3, -1, -9); stroke(ctx, 1.5, '#c99a1a');
    } else if (type === 'fish') {
      seg(ctx, -14, 0, 10, 0, OL, 5); seg(ctx, -14, 0, 10, 0, '#ffffff', 2.5);
      for (let i = -9; i <= 5; i += 5) { seg(ctx, i, -6, i, 6, OL, 4); seg(ctx, i, -6, i, 6, '#ffffff', 2); }
      circ(ctx, 14, 0, 6, '#ffffff', 2.5); circ(ctx, 15, -1, 1.5, OL, 0);
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-22, -7); ctx.lineTo(-22, 7); ctx.closePath(); paint(ctx, '#ffffff', 2.5);
    } else if (type === 'can') {
      rr(ctx, -8, -14, 16, 24, 4, '#e5484d', 2.5); ctx.fillStyle = '#ffffff'; ctx.fillRect(-7, -5, 14, 5); rr(ctx, -8, -14, 16, 4, 2, '#cfd3de', 2);
    } else {
      ell(ctx, 0, 0, 7, 12, 0, '#fff1d0', 2.5); ell(ctx, 0, -11, 8, 4, 0, '#e5484d', 2.5); ell(ctx, 0, 11, 8, 4, 0, '#e5484d', 2.5); seg(ctx, 0, -15, 2, -20, '#6b4226', 2);
    }
    ctx.restore();
  }
  function drawBag(ctx, x, y, sq, tilt, t, alpha, sc) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.translate(x, y); ctx.rotate(tilt); ctx.scale((1 + sq) * (sc || 1), (1 - sq) * (sc || 1));
    shadow(ctx, 0, 2, 52, 9, 0.25);
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.bezierCurveTo(-62, -8, -62, -72, -30, -94);
      ctx.quadraticCurveTo(-14, -104, -9, -110);
      ctx.lineTo(9, -110);
      ctx.quadraticCurveTo(14, -104, 30, -94);
      ctx.bezierCurveTo(62, -72, 62, -8, 42, 0);
      ctx.quadraticCurveTo(0, 7, -42, 0);
    };
    // Fischschwanz guckt raus
    ctx.save(); ctx.translate(24, -96); ctx.rotate(0.5 + Math.sin(t * 9) * 0.15);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, -18); ctx.lineTo(8, -12); ctx.closePath(); paint(ctx, '#7fb7d6', 2.5); ctx.restore();
    body(); paint(ctx, '#4b4760', 3.5);
    ctx.save(); body(); ctx.clip();
    ell(ctx, 30, -30, 40, 70, 0.2, '#38354a', 0);
    ctx.beginPath(); ctx.moveTo(-30, -20); ctx.quadraticCurveTo(-10, -40, 6, -30); stroke(ctx, 2.5, '#6d6886');
    ctx.beginPath(); ctx.moveTo(-6, -60); ctx.quadraticCurveTo(10, -72, 28, -62); stroke(ctx, 2.5, '#6d6886');
    ctx.beginPath(); ctx.moveTo(10, -14); ctx.quadraticCurveTo(26, -26, 40, -18); stroke(ctx, 2.5, '#2e2b3d');
    ctx.beginPath(); ctx.moveTo(-40, -70); ctx.quadraticCurveTo(-48, -40, -38, -16); stroke(ctx, 6, 'rgba(255,255,255,0.22)');
    ctx.restore();
    // Knoten mit Ohren
    ell(ctx, -12, -118, 13, 7, -0.6, '#4b4760', 3); ell(ctx, 12, -118, 13, 7, 0.6, '#4b4760', 3);
    rr(ctx, -10, -114, 20, 9, 4, C.baby, 2.5);
    ctx.restore();
  }
  function drawFrontDoor(ctx, cx, bottom, w, h, open, t) {
    const x = cx - w / 2, y = bottom - h;
    // Rahmen
    rr(ctx, x - 12, y - 12, w + 24, h + 12, 10, C.woodDark, 3);
    // draußen (Nacht)
    ctx.save(); G.roundRect(ctx, x, y, w, h, 6); ctx.clip();
    ctx.fillStyle = C.sky23; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#2d356b'; ctx.fillRect(x, y + h * 0.55, w, h);
    circ(ctx, x + w * 0.3, y + 34, 13, '#fff3c4', 0); circ(ctx, x + w * 0.3 + 6, y + 30, 11, C.sky23, 0);
    for (let i = 0; i < 5; i++) star4(ctx, x + 14 + i * 19, y + 70 + ((i * 37) % 30), 4 + Math.sin(t * 4 + i) * 1.5, 0, '#fff3c4');
    // Mülltonne draußen
    rr(ctx, x + w * 0.55, y + h - 62, 34, 50, 5, '#3c8a5a', 2.5); rr(ctx, x + w * 0.55 - 3, y + h - 68, 40, 9, 4, '#2f6d47', 2.5);
    ctx.restore();
    // Türblatt (Scharnier rechts)
    const k = Math.cos(open * Math.PI * 0.46);
    if (k > 0.02) {
      ctx.save(); ctx.translate(x + w, y); ctx.scale(k, 1); ctx.translate(-w, 0);
      rr(ctx, 0, 0, w, h, 6, '#c9824f', 3);
      rr(ctx, 14, 16, w - 28, h * 0.36, 6, '#b06c3e', 2.5);
      rr(ctx, 14, h * 0.48, w - 28, h * 0.42, 6, '#b06c3e', 2.5);
      rr(ctx, 26, 26, w - 52, h * 0.22, 6, '#9fd0ef', 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(32, 30, 8, h * 0.18);
      circ(ctx, 14, h * 0.5, 7, '#ffd84d', 2.5);
      ctx.restore();
    }
  }
  reg({
    id: 'trash', who: 'michaela', title: 'Müll rausbringen', instruction: 'Wisch den Sack zur Tür!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const floorY = R.y + 255, groundY = R.y + 350;
      const doorCx = R.x + R.w - 74, doorW = 100, doorH = 196;
      const startX = R.x + 78, goalX = doorCx - 26;
      const weight = lerp(0.3, 0.24, d), friction = lerp(620, 760, d), vcap = lerp(270, 220, d);
      const s = { t: 0, x: startX, vx: 0, drag: false, px: 0, fdx: 0, sq: spring(260, 11), wob: spring(180, 7), junk: [], won: false, wt: 0, touched: false, pushes: 0 };
      const JUNK = ['banana', 'fish', 'can', 'apple'];
      function push() {
        s.pushes++; sfx('swipe'); s.sq.kick(-3.2); s.wob.kick(G.pick([-3, 3]));
        fx.word(s.x, groundY - 140, G.pick(['Uff!', 'Hau ruck!', 'Puh!', 'Bäh!']), '#ffffff', 22);
        if (s.junk.length < 5) {
          const ty = JUNK[(s.pushes - 1) % JUNK.length];
          s.junk.push({ ty, x: s.x - 5, y: groundY - 110, vx: -rnd(50, 140), vy: -rnd(220, 300), rot: 0, vr: rnd(-10, 10), land: groundY + rnd(-60, 70), done: false });
        }
      }
      return {
        _s: s,
        update(dt) {
          s.t += dt; s.sq.update(dt); s.wob.update(dt); fx.update(dt);
          if (s.drag) { s.vx = lerp(s.vx, s.fdx / Math.max(dt, 1 / 120), 0.6); s.fdx = 0; }
          else if (!s.won) {
            s.x += s.vx * dt;
            const dec = friction * dt;
            s.vx = Math.abs(s.vx) <= dec ? 0 : s.vx - Math.sign(s.vx) * dec;
          }
          s.vx = clamp(s.vx, -700, 700);
          if (!s.won) {
            if (s.x < R.x + 50) { s.x = R.x + 50; s.vx = 0; }
            if (s.x >= goalX && !api.done) {
              s.won = true; s.drag = false; api.win(); sfx('pop');
              fx.spark(doorCx, floorY - 60, 16); fx.word(doorCx - 30, floorY - 150, 'Tschüss!', C.good, 30);
            }
          } else s.wt += dt;
          for (const j of s.junk) {
            if (j.done) continue;
            j.vy += 900 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.rot += j.vr * dt;
            if (j.x < R.x + 18) { j.x = R.x + 18; j.vx = Math.abs(j.vx) * 0.5; }
            if (j.y >= j.land) { j.y = j.land; j.done = true; fx.puff(j.x, j.y, 3); }
          }
        },
        draw(ctx) {
          ctx.save();
          // Wand + Boden
          ctx.fillStyle = C.wallHall; ctx.fillRect(R.x, R.y, R.w, floorY - R.y);
          stripes(ctx, R.x, R.y, R.w, floorY - R.y, 'rgba(255,255,255,0.28)', 14, 26);
          planks(ctx, R.x, floorY, R.w, R.y + R.h - floorY, C.floor, C.floorDark, 34);
          ctx.fillStyle = 'rgba(43,34,51,0.12)'; ctx.fillRect(R.x, floorY, R.w, 18);
          baseboard(ctx, R.x, floorY, R.w);
          // Garderobe
          rr(ctx, R.x + 26, R.y + 64, 120, 14, 6, C.wood, 3);
          for (let i = 0; i < 3; i++) { seg(ctx, R.x + 48 + i * 38, R.y + 78, R.x + 48 + i * 38, R.y + 92, OL, 4); }
          ctx.save(); ctx.translate(R.x + 48, R.y + 92); ctx.rotate(Math.sin(s.t * 1.5) * 0.04);
          ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-24, 80); ctx.lineTo(24, 80); ctx.lineTo(6, 0); ctx.closePath(); paint(ctx, C.michaela, 3);
          ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 78); stroke(ctx, 2, C.michaelaShade); ctx.restore();
          ctx.save(); ctx.translate(R.x + 124, R.y + 92);
          ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-20, 66); ctx.lineTo(20, 66); ctx.lineTo(5, 0); ctx.closePath(); paint(ctx, C.patrick, 3); ctx.restore();
          // Lichtschalter + Bild
          rr(ctx, R.x + 176, R.y + 120, 18, 26, 4, C.cream, 2.5); rr(ctx, R.x + 181, R.y + 126, 8, 10, 2, '#e6d9c6', 2);
          // Tür
          const open = s.won ? clamp(s.wt / 0.2, 0, 1) * (1 - clamp((s.wt - 0.75) / 0.2, 0, 1)) : 0;
          drawFrontDoor(ctx, doorCx, floorY, doorW, doorH, open, s.t);
          // Fußmatte
          ctx.save(); ctx.translate(doorCx, floorY + 22); ctx.scale(1, 0.38);
          rr(ctx, -60, -30, 120, 60, 12, '#8a5a36', 3); rr(ctx, -50, -20, 100, 40, 8, '#a87548', 0);
          ctx.restore();
          text(ctx, 'TSCHÜSS', doorCx, floorY + 22, { size: 13, color: '#5a3a22', weight: 900 });
          // Hinweis-Pfeil am Boden
          if (!s.won) {
            const a = 0.45 + 0.35 * Math.sin(s.t * 6);
            ctx.save(); ctx.globalAlpha = a;
            for (let i = 0; i < 3; i++) {
              const ax = R.x + 150 + i * 46 + ((s.t * 40) % 46), ay = R.y + 420;
              ctx.beginPath(); ctx.moveTo(ax - 12, ay - 16); ctx.lineTo(ax + 6, ay); ctx.lineTo(ax - 12, ay + 16); stroke(ctx, 9, '#ffffff');
            }
            ctx.restore();
          }
          // Müll am Boden
          for (const j of s.junk) drawJunk(ctx, j.ty, j.x, j.y, j.rot);
          // Sack
          let bx = s.x, by = groundY, bsc = 1, ba = 1;
          if (s.won) {
            const u = clamp(s.wt / 0.45, 0, 1), e = G.easeInOut(u);
            bx = lerp(s.x, doorCx, e); by = lerp(groundY, floorY - 4, e); bsc = lerp(1, 0.45, e); ba = 1 - clamp((s.wt - 0.4) / 0.2, 0, 1);
          }
          const tilt = clamp(s.vx * 0.0006, -0.25, 0.25) + s.wob.x * 0.05;
          if (ba > 0) drawBag(ctx, bx, by, clamp(s.sq.x * 0.06, -0.25, 0.25), tilt, s.t, ba, bsc);
          // Stinkelinien
          if (!s.won) {
            ctx.save(); ctx.globalAlpha = 0.75;
            for (let i = 0; i < 3; i++) {
              const sx = bx - 22 + i * 22, ph = s.t * 3 + i * 1.7, rise = (s.t * 30 + i * 18) % 40;
              ctx.beginPath();
              for (let k = 0; k <= 20; k++) { const yy = by - 130 - rise - k * 1.6; ctx.lineTo(sx + Math.sin(ph + k * 0.35) * 5, yy); }
              stroke(ctx, 3.5, '#8fcf5a');
            }
            ctx.restore();
          }
          // Wisch-Hand
          if (!s.touched && !api.done) {
            const u = (s.t % 1.3) / 1.0;
            if (u <= 1) hand(ctx, lerp(R.x + 70, R.x + 260, G.easeInOut(u)), R.y + 400, 0.9, u > 0.05 && u < 0.9);
          }
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done || s.won) return;
          s.touched = true; s.drag = true; s.px = x; s.fdx = 0; s.vx = 0; push();
        },
        move(x, y) {
          if (api.done || !s.drag) return;
          const dx = clamp(x - s.px, -60, 60); s.px = x;
          const m = dx * weight; s.x += m; s.fdx += m;
          if (s.x >= goalX && !s.won) { s.x = goalX; }
        },
        up() { if (!s.drag) return; s.drag = false; s.vx = clamp(s.vx, -vcap, vcap); }
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 2) GESCHIRRSPÜLER AUSRÄUMEN
  // ════════════════════════════════════════════════════════════════
  function drawPlate(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    circ(ctx, 0, 0, 42, '#ffffff', 3.5);
    circ(ctx, 0, 0, 34, null, 4, '#6aa8ff');
    circ(ctx, 0, 0, 25, '#f1f4fb', 2, '#d6deef');
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; circ(ctx, Math.cos(a) * 34, Math.sin(a) * 34, 2.6, '#ffffff', 0); }
    gloss(ctx, -16, -20, 10, 5, -0.6, 0.9);
    ctx.restore();
  }
  function drawCup(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    col = col || C.michaela;
    ctx.beginPath(); ctx.arc(28, 0, 13, -Math.PI / 2, Math.PI / 2); stroke(ctx, 12, OL); ctx.beginPath(); ctx.arc(28, 0, 13, -Math.PI / 2, Math.PI / 2); stroke(ctx, 6.5, col);
    ctx.beginPath(); ctx.moveTo(-28, -26); ctx.lineTo(28, -26); ctx.lineTo(25, 24); ctx.quadraticCurveTo(24, 32, 14, 32); ctx.lineTo(-14, 32); ctx.quadraticCurveTo(-24, 32, -25, 24); ctx.closePath();
    paint(ctx, col, 3.5);
    ctx.save(); ctx.clip(); ctx.fillStyle = dark(col, 0.2); ctx.fillRect(10, -30, 24, 70); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-28, -26); ctx.lineTo(28, -26); ctx.lineTo(25, 24); ctx.quadraticCurveTo(24, 32, 14, 32); ctx.lineTo(-14, 32); ctx.quadraticCurveTo(-24, 32, -25, 24); ctx.closePath(); stroke(ctx, 3.5);
    ell(ctx, 0, -26, 28, 7, 0, dark(col, 0.45), 3.5);
    heart(ctx, -4, 2, 9, '#ffffff', 2);
    seg(ctx, -18, -14, -17, 18, 'rgba(255,255,255,0.5)', 5);
    ctx.restore();
  }
  function drawCutlery(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(rot || 0);
    const silver = '#dfe3ee', sh = '#a9b0c2';
    // Gabel
    ctx.save(); ctx.rotate(-0.35);
    rr(ctx, -5, -2, 10, 46, 5, silver, 3);
    rr(ctx, -12, -38, 24, 40, 8, silver, 3);
    for (let i = -1; i <= 1; i++) seg(ctx, i * 6, -38, i * 6, -18, OL, 2.5);
    ctx.fillStyle = C.cream; ctx.fillRect(-12, -46, 24, 8);
    seg(ctx, -2, 4, -2, 38, sh, 2);
    ctx.restore();
    // Löffel
    ctx.save(); ctx.rotate(0.35);
    rr(ctx, -5, -2, 10, 46, 5, silver, 3);
    ell(ctx, 0, -20, 14, 20, 0, silver, 3); ell(ctx, -3, -24, 5, 9, 0, 'rgba(255,255,255,0.8)', 0);
    seg(ctx, 2, 4, 2, 38, sh, 2);
    ctx.restore();
    ctx.restore();
  }
  function drawDish(ctx, kind, x, y, s, col) {
    if (kind === 'plate') drawPlate(ctx, x, y, s);
    else if (kind === 'cup') drawCup(ctx, x, y, s, col);
    else drawCutlery(ctx, x, y, s);
  }
  reg({
    id: 'dishes', who: 'michaela', title: 'Geschirrspüler ausräumen', instruction: 'Tipp das richtige Fach!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const N = Math.round(lerp(5, 7, d));
      const kinds = ['plate', 'cup', 'cutlery'];
      let q = G.shuffle(kinds);
      while (q.length < N) { let k = G.pick(kinds); if (q.length >= 2 && q[q.length - 1] === k && q[q.length - 2] === k) k = kinds[(kinds.indexOf(k) + 1) % 3]; q.push(k); }
      q = q.slice(0, 3).concat(G.shuffle(q.slice(3)));
      q = G.shuffle(q);
      const cupCols = [C.michaela, C.baby, C.babyAccent, C.patrick, C.accent];
      const items = q.map((k, i) => ({ kind: k, col: cupCols[i % cupCols.length] }));
      const cabY = R.y + 238, cabH = 222, cw = 108;
      const comps = kinds.map((k, i) => ({ kind: k, x: R.x + 12 + i * (cw + 6), y: cabY, w: cw, h: cabH, label: ['Teller', 'Tassen', 'Besteck'][i], sh: spring(300, 10), got: [] }));
      const curPos = { x: R.x + R.w / 2, y: R.y + 112 };
      const s = { t: 0, idx: 0, pop: 0, shake: spring(320, 9), lock: 0, flying: [], won: false, steam: 0 };
      return {
        _s: s, _comps: comps, _items: items,
        update(dt) {
          s.t += dt; s.pop = Math.min(1, s.pop + dt * 5); s.lock = Math.max(0, s.lock - dt);
          s.shake.update(dt); comps.forEach(c => c.sh.update(dt)); fx.update(dt);
          for (let i = s.flying.length - 1; i >= 0; i--) {
            const f = s.flying[i]; f.u += dt / 0.28;
            if (f.u >= 1) { s.flying.splice(i, 1); f.comp.got.push(f.item); f.comp.sh.kick(-60); fx.spark(f.tx, f.ty, 7); sfx('click'); }
          }
          s.steam += dt; if (s.steam > 0.35) { s.steam = 0; fx.puff(R.x + rnd(70, R.w - 70), R.y + 36, 1, 'rgba(255,255,255,0.9)'); }
        },
        draw(ctx) {
          ctx.save();
          // Fliesenspiegel + Arbeitsplatte
          tiles(ctx, R.x, R.y, R.w, cabY - R.y, 30, '#e8f4fb', '#ffffff', '#c7dbe8');
          // Spülmaschine (offen)
          const mx = R.x + 34, my = R.y + 18, mw = R.w - 68, mh = 196;
          rr(ctx, mx, my, mw, mh, 16, '#cfd5e2', 3.5);
          rr(ctx, mx + 12, my + 12, mw - 24, mh - 34, 12, '#8e98b3', 3);
          ctx.save(); G.roundRect(ctx, mx + 12, my + 12, mw - 24, mh - 34, 12); ctx.clip();
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
          for (let xx = mx + 26; xx < mx + mw - 12; xx += 18) { ctx.beginPath(); ctx.moveTo(xx, my + 12); ctx.lineTo(xx, my + mh); ctx.stroke(); }
          ctx.fillStyle = 'rgba(43,34,51,0.18)'; ctx.fillRect(mx + 12, my + mh - 60, mw - 24, 40);
          ctx.restore();
          rr(ctx, mx + 4, my + mh - 18, mw - 8, 14, 7, '#e6eaf2', 3);
          text(ctx, 'noch ' + Math.max(0, items.length - s.idx), mx + mw - 40, my + 30, { size: 15, color: '#ffffff', outline: OL });
          // wartende Teile klein im Korb
          for (let i = s.idx + 1, k = 0; i < items.length && k < 4; i++, k++) {
            ctx.save(); ctx.globalAlpha = 0.9; drawDish(ctx, items[i].kind, mx + 34 + k * 24, my + mh - 46, 0.32, items[i].col); ctx.restore();
          }
          // aktuelles Teil
          if (s.idx < items.length) {
            const it = items[s.idx], e = G.easeOutBack(s.pop), bob = Math.sin(s.t * 5) * 3;
            ctx.save(); ctx.translate(curPos.x + s.shake.x * 0.6, curPos.y + bob); ctx.rotate(s.shake.x * 0.01);
            circ(ctx, 0, 0, 62 * e, 'rgba(255,255,255,0.35)', 0);
            drawDish(ctx, it.kind, 0, 0, 1.05 * e, it.col);
            ctx.restore();
            star4(ctx, curPos.x + 48, curPos.y - 40, 7 + Math.sin(s.t * 8) * 3, s.t, '#ffffff');
          }
          // Schrank
          rr(ctx, R.x - 4, cabY - 10, R.w + 8, 14, 4, C.wood, 3);
          ctx.fillStyle = C.woodDark; ctx.fillRect(R.x, cabY + 4, R.w, R.h);
          for (const c of comps) {
            const sh = c.sh.x * 0.08;
            ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h); ctx.rotate(sh * 0.02); ctx.translate(-(c.x + c.w / 2) + sh, -(c.y + c.h));
            rr(ctx, c.x, c.y + 8, c.w, c.h - 8, 12, C.wood, 3);
            rr(ctx, c.x + 8, c.y + 16, c.w - 16, c.h - 64, 8, '#f3e3cc', 3);
            ctx.fillStyle = 'rgba(43,34,51,0.15)'; ctx.fillRect(c.x + 10, c.y + 18, c.w - 20, 10);
            const bx = c.x + c.w / 2, by = c.y + c.h - 64;
            if (c.kind === 'plate') {
              c.got.forEach((g, i) => { const yy = by - 14 - i * 13; ell(ctx, bx, yy, 42, 8, 0, '#ffffff', 2.5); ell(ctx, bx, yy - 1, 30, 4, 0, null, 2, '#6aa8ff'); });
              if (!c.got.length) { ctx.save(); ctx.globalAlpha = 0.28; drawPlate(ctx, bx, by - 62, 0.6); ctx.restore(); }
            } else if (c.kind === 'cup') {
              c.got.forEach((g, i) => drawCup(ctx, bx - 22 + (i % 2) * 40, by - 22 - Math.floor(i / 2) * 50, 0.48, g.col));
              if (!c.got.length) { ctx.save(); ctx.globalAlpha = 0.28; drawCup(ctx, bx, by - 62, 0.7); ctx.restore(); }
            } else {
              rr(ctx, bx - 40, by - 46, 80, 40, 6, '#e8d2b0', 2.5); seg(ctx, bx - 13, by - 46, bx - 13, by - 6, OL, 2); seg(ctx, bx + 13, by - 46, bx + 13, by - 6, OL, 2);
              c.got.forEach((g, i) => drawCutlery(ctx, bx - 26 + (i % 3) * 26, by - 30, 0.42, 0));
              if (!c.got.length) { ctx.save(); ctx.globalAlpha = 0.28; drawCutlery(ctx, bx, by - 88, 0.7); ctx.restore(); }
            }
            // Schild
            rr(ctx, c.x + 10, c.y + c.h - 42, c.w - 20, 30, 10, C.cream, 3);
            text(ctx, c.label, bx, c.y + c.h - 27, { size: 17, color: OL });
            ctx.restore();
          }
          // fliegende Teile
          for (const f of s.flying) {
            const u = G.easeInOut(clamp(f.u, 0, 1)), x = lerp(f.sx, f.tx, u), y = lerp(f.sy, f.ty, u) - Math.sin(u * Math.PI) * 60;
            ctx.save(); ctx.translate(x, y); ctx.rotate(u * TAU * 0.5); drawDish(ctx, f.item.kind, 0, 0, lerp(1, 0.5, u), f.item.col); ctx.restore();
          }
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done || s.lock > 0 || s.idx >= items.length) return;
          const c = comps.find(c => inBox(x, y, { x: c.x - 3, y: c.y - 30, w: c.w + 6, h: c.h + 40 }));
          if (!c) return;
          const it = items[s.idx];
          if (c.kind === it.kind) {
            const tx = c.x + c.w / 2, ty = c.y + c.h - 100;
            s.flying.push({ item: it, comp: c, u: 0, sx: curPos.x, sy: curPos.y, tx, ty });
            fx.check(tx, c.y + 40, 20); sfx('pop');
            s.idx++; s.pop = 0;
            if (s.idx >= items.length) { api.win(); fx.word(R.x + R.w / 2, R.y + 110, 'Alles sauber!', C.good, 30); fx.spark(R.x + R.w / 2, R.y + 110, 18); }
          } else {
            c.sh.kick(260); s.shake.kick(400); s.lock = 0.28;
            fx.cross(c.x + c.w / 2, c.y + 50, 22); fx.word(curPos.x, curPos.y - 70, G.pick(['Falsches Fach!', 'Nee!', 'Klirr!']), '#ffffff', 22); sfx('squeak');
          }
        },
        move() {}, up() {}
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 3) WÄSCHE AUFHÄNGEN (Socken-Memory)
  // ════════════════════════════════════════════════════════════════
  const SOCKS = [
    { base: '#e5484d', acc: '#fff6e8', p: 'stripes' },
    { base: '#3cc47c', acc: '#ffffff', p: 'dots' },
    { base: '#6aa8ff', acc: '#ff4f7b', p: 'heart' },
    { base: '#9b6bd6', acc: '#ffd84d', p: 'toes' },
    { base: '#ffb020', acc: '#2b2233', p: 'zigzag' }
  ];
  function drawSock(ctx, x, y, s, des, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s, s);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(-16, -40); ctx.lineTo(14, -40); ctx.lineTo(14, 6);
      ctx.quadraticCurveTo(15, 13, 24, 17); ctx.lineTo(36, 22);
      ctx.quadraticCurveTo(50, 29, 42, 41); ctx.quadraticCurveTo(36, 49, 20, 45);
      ctx.lineTo(-6, 36); ctx.quadraticCurveTo(-18, 31, -16, 16); ctx.closePath();
    };
    path(); paint(ctx, des.base, 0);
    ctx.save(); path(); ctx.clip();
    ctx.fillStyle = des.acc;
    if (des.p === 'stripes') for (let yy = -26; yy < 50; yy += 14) ctx.fillRect(-30, yy, 90, 6);
    else if (des.p === 'dots') for (let yy = -24; yy < 50; yy += 13) for (let xx = -14 + (yy % 2 ? 6 : 0); xx < 50; xx += 13) { ctx.beginPath(); ctx.arc(xx, yy, 3.4, 0, TAU); ctx.fill(); }
    else if (des.p === 'heart') heart(ctx, -1, -4, 11, des.acc, 0);
    else if (des.p === 'toes') { ctx.beginPath(); ctx.arc(44, 36, 16, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-10, 32, 14, 0, TAU); ctx.fill(); }
    else if (des.p === 'zigzag') { ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(-18 + i * 4.5, -6 + (i % 2 ? -7 : 7)); stroke(ctx, 4, des.acc); ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(-18 + i * 4.5, 14 + (i % 2 ? -7 : 7)); stroke(ctx, 4, des.acc); }
    ctx.fillStyle = 'rgba(43,34,51,0.16)'; ctx.fillRect(4, -40, 12, 90);
    ctx.restore();
    path(); stroke(ctx, 3.2);
    rr(ctx, -18, -48, 34, 13, 4, light(des.base, 0.35), 3);
    for (let i = -12; i <= 10; i += 5.5) seg(ctx, i, -45, i, -38, dark(des.base, 0.25), 1.6);
    ctx.restore();
  }
  function drawPin(ctx, x, y) { rr(ctx, x - 5, y - 10, 10, 24, 3, '#b8e0c8', 2.5); seg(ctx, x, y - 8, x, y + 12, '#7fb79a', 1.5); }
  reg({
    id: 'socks', who: 'michaela', title: 'Wäsche aufhängen', instruction: 'Finde die 3 Sockenpaare!', duration: 8,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const peekT = lerp(1.4, 0.8, d);
      const des = G.shuffle(SOCKS).slice(0, 3);
      const order = G.shuffle([0, 0, 1, 1, 2, 2]);
      const cw = 100, ch = 124, gap = 12, gx = R.x + (R.w - (3 * cw + 2 * gap)) / 2, gy = R.y + 178;
      const cards = order.map((di, i) => ({ di, x: gx + (i % 3) * (cw + gap), y: gy + Math.floor(i / 3) * (ch + 14), w: cw, h: ch, f: 1, tf: 1, matched: false, gone: false, sh: spring(320, 10), pop: 0 }));
      const slots = [R.x + 64, R.x + R.w / 2, R.x + R.w - 64];
      const s = { t: 0, open: [], misT: 0, pairs: 0, hung: [], flyers: [], peekDone: false };
      const lineY = x => R.y + 46 + 18 * (1 - Math.pow((x - (R.x + R.w / 2)) / (R.w / 2), 2));
      function closeOpen() { s.open.forEach(c => { c.tf = 0; }); s.open = []; s.misT = 0; }
      return {
        _s: s, _cards: cards,
        update(dt) {
          s.t += dt; fx.update(dt);
          if (!s.peekDone && s.t >= peekT) { s.peekDone = true; cards.forEach(c => { c.tf = 0; }); sfx('swipe'); }
          for (const c of cards) { c.f += clamp(c.tf - c.f, -dt * 7, dt * 7); c.sh.update(dt); c.pop = Math.max(0, c.pop - dt * 3); }
          if (s.misT > 0) { s.misT -= dt; if (s.misT <= 0) closeOpen(); }
          for (let i = s.flyers.length - 1; i >= 0; i--) {
            const f = s.flyers[i]; f.u += dt / 0.4;
            if (f.u >= 0 && !f.cards[0].gone) { f.cards[0].gone = f.cards[1].gone = true; sfx('swipe'); }
            if (f.u >= 1) { s.flyers.splice(i, 1); s.hung.push({ di: f.di, x: f.tx, sw: spring(60, 2.5), side: f.side }); s.hung[s.hung.length - 1].sw.kick(rnd(-3, 3)); }
          }
          s.hung.forEach(h => h.sw.update(dt));
        },
        draw(ctx) {
          ctx.save();
          // Wand (Waschraum), Fenster
          ctx.fillStyle = '#d7eef2'; ctx.fillRect(R.x, R.y, R.w, R.h);
          stripes(ctx, R.x, R.y, R.w, R.h, 'rgba(255,255,255,0.35)', 10, 30);
          { const wx = R.x + R.w - 116, wy = R.y + 78, ww = 88, wh = 70;
            rr(ctx, wx - 6, wy - 6, ww + 12, wh + 12, 8, '#ffffff', 3);
            rr(ctx, wx, wy, ww, wh, 4, '#9fd8ff', 2.5);
            circ(ctx, wx + 64, wy + 20, 10, '#fff3a0', 0);
            ell(ctx, wx + 26, wy + 26, 16, 7, 0, '#ffffff', 0); ell(ctx, wx + 38, wy + 22, 11, 7, 0, '#ffffff', 0);
            seg(ctx, wx + ww / 2, wy, wx + ww / 2, wy + wh, '#ffffff', 5); seg(ctx, wx, wy + wh / 2, wx + ww, wy + wh / 2, '#ffffff', 5);
            G.roundRect(ctx, wx, wy, ww, wh, 4); stroke(ctx, 3);
            rr(ctx, R.x + 20, R.y + 96, 64, 12, 4, C.wood, 3);
            rr(ctx, R.x + 28, R.y + 62, 26, 34, 6, C.babyAccent, 3); rr(ctx, R.x + 34, R.y + 54, 14, 10, 3, '#ffffff', 2.5);
            rr(ctx, R.x + 58, R.y + 74, 20, 22, 5, C.accent, 3); }
          // Wäscheleine
          ctx.beginPath(); for (let x = R.x - 4; x <= R.x + R.w + 4; x += 8) ctx.lineTo(x, lineY(x)); stroke(ctx, 3, '#8a7c6b');
          slots.forEach((sx, i) => { if (!s.hung.find(h => h.side === i)) { ctx.save(); ctx.globalAlpha = 0.35; drawPin(ctx, sx, lineY(sx)); ctx.restore(); } });
          for (const h of s.hung) {
            const ly = lineY(h.x), des1 = des[h.di];
            for (const off of [-18, 18]) {
              ctx.save(); ctx.translate(h.x + off, ly); ctx.rotate(h.sw.x * 0.06 + off * 0.004); drawSock(ctx, 0, 52, 0.62, des1, 0); ctx.restore();
              drawPin(ctx, h.x + off, ly + 2);
            }
          }
          // Wäschekorb
          const by = R.y + 160;
          ctx.beginPath(); ctx.moveTo(R.x + 4, by); ctx.lineTo(R.x + R.w - 4, by); ctx.lineTo(R.x + R.w - 16, R.y + R.h + 4); ctx.lineTo(R.x + 16, R.y + R.h + 4); ctx.closePath();
          paint(ctx, '#d9b27a', 3.5);
          ctx.save(); ctx.clip();
          ctx.strokeStyle = '#b88b52'; ctx.lineWidth = 3;
          for (let yy = by + 10; yy < R.y + R.h; yy += 16) { ctx.beginPath(); for (let xx = R.x; xx <= R.x + R.w; xx += 12) ctx.lineTo(xx, yy + ((xx / 12) % 2 ? 3 : -3)); ctx.stroke(); }
          ctx.restore();
          rr(ctx, R.x - 2, by - 12, R.w + 4, 20, 10, '#c79a5e', 3.5);
          // Karten
          for (const c of cards) {
            if (c.gone) continue;
            const face = c.f > 0.5, sx = Math.max(0.04, Math.abs(Math.cos(c.f * Math.PI))), sh = c.sh.x * 0.06, pop = 1 + c.pop * 0.08;
            ctx.save(); ctx.translate(c.x + c.w / 2 + sh * 4, c.y + c.h / 2); ctx.rotate(sh * 0.03); ctx.scale(sx * pop, pop);
            shadow(ctx, 3, c.h / 2 - 2, c.w / 2 - 4, 8, 0.25);
            if (face) {
              rr(ctx, -c.w / 2, -c.h / 2, c.w, c.h, 14, c.matched ? '#e4f8ec' : C.cream, 3.5);
              drawSock(ctx, -6, 2, 0.95, des[c.di], -0.15);
              if (c.matched) checkMark(ctx, c.w / 2 - 16, -c.h / 2 + 16, 13);
            } else {
              rr(ctx, -c.w / 2, -c.h / 2, c.w, c.h, 14, '#a8c6ee', 3.5);
              rr(ctx, -c.w / 2 + 8, -c.h / 2 + 8, c.w - 16, c.h - 16, 10, '#bcd5f5', 0);
              ctx.beginPath(); ctx.moveTo(-c.w / 2 + 12, -10); ctx.quadraticCurveTo(0, 6, c.w / 2 - 12, -18); stroke(ctx, 2.5, '#86a7d6');
              ctx.beginPath(); ctx.moveTo(-c.w / 2 + 16, 22); ctx.quadraticCurveTo(4, 34, c.w / 2 - 14, 14); stroke(ctx, 2.5, '#86a7d6');
              circ(ctx, 0, 0, 20, 'rgba(255,255,255,0.8)', 0);
              text(ctx, '?', 0, 2, { size: 28, color: '#5b7fb8', weight: 900 });
            }
            ctx.restore();
          }
          // fliegende Paare
          for (const f of s.flyers) {
            if (f.u < 0) continue;
            const u = G.easeInOut(clamp(f.u, 0, 1));
            for (const k of [0, 1]) {
              const x = lerp(f.sx[k], f.tx + (k ? 18 : -18), u), y = lerp(f.sy[k], lineY(f.tx) + 52, u) - Math.sin(u * Math.PI) * 70;
              drawSock(ctx, x, y, lerp(0.95, 0.62, u), des[f.di], (1 - u) * 1.5);
            }
          }
          if (!s.peekDone) {
            const a = clamp((peekT - s.t) * 3, 0, 1);
            ctx.save(); ctx.globalAlpha = a; rr(ctx, R.x + R.w / 2 - 70, R.y + 116, 140, 36, 18, C.warn, 3); text(ctx, 'Merken!', R.x + R.w / 2, R.y + 134, { size: 20, color: OL }); ctx.restore();
          }
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done || !s.peekDone) return;
          const c = cards.find(c => !c.matched && !c.gone && inBox(x, y, c));
          if (!c) return;
          if (s.open.includes(c)) { c.sh.kick(120); return; }
          if (s.open.length >= 2) closeOpen();
          c.tf = 1; c.pop = 1; s.open.push(c); sfx('tap'); fx.ring(c.x + c.w / 2, c.y + c.h / 2, '#ffffff', 40);
          if (s.open.length === 2) {
            const [a, b] = s.open;
            if (a.di === b.di) {
              a.matched = b.matched = true; s.open = []; s.pairs++;
              sfx('pop'); fx.spark(a.x + a.w / 2, a.y + a.h / 2, 8); fx.spark(b.x + b.w / 2, b.y + b.h / 2, 8);
              fx.word((a.x + b.x + a.w) / 2, Math.min(a.y, b.y) + 20, 'Paar!', C.good, 26);
              const side = [0, 1, 2].find(i => !s.hung.find(h => h.side === i) && !s.flyers.find(f => f.side === i));
              setTimeoutFly(a, b, side);
              if (s.pairs >= 3) { api.win(); fx.hearts(R.x + R.w / 2, R.y + 100, 5); fx.word(R.x + R.w / 2, R.y + 300, 'Alles hängt!', C.good, 32); }
            } else {
              s.misT = 0.6; a.sh.kick(200); b.sh.kick(-200); sfx('squeak');
              fx.word(R.x + R.w / 2, R.y + 140, G.pick(['Passt nicht!', 'Nö!', 'Hmm…']), '#ffffff', 22);
            }
          }
          function setTimeoutFly(a, b, side) {
            s.flyers.push({ di: a.di, side, tx: slots[side], sx: [a.x + a.w / 2, b.x + b.w / 2], sy: [a.y + a.h / 2, b.y + b.h / 2], u: -0.5, cards: [a, b] });
          }
        },
        move() {}, up() {}
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 4) GLÜHBIRNE WECHSELN
  // ════════════════════════════════════════════════════════════════
  reg({
    id: 'bulb', who: 'michaela', title: 'Glühbirne wechseln', instruction: 'Kreise ums Licht zum Eindrehen!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const cx = R.x + R.w / 2, cy = R.y + 214, ringR = 122;
      const need = lerp(1.8, 2.7, d) * TAU;
      const s = { t: 0, acc: 0, net: 0, rot: 0, last: null, lit: false, litT: 0, tick: 0, trail: [], touched: false, wob: spring(200, 8), moth: 0 };
      const prog = () => clamp(s.acc / need, 0, 1);
      return {
        _s: s, _c: { cx, cy, ringR },
        update(dt) {
          s.t += dt; fx.update(dt); s.wob.update(dt);
          if (s.lit) s.litT += dt;
          s.trail.forEach(p => { p.a -= dt * 2.2; }); s.trail = s.trail.filter(p => p.a > 0);
        },
        draw(ctx) {
          ctx.save();
          const p = prog(), lit = s.lit ? clamp(s.litT / 0.25, 0, 1) : 0;
          const flick = !s.lit && p > 0.75 ? (Math.sin(s.t * 40) > 0.3 ? 0.18 : 0) : 0;
          const bulbTop = R.y + 96 - 30 * p;
          // Zimmer
          ctx.fillStyle = C.wallLiving; ctx.fillRect(R.x, R.y, R.w, R.h);
          stripes(ctx, R.x, R.y, R.w, R.h, 'rgba(255,255,255,0.3)', 18, 22);
          ctx.fillStyle = '#d9cbe6'; ctx.fillRect(R.x, R.y, R.w, 34); seg(ctx, R.x, R.y + 34, R.x + R.w, R.y + 34, OL, 3);
          planks(ctx, R.x, R.y + 402, R.w, 80, C.floor, C.floorDark, 26); baseboard(ctx, R.x, R.y + 402, R.w);
          // Bild + Pflanze + Regal
          rr(ctx, R.x + 22, R.y + 110, 62, 80, 6, C.wood, 3); rr(ctx, R.x + 30, R.y + 118, 46, 64, 3, '#ffcf8a', 2.5); heart(ctx, R.x + 53, R.y + 150, 12, C.accent);
          rr(ctx, R.x + R.w - 70, R.y + 330, 44, 52, 8, '#d0754a', 3);
          for (let i = -2; i <= 2; i++) ell(ctx, R.x + R.w - 48 + i * 9, R.y + 300 - Math.abs(i) * -4, 8, 28, i * 0.35, C.good, 2.5);
          // Leiter
          const lx = R.x + 94;
          seg(ctx, lx, R.y + 470, lx + 26, R.y + 300, OL, 9); seg(ctx, lx, R.y + 470, lx + 26, R.y + 300, '#c9ccd6', 5);
          seg(ctx, lx + 70, R.y + 470, lx + 46, R.y + 300, OL, 9); seg(ctx, lx + 70, R.y + 470, lx + 46, R.y + 300, '#c9ccd6', 5);
          for (let i = 0; i < 4; i++) { const yy = R.y + 330 + i * 38, k = (yy - (R.y + 300)) / 170; seg(ctx, lx + 26 - k * 26 + 3, yy, lx + 46 + k * 24 - 3, yy, OL, 7); seg(ctx, lx + 26 - k * 26 + 3, yy, lx + 46 + k * 24 - 3, yy, '#e6e9f0', 3.5); }
          rr(ctx, lx + 18, R.y + 290, 36, 14, 4, C.warn, 3);
          // Dunkelheit
          const darkA = (1 - lit) * (0.62 - flick);
          if (darkA > 0) { ctx.fillStyle = 'rgba(22,18,44,' + darkA + ')'; ctx.fillRect(R.x, R.y, R.w, R.h); }
          // Lichtschein
          if (lit > 0 || flick > 0) {
            const g = ctx.createRadialGradient(cx, bulbTop + 70, 10, cx, bulbTop + 70, 260);
            const a = lit > 0 ? 0.55 * lit : 0.25;
            g.addColorStop(0, 'rgba(255,240,170,' + a + ')'); g.addColorStop(1, 'rgba(255,240,170,0)');
            ctx.fillStyle = g; ctx.fillRect(R.x, R.y, R.w, R.h);
          }
          // Führungsring
          if (!s.lit) {
            ctx.save();
            ctx.setLineDash([10, 12]); ctx.lineDashOffset = -s.t * 30;
            ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, TAU); stroke(ctx, 5, 'rgba(255,255,255,0.55)');
            ctx.restore();
            if (p > 0.005) {
              ctx.beginPath(); ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + TAU * p); stroke(ctx, 13, OL);
              ctx.beginPath(); ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + TAU * p); stroke(ctx, 7, C.good);
              const ex = cx + Math.cos(-Math.PI / 2 + TAU * p) * ringR, ey = cy + Math.sin(-Math.PI / 2 + TAU * p) * ringR;
              circ(ctx, ex, ey, 7, '#ffffff', 3);
            }
            for (let i = 0; i < 3; i++) {
              const a = s.t * 1.6 + i * TAU / 3, ax = cx + Math.cos(a) * ringR, ay = cy + Math.sin(a) * ringR;
              ctx.save(); ctx.translate(ax, ay); ctx.rotate(a + Math.PI / 2);
              ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(6, 0); ctx.lineTo(-6, 10); stroke(ctx, 9, OL); ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(6, 0); ctx.lineTo(-6, 10); stroke(ctx, 5, '#ffffff');
              ctx.restore();
            }
            text(ctx, Math.round(p * 100) + ' %', cx, R.y + R.h - 30, { size: 22, color: '#ffffff', outline: OL, weight: 900 });
          }
          // Spur
          for (const t of s.trail) { ctx.save(); ctx.globalAlpha = t.a * 0.8; star4(ctx, t.x, t.y, 8 * t.a + 2, t.r, '#fff3a0'); ctx.restore(); }
          // Kabel, Fassung, Birne
          seg(ctx, cx, R.y + 30, cx, bulbTop - 38, OL, 5);
          ell(ctx, cx, R.y + 34, 22, 7, 0, '#ffffff', 3);
          ctx.save(); ctx.translate(cx, bulbTop); ctx.rotate(s.wob.x * 0.02);
          // Gewinde
          rr(ctx, -19, -4, 38, 34, 6, '#cfd3de', 3);
          ctx.save(); G.roundRect(ctx, -19, -4, 38, 34, 6); ctx.clip();
          const off = (s.rot * 10) % 9;
          for (let yy = -12 + off; yy < 34; yy += 9) { ctx.beginPath(); ctx.moveTo(-22, yy); ctx.lineTo(22, yy + 6); stroke(ctx, 2.5, '#9ca3b6'); }
          ctx.restore();
          G.roundRect(ctx, -19, -4, 38, 34, 6); stroke(ctx, 3);
          // Glas
          const glass = s.lit ? '#fff6c2' : (flick ? '#fff2b0' : '#e8f1ff');
          ctx.beginPath(); ctx.moveTo(-15, 28); ctx.bezierCurveTo(-16, 44, -50, 56, -50, 92); ctx.arc(0, 92, 50, Math.PI, 0, true); ctx.bezierCurveTo(50, 56, 16, 44, 15, 28); ctx.closePath();
          paint(ctx, glass, 3.5);
          // Glühfaden
          ctx.beginPath(); ctx.moveTo(-8, 30); ctx.lineTo(-10, 78); ctx.moveTo(8, 30); ctx.lineTo(10, 78); stroke(ctx, 2, '#9ca3b6');
          ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(-10 + i * 2.5, 78 + (i % 2 ? -6 : 0)); stroke(ctx, s.lit ? 3.5 : 2, s.lit ? '#ff9a3c' : '#9ca3b6');
          gloss(ctx, -26 + Math.sin(s.rot) * 6, 78, 7, 16, 0.2, 0.75);
          if (s.lit) { ctx.globalAlpha = 0.5 + 0.2 * Math.sin(s.t * 12); circ(ctx, 0, 82, 30, '#ffffff', 0); ctx.globalAlpha = 1; }
          ctx.restore();
          // Fassung (vor dem Gewinde-Oberteil)
          rr(ctx, cx - 24, bulbTop - 42, 48, 46, 9, '#5b5466', 3.5);
          seg(ctx, cx - 18, bulbTop - 22, cx + 18, bulbTop - 22, '#433d4e', 3);
          // Motte (Pointe)
          if (s.lit && s.litT > 0.6) {
            const a = (s.litT - 0.6) * 5, mx = cx + Math.cos(a) * 70, my = bulbTop + 90 + Math.sin(a * 1.3) * 40;
            const fl = Math.sin(s.t * 40) * 0.6;
            ell(ctx, mx - 7, my, 9, 6 + fl * 3, -0.5, '#c9b99a', 2); ell(ctx, mx + 7, my, 9, 6 + fl * 3, 0.5, '#c9b99a', 2); ell(ctx, mx, my, 4, 8, 0, '#8a7c6b', 2);
          }
          if (s.lit && s.litT < 1.2) text(ctx, 'Es werde Licht!', cx, R.y + R.h - 34, { size: 28, color: C.baby, outline: OL, weight: 900 });
          if (!s.touched && !api.done) { const a = s.t * 3; hand(ctx, cx + Math.cos(a) * ringR, cy + Math.sin(a) * ringR, 0.85, true); }
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done) return;
          s.touched = true;
          s.last = dist(x, y, cx, cy) > 24 ? Math.atan2(y - cy, x - cx) : null;
        },
        move(x, y) {
          if (api.done || s.lit) return;
          if (dist(x, y, cx, cy) < 24) { s.last = null; return; }
          const a = Math.atan2(y - cy, x - cx);
          if (s.last != null) {
            let da = a - s.last; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
            da = clamp(da, -0.5, 0.5);
            const before = s.acc;
            s.net += da; s.acc = Math.max(s.acc, Math.abs(s.net)); s.rot += da;
            s.trail.push({ x, y, a: 1, r: rnd(0, TAU) }); if (s.trail.length > 24) s.trail.shift();
            if (Math.floor(before / (TAU / 4)) !== Math.floor(s.acc / (TAU / 4))) { sfx('click'); s.wob.kick(G.pick([-60, 60])); fx.spark(cx, R.y + 96 - 30 * prog(), 4); }
            if (Math.floor(before / TAU) !== Math.floor(s.acc / TAU) && s.acc < need) { fx.word(cx, cy + 40, 'Knarz!', '#ffffff', 22); fx.ring(x, y, C.good, 26); }
            if (s.acc >= need && !s.lit) {
              s.lit = true; api.win(); sfx('pop');
              fx.spark(cx, R.y + 150, 22, ['#fff3a0', '#ffd84d', '#ffffff']); fx.ring(cx, R.y + 150, '#fff3a0', 80);
            }
          }
          s.last = a;
        },
        up() { s.last = null; }
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 5) „SCHATZ, WO IST MEIN …?“ (Schlüssel-Suchbild)
  // ════════════════════════════════════════════════════════════════
  function drawClutter(ctx, type, s) {
    switch (type) {
      case 'letter':
        rr(ctx, -36, -24, 72, 48, 5, '#fffaf0', 3);
        ctx.beginPath(); ctx.moveTo(-36, -24); ctx.lineTo(0, 4); ctx.lineTo(36, -24); stroke(ctx, 2.5);
        rr(ctx, 18, -18, 12, 14, 2, C.accent, 2); break;
      case 'paper':
        rr(ctx, -44, -32, 88, 64, 4, '#ece8df', 3);
        rr(ctx, -36, -24, 72, 12, 2, '#6b5f73', 0);
        for (let i = 0; i < 4; i++) { seg(ctx, -36, -2 + i * 8, -4, -2 + i * 8, '#a59bab', 3); seg(ctx, 4, -2 + i * 8, 36, -2 + i * 8, '#a59bab', 3); }
        break;
      case 'glasses':
        ell(ctx, -18, 0, 16, 12, 0, '#3a3045', 3); ell(ctx, 18, 0, 16, 12, 0, '#3a3045', 3);
        seg(ctx, -3, -2, 3, -2, OL, 3); seg(ctx, -34, -2, -44, -10, OL, 3); seg(ctx, 34, -2, 44, -10, OL, 3);
        gloss(ctx, -23, -4, 5, 3, -0.4, 0.6); gloss(ctx, 13, -4, 5, 3, -0.4, 0.6); break;
      case 'mug':
        rr(ctx, 20, -6, 16, 12, 5, '#ffffff', 3);
        circ(ctx, 0, 0, 27, '#ffffff', 3); circ(ctx, 0, 0, 20, '#7a4a2a', 2.5); ell(ctx, -6, -6, 6, 3, -0.6, 'rgba(255,255,255,0.4)', 0); break;
      case 'remote':
        rr(ctx, -14, -40, 28, 80, 10, '#3a3045', 3);
        circ(ctx, 0, -26, 5, C.bad, 0);
        for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) circ(ctx, j * 7, -8 + i * 10, 2.8, '#8e98b3', 0);
        break;
      case 'wallet':
        rr(ctx, -32, -22, 64, 44, 8, '#8a5a36', 3); ctx.save(); ctx.setLineDash([4, 4]); rr(ctx, -26, -16, 52, 32, 6, null, 1.5, '#d8b38a'); ctx.restore();
        rr(ctx, 14, -8, 22, 16, 5, '#6b4226', 2.5); circ(ctx, 28, 0, 3, '#ffd84d', 0); break;
      case 'phone':
        rr(ctx, -19, -36, 38, 72, 8, '#2b2233', 3); rr(ctx, -14, -29, 28, 56, 4, '#6aa8ff', 0); gloss(ctx, -6, -18, 4, 10, 0.3, 0.4); break;
      case 'coins':
        for (const [cx, cy] of [[-10, 4], [10, 8], [2, -8]]) { circ(ctx, cx, cy, 13, '#ffcc4d', 2.5); circ(ctx, cx, cy, 8, null, 1.5, '#d49a1a'); } break;
      case 'pen':
        rr(ctx, -40, -5, 80, 10, 5, C.patrick, 2.5); rr(ctx, 22, -6, 20, 12, 4, '#2a5fc0', 2.5);
        ctx.beginPath(); ctx.moveTo(-40, -5); ctx.lineTo(-50, 0); ctx.lineTo(-40, 5); paint(ctx, '#f3d4c2', 2.5); break;
      case 'apple':
        circ(ctx, 0, 0, 24, '#e5484d', 3); ell(ctx, 8, -6, 7, 11, 0.3, 'rgba(255,255,255,0.3)', 0); seg(ctx, 0, -20, 2, -30, '#6b4226', 3.5); ell(ctx, 10, -26, 9, 5, -0.4, C.good, 2.5); break;
      case 'cookie':
        circ(ctx, 0, 0, 22, '#d8a065', 3); for (const [a, b] of [[-8, -6], [7, -9], [2, 6], [-9, 9], [11, 5]]) circ(ctx, a, b, 3.5, '#5a3a22', 0); break;
      case 'duck':
        ell(ctx, 0, 6, 24, 18, 0, '#ffd84d', 3); circ(ctx, -14, -12, 14, '#ffd84d', 3);
        ctx.beginPath(); ctx.moveTo(-26, -12); ctx.lineTo(-38, -8); ctx.lineTo(-26, -4); paint(ctx, '#ff9a3c', 2.5); circ(ctx, -16, -15, 2.8, OL, 0); break;
      case 'glove':
        ctx.beginPath(); ctx.moveTo(-18, 30); ctx.lineTo(-20, -10); ctx.quadraticCurveTo(-20, -32, 0, -32); ctx.quadraticCurveTo(20, -32, 20, -10); ctx.lineTo(18, 30); ctx.closePath(); paint(ctx, C.babyAccent, 3);
        ell(ctx, -24, 2, 8, 14, -0.5, C.babyAccent, 3); rr(ctx, -20, 22, 40, 12, 4, '#ffffff', 2.5); break;
      case 'receipt':
        ctx.beginPath(); ctx.moveTo(-16, -40); for (let i = 0; i <= 8; i++) ctx.lineTo(-16 + i * 4, -40 + (i % 2 ? 4 : 0)); ctx.lineTo(16, 40); for (let i = 8; i >= 0; i--) ctx.lineTo(-16 + i * 4, 40 - (i % 2 ? 4 : 0)); ctx.closePath(); paint(ctx, '#ffffff', 2.5);
        for (let i = 0; i < 6; i++) seg(ctx, -10, -26 + i * 10, 6 - (i % 3) * 4, -26 + i * 10, '#a59bab', 2.5); break;
      case 'plant':
        circ(ctx, 0, 0, 26, '#d0754a', 3); circ(ctx, 0, 0, 20, '#6b4226', 0);
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ell(ctx, Math.cos(a) * 13, Math.sin(a) * 13, 13, 6, a, C.good, 2.5); }
        circ(ctx, 0, 0, 5, '#2f9e63', 0); break;
    }
  }
  const CLUT_SH = { letter: [36, 24], paper: [44, 32], glasses: [40, 12], mug: [27, 27], remote: [14, 40], wallet: [32, 22], phone: [19, 36], coins: [22, 20], pen: [46, 6], apple: [24, 24], cookie: [22, 22], duck: [26, 22], glove: [22, 30], receipt: [16, 40], plant: [26, 26] };
  function drawKeys(ctx, t) {
    // Schlüsselbund mit Bommel
    circ(ctx, 0, 0, 13, null, 7, OL); circ(ctx, 0, 0, 13, null, 3.5, '#cfd3de');
    ctx.save(); ctx.rotate(0.5);
    circ(ctx, 0, 24, 10, '#ffcc4d', 3); circ(ctx, 0, 24, 3.5, '#a8734a', 0);
    rr(ctx, -4, 32, 8, 26, 2, '#ffcc4d', 3); rr(ctx, 4, 44, 6, 4, 1, '#ffcc4d', 2); rr(ctx, 4, 51, 6, 4, 1, '#ffcc4d', 2);
    ctx.restore();
    ctx.save(); ctx.rotate(-0.9);
    circ(ctx, 0, 24, 10, '#cfd3de', 3); circ(ctx, 0, 24, 3.5, '#8e98b3', 0);
    rr(ctx, -4, 32, 8, 24, 2, '#cfd3de', 3); rr(ctx, 4, 42, 6, 4, 1, '#cfd3de', 2);
    ctx.restore();
    // Bommel
    ctx.save(); ctx.translate(-14, -14);
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10; circ(ctx, Math.cos(a) * 9, Math.sin(a) * 9, 7, '#ff7fa8', 0); }
    circ(ctx, 0, 0, 11, '#ff9dbd', 0);
    ctx.beginPath(); for (let i = 0; i <= 20; i++) { const a = i * TAU / 20, rr2 = 15 + (i % 2 ? 2.5 : 0); ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } stroke(ctx, 2.5);
    ctx.restore();
  }
  reg({
    id: 'keys', who: 'michaela', title: 'Schatz, wo ist mein …?', instruction: 'Finde Michaelas Schlüssel!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const cols = 4, rows = 5, cw = R.w / cols, ch = (R.h - 20) / rows;
      const cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ c, r });
      const sh = G.shuffle(cells);
      const keyCell = sh.find(k => k.r >= 1 && k.r <= 3 && k.c >= 0) || sh[0];
      const nItems = Math.round(lerp(13, 19, d));
      const types = ['letter', 'paper', 'glasses', 'mug', 'remote', 'wallet', 'phone', 'coins', 'pen', 'apple', 'cookie', 'duck', 'glove', 'receipt', 'plant'];
      const items = [];
      let ti = Math.floor(Math.random() * types.length);
      for (const cell of sh) {
        if (cell === keyCell) continue;
        if (items.length >= nItems) break;
        items.push({ type: types[ti++ % types.length], x: R.x + cell.c * cw + cw / 2 + rnd(-12, 12), y: R.y + 14 + cell.r * ch + ch / 2 + rnd(-10, 10), rot: rnd(-0.6, 0.6), w: spring(260, 9), k: rnd(0.95, 1.1) });
      }
      const key = { x: R.x + keyCell.c * cw + cw / 2 + rnd(-8, 8), y: R.y + 14 + keyCell.r * ch + ch / 2 + rnd(-8, 8), rot: rnd(-0.8, 0.8) };
      // Verdecker (schwerer): ein Brief liegt halb über dem Schlüssel
      let cover = null;
      if (d > 0.3) cover = { type: 'letter', x: key.x + G.pick([-30, 30]), y: key.y + 26, rot: rnd(-0.4, 0.4), w: spring(260, 9), k: 1 };
      const order = G.shuffle(items);
      const hintT = lerp(2.4, 4.0, d);
      const s = { t: 0, found: false, ft: 0, glint: 0, lock: 0 };
      return {
        _s: s, _key: key,
        update(dt) {
          s.t += dt; s.lock = Math.max(0, s.lock - dt); fx.update(dt); items.forEach(i => i.w.update(dt)); if (cover) cover.w.update(dt);
          if (s.found) s.ft += dt;
          if (!s.found && s.t > hintT) { s.glint += dt; if (s.glint > 0.9) { s.glint = 0; fx.spark(key.x + rnd(-8, 8), key.y + rnd(-8, 8), 3, ['#ffffff', '#fff3a0']); } }
        },
        draw(ctx) {
          ctx.save();
          // Tischplatte von oben
          ctx.fillStyle = '#c2875a'; ctx.fillRect(R.x, R.y, R.w, R.h);
          for (let i = 0; i < 6; i++) {
            const x = R.x + i * 62;
            ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'; ctx.fillRect(x, R.y, 62, R.h);
            seg(ctx, x, R.y, x, R.y + R.h, C.woodDark, 2);
            ctx.beginPath(); ctx.moveTo(x + 20, R.y + 40 + i * 50); ctx.quadraticCurveTo(x + 34, R.y + 70 + i * 50, x + 22, R.y + 110 + i * 50); stroke(ctx, 2, 'rgba(138,90,54,0.5)');
          }
          // Läufer
          ctx.save(); ctx.translate(R.x + R.w / 2, R.y + R.h / 2); ctx.rotate(-0.08);
          rr(ctx, -120, -260, 240, 520, 10, 'rgba(255,246,232,0.65)', 0);
          ctx.restore();
          const drawItem = it => {
            ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot + it.w.x * 0.02); ctx.scale(it.k, it.k);
            const sh = CLUT_SH[it.type] || [24, 24]; rr(ctx, -sh[0] + 4, -sh[1] + 5, sh[0] * 2, sh[1] * 2, Math.min(sh[0], sh[1]), 'rgba(43,34,51,0.16)', 0);
            drawClutter(ctx, it.type); ctx.restore();
          };
          const half = Math.floor(order.length / 2);
          order.slice(0, half).forEach(drawItem);
          // Schlüssel
          const fu = s.found ? clamp(s.ft / 0.35, 0, 1) : 0;
          const kx = lerp(key.x, R.x + R.w / 2, G.easeInOut(fu)), ky = lerp(key.y, R.y + R.h / 2, G.easeInOut(fu));
          ctx.save(); ctx.translate(kx, ky); ctx.rotate(lerp(key.rot, Math.sin(s.t * 10) * 0.2, fu)); const ks = 1 + fu * 1.2; ctx.scale(ks, ks);
          if (fu > 0) circ(ctx, 0, 6, 46, 'rgba(255,255,255,0.4)', 0);
          drawKeys(ctx, s.t); ctx.restore();
          if (!s.found) { order.slice(half).forEach(drawItem); if (cover) drawItem(cover); }
          else { ctx.save(); ctx.globalAlpha = 1 - fu * 0.6; order.slice(half).forEach(drawItem); if (cover) drawItem(cover); ctx.restore(); ctx.save(); ctx.translate(kx, ky); ctx.scale(ks, ks); ctx.rotate(Math.sin(s.t * 10) * 0.2); drawKeys(ctx, s.t); ctx.restore(); }
          if (s.found) text(ctx, 'Gefunden!', R.x + R.w / 2, R.y + R.h / 2 + 120, { size: 32, color: C.good, outline: OL, weight: 900 });
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done || s.found || s.lock > 0) return;
          if (dist(x, y, key.x, key.y) < 40) {
            s.found = true; api.win(); sfx('pop'); fx.spark(key.x, key.y, 20); fx.ring(key.x, key.y, '#fff3a0', 50);
            return;
          }
          const all = cover ? order.concat([cover]) : order;
          let hit = null;
          for (let i = all.length - 1; i >= 0; i--) if (dist(x, y, all[i].x, all[i].y) < 40) { hit = all[i]; break; }
          s.lock = 0.3;
          if (hit) { hit.w.kick(G.pick([-300, 300])); fx.word(hit.x, hit.y - 34, G.pick(['Nö!', 'Nicht das…', 'Hmm…', 'Nee!']), '#ffffff', 20); sfx('tap'); }
          else { fx.puff(x, y, 3, 'rgba(255,255,255,0.8)'); sfx('tap'); }
        },
        move() {}, up() {}
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 6) EINKAUFSLISTE MERKEN
  // ════════════════════════════════════════════════════════════════
  const GROC = {
    milk: 'Milch', bread: 'Brot', eggs: 'Eier', cheese: 'Käse', banana: 'Bananen', diaper: 'Windeln', apple: 'Äpfel', carrot: 'Karotten'
  };
  function drawGrocery(ctx, k, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    switch (k) {
      case 'milk':
        ctx.beginPath(); ctx.moveTo(-20, -18); ctx.lineTo(0, -38); ctx.lineTo(20, -18); ctx.closePath(); paint(ctx, '#dfe9f7', 3);
        rr(ctx, -20, -20, 40, 56, 4, '#ffffff', 3); ctx.fillStyle = '#6aa8ff'; ctx.fillRect(-18, 8, 36, 14);
        ell(ctx, 0, 15, 9, 5, 0, '#ffffff', 0); rr(ctx, -4, -42, 8, 8, 2, '#6aa8ff', 2.5); break;
      case 'bread':
        ell(ctx, 0, 6, 36, 24, 0, '#d8944f', 3); ell(ctx, 0, 0, 34, 20, 0, '#e8aa63', 0);
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 16 - 7, -8); ctx.quadraticCurveTo(i * 16, 2, i * 16 + 6, 10); stroke(ctx, 3, '#b06c3e'); }
        ell(ctx, 0, 6, 36, 24, 0, null, 3); break;
      case 'eggs':
        rr(ctx, -36, 0, 72, 26, 6, '#c9b99a', 3);
        for (let i = -1; i <= 1; i++) { ell(ctx, i * 22, -6, 11, 14, 0, '#fff6e8', 3); gloss(ctx, i * 22 - 4, -11, 3, 5, 0.3, 0.8); }
        for (let i = -1; i <= 1; i++) ell(ctx, i * 22, 10, 10, 6, 0, '#b3a382', 0);
        rr(ctx, -36, 0, 72, 26, 6, null, 3); break;
      case 'cheese':
        ctx.beginPath(); ctx.moveTo(-34, 20); ctx.lineTo(34, 20); ctx.lineTo(34, -6); ctx.lineTo(-34, -22); ctx.closePath(); paint(ctx, '#ffd84d', 3);
        ctx.beginPath(); ctx.moveTo(-34, -22); ctx.lineTo(34, -6); ctx.lineTo(28, -16); ctx.closePath(); paint(ctx, '#ffe78a', 3);
        for (const [a, b, r] of [[-16, 4, 5], [8, 10, 4], [20, 0, 3], [-2, -4, 3]]) circ(ctx, a, b, r, '#e8b62c', 0); break;
      case 'banana':
        for (let i = -1; i <= 1; i++) {
          ctx.save(); ctx.rotate(i * 0.3);
          ctx.beginPath(); ctx.moveTo(-6, -34); ctx.quadraticCurveTo(-24, 0, 4, 26); ctx.quadraticCurveTo(-10, 0, 6, -34); ctx.closePath(); paint(ctx, '#ffd84d', 3);
          ctx.restore();
        }
        rr(ctx, -6, -40, 12, 10, 3, '#6b8a3a', 2.5); break;
      case 'diaper':
        rr(ctx, -30, -34, 60, 70, 10, '#bfe2ff', 3); rr(ctx, -24, -28, 48, 26, 8, '#ffffff', 0);
        circ(ctx, 0, 14, 12, '#ffd84d', 2.5); circ(ctx, -4, 12, 1.8, OL, 0); circ(ctx, 4, 12, 1.8, OL, 0);
        text(ctx, 'Windeln', 0, -15, { size: 11, color: '#3a6fb0', weight: 900 }); break;
      case 'apple':
        circ(ctx, -12, 6, 18, '#e5484d', 3); circ(ctx, 12, 6, 18, '#3cc47c', 3); gloss(ctx, -18, -2, 4, 7, 0.3, 0.6); gloss(ctx, 6, -2, 4, 7, 0.3, 0.6);
        seg(ctx, -12, -10, -10, -18, '#6b4226', 3); seg(ctx, 12, -10, 14, -18, '#6b4226', 3); break;
      case 'carrot':
        for (let i = -1; i <= 1; i++) {
          ctx.save(); ctx.translate(i * 14, 0); ctx.rotate(i * 0.2);
          ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(8, -18); ctx.lineTo(1, 32); ctx.closePath(); paint(ctx, '#ff9a3c', 3);
          ell(ctx, -4, -26, 3.5, 9, -0.3, C.good, 2); ell(ctx, 4, -26, 3.5, 9, 0.3, C.good, 2);
          ctx.restore();
        }
        break;
    }
    ctx.restore();
  }
  reg({
    id: 'shopping', who: 'michaela', title: 'Einkaufsliste merken', instruction: 'Merk dir die Reihenfolge!', duration: 8,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const len = d < 0.5 ? 3 : 4;
      const all = G.shuffle(Object.keys(GROC));
      const seq = all.slice(0, len), shelf = G.shuffle(all.slice(0, 6));
      const step = lerp(0.7, 0.58, d), t0 = 0.3, showEnd = t0 + len * step + 0.55, trans = 0.35;
      const cw = 104, ch = 104, gx = R.x + (R.w - 3 * cw - 2 * 10) / 2, gy = R.y + 52;
      const slots = shelf.map((k, i) => ({ k, x: gx + (i % 3) * (cw + 10), y: gy + Math.floor(i / 3) * (ch + 44), w: cw, h: ch, sh: spring(320, 10), done: false }));
      const s = { t: 0, prog: 0, flying: [], cart: [], phase: 'show', won: false, wrongT: 0, cartSh: spring(220, 8) };
      const cartY = R.y + R.h - 92;
      const slotX = i => R.x + R.w / 2 - (len - 1) * 30 + i * 60;
      return {
        _s: s, _seq: seq, _slots: slots,
        update(dt) {
          s.t += dt; fx.update(dt); slots.forEach(o => o.sh.update(dt)); s.cartSh.update(dt);
          if (s.phase === 'show' && s.t >= showEnd + trans) { s.phase = 'pick'; sfx('swipe'); }
          s.wrongT = Math.max(0, s.wrongT - dt);
          for (let i = s.flying.length - 1; i >= 0; i--) { const f = s.flying[i]; f.u += dt / 0.3; if (f.u >= 1) { s.flying.splice(i, 1); s.cart.push(f.k); s.cartSh.kick(-80); fx.spark(f.tx, f.ty, 6); } }
        },
        draw(ctx) {
          ctx.save();
          const tr = clamp((s.t - showEnd) / trans, 0, 1), e = G.easeInOut(tr);
          // Supermarkt
          ctx.fillStyle = '#e4f3e8'; ctx.fillRect(R.x, R.y, R.w, R.h);
          tiles(ctx, R.x, R.y + R.h - 120, R.w, 120, 40, '#f4efe6', '#e6dccb', '#cfc3ad');
          rr(ctx, R.x + R.w / 2 - 80, R.y + 6, 160, 30, 10, C.good, 3); text(ctx, 'SUPERMARKT', R.x + R.w / 2, R.y + 22, { size: 16, color: '#ffffff', weight: 900 });
          // Regale
          for (let r = 0; r < 2; r++) {
            const by = gy + r * (ch + 44) + ch;
            rr(ctx, R.x + 8, by, R.w - 16, 14, 4, '#d6dbe6', 3);
            for (let c = 0; c < 3; c++) { rr(ctx, gx + c * (cw + 10) + cw / 2 - 22, by + 14, 44, 20, 4, '#ffd84d', 2.5); text(ctx, ['0,99', '1,49', '2,29', '1,19', '3,49', '0,79'][(r * 3 + c + len) % 6], gx + c * (cw + 10) + cw / 2, by + 24, { size: 12, color: OL, weight: 900 }); }
          }
          for (const o of slots) {
            const sx = o.sh.x * 0.08;
            ctx.save(); ctx.translate(o.x + o.w / 2 + sx * 3, o.y + o.h / 2); ctx.rotate(sx * 0.03);
            rr(ctx, -o.w / 2, -o.h / 2, o.w, o.h, 14, '#ffffff', 3);
            if (!o.done) drawGrocery(ctx, o.k, 0, -6, 1); else { ctx.globalAlpha = 0.25; drawGrocery(ctx, o.k, 0, -6, 1); ctx.globalAlpha = 1; checkMark(ctx, 30, -30, 13); }
            text(ctx, GROC[o.k], 0, o.h / 2 - 13, { size: 13, color: C.inkSoft, weight: 800 });
            ctx.restore();
          }
          // Einkaufswagen
          ctx.save(); ctx.translate(0, s.cartSh.x * 0.05);
          const cx0 = R.x + R.w / 2 - (len * 60) / 2 - 20, cwid = len * 60 + 40;
          ctx.beginPath(); ctx.moveTo(cx0, cartY); ctx.lineTo(cx0 + cwid, cartY); ctx.lineTo(cx0 + cwid - 14, cartY + 58); ctx.lineTo(cx0 + 14, cartY + 58); ctx.closePath(); paint(ctx, 'rgba(207,213,226,0.9)', 3.5);
          ctx.save(); ctx.clip(); ctx.strokeStyle = '#9ca3b6'; ctx.lineWidth = 2; for (let xx = cx0; xx < cx0 + cwid; xx += 14) { ctx.beginPath(); ctx.moveTo(xx, cartY); ctx.lineTo(xx, cartY + 60); ctx.stroke(); } ctx.restore();
          seg(ctx, cx0 + cwid, cartY, cx0 + cwid + 26, cartY - 22, OL, 5); seg(ctx, cx0 + cwid + 20, cartY - 22, cx0 + cwid + 34, cartY - 22, C.bad, 8);
          circ(ctx, cx0 + 28, cartY + 70, 9, '#5b5466', 3); circ(ctx, cx0 + cwid - 28, cartY + 70, 9, '#5b5466', 3);
          for (let i = 0; i < len; i++) {
            const has = i < s.cart.length;
            circ(ctx, slotX(i), cartY + 28, 24, has ? '#ffffff' : 'rgba(255,255,255,0.55)', 3);
            if (has) drawGrocery(ctx, s.cart[i], slotX(i), cartY + 28, 0.5); else text(ctx, String(i + 1), slotX(i), cartY + 29, { size: 22, color: C.inkSoft, weight: 900 });
          }
          ctx.restore();
          // fliegende Waren
          for (const f of s.flying) { const u = G.easeInOut(clamp(f.u, 0, 1)); drawGrocery(ctx, f.k, lerp(f.sx, f.tx, u), lerp(f.sy, f.ty, u) - Math.sin(u * Math.PI) * 50, lerp(1, 0.5, u)); }
          // Zettel (Merkphase) – darüber, fliegt weg
          if (tr < 1) {
            ctx.save();
            ctx.fillStyle = 'rgba(43,34,51,' + (0.45 * (1 - e)) + ')'; ctx.fillRect(R.x, R.y, R.w, R.h);
            const nh = 80 + len * 66, nx = R.x + R.w / 2, ny = R.y + 40 + nh / 2 - e * 520;
            ctx.translate(nx, ny); ctx.rotate(-0.04 + e * 0.5);
            rr(ctx, -130, -nh / 2, 260, nh, 8, '#fff7b8', 3.5);
            ctx.save(); G.roundRect(ctx, -130, -nh / 2, 260, nh, 8); ctx.clip();
            for (let yy = -nh / 2 + 60; yy < nh / 2; yy += 33) seg(ctx, -130, yy, 130, yy, '#c6d9ef', 2);
            seg(ctx, -96, -nh / 2, -96, nh / 2, '#f29a8f', 2.5);
            ctx.restore();
            rr(ctx, -34, -nh / 2 - 10, 68, 20, 3, 'rgba(255,255,255,0.7)', 0);
            text(ctx, 'Einkaufsliste', 0, -nh / 2 + 32, { size: 22, color: C.inkSoft, weight: 900 });
            for (let i = 0; i < len; i++) {
              const at = t0 + i * step; if (s.t < at) break;
              const pu = clamp((s.t - at) / 0.22, 0, 1), sc = Math.max(0.05, G.easeOutBack(pu));
              const yy = -nh / 2 + 92 + i * 66;
              text(ctx, (i + 1) + '.', -112, yy, { size: 22, color: C.accent, weight: 900 });
              drawGrocery(ctx, seq[i], -54, yy, 0.62 * sc);
              text(ctx, GROC[seq[i]], 40, yy, { size: 24 * sc, color: OL, weight: 900 });
            }
            ctx.restore();
          }
          if (s.phase === 'pick' && s.t - showEnd - trans < 1.2 && !s.won) {
            const a = clamp(1.2 - (s.t - showEnd - trans), 0, 1);
            ctx.save(); ctx.globalAlpha = a; text(ctx, 'Jetzt der Reihe nach!', R.x + R.w / 2, cartY - 20, { size: 20, color: '#ffffff', outline: OL, weight: 900 }); ctx.restore();
          }
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done || s.phase !== 'pick' || s.won) return;
          const o = slots.find(o => !o.done && inBox(x, y, o));
          if (!o) return;
          if (o.k === seq[s.prog]) {
            o.done = true; const i = s.prog; s.prog++;
            s.flying.push({ k: o.k, u: 0, sx: o.x + o.w / 2, sy: o.y + o.h / 2, tx: slotX(i), ty: cartY + 28 });
            fx.check(o.x + o.w - 14, o.y + 14, 16); sfx('pop'); o.sh.kick(-80);
            if (s.prog >= len) { s.won = true; api.win(); fx.word(R.x + R.w / 2, cartY - 30, 'Alles drin!', C.good, 30); fx.spark(R.x + R.w / 2, cartY, 16); }
          } else {
            o.sh.kick(300); sfx('squeak'); fx.cross(o.x + o.w / 2, o.y + o.h / 2, 24);
            fx.word(R.x + R.w / 2, cartY - 24, s.prog ? 'Falsch – nochmal von vorn!' : 'Nicht das zuerst!', '#ffffff', 19);
            if (s.prog > 0) { fx.puff(R.x + R.w / 2, cartY + 20, 8); }
            s.prog = 0; s.cart = []; s.flying = []; slots.forEach(q => { q.done = false; });
          }
        },
        move() {}, up() {}
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 7) SPINNE IM BAD
  // ════════════════════════════════════════════════════════════════
  function drawSpider(ctx, x, y, t, o) {
    o = o || {};
    const run = o.run || 0, sc = o.scale || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    if (!o.noShadow) shadow(ctx, 0, 30, 30, 7, 0.2);
    // Beine
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const ph = t * 22 * run + i * 1.6 + (sx > 0 ? Math.PI : 0), lift = Math.sin(ph) * 5 * run;
      const ay = -4 + i * 7, kx = sx * (26 + i * 2), ky = ay - 16 + lift + i * 3, fx2 = sx * (40 + (i % 2) * 4), fy = ay + 18 + i * 3 + Math.cos(ph) * 4 * run;
      ctx.beginPath(); ctx.moveTo(sx * 8, ay); ctx.quadraticCurveTo(kx, ky - 6, kx + sx * 4, ky); ctx.lineTo(fx2, fy);
      stroke(ctx, 6.5, OL); ctx.beginPath(); ctx.moveTo(sx * 8, ay); ctx.quadraticCurveTo(kx, ky - 6, kx + sx * 4, ky); ctx.lineTo(fx2, fy); stroke(ctx, 3, '#5a4d6b');
    }
    // Körper
    ell(ctx, 0, 10, 24, 22, 0, '#3a3045', 3.5);
    ell(ctx, 8, 2, 8, 6, -0.5, 'rgba(255,255,255,0.2)', 0);
    for (let i = 0; i < 7; i++) { const a = -2.6 + i * 0.35; seg(ctx, Math.cos(a) * 22, 10 + Math.sin(a) * 20, Math.cos(a) * 27, 10 + Math.sin(a) * 25, OL, 2); }
    circ(ctx, 0, -14, 16, '#4a3f58', 3.5);
    // Augen
    const blink = (Math.sin(t * 1.7) > 0.97) ? 0.15 : 1;
    for (const sx of [-1, 1]) { ell(ctx, sx * 7, -17, 6.5, 7.5 * blink, 0, '#ffffff', 2.5); if (blink > 0.5) { circ(ctx, sx * 7 + (o.lookX || 0) * 2, -16, 3.2, OL, 0); circ(ctx, sx * 7 + (o.lookX || 0) * 2 - 1, -17.5, 1.2, '#ffffff', 0); } }
    ell(ctx, -11, -8, 3.5, 2, 0, 'rgba(255,79,123,0.6)', 0); ell(ctx, 11, -8, 3.5, 2, 0, 'rgba(255,79,123,0.6)', 0);
    ctx.beginPath(); ctx.arc(0, -9, 4, 0.15 * Math.PI, 0.85 * Math.PI); stroke(ctx, 2, '#ffffff');
    // Schleifchen
    if (o.bow) { ell(ctx, -6, -30, 6, 4, -0.4, C.accent, 2); ell(ctx, 6, -30, 6, 4, 0.4, C.accent, 2); circ(ctx, 0, -30, 2.5, C.accent, 2); }
    ctx.restore();
  }
  function drawGlass(ctx, x, y, sc, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.globalAlpha = a == null ? 1 : a;
    const path = () => { ctx.beginPath(); ctx.moveTo(-52, 48); ctx.lineTo(-42, -60); ctx.quadraticCurveTo(0, -68, 42, -60); ctx.lineTo(52, 48); ctx.quadraticCurveTo(0, 58, -52, 48); ctx.closePath(); };
    path(); paint(ctx, 'rgba(200,236,255,0.35)', 3.5);
    ell(ctx, 0, -60, 42, 8, 0, 'rgba(220,244,255,0.7)', 3);
    ell(ctx, 0, 48, 52, 8, 0, null, 3, 'rgba(43,34,51,0.6)');
    ctx.save(); path(); ctx.clip();
    seg(ctx, -32, -46, -38, 36, 'rgba(255,255,255,0.75)', 7); seg(ctx, -18, -48, -21, 30, 'rgba(255,255,255,0.45)', 3);
    ctx.restore();
    ctx.restore();
  }
  reg({
    id: 'spider', who: 'michaela', title: 'Spinne im Bad', instruction: 'Glas drüber, wenn sie stillhält!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const area = { x0: R.x + 56, x1: R.x + R.w - 56, y0: R.y + 120, y1: R.y + 360 };
      const runV = lerp(90, 135, d), stopDur = lerp(1.05, 0.65, d), catchR = lerp(54, 44, d);
      const sp = { x: R.x + R.w / 2, y: R.y + 250, dir: rnd(0, TAU), mode: 'run', timer: rnd(0.5, 0.8), t: 0 };
      const s = { t: 0, sp, glass: null, caught: false, ct: 0, misses: 0, touched: false };
      return {
        _s: s,
        update(dt) {
          s.t += dt; fx.update(dt);
          if (s.caught) { s.ct += dt; return; }
          sp.t += dt; sp.timer -= dt;
          if (sp.timer <= 0) {
            if (sp.mode === 'stop') { sp.mode = 'run'; sp.timer = rnd(0.65, 1.0); sp.dir += rnd(-1.6, 1.6); }
            else { sp.mode = 'stop'; sp.timer = stopDur; }
          }
          if (sp.mode !== 'stop') {
            const v = sp.mode === 'flee' ? 260 : runV;
            sp.dir += Math.sin(s.t * 3.1) * 2.2 * dt;
            const cx = (area.x0 + area.x1) / 2, cy = (area.y0 + area.y1) / 2;
            if (sp.x < area.x0 || sp.x > area.x1 || sp.y < area.y0 || sp.y > area.y1) {
              const want = Math.atan2(cy - sp.y, cx - sp.x); let da = want - sp.dir; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; sp.dir += da * Math.min(1, dt * 8);
            }
            sp.x += Math.cos(sp.dir) * v * dt; sp.y += Math.sin(sp.dir) * v * dt;
            sp.x = clamp(sp.x, area.x0 - 20, area.x1 + 20); sp.y = clamp(sp.y, area.y0 - 20, area.y1 + 20);
          }
          if (s.glass) {
            const g = s.glass; g.t += dt;
            if (!g.landed && g.t >= 0.15) {
              g.landed = true; sfx('click'); fx.puff(g.x, g.y + 40, 5);
              const dd = dist(g.x, g.y, sp.x, sp.y);
              if (dd < catchR && (sp.mode === 'stop' || dd < 20)) {
                s.caught = true; sp.x = lerp(sp.x, g.x, 0.6); sp.y = lerp(sp.y, g.y, 0.6); api.win(); sfx('pop');
                fx.spark(g.x, g.y - 30, 14); fx.word(g.x, g.y - 90, 'Hab dich!', C.good, 30);
              } else {
                s.misses++; sfx('squeak'); fx.word(g.x, g.y - 80, dd < catchR + 20 ? 'Zu schnell!' : 'Daneben!', '#ffffff', 24);
                sp.mode = 'flee'; sp.timer = 0.45; sp.dir = Math.atan2(sp.y - g.y, sp.x - g.x);
              }
            }
            if (!s.caught && g.landed && g.t > 0.6) s.glass = null;
          }
        },
        draw(ctx) {
          ctx.save();
          // Badfliesen
          tiles(ctx, R.x, R.y, R.w, R.h, 45, '#e3f4f6', '#f6fcfd', '#b9d9de');
          ctx.fillStyle = 'rgba(127,209,174,0.45)'; ctx.fillRect(R.x, R.y + 92, R.w, 10);
          // Handtuch + Haken
          rr(ctx, R.x + 14, R.y + 14, 90, 10, 5, '#cfd3de', 3);
          ctx.save(); ctx.translate(R.x + 59, R.y + 24); ctx.rotate(Math.sin(s.t * 1.2) * 0.02);
          rr(ctx, -34, 0, 68, 70, 8, C.accent, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(-32, 48, 64, 8); ctx.fillRect(-32, 60, 64, 4);
          ctx.restore();
          // Spiegel
          rr(ctx, R.x + R.w - 126, R.y + 10, 104, 70, 16, '#cdebf7', 3.5); seg(ctx, R.x + R.w - 106, R.y + 28, R.x + R.w - 88, R.y + 20, '#ffffff', 5); seg(ctx, R.x + R.w - 108, R.y + 42, R.x + R.w - 98, R.y + 37, '#ffffff', 4);
          rr(ctx, R.x + R.w - 140, R.y + 84, 132, 12, 5, '#ffffff', 3);
          rr(ctx, R.x + R.w - 128, R.y + 58, 22, 27, 5, C.babyAccent, 3);
          seg(ctx, R.x + R.w - 122, R.y + 60, R.x + R.w - 126, R.y + 40, C.patrick, 5); seg(ctx, R.x + R.w - 113, R.y + 60, R.x + R.w - 108, R.y + 42, C.accent, 5);
          rr(ctx, R.x + R.w - 52, R.y + 54, 24, 31, 7, '#ffb3c7', 3); rr(ctx, R.x + R.w - 45, R.y + 46, 10, 9, 2, '#ffffff', 2.5);
          // Abfluss + Seifenblasen
          for (let i = 0; i < 4; i++) { const bu = ((s.t * 0.25 + i * 0.27) % 1); ctx.save(); ctx.globalAlpha = 0.6 * (1 - bu); circ(ctx, R.x + 60 + i * 70 + Math.sin(s.t + i) * 10, R.y + R.h - 80 - bu * 300, 6 + i * 2, 'rgba(255,255,255,0.4)', 2, '#9fd8ff'); ctx.restore(); }
          // Badewannenrand
          rr(ctx, R.x - 10, R.y + R.h - 70, R.w + 20, 90, 24, '#ffffff', 3.5);
          rr(ctx, R.x + 30, R.y + R.h - 62, 60, 14, 7, '#9fd8ff', 0);
          ctx.save(); ctx.translate(R.x + R.w - 70, R.y + R.h - 92);
          ell(ctx, 0, 14, 22, 14, 0, '#ffd84d', 3); circ(ctx, -10, -2, 11, '#ffd84d', 3); ctx.beginPath(); ctx.moveTo(-20, -2); ctx.lineTo(-30, 2); ctx.lineTo(-20, 5); paint(ctx, '#ff9a3c', 2.5); circ(ctx, -12, -5, 2, OL, 0);
          ctx.restore();
          // Zielring, wenn sie stillhält
          if (sp.mode === 'stop' && !s.caught) {
            const u = 1 - sp.timer / stopDur;
            ctx.save(); ctx.setLineDash([8, 8]); ctx.lineDashOffset = s.t * 40;
            ctx.beginPath(); ctx.arc(sp.x, sp.y, catchR + 6 - u * 10, 0, TAU); stroke(ctx, 4, C.good); ctx.restore();
            text(ctx, 'JETZT!', sp.x, sp.y - 62, { size: 18, color: C.good, outline: '#ffffff', olw: 5, weight: 900 });
          }
          // Spinne
          const run = sp.mode === 'stop' || s.caught ? 0 : 1;
          if (!s.caught) {
            // Faden nach oben, wenn sie flieht
            drawSpider(ctx, sp.x, sp.y, s.t, { run, lookX: Math.cos(sp.dir), scale: 1.25 });
            if (sp.mode === 'flee') text(ctx, 'Hihi!', sp.x + 30, sp.y - 46, { size: 16, color: '#ffffff', outline: OL, weight: 900 });
          }
          // Glas
          if (s.glass || s.caught) {
            const g = s.glass, u = clamp(g.t / 0.15, 0, 1);
            if (s.caught) {
              drawSpider(ctx, sp.x, sp.y, s.t, { run: 0, bow: s.ct > 0.3, noShadow: false, scale: 1.1 });
              // winkt
              if (s.ct > 0.2) { ctx.save(); ctx.translate(sp.x + 34, sp.y - 6); ctx.rotate(-0.8 + Math.sin(s.t * 12) * 0.5); seg(ctx, 0, 0, 0, -22, OL, 6); seg(ctx, 0, 0, 0, -22, '#5a4d6b', 3); ctx.restore(); }
              drawGlass(ctx, g.x, g.y, 1, 1);
              if (s.ct > 0.35) { const v = clamp((s.ct - 0.35) / 0.3, 0, 1); rr(ctx, g.x - 70 + (1 - v) * 160, g.y + 42, 140, 14, 4, '#fffaf0', 3); }
              fx.hearts && s.ct > 0.3 && s.ct < 0.34 && fx.hearts(g.x, g.y - 70, 3);
            } else {
              const lift = g.landed ? clamp((g.t - 0.35) / 0.25, 0, 1) : 1 - u;
              shadow(ctx, g.x, g.y + 48, 52 * (1 - lift * 0.4), 8, 0.25 * (1 - lift * 0.6));
              drawGlass(ctx, g.x, g.y - lift * 110, 1 + lift * 0.35, 1 - (g.landed ? lift : 0) * 0.7);
            }
          }
          if (!s.touched && sp.mode === 'stop' && !api.done) hand(ctx, sp.x + 18, sp.y + 22, 0.8, Math.sin(s.t * 10) > 0);
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done || s.caught || s.glass) return;
          s.touched = true;
          s.glass = { x: clamp(x, R.x + 50, R.x + R.w - 50), y: clamp(y, R.y + 80, R.y + R.h - 110), t: 0, landed: false };
          sfx('swipe');
        },
        move() {}, up() {}
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 8) TELEFONAT MIT DER SCHWIEGERMUTTER
  // ════════════════════════════════════════════════════════════════
  const MIL = ['…und dann hat die Nachbarin…', '…der Hund vom Huber, der…', '…früher hatten wir ja nix…', '…mein Knie, das zwickt…', '…und die Erbsen waren hart…', '…weißt du, die Tante Gerti…', '…und das Wetter erst…'];
  const PAT = ['Mhm.', 'Ja.', 'Genau.', 'Ach was!', 'Echt?', 'Mhm-mhm.', 'Klar.'];
  reg({
    id: 'phone', who: 'michaela', title: 'Telefonat mit Schwiegermama', instruction: 'Tipp „Mhm“ im Takt!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const iv = lerp(0.78, 0.62, d), win = lerp(0.22, 0.14, d), need = d < 0.5 ? 5 : 6, travel = 1.5;
      const beats = []; for (let bt = 1.15; bt < 7.2; bt += iv) beats.push({ t: bt, hit: false, miss: false, pop: 0 });
      const laneY = R.y + R.h - 58, tx = R.x + 66, sx0 = R.x + R.w + 30;
      const s = { t: 0, hits: 0, mil: G.randInt(0, MIL.length - 1), milT: 0, reply: null, replyT: 0, nod: spring(260, 10), huh: 0, hello: 0, won: false, wt: 0, tap: 0, touched: false };
      const nearest = () => { let b = null, bd = 1e9; for (const x of beats) { if (x.hit || x.miss) continue; const dd = Math.abs(x.t - s.t); if (dd < bd) { bd = dd; b = x; } } return [b, bd]; };
      return {
        _s: s, _beats: beats, _win: win,
        update(dt) {
          s.t += dt; fx.update(dt); s.nod.update(dt); s.huh = Math.max(0, s.huh - dt); s.hello = Math.max(0, s.hello - dt); s.tap = Math.max(0, s.tap - dt * 5);
          s.milT += dt; if (s.milT > 1.9) { s.milT = 0; s.mil = (s.mil + 1) % MIL.length; }
          if (s.reply) { s.replyT += dt; if (s.replyT > 0.7 && !s.won) s.reply = null; }
          if (s.won) s.wt += dt;
          for (const b of beats) { b.pop = Math.max(0, b.pop - dt * 3); if (!b.hit && !b.miss && s.t - b.t > win) { b.miss = true; if (!api.done) { s.hello = 0.8; } } }
        },
        draw(ctx) {
          ctx.save();
          // Wohnzimmerwand
          ctx.fillStyle = C.wallLiving; ctx.fillRect(R.x, R.y, R.w, R.h);
          stripes(ctx, R.x, R.y, R.w, R.h, 'rgba(255,255,255,0.3)', 16, 24);
          // Wanduhr mit rasender Zeit
          const ux = R.x + R.w - 52, uy = R.y + 126;
          circ(ctx, ux, uy, 30, '#ffffff', 3.5);
          for (let i = 0; i < 12; i++) { const a = i * TAU / 12; seg(ctx, ux + Math.cos(a) * 23, uy + Math.sin(a) * 23, ux + Math.cos(a) * 27, uy + Math.sin(a) * 27, OL, 2); }
          const ma = s.t * 4, ha = s.t * 0.4;
          seg(ctx, ux, uy, ux + Math.cos(ma - Math.PI / 2) * 20, uy + Math.sin(ma - Math.PI / 2) * 20, OL, 3);
          seg(ctx, ux, uy, ux + Math.cos(ha - Math.PI / 2) * 13, uy + Math.sin(ha - Math.PI / 2) * 13, OL, 4.5);
          circ(ctx, ux, uy, 3, C.accent, 0);
          // Gesprächsdauer
          const mins = 47 + Math.floor(s.t * 9), secs = Math.floor((s.t * 537) % 60);
          rr(ctx, R.x + R.w - 100, R.y + 162, 92, 26, 13, '#ffffff', 2.5);
          text(ctx, '1:' + String(mins % 60).padStart(2, '0') + ':' + String(secs).padStart(2, '0'), R.x + R.w - 54, R.y + 175, { size: 14, color: C.bad, weight: 900 });
          // Sofa-Lehne + Patrick
          rr(ctx, R.x - 10, R.y + 300, R.w + 20, 120, 26, C.sofa, 3.5);
          rr(ctx, R.x + 10, R.y + 318, R.w - 20, 30, 15, light(C.sofa, 0.15), 0);
          const px = R.x + 172, py = R.y + 236 + s.nod.x * 0.06;
          rr(ctx, px - 70, py + 60, 140, 120, 46, C.patrick, 3.5);
          rr(ctx, px + 20, py + 72, 34, 100, 17, C.patrickShade, 0);
          const lookUp = Math.sin(s.t * 1.3) > 0.4;
          drawPatrickHead(ctx, px, py, 74, { lid: s.huh > 0 ? 0 : 0.45, look: lookUp ? { x: 0.6, y: -0.8 } : { x: -0.2, y: 0.2 }, mouth: s.reply ? 'o' : 'bored', tilt: s.nod.x * 0.0015 - 0.06, brow: 0.2 });
          // Handy am Ohr
          ctx.save(); ctx.translate(px - 74, py + 6); ctx.rotate(-0.25);
          rr(ctx, -16, -40, 32, 76, 8, '#2b2233', 3); rr(ctx, -11, -33, 22, 58, 4, '#6aa8ff', 0);
          ctx.restore();
          circ(ctx, px - 60, py + 30, 15, C.skin, 3);
          // Schallwellen
          for (let i = 0; i < 3; i++) { const u = ((s.t * 1.6 + i / 3) % 1); ctx.save(); ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.arc(px - 92, py - 20, 10 + u * 26, -2.6, -1.4); stroke(ctx, 3, '#ffffff'); ctx.restore(); }
          // Schwiegermama-Blase
          const msg = s.hello > 0 ? 'Hallo?! Bist du noch dran?' : (s.huh > 0 ? 'Wie bitte?!' : MIL[s.mil]);
          const chars = s.hello > 0 || s.huh > 0 ? msg.length : Math.floor(clamp(s.milT / 0.9, 0, 1) * msg.length);
          bubble(ctx, R.x + 12, R.y + 14, R.w - 24, 70, px - 96, py - 54, { fill: s.hello > 0 || s.huh > 0 ? '#ffe1d6' : '#ffffff' });
          text(ctx, msg.slice(0, Math.max(1, chars)), R.x + 26, R.y + 56, { size: 19, color: OL, align: 'left', weight: 800, maxW: R.w - 52 });
          text(ctx, 'Schwiegermama:', R.x + 26, R.y + 31, { size: 13, color: C.inkSoft, align: 'left', weight: 900 });
          // Patricks Antwort
          if (s.reply) {
            const sc = Math.max(0.05, G.easeOutBack(clamp(s.replyT / 0.15, 0, 1)));
            bubble(ctx, px + 78, py - 24, s.reply.length > 8 ? 124 : 96, 42, px + 56, py + 4, { scale: sc, text: s.reply, size: 19 });
          }
          // Treffer-Anzeige
          rr(ctx, R.x + 4, laneY - 76, R.w - 8, 118, 22, 'rgba(43,34,51,0.55)', 0);
          for (let i = 0; i < need; i++) {
            const hx = R.x + R.w / 2 - (need - 1) * 17 + i * 34, hy = laneY - 52;
            circ(ctx, hx, hy, 12, i < s.hits ? C.good : 'rgba(255,255,255,0.75)', 3);
            if (i < s.hits) { ctx.beginPath(); ctx.moveTo(hx - 5, hy); ctx.lineTo(hx - 1, hy + 4); ctx.lineTo(hx + 6, hy - 4); stroke(ctx, 3, '#ffffff'); }
          }
          // Taktspur
          rr(ctx, R.x + 10, laneY - 28, R.w - 20, 56, 28, 'rgba(43,34,51,0.8)', 3);
          const tp = 1 + s.tap * 0.15;
          circ(ctx, tx, laneY, 30 * tp, C.good, 3.5);
          circ(ctx, tx, laneY, 30 * tp, null, 3, '#ffffff');
          text(ctx, 'Mhm', tx, laneY + 1, { size: 17, color: '#ffffff', weight: 900, outline: OL, olw: 4 });
          for (const b of beats) {
            const dt2 = b.t - s.t; if (dt2 > travel || (b.hit && b.pop <= 0) || (b.miss && s.t - b.t > 0.5)) continue;
            const bx = tx + (dt2 / travel) * (sx0 - tx);
            if (b.hit) { ctx.save(); ctx.globalAlpha = b.pop; circ(ctx, tx, laneY, 30 + (1 - b.pop) * 26, null, 5, C.baby); ctx.restore(); continue; }
            ctx.save(); if (b.miss) ctx.globalAlpha = clamp(1 - (s.t - b.t) * 2, 0, 1);
            rr(ctx, bx - 24, laneY - 16, 48, 32, 14, b.miss ? '#b3a9bd' : '#ffffff', 3);
            for (let k = -1; k <= 1; k++) circ(ctx, bx + k * 10, laneY, 3.5, OL, 0);
            ctx.restore();
          }
          if (!s.touched && !api.done) { const [b, bd] = nearest(); if (b && bd < 0.5) hand(ctx, tx + 22, laneY + 24, 0.75, bd < 0.12); }
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done) return;
          s.touched = true; s.tap = 1;
          const [b, bd] = nearest();
          if (b && bd <= win) {
            b.hit = true; b.pop = 1; s.hits++; sfx(bd < win * 0.4 ? 'pop' : 'tap'); s.nod.kick(500);
            s.reply = G.pick(PAT); s.replyT = 0; fx.spark(tx, laneY, 8);
            fx.word(tx + 70, laneY - 50, bd < win * 0.4 ? 'Perfekt!' : 'Gut!', bd < win * 0.4 ? C.baby : '#ffffff', 20);
            if (s.hits >= need && !s.won) { s.won = true; api.win(); s.reply = 'Tschüss, Mama!'; s.replyT = 0; fx.hearts(R.x + R.w / 2, R.y + 120, 4); }
          } else {
            s.hits = Math.max(0, s.hits - 1); s.huh = 0.7; sfx('squeak'); fx.cross(tx, laneY - 40, 16); fx.word(tx + 70, laneY - 50, 'Zu früh!', '#ffffff', 18);
          }
        },
        move() {}, up() {}
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 9) GEMEINSAM SERIE SCHAUEN
  // ════════════════════════════════════════════════════════════════
  reg({
    id: 'series', who: 'michaela', title: 'Gemeinsam Serie schauen', instruction: 'Augen fallen zu? Schnell tippen!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const epLen = lerp(4.6, 5.4, d), rate = lerp(0.3, 0.38, d), tapAmt = lerp(0.17, 0.16, d);
      const s = { t: 0, lid: 0.12, eyes: spring(260, 9), won: false, lost: false, et: 0, yawn: 0, nextYawn: rnd(1.4, 2.2), zt: 0, touched: false };
      const SUBS = ['Rodrigo… ich muss dir was sagen…', 'Ich bin deine Zwillingsschwester!', 'NEIN! Das kann nicht sein!', '*dramatische Musik*'];
      return {
        _s: s,
        update(dt) {
          s.t += dt; fx.update(dt); s.eyes.update(dt);
          if (s.won || s.lost) { s.et += dt; if (s.won) s.lid = Math.max(0, s.lid - dt * 4); else s.lid = Math.min(1, s.lid + dt * 2); if (s.lost) { s.zt += dt; if (s.zt > 0.4) { s.zt = 0; fx.zzz(R.x + R.w / 2 + 110, R.y + 250); } } return; }
          if (api.done) return;
          s.nextYawn -= dt;
          if (s.nextYawn <= 0) { s.yawn = 0.5; s.nextYawn = rnd(1.5, 2.3); fx.word(R.x + R.w / 2 + 120, R.y + 230, 'Gäähn…', '#ffffff', 20); }
          const extra = s.yawn > 0 ? 0.5 : 0; s.yawn = Math.max(0, s.yawn - dt);
          s.lid += (rate * (1 + 0.45 * Math.sin(s.t * 2.4)) + extra) * dt;
          if (s.lid > 0.7) { s.zt += dt; if (s.zt > 0.5) { s.zt = 0; fx.zzz(R.x + R.w / 2 + 110, R.y + 250); } }
          if (s.lid >= 1) { s.lid = 1; s.lost = true; api.lose(); sfx('lose'); fx.word(R.x + R.w / 2 + 40, R.y + 230, 'Schnarch!', '#ffffff', 26); }
          else if (s.t >= epLen) { s.won = true; api.win(); sfx('pop'); fx.hearts(R.x + 40, R.y + 330, 4); }
        },
        draw(ctx) {
          ctx.save();
          const cx = R.x + R.w / 2;
          // abendliches Wohnzimmer
          ctx.fillStyle = dark(C.wallLiving, 0.45); ctx.fillRect(R.x, R.y, R.w, R.h);
          stripes(ctx, R.x, R.y, R.w, R.h, 'rgba(255,255,255,0.06)', 18, 22);
          // TV
          const tvx = R.x + 36, tvy = R.y + 18, tvw = R.w - 72, tvh = 168;
          const glow = ctx.createRadialGradient(cx, tvy + tvh / 2, 40, cx, tvy + tvh / 2, 300);
          glow.addColorStop(0, 'rgba(255,150,200,0.35)'); glow.addColorStop(1, 'rgba(255,150,200,0)');
          ctx.fillStyle = glow; ctx.fillRect(R.x, R.y, R.w, R.h);
          rr(ctx, tvx - 8, tvy - 8, tvw + 16, tvh + 16, 12, C.tv, 3.5);
          ctx.save(); G.roundRect(ctx, tvx, tvy, tvw, tvh, 6); ctx.clip();
          if (!s.won) {
            const g = ctx.createLinearGradient(0, tvy, 0, tvy + tvh); g.addColorStop(0, '#ff9a8a'); g.addColorStop(1, '#8a4fd6');
            ctx.fillStyle = g; ctx.fillRect(tvx, tvy, tvw, tvh);
            circ(ctx, cx, tvy + tvh * 0.7, 46, '#ffd27a', 0);
            ctx.fillStyle = '#4a2a6b'; ctx.fillRect(tvx, tvy + tvh * 0.72, tvw, tvh);
            const k = clamp(s.t / epLen, 0, 1), gapX = lerp(60, 24, k);
            // zwei Silhouetten
            for (const sx of [-1, 1]) {
              const hx = cx + sx * gapX;
              circ(ctx, hx, tvy + 84, 20, '#2b1a3d', 0); rr(ctx, hx - 24, tvy + 100, 48, 70, 18, '#2b1a3d', 0);
              if (sx < 0) { ctx.beginPath(); ctx.moveTo(hx - 18, tvy + 74); ctx.quadraticCurveTo(hx - 30, tvy + 110, hx - 24, tvy + 130); ctx.lineTo(hx - 12, tvy + 90); ctx.fillStyle = '#2b1a3d'; ctx.fill(); }
            }
            heart(ctx, cx, tvy + 46 + Math.sin(s.t * 4) * 4, 10 + k * 6, C.accent, 2);
            ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(tvx, tvy + tvh - 44, tvw, 22);
            text(ctx, SUBS[Math.min(SUBS.length - 1, Math.floor(s.t / epLen * SUBS.length))], cx, tvy + tvh - 33, { size: 13, color: '#ffffff', weight: 800, maxW: tvw - 10 });
            ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(tvx, tvy + tvh - 8, tvw, 8);
            ctx.fillStyle = C.accent; ctx.fillRect(tvx, tvy + tvh - 8, tvw * k, 8);
            text(ctx, 'Staffel 9 · Folge 14', tvx + 8, tvy + 14, { size: 11, color: '#ffffff', align: 'left', weight: 800 });
          } else {
            ctx.fillStyle = '#16121f'; ctx.fillRect(tvx, tvy, tvw, tvh);
            text(ctx, 'ENDE', cx, tvy + 50, { size: 34, color: '#ffffff', weight: 900 });
            rr(ctx, cx - 100, tvy + 92, 200, 50, 12, C.accent, 3);
            text(ctx, 'Nächste Folge in ' + Math.max(1, 5 - Math.floor(s.et * 3)) + '…', cx, tvy + 117, { size: 17, color: '#ffffff', weight: 900 });
          }
          ctx.restore();
          // Sofa
          rr(ctx, R.x - 20, R.y + 300, R.w + 40, 200, 40, C.sofa, 3.5);
          rr(ctx, R.x - 20, R.y + 300, R.w + 40, 40, 20, light(C.sofa, 0.12), 3);
          // Michaela lehnt an
          const lid = s.lid, nodT = lid > 0.6 ? (lid - 0.6) * 0.5 : 0;
          drawMichaelaHead(ctx, R.x + 86, R.y + 330, 52, { tilt: 0.32, part: 'back' });
          rr(ctx, R.x + 4, R.y + 382, 130, 140, 50, C.michaela, 3.5);
          rr(ctx, R.x + 84, R.y + 394, 30, 110, 15, C.michaelaShade, 0);
          drawMichaelaHead(ctx, R.x + 86, R.y + 330, 52, { tilt: 0.32, part: 'front' });
          if (!s.lost) heart(ctx, R.x + 60, R.y + 248 + Math.sin(s.t * 3) * 5, 10, C.accent);
          // Patrick
          const px = cx + 62, py = R.y + 300 + nodT * 60 + Math.sin(s.t * 2) * 1.5;
          rr(ctx, px - 80, py + 66, 160, 140, 50, C.patrick, 3.5);
          rr(ctx, px + 26, py + 80, 34, 110, 17, C.patrickShade, 0);
          const pop = s.eyes.x * 0.004;
          drawPatrickHead(ctx, px, py, 82, { lid: lid, eyeScale: 1 + clamp(pop, 0, 0.35) + (s.won ? 0.25 : 0), pupil: s.won ? 0.6 : 1, mouth: s.won ? 'o' : (lid > 0.7 ? 'o' : 'flat'), mouthOpen: s.won ? 1.6 : 0.6, tilt: nodT * 0.5 + 0.04, look: { x: 0, y: -0.6 } });
          // Popcorn
          const bx = cx + 30, byy = R.y + R.h - 40;
          for (let i = 0; i < 9; i++) circ(ctx, bx - 40 + (i * 37) % 80, byy - 52 + ((i * 13) % 14), 10, '#fff3c4', 2.5);
          ctx.beginPath(); ctx.moveTo(bx - 58, byy - 44); ctx.lineTo(bx + 58, byy - 44); ctx.lineTo(bx + 44, byy + 40); ctx.lineTo(bx - 44, byy + 40); ctx.closePath(); paint(ctx, '#ffffff', 3.5);
          ctx.save(); ctx.clip(); ctx.fillStyle = C.bad; for (let i = -3; i <= 3; i++) ctx.fillRect(bx + i * 30 - 7, byy - 50, 14, 100); ctx.restore();
          ctx.beginPath(); ctx.moveTo(bx - 58, byy - 44); ctx.lineTo(bx + 58, byy - 44); ctx.lineTo(bx + 44, byy + 40); ctx.lineTo(bx - 44, byy + 40); ctx.closePath(); stroke(ctx, 3.5);
          // Müdigkeits-Anzeige
          const mw = 110, mx = R.x + 62, my = R.y + R.h - 32;
          rr(ctx, mx, my, mw, 18, 9, 'rgba(255,255,255,0.85)', 3);
          rr(ctx, mx + 3, my + 3, Math.max(10, (mw - 6) * lid), 12, 6, lid > 0.7 ? C.bad : (lid > 0.45 ? C.warn : C.good), 0);
          text(ctx, 'müde', mx - 26, my + 9, { size: 15, color: '#ffffff', weight: 900, outline: OL, olw: 4 });
          if (s.won) bubble(ctx, R.x + 12, R.y + 206, 168, 42, R.x + 70, R.y + 280, { text: 'Noch eine Folge?', size: 18, scale: Math.max(0.05, G.easeOutBack(clamp(s.et / 0.2, 0, 1))) });
          if (!s.touched && !api.done && lid > 0.35) hand(ctx, px + 40, py + 10, 0.85, Math.sin(s.t * 14) > 0);
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done) return;
          s.touched = true;
          s.lid = Math.max(0, s.lid - tapAmt); s.eyes.kick(90); sfx('tap');
          const px = R.x + R.w / 2 + 62;
          fx.spark(px + G.pick([-27, 27]), R.y + 302, 4, ['#ffffff', '#fff3a0']);
          if (Math.random() < 0.3) fx.word(px, R.y + 230, G.pick(['Bin wach!', 'Spannend!', 'Hellwach!']), '#ffffff', 18);
        },
        move() {}, up() {}
      };
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 10) SOFA UMSTELLEN
  // ════════════════════════════════════════════════════════════════
  function drawSofa(ctx, x, y, w, t, shake) {
    ctx.save(); ctx.translate(x + shake, y);
    shadow(ctx, 0, 0, w / 2 + 6, 9, 0.25);
    rr(ctx, -w / 2 + 12, -8, 10, 12, 3, C.woodDark, 2.5); rr(ctx, w / 2 - 22, -8, 10, 12, 3, C.woodDark, 2.5);
    rr(ctx, -w / 2 + 10, -96, w - 20, 60, 18, C.sofa, 3.5);
    rr(ctx, -w / 2 + 18, -60, w - 36, 52, 10, C.sofaDark, 3.5);
    rr(ctx, -w / 2 + 22, -66, (w - 44) / 2, 26, 10, light(C.sofa, 0.12), 3);
    rr(ctx, 0, -66, (w - 44) / 2, 26, 10, light(C.sofa, 0.12), 3);
    rr(ctx, -w / 2, -72, 26, 66, 12, C.sofa, 3.5); rr(ctx, w / 2 - 26, -72, 26, 66, 12, C.sofa, 3.5);
    // Kissen
    ctx.save(); ctx.translate(-w / 2 + 44, -78); ctx.rotate(-0.2); rr(ctx, -16, -16, 32, 32, 10, C.baby, 3); ctx.restore();
    ctx.restore();
  }
  reg({
    id: 'sofa', who: 'michaela', title: 'Sofa umstellen', instruction: 'Schieb bis zum X und lass los!', duration: 7,
    create(api) {
      const R = api.rect, d = clamp(api.difficulty || 0, 0, 1), fx = makeFx(), sfx = mkSfx(api);
      const groundY = R.y + 382, sofaW = 150;
      const target = R.x + 102, zone = lerp(30, 18, d), vmax = lerp(72, 92, d), acc = 240, fric = 420;
      const tvX = R.x + R.w - 58;
      const s = { t: 0, x: R.x + 220, v: 0, hold: false, dir: -1, stillT: 0, won: false, wt: 0, step: 0, grunt: 0, touched: false, shake: 0 };
      const inZone = () => Math.abs(s.x - target) <= zone;
      return {
        _s: s, _target: target, _zone: zone,
        update(dt) {
          s.t += dt; fx.update(dt);
          if (s.won) { s.wt += dt; s.v = 0; return; }
          if (s.hold && !api.done) {
            s.v += s.dir * acc * dt; s.v = clamp(s.v, -vmax, vmax);
            s.step += dt; if (s.step > 0.32) { s.step = 0; sfx('step'); fx.puff(s.x - s.dir * -sofaW / 2, groundY - 2, 2, 'rgba(255,246,232,0.9)'); }
            s.grunt += dt; if (s.grunt > 1.1) { s.grunt = 0; fx.word(s.x, groundY - 125, G.pick(['Hnnngh!', 'Uff!', 'Hau ruck!']), '#ffffff', 22); }
          } else {
            const dec = fric * dt; s.v = Math.abs(s.v) <= dec ? 0 : s.v - Math.sign(s.v) * dec;
          }
          s.x += s.v * dt;
          const minX = R.x + sofaW / 2 + 6, maxX = R.x + R.w - sofaW / 2 - 50;
          if (s.x < minX) { s.x = minX; if (s.v < -20) { fx.word(s.x, groundY - 140, 'Rums!', '#ffffff', 22); sfx('click'); } s.v = 0; }
          if (s.x > maxX) { s.x = maxX; s.v = 0; }
          s.shake = s.hold ? Math.sin(s.t * 50) * 1.2 : 0;
          if (!s.hold && inZone() && Math.abs(s.v) < 4 && !api.done) {
            s.stillT += dt;
            if (s.stillT > 0.25) { s.won = true; api.win(); sfx('pop'); fx.spark(s.x, groundY - 60, 18); fx.word(s.x, groundY - 105, 'Perfekt, Schatz!', C.good, 26); }
          } else s.stillT = 0;
        },
        draw(ctx) {
          ctx.save();
          const fy = R.y + 300;
          ctx.fillStyle = C.wallLiving; ctx.fillRect(R.x, R.y, R.w, fy - R.y);
          stripes(ctx, R.x, R.y, R.w, fy - R.y, 'rgba(255,255,255,0.3)', 16, 24);
          planks(ctx, R.x, fy, R.w, R.h, C.floor, C.floorDark, 30); baseboard(ctx, R.x, fy, R.w);
          // Fenster + Bild
          rr(ctx, R.x + 30, R.y + 92, 90, 110, 8, C.sky23, 3.5); seg(ctx, R.x + 75, R.y + 92, R.x + 75, R.y + 202, OL, 3); seg(ctx, R.x + 30, R.y + 147, R.x + 120, R.y + 147, OL, 3);
          circ(ctx, R.x + 52, R.y + 116, 9, '#fff3c4', 0);
          rr(ctx, R.x + 160, R.y + 110, 54, 42, 5, C.wood, 3); rr(ctx, R.x + 166, R.y + 116, 42, 30, 3, '#b8e0c8', 0);
          // TV rechts an der Wand, Lowboard mit Konsole
          const tvY = R.y + 116;
          const tg = ctx.createRadialGradient(tvX, tvY + 40, 10, tvX, tvY + 40, 130);
          tg.addColorStop(0, 'rgba(106,168,255,0.35)'); tg.addColorStop(1, 'rgba(106,168,255,0)'); ctx.fillStyle = tg; ctx.fillRect(tvX - 140, tvY - 90, 280, 260);
          rr(ctx, tvX - 54, tvY, 108, 78, 8, C.tv, 3.5);
          rr(ctx, tvX - 47, tvY + 7, 94, 64, 4, '#2a3d7a', 0);
          ctx.save(); G.roundRect(ctx, tvX - 47, tvY + 7, 94, 64, 4); ctx.clip();
          ctx.fillStyle = '#ff9a5a'; ctx.fillRect(tvX - 47, tvY + 48, 94, 23);
          for (let i = 0; i < 4; i++) rr(ctx, tvX - 40 + i * 22, tvY + 30 - (i % 2) * 10, 14, 40, 2, '#1d2147', 0);
          ctx.restore();
          text(ctx, 'GTA 6', tvX, tvY + 30, { size: 22, color: '#ffffff', weight: 900, outline: C.accent, olw: 5, rot: -0.08 });
          rr(ctx, tvX - 46, groundY - 44, 92, 44, 6, C.wood, 3.5); seg(ctx, tvX, groundY - 44, tvX, groundY, OL, 2.5);
          circ(ctx, tvX - 10, groundY - 22, 3, OL, 0); circ(ctx, tvX + 10, groundY - 22, 3, OL, 0);
          rr(ctx, tvX - 30, groundY - 58, 40, 14, 4, '#f3f3f7', 3); circ(ctx, tvX + 2, groundY - 51, 2.5, C.tvGlow, 0);
          // Zielmarkierung (Klebeband)
          const ok = inZone();
          ctx.save(); ctx.translate(target, groundY + 20); ctx.scale(1, 0.42);
          ctx.setLineDash([16, 10]);
          G.roundRect(ctx, -sofaW / 2 - zone, -40, sofaW + zone * 2, 80, 12); stroke(ctx, 9, ok ? C.good : C.warn);
          ctx.setLineDash([]);
          seg(ctx, -22, -24, 22, 24, ok ? C.good : C.bad, 12); seg(ctx, 22, -24, -22, 24, ok ? C.good : C.bad, 12);
          ctx.restore();
          // Pfeil
          if (!s.won) {
            const ax = target, ay = groundY + 70 + Math.sin(s.t * 6) * 4;
            text(ctx, 'HIER', ax, ay, { size: 18, color: '#ffffff', outline: OL, weight: 900 });
          }
          // Sofa + Patrick
          drawSofa(ctx, s.x, groundY, sofaW, s.t, s.shake);
          const pushing = s.hold && !s.won;
          const side = s.dir < 0 ? 1 : -1;
          const pxp = s.x + side * (sofaW / 2 + 16);
          patrickFull(ctx, pxp, groundY + 4, { t: s.t, pose: s.won ? 'sad' : (pushing ? 'sneak' : 'idle'), facing: -side, scale: 0.92 });
          // TV-Abstand (die Pointe)
          const m = Math.max(0, (tvX - s.x) / 60);
          rr(ctx, R.x + R.w - 150, R.y + 12, 138, 52, 14, '#ffffff', 3);
          text(ctx, 'Abstand zum TV', R.x + R.w - 81, R.y + 28, { size: 12, color: C.inkSoft, weight: 900 });
          text(ctx, m.toFixed(1).replace('.', ',') + ' m', R.x + R.w - 81, R.y + 49, { size: 20, color: m > 2.6 ? C.bad : OL, weight: 900 });
          if (s.won && s.wt > 0.2) bubble(ctx, R.x + 110, groundY - 222, 150, 40, pxp - 8, groundY - 160, { text: 'Mein Fernseher…', size: 16, scale: Math.max(0.05, G.easeOutBack(clamp((s.wt - 0.2) / 0.2, 0, 1))) });
          else if (!s.won && s.touched && s.x < target + zone + 50) bubble(ctx, R.x + 14, R.y + 14, 170, 40, R.x + 40, R.y + 70, { text: s.hold ? 'Noch ein Stück…' : (ok ? 'Genau so!' : 'Zu weit!'), size: 16, fill: '#ffe9df' });
          if (!s.touched && !api.done) hand(ctx, s.x + 50, groundY - 40, 0.85, Math.sin(s.t * 5) > 0);
          fx.draw(ctx);
          ctx.restore();
        },
        down(x, y) {
          if (api.done || s.won) return;
          s.touched = true; s.hold = true; s.dir = x >= s.x ? -1 : 1; s.grunt = 0.7; sfx('step');
        },
        move(x, y) { },
        up() { s.hold = false; }
      };
    }
  });
})();
