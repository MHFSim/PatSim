// 00_base.js – gemeinsame Basis für alle Module von "Gleich, Schatz!"
// Wird als erstes Script geladen. NICHT von Agenten ändern (nur der Integrator).
window.G = window.G || {};

G.W = 400;            // logische Canvas-Breite
G.H = 800;            // logische Canvas-Höhe
G.BABY_NAME = 'Sarah'; // Baby ist ein Mädchen: "die Kleine", "sie". Überall G.BABY_NAME verwenden

G.FONT = '"Baloo 2","Nunito","Arial Rounded MT Bold","Segoe UI",system-ui,sans-serif';

G.COLORS = {
  outline: '#2b2233',
  skin: '#f6c9a8', skinShade: '#e3a582', blush: '#f29a8f',
  hair: '#6b4226', hairLight: '#8d5a34', hairDark: '#4a2c18',
  patrick: '#3b82f6', patrickShade: '#2a5fc0', pants: '#3a3f58', pantsShade: '#2a2e42',
  michaela: '#f0643c', michaelaShade: '#c94a28', michaelaPants: '#5b4a6e',
  baby: '#ffd84d', babyShade: '#e8b62c', babyAccent: '#7fd1ae',
  eyeWhite: '#ffffff', pupil: '#2b2233',
  wallKitchen: '#f7e3c4', wallHall: '#f3d4c2', wallLiving: '#e9def2',
  floor: '#c98f5f', floorDark: '#a8734a', wood: '#b07a4f', woodDark: '#8a5a36',
  furniture: '#8e98b3', furnitureDark: '#6c7591', sofa: '#4fb3a5', sofaDark: '#3a8b80',
  tv: '#26222e', tvGlow: '#6aa8ff',
  cream: '#fff6e8', ink: '#2b2233', inkSoft: '#6b5f73',
  accent: '#ff4f7b', good: '#3cc47c', warn: '#ffb020', bad: '#e5484d',
  sky18: '#ffb36b', sky23: '#1d2147'
};

G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
G.lerp = (a, b, t) => a + (b - a) * t;
G.rand = (a, b) => a + Math.random() * (b - a);
G.randInt = (a, b) => Math.floor(G.rand(a, b + 1));
G.pick = arr => arr[Math.floor(Math.random() * arr.length)];
G.shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
G.easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
G.easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
G.mixColor = (c1, c2, t) => {
  const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return '#' + a.map((v, i) => Math.round(G.lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
};
G.roundRect = (ctx, x, y, w, h, r) => {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

// Registries, die die Module füllen
G.art = G.art || {};
G.scene = G.scene || {};
G.fx = G.fx || {};
G.ui = G.ui || {};
G.audio = G.audio || { play() {} };
G.minigames = G.minigames || {
  list: [],
  register(def) { this.list.push(def); },
  byId(id) { return this.list.find(d => d.id === id); }
};
