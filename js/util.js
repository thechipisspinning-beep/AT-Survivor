'use strict';
/* Utilità condivise: matematica, colori, salvataggi, sprite luminosi */

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const pick = arr => arr[(Math.random() * arr.length) | 0];
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

const COL = {
  cyan: '#22f3ff', magenta: '#ff2bd6', gold: '#ffd23f', lime: '#7dff6a', orange: '#ff8a3d',
  red: '#ff3b6b', violet: '#9d6bff', white: '#ffffff', blue: '#4d7cff', teal: '#3dffc8',
  pink: '#ff6fd8', ember: '#ff4d2e', acid: '#e8ff3d', ghost: '#c3b4ff', sky: '#5ea8ff'
};

function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function rgba(hex, a) { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function mixHex(a, b, t) {
  const x = hexToRgb(a), y = hexToRgb(b);
  const r = Math.round(lerp(x[0], y[0], t)), g = Math.round(lerp(x[1], y[1], t)), bl = Math.round(lerp(x[2], y[2], t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

/* Distanza di un punto da un segmento */
function distToSeg(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x0) * dx + (py - y0) * dy) / l2, 0, 1);
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* archiviazione non disponibile */ } }
};

/* Sprite di bagliore radiale, uno per colore, riusati in modalità additiva */
const glowCache = new Map();
function glowSprite(color) {
  let c = glowCache.get(color);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, rgba(color, 0.55)); gr.addColorStop(0.25, rgba(color, 0.22));
  gr.addColorStop(0.6, rgba(color, 0.05)); gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glowCache.set(color, c);
  return c;
}

/* Settori: ogni boss sconfitto cambia la palette dell'arena */
const SECTORS = [
  { name: 'SETTORE I · VIOLA',   grid: '#5a46dc', major: '#c83ce6', bg0: '#07041a', bg1: '#160838', neb: ['#9d6bff', '#4d7cff', '#ff2bd6'], wall: '#ff2bd6', star: '#cfc4ff', key: 0 },
  { name: 'SETTORE II · ABISSO', grid: '#1d6fd0', major: '#22f3ff', bg0: '#020a18', bg1: '#062240', neb: ['#22f3ff', '#4d7cff', '#3dffc8'], wall: '#22f3ff', star: '#bff6ff', key: 3 },
  { name: 'SETTORE III · BRACE', grid: '#b0301c', major: '#ff8a3d', bg0: '#130305', bg1: '#2e0a0e', neb: ['#ff3b6b', '#ff8a3d', '#ffd23f'], wall: '#ffd23f', star: '#ffd9c4', key: -2 },
  { name: 'SETTORE IV · TOSSINA', grid: '#25924a', major: '#7dff6a', bg0: '#03100a', bg1: '#08281a', neb: ['#7dff6a', '#22f3ff', '#e8ff3d'], wall: '#7dff6a', star: '#d8ffd0', key: 5 }
];
