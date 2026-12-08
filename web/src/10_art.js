// 10_art.js – Figuren für "Gleich, Schatz!" (Agent ART)
// Patrick, Michaela, Baby + Portraits. Reines Canvas 2D, alles am globalen G.
// Lokales Figuren-Koordinatensystem: Ursprung = Boden zwischen den Füßen,
// +x = Blickrichtung, y nach unten (Kopf bei negativem y). facing:-1 spiegelt.
(function () {
  'use strict';

  const C = G.COLORS;
  const TAU = Math.PI * 2;
  const PI = Math.PI;
  const OL = C.outline;
  const LW = 3;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;

  // Zusatzfarben (nur hier gebraucht)
  const X = {
    irisP: '#7a4f2a', irisM: '#3f7d5a', irisB: '#4a7fc8',
    mouth: '#8a2f3f', tongue: '#f07f8c', teeth: '#ffffff',
    tear: '#8fd3ff', tearHi: '#eaf8ff',
    sneaker: '#f6f3ef', sneakerShade: '#d3ccc6', sneakerAccent: '#e8543f',
    slipper: '#f4a99e', slipperShade: '#d9867a', slipperPom: '#fff3ea',
    glasses: '#3b2a3f',
    pad: '#3a3f52', padShade: '#262a38', padBtn1: '#ff5d6c', padBtn2: '#4fd18b', padBtn3: '#ffd84d', padBtn4: '#6aa8ff',
    bag: '#48544b', bagShade: '#333d36', bagHi: '#6c7a70', bagTie: '#ffb020',
    bottle: '#f4fbff', milk: '#fffaf0', teat: '#f2c48d',
    phone: '#2f3242', screen: '#8fd0ff',
    pShirtLogo: '#bfe0ff',
    mNeck: '#ffd2a8',
    shadow: 'rgba(43,34,51,0.18)',
    heart: '#ff4f7b',
    drool: 'rgba(200,236,255,0.9)',
    bow: '#ff7fa3', bowKnot: '#ff4f7b'
  };

  // ---------------------------------------------------------------- Helfer
  function ell(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, max(0.01, rx), max(0.01, ry), rot || 0, 0, TAU);
  }
  function fillStroke(ctx, fill, lw) {
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = lw || LW; ctx.strokeStyle = OL; ctx.stroke();
  }
  function blob(ctx, x, y, rx, ry, fill, lw) { ell(ctx, x, y, rx, ry); fillStroke(ctx, fill, lw); }

  // Augen-Offenheit (Blinzeln) 1 = offen, 0 = zu
  function blinkOpen(t, seed) {
    const period = 3.2 + seed * 1.3;
    let ph = (t + seed * 7.3) % period;
    if (ph < 0) ph += period;
    const d = 0.17;
    if (ph < d) return abs(ph / (d * 0.5) - 1);
    if (seed > 0.5 && ph > 0.32 && ph < 0.32 + d) return abs((ph - 0.32) / (d * 0.5) - 1);
    return 1;
  }

  // 2-Gelenk-IK -> J.x/J.y Gelenk, J.ex/J.ey Endpunkt (ggf. gekürzt)
  const J = { x: 0, y: 0, ex: 0, ey: 0 };
  function ik(ax, ay, bx, by, l1, l2, bend) {
    let dx = bx - ax, dy = by - ay;
    let d = Math.hypot(dx, dy);
    const mx = l1 + l2 - 0.05;
    if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
    const mn = abs(l1 - l2) + 0.5;
    if (d < mn) { const k = d > 0.001 ? mn / d : 0; dx = d > 0.001 ? dx * k : 0; dy = d > 0.001 ? dy * k : mn; d = mn; }
    const a = Math.atan2(dy, dx);
    const ca = G.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const A = Math.acos(ca);
    const ang = a - bend * A;
    J.x = ax + cos(ang) * l1; J.y = ay + sin(ang) * l1;
    J.ex = ax + dx; J.ey = ay + dy;
  }

  // dicker Gliedmaßen-Strich mit Umriss
  function limb3(ctx, ax, ay, jx, jy, bx, by, w, fill) {
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(jx, jy); ctx.lineTo(bx, by);
    ctx.lineWidth = w + LW * 2; ctx.strokeStyle = OL; ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = fill; ctx.stroke();
  }
  function limb2(ctx, ax, ay, bx, by, w, fill) {
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    ctx.lineWidth = w + LW * 2; ctx.strokeStyle = OL; ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = fill; ctx.stroke();
  }
  // weicher Schattenstreifen auf der Rückseite einer Gliedmaße
  function limbShade(ctx, ax, ay, jx, jy, bx, by, w, col) {
    ctx.save();
    ctx.translate(-w * 0.22, 0);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(jx, jy); ctx.lineTo(bx, by);
    ctx.lineWidth = w * 0.42; ctx.strokeStyle = col; ctx.stroke();
    ctx.restore();
  }

  function heartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    ctx.closePath();
  }

  // ---------------------------------------------------------------- Ausdrücke
  // brows: [innen0, außen0, innen1, außen1] (y-Versatz, negativ = hoch); Auge 0 = hinten (-x), 1 = vorn (+x)
  function ex(eyes, mouth, brows, more) {
    const e = { eyes: eyes, mouth: mouth, brows: brows, size: 1, pupil: 1, lid: 0, lidTilt: 0, blush: 0.45,
      tears: 0, tearDrop: 0, sweat: 0, lookX: 0, lookY: 0, noBlink: false };
    if (more) for (const k in more) e[k] = more[k];
    return e;
  }
  const B0 = [0, 0, 0, 0];
  const E = {
    neutral: ex('open', 'smile', B0),
    happy: ex('happy', 'bigSmile', [-2, -1, -2, -1], { blush: 0.8 }),
    soft: ex('open', 'smile', [-1, 0, -1, 0], { blush: 0.6, lookY: 0.5 }),
    sneak: ex('open', 'grit', [3, -2, 3, -2], { lid: 0.32, lidTilt: 0.35, blush: 0.3 }),
    freeze: ex('wide', 'grin', [-4, -2, -4, -2], { sweat: 1, blush: 0.9, pupil: 0.8, noBlink: true }),
    whistle: ex('up', 'whistle', [-4, -3, -4, -3], { blush: 0.4, lookX: 0.6, lookY: -1 }),
    caught: ex('wide', 'gasp', [-7, -5, -7, -5], { sweat: 1, pupil: 0.55, blush: 0.2, noBlink: true }),
    grimace: ex('cross', 'tongue', [-5, 0, 1, -6], { blush: 0.6 }),
    content: ex('open', 'smile', [-1, -1, -1, -1], { blush: 0.5, lid: 0.2 }),
    play: ex('sparkle', 'bigSmile', [-4, -3, -4, -3], { blush: 0.9, size: 1.05 }),
    sad: ex('open', 'sad', [-4, 2, -4, 2], { lid: 0.22, lidTilt: -0.45, tearDrop: 1, blush: 0.35, lookY: 0.8, pupil: 1.08 }),
    cheer: ex('happy', 'bigSmile', [-5, -4, -5, -4], { blush: 0.9 }),
    task: ex('open', 'flat', [2, 1, 2, 1], { lid: 0.48, lidTilt: 0.05, blush: 0.15, lookX: -0.3 }),
    friendly: ex('open', 'smile', [-2, -1, -2, -1], { blush: 0.6 }),
    peek: ex('open', 'smile', [-3, -2, -3, -2], { blush: 0.6, lookX: 1 }),
    suspicious: ex('open', 'smirk', [2, 0, -6, -4], { lid: 0.42, lidTilt: 0.25, blush: 0.4, lookX: 0.8 }),
    call: ex('open', 'shout', [-5, -4, -5, -4], { blush: 0.55, lookX: 0.6, lookY: -0.3 }),
    point: ex('open', 'bigSmile', [-3, -3, -3, -3], { blush: 0.6, lookX: 1 }),
    sleep: ex('closed', 'sleepO', [1, 1, 1, 1], { blush: 0.5 }),
    love: ex('happy', 'smile', [-3, -1, -3, -1], { blush: 1 }),
    cry: ex('shut', 'wail', [-5, 2, -5, 2], { tears: 1, blush: 0.9 }),
    laugh: ex('happy', 'laugh', [-4, -3, -4, -3], { blush: 1 }),
    babyNeutral: ex('open', 'paci', B0, { blush: 0.85 }),
    babyPoint: ex('wide', 'paci', [-4, -4, -4, -4], { blush: 1, pupil: 1.1, lookX: 1 }),
    babyDrool: ex('open', 'paci', [-3, 1, -3, 1], { lid: 0.24, lidTilt: -0.35, blush: 0.85, lookY: -1, lookX: 0.5 }),
    babyEat: ex('wide', 'eatO', [-4, -3, -4, -3], { blush: 0.9, pupil: 1.05 }),
    babySleep: ex('closed', 'paci', [0, 0, 0, 0], { blush: 0.9 }),
    babySad: ex('open', 'paci', [-4, 2, -4, 2], { blush: 0.9, lidTilt: -0.4, lid: 0.15, tearDrop: 1, pupil: 1.1 }),
    babySus: ex('open', 'paci', [2, 0, -4, -3], { blush: 0.85, lid: 0.45, lidTilt: 0.2 }),
    babyCaught: ex('wide', 'eatO', [-5, -4, -5, -4], { blush: 0.9, pupil: 0.7 }),
    babyCall: ex('happy', 'eatO', [-4, -3, -4, -3], { blush: 1 }),
    babyHappy: ex('happy', 'paci', [-3, -2, -3, -2], { blush: 1 })
  };

  // Gesichts-Konfiguration je Figur (im Kopf-Koordinatensystem, Kopfmitte = 0,0)
  const FP = { ex0: -9, ex1: 13, ey: 2, erx: 6.3, ery: 8.2, browY: -12, bw: 10, mx: 4, my: 15, mw: 11,
    nx: 9.5, ny: 8.5, ck0x: -17, ck1x: 21, cky: 11, iris: X.irisP, lashes: false, browCol: C.hairDark };
  const FM = { ex0: -8, ex1: 13, ey: 2, erx: 6.5, ery: 8.4, browY: -10, bw: 9, mx: 4, my: 15, mw: 10,
    nx: 9, ny: 8.5, ck0x: -16, ck1x: 20, cky: 11, iris: X.irisM, lashes: true, browCol: C.hairDark };
  const FB = { ex0: -7, ex1: 11, ey: 4, erx: 5.6, ery: 6.9, browY: -6, bw: 7, mx: 3, my: 13, mw: 8,
    nx: 5, ny: 8.5, ck0x: -14, ck1x: 17, cky: 11, iris: X.irisB, lashes: false, browCol: C.hairLight, baby: true };

  // ---------------------------------------------------------------- Gesicht
  function drawEye(ctx, F, e, i, cx, cy, open, t) {
    const dir = i === 0 ? 1 : -1; // Richtung Nasenmitte
    let rx = F.erx * e.size, ry = F.ery * e.size;
    const type = e.eyes;
    ctx.lineCap = 'round';
    if (type === 'happy') {
      ctx.beginPath(); ctx.moveTo(cx - rx, cy + 2);
      ctx.quadraticCurveTo(cx, cy - ry * 1.25, cx + rx, cy + 2);
      ctx.lineWidth = 3.2; ctx.strokeStyle = OL; ctx.stroke();
      if (F.lashes) { const ox = cx - dir * rx; ctx.beginPath(); ctx.moveTo(ox, cy + 1); ctx.lineTo(ox - dir * 3, cy - 1.5); ctx.lineWidth = 2; ctx.stroke(); }
      return;
    }
    if (type === 'closed') {
      ctx.beginPath(); ctx.moveTo(cx - rx, cy);
      ctx.quadraticCurveTo(cx, cy + ry * 0.8, cx + rx, cy);
      ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
      if (F.lashes) {
        const ox = cx - dir * rx * 0.95;
        ctx.beginPath(); ctx.moveTo(ox, cy + 0.5); ctx.lineTo(ox - dir * 3, cy + 3); ctx.lineWidth = 2; ctx.stroke();
      }
      return;
    }
    if (type === 'shut') {
      ctx.beginPath();
      const ix = cx + dir * rx * 0.8, ox = cx - dir * rx;
      ctx.moveTo(ox, cy - ry * 0.55); ctx.lineTo(ix, cy); ctx.lineTo(ox, cy + ry * 0.55);
      ctx.lineWidth = 3.2; ctx.strokeStyle = OL; ctx.lineJoin = 'round'; ctx.stroke();
      return;
    }
    let pupilMul = e.pupil;
    if (type === 'wide') { rx *= 1.08; ry *= 1.12; pupilMul *= 0.8; }
    const lidAmt = e.lid;
    let o = e.noBlink ? 1 : open;
    const ryo = ry * max(0.05, o);
    if (ryo < ry * 0.22) {
      // Blinzeln: geschlossene Linie
      ctx.beginPath(); ctx.moveTo(cx - rx, cy + 1);
      ctx.quadraticCurveTo(cx, cy + ry * 0.35, cx + rx, cy + 1);
      ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
      return;
    }
    let lx = e.lookX * rx * 0.3, ly = e.lookY * ry * 0.28;
    if (type === 'cross') lx = dir * rx * 0.42;
    if (type === 'up') { ly = -ry * 0.38; lx = rx * 0.15; }
    const ecy = cy + (ry - ryo) * 0.5;
    ctx.save();
    let yIn = 0, yOut = 0, xIn = 0, xOut = 0;
    if (lidAmt > 0.01) {
      const yl = ecy - ryo + 2 * ryo * lidAmt;
      yIn = yl + e.lidTilt * ryo * 0.6; yOut = yl - e.lidTilt * ryo * 0.6;
      xIn = cx + dir * (rx + 2); xOut = cx - dir * (rx + 2);
      ctx.beginPath(); ctx.moveTo(xIn, yIn); ctx.lineTo(xOut, yOut);
      ctx.lineTo(xOut, ecy + ryo + 6); ctx.lineTo(xIn, ecy + ryo + 6); ctx.closePath();
      ctx.clip();
    }
    ell(ctx, cx, ecy, rx, ryo);
    ctx.fillStyle = C.eyeWhite; ctx.fill();
    ctx.save();
    ctx.clip();
    const irx = rx * 0.7 * pupilMul, iry = ry * 0.74 * pupilMul;
    const icx = cx + lx, icy = ecy + ly + ry * 0.06;
    ell(ctx, icx, icy, irx, iry); ctx.fillStyle = F.iris; ctx.fill();
    // untere Irishälfte heller
    ell(ctx, icx, icy + iry * 0.45, irx * 0.75, iry * 0.4); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    ell(ctx, icx, icy + 0.3, irx * 0.52, iry * 0.55); ctx.fillStyle = C.pupil; ctx.fill();
    ctx.fillStyle = '#fff';
    ell(ctx, icx - irx * 0.32, icy - iry * 0.36, irx * 0.42, iry * 0.36); ctx.fill();
    ell(ctx, icx + irx * 0.4, icy + iry * 0.38, irx * 0.18, irx * 0.18); ctx.fill();
    if (type === 'sparkle') {
      const s = irx * (0.9 + 0.2 * sin(t * 9 + i));
      const sx = icx + irx * 0.15, sy = icy + iry * 0.05;
      ctx.beginPath();
      ctx.moveTo(sx, sy - s); ctx.quadraticCurveTo(sx, sy, sx + s * 0.7, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy + s); ctx.quadraticCurveTo(sx, sy, sx - s * 0.7, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy - s); ctx.fill();
    }
    if (e.tearDrop) { // feuchte Augen
      ctx.fillStyle = 'rgba(143,211,255,0.55)';
      ell(ctx, cx, ecy + ryo * 0.85, rx * 1.1, ryo * 0.35); ctx.fill();
    }
    ctx.restore();
    ell(ctx, cx, ecy, rx, ryo);
    ctx.lineWidth = 2.1; ctx.strokeStyle = OL; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = OL;
    if (lidAmt > 0.01) {
      // Lidlinie (dick)
      const k = 0.98;
      ctx.beginPath();
      ctx.moveTo(G.lerp(xOut, xIn, 0.5 - 0.5 * k * (rx / (rx + 2))), G.lerp(yOut, yIn, 0.5 - 0.5 * k * (rx / (rx + 2))));
      ctx.lineTo(G.lerp(xOut, xIn, 0.5 + 0.5 * k * (rx / (rx + 2))), G.lerp(yOut, yIn, 0.5 + 0.5 * k * (rx / (rx + 2))));
      ctx.lineWidth = 3.2; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(cx, ecy, rx, ryo, 0, PI * 1.05, PI * 1.95);
      ctx.lineWidth = 3.4; ctx.stroke();
    }
    if (F.lashes) {
      const ox = cx - dir * rx * 0.92, oy = ecy - ryo * 0.42 + (lidAmt > 0.01 ? ryo * lidAmt * 0.8 : 0);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox - dir * 3.4, oy - 2.6);
      ctx.moveTo(ox + dir * 1.2, oy - 2); ctx.lineTo(ox - dir * 1.2, oy - 5);
      ctx.lineWidth = 1.9; ctx.stroke();
    }
  }

  function drawMouth(ctx, F, e, t) {
    const mx = F.mx, my = F.my, w = F.mw;
    ctx.strokeStyle = OL; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (e.mouth) {
      case 'smile':
        ctx.beginPath(); ctx.moveTo(mx - w * 0.5, my - 1.5);
        ctx.quadraticCurveTo(mx, my + 4.5, mx + w * 0.5, my - 2.5);
        ctx.lineWidth = 2.6; ctx.stroke();
        break;
      case 'bigSmile':
      case 'laugh': {
        const big = e.mouth === 'laugh' ? 1.25 : 1;
        const hw = w * 0.62 * big, h = 10 * big;
        ctx.beginPath(); ctx.moveTo(mx - hw, my - 2.5);
        ctx.quadraticCurveTo(mx, my - 0.5, mx + hw, my - 3.5);
        ctx.quadraticCurveTo(mx + hw * 0.4, my + h, mx - hw * 0.05, my + h * 0.82);
        ctx.quadraticCurveTo(mx - hw * 0.7, my + h * 0.6, mx - hw, my - 2.5);
        ctx.closePath();
        ctx.fillStyle = X.mouth; ctx.fill();
        ctx.save(); ctx.clip();
        ell(ctx, mx + 0.5, my + h * 0.85, hw * 0.65, h * 0.4); ctx.fillStyle = X.tongue; ctx.fill();
        ctx.fillStyle = X.teeth; ctx.fillRect(mx - hw - 2, my - 6, hw * 2 + 4, 6.2);
        ctx.restore();
        ctx.lineWidth = 2.5; ctx.stroke();
        break;
      }
      case 'grin': { // verlegen, Zähne zusammen
        const hw = w * 0.72;
        ctx.beginPath(); ctx.moveTo(mx - hw, my - 3);
        ctx.quadraticCurveTo(mx, my - 1, mx + hw, my - 4);
        ctx.quadraticCurveTo(mx + hw * 0.9, my + 4.5, mx, my + 4.5);
        ctx.quadraticCurveTo(mx - hw * 0.9, my + 4.5, mx - hw, my - 3);
        ctx.closePath(); ctx.fillStyle = X.teeth; ctx.fill();
        ctx.lineWidth = 2.4; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(mx - hw * 0.8, my + 0.8); ctx.quadraticCurveTo(mx, my + 1.8, mx + hw * 0.85, my + 0.2);
        ctx.moveTo(mx - hw * 0.3, my - 1.5); ctx.lineTo(mx - hw * 0.3, my + 3.5);
        ctx.moveTo(mx + hw * 0.3, my - 2); ctx.lineTo(mx + hw * 0.3, my + 3.2);
        ctx.lineWidth = 1.3; ctx.stroke();
        break;
      }
      case 'grit': { // verschmitzt, Zähne zusammen, schief
        const hw = w * 0.55;
        ctx.beginPath(); ctx.moveTo(mx - hw, my - 1);
        ctx.quadraticCurveTo(mx, my + 0.5, mx + hw, my - 3.5);
        ctx.quadraticCurveTo(mx + hw * 0.6, my + 3.5, mx - hw * 0.1, my + 3);
        ctx.quadraticCurveTo(mx - hw * 0.8, my + 2.5, mx - hw, my - 1);
        ctx.closePath(); ctx.fillStyle = X.teeth; ctx.fill();
        ctx.lineWidth = 2.3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(mx - hw * 0.7, my + 1); ctx.lineTo(mx + hw * 0.8, my - 0.8);
        ctx.lineWidth = 1.2; ctx.stroke();
        break;
      }
      case 'whistle': {
        const ox = mx + 2.5, oy = my + 0.5;
        ell(ctx, ox, oy, 3.3, 3.6); ctx.fillStyle = C.blush; ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
        ell(ctx, ox, oy, 1.3, 1.5); ctx.fillStyle = X.mouth; ctx.fill();
        break;
      }
      case 'gasp':
        ell(ctx, mx + 1, my + 2.5, 4.6, 6.2); ctx.fillStyle = X.mouth; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
        break;
      case 'eatO': {
        const r = 1 + 0.08 * sin(t * 8);
        ell(ctx, mx + 1, my + 1.5, 4.6 * r, 5.2 * r); ctx.fillStyle = X.mouth; ctx.fill();
        ctx.save(); ctx.clip(); ell(ctx, mx + 1, my + 5.5, 3.5, 2.5); ctx.fillStyle = X.tongue; ctx.fill(); ctx.restore();
        ctx.lineWidth = 2.3; ctx.stroke();
        break;
      }
      case 'shout': {
        const r = 1 + 0.1 * sin(t * 10);
        ctx.beginPath();
        ctx.ellipse(mx + 1, my + 2, 5 * r, 6.2 * r, 0, 0, TAU);
        ctx.fillStyle = X.mouth; ctx.fill();
        ctx.save(); ctx.clip(); ell(ctx, mx + 1, my + 7, 4, 3); ctx.fillStyle = X.tongue; ctx.fill(); ctx.restore();
        ctx.lineWidth = 2.4; ctx.stroke();
        break;
      }
      case 'wail': {
        const hw = w * 0.75, h = 12 + sin(t * 14) * 1.2;
        ctx.beginPath();
        ctx.moveTo(mx - hw, my - 1);
        ctx.quadraticCurveTo(mx, my - 6, mx + hw, my - 1);
        ctx.quadraticCurveTo(mx + hw * 0.9, my + h, mx, my + h);
        ctx.quadraticCurveTo(mx - hw * 0.9, my + h, mx - hw, my - 1);
        ctx.closePath(); ctx.fillStyle = X.mouth; ctx.fill();
        ctx.save(); ctx.clip(); ell(ctx, mx, my + h, hw * 0.7, h * 0.4); ctx.fillStyle = X.tongue; ctx.fill(); ctx.restore();
        ctx.lineWidth = 2.5; ctx.stroke();
        break;
      }
      case 'sad':
        ctx.beginPath(); ctx.moveTo(mx - w * 0.42, my + 2.5);
        ctx.quadraticCurveTo(mx, my - 2.5, mx + w * 0.42, my + 2);
        ctx.lineWidth = 2.6; ctx.stroke();
        break;
      case 'flat':
        ctx.beginPath(); ctx.moveTo(mx - w * 0.4, my + 0.5);
        ctx.quadraticCurveTo(mx, my - 0.6, mx + w * 0.42, my + 1.6);
        ctx.lineWidth = 2.6; ctx.stroke();
        break;
      case 'smirk':
        ctx.beginPath(); ctx.moveTo(mx - w * 0.4, my + 1);
        ctx.quadraticCurveTo(mx + w * 0.1, my + 2.8, mx + w * 0.5, my - 3);
        ctx.lineWidth = 2.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(mx + w * 0.42, my - 4.4); ctx.lineTo(mx + w * 0.62, my - 2.2); ctx.lineWidth = 1.8; ctx.stroke();
        break;
      case 'tongue': {
        ctx.beginPath(); ctx.moveTo(mx - w * 0.6, my - 2);
        ctx.quadraticCurveTo(mx, my + 3, mx + w * 0.6, my - 2.5);
        ctx.lineWidth = 2.6; ctx.stroke();
        const wig = sin(t * 9) * 1.5;
        ctx.beginPath(); ctx.moveTo(mx - 4, my + 0.5);
        ctx.quadraticCurveTo(mx - 5 + wig, my + 11, mx + 1 + wig, my + 11);
        ctx.quadraticCurveTo(mx + 6 + wig, my + 11, mx + 4.5, my + 0.2);
        ctx.fillStyle = X.tongue; ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(mx + 0.4, my + 2.5); ctx.lineTo(mx + 0.6 + wig * 0.6, my + 7); ctx.lineWidth = 1.4; ctx.stroke();
        break;
      }
      case 'sleepO':
        ell(ctx, mx + 1, my + 1, 2.4, 2.1 + 0.6 * sin(t * 1.6)); ctx.fillStyle = X.mouth; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
        break;
      case 'paci': {
        const b = sin(t * 5.5) * 0.7;
        const px = mx + 1, py = my + 1 + b;
        // Ring
        ctx.beginPath(); ctx.arc(px + 0.5, py + 6.5, 3.8, 0, TAU);
        ctx.lineWidth = 4.6; ctx.strokeStyle = OL; ctx.stroke();
        ctx.lineWidth = 2.2; ctx.strokeStyle = C.babyAccent; ctx.stroke();
        // Schild
        ell(ctx, px, py, 7.2, 4.6); fillStroke(ctx, C.babyAccent, 2.3);
        ell(ctx, px - 2.2, py - 1.4, 2.4, 1.1); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
        blob(ctx, px, py + 0.6, 2.1, 2.1, '#ffffff', 1.6);
        break;
      }
    }
  }

  function drawFace(ctx, F, e, open, t) {
    // Bäckchen
    if (e.blush > 0) {
      ctx.globalAlpha *= 0.55 * min(1, e.blush);
      ctx.fillStyle = C.blush;
      ell(ctx, F.ck0x, F.cky, 5.8, 3.4); ctx.fill();
      ell(ctx, F.ck1x, F.cky, 4.4, 3.2); ctx.fill();
      ctx.globalAlpha /= 0.55 * min(1, e.blush);
    }
    drawEye(ctx, F, e, 0, F.ex0, F.ey, open, t);
    drawEye(ctx, F, e, 1, F.ex1, F.ey, open, t);
    drawNoseMouthEtc(ctx, F, e, t);
  }
  function drawBrows(ctx, F, e) {
    const b = e.brows;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const ex0 = i === 0 ? F.ex0 : F.ex1;
      const dir = i === 0 ? 1 : -1;
      const hw = F.bw * (i === 0 ? 0.5 : 0.44);
      const xi = ex0 + dir * hw, xo = ex0 - dir * hw;
      const yi = F.browY + b[i * 2], yo = F.browY + b[i * 2 + 1];
      ctx.beginPath(); ctx.moveTo(xi, yi);
      ctx.quadraticCurveTo(ex0, min(yi, yo) - 2.6, xo, yo);
      ctx.lineWidth = F.baby ? 2.2 : 3.4; ctx.strokeStyle = F.baby ? C.hairLight : OL; ctx.stroke();
    }
  }
  function drawNoseMouthEtc(ctx, F, e, t) {
    // Nase
    ctx.strokeStyle = OL;
    if (F.baby) {
      ell(ctx, F.nx, F.ny, 1.6, 1.1); ctx.fillStyle = C.skinShade; ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(F.nx - 1, F.ny - 2.5); ctx.quadraticCurveTo(F.nx + 3.2, F.ny, F.nx - 0.5, F.ny + 1.4);
      ctx.lineWidth = 2; ctx.stroke();
    }
    drawMouth(ctx, F, e, t);
    // Tränen
    if (e.tears) {
      for (let i = 0; i < 2; i++) {
        const x0 = i === 0 ? F.ex0 - F.erx * 0.4 : F.ex1 + F.erx * 0.4;
        const sgn = i === 0 ? -1 : 1;
        const y0 = F.ey + 3;
        const wob = sin(t * 12 + i) * 1.2;
        ctx.beginPath();
        ctx.moveTo(x0 - 2.5, y0);
        ctx.quadraticCurveTo(x0 + sgn * 2 + wob, y0 + 12, x0 + sgn * 1 - 3, y0 + 26);
        ctx.lineTo(x0 + sgn * 1 + 4, y0 + 26);
        ctx.quadraticCurveTo(x0 + sgn * 4 + wob, y0 + 12, x0 + 3, y0);
        ctx.closePath();
        ctx.fillStyle = X.tear; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = OL; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0 + sgn * 0.5, y0 + 4); ctx.lineTo(x0 + sgn * 1.5, y0 + 12);
        ctx.lineWidth = 1.4; ctx.strokeStyle = X.tearHi; ctx.stroke();
      }
    }
    if (e.tearDrop) {
      const ph = (t * 0.7) % 1;
      const x0 = F.ex1 + F.erx * 0.1, y0 = F.ey + F.ery * 0.9 + ph * 16;
      ctx.globalAlpha *= ph > 0.85 ? (1 - ph) / 0.15 : 1;
      ctx.beginPath(); ctx.moveTo(x0, y0 - 4.5);
      ctx.quadraticCurveTo(x0 + 3.2, y0 + 0.5, x0, y0 + 2.2);
      ctx.quadraticCurveTo(x0 - 3.2, y0 + 0.5, x0, y0 - 4.5);
      ctx.fillStyle = X.tear; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.stroke();
      ctx.globalAlpha /= ph > 0.85 ? max(0.001, (1 - ph) / 0.15) : 1;
    }
    if (e.sweat) {
      const sx = F.ck1x + 7, sy = F.browY - 4 + ((t * 2) % 1) * 3;
      ctx.beginPath(); ctx.moveTo(sx, sy - 6);
      ctx.quadraticCurveTo(sx + 4.5, sy + 1, sx, sy + 3);
      ctx.quadraticCurveTo(sx - 4.5, sy + 1, sx, sy - 6);
      ctx.fillStyle = X.tear; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = OL; ctx.stroke();
      ell(ctx, sx - 1, sy, 0.9, 1.5); ctx.fillStyle = '#fff'; ctx.fill();
    }
  }

  // Kopf-Grundform mit Zellschattierung
  function headBase(ctx, rx, ry, earX, earY) {
    if (earX !== undefined) {
      blob(ctx, earX, earY, 6, 7.5, C.skin, 2.6);
      ctx.beginPath(); ctx.arc(earX + 0.5, earY + 0.5, 3, PI * 0.6, PI * 1.5); ctx.lineWidth = 1.6; ctx.stroke();
    }
    ell(ctx, 0, 0, rx, ry);
    ctx.fillStyle = C.skinShade; ctx.fill();
    ctx.save(); ctx.clip();
    ell(ctx, 3, -3, rx * 0.97, ry * 0.95); ctx.fillStyle = C.skin; ctx.fill();
    ctx.restore();
    ell(ctx, 0, 0, rx, ry); ctx.lineWidth = LW; ctx.strokeStyle = OL; ctx.stroke();
  }

  // ---------------------------------------------------------------- Requisiten
  function drawProp(ctx, kind, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (kind === 'controller') {
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.quadraticCurveTo(0, -8, 12, -5);
      ctx.quadraticCurveTo(17, -3, 16, 5);
      ctx.quadraticCurveTo(14, 11, 9, 7);
      ctx.quadraticCurveTo(0, 3, -9, 7);
      ctx.quadraticCurveTo(-14, 11, -16, 5);
      ctx.quadraticCurveTo(-17, -3, -12, -5);
      ctx.closePath();
      fillStroke(ctx, X.pad, 2.5);
      ctx.fillStyle = X.padShade;
      ctx.fillRect(-2.5, -2, 5, 2.5);
      // Steuerkreuz
      ctx.fillStyle = '#c9cfe0';
      ctx.fillRect(-11, -1.6, 6, 2.2); ctx.fillRect(-9.1, -3.5, 2.2, 6);
      // Tasten
      ctx.fillStyle = X.padBtn1; ell(ctx, 10, -1, 1.5, 1.5); ctx.fill();
      ctx.fillStyle = X.padBtn2; ell(ctx, 7, 1.2, 1.5, 1.5); ctx.fill();
      ctx.fillStyle = X.padBtn3; ell(ctx, 7, -3, 1.5, 1.5); ctx.fill();
      ctx.fillStyle = X.padBtn4; ell(ctx, 4.5, -0.8, 1.4, 1.4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ell(ctx, -3, -5, 7, 1.2); ctx.fill();
    } else if (kind === 'trash') {
      const sw = sin(t * 3) * 0.06;
      ctx.rotate(sw);
      // Knoten + Zipfel
      ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(-7, -4); ctx.lineTo(-1, 0); ctx.lineTo(3, -5); ctx.lineTo(3, 2); ctx.closePath();
      fillStroke(ctx, X.bag, 2.2);
      ctx.beginPath();
      ctx.moveTo(-3, 3);
      ctx.bezierCurveTo(-16, 8, -16, 30, -6, 33);
      ctx.quadraticCurveTo(1, 35, 8, 33);
      ctx.bezierCurveTo(17, 30, 15, 8, 3, 3);
      ctx.closePath();
      fillStroke(ctx, X.bag, 2.6);
      ctx.save(); ctx.clip();
      ell(ctx, 8, 24, 9, 14); ctx.fillStyle = X.bagShade; ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(-8, 12); ctx.quadraticCurveTo(-10, 20, -7, 26); ctx.lineWidth = 2; ctx.strokeStyle = X.bagHi; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, 3); ctx.lineTo(4, 3); ctx.lineWidth = 3; ctx.strokeStyle = X.bagTie; ctx.stroke();
    } else if (kind === 'bottle') {
      G.roundRect(ctx, -4.5, -9, 9, 17, 3.5); fillStroke(ctx, X.bottle, 2.2);
      ctx.save(); G.roundRect(ctx, -4.5, -9, 9, 17, 3.5); ctx.clip();
      ctx.fillStyle = X.milk; ctx.fillRect(-5, -1, 10, 10);
      ctx.fillStyle = 'rgba(127,209,174,0.35)'; ctx.fillRect(-5, -1, 10, 1.4);
      ctx.restore();
      ctx.fillStyle = C.babyAccent; G.roundRect(ctx, -5.5, -12.5, 11, 4.5, 1.5); fillStroke(ctx, C.babyAccent, 2);
      ctx.beginPath(); ctx.moveTo(-2.5, -12.5); ctx.quadraticCurveTo(-2.5, -19, 0, -19); ctx.quadraticCurveTo(2.5, -19, 2.5, -12.5);
      fillStroke(ctx, X.teat, 2);
      ctx.beginPath(); ctx.moveTo(-1.6, -6); ctx.lineTo(-1.6, 5); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    } else if (kind === 'phone') {
      G.roundRect(ctx, -5.5, -10, 11, 19, 2.5); fillStroke(ctx, X.phone, 2.2);
      ctx.fillStyle = X.screen; G.roundRect(ctx, -3.6, -7.8, 7.2, 14, 1.2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-2.6, -6, 4.5, 1.2); ctx.fillRect(-2.6, -3.5, 3, 1.2);
      ctx.fillStyle = C.accent; ell(ctx, 0, 2.5, 1.6, 1.6); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- Pose-Zustand (wiederverwendet)
  const S = {
    hx: 0, hy: 0, lean: 0, headRot: 0, hdx: 0, hdy: 0, shY: 0,
    fax: 0, fay: 0, far: 0, fbx: 0, fby: 0, fbr: 0,
    ax: 0, ay: 0, bx: 0, by: 0, aHand: 0, bHand: 0, armsBehind: false, bInFront: false,
    expr: null, open: 1, sway: 0, swing: 0, hairUp: 0, shadow: 1, breath: 0,
    prop: null, propBoth: false, seated: false, hearts: 0, babyInArms: false, aBehindHead: false
  };
  function resetS(hipY, t, seed) {
    S.hx = 0; S.hy = hipY; S.lean = 0; S.headRot = 0; S.hdx = 0; S.hdy = 0; S.shY = 0;
    S.fax = -7; S.fay = 0; S.far = 0; S.fbx = 7; S.fby = 0; S.fbr = 0;
    S.ax = -3; S.ay = 34; S.bx = 3; S.by = 34; S.aHand = 0; S.bHand = 0;
    S.armsBehind = false; S.bInFront = false;
    S.expr = E.neutral; S.open = blinkOpen(t, seed);
    S.sway = sin(t * 1.7 + seed) * 0.6; S.swing = 0; S.hairUp = 0; S.shadow = 1;
    S.breath = sin(t * 2.3 + seed * 3);
    S.prop = null; S.propBoth = false; S.seated = false; S.hearts = 0; S.babyInArms = false; S.aBehindHead = false;
  }

  // Hand-Ziel bei getragenem Gegenstand (relativ zur Schulter A), wenn Pose es zulässt
  function applyHolding(o, t, ch) {
    const h = o.holding;
    if (!h) return;
    S.prop = h;
    if (h === 'controller') {
      S.propBoth = true;
      S.ax = 22; S.ay = 20 + sin(t * 2) * 0.6; S.bx = 10; S.by = 20; S.bInFront = true;
    } else if (h === 'trash') {
      S.ax = -6; S.ay = 31;
    } else if (h === 'bottle') {
      S.ax = 18; S.ay = 12 + sin(t * 2.2) * 1;
    } else if (h === 'phone') {
      S.ax = 22; S.ay = 2 + sin(t * 1.5) * 0.6;
      if (S.expr === E.neutral || S.expr === E.friendly) S.expr = ch === 'p' ? E.content : E.soft;
    }
  }

  // ---------------------------------------------------------------- Figuren-Definitionen
  const PAT = {
    id: 'p', hipY: -56, legL1: 27, legL2: 27, legW: 14, armL1: 20, armL2: 19, armW: 10,
    hipA: -5, hipB: 5, shAx: -10, shAy: -43, shBx: 10, shBy: -44, neckX: 2, neckY: -45, headUp: 27,
    rx: 31, ry: 29, F: FP,
    shirt: C.patrick, shirtShade: C.patrickShade, sleeveW: 13.5, sleeveLen: 0.55,
    pants: C.pants, pantsShade: C.pantsShade,
    shoe: X.sneaker, shoeShade: X.sneakerShade, shoeKind: 'sneaker'
  };
  const MIC = {
    id: 'm', hipY: -52, legL1: 25, legL2: 25, legW: 12.5, armL1: 18, armL2: 17.5, armW: 9,
    hipA: -4.5, hipB: 4.5, shAx: -9, shAy: -39, shBx: 9.5, shBy: -40, neckX: 2, neckY: -41, headUp: 27,
    rx: 29, ry: 28, F: FM,
    shirt: C.michaela, shirtShade: C.michaelaShade, sleeveW: 12, sleeveLen: 0.6,
    pants: C.michaelaPants, pantsShade: '#46385a',
    shoe: X.slipper, shoeShade: X.slipperShade, shoeKind: 'slipper'
  };

  function solvePatrick(o, t) {
    const pose = o.pose || 'idle';
    resetS(PAT.hipY, t, 0.2);
    const br = S.breath;
    switch (pose) {
      default:
      case 'idle':
        S.hy += br * 0.4; S.lean = 0.02;
        S.headRot = sin(t * 0.8) * 0.035;
        S.ax = -1 + br * 0.5; S.ay = 34; S.bx = 4; S.by = 34;
        S.expr = E.neutral;
        applyHolding(o, t, 'p');
        break;
      case 'sneak': {
        const p = t * 5.2;
        const s1 = sin(p), s2 = sin(p + PI);
        const stride = 13;
        S.hy = -49 - abs(sin(p)) * 2.5;
        S.lean = 0.3 + sin(p * 2) * 0.02;
        S.fax = -3 + stride * cos(p); S.fay = -max(0, s1) * 10; S.far = 0.55 + max(0, s1) * 0.25;
        S.fbx = 3 + stride * cos(p + PI); S.fby = -max(0, s2) * 10; S.fbr = 0.55 + max(0, s2) * 0.25;
        S.ax = 15 + 3 * cos(p); S.ay = 10 - 2 * s1; S.aHand = 2;
        S.bx = 13 - 3 * cos(p); S.by = 8 - 2 * s2; S.bHand = 2; S.bInFront = false;
        S.headRot = -0.22 + sin(p) * 0.03;
        S.hdx = 2;
        S.expr = E.sneak;
        S.sway = cos(p) * 1.5;
        if (o.holding) { S.prop = o.holding; if (o.holding === 'controller') { S.propBoth = true; S.ax = 20; S.ay = 12; S.bx = 10; S.by = 12; } else if (o.holding === 'trash') { S.ax = -4; S.ay = 28; } }
        break;
      }
      case 'freeze': {
        const tr = sin(t * 38) * 0.6;
        S.hx = tr; S.hy = -51; S.lean = 0.16;
        S.fax = -9; S.fay = 0; S.far = 0.15;
        S.fbx = 14; S.fby = -7; S.fbr = 0.5;
        S.ax = -16; S.ay = 6; S.aHand = 1;
        S.bx = 18; S.by = -6; S.bHand = 1;
        S.headRot = -0.12; S.hdx = 1;
        S.expr = E.freeze;
        if (o.holding) { S.prop = o.holding; if (o.holding === 'controller') { S.propBoth = true; S.ax = 22; S.ay = 16; S.bx = 10; S.by = 16; S.bInFront = true; } }
        break;
      }
      case 'whistle': {
        const r = sin(t * 2.6);
        S.hy = -56 - max(0, r) * 1.5; S.lean = -0.06 + r * 0.05;
        S.headRot = -0.1 + r * 0.06;
        S.armsBehind = true;
        S.ax = -9; S.ay = 31; S.bx = -14; S.by = 30;
        S.expr = E.whistle;
        S.sway = r * 1.5;
        break;
      }
      case 'caught': {
        const sh = sin(t * 46) * 1.1;
        S.hx = sh; S.hy = -60; S.lean = -0.12;
        S.fax = -12; S.fay = -2; S.far = -0.1; S.fbx = 12; S.fby = -1; S.fbr = 0.1;
        S.ax = -24; S.ay = -22; S.aHand = 1; S.bx = 18; S.by = -26; S.bHand = 1; S.aBehindHead = true;
        S.headRot = -0.08; S.hdy = -4;
        S.expr = E.caught; S.hairUp = 1; S.shadow = 0.85;
        break;
      }
      case 'grimace': {
        const w = sin(t * 7);
        S.hy = -55 + abs(sin(t * 3.5)) * -2; S.lean = 0.04;
        S.headRot = w * 0.12;
        S.ax = -14; S.ay = -26 + w * 1.5; S.aHand = 1;
        S.bx = 22; S.by = -28 - w * 1.5; S.bHand = 1; S.bInFront = false;
        S.fax = -10; S.fbx = 10;
        S.expr = E.grimace;
        break;
      }
      case 'sit':
      case 'play': {
        S.seated = true;
        S.hy = -42 + br * 0.3; S.hx = -2;
        S.lean = pose === 'play' ? 0.1 + sin(t * 3) * 0.04 : -0.1;
        S.fax = 20; S.fay = 0; S.far = 0; S.fbx = 30; S.fby = 0; S.fbr = 0;
        S.shadow = 0;
        if (pose === 'play') {
          S.prop = 'controller'; S.propBoth = true; S.bInFront = true;
          const tap = sin(t * 15) * 1.2;
          S.ax = 23 + tap; S.ay = 21; S.bx = 10 - tap; S.by = 21;
          S.expr = E.play;
          S.headRot = 0.05 + sin(t * 3) * 0.05;
          S.hy += -abs(sin(t * 3)) * 2;
        } else {
          S.ax = 14; S.ay = 28; S.bx = 18; S.by = 27;
          S.expr = E.content;
          S.headRot = -0.04;
          applyHolding(o, t, 'p');
        }
        break;
      }
      case 'sad': {
        S.hy = -54 + br * 0.3; S.lean = 0.14; S.shY = 3;
        S.headRot = 0.18; S.hdy = 3;
        S.ax = -1; S.ay = 37; S.bx = 1; S.by = 37;
        S.fax = -5; S.fbx = 5;
        S.expr = E.sad; S.sway = 0;
        applyHolding(o, t, 'p');
        break;
      }
      case 'cheer': {
        const j = abs(sin(t * 6.5));
        S.hy = -58 - j * 9; S.lean = -0.06;
        S.fax = -10; S.fay = -j * 9; S.far = 0.25 * j; S.fbx = 10; S.fby = -j * 9; S.fbr = 0.25 * j;
        const wv = sin(t * 13) * 4;
        S.ax = -27 + wv; S.ay = -27; S.aHand = 1; S.bx = 28 - wv; S.by = -27; S.bHand = 1; S.aBehindHead = true;
        S.headRot = -0.1; S.shadow = 1 - j * 0.4;
        S.expr = E.cheer; S.sway = sin(t * 13) * 2;
        break;
      }
      case 'task': {
        S.hy = -55 + br * 0.6; S.lean = 0.07;
        S.headRot = 0.07 + br * 0.03;
        S.ax = -2; S.ay = 35; S.bx = 16; S.by = 16; S.bHand = 0;
        S.expr = E.task;
        applyHolding(o, t, 'p');
        if (o.holding === 'controller') { S.bx = 10; S.by = 20; }
        break;
      }
    }
    if (o.expr && E[o.expr]) S.expr = E[o.expr];
  }

  function solveMichaela(o, t) {
    const pose = o.pose || 'idle';
    resetS(MIC.hipY, t, 0.75);
    const br = S.breath;
    switch (pose) {
      default:
      case 'idle': {
        const w = sin(t * 1.1);
        S.hy += br * 0.4; S.hx = w * 0.8; S.lean = w * 0.015;
        S.headRot = 0.06 + w * 0.04;
        S.ax = -2; S.ay = 31; S.bx = 4; S.by = 31;
        S.fax = -6; S.fbx = 6;
        S.expr = E.friendly;
        S.swing = w * 1.5;
        applyHolding(o, t, 'm');
        break;
      }
      case 'walk': {
        const p = t * 6.2;
        const s1 = sin(p), s2 = sin(p + PI);
        const stride = 11;
        S.hy = -52 - abs(cos(p)) * 2.4 + 1.2;
        S.lean = 0.05;
        S.fax = stride * cos(p); S.fay = -max(0, s1) * 6; S.far = max(0, s1) * 0.35 - 0.05;
        S.fbx = stride * cos(p + PI); S.fby = -max(0, s2) * 6; S.fbr = max(0, s2) * 0.35 - 0.05;
        S.ax = -10 * cos(p) - 1; S.ay = 30; S.bx = 10 * cos(p) + 2; S.by = 30;
        S.headRot = sin(p * 2) * 0.03;
        S.swing = -sin(p * 2) * 3 - 3;
        S.sway = sin(p * 2) * 1.5;
        S.expr = E.friendly;
        applyHolding(o, t, 'm');
        break;
      }
      case 'peek': {
        const w = sin(t * 1.6);
        S.hx = 4; S.hy = -51; S.lean = 0.38 + w * 0.03;
        S.headRot = 0.12 + w * 0.05; S.hdx = 1;
        S.fax = -4; S.far = 0;
        S.fbx = -18; S.fby = -16 - w * 2; S.fbr = 1.0;
        S.bx = 14; S.by = -10; S.bHand = 1;
        S.ax = 4; S.ay = 24;
        S.expr = E.peek; S.swing = 2;
        break;
      }
      case 'suspicious': {
        const w = sin(t * 1.3);
        S.hy += br * 0.3; S.lean = -0.05;
        S.headRot = -0.12 + w * 0.04;
        S.ax = 21; S.ay = 1; S.aHand = 0; // Hand am Kinn
        S.bx = 12; S.by = 17; // Hand an der Hüfte
        S.fax = -8; S.fbx = 7;
        S.expr = E.suspicious;
        S.swing = 1;
        break;
      }
      case 'call': {
        const w = sin(t * 3.5);
        S.hy = -52 - max(0, w) * 1.5; S.lean = 0.08;
        S.headRot = -0.16 + w * 0.03;
        S.ax = 28; S.ay = -11; S.aHand = 1;
        S.bx = 12; S.by = 17;
        S.fax = -8; S.fbx = 8; S.fbr = max(0, w) * 0.3;
        S.expr = E.call; S.swing = 1;
        break;
      }
      case 'happy': {
        const b = abs(sin(t * 4));
        S.hy = -52 - b * 2.5; S.lean = 0;
        S.headRot = 0.16 + sin(t * 2) * 0.06;
        S.ax = 14; S.ay = 12; S.aHand = 0; S.bx = 6; S.by = 12;
        S.fax = -5; S.fbx = 6; S.fbr = 0.2;
        S.expr = E.love; S.hearts = 1; S.swing = sin(t * 4) * 2;
        break;
      }
      case 'point': {
        const w = sin(t * 5);
        S.hy += br * 0.3; S.lean = 0.06;
        S.headRot = -0.04;
        S.bx = 34; S.by = -8 + w * 1.5; S.bHand = 3; S.bInFront = true;
        S.ax = 12; S.ay = 17;
        S.fax = -8; S.fbx = 9;
        S.expr = E.point; S.swing = 1;
        break;
      }
      case 'sleep': {
        S.seated = true;
        S.hx = -2; S.hy = -40 + br * 0.4; S.lean = -0.14;
        S.headRot = 0.42 + sin(t * 1.2) * 0.04; S.hdx = 3; S.hdy = 3;
        S.fax = 20; S.fbx = 27; S.fbr = 0;
        S.ax = 16; S.ay = 24; S.bx = 20; S.by = 24;
        S.open = 0; S.expr = E.sleep; S.shadow = 0;
        S.swing = 4;
        break;
      }
      case 'holdBaby': {
        const r = sin(t * 2);
        S.hx = r * 1.2; S.hy += br * 0.3; S.lean = -0.05 + r * 0.03;
        S.headRot = 0.22 + r * 0.04;
        S.ax = 25; S.ay = 27; S.aHand = 0;
        S.bx = 20; S.by = 16; S.bInFront = false;
        S.expr = E.love; S.babyInArms = true; S.swing = 2 + r;
        break;
      }
    }
    if (o.expr && E[o.expr]) S.expr = E[o.expr];
  }

  // ---------------------------------------------------------------- Haare
  function patrickHairBack(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(22, -20);
    ctx.bezierCurveTo(10, -40, -28, -40, -36, -14);
    ctx.quadraticCurveTo(-39, 4, -35 + s * 0.5, 18);
    ctx.lineTo(-31 + s, 27);
    ctx.lineTo(-27 + s * 0.6, 20);
    ctx.lineTo(-21 + s, 26);
    ctx.lineTo(-17, 16);
    ctx.lineTo(0, 0);
    ctx.closePath();
    fillStroke(ctx, C.hairDark);
  }
  function patrickHairFront(ctx, s, up) {
    if (up > 0) {
      // abstehende Haare (Schreck)
      ctx.beginPath();
      ctx.moveTo(-30, -12);
      ctx.lineTo(-40, -30); ctx.lineTo(-24, -27);
      ctx.lineTo(-24, -46); ctx.lineTo(-10, -32);
      ctx.lineTo(-2, -52); ctx.lineTo(6, -33);
      ctx.lineTo(20, -48); ctx.lineTo(20, -28);
      ctx.lineTo(34, -32); ctx.lineTo(28, -14);
      ctx.closePath();
      fillStroke(ctx, C.hair);
    }
    ctx.beginPath();
    ctx.moveTo(31, -9);
    ctx.quadraticCurveTo(32, -2, 26 + s * 0.3, -2);        // Spitze vorn (neben dem Auge)
    ctx.quadraticCurveTo(24, -12, 18, -17);
    ctx.quadraticCurveTo(10, -15, 3 + s * 0.5, -7);        // Spitze zwischen den Augen
    ctx.quadraticCurveTo(-1, -15, -6, -18);
    ctx.quadraticCurveTo(-14, -16, -17, -11);
    // Seitensträhnen über dem Ohr
    ctx.quadraticCurveTo(-18, 2, -20 + s * 0.8, 14);
    ctx.quadraticCurveTo(-23, 8, -25, 8);
    ctx.quadraticCurveTo(-26, 16, -29 + s, 22);
    ctx.quadraticCurveTo(-32, 12, -34, 4);
    ctx.bezierCurveTo(-37, -22, -18, -36, 2, -34);
    // Wirbel oben
    ctx.quadraticCurveTo(4, -41 + s * 0.4, 9 + s * 0.6, -42);
    ctx.quadraticCurveTo(8, -37, 11, -33);
    ctx.bezierCurveTo(26, -31, 33, -20, 31, -9);
    ctx.closePath();
    fillStroke(ctx, C.hair);
    // Glanzlichter
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, -24); ctx.quadraticCurveTo(-10, -31, 0, -30);
    ctx.moveTo(8, -28); ctx.quadraticCurveTo(14, -28, 19, -25);
    ctx.lineWidth = 3; ctx.strokeStyle = C.hairLight; ctx.stroke();
    // Strähnenlinien
    ctx.beginPath();
    ctx.moveTo(-4, -28); ctx.quadraticCurveTo(-1, -22, 2, -12);
    ctx.moveTo(15, -27); ctx.quadraticCurveTo(19, -20, 24, -8);
    ctx.moveTo(-25, -14); ctx.quadraticCurveTo(-25, -2, -24, 6);
    ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.stroke();
  }

  function michaelaHairBack(ctx, s, sw) {
    // langes Haar hinter Kopf und Körper; sw = Schwung (Versatz unten)
    ctx.beginPath();
    ctx.moveTo(24, -16);
    ctx.bezierCurveTo(14, -40, -30, -40, -36, -12);
    ctx.bezierCurveTo(-40, 10, -40 + sw * 0.5, 38, -36 + sw, 60);
    ctx.quadraticCurveTo(-33 + sw, 66, -28 + sw, 62);
    ctx.quadraticCurveTo(-24 + sw, 68, -18 + sw, 63);
    ctx.quadraticCurveTo(-12 + sw, 68, -6 + sw, 61);
    ctx.quadraticCurveTo(-1 + sw, 64, 2 + sw * 0.9, 57);
    ctx.bezierCurveTo(8 + sw * 0.6, 44, 18 + sw * 0.3, 32, 22, 16);
    ctx.quadraticCurveTo(28, 2, 24, -16);
    ctx.closePath();
    fillStroke(ctx, C.hairDark);
    ctx.save(); ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-30, 4); ctx.bezierCurveTo(-32 + sw * 0.3, 24, -28 + sw * 0.6, 44, -26 + sw, 60);
    ctx.moveTo(-14, 30); ctx.quadraticCurveTo(-14 + sw * 0.6, 46, -12 + sw, 60);
    ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.stroke();
    ctx.restore();
  }
  function michaelaHairFront(ctx, s, sw) {
    ctx.beginPath();
    ctx.moveTo(30, -4);
    // Seitenpony, nach vorn gekämmt
    ctx.bezierCurveTo(30, -12, 24, -20, 14, -19);
    ctx.bezierCurveTo(8, -14, 0, -12, -8 + s * 0.3, -13);
    ctx.quadraticCurveTo(-13, -13, -17, -10);
    // Strähne über Ohr hinunter
    ctx.bezierCurveTo(-19, 4, -21 + sw * 0.2, 14, -24 + sw * 0.3, 22);
    ctx.lineTo(-31 + sw * 0.3, 20);
    ctx.bezierCurveTo(-37, 6, -37, -18, -24, -28);
    ctx.bezierCurveTo(-12, -37, 14, -36, 24, -24);
    ctx.bezierCurveTo(30, -17, 32, -10, 30, -4);
    ctx.closePath();
    fillStroke(ctx, C.hair);
    // Linien & Glanz
    ctx.beginPath();
    ctx.moveTo(-10, -28); ctx.bezierCurveTo(0, -22, 10, -18, 18, -18);
    ctx.moveTo(-22, -16); ctx.quadraticCurveTo(-24, 0, -25 + sw * 0.3, 16);
    ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, -24); ctx.quadraticCurveTo(-8, -32, 6, -30);
    ctx.lineWidth = 3; ctx.strokeStyle = C.hairLight; ctx.stroke();
    // Haarspange
    ctx.save(); ctx.translate(-14, -21); ctx.rotate(-0.6);
    G.roundRect(ctx, -5, -2, 10, 4, 2); fillStroke(ctx, C.accent, 1.8);
    ctx.restore();
  }
  // vordere lange Strähne vor der Schulter (im Kopf-Koordinatensystem)
  function michaelaFrontLock(ctx, sw) {
    ctx.beginPath();
    ctx.moveTo(-28, 10);
    ctx.bezierCurveTo(-30 + sw * 0.4, 28, -30 + sw * 0.8, 44, -26 + sw, 58);
    ctx.quadraticCurveTo(-22 + sw, 62, -19 + sw, 56);
    ctx.quadraticCurveTo(-17 + sw * 0.9, 60, -14 + sw * 0.9, 54);
    ctx.bezierCurveTo(-14 + sw * 0.6, 40, -16 + sw * 0.3, 26, -18, 14);
    ctx.closePath();
    fillStroke(ctx, C.hair);
    ctx.beginPath(); ctx.moveTo(-23, 18); ctx.bezierCurveTo(-24 + sw * 0.3, 32, -23 + sw * 0.6, 44, -21 + sw, 54);
    ctx.lineWidth = 1.5; ctx.strokeStyle = OL; ctx.stroke();
  }

  function glasses(ctx, F) {
    ctx.save();
    ctx.lineWidth = 1.9; ctx.strokeStyle = X.glasses;
    const r0 = F.erx + 3.3, r1 = F.erx + 2.8;
    ctx.fillStyle = 'rgba(220,240,255,0.18)';
    ctx.beginPath(); ctx.arc(F.ex0, F.ey, r0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(F.ex1, F.ey, r1, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(F.ex0 + r0, F.ey - 1); ctx.quadraticCurveTo((F.ex0 + F.ex1) / 2 + 1, F.ey - 4, F.ex1 - r1, F.ey - 1);
    ctx.moveTo(F.ex0 - r0, F.ey - 1); ctx.lineTo(-26, F.ey - 3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(F.ex0, F.ey, r0 - 2.4, PI * 1.15, PI * 1.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(F.ex1, F.ey, r1 - 2.2, PI * 1.15, PI * 1.45); ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------- Torso-Pfade (Ursprung Hüfte)
  function torsoPathP(ctx, shY) {
    const top = -46 + shY;
    ctx.beginPath();
    ctx.moveTo(-15, top + 3);
    ctx.quadraticCurveTo(-2, top - 2, 14, top + 2);
    ctx.bezierCurveTo(20, top + 6, 23, -18, 20, -4);       // Bäuchlein vorne
    ctx.quadraticCurveTo(19, 3, 10, 4);
    ctx.lineTo(-12, 3);
    ctx.quadraticCurveTo(-18, 2, -18, -6);
    ctx.bezierCurveTo(-20, -20, -20, top + 10, -15, top + 3);
    ctx.closePath();
  }
  function torsoPathM(ctx, shY) {
    const top = -42 + shY;
    ctx.beginPath();
    ctx.moveTo(-13, top + 3);
    ctx.quadraticCurveTo(-1, top - 2, 13, top + 2);
    ctx.bezierCurveTo(18, top + 8, 15, -22, 12, -16);   // Taille
    ctx.bezierCurveTo(16, -8, 17, 0, 14, 3);
    ctx.lineTo(-12, 3);
    ctx.bezierCurveTo(-16, -2, -14, -10, -12, -16);
    ctx.bezierCurveTo(-16, -24, -17, top + 10, -13, top + 3);
    ctx.closePath();
  }

  // ---------------------------------------------------------------- Mensch zeichnen
  const P = { x: 0, y: 0 };
  let LC = 1, LS = 0;
  function tf(x, y) { P.x = S.hx + x * LC - y * LS; P.y = S.hy + x * LS + y * LC; }

  function shoe(ctx, CH, x, y, rot, far) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    const main = far ? CH.shoeShade : CH.shoe;
    if (CH.shoeKind === 'sneaker') {
      ctx.beginPath();
      ctx.moveTo(-6, -5.5);
      ctx.lineTo(3, -5.5);
      ctx.bezierCurveTo(10, -5, 15, -1, 15, 3);
      ctx.lineTo(15, 5);
      ctx.lineTo(-7.5, 5);
      ctx.quadraticCurveTo(-9.5, 0, -6, -5.5);
      ctx.closePath();
      fillStroke(ctx, main, 2.6);
      ctx.beginPath(); ctx.moveTo(-8, 2.2); ctx.lineTo(15, 2.2); ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, -3); ctx.quadraticCurveTo(4, 0, 9, -1.5);
      ctx.lineWidth = 2.2; ctx.strokeStyle = far ? '#b8473a' : X.sneakerAccent; ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.bezierCurveTo(4, -6, 13, -3, 13, 2);
      ctx.lineTo(13, 5);
      ctx.lineTo(-7, 5);
      ctx.quadraticCurveTo(-9, 0, -6, -4);
      ctx.closePath();
      fillStroke(ctx, main, 2.6);
      ctx.beginPath(); ctx.moveTo(-8, 2.6); ctx.lineTo(13, 2.6); ctx.lineWidth = 1.5; ctx.strokeStyle = OL; ctx.stroke();
      blob(ctx, 8, -2.5, 2.6, 2.4, far ? '#e8d8cc' : X.slipperPom, 1.6);
    }
    ctx.restore();
  }

  function ankleLift(r) { return max(14 * sin(r) + 5 * cos(r), -7 * sin(r) + 5 * cos(r)); }

  function drawLeg(ctx, CH, hipX, far, fx, fy, fr) {
    tf(hipX, -1);
    const hx = P.x, hy = P.y;
    const ay = fy - ankleLift(fr);
    ik(hx, hy, fx, ay, CH.legL1, CH.legL2, 1);
    const col = far ? CH.pantsShade : CH.pants;
    limb3(ctx, hx, hy, J.x, J.y, J.ex, J.ey, CH.legW, col);
    if (!far) limbShade(ctx, hx, hy, J.x, J.y, J.ex, J.ey - 2, CH.legW, CH.pantsShade);
    shoe(ctx, CH, J.ex, J.ey, fr, far);
  }

  function drawArm(ctx, CH, far, ox, oy, handType, t) {
    const sx = far ? CH.shBx : CH.shAx, sy = (far ? CH.shBy : CH.shAy) + S.shY;
    tf(sx, sy);
    const shx = P.x, shy = P.y;
    ik(shx, shy, shx + ox, shy + oy, CH.armL1, CH.armL2, -1);
    const jx = J.x, jy = J.y, hx = J.ex, hy = J.ey;
    const skin = far ? C.skinShade : C.skin;
    limb3(ctx, shx, shy, jx, jy, hx, hy, CH.armW, skin);
    // Ärmel
    const k = CH.sleeveLen;
    const ex = G.lerp(shx, jx, k), ey = G.lerp(shy, jy, k);
    limb2(ctx, shx, shy, ex, ey, CH.sleeveW, far ? CH.shirtShade : CH.shirt);
    // Hand
    const hr = CH.id === 'p' ? 5.6 : 5;
    if (handType === 3) { // Zeigefinger
      const dx = hx - jx, dy = hy - jy, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + ux * 9, hy + uy * 9);
      ctx.lineWidth = 3.6 + LW * 1.6; ctx.strokeStyle = OL; ctx.stroke();
      ctx.lineWidth = 3.6; ctx.strokeStyle = skin; ctx.stroke();
      blob(ctx, hx, hy, hr, hr * 0.95, skin, 2.6);
    } else if (handType === 1) { // offene Hand (Finger gespreizt)
      const dx = hx - jx, dy = hy - jy, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const a = i * 0.55;
        const vx = ux * cos(a) - uy * sin(a), vy = ux * sin(a) + uy * cos(a);
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + vx * 8, hy + vy * 8);
        ctx.lineWidth = 3 + LW * 1.6; ctx.strokeStyle = OL; ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = skin; ctx.stroke();
      }
      blob(ctx, hx, hy, hr, hr * 0.95, skin, 2.6);
    } else if (handType === 2) { // Pfötchen (Schleichen): Hand hängt nach unten
      blob(ctx, hx + 1, hy + 2, hr * 0.95, hr * 1.05, skin, 2.6);
      ctx.beginPath(); ctx.moveTo(hx - 1.5, hy + 4); ctx.lineTo(hx - 1, hy + 6.5); ctx.moveTo(hx + 2, hy + 4.5); ctx.lineTo(hx + 2.3, hy + 7);
      ctx.lineWidth = 1.4; ctx.strokeStyle = OL; ctx.stroke();
    } else {
      blob(ctx, hx, hy, hr, hr * 0.95, skin, 2.6);
    }
    P.x = hx; P.y = hy;
  }

  function drawHuman(ctx, x, y, o, CH) {
    const t = o.t || 0;
    const f = o.facing === -1 ? -1 : 1;
    const sc = o.scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(f * sc, sc);
    if (o.alpha != null && o.alpha < 1) ctx.globalAlpha *= max(0, o.alpha);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (CH.id === 'p') solvePatrick(o, t); else solveMichaela(o, t);
    LC = cos(S.lean); LS = sin(S.lean);
    const isM = CH.id === 'm';

    // Bodenschatten
    if (S.shadow > 0 && !o.noShadow) {
      ctx.fillStyle = X.shadow;
      ell(ctx, S.hx * 0.5, 0, 24 * S.shadow, 5 * S.shadow); ctx.fill();
    }

    // Kopf-Transformation vorberechnen
    tf(CH.neckX, CH.neckY + S.shY);
    const nx = P.x, ny = P.y;
    const hrot = S.headRot + S.lean * 0.45;
    const hcx = nx + sin(hrot) * CH.headUp + S.hdx;
    const hcy = ny - cos(hrot) * CH.headUp + S.hdy + S.breath * 0.4;
    const swingAll = S.swing + (S.headRot + S.lean) * 40;

    // 1) Haare hinten
    ctx.save(); ctx.translate(hcx, hcy); ctx.rotate(hrot);
    if (isM) michaelaHairBack(ctx, S.sway, swingAll); else patrickHairBack(ctx, S.sway);
    ctx.restore();

    // 2) hinterer Arm (wenn nicht vorne)
    let bHandX = 0, bHandY = 0;
    if (!S.bInFront || S.armsBehind) { drawArm(ctx, CH, true, S.bx, S.by, S.bHand, t); bHandX = P.x; bHandY = P.y; }
    if (S.armsBehind) drawArm(ctx, CH, false, S.ax, S.ay, S.aHand, t);

    // 3) Beine
    drawLeg(ctx, CH, CH.hipB, true, S.fbx, S.fby, S.fbr);
    drawLeg(ctx, CH, CH.hipA, false, S.fax, S.fay, S.far);

    // 4) Hals
    tf(CH.neckX, CH.neckY + S.shY + 2);
    limb2(ctx, P.x, P.y, nx + (hcx - nx) * 0.35, ny + (hcy - ny) * 0.35, 9, C.skinShade);

    // 5) Rumpf
    ctx.save();
    ctx.translate(S.hx, S.hy); ctx.rotate(S.lean);
    const bs = 1 + S.breath * 0.012;
    ctx.scale(1, bs);
    // Hüftteil (Hose)
    ell(ctx, 0, -1, isM ? 14 : 16, 7.5); fillStroke(ctx, CH.pants);
    if (isM) torsoPathM(ctx, S.shY); else torsoPathP(ctx, S.shY);
    ctx.fillStyle = CH.shirt; ctx.fill();
    ctx.save(); ctx.clip();
    // Schattierung Rückseite + unten
    ctx.fillStyle = CH.shirtShade;
    ell(ctx, -20, -18, 9, 34); ctx.fill();
    ell(ctx, 2, 5, 26, 5); ctx.fill();
    if (!isM) {
      // Kragen
      ctx.beginPath(); ctx.ellipse(1.5, -46 + S.shY, 8.5, 5.2, 0, 0, PI); ctx.fillStyle = C.skinShade; ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = OL; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(1.5, -46 + S.shY, 10, 6.8, 0, 0.1, PI - 0.1); ctx.lineWidth = 2.4; ctx.strokeStyle = C.patrickShade; ctx.stroke();
      // kleines Gamepad-Symbol auf der Brust
      ctx.save(); ctx.translate(9, -26 + S.shY * 0.5);
      ctx.fillStyle = X.pShirtLogo;
      G.roundRect(ctx, -5.5, -2.5, 11, 5.5, 2.6); ctx.fill();
      ctx.fillStyle = CH.shirt; ctx.fillRect(-3.6, -0.7, 2.8, 1); ctx.fillRect(-2.7, -1.6, 1, 2.8);
      ell(ctx, 2.6, 0.2, 0.9, 0.9); ctx.fill();
      ctx.restore();
    } else {
      // Ausschnitt
      ctx.beginPath(); ctx.moveTo(-6, -43 + S.shY); ctx.quadraticCurveTo(1.5, -32 + S.shY, 9, -43 + S.shY);
      ctx.lineTo(9, -50); ctx.lineTo(-6, -50); ctx.closePath();
      ctx.fillStyle = C.skin; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = OL; ctx.stroke();
      // Kettchen
      ctx.beginPath(); ctx.moveTo(-4, -41 + S.shY); ctx.quadraticCurveTo(1.5, -34 + S.shY, 7, -41 + S.shY);
      ctx.lineWidth = 1; ctx.strokeStyle = '#d9a441'; ctx.stroke();
      heartPath(ctx, 1.5, -35 + S.shY, 1.6); ctx.fillStyle = '#ffcf4a'; ctx.fill();
      // Saum-Linie
      ctx.beginPath(); ctx.moveTo(-14, -3); ctx.quadraticCurveTo(0, -1, 16, -3);
      ctx.lineWidth = 1.6; ctx.strokeStyle = CH.shirtShade; ctx.stroke();
    }
    ctx.restore();
    if (isM) torsoPathM(ctx, S.shY); else torsoPathP(ctx, S.shY);
    ctx.lineWidth = LW; ctx.strokeStyle = OL; ctx.stroke();
    ctx.restore();


    if (S.aBehindHead && !S.armsBehind) drawArm(ctx, CH, false, S.ax, S.ay, S.aHand, t);

    // 6) Kopf
    ctx.save(); ctx.translate(hcx, hcy); ctx.rotate(hrot);
    if (isM) {
      // vordere Haarsträhne (vor der Schulter) – zuerst, damit Kopf darüber liegt
      michaelaFrontLock(ctx, swingAll * 0.8);
    }
    headBase(ctx, CH.rx, CH.ry);
    drawFace(ctx, CH.F, S.expr, S.open, t);
    if (isM) michaelaHairFront(ctx, S.sway, swingAll);
    else patrickHairFront(ctx, S.sway, S.hairUp);
    drawBrows(ctx, CH.F, S.expr);
    if (isM && o.glasses) glasses(ctx, CH.F);
    ctx.restore();

    // 6b) Baby im Arm (vor Brust/Bauch, vor dem Kinn)
    if (S.babyInArms) {
      tf(16, -6);
      drawBabyInternal(ctx, P.x, P.y, 'sit', t * 0.7, 1, 0.62, true, E.babyHappy);
    }

    // 7) Requisit + vorderer Arm
    if (S.bInFront && !S.armsBehind) {
      // hinterer Arm vor dem Bauch (z. B. Controller mit beiden Händen)
      drawArm(ctx, CH, true, S.bx, S.by, S.bHand, t); bHandX = P.x; bHandY = P.y;
    }
    if (!S.armsBehind && !S.aBehindHead) {
      // Position der vorderen Hand vorab bestimmen
      tf(CH.shAx, CH.shAy + S.shY);
      ik(P.x, P.y, P.x + S.ax, P.y + S.ay, CH.armL1, CH.armL2, -1);
      const hx = J.ex, hy = J.ey;
      if (S.prop === 'controller') {
        // Arm zuerst, dann Controller, dann Daumen beider Hände obendrauf
        drawArm(ctx, CH, false, S.ax, S.ay, S.aHand, t);
        const cx = (hx + bHandX) * 0.5, cy = (hy + bHandY) * 0.5 + 1;
        const ang = Math.atan2(hy - bHandY, hx - bHandX);
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang * 0.5);
        drawProp(ctx, 'controller', 0, 0, t);
        ctx.restore();
        blob(ctx, hx - 1, hy - 3, 3.2, 2.8, C.skin, 2.2);
        if (S.bInFront) blob(ctx, bHandX + 1, bHandY - 3, 3.2, 2.8, C.skinShade, 2.2);
      } else if (S.prop) {
        if (S.prop === 'trash') drawProp(ctx, 'trash', hx, hy + 2, t);
        else if (S.prop === 'bottle') drawProp(ctx, 'bottle', hx + 1, hy - 4, t);
        else if (S.prop === 'phone') drawProp(ctx, 'phone', hx + 2, hy - 6, t);
      }
      if (S.prop !== 'controller') drawArm(ctx, CH, false, S.ax, S.ay, S.aHand, t);
    }

    // 8) Herzchen
    if (S.hearts) {
      for (let i = 0; i < 2; i++) {
        const ph = (t * 0.6 + i * 0.5) % 1;
        const hx = hcx + 22 + i * 10 + sin(ph * 8 + i) * 3, hy = hcy - 30 - ph * 30;
        ctx.globalAlpha *= ph < 0.8 ? 1 : (1 - ph) / 0.2;
        heartPath(ctx, hx, hy, 4.2 + i); fillStroke(ctx, X.heart, 2);
        ctx.globalAlpha /= ph < 0.8 ? 1 : max(0.001, (1 - ph) / 0.2);
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- Baby
  const BB = { L1: 8, L2: 8.5, W: 11, AL1: 9, AL2: 9, AW: 9 };
  function babyFoot(ctx, x, y, rot, far) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ell(ctx, 3, 0, 7, 5.2); fillStroke(ctx, far ? C.babyShade : X.babyFoot, 2.5);
    ctx.beginPath(); ctx.moveTo(-2, 3.4); ctx.quadraticCurveTo(3, 5.4, 9, 3); ctx.lineWidth = 1.5; ctx.strokeStyle = OL; ctx.stroke();
    ctx.restore();
  }
  function babyArm(ctx, sx, sy, hx, hy, far, bend, handType) {
    ik(sx, sy, hx, hy, BB.AL1, BB.AL2, bend == null ? -1 : bend);
    const col = far ? C.babyShade : C.baby;
    limb3(ctx, sx, sy, J.x, J.y, J.ex, J.ey, BB.AW, col);
    const sk = far ? C.skinShade : C.skin;
    if (handType === 3) {
      const dx = J.ex - J.x, dy = J.ey - J.y, d = Math.hypot(dx, dy) || 1;
      ctx.beginPath(); ctx.moveTo(J.ex, J.ey); ctx.lineTo(J.ex + dx / d * 7, J.ey + dy / d * 7);
      ctx.lineWidth = 3.2 + LW * 1.6; ctx.strokeStyle = OL; ctx.stroke();
      ctx.lineWidth = 3.2; ctx.strokeStyle = sk; ctx.stroke();
    }
    blob(ctx, J.ex, J.ey, 4.8, 4.6, sk, 2.5);
  }
  function babyLeg(ctx, hx, hy, fx, fy, far, frot) {
    ik(hx, hy, fx, fy, BB.L1, BB.L2, 1);
    limb3(ctx, hx, hy, J.x, J.y, J.ex, J.ey, BB.W, far ? C.babyShade : C.baby);
    babyFoot(ctx, J.ex, J.ey, frot || 0, far);
  }
  function babyHead(ctx, F, e, open, t, tuftSway) {
    headBase(ctx, 23, 21, -19, 4);
    drawFace(ctx, F, e, open, t);
    drawBrows(ctx, F, e);
    // Haarbüschel (Locke)
    ctx.save();
    ctx.translate(-2, -20); ctx.rotate(tuftSway * 0.08);
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.bezierCurveTo(-8, -8, 2, -14, 6, -9);
    ctx.bezierCurveTo(9, -5, 4, -1, 1, -4);
    ctx.bezierCurveTo(-1, -6, 2, -9, 4, -7);
    ctx.lineWidth = 3.6 + LW * 1.4; ctx.strokeStyle = OL; ctx.stroke();
    ctx.lineWidth = 3.6; ctx.strokeStyle = C.hairLight; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, 1); ctx.quadraticCurveTo(8, -4, 12, -3);
    ctx.lineWidth = 2.4 + LW * 1.4; ctx.strokeStyle = OL; ctx.stroke();
    ctx.lineWidth = 2.4; ctx.strokeStyle = C.hairLight; ctx.stroke();
    // kleine Schleife (Sarah)
    ctx.translate(-9, -1); ctx.rotate(-0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.bezierCurveTo(-4, -6, -9, -5, -8.5, 0); ctx.bezierCurveTo(-9, 5, -4, 6, 0, 0);
    ctx.moveTo(0, 0); ctx.bezierCurveTo(4, -6, 9, -5, 8.5, 0); ctx.bezierCurveTo(9, 5, 4, 6, 0, 0);
    ctx.fillStyle = X.bow; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = OL; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6.5, -1.5); ctx.lineTo(-3.5, -0.5); ctx.moveTo(6.5, -1.5); ctx.lineTo(3.5, -0.5);
    ctx.lineWidth = 1.3; ctx.strokeStyle = '#ffc2d4'; ctx.stroke();
    blob(ctx, 0, 0, 2.6, 2.8, X.bowKnot, 2);
    ctx.restore();
  }
  function babyBody(ctx, cx, cy, rx, ry, rot) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0);
    ell(ctx, 0, 0, rx, ry); ctx.fillStyle = C.baby; ctx.fill();
    ctx.save(); ctx.clip();
    ell(ctx, -rx * 0.75, ry * 0.3, rx * 0.55, ry); ctx.fillStyle = C.babyShade; ctx.fill();
    // Kragen
    ctx.beginPath(); ctx.ellipse(rx * 0.12, -ry * 0.9, rx * 0.7, ry * 0.75, 0, 0, PI);
    ctx.fillStyle = C.babyAccent; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = OL; ctx.stroke();
    // Druckknöpfe
    ctx.fillStyle = '#fff6cc';
    ell(ctx, rx * 0.25, ry * 0.15, 1.6, 1.6); ctx.fill();
    ell(ctx, rx * 0.25, ry * 0.55, 1.6, 1.6); ctx.fill();
    ctx.restore();
    ell(ctx, 0, 0, rx, ry); ctx.lineWidth = LW; ctx.strokeStyle = OL; ctx.stroke();
    ctx.restore();
  }

  // sc = Zusatzskala (für Baby im Arm); x,y = Boden unter dem Baby
  function drawBabyInternal(ctx, x, y, pose, t, f, sc, noShadow, exprOverride) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(f * sc, sc);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const open = blinkOpen(t, 0.33);
    const br = sin(t * 3);
    let e;
    if (pose === 'crawl') {
      const p = t * 6.5;
      const s1 = sin(p), s2 = sin(p + PI), c1 = cos(p);
      const bob = -abs(sin(p)) * 1.5;
      if (!noShadow) { ctx.fillStyle = X.shadow; ell(ctx, 2, 0, 34, 5); ctx.fill(); }
      // hinteres Bein (Knie am Boden, Fuß nach hinten)
      let kx = -14 - c1 * 4, ky = -5 - max(0, s2) * 3;
      limb3(ctx, -12, -18 + bob, kx, ky, kx - 13, ky - 3, BB.W, C.babyShade);
      babyFoot(ctx, kx - 15, ky - 4, -1.9, true);
      // hinterer Arm
      babyArm(ctx, 6, -20 + bob, 12 + c1 * 6, -5 - max(0, s1) * 4, true, 1);
      // Rumpf
      babyBody(ctx, -6, -19 + bob, 19, 12, -0.1);
      // vorderes Bein
      kx = -16 + c1 * 4; ky = -5 - max(0, s1) * 3;
      limb3(ctx, -16, -15 + bob, kx, ky, kx - 13, ky - 2, BB.W, C.baby);
      babyFoot(ctx, kx - 15, ky - 3, -1.9, false);
      // vorderer Arm
      babyArm(ctx, 1, -17 + bob, 6 - c1 * 6, -5 - max(0, s2) * 4, false, 1);
      // Kopf
      e = exprOverride || E.babyNeutral;
      ctx.save(); ctx.translate(24, -29 + bob * 0.5); ctx.rotate(-0.06 + s1 * 0.04);
      babyHead(ctx, FB, e, open, t, s1);
      ctx.restore();
    } else if (pose === 'sleep') {
      if (!noShadow) { ctx.fillStyle = X.shadow; ell(ctx, 0, 0, 36, 5); ctx.fill(); }
      const b = sin(t * 1.8);
      babyLeg(ctx, -18, -12, -8, -4, true, -0.2);
      babyBody(ctx, -10, -12, 20, 11.5 + b * 0.5, 0);
      babyLeg(ctx, -22, -9, -10, -3, false, 0.1);
      ctx.save(); ctx.translate(20, -21); ctx.rotate(-0.12);
      babyHead(ctx, FB, exprOverride || E.babySleep, 0, t, 0);
      ctx.restore();
      babyArm(ctx, -2, -16, 4, -4, false, 1);
    } else {
      // sitzende Posen; Hand-Ziele absolut (lokal)
      let headRot = sin(t * 1.3) * 0.05, bounce = 0;
      let ahx = 1, ahy = -6, bhx = 13, bhy = -8, aH = 0, bH = 0;
      let kickA = 0, kickB = 0, raised = false, bFront = false;
      e = E.babyNeutral;
      switch (pose) {
        case 'cry': {
          const fl = sin(t * 14);
          e = E.cry; headRot = -0.16 + sin(t * 9) * 0.04;
          ahx = -25 + fl * 2; ahy = -29; bhx = 30 - fl * 2; bhy = -30; raised = true;
          kickA = abs(sin(t * 8)) * 3; kickB = abs(cos(t * 8)) * 3;
          bounce = abs(sin(t * 7)) * 1;
          break;
        }
        case 'laugh': {
          const fl = sin(t * 10);
          e = E.laugh; headRot = -0.1 + fl * 0.05;
          ahx = -26; ahy = -25 + fl * 4; bhx = 30; bhy = -26 - fl * 4; aH = 1; bH = 1; raised = true;
          kickA = abs(sin(t * 10)) * 5; kickB = abs(cos(t * 10)) * 5;
          bounce = abs(sin(t * 10)) * 2;
          break;
        }
        case 'point': {
          e = E.babyPoint; headRot = -0.05;
          bhx = 30; bhy = -13 + sin(t * 6) * 1; bH = 3; bFront = true;
          bounce = abs(sin(t * 6)) * 1.2;
          kickA = abs(sin(t * 6)) * 2;
          break;
        }
        case 'drool':
          e = E.babyDrool; headRot = 0.08 + sin(t * 0.9) * 0.04;
          break;
        case 'eat': {
          e = E.babyEat; headRot = -0.08;
          const c = sin(t * 7);
          ahx = -25; ahy = -20 + c * 3; bhx = 29; bhy = -20 - c * 3; raised = true;
          bounce = abs(c) * 1;
          break;
        }
        default: // 'sit'
          ahx = 2 + sin(t * 1.7) * 1.5; ahy = -6; bhx = 13; bhy = -9 + sin(t * 2.1) * 1.5;
          kickA = max(0, sin(t * 1.2)) * 1.5;
          break;
      }
      if (exprOverride) e = exprOverride;
      if (!noShadow) { ctx.fillStyle = X.shadow; ell(ctx, 3, 0, 22, 4.5); ctx.fill(); }
      const o0 = -bounce;
      babyLeg(ctx, 5, -7 + o0, 20, -6 - kickB, true, -0.3 - kickB * 0.05);
      if (!bFront) babyArm(ctx, 9, -17 + o0, bhx, bhy + o0, true, -1, bH);
      babyBody(ctx, 0, -12.5 + o0 + br * 0.2, 15, 12.5, 0);
      babyLeg(ctx, -4, -5 + o0, 14, -4 - kickA, false, -0.3 - kickA * 0.05);
      babyArm(ctx, -9, -15 + o0, ahx, ahy + o0, false, -1, aH);
      // Kopf
      ctx.save(); ctx.translate(2, -39 + o0); ctx.rotate(headRot);
      babyHead(ctx, FB, e, open, t, sin(t * 2));
      if (pose === 'drool') {
        const ph = (t * 0.5) % 1;
        const len = 5 + ph * 10;
        const dx = FB.mx + 7, dy = FB.my + 3;
        const sw = sin(t * 2.5) * 1.5;
        ctx.beginPath(); ctx.moveTo(dx, dy); ctx.quadraticCurveTo(dx + sw, dy + len * 0.6, dx + sw * 1.5, dy + len);
        ctx.lineWidth = 3.8; ctx.strokeStyle = OL; ctx.stroke();
        ctx.lineWidth = 2.2; ctx.strokeStyle = X.drool; ctx.stroke();
        ell(ctx, dx + sw * 1.5, dy + len + 1.5, 2.4, 2.8); ctx.fillStyle = X.drool; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OL; ctx.stroke();
      }
      ctx.restore();
      if (bFront) babyArm(ctx, 9, -17 + o0, bhx, bhy + o0, true, -1, bH);
      if (pose === 'cry') {
        for (let i = 0; i < 2; i++) {
          const ph = (t * 1.6 + i * 0.5) % 1;
          const sgn = i === 0 ? -1 : 1;
          const tx = 4 + sgn * (18 + ph * 14), ty = -42 - 8 * sin(ph * PI) + ph * 12;
          ctx.globalAlpha *= 1 - ph;
          ell(ctx, tx, ty, 2.4, 3); fillStroke(ctx, X.tear, 1.4);
          ctx.globalAlpha /= max(0.001, 1 - ph);
        }
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- Öffentliche API
  G.art.drawPatrick = function (ctx, x, y, o) {
    drawHuman(ctx, x, y, o || {}, PAT);
  };
  G.art.drawMichaela = function (ctx, x, y, o) {
    drawHuman(ctx, x, y, o || {}, MIC);
  };
  G.art.drawBaby = function (ctx, x, y, o) {
    o = o || {};
    ctx.save();
    if (o.alpha != null && o.alpha < 1) ctx.globalAlpha *= max(0, o.alpha);
    drawBabyInternal(ctx, x, y, o.pose || 'sit', o.t || 0, o.facing === -1 ? -1 : 1, o.scale || 1, !!o.noShadow,
      o.expr && E[o.expr] ? E[o.expr] : null);
    ctx.restore();
  };

  const PORTRAIT_BG = {
    patrick: ['#d6e7ff', '#b4d0fb'],
    michaela: ['#ffe3d2', '#ffc6a8'],
    baby: ['#fff4c2', '#ffe58a']
  };
  const PEXPR = {
    patrick: { neutral: ['idle', 'neutral'], happy: ['idle', 'cheer'], suspicious: ['idle', 'sneak'], call: ['idle', 'freeze'],
      sad: ['sad', 'sad'], caught: ['caught', 'caught'], cry: ['sad', 'cry'], laugh: ['idle', 'laugh'] },
    michaela: { neutral: ['idle', 'friendly'], happy: ['happy', 'love'], suspicious: ['suspicious', 'suspicious'], call: ['call', 'call'],
      sad: ['idle', 'sad'], caught: ['idle', 'caught'], cry: ['idle', 'cry'], laugh: ['idle', 'laugh'] },
    baby: { neutral: 'babyNeutral', happy: 'babyHappy', suspicious: 'babySus', call: 'babyCall',
      sad: 'babySad', caught: 'babyCaught', cry: 'cry', laugh: 'laugh' }
  };
  const PO = { t: 0, pose: 'idle', facing: 1, scale: 1, expr: null, noShadow: true, glasses: false, holding: null };

  // size = Durchmesser des Kreises
  // optionales 7. Argument: Zeit in s oder {t, glasses}
  G.art.drawPortrait = function (ctx, who, cx, cy, size, expr, opt) {
    let t = null, gl = false;
    if (typeof opt === 'number') t = opt;
    else if (opt) { if (opt.t != null) t = opt.t; gl = !!opt.glasses; }
    who = who === 'michaela' || who === 'baby' ? who : 'patrick';
    expr = expr || 'neutral';
    const r = size / 2;
    const time = t != null ? t : (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
    const bg = PORTRAIT_BG[who];
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = bg[1]; ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.beginPath(); ctx.arc(cx - r * 0.12, cy - r * 0.15, r * 0.78, 0, TAU);
    ctx.fillStyle = bg[0]; ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(cx - r * 0.35, cy - r * 0.42, r * 0.22, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.globalAlpha = 1;
    if (who === 'baby') {
      const k = size / 74;
      const pose = expr === 'cry' ? 'cry' : expr === 'laugh' ? 'laugh' : 'sit';
      const ee = PEXPR.baby[expr] || 'babyNeutral';
      drawBabyInternal(ctx, cx - 3 * k, cy + 40 * k, pose, time, 1, k, true, pose === 'sit' ? E[ee] : null);
    } else {
      const m = PEXPR[who][expr] || PEXPR[who].neutral;
      const isP = who === 'patrick';
      const k = size / (isP ? 96 : 92);
      PO.t = time; PO.pose = m[0]; PO.expr = m[1]; PO.scale = k; PO.glasses = gl;
      const headY = isP ? 128 : 120;
      // nur Kopf + Schultern: Figur so verschieben, dass der Kopf etwas über der Mitte sitzt
      drawHuman(ctx, cx - 3 * k, cy + (headY - 6) * k, PO, isP ? PAT : MIC);
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.lineWidth = max(2, size * 0.045); ctx.strokeStyle = OL; ctx.stroke();
    ctx.restore();
  };
})();
