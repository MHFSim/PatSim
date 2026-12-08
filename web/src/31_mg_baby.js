// 31_mg_baby.js – 8 Baby-Minispiele für „Gleich, Schatz!“ (Agent MG-BABY)
// ids: diaper, bottle, burp, rock, pacifier, feed, toys, lullaby  (who: 'baby')
// Klassisches Script, alles hängt an G. Gezeichnet wird nur innerhalb von api.rect.
(function () {
  'use strict';
  const C = G.COLORS, OL = C.outline, TAU = Math.PI * 2;
  const clamp = G.clamp, lerp = G.lerp, rand = G.rand;
  const BN = () => G.BABY_NAME || 'Baby';
  const MOUTH = '#8c2f45', TONGUE = '#ff8fa3', MUSH = '#f2c879', MUSH_D = '#d9a64e', MILK = '#fff8ea';
  const BLUE = '#6aa8ff', PINK = '#ff8fb8', LILAC = '#b49cf0';

  // ───────────────────────── Zeichen-Helfer ─────────────────────────
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function rr(ctx, x, y, w, h, r) { G.roundRect(ctx, x, y, w, h, r); }
  function ink(ctx, w) { ctx.lineWidth = w || 3; ctx.strokeStyle = OL; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  function fs(ctx, fill, w) { ctx.fillStyle = fill; ctx.fill(); ink(ctx, w); }
  // Cel-Shading: Schattenton füllen, Grundton leicht nach oben-links versetzt darüber, dann Umriss
  function shade(ctx, pathFn, base, shadeCol, dx, dy, w) {
    ctx.save();
    pathFn(); ctx.fillStyle = shadeCol; ctx.fill(); ctx.clip();
    ctx.translate(-dx, -dy); pathFn(); ctx.fillStyle = base; ctx.fill();
    ctx.restore();
    pathFn(); ink(ctx, w);
  }
  function gloss(ctx, x, y, rx, ry, rot, a) {
    ctx.save(); ctx.globalAlpha = a == null ? 0.45 : a; ell(ctx, x, y, rx, ry, rot); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  }
  // Gliedmaße als Kapsel mit Umriss (pts: [[x,y],[cx,cy],[x,y]] oder 2 Punkte)
  function limb(ctx, pts, w, fill) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    else for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = OL; ctx.lineWidth = w + 6; ctx.stroke();
    ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.stroke();
    ctx.restore();
  }
  function star5Path(ctx, x, y, R, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
  }
  function star4Path(ctx, x, y, R, rot) {
    const r = R * 0.32; ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 4, rad = i % 2 ? r : R;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
  }
  function heartPath(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.38);
    ctx.bezierCurveTo(x - s * 0.62, y - s * 0.02, x - s * 0.4, y - s * 0.58, x, y - s * 0.22);
    ctx.bezierCurveTo(x + s * 0.4, y - s * 0.58, x + s * 0.62, y - s * 0.02, x, y + s * 0.38);
    ctx.closePath();
  }
  function moonPath(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.35, Math.PI * 1.65, false);
    ctx.arc(x + r * 0.45, y - r * 0.12, r * 0.78, Math.PI * 1.5, Math.PI * 0.45, true); ctx.closePath();
  }
  function cloudPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.arc(x - s * 0.32, y + s * 0.06, s * 0.26, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(x - s * 0.06, y - s * 0.14, s * 0.3, Math.PI * 1.05, Math.PI * 1.85);
    ctx.arc(x + s * 0.28, y - s * 0.02, s * 0.26, Math.PI * 1.3, Math.PI * 0.5);
    ctx.closePath();
  }
  function notePath(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y);
    ell(ctx, -s * 0.18, s * 0.28, s * 0.2, s * 0.15, -0.4); fs(ctx, col, 2.5);
    ctx.beginPath(); ctx.moveTo(-s * 0.01, s * 0.26); ctx.lineTo(-s * 0.01, -s * 0.4);
    ctx.quadraticCurveTo(s * 0.3, -s * 0.28, s * 0.3, -s * 0.05); ink(ctx, 3);
    ctx.restore();
  }
  function label(ctx, str, x, y, size, fill, o) {
    o = o || {};
    ctx.save();
    ctx.font = (o.weight || 800) + ' ' + size + 'px ' + G.FONT;
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
    if (o.outline !== false) {
      ctx.lineJoin = 'round'; ctx.lineWidth = o.lw || Math.max(3, size * 0.22);
      ctx.strokeStyle = o.outline || OL; ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = fill; ctx.fillText(str, x, y);
    ctx.restore();
  }
  // Comic-Sprechblase, mittig bei x,y, Spitze nach (tx,ty), k = Pop 0..1
  function bubble(ctx, str, x, y, size, tx, ty, k) {
    k = clamp(k == null ? 1 : k, 0, 1);
    const sc = G.easeOutBack(k);
    if (sc <= 0.01) return;
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.font = '800 ' + size + 'px ' + G.FONT;
    const w = ctx.measureText(str).width + size * 1.1, h = size * 1.7;
    const lx = (tx - x) / sc, ly = (ty - y) / sc;
    const tail = () => {
      ctx.beginPath(); const bx = clamp(lx * 0.3, -w * 0.3, w * 0.3);
      ctx.moveTo(bx - size * 0.35, 0); ctx.lineTo(lx, ly); ctx.lineTo(bx + size * 0.35, 0); ctx.closePath();
    };
    const box = () => rr(ctx, -w / 2, -h / 2, w, h, h * 0.45);
    ctx.lineJoin = 'round'; ctx.strokeStyle = OL; ctx.lineWidth = 6;
    tail(); ctx.stroke(); box(); ctx.stroke();
    ctx.fillStyle = '#fff'; tail(); ctx.fill(); box(); ctx.fill();
    ctx.fillStyle = OL; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(str, 0, size * 0.06);
    ctx.restore();
  }
  function checkmark(ctx, x, y, r, k) {
    const sc = G.easeOutBack(clamp(k == null ? 1 : k, 0, 1));
    if (sc <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    circ(ctx, 0, 0, r); fs(ctx, C.good, 3);
    ctx.beginPath(); ctx.moveTo(-r * 0.45, 0); ctx.lineTo(-r * 0.1, r * 0.35); ctx.lineTo(r * 0.5, -r * 0.35);
    ctx.lineWidth = r * 0.3; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  function crossmark(ctx, x, y, r, k) {
    const sc = G.easeOutBack(clamp(k == null ? 1 : k, 0, 1));
    if (sc <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    circ(ctx, 0, 0, r); fs(ctx, C.bad, 3);
    ctx.beginPath(); ctx.moveTo(-r * 0.38, -r * 0.38); ctx.lineTo(r * 0.38, r * 0.38);
    ctx.moveTo(r * 0.38, -r * 0.38); ctx.lineTo(-r * 0.38, r * 0.38);
    ctx.lineWidth = r * 0.28; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }
  // Große Cartoon-Taste
  function bigButton(ctx, x, y, w, h, fill, fillShade, pressed) {
    const p = pressed ? 5 : 0;
    rr(ctx, x, y + 7, w, h, Math.min(22, h / 2)); ctx.fillStyle = OL; ctx.fill();
    rr(ctx, x, y + p, w, h, Math.min(22, h / 2)); fs(ctx, fillShade, 3);
    rr(ctx, x + 4, y + p + 3, w - 8, h - 12, Math.min(18, h / 2 - 4)); ctx.fillStyle = fill; ctx.fill();
    gloss(ctx, x + w * 0.3, y + p + h * 0.22, w * 0.18, h * 0.08, -0.1, 0.5);
  }

  // ───────────────────────── Hintergründe ─────────────────────────
  function wallpaper(ctx, w, h, base, motif, mcol, alpha) {
    ctx.fillStyle = base; ctx.fillRect(-12, -12, w + 24, h + 24);
    ctx.save(); ctx.globalAlpha = alpha == null ? 0.3 : alpha; ctx.fillStyle = mcol;
    for (let row = 0; row * 38 < h + 38; row++) {
      for (let col = -1; col * 44 < w + 44; col++) {
        const px = col * 44 + (row % 2) * 22 + 12, py = row * 38 + 16;
        if (motif === 'star') { star5Path(ctx, px, py, 6, 2.7, 0); ctx.fill(); }
        else if (motif === 'heart') { heartPath(ctx, px, py, 11); ctx.fill(); }
        else if (motif === 'cloud') { cloudPath(ctx, px, py, 16); ctx.fill(); }
        else if (motif === 'dot') { circ(ctx, px, py, 3.2); ctx.fill(); }
        else if (motif === 'stripe') { ctx.fillRect(col * 44, 0, 14, h); }
      }
    }
    ctx.restore();
  }
  function woodFloor(ctx, y, w, h) {
    ctx.fillStyle = C.floor; ctx.fillRect(-12, y, w + 24, h - y + 12);
    ctx.save(); ctx.strokeStyle = C.floorDark; ctx.lineWidth = 2; ctx.globalAlpha = 0.55;
    for (let yy = y + 20, i = 0; yy < h + 12; yy += 22, i++) {
      ctx.beginPath(); ctx.moveTo(-12, yy); ctx.lineTo(w + 12, yy); ctx.stroke();
      for (let xx = (i % 2) * 60 + 20; xx < w + 12; xx += 120) { ctx.beginPath(); ctx.moveTo(xx, yy - 22); ctx.lineTo(xx, yy); ctx.stroke(); }
    }
    ctx.restore();
    // Fußleiste
    ctx.fillStyle = C.cream; ctx.fillRect(-12, y - 10, w + 24, 12);
    ctx.beginPath(); ctx.moveTo(-12, y - 10); ctx.lineTo(w + 12, y - 10); ctx.moveTo(-12, y + 2); ctx.lineTo(w + 12, y + 2); ink(ctx, 2.5);
  }
  function nightWindow(ctx, x, y, w, h, t) {
    rr(ctx, x - 6, y - 6, w + 12, h + 12, 12); fs(ctx, C.cream, 3);
    rr(ctx, x, y, w, h, 8);
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#141838'); g.addColorStop(1, '#2d3a78');
    ctx.fillStyle = g; ctx.fill(); ink(ctx, 2.5);
    ctx.save(); rr(ctx, x, y, w, h, 8); ctx.clip();
    for (let i = 0; i < 7; i++) {
      const sx = x + ((i * 53) % w), sy = y + ((i * 37) % h), tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      ctx.globalAlpha = 0.4 + 0.6 * tw; star4Path(ctx, sx, sy, 3 + tw * 2); ctx.fillStyle = '#fff6c0'; ctx.fill();
    }
    ctx.globalAlpha = 1;
    moonPath(ctx, x + w * 0.62, y + h * 0.38, Math.min(w, h) * 0.22); fs(ctx, '#fff3b0', 2.5);
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2);
    ctx.lineWidth = 6; ctx.strokeStyle = C.cream; ctx.stroke(); ink(ctx, 1.5);
  }
  function vignette(ctx, w, h, a) {
    const g = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(20,16,40,0)'); g.addColorStop(1, 'rgba(20,16,40,' + a + ')');
    ctx.fillStyle = g; ctx.fillRect(-12, -12, w + 24, h + 24);
  }

  // ───────────────────────── Baby (eigene Zeichnung) ─────────────────────────
  function babyEye(ctx, ex, ey, r, o, s) {
    const rx = r * 0.165, ry = r * 0.205, lw = Math.max(2.2, r * 0.05);
    const style = o.eyeStyle || 'normal';
    const e = o.eyes == null ? 1 : clamp(o.eyes, 0, 1);
    if (style === 'happy') {
      ctx.beginPath(); ctx.arc(ex, ey + ry * 0.45, rx * 0.95, Math.PI * 1.12, Math.PI * 1.88); ink(ctx, lw * 1.2); return;
    }
    if (style === 'squeeze') {
      ctx.beginPath(); ctx.moveTo(ex - s * rx, ey - ry * 0.65); ctx.lineTo(ex + s * rx * 0.75, ey); ctx.lineTo(ex - s * rx, ey + ry * 0.65);
      ink(ctx, lw * 1.2); return;
    }
    if (e < 0.08) {
      ctx.beginPath(); ctx.arc(ex, ey - ry * 0.05, rx * 0.9, Math.PI * 0.12, Math.PI * 0.88); ink(ctx, lw * 1.1);
      ctx.beginPath(); ctx.moveTo(ex + s * rx * 0.85, ey + ry * 0.12); ctx.lineTo(ex + s * rx * 1.15, ey + ry * 0.3); ink(ctx, lw * 0.8);
      return;
    }
    const wide = style === 'wide';
    const erx = wide ? rx * 1.12 : rx, ery = wide ? ry * 1.12 : ry;
    ctx.save();
    ell(ctx, ex, ey, erx, ery); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
    const lx = (o.lookX || 0) * erx * 0.38, ly = (o.lookY || 0) * ery * 0.3;
    const ir = wide ? erx * 0.5 : erx * 0.8, px = ex + lx, py = ey + ly + ery * 0.1;
    circ(ctx, px, py, ir); ctx.fillStyle = '#4a7fc8'; ctx.fill();
    circ(ctx, px, py + ir * 0.12, ir * 0.58); ctx.fillStyle = '#1f2a4a'; ctx.fill();
    circ(ctx, px - ir * 0.36, py - ir * 0.38, ir * 0.36); ctx.fillStyle = '#fff'; ctx.fill();
    circ(ctx, px + ir * 0.38, py + ir * 0.34, ir * 0.15); ctx.fill();
    let lidY = ey - ery;
    if (e < 0.999) {
      lidY = ey - ery + (1 - e) * ery * 2;
      ctx.fillStyle = C.skinShade; ctx.fillRect(ex - erx - 3, ey - ery - 3, erx * 2 + 6, lidY - (ey - ery) + 3);
    }
    ctx.restore();
    ell(ctx, ex, ey, erx, ery); ink(ctx, lw);
    if (e < 0.999) {
      const dy = (lidY - ey) / ery, hw = erx * Math.sqrt(Math.max(0, 1 - dy * dy));
      ctx.beginPath(); ctx.moveTo(ex - hw, lidY); ctx.lineTo(ex + hw, lidY); ink(ctx, lw);
    }
    // Wimpern außen
    const ly0 = e < 0.999 ? lidY : ey - ery * 0.55;
    ctx.beginPath(); ctx.moveTo(ex + s * erx * 0.82, ly0 + ery * 0.08); ctx.lineTo(ex + s * erx * 1.22, ly0 - ery * 0.18); ink(ctx, lw * 0.85);
  }
  function babyMouth(ctx, mx, my, r, kind, t) {
    const lw = Math.max(2.2, r * 0.05);
    switch (kind) {
      case 'none': return;
      case 'grin': {
        const p = () => { ctx.beginPath(); ctx.moveTo(mx - r * 0.21, my - r * 0.05); ctx.quadraticCurveTo(mx, my + r * 0.02, mx + r * 0.21, my - r * 0.05);
          ctx.quadraticCurveTo(mx + r * 0.17, my + r * 0.25, mx, my + r * 0.25); ctx.quadraticCurveTo(mx - r * 0.17, my + r * 0.25, mx - r * 0.21, my - r * 0.05); ctx.closePath(); };
        ctx.save(); p(); ctx.fillStyle = MOUTH; ctx.fill(); ctx.clip(); ell(ctx, mx, my + r * 0.23, r * 0.13, r * 0.09); ctx.fillStyle = TONGUE; ctx.fill(); ctx.restore();
        p(); ink(ctx, lw); return;
      }
      case 'o': ell(ctx, mx, my + r * 0.05, r * 0.075, r * 0.095); fs(ctx, MOUTH, lw); return;
      case 'sleep': ell(ctx, mx, my + r * 0.04, r * 0.05, r * 0.045); fs(ctx, MOUTH, lw * 0.8); return;
      case 'open': {
        const w = r * (0.17 + 0.01 * Math.sin(t * 10)), h = r * 0.22;
        ctx.save(); ell(ctx, mx, my + r * 0.1, w, h); ctx.fillStyle = MOUTH; ctx.fill(); ctx.clip();
        ell(ctx, mx, my + r * 0.1 + h * 0.75, w * 0.8, h * 0.5); ctx.fillStyle = TONGUE; ctx.fill(); ctx.restore();
        ell(ctx, mx, my + r * 0.1, w, h); ink(ctx, lw); return;
      }
      case 'cry': {
        const wob = Math.sin(t * 22) * r * 0.015;
        const p = () => { ctx.beginPath(); ctx.moveTo(mx - r * 0.3, my + r * 0.16 + wob); ctx.quadraticCurveTo(mx, my - r * 0.12, mx + r * 0.3, my + r * 0.16 - wob);
          ctx.quadraticCurveTo(mx + r * 0.24, my + r * 0.44, mx, my + r * 0.44); ctx.quadraticCurveTo(mx - r * 0.24, my + r * 0.44, mx - r * 0.3, my + r * 0.16 + wob); ctx.closePath(); };
        ctx.save(); p(); ctx.fillStyle = MOUTH; ctx.fill(); ctx.clip(); ell(ctx, mx, my + r * 0.42, r * 0.16, r * 0.1); ctx.fillStyle = TONGUE; ctx.fill(); ctx.restore();
        p(); ink(ctx, lw); return;
      }
      case 'frown': ctx.beginPath(); ctx.arc(mx, my + r * 0.16, r * 0.12, Math.PI * 1.2, Math.PI * 1.8); ink(ctx, lw); return;
      case 'pout': ell(ctx, mx, my + r * 0.04, r * 0.085, r * 0.06); fs(ctx, '#f27b8f', lw);
        ctx.beginPath(); ctx.moveTo(mx - r * 0.05, my + r * 0.04); ctx.lineTo(mx + r * 0.05, my + r * 0.04); ink(ctx, lw * 0.6); return;
      case 'raspberry': {
        const v = Math.sin(t * 40) * r * 0.012;
        ell(ctx, mx, my + r * 0.16 + v, r * 0.1, r * 0.13); fs(ctx, TONGUE, lw);
        ctx.beginPath(); ctx.moveTo(mx, my + r * 0.1); ctx.lineTo(mx, my + r * 0.22); ink(ctx, lw * 0.6);
        ell(ctx, mx, my + r * 0.04 - v, r * 0.17, r * 0.07); fs(ctx, '#f27b8f', lw); return;
      }
      case 'chew': ctx.beginPath(); ctx.moveTo(mx - r * 0.15, my + r * 0.04);
        ctx.quadraticCurveTo(mx - r * 0.075, my - r * 0.04 + Math.sin(t * 14) * r * 0.03, mx, my + r * 0.04);
        ctx.quadraticCurveTo(mx + r * 0.075, my + r * 0.12, mx + r * 0.15, my + r * 0.02); ink(ctx, lw); return;
      case 'flat': ctx.beginPath(); ctx.moveTo(mx - r * 0.09, my + r * 0.05); ctx.lineTo(mx + r * 0.09, my + r * 0.05); ink(ctx, lw); return;
      default: // smile
        ctx.beginPath(); ctx.arc(mx, my - r * 0.06, r * 0.15, Math.PI * 0.18, Math.PI * 0.82); ink(ctx, lw);
    }
  }
  function pacifierShape(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    circ(ctx, 0, s * 0.42, s * 0.3); ctx.lineWidth = s * 0.14 + 5; ctx.strokeStyle = OL; ctx.stroke();
    ctx.lineWidth = s * 0.14; ctx.strokeStyle = PINK; ctx.stroke();
    shade(ctx, () => ell(ctx, 0, 0, s * 0.56, s * 0.36), C.babyAccent, '#58b48f', s * 0.06, s * 0.06, 3);
    gloss(ctx, -s * 0.2, -s * 0.14, s * 0.16, s * 0.07, -0.3, 0.6);
    circ(ctx, 0, 0, s * 0.16); fs(ctx, '#fff', 2.5);
    circ(ctx, 0, 0, s * 0.06); ctx.fillStyle = PINK; ctx.fill();
    ctx.restore();
  }
  // Babykopf; (x,y) = Kopfmitte, r = Kopfradius
  function babyHead(ctx, x, y, r, o) {
    o = o || {};
    const t = o.t || 0, turn = clamp(o.turn || 0, -1, 1), lw = Math.max(2.5, r * 0.055);
    ctx.save();
    ctx.translate(x, y);
    if (o.tilt) ctx.rotate(o.tilt);
    if (o.sx || o.sy) ctx.scale(o.sx || 1, o.sy || 1);
    const fx = turn * r * 0.36;
    // Ohren
    for (const s of [-1, 1]) {
      if (s * turn > 0.75) continue;
      const ex = s * r * 0.93 - fx * 0.45, ey = r * 0.12;
      circ(ctx, ex, ey, r * 0.2); fs(ctx, C.skin, lw);
      ctx.beginPath(); ctx.arc(ex + s * r * 0.02, ey, r * 0.09, 0, TAU); ctx.fillStyle = C.skinShade; ctx.fill();
    }
    // Kopf
    shade(ctx, () => ell(ctx, 0, 0, r * 1.02, r * 0.97), C.skin, C.skinShade, -turn * r * 0.08 + r * 0.06, r * 0.1, lw);
    gloss(ctx, -r * 0.42 + fx * 0.3, -r * 0.5, r * 0.22, r * 0.12, -0.6, 0.35);
    // Haarbüschel
    const hx = fx * 0.35;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const tuft = () => {
      ctx.beginPath(); ctx.moveTo(hx - r * 0.02, -r * 0.9);
      ctx.quadraticCurveTo(hx - r * 0.3, -r * 1.25, hx + r * 0.04, -r * 1.33);
      ctx.quadraticCurveTo(hx + r * 0.3, -r * 1.33, hx + r * 0.24, -r * 1.12);
      ctx.quadraticCurveTo(hx + r * 0.16, -r * 1.0, hx + r * 0.06, -r * 1.12);
    };
    tuft(); ctx.strokeStyle = OL; ctx.lineWidth = r * 0.13 + 5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - r * 0.16, -r * 0.92); ctx.quadraticCurveTo(hx - r * 0.34, -r * 1.06, hx - r * 0.42, -r * 0.96); ctx.stroke();
    ctx.strokeStyle = C.hair; ctx.lineWidth = r * 0.13;
    ctx.beginPath(); ctx.moveTo(hx - r * 0.16, -r * 0.92); ctx.quadraticCurveTo(hx - r * 0.34, -r * 1.06, hx - r * 0.42, -r * 0.96); ctx.stroke();
    tuft(); ctx.stroke();
    ctx.strokeStyle = C.hairLight; ctx.lineWidth = r * 0.04; ctx.beginPath(); ctx.moveTo(hx - r * 0.12, -r * 1.2); ctx.quadraticCurveTo(hx, -r * 1.3, hx + r * 0.12, -r * 1.28); ctx.stroke();
    ctx.restore();
    // Haarspange (Schleifchen) – Sarah ist ein Mädchen
    if (o.bow !== false) {
      const bx = hx - r * 0.46, by = -r * 0.76;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(-0.4);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * r * 0.2, -r * 0.1); ctx.lineTo(s * r * 0.2, r * 0.1); ctx.closePath(); fs(ctx, '#ff7fa3', lw * 0.8); }
      circ(ctx, 0, 0, r * 0.065); fs(ctx, '#ff4f7b', lw * 0.8);
      ctx.restore();
    }
    // Brauen
    if (o.brow) {
      for (const s of [-1, 1]) {
        const bx = s * r * 0.36 + fx, by = -r * 0.24;
        ctx.beginPath();
        const inner = o.brow === 'worried' ? -r * 0.05 : (o.brow === 'angry' ? r * 0.05 : 0);
        ctx.moveTo(bx - s * r * 0.12, by + inner); ctx.lineTo(bx + s * r * 0.12, by - inner * 0.3);
        ink(ctx, lw * 0.9);
      }
    }
    // Augen
    for (const s of [-1, 1]) babyEye(ctx, s * r * 0.36 + fx, r * 0.04, r, o, s);
    // Bäckchen
    ctx.save(); ctx.globalAlpha = 0.65; ctx.fillStyle = C.blush;
    const cb = o.cheeks || 1;
    for (const s of [-1, 1]) { if (s * turn > 0.85) continue; ell(ctx, s * r * 0.58 + fx * 0.85, r * 0.36, r * 0.17 * cb, r * 0.11 * cb); ctx.fill(); }
    ctx.restore();
    // Nase
    ell(ctx, fx * 1.05, r * 0.27, r * 0.06, r * 0.04); ctx.fillStyle = C.skinShade; ctx.fill();
    // Mund
    const mx = fx * 1.05, my = r * 0.47;
    if (o.pacifier) pacifierShape(ctx, mx, my + r * 0.04, r * 0.42, 0);
    else babyMouth(ctx, mx, my, r, o.mouth || 'smile', t);
    // Brei-Kleckse im Gesicht
    if (o.mess) for (const m of o.mess) { ell(ctx, m.x * r + fx, m.y * r, m.r * r, m.r * r * 0.8, m.a || 0); fs(ctx, MUSH, lw * 0.7); gloss(ctx, m.x * r + fx - m.r * r * 0.3, m.y * r - m.r * r * 0.3, m.r * r * 0.25, m.r * r * 0.15, 0, 0.6); }
    // Tränen
    if (o.tears) {
      ctx.save(); ctx.globalAlpha = 0.75 * o.tears; ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        const ex = s * r * 0.36 + fx;
        ctx.beginPath(); ctx.moveTo(ex + s * r * 0.08, r * 0.2);
        ctx.quadraticCurveTo(ex + s * r * (0.22 + Math.sin(t * 9 + s) * 0.04), r * 0.5, ex + s * r * 0.14, r * 0.85);
        ctx.strokeStyle = '#7cc8ff'; ctx.lineWidth = r * 0.09; ctx.stroke();
        const k = (t * 1.6 + (s + 1) * 0.3) % 1;
        ell(ctx, ex + s * r * (0.3 + k * 0.25), r * (0.4 + k * 0.6), r * 0.05, r * 0.07); ctx.fillStyle = '#7cc8ff'; ctx.fill();
      }
      ctx.restore();
    }
    if (o.drool) { ctx.save(); ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(mx + r * 0.08, my + r * 0.12); ctx.quadraticCurveTo(mx + r * 0.12, my + r * 0.3 + o.drool * r * 0.2, mx + r * 0.09, my + r * (0.32 + o.drool * 0.3)); ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = r * 0.05; ctx.stroke(); ctx.restore(); }
    ctx.restore();
  }
  function hand(ctx, x, y, r) { circ(ctx, x, y, r); fs(ctx, C.skin, Math.max(2.2, r * 0.3)); gloss(ctx, x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.18, -0.5, 0.4); }
  // Sitzendes Baby; (x,y) = Kopfmitte
  function babySit(ctx, x, y, r, o) {
    o = o || {};
    const t = o.t || 0, lw = Math.max(2.5, r * 0.055);
    const top = y + r * 0.72, bot = y + r * 1.95;
    if (!o.noLegs) {
      for (const s of [-1, 1]) {
        const fx = x + s * r * 0.47;
        shade(ctx, () => ell(ctx, fx, bot + r * 0.02, r * 0.3, r * 0.22, s * 0.15), C.baby, C.babyShade, r * 0.04, r * 0.06, lw);
        ell(ctx, fx, bot + r * 0.1, r * 0.18, r * 0.08, s * 0.15); ctx.fillStyle = C.babyShade; ctx.fill();
      }
    }
    const torso = () => {
      ctx.beginPath(); ctx.moveTo(x - r * 0.5, top);
      ctx.quadraticCurveTo(x - r * 0.92, bot - r * 0.15, x - r * 0.66, bot + r * 0.02);
      ctx.quadraticCurveTo(x, bot + r * 0.18, x + r * 0.66, bot + r * 0.02);
      ctx.quadraticCurveTo(x + r * 0.92, bot - r * 0.15, x + r * 0.5, top); ctx.closePath();
    };
    shade(ctx, torso, C.baby, C.babyShade, r * 0.13, r * 0.08, lw);
    // Bauch-Applikation: Stern
    circ(ctx, x, top + r * 0.62, r * 0.27); fs(ctx, C.babyAccent, lw * 0.8);
    star5Path(ctx, x, top + r * 0.63, r * 0.17, r * 0.075, 0); fs(ctx, '#fff', lw * 0.6);
    // Kragen
    ell(ctx, x, top + r * 0.02, r * 0.44, r * 0.13); fs(ctx, C.babyAccent, lw * 0.8);
    // Arme
    const sh = s => [x + s * r * 0.55, top + r * 0.2];
    const arms = {};
    for (const s of [-1, 1]) {
      let el, hd; const pose = o.arms || 'down';
      const ph = Math.sin(t * 8 + s * 1.3);
      if (pose === 'up') { el = [x + s * r * 1.0, top + r * 0.05]; hd = [x + s * r * 1.05, top - r * 0.5 + ph * r * 0.12]; }
      else if (pose === 'clap') { const c = (Math.sin(t * 13) + 1) / 2; el = [x + s * r * 0.9, top + r * 0.55]; hd = [x + s * r * (0.1 + 0.26 * c), top + r * 0.42]; }
      else if (pose === 'tray') { el = [x + s * r * 0.92, top + r * 0.45]; hd = [x + s * r * 0.62, top + r * 0.78]; }
      else if (pose === 'hold') { el = [x + s * r * 0.85, top + r * 0.5]; hd = [x + s * r * 0.3, y + r * 0.82]; }
      else if (pose === 'reach') { el = [x + s * r * 0.95, top + r * 0.15]; hd = [x + s * r * 1.15, top - r * 0.2 + ph * r * 0.08]; }
      else { el = [x + s * r * 0.88, top + r * 0.55]; hd = [x + s * r * 0.48, top + r * 0.92]; }
      if (s === 1 && o.handR) hd = o.handR; if (s === -1 && o.handL) hd = o.handL;
      arms[s] = { el, hd };
    }
    if (!o.armsLater) drawArms();
    babyHead(ctx, x, y, r, o);
    if (o.armsLater) drawArms();
    function drawArms() {
      for (const s of [-1, 1]) {
        const a = arms[s];
        limb(ctx, [sh(s), a.el, a.hd], r * 0.28, C.baby);
        if (o.hold && s === 1) o.hold(ctx, a.hd[0], a.hd[1]);
        hand(ctx, a.hd[0], a.hd[1], r * 0.16);
      }
    }
  }
  // Liegendes Baby von oben (Wickeltisch); (x,y) = Kopfmitte, Körper nach unten
  function babyLying(ctx, x, y, r, o) {
    o = o || {};
    const t = o.t || 0, lw = Math.max(2.5, r * 0.055), kick = o.kick == null ? 1 : o.kick;
    // Arme (zappeln)
    for (const s of [-1, 1]) {
      const w = Math.sin(t * 6 + s) * r * 0.12 * kick;
      limb(ctx, [[x + s * r * 0.5, y + r * 1.0], [x + s * r * 1.05, y + r * 1.05], [x + s * r * 1.08, y + r * 0.55 + w]], r * 0.28, C.baby);
      hand(ctx, x + s * r * 1.08, y + r * 0.55 + w, r * 0.17);
    }
    // Beine (Froschhaltung, strampeln)
    for (const s of [-1, 1]) {
      const k = Math.sin(t * 7 + s * 1.7) * r * 0.1 * kick;
      const hip = [x + s * r * 0.34, y + r * 2.15], knee = [x + s * r * 0.92, y + r * 2.35 + k], foot = [x + s * r * 0.62, y + r * 2.95 + k];
      limb(ctx, [hip, knee, foot], r * 0.36, C.skin);
      shade(ctx, () => ell(ctx, foot[0], foot[1] + r * 0.05, r * 0.16, r * 0.22, s * 0.3), C.skin, C.skinShade, 0, r * 0.04, lw);
    }
    // Oberkörper (Body)
    const torso = () => rr(ctx, x - r * 0.68, y + r * 0.7, r * 1.36, r * 1.4, r * 0.45);
    shade(ctx, torso, C.baby, C.babyShade, r * 0.1, r * 0.08, lw);
    circ(ctx, x, y + r * 1.35, r * 0.25); fs(ctx, C.babyAccent, lw * 0.8);
    star5Path(ctx, x, y + r * 1.36, r * 0.16, r * 0.07, 0); fs(ctx, '#fff', lw * 0.6);
    // Windelbereich
    const dpath = () => {
      ctx.beginPath(); ctx.moveTo(x - r * 0.72, y + r * 1.88); ctx.lineTo(x + r * 0.72, y + r * 1.88);
      ctx.quadraticCurveTo(x + r * 0.78, y + r * 2.45, x + r * 0.28, y + r * 2.62);
      ctx.quadraticCurveTo(x, y + r * 2.7, x - r * 0.28, y + r * 2.62);
      ctx.quadraticCurveTo(x - r * 0.78, y + r * 2.45, x - r * 0.72, y + r * 1.88); ctx.closePath();
    };
    const st = o.diaper || 'new';
    if (st === 'old') {
      shade(ctx, dpath, '#f1e6bf', '#d8c78f', r * 0.08, r * 0.08, lw);
      ell(ctx, x + r * 0.15, y + r * 2.3, r * 0.2, r * 0.12, 0.3); ctx.fillStyle = '#d9c27a'; ctx.fill();
      // Stinkewölkchen
      ctx.save(); ctx.strokeStyle = '#8bc34a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const sx = x + [-1.05, 1.0, 1.3][i] * r, sy = y + r * (2.3 + i * 0.12), a = t * 3 + i * 2;
        ctx.globalAlpha = 0.5 + 0.4 * Math.sin(a);
        ctx.beginPath(); ctx.moveTo(sx, sy);
        for (let k = 1; k <= 6; k++) ctx.lineTo(sx + Math.sin(a + k) * 6, sy - k * 7 - r * 0.2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (st === 'new') {
      shade(ctx, dpath, '#ffffff', '#dfe9f2', r * 0.08, r * 0.08, lw);
      for (const s of [-1, 1]) { rr(ctx, x + s * r * 0.72 - r * 0.14, y + r * 1.95, r * 0.28, r * 0.2, r * 0.07); fs(ctx, BLUE, lw * 0.7); }
      star5Path(ctx, x, y + r * 2.25, r * 0.13, r * 0.06, 0); fs(ctx, '#ffd84d', lw * 0.6);
      ctx.beginPath(); ctx.moveTo(x - r * 0.68, y + r * 1.98); ctx.lineTo(x + r * 0.68, y + r * 1.98); ctx.strokeStyle = BLUE; ctx.lineWidth = 2; ctx.stroke();
    } else {
      shade(ctx, dpath, C.skin, C.skinShade, r * 0.06, r * 0.1, lw);
      if (st === 'cream' || st === 'powder') {
        ctx.save(); dpath(); ctx.clip();
        if (st === 'powder') { ctx.globalAlpha = 0.7; ell(ctx, x, y + r * 2.25, r * 0.6, r * 0.32); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1; }
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 5; i++) { circ(ctx, x + (i - 2) * r * 0.22, y + r * (2.18 + (i % 2) * 0.16), r * 0.06); ctx.fill(); }
        ctx.restore();
      }
    }
    babyHead(ctx, x, y, r, o);
  }

  // ───────────────────────── Spielzeug ─────────────────────────
  const TOY_COLS = ['#ff6b6b', '#6aa8ff', '#7fd1ae', '#ffc93c', '#b49cf0', '#ff8fb8'];
  function toy(ctx, kind, x, y, s, o) {
    o = o || {};
    const lw = 3;
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
    if (o.sx || o.sy) ctx.scale(o.sx || 1, o.sy || 1);
    const col = o.col || '#ff6b6b';
    switch (kind) {
      case 'duck': {
        shade(ctx, () => ell(ctx, 0, s * 0.12, s * 0.48, s * 0.3), '#ffd84d', '#e8b62c', s * 0.05, s * 0.06, lw);
        ctx.beginPath(); ctx.moveTo(-s * 0.48, s * 0.02); ctx.lineTo(-s * 0.6, -s * 0.16); ctx.lineTo(-s * 0.32, -s * 0.04); ctx.closePath(); fs(ctx, '#ffd84d', lw);
        shade(ctx, () => circ(ctx, s * 0.2, -s * 0.2, s * 0.24), '#ffd84d', '#e8b62c', s * 0.03, s * 0.04, lw);
        ell(ctx, s * 0.5, -s * 0.15, s * 0.16, s * 0.08, 0.1); fs(ctx, '#ff9a3c', lw);
        circ(ctx, s * 0.27, -s * 0.25, s * 0.05); ctx.fillStyle = OL; ctx.fill();
        ell(ctx, -s * 0.05, s * 0.08, s * 0.18, s * 0.1, -0.3); ctx.strokeStyle = '#e8b62c'; ctx.lineWidth = 3; ctx.stroke();
        break;
      }
      case 'ball': {
        ctx.save(); circ(ctx, 0, 0, s * 0.42); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
        const cs = ['#ff6b6b', '#ffc93c', '#6aa8ff'];
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, s * 0.5, i * TAU / 3 + 0.3, i * TAU / 3 + 0.3 + TAU / 6); ctx.closePath(); ctx.fillStyle = cs[i]; ctx.fill(); }
        circ(ctx, s * 0.1, s * 0.12, s * 0.42); ctx.globalAlpha = 0.18; ctx.fillStyle = OL; ctx.fill(); ctx.globalAlpha = 1;
        ctx.restore();
        circ(ctx, 0, 0, s * 0.42); ink(ctx, lw); circ(ctx, 0, 0, s * 0.08); fs(ctx, '#fff', 2);
        gloss(ctx, -s * 0.16, -s * 0.18, s * 0.12, s * 0.07, -0.6, 0.7);
        break;
      }
      case 'block': {
        const h = s * 0.36;
        ctx.beginPath(); ctx.moveTo(-h, -h); ctx.lineTo(-h + s * 0.14, -h - s * 0.14); ctx.lineTo(h + s * 0.14, -h - s * 0.14); ctx.lineTo(h, -h); ctx.closePath(); fs(ctx, G.mixColor(col, '#ffffff', 0.35), lw);
        ctx.beginPath(); ctx.moveTo(h, -h); ctx.lineTo(h + s * 0.14, -h - s * 0.14); ctx.lineTo(h + s * 0.14, h - s * 0.14); ctx.lineTo(h, h); ctx.closePath(); fs(ctx, G.mixColor(col, '#2b2233', 0.3), lw);
        rr(ctx, -h, -h, h * 2, h * 2, 5); fs(ctx, col, lw);
        label(ctx, o.letter || 'A', 0, s * 0.02, s * 0.45, '#fff', { lw: 4 });
        break;
      }
      case 'teddy': {
        for (const sx of [-1, 1]) { circ(ctx, sx * s * 0.28, -s * 0.3, s * 0.13); fs(ctx, '#c08552', lw); circ(ctx, sx * s * 0.28, -s * 0.3, s * 0.06); ctx.fillStyle = '#f0c9a0'; ctx.fill(); }
        shade(ctx, () => ell(ctx, 0, s * 0.25, s * 0.3, s * 0.24), '#c08552', '#9a6538', s * 0.04, s * 0.05, lw);
        shade(ctx, () => circ(ctx, 0, -s * 0.1, s * 0.3), '#c08552', '#9a6538', s * 0.04, s * 0.05, lw);
        ell(ctx, 0, -s * 0.02, s * 0.13, s * 0.1); fs(ctx, '#f0c9a0', 2.5);
        ell(ctx, 0, -s * 0.06, s * 0.05, s * 0.035); ctx.fillStyle = OL; ctx.fill();
        for (const sx of [-1, 1]) { circ(ctx, sx * s * 0.12, -s * 0.16, s * 0.035); ctx.fillStyle = OL; ctx.fill(); }
        ctx.beginPath(); ctx.moveTo(-s * 0.1, s * 0.06); ctx.lineTo(0, s * 0.12); ctx.lineTo(s * 0.1, s * 0.06); ctx.lineTo(0, s * 0.02); ctx.closePath(); fs(ctx, '#ff6b6b', 2);
        break;
      }
      case 'car': {
        shade(ctx, () => { ctx.beginPath(); ctx.moveTo(-s * 0.48, s * 0.12); ctx.lineTo(-s * 0.48, -s * 0.04); ctx.quadraticCurveTo(-s * 0.46, -s * 0.12, -s * 0.3, -s * 0.12); ctx.lineTo(-s * 0.18, -s * 0.3); ctx.lineTo(s * 0.18, -s * 0.3); ctx.lineTo(s * 0.32, -s * 0.12); ctx.quadraticCurveTo(s * 0.48, -s * 0.12, s * 0.5, s * 0.02); ctx.lineTo(s * 0.5, s * 0.12); ctx.closePath(); }, col, G.mixColor(col, '#2b2233', 0.25), 0, s * 0.05, lw);
        ctx.beginPath(); ctx.moveTo(-s * 0.13, -s * 0.24); ctx.lineTo(-s * 0.02, -s * 0.24); ctx.lineTo(-s * 0.02, -s * 0.12); ctx.lineTo(-s * 0.22, -s * 0.12); ctx.closePath(); fs(ctx, '#bfe6ff', 2);
        ctx.beginPath(); ctx.moveTo(s * 0.04, -s * 0.24); ctx.lineTo(s * 0.15, -s * 0.24); ctx.lineTo(s * 0.24, -s * 0.12); ctx.lineTo(s * 0.04, -s * 0.12); ctx.closePath(); fs(ctx, '#bfe6ff', 2);
        for (const wx of [-0.28, 0.28]) { circ(ctx, wx * s, s * 0.14, s * 0.13); fs(ctx, '#3a3f58', lw); circ(ctx, wx * s, s * 0.14, s * 0.05); ctx.fillStyle = '#ccc'; ctx.fill(); }
        break;
      }
      case 'rattle': {
        limb(ctx, [[0, s * 0.05], [0, s * 0.45]], s * 0.1, '#ffc93c');
        circ(ctx, 0, s * 0.46, s * 0.08); fs(ctx, PINK, 2.5);
        shade(ctx, () => circ(ctx, 0, -s * 0.15, s * 0.28), PINK, '#e86f9c', s * 0.04, s * 0.05, lw);
        ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { circ(ctx, Math.cos(i * 1.3) * s * 0.15, -s * 0.15 + Math.sin(i * 1.3) * s * 0.15, s * 0.04); ctx.fill(); }
        gloss(ctx, -s * 0.1, -s * 0.27, s * 0.08, s * 0.05, -0.5, 0.7);
        break;
      }
      case 'rings': {
        limb(ctx, [[0, s * 0.36], [0, -s * 0.38]], s * 0.07, '#c08552');
        const rc = ['#ff6b6b', '#ffc93c', '#7fd1ae', '#6aa8ff'];
        for (let i = 0; i < 4; i++) { ell(ctx, 0, s * (0.28 - i * 0.16), s * (0.4 - i * 0.07), s * 0.09); fs(ctx, rc[i], lw); }
        circ(ctx, 0, -s * 0.42, s * 0.08); fs(ctx, '#b49cf0', 2.5);
        rr(ctx, -s * 0.44, s * 0.36, s * 0.88, s * 0.1, 4); fs(ctx, '#c08552', 2.5);
        break;
      }
      case 'book': {
        rr(ctx, -s * 0.36, -s * 0.3, s * 0.72, s * 0.6, 5); fs(ctx, col, lw);
        rr(ctx, -s * 0.36, -s * 0.3, s * 0.12, s * 0.6, 4); fs(ctx, G.mixColor(col, '#2b2233', 0.3), lw);
        star5Path(ctx, s * 0.06, 0, s * 0.16, s * 0.07, 0); fs(ctx, '#fff', 2);
        break;
      }
      case 'sock': {
        ctx.beginPath(); ctx.moveTo(-s * 0.12, -s * 0.36); ctx.lineTo(s * 0.14, -s * 0.36); ctx.lineTo(s * 0.14, s * 0.08);
        ctx.quadraticCurveTo(s * 0.42, s * 0.12, s * 0.38, s * 0.3); ctx.quadraticCurveTo(s * 0.3, s * 0.4, -s * 0.04, s * 0.32);
        ctx.quadraticCurveTo(-s * 0.14, s * 0.28, -s * 0.12, s * 0.1); ctx.closePath(); fs(ctx, '#fff', lw);
        ctx.save(); ctx.clip(); ctx.fillStyle = col; for (let i = 0; i < 4; i++) ctx.fillRect(-s * 0.5, -s * 0.34 + i * s * 0.18, s, s * 0.08); ctx.restore();
        ctx.beginPath(); ctx.moveTo(-s * 0.12, -s * 0.36); ctx.lineTo(s * 0.14, -s * 0.36); ctx.lineTo(s * 0.14, s * 0.08);
        ctx.quadraticCurveTo(s * 0.42, s * 0.12, s * 0.38, s * 0.3); ctx.quadraticCurveTo(s * 0.3, s * 0.4, -s * 0.04, s * 0.32);
        ctx.quadraticCurveTo(-s * 0.14, s * 0.28, -s * 0.12, s * 0.1); ctx.closePath(); ink(ctx, lw);
        break;
      }
      case 'star': {
        shade(ctx, () => star5Path(ctx, 0, 0, s * 0.45, s * 0.22, 0.1), LILAC, '#8f78d6', s * 0.04, s * 0.05, lw);
        for (const sx of [-1, 1]) { circ(ctx, sx * s * 0.09, -s * 0.02, s * 0.035); ctx.fillStyle = OL; ctx.fill(); }
        ctx.beginPath(); ctx.arc(0, s * 0.04, s * 0.06, 0.2, Math.PI - 0.2); ink(ctx, 2);
        break;
      }
      case 'cup': {
        for (const sx of [-1, 1]) { ell(ctx, sx * s * 0.3, -s * 0.02, s * 0.1, s * 0.12); ctx.lineWidth = s * 0.06 + 5; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = s * 0.06; ctx.strokeStyle = o.col2 || '#7fd1ae'; ctx.stroke(); }
        rr(ctx, -s * 0.24, -s * 0.2, s * 0.48, s * 0.5, s * 0.1); fs(ctx, '#e9f4ff', lw);
        rr(ctx, -s * 0.26, -s * 0.3, s * 0.52, s * 0.14, s * 0.05); fs(ctx, o.col2 || '#7fd1ae', lw);
        ctx.beginPath(); ctx.moveTo(-s * 0.06, -s * 0.3); ctx.lineTo(-s * 0.03, -s * 0.42); ctx.lineTo(s * 0.03, -s * 0.42); ctx.lineTo(s * 0.06, -s * 0.3); ctx.closePath(); fs(ctx, o.col2 || '#7fd1ae', 2.5);
        break;
      }
      case 'teether': {
        circ(ctx, 0, 0, s * 0.3); ctx.lineWidth = s * 0.16 + 6; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = s * 0.16; ctx.strokeStyle = o.col || PINK; ctx.stroke();
        gloss(ctx, -s * 0.16, -s * 0.2, s * 0.08, s * 0.04, -0.6, 0.7);
        break;
      }
      case 'pacifier': pacifierShape(ctx, 0, -s * 0.1, s * 0.7, 0); break;
    }
    ctx.restore();
  }

  // ───────────────────────── Partikel ─────────────────────────
  function makeFx() {
    const ps = [];
    const fx = {
      ps,
      add(kind, x, y, o) { const p = Object.assign({ kind, x, y, vx: 0, vy: 0, age: 0, life: 1, s: 10, rot: rand(0, TAU), vr: 0, g: 0, drag: 0, col: null }, o); ps.push(p); return p; },
      burst(kind, x, y, n, sp, o) {
        for (let i = 0; i < n; i++) {
          const a = rand(0, TAU), v = sp * rand(0.45, 1);
          fx.add(kind, x, y, Object.assign({ vx: Math.cos(a) * v, vy: Math.sin(a) * v }, o, { s: (o && o.s || 10) * rand(0.7, 1.2), life: (o && o.life || 0.8) * rand(0.8, 1.2) }));
        }
      },
      text(str, x, y, col, size) { fx.add('text', x, y, { str, col: col || '#fff', s: size || 30, life: 1.0, vy: -38, rot: 0 }); },
      check(x, y, r) { fx.add('check', x, y, { s: r || 18, life: 0.9, rot: 0 }); },
      cross(x, y, r) { fx.add('cross', x, y, { s: r || 18, life: 0.7, rot: 0 }); },
      update(dt) {
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i]; p.age += dt;
          if (p.age >= p.life) { ps.splice(i, 1); continue; }
          p.vy += p.g * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        }
      },
      draw(ctx) {
        for (const p of ps) {
          const k = p.age / p.life, a = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
          ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
          switch (p.kind) {
            case 'sparkle': { const sc = Math.sin(Math.min(1, k * 1.2) * Math.PI); star4Path(ctx, p.x, p.y, p.s * sc + 0.5, p.rot * 0.2); fs(ctx, p.col || '#ffe66b', 2); break; }
            case 'star': star5Path(ctx, p.x, p.y, p.s, p.s * 0.45, p.rot); fs(ctx, p.col || '#ffd84d', 2.5); break;
            case 'heart': heartPath(ctx, p.x + Math.sin(p.age * 6 + p.rot) * 4, p.y, p.s * (k < 0.15 ? k / 0.15 : 1)); fs(ctx, p.col || C.accent, 2.5); break;
            case 'drop': ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx) - Math.PI / 2);
              ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.quadraticCurveTo(p.s * 0.8, p.s * 0.2, 0, p.s * 0.75); ctx.quadraticCurveTo(-p.s * 0.8, p.s * 0.2, 0, -p.s); ctx.closePath(); fs(ctx, p.col || '#7cc8ff', 2); break;
            case 'mush': ell(ctx, p.x, p.y, p.s, p.s * 0.8, p.rot); fs(ctx, MUSH, 2); break;
            case 'note': notePath(ctx, p.x + Math.sin(p.age * 5 + p.rot) * 8, p.y, p.s, p.col || C.accent); break;
            case 'puff': circ(ctx, p.x, p.y, p.s * (0.5 + k)); ctx.globalAlpha *= 0.85; fs(ctx, p.col || '#fff', 2); break;
            case 'confetti': ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col || C.accent; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); break;
            case 'zzz': label(ctx, 'z', p.x + Math.sin(p.age * 3) * 6, p.y, p.s * (0.6 + k * 0.6), '#fff6c0', { lw: 4 }); break;
            case 'text': { const sc = G.easeOutBack(Math.min(1, k * 4)); ctx.translate(p.x, p.y); ctx.scale(sc, sc); label(ctx, p.str, 0, 0, p.s, p.col, { lw: Math.max(5, p.s * 0.22) }); break; }
            case 'check': checkmark(ctx, p.x, p.y, p.s, Math.min(1, k * 4)); break;
            case 'cross': crossmark(ctx, p.x, p.y, p.s, Math.min(1, k * 4)); break;
          }
          ctx.restore();
        }
      }
    };
    return fx;
  }

  // ───────────────────────── Registrierung ─────────────────────────
  function def(id, title, instruction, duration, factory) {
    const d = {
      id, who: 'baby', title, duration,
      create(api) {
        const R = api.rect;
        const fx = makeFx();
        const S = {
          api, R, W: R.w, H: R.h, t: 0, fx, shake: 0, ended: false, result: null, dbg: {},
          d: clamp(+api.difficulty || 0, 0, 1),
          over() { return S.ended || !!api.done; },
          win() { if (S.over()) return false; S.ended = true; S.result = 'win'; S.endT = S.t; api.win(); return true; },
          lose() { if (S.over()) return false; S.ended = true; S.result = 'lose'; S.endT = S.t; api.lose(); return true; },
          sfx(n) { try { if (api.sfx) api.sfx(n); } catch (e) { /* ignorieren */ } },
          vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignorieren */ } },
          art(name) { return G.art && typeof G.art[name] === 'function' ? G.art[name] : null; }
        };
        const g = factory(S);
        return {
          update(dt) {
            dt = clamp(+dt || 0, 0, 0.05);
            S.t += dt; S.shake = Math.max(0, S.shake - dt * 2.5);
            if (api.done && !S.ended) { S.ended = true; S.result = S.result || 'timeout'; S.endT = S.t; if (g.onTimeout) g.onTimeout(); }
            if (g.update) g.update(dt);
            fx.update(dt);
          },
          draw(ctx) {
            ctx.save();
            ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
            ctx.translate(R.x, R.y);
            if (S.shake > 0) ctx.translate(Math.sin(S.t * 63) * S.shake * 7, Math.cos(S.t * 51) * S.shake * 4);
            g.draw(ctx);
            fx.draw(ctx);
            if (g.drawTop) g.drawTop(ctx);
            ctx.restore();
          },
          down(x, y) { if (S.over()) return; if (g.down) g.down(x - R.x, y - R.y); },
          move(x, y) { if (S.over()) return; if (g.move) g.move(x - R.x, y - R.y); },
          up(x, y) { if (S.over()) return; if (g.up) g.up(x - R.x, y - R.y); },
          _s: S
        };
      }
    };
    if (typeof instruction === 'function') Object.defineProperty(d, 'instruction', { get: instruction, enumerable: true });
    else d.instruction = instruction;
    G.minigames.register(d);
  }
  const inBox = (x, y, b, pad) => { pad = pad || 0; return x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad; };

  // ═════════════════════════ 1) WINDEL WECHSELN ═════════════════════════
  const DIAPER_STEPS = {
    off: 'Ab!', wipe: 'Tuch', cream: 'Creme', powder: 'Puder', fresh: 'Neu!'
  };
  function diaperIcon(ctx, k, x, y, s) {
    ctx.save(); ctx.translate(x, y);
    if (k === 'off') {
      ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.25); ctx.lineTo(s * 0.45, -s * 0.25); ctx.quadraticCurveTo(s * 0.45, s * 0.3, 0, s * 0.35); ctx.quadraticCurveTo(-s * 0.45, s * 0.3, -s * 0.45, -s * 0.25); ctx.closePath();
      fs(ctx, '#f1e6bf', 3); ell(ctx, s * 0.08, s * 0.05, s * 0.14, s * 0.09, 0.3); ctx.fillStyle = '#d9c27a'; ctx.fill();
      ctx.strokeStyle = '#7cb342'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const sx of [-0.2, 0.2]) { ctx.beginPath(); ctx.moveTo(sx * s, -s * 0.3); ctx.quadraticCurveTo(sx * s + 6, -s * 0.42, sx * s, -s * 0.5); ctx.quadraticCurveTo(sx * s - 6, -s * 0.58, sx * s, -s * 0.66); ctx.stroke(); }
    } else if (k === 'wipe') {
      rr(ctx, -s * 0.46, -s * 0.18, s * 0.92, s * 0.5, 9); fs(ctx, '#5fc4d6', 3);
      rr(ctx, -s * 0.2, -s * 0.12, s * 0.4, s * 0.14, 6); fs(ctx, '#3b9fb2', 2.5);
      ctx.beginPath(); ctx.moveTo(-s * 0.16, -s * 0.06); ctx.quadraticCurveTo(-s * 0.2, -s * 0.45, 0, -s * 0.5); ctx.quadraticCurveTo(s * 0.2, -s * 0.45, s * 0.16, -s * 0.06); ctx.closePath(); fs(ctx, '#fff', 3);
      circ(ctx, s * 0.28, s * 0.16, s * 0.07); ctx.fillStyle = '#fff'; ctx.fill();
    } else if (k === 'cream') {
      ctx.rotate(-0.5);
      rr(ctx, -s * 0.18, -s * 0.42, s * 0.36, s * 0.7, 8); fs(ctx, '#ffb3c7', 3);
      rr(ctx, -s * 0.12, s * 0.26, s * 0.24, s * 0.16, 4); fs(ctx, '#fff', 3);
      ctx.beginPath(); ctx.moveTo(-s * 0.18, -s * 0.42); ctx.lineTo(s * 0.18, -s * 0.42); ink(ctx, 4);
      heartPath(ctx, 0, -s * 0.08, s * 0.22); ctx.fillStyle = '#fff'; ctx.fill();
    } else if (k === 'powder') {
      rr(ctx, -s * 0.26, -s * 0.22, s * 0.52, s * 0.62, 10); fs(ctx, '#fff', 3);
      rr(ctx, -s * 0.16, -s * 0.38, s * 0.32, s * 0.18, 5); fs(ctx, '#b49cf0', 3);
      ctx.fillStyle = PINK; for (let i = 0; i < 4; i++) { circ(ctx, (i % 2 ? 0.1 : -0.1) * s, (i * 0.12 - 0.06) * s, s * 0.04); ctx.fill(); }
      ctx.globalAlpha = 0.85; for (let i = 0; i < 3; i++) { circ(ctx, (-0.1 + i * 0.12) * s, -s * 0.5 - i % 2 * 4, s * 0.07); fs(ctx, '#fff', 2); }
    } else if (k === 'fresh') {
      ctx.beginPath(); ctx.moveTo(-s * 0.46, -s * 0.25); ctx.lineTo(s * 0.46, -s * 0.25); ctx.quadraticCurveTo(s * 0.46, s * 0.3, 0, s * 0.35); ctx.quadraticCurveTo(-s * 0.46, s * 0.3, -s * 0.46, -s * 0.25); ctx.closePath(); fs(ctx, '#fff', 3);
      for (const sx of [-1, 1]) { rr(ctx, sx * s * 0.46 - s * 0.1, -s * 0.24, s * 0.2, s * 0.14, 4); fs(ctx, BLUE, 2.5); }
      star5Path(ctx, 0, s * 0.04, s * 0.14, s * 0.06, 0); fs(ctx, '#ffd84d', 2);
      star4Path(ctx, s * 0.36, -s * 0.42, s * 0.14, 0); fs(ctx, '#ffe66b', 2);
    }
    ctx.restore();
  }
  def('diaper', 'Windel wechseln', 'Schritte der Reihe nach tippen!', 7, S => {
    const W = S.W, H = S.H, d = S.d;
    const steps = d >= 0.5 ? ['off', 'wipe', 'cream', 'powder', 'fresh'] : ['off', 'wipe', 'powder', 'fresh'];
    let order = G.shuffle(steps);
    if (order.join() === steps.join()) order = order.slice(1).concat(order[0]);
    const n = steps.length, tw = n === 4 ? 80 : 64, th = 94, gap = (W - 16 - n * tw) / (n - 1);
    const tiles = order.map((k, i) => ({ k, x: 8 + i * (tw + gap), y: H - th - 12, w: tw, h: th, shake: 0, pop: 0, done: false, press: 0 }));
    const bx = W / 2, by = 98, br = 50;
    let step = 0, pipi = 0, pipiOn = false, fountain = -1, flyOff = -1, wipeT = -1, hint = 0, happy = 0;
    const pipiTime = lerp(4.4, 3.4, d);
    const diaperState = () => {
      if (step === 0) return 'old';
      const last = steps[step - 1];
      return last === 'off' ? 'none' : last === 'wipe' ? 'clean' : last === 'cream' ? 'cream' : last === 'powder' ? 'powder' : 'new';
    };
    S.dbg = { next: () => { const tl = tiles.find(t => t.k === steps[step]); return tl ? [S.R.x + tl.x + tl.w / 2, S.R.y + tl.y + tl.h / 2] : null; }, get pipi() { return pipi; } };
    const startFountain = () => {
      fountain = 0; pipiOn = false; S.sfx('splash'); S.shake = 0.6; S.lose();
      S.fx.text('Pssst … zu spät!', W / 2, 36, '#7cc8ff', 28);
    };
    return {
      onTimeout() { if (pipiOn) fountain = 0; },
      update(dt) {
        for (const tl of tiles) { tl.shake = Math.max(0, tl.shake - dt * 3); tl.pop = Math.max(0, tl.pop - dt * 3); tl.press = Math.max(0, tl.press - dt * 6); }
        hint = Math.max(0, hint - dt);
        if (pipiOn && !S.over()) { pipi += dt / pipiTime; if (pipi >= 1) { pipi = 1; startFountain(); } }
        if (fountain >= 0) {
          fountain += dt;
          if (fountain < 1.6 && Math.random() < 0.7) { const sd = G.pick([-1, 1]); S.fx.add('drop', bx + sd * 120, by + br * 2.3, { vx: sd * rand(40, 120), vy: rand(-140, -60), g: 700, s: rand(5, 7), life: 0.8 }); }
        }
        if (flyOff >= 0) flyOff += dt;
        if (wipeT >= 0) { wipeT += dt; if (wipeT > 0.5) wipeT = -1; }
        if (happy > 0) { happy += dt; if (Math.random() < dt * 6) S.fx.add('heart', bx + rand(-70, 70), by + rand(-20, 60), { vy: -60, s: rand(14, 22), life: 1.2 }); }
      },
      draw(ctx) {
        const t = S.t;
        wallpaper(ctx, W, H, '#cdeee5', 'dot', '#fff', 0.7);
        // Wickelkommode
        rr(ctx, 6, 266, W - 12, H, 14); fs(ctx, C.wood, 3);
        rr(ctx, 16, 354, W - 32, H, 10); fs(ctx, C.woodDark, 3);
        // Wickelauflage
        rr(ctx, 26, 10, W - 52, 270, 34); fs(ctx, '#9fd8ea', 3.5);
        rr(ctx, 40, 22, W - 80, 246, 24); fs(ctx, '#d7f0f8', 3);
        ctx.save(); rr(ctx, 40, 22, W - 80, 246, 24); ctx.clip(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#9fd8ea';
        for (let i = 0; i < 9; i++) ctx.fillRect(40 + i * 34, 22, 14, 246); ctx.restore();
        // Reihenfolge-Leiste (1 → 2 → 3 → 4) auf der Kommode
        const sw = 42, sg = n === 4 ? 30 : 20, stw = n * sw + (n - 1) * sg, sx0 = (W - stw) / 2, sy = 296;
        rr(ctx, sx0 - 10, sy - 8, stw + 20, sw + 16, 16); fs(ctx, '#fff6e8', 3);
        for (let i = 0; i < n; i++) {
          const xx = sx0 + i * (sw + sg), cur = i === step && !S.over();
          const bob = cur ? Math.sin(t * 8) * 2.5 : 0;
          if (i > 0) label(ctx, '›', xx - sg / 2, sy + sw / 2, 24, C.inkSoft, { outline: false, weight: 900 });
          rr(ctx, xx, sy + bob, sw, sw, 11); fs(ctx, i < step ? '#d9f7e6' : (cur ? (hint > 0 && Math.sin(t * 30) > 0 ? '#ffd0d0' : '#fff3c4') : '#f4eefa'), cur ? 3.5 : 2);
          diaperIcon(ctx, steps[i], xx + sw / 2, sy + sw / 2 + 3 + bob, 28);
          circ(ctx, xx + 2, sy + 2 + bob, 9); fs(ctx, cur ? C.accent : C.inkSoft, 2);
          label(ctx, String(i + 1), xx + 2, sy + 3 + bob, 12, '#fff', { outline: false });
          if (i < step) checkmark(ctx, xx + sw - 3, sy + sw - 3, 9, 1);
        }
        // Baby
        const st = diaperState();
        const o = { t, kick: S.over() ? 0.6 : 1 };
        if (fountain >= 0) { o.eyeStyle = 'happy'; o.mouth = 'grin'; }
        else if (happy > 0) { o.eyeStyle = 'happy'; o.mouth = 'grin'; }
        else if (pipiOn) { o.mouth = pipi > 0.6 ? 'o' : 'grin'; o.lookY = 1; o.eyeStyle = pipi > 0.6 ? 'wide' : 'normal'; o.brow = pipi > 0.6 ? 'up' : null; }
        else if (S.ended) { o.mouth = 'frown'; }
        else { o.mouth = 'pout'; o.brow = 'worried'; o.lookX = 0.4; }
        babyLying(ctx, bx, by, br, Object.assign(o, { diaper: st }));
        // Wischtuch-Animation
        if (wipeT >= 0) { const k = wipeT / 0.5; ctx.save(); ctx.translate(bx - 50 + k * 100, by + br * 2.25); ctx.rotate(Math.sin(k * 12) * 0.3); diaperIcon(ctx, 'wipe', 0, 0, 40); ctx.restore(); }
        // Alte Windel fliegt weg
        if (flyOff >= 0 && flyOff < 0.8) { const k = flyOff / 0.8; ctx.save(); ctx.translate(bx + k * 220, by + br * 2.2 - Math.sin(k * Math.PI) * 140); ctx.rotate(k * 7); diaperIcon(ctx, 'off', 0, 0, 52); ctx.restore(); }
        // kleiner Springbrunnen
        if (fountain >= 0 && fountain < 1.8) {
          const h = Math.min(1, fountain * 5) * (1 + Math.sin(t * 30) * 0.05), ox = bx, oy = by + br * 2.3;
          for (const sd of [-1, 1]) {
            ctx.beginPath(); ctx.moveTo(ox + sd * 4, oy); ctx.quadraticCurveTo(ox + sd * 70 * h, oy - 70 * h, ox + sd * 128 * h, oy + 6);
            ctx.lineCap = 'round'; ctx.lineWidth = 11; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = '#8fd3ff'; ctx.stroke();
          }
          circ(ctx, ox, oy, 8); fs(ctx, '#bfe6ff', 2.5);
        }
        // Pipi-Uhr (Tropfen mit Füllring)
        if (pipiOn || fountain >= 0) {
          const px = W - 66, py = 214, wob = pipi > 0.65 ? Math.sin(t * 40) * 3 * pipi : 0;
          circ(ctx, px + wob, py, 25); fs(ctx, '#fff', 3);
          ctx.beginPath(); ctx.moveTo(px + wob, py); ctx.arc(px + wob, py, 21, -Math.PI / 2, -Math.PI / 2 + TAU * pipi); ctx.closePath();
          ctx.fillStyle = pipi > 0.7 ? '#ff9a9a' : '#bfe6ff'; ctx.fill();
          ctx.save(); ctx.translate(px + wob, py + 2); ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(12, 2, 0, 10); ctx.quadraticCurveTo(-12, 2, 0, -14); ctx.closePath(); fs(ctx, '#5ab4f5', 2.5); ctx.restore();
          if (pipi > 0.65 && fountain < 0) label(ctx, '!', px + 24, py - 26, 26, C.bad, { lw: 5 });
        }
        // Kacheln
        for (const tl of tiles) {
          const sx = Math.sin(tl.shake * 30) * tl.shake * 10;
          const sc = 1 + tl.pop * 0.15;
          ctx.save(); ctx.translate(tl.x + tl.w / 2 + sx, tl.y + tl.h / 2); ctx.scale(sc, sc);
          const x = -tl.w / 2, y = -tl.h / 2;
          if (tl.done) ctx.globalAlpha = 0.45;
          bigButton(ctx, x, y, tl.w, tl.h - 6, tl.shake > 0 ? '#ffd6d6' : '#fffaf0', tl.shake > 0 ? '#f2a0a0' : '#e8d9c2', tl.press > 0);
          const p = tl.press > 0 ? 5 : 0;
          diaperIcon(ctx, tl.k, 0, y + 34 + p, tl.w < 70 ? 40 : 46);
          label(ctx, DIAPER_STEPS[tl.k], 0, y + tl.h - 26 + p, tl.w < 70 ? 14 : 16, OL, { outline: false });
          ctx.globalAlpha = 1;
          if (tl.done) checkmark(ctx, x + tl.w - 10, y + 12, 12, 1);
          ctx.restore();
        }
      },
      down(x, y) {
        const tl = tiles.find(q => inBox(x, y, q, 4));
        if (!tl || tl.done) return;
        tl.press = 1;
        if (tl.k === steps[step]) {
          tl.done = true; tl.pop = 1; step++;
          S.sfx('pop'); S.fx.check(tl.x + tl.w / 2, tl.y - 4, 16);
          S.fx.burst('sparkle', tl.x + tl.w / 2, tl.y + 30, 6, 120, { s: 9, life: 0.5 });
          const cx = bx, cy = by + br * 2.25;
          if (tl.k === 'off') { pipiOn = true; flyOff = 0; S.sfx('swipe'); S.fx.text('Puh!', cx + 70, cy - 40, '#b7e36b', 26); }
          else if (tl.k === 'wipe') { wipeT = 0; S.sfx('swipe'); S.fx.burst('sparkle', cx, cy, 8, 90, { s: 10, life: 0.6 }); }
          else if (tl.k === 'cream') { S.sfx('squeak'); S.fx.burst('puff', cx, cy, 4, 40, { s: 8, life: 0.4 }); }
          else if (tl.k === 'powder') { S.fx.burst('puff', cx, cy, 10, 110, { s: 13, life: 0.7, drag: 3 }); }
          if (step >= n) {
            pipiOn = false; happy = 0.01;
            S.fx.burst('heart', cx, cy - 40, 8, 160, { s: 18, life: 1.1, drag: 2 });
            S.fx.burst('star', cx, cy, 10, 220, { s: 9, life: 0.8, drag: 2 });
            S.fx.text('Frisch gewickelt!', W / 2, 36, '#fff', 30);
            S.sfx('laugh'); S.win();
          }
        } else {
          tl.shake = 1; hint = 0.5; S.sfx('squeak'); S.vibrate(30);
          if (pipiOn) pipi = Math.min(0.97, pipi + 0.1);
          S.fx.cross(tl.x + tl.w / 2, tl.y + 8, 14);
        }
      }
    };
  });

  // ═════════════════════════ 2) FLÄSCHCHEN MACHEN ═════════════════════════
  function bottleShape(ctx, x, y, s, temp, rot, t) {
    // (x,y) = Bodenmitte, s = Höhe
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    const w = s * 0.42;
    // Sauger
    ctx.beginPath(); ctx.moveTo(-w * 0.28, -s * 0.84); ctx.quadraticCurveTo(-w * 0.3, -s * 1.02, 0, -s * 1.05); ctx.quadraticCurveTo(w * 0.3, -s * 1.02, w * 0.28, -s * 0.84); ctx.closePath(); fs(ctx, '#f6d3a8', 3);
    // Ring
    rr(ctx, -w * 0.58, -s * 0.86, w * 1.16, s * 0.12, 6); fs(ctx, C.babyAccent, 3);
    // Körper
    const body = () => rr(ctx, -w / 2, -s * 0.74, w, s * 0.74, w * 0.3);
    body(); ctx.fillStyle = 'rgba(235,246,255,0.95)'; ctx.fill();
    ctx.save(); body(); ctx.clip();
    const mc = temp == null ? MILK : (temp < 0.5 ? G.mixColor('#d6ecff', MILK, temp * 2) : G.mixColor(MILK, '#ffc9b0', (temp - 0.5) * 2));
    const lvl = -s * 0.52 + Math.sin(t * 3) * 2;
    ctx.beginPath(); ctx.moveTo(-w, lvl); ctx.quadraticCurveTo(0, lvl + Math.sin(t * 5) * 4, w, lvl); ctx.lineTo(w, 5); ctx.lineTo(-w, 5); ctx.closePath(); ctx.fillStyle = mc; ctx.fill();
    ctx.strokeStyle = 'rgba(43,34,51,0.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(w * 0.15, -i * s * 0.13); ctx.lineTo(w * 0.42, -i * s * 0.13); ctx.stroke(); }
    ctx.restore();
    body(); ink(ctx, 3);
    gloss(ctx, -w * 0.22, -s * 0.45, w * 0.08, s * 0.18, 0, 0.7);
    heartPath(ctx, -w * 0.05, -s * 0.2, w * 0.3); ctx.fillStyle = PINK; ctx.fill();
    ctx.restore();
  }
  def('bottle', 'Fläschchen machen', 'Stopp im grünen Bereich!', 7, S => {
    const W = S.W, H = S.H, d = S.d;
    const zoneW = lerp(0.24, 0.15, d), zc = rand(0.42 + zoneW / 2, 0.82 - zoneW / 2);
    const z0 = zc - zoneW / 2, z1 = zc + zoneW / 2;
    const period = lerp(1.9, 1.35, d);
    const bar = { x: 34, y: 318, w: W - 68, h: 36 };
    const btn = { x: 70, y: H - 92, w: W - 140, h: 72 };
    let phase = Math.PI * 0.15, lock = 0, result = null, resT = 0, press = 0, won = -1;
    let v = 0;
    const babyX = 96, babyY = 118, babyR = 46;
    const bottleHome = { x: 262, y: 248 };
    S.dbg = { get v() { return v; }, z0, z1, get lock() { return lock; } };
    return {
      update(dt) {
        press = Math.max(0, press - dt * 6);
        if (won >= 0) { won += dt; if (Math.random() < dt * 5) S.fx.add('heart', babyX + rand(-60, 60), babyY - 60 + rand(-20, 20), { vy: -60, s: rand(14, 22), life: 1.1 }); return; }
        if (lock > 0) { lock -= dt; if (lock <= 0) result = null; }
        else if (!S.over()) phase += dt * TAU / period;
        v = 0.5 - 0.5 * Math.cos(phase);
        if (!S.over() && v > 0.8 && Math.random() < dt * 8) S.fx.add('puff', bottleHome.x + rand(-12, 12), 82, { vy: -50, vx: rand(-10, 10), s: 7, life: 0.8, col: '#ffffff' });
        resT += dt;
      },
      draw(ctx) {
        const t = S.t;
        // Küche
        ctx.fillStyle = C.wallKitchen; ctx.fillRect(-12, -12, W + 24, H + 24);
        ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#e6caa0'; ctx.lineWidth = 2;
        for (let y = 130; y < 238; y += 27) { ctx.beginPath(); ctx.moveTo(150, y); ctx.lineTo(W + 12, y); ctx.stroke(); }
        for (let x = 150; x < W + 12; x += 27) { ctx.beginPath(); ctx.moveTo(x, 130); ctx.lineTo(x, 238); ctx.stroke(); }
        ctx.restore();
        // Hängeschrank
        rr(ctx, 170, -20, 180, 92, 10); fs(ctx, C.furniture, 3);
        rr(ctx, 180, -10, 76, 72, 6); fs(ctx, '#a3acc4', 2.5); rr(ctx, 264, -10, 76, 72, 6); fs(ctx, '#a3acc4', 2.5);
        // Arbeitsplatte + Schrank
        rr(ctx, 140, 238, W, 22, 6); fs(ctx, C.wood, 3);
        rr(ctx, 150, 260, W, H, 8); fs(ctx, C.furniture, 3);
        // Wärmer
        rr(ctx, 214, 176, 96, 64, 16); fs(ctx, '#f3f0ff', 3);
        rr(ctx, 222, 214, 80, 18, 8); fs(ctx, '#d7d2ee', 2.5);
        circ(ctx, 290, 223, 5); ctx.fillStyle = v > z1 ? C.bad : (v >= z0 ? C.good : BLUE); ctx.fill(); ink(ctx, 2);
        // Flasche
        let bxp = bottleHome.x, byp = bottleHome.y - 16, brot = Math.sin(t * 20) * (v > 0.85 ? 0.04 : 0), bs = 150;
        const drinking = won >= 0.5;
        if (won >= 0) {
          const k = G.easeInOut(Math.min(1, won / 0.5)), a = -1.0, L = 1.05 * 104;
          const tx = babyX - L * Math.sin(a), ty = babyY + babyR * 0.5 + L * Math.cos(a);
          bxp = lerp(bxp, tx, k); byp = lerp(byp, ty, k) - Math.sin(k * Math.PI) * 60; brot = lerp(0, a, k) + (drinking ? Math.sin(won * 6) * 0.03 : 0); bs = lerp(150, 104, k);
        }
        if (result && lock > 0) brot += Math.sin(t * 40) * 0.08;
        // Hochstuhl
        rr(ctx, babyX - 66, babyY - 70, 132, 210, 30); fs(ctx, '#ffd0a8', 3);
        rr(ctx, babyX - 54, babyY - 58, 108, 190, 24); fs(ctx, '#ffe2c8', 2);
        limb(ctx, [[babyX - 50, 250], [babyX - 70, H + 20]], 12, C.wood);
        limb(ctx, [[babyX + 50, 250], [babyX + 70, H + 20]], 12, C.wood);
        const bo = { t, arms: 'tray' };
        if (won >= 0) { bo.eyeStyle = 'happy'; bo.mouth = drinking ? 'o' : 'grin'; bo.cheeks = drinking ? 1.25 + Math.sin(won * 6) * 0.08 : 1; }
        else if (result === 'hot') { bo.eyeStyle = 'wide'; bo.mouth = 'o'; bo.brow = 'worried'; }
        else if (result === 'cold') { bo.eyeStyle = 'squeeze'; bo.mouth = 'frown'; }
        else if (S.ended) { bo.mouth = 'cry'; bo.tears = 1; bo.eyeStyle = 'squeeze'; }
        else { bo.mouth = 'o'; bo.lookX = 1; bo.lookY = 0.3; bo.drool = 0.5 + 0.5 * Math.sin(t * 2); }
        const bounce = won < 0 && !S.ended ? Math.abs(Math.sin(t * 6)) * 3 : 0;
        babySit(ctx, babyX, babyY - bounce, babyR, Object.assign(bo, { noLegs: true }));
        // Tablett
        rr(ctx, babyX - 76, 196, 152, 26, 12); fs(ctx, '#fff', 3);
        rr(ctx, babyX - 76, 214, 152, 10, 5); ctx.fillStyle = '#e2e2ef'; ctx.fill();
        // Löffel klopfen (hungrig)
        if (won < 0 && !S.ended) { const k = Math.abs(Math.sin(t * 6)); ctx.save(); ctx.translate(babyX + 50, 190 - k * 16); ctx.rotate(-0.6 - k * 0.3); limb(ctx, [[0, 0], [0, -34]], 6, '#c6cde0'); ell(ctx, 0, -40, 9, 12); fs(ctx, '#c6cde0', 2.5); ctx.restore(); }
        // Flasche zeichnen (nach Baby, damit sie beim Trinken vorne ist)
        bottleShape(ctx, bxp, byp, bs, won >= 0 ? zc : v, brot, t);
        if (drinking) { hand(ctx, bxp - 34, byp - 30, 8); hand(ctx, bxp - 12, byp - 44, 8); }
        // Thermometer-Leiste
        rr(ctx, bar.x - 12, bar.y - 40, bar.w + 24, bar.h + 52, 18); fs(ctx, C.cream, 3);
        ctx.save(); rr(ctx, bar.x, bar.y, bar.w, bar.h, bar.h / 2); ctx.clip();
        const g = ctx.createLinearGradient(bar.x, 0, bar.x + bar.w, 0);
        g.addColorStop(0, '#5aa8ff'); g.addColorStop(z0, '#bfe0ff'); g.addColorStop(z1, '#ffd0b0'); g.addColorStop(1, '#ff5a4a');
        ctx.fillStyle = g; ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
        rr(ctx, bar.x + bar.w * z0, bar.y - 2, bar.w * zoneW, bar.h + 4, 6); ctx.fillStyle = C.good; ctx.fill(); ink(ctx, 2.5);
        ctx.restore();
        rr(ctx, bar.x, bar.y, bar.w, bar.h, bar.h / 2); ink(ctx, 3);
        heartPath(ctx, bar.x + bar.w * zc, bar.y + bar.h / 2, 16); fs(ctx, '#fff', 2);
        // Schneeflocke & Flamme
        ctx.save(); ctx.translate(bar.x + 4, bar.y - 18); ctx.strokeStyle = '#5aa8ff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke(); } ctx.restore();
        label(ctx, 'kalt', bar.x + 34, bar.y - 18, 14, '#5aa8ff', { outline: false });
        label(ctx, 'heiß', bar.x + bar.w - 34, bar.y - 18, 14, '#ff5a4a', { outline: false });
        ctx.save(); ctx.translate(bar.x + bar.w - 4, bar.y - 18); ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(10, 0, 5, 8); ctx.quadraticCurveTo(0, 12, -5, 8); ctx.quadraticCurveTo(-10, 0, 0, -11); ctx.closePath(); fs(ctx, '#ff8a3c', 2); ctx.restore();
        // Zeiger
        const mx = bar.x + v * bar.w;
        ctx.save(); ctx.translate(mx, bar.y);
        ctx.beginPath(); ctx.moveTo(0, bar.h + 4); ctx.lineTo(0, -2); ctx.lineWidth = 6; ctx.strokeStyle = OL; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(13, -16); ctx.lineTo(0, 2); ctx.closePath(); fs(ctx, '#fff', 3);
        ctx.restore();
        if (result === 'hot' || result === 'cold') crossmark(ctx, mx, bar.y + bar.h / 2, 15, Math.min(1, resT * 5));
        if (won >= 0) checkmark(ctx, mx, bar.y + bar.h / 2, 16, Math.min(1, won * 5));
        // Stopp-Knopf
        const pressed = press > 0;
        bigButton(ctx, btn.x, btn.y, btn.w, btn.h - 8, '#ff6b81', '#d94461', pressed);
        label(ctx, 'STOPP!', W / 2, btn.y + (btn.h - 8) / 2 + (pressed ? 5 : 0), 30, '#fff', { lw: 6 });
      },
      down(x, y) {
        if (lock > 0 || won >= 0) return;
        press = 1;
        if (v >= z0 && v <= z1) {
          won = 0; S.sfx('pop'); S.fx.text('Perfekt!', W / 2, bar.y - 60, '#fff', 34);
          S.fx.burst('sparkle', bar.x + v * bar.w, bar.y + 18, 10, 160, { s: 11, life: 0.6 });
          S.fx.burst('heart', babyX, babyY - 60, 6, 140, { s: 16, life: 1, drag: 2 });
          S.win();
        } else {
          result = v > z1 ? 'hot' : 'cold'; resT = 0; lock = 0.55; S.sfx('squeak'); S.shake = 0.3; S.vibrate(30);
          S.fx.text(result === 'hot' ? 'Zu heiß!' : 'Zu kalt!', W / 2 + 60, bar.y - 60, result === 'hot' ? '#ff7a5a' : '#7cc8ff', 28);
          if (result === 'hot') S.fx.burst('puff', bottleHome.x, 90, 5, 50, { s: 10, life: 0.7, vy: -40 });
          else S.fx.burst('sparkle', bottleHome.x, 170, 6, 80, { s: 8, life: 0.6, col: '#d6ecff' });
        }
      }
    };
  });

  // ═════════════════════════ 3) BÄUERCHEN ═════════════════════════
  def('burp', 'Bäuerchen machen', 'Klopf im Takt auf den Rücken!', 7, S => {
    const W = S.W, H = S.H, d = S.d;
    const need = d >= 0.5 ? 5 : 4, period = lerp(0.78, 0.62, d), win = lerp(0.2, 0.13, d), first = 1.0;
    const tgt = { x: W / 2, y: H - 72, r: 38 };
    const bx = W / 2 + 6, by = 128, br = 58;
    let hits = 0, used = -1, pat = 0, squash = 0, hic = 0, burpT = -1, judge = null, judgeT = 0;
    const beatIdx = t => Math.round((t - first) / period);
    const beatTime = i => first + i * period;
    S.dbg = { get toBeat() { const i = Math.max(0, beatIdx(S.t)); return beatTime(i) - S.t; }, get hits() { return hits; }, period, first };
    return {
      update(dt) {
        pat = Math.max(0, pat - dt * 6); squash = Math.max(0, squash - dt * 4); hic = Math.max(0, hic - dt * 2.5); judgeT += dt;
        if (burpT >= 0) { burpT += dt; if (Math.random() < dt * 5) S.fx.add('heart', bx + rand(-70, 70), by + rand(-40, 40), { vy: -50, s: rand(14, 22), life: 1.1 }); }
      },
      draw(ctx) {
        const t = S.t;
        wallpaper(ctx, W, H, C.wallLiving, 'heart', '#fff', 0.55);
        // Bild an der Wand
        rr(ctx, 20, 26, 62, 50, 6); fs(ctx, C.wood, 3); rr(ctx, 28, 34, 46, 34, 3); fs(ctx, '#bfe6ff', 2);
        circ(ctx, 50, 56, 9); ctx.fillStyle = '#ffd84d'; ctx.fill();
        // Sofa-Lehne
        rr(ctx, -20, 230, W + 40, 120, 30); fs(ctx, C.sofa, 3.5);
        rr(ctx, -20, 300, W + 40, 200, 20); fs(ctx, C.sofaDark, 3.5);
        // Papas Arm von links (hinter dem Baby) – Hand klopft auf den Rücken
        const px = bx - br * 0.95 + pat * 14;
        limb(ctx, [[-20, 320], [px - 70, 286], [px - 6, 218 - pat * 4]], 34, C.patrick);
        // Patricks Schoß (Knie)
        shade(ctx, () => rr(ctx, 26, 232, W - 52, 74, 34), C.pants, C.pantsShade, 0, 10, 3.5);
        ctx.beginPath(); ctx.moveTo(W / 2, 240); ctx.quadraticCurveTo(W / 2 + 4, 270, W / 2, 300); ctx.strokeStyle = C.pantsShade; ctx.lineWidth = 3; ctx.stroke();
        // Baby
        const sq = squash * 0.08, hy = hic * 10;
        ctx.save(); ctx.translate(bx, 300); ctx.scale(1 + sq, 1 - sq); ctx.translate(-bx, -300);
        const o = { t, arms: 'down' };
        if (burpT >= 0) { o.eyeStyle = 'happy'; o.mouth = burpT < 0.6 ? 'open' : 'grin'; o.arms = 'up'; }
        else if (S.ended) { o.mouth = 'cry'; o.tears = 1; o.eyeStyle = 'squeeze'; }
        else if (hic > 0) { o.eyeStyle = 'wide'; o.mouth = 'o'; o.brow = 'up'; }
        else { o.mouth = hits > 0 ? 'pout' : 'frown'; o.cheeks = 1 + hits * 0.08; o.eyes = 0.85; o.lookY = -0.2; o.brow = 'worried'; }
        babySit(ctx, bx, by - hy, br, o);
        ctx.restore();
        // Hand (vorn an der Seite sichtbar)
        ctx.save(); ctx.translate(px, 214 - pat * 4); ctx.rotate(-0.2);
        ell(ctx, 0, 0, 24, 18); fs(ctx, C.skin, 3);
        for (let i = 0; i < 3; i++) { ell(ctx, 16, -10 + i * 9, 12, 5.5, 0.1); fs(ctx, C.skin, 2.5); }
        ctx.restore();
        if (pat > 0.5) { ctx.save(); ctx.globalAlpha = pat; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(px - 30, 214 + i * 16); ctx.lineTo(px - 46, 214 + i * 22); ctx.stroke(); } ctx.restore(); }
        // Luftblase am Mund
        if (burpT < 0 && hits > 0) {
          const r = 5 + hits * 4.5 + Math.sin(t * 6) * 1.5;
          const cx = bx + br * 0.22 + r, cy = by + br * 0.66;
          circ(ctx, cx, cy, r); ctx.fillStyle = 'rgba(190,230,255,0.28)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#5aa8e0'; ctx.stroke();
          ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, Math.PI * 1.1, Math.PI * 1.45); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.stroke();
          circ(ctx, cx + r * 0.4, cy + r * 0.35, r * 0.1); ctx.fillStyle = '#fff'; ctx.fill();
        }
        if (burpT >= 0) {
          const k = Math.min(1, burpT * 4);
          ctx.save(); ctx.translate(bx + 96, by - 70 - burpT * 10); ctx.rotate(-0.12); ctx.scale(G.easeOutBack(k), G.easeOutBack(k));
          star5Path(ctx, 0, 0, 72, 46, 0.2); fs(ctx, '#fff3a0', 3.5);
          label(ctx, 'BÖRPS!', 0, 3, 30, C.accent, { lw: 6 });
          ctx.restore();
        }
        // Takt-Ziel
        rr(ctx, 12, tgt.y - 66, W - 24, 128, 22); fs(ctx, C.cream, 3);
        if (!S.over()) {
          const nb = Math.max(0, beatIdx(t)), nt = beatTime(nb) - t;
          const nextT = nt < -win * 0.6 || nb <= used ? beatTime(Math.max(nb, used) + 1) - t : nt;
          const ringR = tgt.r + Math.max(0, nextT) / period * 70;
          const near = Math.abs(nextT) < win;
          ctx.save(); ctx.globalAlpha = clamp(1 - nextT / period, 0.2, 1);
          circ(ctx, tgt.x, tgt.y, ringR); ctx.lineWidth = 7; ctx.strokeStyle = near ? C.good : C.accent; ctx.stroke(); ctx.restore();
        }
        circ(ctx, tgt.x, tgt.y, tgt.r); fs(ctx, judge === 'good' && judgeT < 0.25 ? '#b8f0cf' : '#fff', 3.5);
        ctx.save(); ctx.translate(tgt.x, tgt.y + 2); ctx.rotate(-0.25);
        ell(ctx, -4, 4, 16, 13); fs(ctx, C.skin, 2.5); for (let i = 0; i < 4; i++) { ell(ctx, -14 + i * 7, -10, 4, 9); fs(ctx, C.skin, 2); }
        ctx.restore();
        // Treffer-Punkte (über dem Ring)
        for (let i = 0; i < need; i++) {
          const dx = W / 2 + (i - (need - 1) / 2) * 24;
          circ(ctx, dx, tgt.y - 50, 8); fs(ctx, i < hits ? C.good : '#e6dff0', 2.5);
        }
        label(ctx, 'klopf!', tgt.x + 80, tgt.y + 4, 20, C.accent, { lw: 5, outline: '#fff' });
        label(ctx, 'klopf!', tgt.x - 80, tgt.y + 4, 20, C.accent, { lw: 5, outline: '#fff' });
      },
      down() {
        if (burpT >= 0) return;
        const t = S.t, i = beatIdx(t);
        pat = 1; S.sfx('tap');
        const diff = t - beatTime(i);
        if (i >= 0 && i > used && Math.abs(diff) <= win) {
          used = i; hits++; squash = 1; judge = 'good'; judgeT = 0;
          S.fx.burst('sparkle', tgt.x, tgt.y, 6, 120, { s: 9, life: 0.5 });
          S.fx.text(Math.abs(diff) < win * 0.4 ? 'Super!' : 'Gut!', tgt.x, tgt.y - 82, C.good, 24);
          if (hits >= need) {
            burpT = 0; S.sfx('laugh'); S.shake = 0.5;
            S.fx.burst('puff', bx + 10, by + 40, 8, 90, { s: 14, life: 0.8, drag: 2 });
            S.fx.burst('star', bx, by, 10, 220, { s: 9, life: 0.8, drag: 2 });
            S.win();
          }
        } else {
          if (i >= 0) used = Math.max(used, i);
          hic = 1; judge = 'bad'; judgeT = 0; S.sfx('squeak');
          S.fx.text('Hicks!', bx + 72, by - 30, '#fff', 24);
        }
      }
    };
  });

  // ═════════════════════════ 4) IN DEN SCHLAF SCHAUKELN ═════════════════════════
  def('rock', 'In den Schlaf schaukeln', 'Gleichmäßig hin und her wischen!', 8, S => {
    const W = S.W, H = S.H, d = S.d;
    const LO = 70, HI = lerp(980, 760, d), VMAX = HI * 1.6;
    const sleepRate = 1 / lerp(3.6, 4.6, d);
    const pivot = { x: W / 2, y: 300 };
    let ang = 0, angT = 0, dragging = false, anchorX = 0, lastX = 0, lastT = 0, speed = 0, rawV = 0;
    let sleep = 0, agit = 0, woke = -1, asleep = -1, blink = 0, idleT = 0, nextBlink = 2;
    const tempoBar = { x: 58, y: H - 70, w: W - 116, h: 22 };
    S.dbg = { get sleep() { return sleep; }, get agit() { return agit; }, get speed() { return speed; } };
    const wake = () => {
      woke = 0; S.sfx('cry'); S.shake = 0.8; S.vibrate(80);
      S.fx.text('WÄÄÄH!', W / 2, 70, '#fff', 40);
      S.fx.burst('drop', W / 2 - 60, 170, 8, 200, { s: 6, g: 500, life: 0.9 });
      S.lose();
    };
    return {
      update(dt) {
        ang += (angT - ang) * Math.min(1, dt * 12);
        if (!dragging) angT *= Math.exp(-dt * 1.2);
        // Geschwindigkeit glätten (rawV aus move)
        rawV *= Math.exp(-dt * 6);
        speed += (rawV - speed) * Math.min(1, dt * 7);
        if (woke >= 0) { woke += dt; return; }
        if (asleep >= 0) { asleep += dt; if (Math.random() < dt * 2.5) S.fx.add('zzz', W / 2 - 40, 140, { vy: -30, vx: 12, s: 26, life: 1.6, rot: 0 }); return; }
        if (S.over()) return;
        if (speed > HI) { agit += dt * (lerp(0.9, 1.2, d) + (speed - HI) / HI * 1.6); }
        else agit = Math.max(0, agit - dt * 0.7);
        if (speed >= LO && speed <= HI) { sleep += dt * sleepRate * (agit > 0.3 ? 0.4 : 1); idleT = 0; }
        else if (speed < LO) { idleT += dt; if (idleT > 0.6) sleep = Math.max(0, sleep - dt * 0.12); }
        if (agit >= 1) { agit = 1; wake(); return; }
        if (sleep >= 1) {
          sleep = 1; asleep = 0; S.sfx('pop');
          S.fx.text('Psst … ' + BN() + ' schläft!', W / 2, 150, '#fff6c0', 28);
          S.fx.burst('sparkle', W / 2, 140, 12, 180, { s: 10, life: 0.8, col: '#fff6c0' });
          S.win();
        }
        nextBlink -= dt; if (nextBlink <= 0) { blink = 0.15; nextBlink = rand(1.5, 3); } blink = Math.max(0, blink - dt);
        if (Math.random() < dt * 3 && sleep > 0.1 && speed >= LO && speed <= HI) S.fx.add('sparkle', rand(20, W - 20), rand(20, 240), { s: 6, life: 0.8, col: '#fff6c0', rot: 0 });
      },
      draw(ctx) {
        const t = S.t;
        wallpaper(ctx, W, H, '#3a4280', 'star', '#fff6c0', 0.22);
        nightWindow(ctx, W - 118, 20, 96, 96, t);
        // Nachtlicht-Schein
        const gl = ctx.createRadialGradient(W / 2, 220, 10, W / 2, 220, 230);
        gl.addColorStop(0, 'rgba(255,220,150,0.35)'); gl.addColorStop(1, 'rgba(255,220,150,0)');
        ctx.fillStyle = gl; ctx.fillRect(-12, -12, W + 24, H + 24);
        // Boden
        ctx.fillStyle = '#5b4a7a'; ctx.fillRect(-12, 330, W + 24, H);
        ctx.beginPath(); ctx.moveTo(-12, 330); ctx.lineTo(W + 12, 330); ink(ctx, 3);
        ell(ctx, W / 2, 338, 150, 18); ctx.fillStyle = 'rgba(30,20,50,0.35)'; ctx.fill();
        // Mobile
        ctx.save(); ctx.translate(W / 2 - 40, 0);
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 22); ink(ctx, 2.5);
        const rotM = t * 0.8 + ang * 2;
        ell(ctx, 0, 30, 66, 9); ctx.lineWidth = 7; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = C.wood; ctx.stroke();
        const items = ['moon', 'star', 'cloud'];
        for (let i = 0; i < 3; i++) {
          const an = rotM + i * TAU / 3, ix = Math.sin(an) * 66, iy = 64 + Math.cos(an) * 9 + Math.sin(t * 2 + i) * 4;
          ctx.beginPath(); ctx.moveTo(ix, 30 + Math.cos(an) * 9); ctx.lineTo(ix, iy - 12); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff6c0'; ctx.stroke();
          if (items[i] === 'moon') { moonPath(ctx, ix, iy, 13); fs(ctx, '#fff3b0', 2.5); }
          else if (items[i] === 'star') { star5Path(ctx, ix, iy, 14, 6.5, 0); fs(ctx, '#ffd84d', 2.5); }
          else { cloudPath(ctx, ix, iy, 30); fs(ctx, '#fff', 2.5); }
        }
        ctx.restore();
        // Wiege (dreht um Pivot)
        ctx.save(); ctx.translate(pivot.x, pivot.y + 30); ctx.rotate(ang); ctx.translate(-pivot.x, -(pivot.y + 30));
        // Kufen
        ctx.beginPath(); ctx.arc(pivot.x, pivot.y - 260, 290, Math.PI * 0.32, Math.PI * 0.68);
        ctx.lineWidth = 18; ctx.strokeStyle = OL; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineWidth = 12; ctx.strokeStyle = C.woodDark; ctx.stroke();
        // Rückwand
        rr(ctx, 40, 150, 46, 110, 18); fs(ctx, C.wood, 3);
        // Kissen + Baby + Decke
        ell(ctx, 104, 196, 56, 26); fs(ctx, '#fff', 3);
        const o = { t, tilt: -0.18 };
        if (woke >= 0) { o.mouth = 'cry'; o.tears = 1; o.eyeStyle = 'squeeze'; o.brow = 'angry'; }
        else if (asleep >= 0) { o.eyes = 0; o.mouth = 'sleep'; }
        else {
          let e = 1 - sleep * 1.05; if (agit > 0.35) { e = 1; o.eyeStyle = 'wide'; o.brow = 'angry'; }
          if (blink > 0 && agit < 0.35) e = Math.min(e, 0.05);
          o.eyes = clamp(e, 0, 1);
          o.mouth = agit > 0.6 ? 'frown' : (agit > 0.35 ? 'o' : (sleep > 0.55 ? 'sleep' : 'smile'));
          o.pacifier = agit <= 0.35 && sleep > 0.25 && sleep <= 0.55;
        }
        babyHead(ctx, 112, 176, 50, o);
        // Decke
        ctx.beginPath(); ctx.moveTo(130, 230); ctx.quadraticCurveTo(150, 186, 200, 196); ctx.quadraticCurveTo(260, 186, 300, 210); ctx.lineTo(300, 240); ctx.lineTo(130, 240); ctx.closePath();
        fs(ctx, PINK, 3);
        ctx.save(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.7;
        for (let i = 0; i < 6; i++) { star5Path(ctx, 150 + i * 28, 214 + (i % 2) * 10, 6, 2.6, 0); ctx.fill(); } ctx.restore();
        // Händchen auf der Decke
        hand(ctx, 158, 214, 10);
        // Vorderwand
        const front = () => { ctx.beginPath(); ctx.moveTo(44, 222); ctx.lineTo(W - 44, 222); ctx.quadraticCurveTo(W - 50, 290, W / 2 + 60, 300); ctx.lineTo(W / 2 - 60, 300); ctx.quadraticCurveTo(50, 290, 44, 222); ctx.closePath(); };
        shade(ctx, front, C.wood, C.woodDark, 0, 10, 3.5);
        heartPath(ctx, W / 2, 262, 30); fs(ctx, '#ffb3c7', 3);
        ctx.restore();
        // Fußende-Pfosten
        // Schlaf-Mond-Anzeige
        const tb = tempoBar;
        rr(ctx, 12, tb.y - 62, W - 24, 128, 22); fs(ctx, '#232a58', 3);
        // Schlaf-Anzeige (Mond)
        moonPath(ctx, tb.x - 22, tb.y - 38, 12); fs(ctx, '#fff3b0', 2);
        rr(ctx, tb.x, tb.y - 46, tb.w, 16, 8); ctx.fillStyle = '#151a3a'; ctx.fill();
        if (sleep > 0.01) { rr(ctx, tb.x, tb.y - 46, Math.max(16, tb.w * sleep), 16, 8); ctx.fillStyle = '#fff3b0'; ctx.fill(); }
        rr(ctx, tb.x, tb.y - 46, tb.w, 16, 8); ink(ctx, 2.5);
        label(ctx, 'Zzz', tb.x + tb.w + 22, tb.y - 38, 15, '#fff3b0', { outline: false });
        // Tempo-Anzeige
        ctx.save(); rr(ctx, tb.x, tb.y, tb.w, tb.h, tb.h / 2); ctx.clip();
        const fLo = LO / VMAX, fHi = HI / VMAX;
        ctx.fillStyle = '#8e98b3'; ctx.fillRect(tb.x, tb.y, tb.w * fLo, tb.h);
        ctx.fillStyle = C.good; ctx.fillRect(tb.x + tb.w * fLo, tb.y, tb.w * (fHi - fLo), tb.h);
        ctx.fillStyle = C.bad; ctx.fillRect(tb.x + tb.w * fHi, tb.y, tb.w, tb.h);
        ctx.restore(); rr(ctx, tb.x, tb.y, tb.w, tb.h, tb.h / 2); ink(ctx, 3);
        label(ctx, 'sanft', tb.x + tb.w * (fLo + fHi) / 2, tb.y + tb.h / 2 + 1, 14, '#fff', { lw: 3.5 });
        label(ctx, 'wild!', tb.x + tb.w * (fHi + 1) / 2, tb.y + tb.h / 2 + 1, 14, '#fff', { lw: 3.5 });
        const nx = tb.x + clamp(speed / VMAX, 0, 1) * tb.w;
        ctx.beginPath(); ctx.moveTo(nx - 10, tb.y - 14); ctx.lineTo(nx + 10, tb.y - 14); ctx.lineTo(nx, tb.y + 2); ctx.closePath(); fs(ctx, '#fff', 2.5);
        // Wisch-Hinweis
        const hk = Math.sin(t * 3.5);
        ctx.save(); ctx.globalAlpha = dragging ? 0.35 : 1;
        ctx.translate(W / 2 + hk * 60, tb.y + 42);
        ctx.beginPath(); ctx.moveTo(-90 - hk * 60, 0); ctx.lineTo(90 - hk * 60, 0); ctx.setLineDash([6, 8]); ctx.lineWidth = 3; ctx.strokeStyle = '#fff6c0'; ctx.stroke(); ctx.setLineDash([]);
        circ(ctx, 0, 0, 13); fs(ctx, C.skin, 3); gloss(ctx, -4, -4, 4, 3, 0, 0.6);
        ctx.restore();
        label(ctx, '◀', W / 2 - 112, tb.y + 42, 18, '#fff6c0', { outline: false });
        label(ctx, '▶', W / 2 + 112, tb.y + 42, 18, '#fff6c0', { outline: false });
        // Warnung
        if (agit > 0.35 && woke < 0) bubble(ctx, agit > 0.7 ? 'Hm?!' : 'Hä?', 210, 108, 22, 150, 140, Math.min(1, (agit - 0.35) * 8));
        vignette(ctx, W, H, 0.45);
      },
      down(x) { dragging = true; anchorX = x - angT / 0.0045; lastX = x; lastT = S.t; },
      move(x) {
        if (!dragging) return;
        const dt = Math.max(1 / 120, S.t - lastT);
        const v = Math.abs(x - lastX) / dt;
        if (S.t - lastT > 0) rawV = Math.max(rawV * 0.6, lerp(rawV, v, 0.5));
        lastX = x; lastT = S.t;
        angT = clamp((x - anchorX) * 0.0045, -0.3, 0.3);
        if (Math.abs(angT) >= 0.3) anchorX = x - Math.sign(angT) * 0.3 / 0.0045;
      },
      up() { dragging = false; }
    };
  });

  // ═════════════════════════ 5) SCHNULLER SUCHEN ═════════════════════════
  def('pacifier', 'Schnuller suchen', 'Finde den Schnuller!', 7, S => {
    const W = S.W, H = S.H, d = S.d;
    // Plätze innerhalb des runden Teppichs (Mitte W/2, 338)
    const rug = { x: W / 2, y: 338, rx: W * 0.56, ry: 132 };
    const sp = d >= 0.5 ? 66 : 76, places = [];
    for (let row = 0, y = rug.y - rug.ry + 40; y < rug.y + rug.ry - 30; y += sp * 0.86, row++) {
      for (let x = rug.x - rug.rx + 34 + (row % 2) * sp / 2; x < rug.x + rug.rx - 30; x += sp) {
        const nx = (x - rug.x) / (rug.rx - 26), ny = (y - rug.y) / (rug.ry - 22);
        if (nx * nx + ny * ny <= 1) places.push([x, y]);
      }
    }
    const kinds = ['duck', 'ball', 'block', 'teddy', 'car', 'rattle', 'rings', 'book', 'sock', 'star', 'cup', 'teether'];
    const items = [];
    const N = Math.min(places.length, d >= 0.5 ? 15 : 11);
    const order = G.shuffle(places).slice(0, N);
    const inner = order.map((p, i) => [i, Math.hypot((p[0] - rug.x) / rug.rx, (p[1] - rug.y) / rug.ry)]).filter(q => q[1] < 0.75);
    const pslot = inner.length ? G.pick(inner)[0] : 0;
    let ki = G.shuffle(kinds);
    if (d < 0.5) ki = ki.filter(k => k !== 'teether' && k !== 'cup');
    for (let i = 0; i < N; i++) {
      const it = {
        x: order[i][0] + rand(-7, 7), y: order[i][1] + rand(-6, 6),
        kind: i === pslot ? 'pacifier' : ki[i % ki.length], rot: rand(-0.5, 0.5), s: d >= 0.5 ? rand(46, 54) : rand(52, 60),
        col: G.pick(TOY_COLS), letter: G.pick(['A', 'B', 'C', 'Z']), wob: 0
      };
      if (it.kind === 'teether') it.col = G.pick([PINK, C.babyAccent]);
      items.push(it);
    }
    const pac = items.find(i => i.kind === 'pacifier');
    pac.s = d >= 0.5 ? 46 : 54;
    // Verdeckung bei höherer Schwierigkeit
    const covers = [];
    if (d >= 0.5) covers.push({ x: pac.x + (pac.x < rug.x ? 1 : -1) * 22, y: pac.y + 14, kind: G.pick(['book', 'sock', 'teddy']), s: 50, rot: rand(-0.4, 0.4), col: G.pick(TOY_COLS), wob: 0 });
    const bx = W / 2, by = 88, br = 50;
    let found = -1, hintT = d < 0.5 ? 3.4 : 99;
    S.dbg = { pac: () => [S.R.x + pac.x, S.R.y + pac.y] };
    return {
      update(dt) {
        for (const it of items.concat(covers)) it.wob = Math.max(0, it.wob - dt * 2.5);
        if (found >= 0) { found += dt; if (found > 0.5 && Math.random() < dt * 5) S.fx.add('heart', bx + G.pick([-1, 1]) * rand(60, 110), by + rand(-40, 20), { vy: -55, s: rand(14, 22), life: 1.1 }); }
        else if (S.t > hintT && !S.over() && Math.random() < dt * 4) S.fx.add('sparkle', pac.x + rand(-26, 26), pac.y + rand(-22, 22), { s: 8, life: 0.6 });
        if (found < 0 && !S.over() && Math.random() < dt * 5) S.fx.add('drop', bx + G.pick([-1, 1]) * 30, by + 10, { vx: G.pick([-1, 1]) * rand(60, 120), vy: rand(-160, -90), g: 600, s: 5, life: 0.8 });
      },
      draw(ctx) {
        const t = S.t;
        wallpaper(ctx, W, H, '#fbe3ec', 'heart', '#fff', 0.7);
        woodFloor(ctx, 200, W, H);
        // Teppich
        ell(ctx, W / 2, 338, W * 0.56, 132); fs(ctx, '#b8e6d6', 3.5);
        ell(ctx, W / 2, 338, W * 0.48, 112); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.setLineDash([10, 10]); ctx.stroke(); ctx.setLineDash([]);
        // Laufstall-Gitter hinter dem Baby
        rr(ctx, bx - 120, 40, 240, 158, 14); ctx.lineWidth = 8; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
        for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo(bx - 120 + i * 24, 44); ctx.lineTo(bx - 120 + i * 24, 196); ctx.lineWidth = 5; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke(); }
        // Baby
        const crying = found < 0;
        const shakeX = crying && !S.over() ? Math.sin(t * 30) * 1.5 : 0;
        {
          const o = { t, arms: crying ? 'up' : 'down' };
          if (crying) { o.mouth = 'cry'; o.tears = 1; o.eyeStyle = 'squeeze'; o.brow = 'worried'; }
          else if (found < 0.45) { o.eyeStyle = 'wide'; o.mouth = 'o'; o.lookY = 1; }
          else { o.eyeStyle = 'happy'; o.pacifier = true; }
          babySit(ctx, bx + shakeX, by, br, o);
        }
        if (crying && !S.over()) bubble(ctx, 'Wäää!', bx + 112, 52, 22, bx + 42, 86, Math.min(1, t * 3));
        // Dinge
        const drawIt = it => {
          const w = Math.sin(it.wob * 25) * it.wob * 0.3;
          ell(ctx, it.x + 3, it.y + it.s * 0.36, it.s * 0.38, it.s * 0.09); ctx.fillStyle = 'rgba(43,34,51,0.18)'; ctx.fill();
          toy(ctx, it.kind, it.x, it.y, it.s, { rot: it.rot + w, col: it.col, letter: it.letter });
        };
        for (const it of items) { if (it === pac && found >= 0) continue; drawIt(it); }
        for (const it of covers) drawIt(it);
        // Schnuller fliegt zum Mund
        if (found >= 0 && found < 0.45) {
          const k = G.easeInOut(found / 0.45);
          const x = lerp(pac.x, bx, k), y = lerp(pac.y, by + br * 0.5, k) - Math.sin(k * Math.PI) * 80;
          pacifierShape(ctx, x, y, lerp(pac.s * 0.7, br * 0.42, k), k * TAU);
        }
      },
      down(x, y) {
        if (found >= 0) return;
        if (Math.hypot(x - pac.x, y - pac.y) <= 38) {
          found = 0; S.sfx('pop');
          S.fx.check(pac.x, pac.y - 34, 16);
          S.fx.burst('sparkle', pac.x, pac.y, 10, 160, { s: 11, life: 0.6 });
          S.fx.text('Gefunden!', W / 2, 180, '#fff', 30);
          S.fx.burst('heart', bx, by - 70, 6, 150, { s: 16, life: 1, drag: 2 });
          S.win();
          return;
        }
        let best = null, bd = 44;
        for (const it of covers.concat(items)) { const dd = Math.hypot(x - it.x, y - it.y); if (dd < bd) { bd = dd; best = it; } }
        if (best) { best.wob = 1; S.sfx('squeak'); S.fx.text('Nö!', best.x, best.y - 34, '#fff', 20); }
        else { S.sfx('tap'); S.fx.burst('puff', x, y, 3, 40, { s: 6, life: 0.4 }); }
      }
    };
  });

  // ═════════════════════════ 6) BREI FÜTTERN ═════════════════════════
  def('feed', 'Brei füttern', 'Tippen, wenn der Mund offen ist!', 8, S => {
    const W = S.W, H = S.H, d = S.d;
    const need = d >= 0.5 ? 4 : 3;
    const openDur = lerp(1.0, 0.65, d);
    const bx = W / 2, by = 140, br = 64;
    let state = 'closed', stT = 0, stDur = 0.7, turnDir = 1, bites = 0, spoon = -1, spoonHit = false, cool = 0;
    const mess = [], splats = [];
    const MESS_SPOTS = G.shuffle([[-0.58, 0.5], [0.56, 0.46], [0.2, 0.78], [-0.32, -0.5], [0.4, -0.42]]);
    let chewT = -1, doneT = -1;
    const setState = (s, dur) => { state = s; stT = 0; stDur = dur; if (s === 'away') turnDir = G.pick([-1, 1]); };
    const nextState = () => {
      if (state === 'open' || state === 'chew') return setState(state === 'chew' ? 'closed' : G.pick(['away', 'raspberry', 'closed']), state === 'chew' ? rand(0.3, 0.5) : rand(0.55, 0.85));
      return setState('open', openDur);
    };
    S.dbg = { get state() { return state; }, get stT() { return stT; }, get bites() { return bites; }, get cool() { return cool; } };
    const mouthPos = () => [bx + (state === 'away' ? turnDir * br * 0.38 : 0), by + br * 0.55];
    return {
      update(dt) {
        cool = Math.max(0, cool - dt);
        if (spoon >= 0) { spoon += dt; if (spoon > 0.55) spoon = -1; }
        if (doneT >= 0) { doneT += dt; if (Math.random() < dt * 5) S.fx.add('heart', bx + rand(-70, 70), by + rand(-30, 40), { vy: -55, s: rand(14, 22), life: 1.1 }); return; }
        if (S.over()) return;
        stT += dt;
        if (state === 'raspberry' && Math.random() < dt * 25) S.fx.add('mush', bx + rand(-6, 6), by + br * 0.62, { vx: rand(-160, 160), vy: rand(-120, 60), g: 500, s: rand(3, 6), life: 0.7 });
        if (stT >= stDur) nextState();
        for (const sp of splats) sp.age += dt;
      },
      draw(ctx) {
        const t = S.t;
        wallpaper(ctx, W, H, '#dff3ea', 'dot', '#fff', 0.9);
        // Fenster mit Tag
        rr(ctx, 18, 24, 80, 92, 10); fs(ctx, C.cream, 3); rr(ctx, 26, 32, 64, 76, 6); fs(ctx, '#bfe6ff', 2.5);
        circ(ctx, 72, 52, 10); ctx.fillStyle = '#ffd84d'; ctx.fill(); cloudPath(ctx, 48, 84, 30); ctx.fillStyle = '#fff'; ctx.fill();
        // Hochstuhl-Lehne
        rr(ctx, bx - 104, 40, 208, 260, 50); fs(ctx, '#ff9fb2', 3.5);
        rr(ctx, bx - 88, 56, 176, 236, 40); fs(ctx, '#ffc2cf', 2);
        // Baby
        const o = { t, arms: 'tray', mess };
        let tilt = 0;
        if (doneT >= 0) { o.eyeStyle = 'happy'; o.mouth = 'grin'; o.arms = 'clap'; }
        else if (S.ended) { o.mouth = 'raspberry'; o.eyeStyle = 'squeeze'; }
        else if (state === 'open') { o.mouth = 'open'; o.eyeStyle = 'normal'; o.lookY = 0.6; o.brow = 'up'; }
        else if (state === 'chew') { o.mouth = 'chew'; o.eyeStyle = 'happy'; o.cheeks = 1.35; }
        else if (state === 'away') { const k = Math.min(1, stT * 6); o.turn = turnDir * 0.85 * k; tilt = turnDir * 0.12 * k; o.mouth = 'pout'; o.eyes = 0.55; o.lookX = turnDir; }
        else if (state === 'raspberry') { o.mouth = 'raspberry'; o.eyeStyle = 'squeeze'; }
        else { o.mouth = 'flat'; o.lookX = Math.sin(t * 2) * 0.6; o.lookY = 0.7; o.eyes = 0.8; }
        o.tilt = tilt;
        babySit(ctx, bx, by, br, Object.assign(o, { noLegs: true }));
        // Lätzchen
        ctx.beginPath(); ctx.moveTo(bx - br * 0.48, by + br * 0.75); ctx.quadraticCurveTo(bx, by + br * 0.9, bx + br * 0.48, by + br * 0.75);
        ctx.quadraticCurveTo(bx + br * 0.52, by + br * 1.5, bx, by + br * 1.55); ctx.quadraticCurveTo(bx - br * 0.52, by + br * 1.5, bx - br * 0.48, by + br * 0.75); ctx.closePath();
        fs(ctx, '#fff', 3);
        heartPath(ctx, bx, by + br * 1.18, 22); ctx.fillStyle = PINK; ctx.fill();
        for (let i = 0; i < Math.min(bites + mess.length, 6); i++) { circ(ctx, bx - 16 + (i * 13) % 34, by + br * 1.0 + (i * 7) % 20, 4); ctx.fillStyle = MUSH; ctx.fill(); }
        // Tablett
        rr(ctx, bx - 130, 262, 260, 34, 16); fs(ctx, '#fff', 3.5);
        rr(ctx, bx - 130, 284, 260, 12, 6); ctx.fillStyle = '#e4e4f2'; ctx.fill();
        // Tisch vorne
        rr(ctx, -16, 368, W + 32, H, 16); fs(ctx, C.wood, 3.5);
        ctx.fillStyle = C.woodDark; ctx.fillRect(-12, 384, W + 24, 4);
        // Schüssel
        const bwx = 90, bwy = 410;
        ell(ctx, bwx, bwy - 6, 66, 16); fs(ctx, MUSH, 3);
        const lvl = 1 - bites / need;
        ell(ctx, bwx, bwy - 6 + (1 - lvl) * 10, 58 * (0.6 + 0.4 * lvl), 11 * (0.6 + 0.4 * lvl)); ctx.fillStyle = MUSH_D; ctx.fill();
        ctx.beginPath(); ctx.moveTo(bwx - 68, bwy - 6); ctx.quadraticCurveTo(bwx - 62, bwy + 50, bwx, bwy + 52); ctx.quadraticCurveTo(bwx + 62, bwy + 50, bwx + 68, bwy - 6); ctx.closePath(); fs(ctx, '#7fd1ae', 3.5);
        ell(ctx, bwx, bwy - 6, 68, 16); ink(ctx, 3.5);
        star5Path(ctx, bwx, bwy + 22, 12, 5.5, 0); fs(ctx, '#fff', 2);
        // Biss-Anzeige
        for (let i = 0; i < need; i++) {
          const cx = 250 + (i - (need - 1) / 2) * 34, cy = 440;
          circ(ctx, cx, cy, 13); fs(ctx, i < bites ? C.good : '#fff', 3);
          if (i < bites) { ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx - 1, cy + 5); ctx.lineTo(cx + 7, cy - 5); ctx.lineWidth = 3.5; ctx.strokeStyle = '#fff'; ctx.stroke(); }
        }
        label(ctx, 'Happen', 250, 412, 18, '#fff', { lw: 4 });
        // Löffel
        let sxp = bwx + 30, syp = bwy - 30, srot = -0.6;
        if (spoon >= 0) {
          const [mx, my] = mouthPos();
          const tgtX = spoonHit ? mx : mx + (state === 'away' ? -turnDir * 40 : 34), tgtY = spoonHit ? my + 6 : my - 6;
          const k = spoon < 0.18 ? G.easeInOut(spoon / 0.18) : 1 - G.easeInOut(Math.min(1, (spoon - 0.3) / 0.25));
          sxp = lerp(sxp, tgtX, k); syp = lerp(syp, tgtY + 54, k); srot = lerp(srot, 0, k);
        }
        ctx.save(); ctx.translate(sxp, syp); ctx.rotate(srot);
        limb(ctx, [[0, 0], [0, 80]], 9, '#ffd84d');
        ell(ctx, 0, -12, 16, 20); fs(ctx, '#e8edf7', 3);
        if (spoon < 0 || (spoon < 0.2)) { ell(ctx, 0, -14, 11, 12); ctx.fillStyle = MUSH; ctx.fill(); }
        ctx.restore();
        if (state === 'open' && !S.over() && doneT < 0) label(ctx, 'Aaah!', bx + 100, by - 40 + Math.sin(t * 10) * 2, 24, '#fff', { lw: 5 });
        if (state === 'away' && !S.over() && doneT < 0) label(ctx, 'Nö!', bx - turnDir * 104, by - 30, 22, '#fff', { lw: 5 });
        if (state === 'raspberry' && !S.over() && doneT < 0) label(ctx, 'Pfrrt!', bx + 104, by + 10, 24, MUSH_D, { lw: 5, outline: '#fff' });
      },
      drawTop(ctx) {
        // Brei-Spritzer auf dem "Bildschirm"
        for (const sp of splats) {
          const a = clamp(1.6 - sp.age, 0, 1); if (a <= 0) continue;
          ctx.save(); ctx.globalAlpha = a; ell(ctx, sp.x, sp.y + sp.age * 14, sp.r, sp.r * 0.85, sp.a); fs(ctx, MUSH, 3);
          for (let i = 0; i < 5; i++) { const an = sp.a + i * 1.3; circ(ctx, sp.x + Math.cos(an) * sp.r * 1.3, sp.y + sp.age * 14 + Math.sin(an) * sp.r * 1.2, sp.r * 0.22); fs(ctx, MUSH, 2); }
          gloss(ctx, sp.x - sp.r * 0.3, sp.y - sp.r * 0.3 + sp.age * 14, sp.r * 0.3, sp.r * 0.15, -0.5, 0.6);
          ctx.restore();
        }
      },
      down() {
        if (cool > 0 || spoon >= 0 || doneT >= 0) return;
        spoon = 0; cool = 0.35;
        if (state === 'open') {
          spoonHit = true; bites++; S.sfx('pop');
          const [mx, my] = mouthPos();
          S.fx.text('Mampf!', mx + 80, my - 60, '#fff', 28);
          S.fx.burst('sparkle', mx, my, 8, 140, { s: 10, life: 0.5 });
          S.fx.add('heart', mx + 40, my - 20, { vy: -70, s: 18, life: 1 });
          setState('chew', 0.5);
          if (bites >= need) { doneT = 0; S.sfx('laugh'); S.fx.text('Alles aufgegessen!', W / 2, 340, '#fff', 26); S.fx.burst('star', bx, by, 12, 220, { s: 9, life: 0.8, drag: 2 }); S.win(); }
        } else {
          spoonHit = false; cool = lerp(0.6, 0.8, d); S.sfx('splash'); S.vibrate(30);
          if (mess.length < 5) { const sp = MESS_SPOTS[mess.length]; mess.push({ x: sp[0] + rand(-0.05, 0.05), y: sp[1] + rand(-0.04, 0.04), r: rand(0.09, 0.13), a: rand(0, 3) }); }
          if (state === 'raspberry') { for (let i = 0; i < 3; i++) splats.push({ x: rand(40, W - 40), y: rand(60, 360), r: rand(16, 28), a: rand(0, 3), age: 0 }); S.fx.text('Iiih!', W / 2, 200, '#fff', 32); S.shake = 0.4; }
          else S.fx.text(state === 'away' ? 'Nö!' : 'Mmh-mh!', bx, by - 90, '#fff', 24);
        }
      }
    };
  });

  // ═════════════════════════ 7) SPIELZEUG AUFRÄUMEN ═════════════════════════
  def('toys', 'Spielzeug aufräumen', 'Wisch alles in die Kiste!', 7, S => {
    const W = S.W, H = S.H, d = S.d;
    const n = d >= 0.5 ? 5 : 4, rethrow = d >= 0.5;
    const box = { x: W / 2 - 78, y: 352, w: 156, h: 104 };
    const bcx = box.x + box.w / 2, bcy = box.y + 20;
    const kinds = G.shuffle(['duck', 'ball', 'block', 'teddy', 'car', 'rattle', 'rings', 'star']).slice(0, n);
    const toys = [];
    const ok = (x, y) => toys.every(q => Math.hypot(q.x - x, q.y - y) > 76) && !(x < 160 && y < 215) && !inBox(x, y, { x: box.x - 44, y: box.y - 112, w: box.w + 88, h: 220 });
    for (const k of kinds) {
      let x = 0, y = 0;
      for (let tries = 0; tries < 120; tries++) { x = rand(40, W - 40); y = rand(165, 312); if (ok(x, y)) break; }
      toys.push({ kind: k, x, y, s: 56, rot: rand(-0.4, 0.4), col: G.pick(TOY_COLS), letter: G.pick(['A', 'B', 'C']), st: 'floor', vx: 0, vy: 0, wob: 0, fly: null, slot: 0 });
    }
    let held = null, offX = 0, offY = 0, hist = [], inCount = 0, boxPop = 0, thrown = false, doneT = -1, giggle = -1;
    const bx = 84, by = 84, br = 44;
    S.dbg = { toys, box: { x: S.R.x + bcx, y: S.R.y + bcy } };
    const sendToBox = tq => {
      tq.st = 'fly'; tq.fly = { t: 0, x0: tq.x, y0: tq.y, x1: bcx + rand(-40, 40), y1: box.y + 14 + rand(-4, 6), dur: 0.32 };
    };
    const landed = tq => {
      tq.st = 'box'; tq.x = tq.fly.x1; tq.y = tq.fly.y1; tq.slot = inCount; inCount++; boxPop = 1;
      S.sfx('pop'); S.fx.burst('sparkle', tq.x, box.y, 8, 140, { s: 10, life: 0.55 }); S.fx.check(box.x + box.w - 6, box.y + 24, 14);
      const left = toys.filter(q => q.st !== 'box').length;
      if (rethrow && !thrown && inCount === 2 && left > 0) {
        thrown = true; giggle = 0;
        setTimeoutish(0.45, () => {
          const q = toys.find(z => z.st === 'box'); if (!q || S.over()) return;
          q.st = 'fly'; q.fly = { t: 0, x0: q.x, y0: q.y, x1: rand(60, W - 60), y1: rand(170, 300), dur: 0.5, out: true }; inCount--;
          S.sfx('laugh'); S.fx.text('Hihi!', bx + 84, by - 24, '#fff', 26);
        });
      }
      if (left === 0) { doneT = 0; S.sfx('laugh'); S.fx.text('Alles aufgeräumt!', W / 2, 230, '#fff', 30); S.fx.burst('confetti', bcx, box.y, 22, 260, { s: 9, g: 400, life: 1.2, vr: 8, col: undefined }); S.win(); }
    };
    const timers = [];
    function setTimeoutish(dl, fn) { timers.push({ t: dl, fn }); }
    return {
      update(dt) {
        boxPop = Math.max(0, boxPop - dt * 3);
        if (giggle >= 0) giggle += dt;
        for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
        for (const tq of toys) {
          tq.wob = Math.max(0, tq.wob - dt * 2);
          if (tq.st === 'fly') {
            const f = tq.fly; f.t += dt; const k = Math.min(1, f.t / f.dur);
            tq.x = lerp(f.x0, f.x1, k); tq.y = lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * (f.out ? 130 : 70); tq.rot += dt * 10;
            if (k >= 1) { if (f.out) { tq.st = 'floor'; tq.x = f.x1; tq.y = f.y1; tq.wob = 1; tq.rot = rand(-0.4, 0.4); } else landed(tq); }
          } else if (tq.st === 'slide') {
            tq.x += tq.vx * dt; tq.y += tq.vy * dt; const k = Math.exp(-dt * 5); tq.vx *= k; tq.vy *= k;
            if (tq.x < 30 || tq.x > W - 30) { tq.vx *= -0.6; tq.x = clamp(tq.x, 30, W - 30); }
            if (tq.y < 140 || tq.y > H - 30) { tq.vy *= -0.6; tq.y = clamp(tq.y, 140, H - 30); }
            if (inBox(tq.x, tq.y, box, -10)) sendToBox(tq);
            else if (Math.hypot(tq.vx, tq.vy) < 20) tq.st = 'floor';
          }
        }
        if (doneT >= 0) { doneT += dt; if (Math.random() < dt * 4) S.fx.add('heart', bx + rand(-40, 40), by + rand(-20, 20), { vy: -50, s: rand(12, 20), life: 1.1 }); }
      },
      draw(ctx) {
        const t = S.t;
        wallpaper(ctx, W, H, '#fff0d6', 'star', '#ffc93c', 0.35);
        // Regal
        rr(ctx, 210, 30, 130, 14, 5); fs(ctx, C.wood, 3);
        toy(ctx, 'book', 238, 14, 30, { col: '#6aa8ff' }); toy(ctx, 'book', 262, 14, 30, { col: '#ff6b6b', rot: 0.15 });
        toy(ctx, 'star', 310, 12, 34, {});
        woodFloor(ctx, 132, W, H);
        ell(ctx, W / 2, 290, W * 0.55, 120); ctx.fillStyle = '#ffd6e2'; ctx.fill(); ink(ctx, 3);
        // Baby (schaut dem Spielzeug nach)
        const look = held || toys.find(q => q.st === 'fly');
        const o = { t, arms: 'down' };
        if (look) { o.lookX = clamp((look.x - bx) / 120, -1, 1); o.lookY = clamp((look.y - by) / 120, -1, 1); }
        if (doneT >= 0) { o.eyeStyle = 'happy'; o.mouth = 'grin'; o.arms = 'clap'; }
        else if (giggle >= 0 && giggle < 1.2) { o.eyeStyle = 'happy'; o.mouth = 'grin'; o.arms = giggle < 0.6 ? 'up' : 'clap'; }
        else if (S.ended) { o.mouth = 'frown'; }
        else { o.mouth = held ? 'o' : 'smile'; o.arms = held ? 'reach' : 'down'; }
        babySit(ctx, bx, by, br, o);
        // Kiste: Rückseite + Deckel
        ctx.save(); ctx.translate(bcx, box.y); ctx.rotate(-0.1);
        rr(ctx, -box.w / 2 - 4, -70, box.w + 8, 72, 10); fs(ctx, '#e07b5a', 3.5);
        rr(ctx, -box.w / 2 + 8, -60, box.w - 16, 52, 8); fs(ctx, '#f19a7a', 2.5);
        ctx.restore();
        rr(ctx, box.x, box.y, box.w, 22, 6); ctx.fillStyle = '#5a2e22'; ctx.fill();
        // Spielzeug in der Kiste
        for (const tq of toys) if (tq.st === 'box') toy(ctx, tq.kind, tq.x, tq.y - 6, tq.s * 0.9, { rot: tq.rot, col: tq.col, letter: tq.letter });
        // Kiste vorne
        const bp = boxPop * 0.08;
        ctx.save(); ctx.translate(bcx, box.y + box.h); ctx.scale(1 + bp, 1 - bp); ctx.translate(-bcx, -(box.y + box.h));
        shade(ctx, () => rr(ctx, box.x - 6, box.y + 14, box.w + 12, box.h - 10, 14), '#ff9a76', '#e07b5a', 0, 8, 3.5);
        rr(ctx, box.x + 16, box.y + 30, box.w - 32, box.h - 46, 10); fs(ctx, '#ffd0b8', 2.5);
        label(ctx, inCount + ' / ' + n, bcx, box.y + 30 + (box.h - 46) / 2, 26, OL, { outline: false });
        ctx.restore();
        // Spielzeug auf dem Boden / in der Luft
        const order = toys.filter(q => q.st !== 'box').sort((a, b) => (a === held) - (b === held) || a.y - b.y);
        for (const tq of order) {
          const lifted = tq === held, w = Math.sin(tq.wob * 25) * tq.wob * 0.35;
          if (tq.st !== 'fly') { ell(ctx, tq.x + (lifted ? 10 : 2), tq.y + tq.s * 0.4 + (lifted ? 14 : 0), tq.s * 0.4, tq.s * 0.1); ctx.fillStyle = 'rgba(43,34,51,0.2)'; ctx.fill(); }
          const sc = lifted ? 1.18 : 1;
          toy(ctx, tq.kind, tq.x, tq.y - (lifted ? 8 : 0), tq.s * sc, { rot: tq.rot + w, col: tq.col, letter: tq.letter });
        }
        // Hinweis-Hand am Anfang
        if (t < 2.2 && !held && inCount === 0 && !S.over()) {
          const tq = toys[0]; const k = (t % 1.1) / 1.1, e = G.easeInOut(Math.min(1, k * 1.3));
          const hx = lerp(tq.x, bcx, e), hy = lerp(tq.y, box.y + 10, e);
          ctx.save(); ctx.globalAlpha = 0.85 * (1 - Math.max(0, k - 0.8) * 5);
          ctx.beginPath(); ctx.moveTo(tq.x, tq.y); ctx.lineTo(hx, hy); ctx.setLineDash([6, 8]); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]);
          circ(ctx, hx, hy, 15); fs(ctx, C.skin, 3); gloss(ctx, hx - 5, hy - 5, 5, 3, 0, 0.6);
          ctx.restore();
        }
      },
      down(x, y) {
        let best = null, bd = 48;
        for (const tq of toys) { if (tq.st === 'box' || tq.st === 'fly') continue; const dd = Math.hypot(x - tq.x, y - tq.y); if (dd < bd) { bd = dd; best = tq; } }
        if (!best) return;
        held = best; held.st = 'held'; offX = held.x - x; offY = held.y - y; hist = [[x, y, S.t]]; S.sfx('tap'); held.wob = 0.6;
      },
      move(x, y) {
        if (!held) return;
        held.x = clamp(x + offX, 20, W - 20); held.y = clamp(y + offY, 120, H - 20);
        hist.push([x, y, S.t]); while (hist.length > 6) hist.shift();
      },
      up(x, y) {
        if (!held) return;
        const tq = held; held = null;
        hist.push([x, y, S.t]);
        const a = hist[0], b = hist[hist.length - 1], dt = Math.max(1 / 60, b[2] - a[2]);
        const vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt, sp = Math.hypot(vx, vy);
        const tx = bcx - tq.x, ty = box.y + 30 - tq.y;
        const angle = Math.abs(Math.atan2(vx * ty - vy * tx, vx * tx + vy * ty));
        if (inBox(tq.x, tq.y, box, 18)) { S.sfx('swipe'); sendToBox(tq); }
        else if (sp > 220 && angle < 0.75) { S.sfx('swipe'); sendToBox(tq); }
        else if (sp > 120) { tq.st = 'slide'; tq.vx = vx * 0.5; tq.vy = vy * 0.5; }
        else { tq.st = 'floor'; tq.wob = 0.5; }
      }
    };
  });

  // ═════════════════════════ 8) GUTE-NACHT-LIED ═════════════════════════
  const KEYS = [
    { col: '#ff6b8e', shade: '#d9476b', icon: 'heart', sfx: 'pop' },
    { col: '#ffc93c', shade: '#e0a41a', icon: 'star', sfx: 'click' },
    { col: '#7fd1ae', shade: '#55b08b', icon: 'moon', sfx: 'squeak' },
    { col: '#6aa8ff', shade: '#4a85d9', icon: 'cloud', sfx: 'tap' }
  ];
  function keyIcon(ctx, icon, x, y, s, col) {
    if (icon === 'heart') heartPath(ctx, x, y + 2, s);
    else if (icon === 'star') star5Path(ctx, x, y, s * 0.55, s * 0.24, 0);
    else if (icon === 'moon') moonPath(ctx, x - s * 0.08, y, s * 0.42);
    else cloudPath(ctx, x, y + s * 0.08, s * 1.1);
    fs(ctx, col || '#fff', 3);
  }
  def('lullaby', 'Gute-Nacht-Lied', 'Spiel die Töne nach!', 8, S => {
    const W = S.W, H = S.H, d = S.d;
    const nk = d >= 0.5 ? 4 : 3, len = d >= 0.5 ? 4 : 3;
    const noteGap = lerp(0.6, 0.46, d);
    const seq = []; for (let i = 0; i < len; i++) { let k; do { k = G.randInt(0, nk - 1); } while (i > 0 && k === seq[i - 1] && Math.random() < 0.7); seq.push(k); }
    const kw = nk === 3 ? 96 : 76, gap = (W - 24 - nk * kw) / (nk - 1);
    const keys = Array.from({ length: nk }, (_, i) => ({ i, x: 12 + i * (kw + gap), y: H - 104, w: kw, h: 92, lit: 0, shake: 0, press: 0 }));
    let phase = 'listen', pT = -0.55, played = 0, pos = 0, crankA = 0, stir = 0, doneT = -1, mistakes = 0;
    const bx = 124, by = 128, br = 44;
    const mb = { x: W / 2 - 58, y: 262, w: 116, h: 54 };
    S.dbg = { get phase() { return phase; }, get pos() { return pos; }, seq, keyC: i => [S.R.x + keys[i].x + keys[i].w / 2, S.R.y + keys[i].y + keys[i].h / 2] };
    const playKey = (k, user) => {
      const key = keys[k]; key.lit = 1; S.sfx(KEYS[k].sfx);
      S.fx.add('note', key.x + key.w / 2, key.y - 6, { vx: (bx - key.x) * 0.5, vy: -150, s: 22, col: KEYS[k].col, life: 1.1, drag: 1 });
      if (user) S.fx.burst('sparkle', key.x + key.w / 2, key.y + 20, 5, 100, { s: 8, life: 0.45 });
    };
    return {
      update(dt) {
        for (const k of keys) { k.lit = Math.max(0, k.lit - dt * 2.8); k.shake = Math.max(0, k.shake - dt * 3); k.press = Math.max(0, k.press - dt * 6); }
        stir = Math.max(0, stir - dt * 1.5);
        if (doneT >= 0) { doneT += dt; crankA += dt * 2; if (Math.random() < dt * 2.5) S.fx.add('zzz', bx + 30, by - 30, { vy: -30, vx: 14, s: 24, life: 1.6, rot: 0 }); return; }
        if (S.over()) return;
        if (phase === 'listen') {
          pT += dt; crankA += dt * 5;
          if (pT >= 0 && played < len && pT >= played * noteGap) { playKey(seq[played], false); played++; }
          if (played >= len && pT >= len * noteGap - noteGap * 0.4 + 0.25) { phase = 'play'; pos = 0; }
        }
      },
      draw(ctx) {
        const t = S.t;
        wallpaper(ctx, W, H, '#3d3f7c', 'cloud', '#ffffff', 0.08);
        nightWindow(ctx, W - 98, 18, 78, 78, t);
        // Mobile über dem Bett
        ctx.save(); ctx.translate(bx + 20, 0);
        const rot = t * (phase === 'listen' ? 1.6 : 0.6);
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 16); ink(ctx, 2);
        ell(ctx, 0, 20, 52, 7); ctx.lineWidth = 7; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = C.wood; ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const an = rot + i * TAU / 3, ix = Math.sin(an) * 52, iy = 46 + Math.cos(an) * 7 + Math.sin(t * 2 + i) * 3;
          ctx.beginPath(); ctx.moveTo(ix, 20 + Math.cos(an) * 7); ctx.lineTo(ix, iy - 9); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff6c0'; ctx.stroke();
          keyIcon(ctx, ['heart', 'star', 'moon'][i], ix, iy, 20, KEYS[i].col);
        }
        ctx.restore();
        // Gitterbett
        rr(ctx, 30, 66, 22, 170, 8); fs(ctx, '#f3e6ff', 3);
        rr(ctx, W - 52, 96, 22, 140, 8); fs(ctx, '#f3e6ff', 3);
        rr(ctx, 40, 76, 290, 20, 8); fs(ctx, '#f3e6ff', 3);
        for (let i = 1; i < 11; i++) { rr(ctx, 40 + i * 26, 92, 8, 70, 3); fs(ctx, '#e4d4f7', 2); }
        rr(ctx, 44, 166, 280, 34, 10); fs(ctx, '#ffffff', 3);
        ell(ctx, bx - 4, 156, 58, 24); fs(ctx, '#fff', 3);
        // Baby
        const o = { t, tilt: -0.12 };
        if (doneT >= 0) { o.eyes = 0; o.mouth = 'sleep'; }
        else if (S.ended) { o.mouth = 'cry'; o.tears = 1; o.eyeStyle = 'squeeze'; }
        else if (stir > 0) { o.eyeStyle = 'wide'; o.mouth = 'frown'; o.brow = 'worried'; }
        else { const p = phase === 'play' ? pos / len : 0; o.eyes = clamp(0.9 - p * 0.7, 0.15, 1); o.mouth = p > 0.4 ? 'sleep' : 'smile'; o.lookY = -0.6; }
        babyHead(ctx, bx, by, br, o);
        // Decke
        ctx.beginPath(); ctx.moveTo(bx + 18, 200); ctx.quadraticCurveTo(bx + 30, 150, bx + 80, 160); ctx.quadraticCurveTo(250, 150, 312, 168); ctx.lineTo(312, 200); ctx.closePath(); fs(ctx, '#7fd1ae', 3);
        ctx.save(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.6; for (let i = 0; i < 7; i++) { moonPath(ctx, bx + 50 + i * 24, 178 + (i % 2) * 8, 5); ctx.fill(); } ctx.restore();
        hand(ctx, bx + 46, 172, 9);
        // vordere Bettleiste
        rr(ctx, 40, 198, 290, 18, 8); fs(ctx, '#f3e6ff', 3);
        // Spieluhr
        const mbx = mb.x, mby = mb.y + (phase === 'listen' && !S.over() ? Math.sin(t * 18) * 1.2 : 0);
        rr(ctx, mbx + 4, mby - 30, mb.w - 8, 36, 10); fs(ctx, '#d9a3ff', 3); rr(ctx, mbx + 14, mby - 24, mb.w - 28, 22, 6); fs(ctx, '#fff0fb', 2);
        shade(ctx, () => rr(ctx, mbx, mby, mb.w, mb.h, 12), '#c58af2', '#a066d6', 0, 8, 3.5);
        rr(ctx, mbx + 10, mby + 12, mb.w - 20, mb.h - 26, 8); fs(ctx, '#ead2ff', 2.5);
        for (let i = 0; i < 3; i++) { star5Path(ctx, mbx + 30 + i * 28, mby + 26, 7, 3, 0); fs(ctx, '#ffd84d', 1.8); }
        // tanzender Stern
        ctx.save(); ctx.translate(mbx + mb.w / 2, mby - 40); ctx.rotate(crankA * 0.8);
        star5Path(ctx, 0, 0, 16, 7, 0); fs(ctx, '#ffd84d', 2.5); ctx.restore();
        ctx.beginPath(); ctx.moveTo(mbx + mb.w / 2, mby - 30); ctx.lineTo(mbx + mb.w / 2, mby - 24); ink(ctx, 4);
        // Kurbel
        ctx.save(); ctx.translate(mbx + mb.w + 4, mby + mb.h / 2); ctx.rotate(crankA);
        limb(ctx, [[0, 0], [0, -20]], 5, '#ffd84d'); circ(ctx, 0, -22, 6); fs(ctx, '#ff8fb8', 2.5); ctx.restore();
        circ(ctx, mbx + mb.w + 4, mby + mb.h / 2, 5); fs(ctx, '#ffd84d', 2.5);
        // Status
        const msg = doneT >= 0 ? 'Schlaf gut, ' + BN() + '!' : S.ended ? '' : phase === 'listen' ? 'Hör gut zu …' : 'Du bist dran!';
        if (msg) label(ctx, msg, W / 2, 335, 22, phase === 'play' && doneT < 0 ? '#ffe66b' : '#fff', { lw: 5 });
        // Fortschritt-Punkte
        for (let i = 0; i < len; i++) { const cx = W / 2 + (i - (len - 1) / 2) * 22; circ(ctx, cx, 355, 6); fs(ctx, phase === 'play' && i < pos || doneT >= 0 ? '#ffe66b' : '#5a5c9a', 2); }
        // Tasten
        for (const k of keys) {
          const sx = Math.sin(k.shake * 30) * k.shake * 9;
          const kd = KEYS[k.i], lit = k.lit > 0;
          ctx.save(); ctx.translate(sx, 0);
          if (lit) { ctx.save(); ctx.globalAlpha = k.lit * 0.6; rr(ctx, k.x - 8, k.y - 8, k.w + 16, k.h + 12, 26); ctx.fillStyle = kd.col; ctx.fill(); ctx.restore(); }
          bigButton(ctx, k.x, k.y, k.w, k.h - 8, lit ? G.mixColor(kd.col, '#ffffff', 0.45) : kd.col, kd.shade, k.press > 0 || lit);
          keyIcon(ctx, kd.icon, k.x + k.w / 2, k.y + (k.h - 8) / 2 + (k.press > 0 || lit ? 5 : 0), 34);
          if (phase === 'listen' && !lit && !S.over()) { ctx.globalAlpha = 0.25; rr(ctx, k.x, k.y, k.w, k.h - 8, 22); ctx.fillStyle = '#1d2147'; ctx.fill(); ctx.globalAlpha = 1; }
          ctx.restore();
        }
        vignette(ctx, W, H, 0.4);
      },
      down(x, y) {
        if (phase !== 'play' || doneT >= 0) return;
        const k = keys.find(q => inBox(x, y, q, 6));
        if (!k) return;
        k.press = 1;
        if (k.i === seq[pos]) {
          playKey(k.i, true); pos++;
          if (pos >= len) {
            doneT = 0; S.fx.text('Schlaf gut!', W / 2, 60, '#fff6c0', 32);
            S.fx.burst('star', bx, by, 12, 200, { s: 9, life: 0.9, drag: 2, col: '#fff3b0' });
            S.win();
          }
        } else {
          k.shake = 1; stir = 1; mistakes++; S.sfx('squeak'); S.vibrate(30);
          S.fx.text('Ups!', k.x + k.w / 2, k.y - 20, '#fff', 24);
          phase = 'listen'; pT = -0.6; played = 0; pos = 0;
        }
      }
    };
  });
})();
