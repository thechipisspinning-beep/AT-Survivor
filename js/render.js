'use strict';
/* Rendering della scena in Canvas 2D; il risultato passa al post-processing WebGL */

const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const COARSE = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
const sc = document.getElementById('scene');
const ctx = sc.getContext('2d', { alpha: false });
const fxc = document.getElementById('fx');
let GL_ON = POST.init(fxc);
const bloomC = document.createElement('canvas');
const bctx = bloomC.getContext('2d');
const FILTER_OK = typeof bctx.filter === 'string';

let W = 0, H = 0, DPR = 1, ZOOM = 1, RS = 1, QUALITY = 1, STAR_T = 1600;
function applyCanvasMode() { sc.hidden = GL_ON; fxc.hidden = !GL_ON; }
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  RS = (GL_ON ? Math.min(DPR, 1.5) : Math.min(DPR, 2)) * QUALITY;
  sc.width = Math.max(1, Math.round(W * RS)); sc.height = Math.max(1, Math.round(H * RS));
  if (GL_ON) POST.resize(sc.width, sc.height);
  bloomC.width = Math.max(1, Math.round(W / 4)); bloomC.height = Math.max(1, Math.round(H / 4));
  ZOOM = Math.max(0.6, Math.min(1, Math.min(W, H) / 760));
  STAR_T = Math.max(W, H) + 240;
}
applyCanvasMode();
addEventListener('resize', resize);
resize();
fxc.addEventListener('webglcontextlost', e => { e.preventDefault(); GL_ON = false; POST.ok = false; applyCanvasMode(); resize(); });

/* ---------------- griglia elastica ---------------- */
const GS = 64, GN = Math.round(ARENA * 2 / GS) + 1;
const gHx = new Float32Array(GN * GN), gHy = new Float32Array(GN * GN);
const gX = new Float32Array(GN * GN), gY = new Float32Array(GN * GN);
const gVx = new Float32Array(GN * GN), gVy = new Float32Array(GN * GN);
for (let r = 0; r < GN; r++) for (let c = 0; c < GN; c++) { const i = r * GN + c; gHx[i] = gX[i] = -ARENA + c * GS; gHy[i] = gY[i] = -ARENA + r * GS; }
function gridImpulse(x, y, force, radius) {
  const c0 = clamp(Math.floor((x - radius + ARENA) / GS), 0, GN - 1), c1 = clamp(Math.ceil((x + radius + ARENA) / GS), 0, GN - 1);
  const r0 = clamp(Math.floor((y - radius + ARENA) / GS), 0, GN - 1), r1 = clamp(Math.ceil((y + radius + ARENA) / GS), 0, GN - 1);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * GN + c, dx = gX[i] - x, dy = gY[i] - y, d = Math.hypot(dx, dy) + 0.01;
    if (d < radius) { const f = force * (1 - d / radius); gVx[i] += dx / d * f; gVy[i] += dy / d * f; }
  }
}
function gridUpdate(dt) {
  const K = 38, D = 5.5, C = 22;
  for (let r = 1; r < GN - 1; r++) for (let c = 1; c < GN - 1; c++) {
    const i = r * GN + c;
    const ox = gX[i] - gHx[i], oy = gY[i] - gHy[i];
    const nx = (gX[i - 1] - gHx[i - 1] + gX[i + 1] - gHx[i + 1] + gX[i - GN] - gHx[i - GN] + gX[i + GN] - gHx[i + GN]) * 0.25;
    const ny = (gY[i - 1] - gHy[i - 1] + gY[i + 1] - gHy[i + 1] + gY[i - GN] - gHy[i - GN] + gY[i + GN] - gHy[i + GN]) * 0.25;
    gVx[i] += (-ox * K + (nx - ox) * C - gVx[i] * D) * dt;
    gVy[i] += (-oy * K + (ny - oy) * C - gVy[i] * D) * dt;
  }
  for (let i = 0; i < GN * GN; i++) { gX[i] += gVx[i] * dt; gY[i] += gVy[i] * dt; }
}

/* ---------------- modalità titolo ---------------- */
const attract = { parts: [], rings: [], bolts: [], texts: [], shards: [], lights: [], waves: [], t: 0, ships: [], sector: 0, secFrom: 0, secT: 1, nextSec: 8 };
for (let i = 0; i < 16; i++) attract.ships.push({ x: rand(-700, 700), y: rand(-500, 500), a: Math.random() * TAU, s: rand(40, 110), sides: pick([3, 4, 5, 6, 8]), color: pick([COL.magenta, COL.gold, COL.lime, COL.orange, COL.teal, COL.sky]), r: rand(10, 24), rot: 0, vx: 0, vy: 0, boss: false });
function updateAttract(dt) {
  const A = attract;
  A.t += dt;
  cam.x = Math.cos(A.t * 0.07) * 300; cam.y = Math.sin(A.t * 0.05) * 200;
  if (A.t > A.nextSec) { A.nextSec += 8; A.secFrom = A.sector; A.sector = (A.sector + 1) % SECTORS.length; A.secT = 0; }
  if (A.secT < 1) A.secT = Math.min(1, A.secT + dt / 2.5);
  for (const s of A.ships) {
    s.a += rand(-1, 1) * dt; s.vx = Math.cos(s.a) * s.s; s.vy = Math.sin(s.a) * s.s; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += dt;
    if (Math.abs(s.x - cam.x) > 900 || Math.abs(s.y - cam.y) > 700 || Math.random() < dt * 0.05) {
      shatter(s); burst(s.x, s.y, s.color, 18, 340, 0.6); ring(s.x, s.y, s.color, 80, 0.5); light(s.x, s.y, 160, s.color, 0.3);
      gridImpulse(s.x, s.y, 700, 220);
      s.x = cam.x + rand(-500, 500); s.y = cam.y + rand(-330, 330);
    }
  }
  if (Math.random() < dt * 0.7) {
    const x = cam.x + rand(-500, 500), y = cam.y + rand(-300, 300), c = pick([COL.cyan, COL.magenta, COL.gold]);
    burst(x, y, c, 34, 520, 0.9); ring(x, y, c, 170, 0.6, 3); light(x, y, 340, c, 0.4); wave(x, y, 0.6, 0.8, 700); gridImpulse(x, y, 1300, 320);
  }
  updateFx(dt, A);
}

/* ---------------- palette e stelle ---------------- */
const STARS = [0.04, 0.1, 0.2].map((f, li) => ({ f, list: Array.from({ length: 90 - li * 20 }, () => ({ x: Math.random(), y: Math.random(), s: rand(0.6, 1.6) * (li + 1) * 0.7, tw: Math.random() * TAU })) }));
let palCache = null, palKey = '';
function palette() {
  const src = G || attract, from = SECTORS[src.secFrom], to = SECTORS[src.sector];
  const t = src.secT >= 1 ? 1 : src.secT * src.secT * (3 - 2 * src.secT);
  const key = src.secFrom + ':' + src.sector + ':' + t.toFixed(3);
  if (key === palKey) return palCache;
  palKey = key;
  palCache = { grid: mixHex(from.grid, to.grid, t), major: mixHex(from.major, to.major, t), bg0: mixHex(from.bg0, to.bg0, t), bg1: mixHex(from.bg1, to.bg1, t),
    neb: from.neb.map((c, i) => mixHex(c, to.neb[i], t)), wall: mixHex(from.wall, to.wall, t), star: mixHex(from.star, to.star, t) };
  return palCache;
}
let glowDensity = 1;
const GLOWK = () => (GL_ON ? 0.4 : 0.9) * glowDensity;
function glow(x, y, r, color, a = 1) { ctx.globalAlpha = a * GLOWK(); ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
function poly(x, y, r, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) { const a = rot + i * TAU / sides, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.closePath();
}
function star(x, y, r, points, rot, inner) {
  ctx.beginPath();
  for (let i = 0; i <= points * 2; i++) { const a = rot + i * Math.PI / points, rr = i % 2 ? r * inner : r, px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.closePath();
}

function drawBackground(pal, time) {
  const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, pal.bg1); g.addColorStop(1, pal.bg0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  // nebulose in parallasse, respirano lentamente
  const nb = [[0.22, 0.3, 0.95], [0.78, 0.72, 0.85], [0.6, 0.15, 0.6]];
  nb.forEach((n, i) => {
    const s = Math.max(W, H) * n[2] * (1 + Math.sin(time * 0.2 + i * 2) * 0.06);
    const x = W * n[0] - cam.x * 0.06 * (i + 1) * 0.5, y = H * n[1] - cam.y * 0.06 * (i + 1) * 0.5;
    ctx.globalAlpha = 0.42; ctx.drawImage(glowSprite(pal.neb[i]), x - s / 2, y - s / 2, s, s);
  });
  // stelle a tre livelli di profondità
  ctx.fillStyle = pal.star;
  for (const L of STARS) {
    const ox = -cam.x * L.f * ZOOM, oy = -cam.y * L.f * ZOOM;
    for (const s of L.list) {
      const x = ((s.x * STAR_T + ox) % STAR_T + STAR_T) % STAR_T - 120, y = ((s.y * STAR_T + oy) % STAR_T + STAR_T) % STAR_T - 120;
      if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
      ctx.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2 + s.tw));
      ctx.fillRect(x, y, s.s, s.s);
    }
  }
  ctx.globalAlpha = 1;
}
function drawGrid(pal, vx0, vy0, vx1, vy1, lx, ly) {
  const c0 = clamp(Math.floor((vx0 + ARENA) / GS) - 1, 0, GN - 1), c1 = clamp(Math.ceil((vx1 + ARENA) / GS) + 1, 0, GN - 1);
  const r0 = clamp(Math.floor((vy0 + ARENA) / GS) - 1, 0, GN - 1), r1 = clamp(Math.ceil((vy1 + ARENA) / GS) + 1, 0, GN - 1);
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let r = r0; r <= r1; r++) {
      if ((r % 5 === 0) !== (pass === 1)) continue;
      for (let c = c0; c <= c1; c++) { const i = r * GN + c; c === c0 ? ctx.moveTo(gX[i], gY[i]) : ctx.lineTo(gX[i], gY[i]); }
    }
    for (let c = c0; c <= c1; c++) {
      if ((c % 5 === 0) !== (pass === 1)) continue;
      for (let r = r0; r <= r1; r++) { const i = r * GN + c; r === r0 ? ctx.moveTo(gX[i], gY[i]) : ctx.lineTo(gX[i], gY[i]); }
    }
    // la griglia è illuminata dalla nave: più luminosa vicino, sfuma lontano
    const col = pass ? pal.major : pal.grid, b = beat * (pass ? 0.22 : 0.14);
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 1000);
    g.addColorStop(0, rgba(col, (pass ? 0.75 : 0.55) + b)); g.addColorStop(0.35, rgba(col, (pass ? 0.38 : 0.26) + b)); g.addColorStop(1, rgba(col, (pass ? 0.16 : 0.1) + b * 0.5));
    ctx.strokeStyle = g; ctx.lineWidth = pass ? 1.6 : 1;
    ctx.stroke();
  }
}
function drawWalls(pal, time) {
  const A = ARENA;
  ctx.strokeStyle = rgba(pal.wall, 0.18); ctx.lineWidth = 26; ctx.strokeRect(-A, -A, A * 2, A * 2);
  ctx.strokeStyle = pal.wall; ctx.lineWidth = 3; ctx.strokeRect(-A, -A, A * 2, A * 2);
  ctx.setLineDash([26, 46]); ctx.lineDashOffset = -time * 140;
  ctx.strokeStyle = rgba('#ffffff', 0.55); ctx.lineWidth = 5; ctx.strokeRect(-A - 10, -A - 10, A * 2 + 20, A * 2 + 20);
  ctx.setLineDash([]);
}

/* ---------------- nemici ---------------- */
function drawEnemy(e, time) {
  const c = e.color, x = e.x, y = e.y, r = e.r;
  const fill = e.flash > 0 ? 'rgba(255,255,255,0.9)' : rgba(c, 0.14);
  ctx.globalAlpha = e.alpha;
  if (e.elite) {
    glow(x, y, r * 4.5, COL.gold, 0.6);
    ctx.setLineDash([6, 8]); ctx.lineDashOffset = time * 30; ctx.strokeStyle = COL.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r + 10, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  glow(x, y, r * (e.boss ? 2.4 : 3.4), c, e.boss ? 0.7 : 0.6);
  ctx.lineJoin = 'round';
  switch (e.type) {
    case 'drone': case 'mini': case 'swarm': {
      const a = Math.atan2(e.vy, e.vx);
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
      ctx.lineTo(x + Math.cos(a + 2.4) * r, y + Math.sin(a + 2.4) * r); ctx.lineTo(x - Math.cos(a) * r * 0.3, y - Math.sin(a) * r * 0.3);
      ctx.lineTo(x + Math.cos(a - 2.4) * r, y + Math.sin(a - 2.4) * r); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = e.type === 'swarm' ? 1.8 : 2.4; ctx.stroke();
      if (e.type !== 'swarm') { ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); }
      break;
    }
    case 'dart': {
      const a = e.st === 2 ? Math.atan2(e.vy, e.vx) : e.rot, sx = e.st === 2 ? 1.7 : 1;
      if (e.st === 1) { ctx.strokeStyle = rgba(c, 0.45); ctx.lineWidth = 2; ctx.setLineDash([8, 10]); ctx.lineDashOffset = -time * 80; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e.dx * 330, y + e.dy * 330); ctx.stroke(); ctx.setLineDash([]); }
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(sx, 1 / Math.sqrt(sx));
      poly(0, 0, r, 4, 0); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke();
      poly(0, 0, r * 0.45, 4, 0); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
      break;
    }
    case 'viper': case 'hseg': {
      const L = e.leader;
      if (L && !L.dead) { ctx.strokeStyle = rgba(c, 0.6); ctx.lineWidth = r * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(L.x, L.y); ctx.stroke(); }
      poly(x, y, r, e.type === 'hseg' ? 5 : 4, e.face); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.2; ctx.stroke();
      if (e.type === 'hseg') {
        const n = e.face + Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(n) * r, y + Math.sin(n) * r); ctx.lineTo(x + Math.cos(n) * r * 1.6 - Math.cos(e.face) * r * 0.6, y + Math.sin(n) * r * 1.6 - Math.sin(e.face) * r * 0.6);
        ctx.moveTo(x - Math.cos(n) * r, y - Math.sin(n) * r); ctx.lineTo(x - Math.cos(n) * r * 1.6 - Math.cos(e.face) * r * 0.6, y - Math.sin(n) * r * 1.6 - Math.sin(e.face) * r * 0.6);
        ctx.strokeStyle = rgba(COL.magenta, 0.8); ctx.lineWidth = 2; ctx.stroke();
      } else if (!L || L.dead) {
        const n = e.face + Math.PI / 2, fx = x + Math.cos(e.face) * r * 0.4, fy = y + Math.sin(e.face) * r * 0.4;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(fx + Math.cos(n) * 4, fy + Math.sin(n) * 4, 2, 0, TAU); ctx.arc(fx - Math.cos(n) * 4, fy - Math.sin(n) * 4, 2, 0, TAU); ctx.fill();
      }
      break;
    }
    case 'splitter':
      poly(x, y, r, 6, e.rot); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.6; ctx.stroke();
      for (let k = 0; k < 3; k++) { const a = -e.rot * 1.5 + k * TAU / 3; poly(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.3, 3, a); ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4; ctx.stroke(); }
      break;
    case 'bomber': {
      const fusing = e.st === 1, k = fusing ? 1 + (1 - e.timer / 0.85) * 0.5 : 1, blink = fusing && Math.floor(e.timer * 14) % 2 === 0;
      if (fusing) { ctx.strokeStyle = rgba(COL.ember, 0.5); ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.arc(x, y, 115, 0, TAU); ctx.stroke(); ctx.setLineDash([]); glow(x, y, 140, COL.ember, 0.5); }
      star(x, y, r * k * 1.15, 8, e.rot, 0.62); ctx.fillStyle = blink ? '#ffffff' : fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.35 * k + beat * 2, 0, TAU); ctx.fillStyle = COL.gold; ctx.fill();
      break;
    }
    case 'turret':
      poly(x, y, r, 4, e.rot * 0.3); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(e.face) * r * 1.6, y + Math.sin(e.face) * r * 1.6); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
      break;
    case 'phantom':
      if (e.alpha < 1) for (let k = 1; k <= 2; k++) { ctx.globalAlpha = e.alpha * 0.3; poly(x + Math.sin(time * 9 + k) * 6 * k, y + Math.cos(time * 7 + k) * 6 * k, r, 5, e.rot); ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.globalAlpha = e.alpha;
      poly(x, y, r, 5, e.rot); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - 4, y - 2, 2.4, 0, TAU); ctx.arc(x + 4, y - 2, 2.4, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
      break;
    case 'brute':
      poly(x, y, r, 8, e.rot); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      poly(x, y, r * 0.62, 8, -e.rot); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.22 + beat * 3, 0, TAU); ctx.fillStyle = c; ctx.fill();
      break;
    case 'shielder': {
      poly(x, y, r, 6, e.rot * 0.5); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
      const sf = e.shieldFlash > 0;
      ctx.beginPath(); ctx.arc(x, y, r + 14, e.face - 1.15, e.face + 1.15);
      ctx.strokeStyle = rgba(sf ? '#ffffff' : c, 0.35); ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = sf ? '#ffffff' : c; ctx.lineWidth = 3; ctx.stroke();
      break;
    }
    case 'sniper': {
      if (e.st === 1) {
        const k = 1 - e.timer / 1.15, lx = x + Math.cos(e.face) * 1500, ly = y + Math.sin(e.face) * 1500;
        ctx.strokeStyle = rgba(COL.acid, 0.15 + k * 0.6 * (e.timer < 0.3 ? (Math.floor(time * 30) % 2 ? 1 : 0.3) : 1)); ctx.lineWidth = 1 + k * 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, ly); ctx.stroke();
        glow(x + Math.cos(e.face) * r * 1.4, y + Math.sin(e.face) * r * 1.4, 20 + k * 30, COL.acid, 0.9);
      }
      ctx.save(); ctx.translate(x, y); ctx.rotate(e.face);
      ctx.beginPath(); ctx.moveTo(r * 1.7, 0); ctx.lineTo(-r, r * 0.8); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(-r, -r * 0.8); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.3, 0, 2.6, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.restore();
      break;
    }
    case 'nest':
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(x, y, r * (1.3 + k * 0.25), r * (0.5 + k * 0.1), e.t * (0.6 + k * 0.3) + k, 0, TAU); ctx.strokeStyle = rgba(c, 0.35); ctx.lineWidth = 1.5; ctx.stroke(); }
      poly(x, y, r, 6, e.rot * 0.2); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3.4; ctx.stroke();
      poly(x, y, r * 0.6, 6, -e.rot * 0.4); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.25 * (1 + Math.sin(e.t * 5) * 0.2), 0, TAU); ctx.fillStyle = c; ctx.fill();
      break;
    case 'prisma':
      star(x, y, r, 7, e.rot, 0.55); ctx.fillStyle = e.flash > 0 ? 'rgba(255,255,255,0.3)' : rgba(c, 0.18); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      star(x, y, r * 0.6, 7, -e.rot * 1.5, 0.5); ctx.strokeStyle = COL.magenta; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.2 + beat * 6, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
      break;
    case 'idra': {
      ctx.save(); ctx.translate(x, y); ctx.rotate(e.face);
      ctx.beginPath(); ctx.moveTo(r * 1.4, 0); ctx.lineTo(r * 0.3, r * 0.95); ctx.lineTo(-r, r * 0.6); ctx.lineTo(-r * 0.8, 0); ctx.lineTo(-r, -r * 0.6); ctx.lineTo(r * 0.3, -r * 0.95); ctx.closePath();
      ctx.fillStyle = e.flash > 0 ? 'rgba(255,255,255,0.3)' : rgba(c, 0.18); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      const jaw = 0.35 + Math.sin(e.t * 8) * 0.15;
      ctx.beginPath(); ctx.moveTo(r * 1.2, r * 0.2); ctx.lineTo(r * 2.0, r * jaw * 1.6); ctx.moveTo(r * 1.2, -r * 0.2); ctx.lineTo(r * 2.0, -r * jaw * 1.6);
      ctx.strokeStyle = COL.magenta; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(r * 0.35, r * 0.4, 4, 0, TAU); ctx.arc(r * 0.35, -r * 0.4, 4, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
    case 'nucleo': {
      if (e.beams) {
        for (const b of e.beams) {
          const x1 = x + Math.cos(b) * 1500, y1 = y + Math.sin(b) * 1500;
          if (e.warm > 0) {
            ctx.strokeStyle = rgba(COL.gold, Math.floor(time * 20) % 2 ? 0.6 : 0.25); ctx.lineWidth = 2; ctx.setLineDash([14, 12]);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
          } else {
            const fl = 1 + Math.sin(time * 70) * 0.15;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x1, y1);
            ctx.strokeStyle = rgba(COL.gold, 0.25); ctx.lineWidth = 46 * fl; ctx.stroke();
            ctx.strokeStyle = COL.gold; ctx.lineWidth = 18 * fl; ctx.stroke();
            ctx.strokeStyle = '#fffbe8'; ctx.lineWidth = 7; ctx.stroke();
          }
        }
      }
      poly(x, y, r * 1.15, 12, e.rot); ctx.strokeStyle = rgba(c, 0.7); ctx.lineWidth = 2; ctx.stroke();
      for (let k = 0; k < 12; k++) { const a = e.rot + k * TAU / 12; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15); ctx.lineTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = e.flash > 0 ? 'rgba(255,255,255,0.3)' : rgba(c, 0.16); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      const px = x + Math.cos(e.face) * r * 0.35, py = y + Math.sin(e.face) * r * 0.35;
      ctx.beginPath(); ctx.arc(px, py, r * 0.5, 0, TAU); ctx.strokeStyle = COL.orange; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath(); ctx.arc(px, py, r * 0.28, 0, TAU); ctx.fillStyle = '#120606'; ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); ctx.arc(px - r * 0.1, py - r * 0.1, r * 0.08, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
      break;
    }
  }
  if ((e.elite || e.type === 'nest') && e.hp < e.maxHp) {
    ctx.strokeStyle = e.elite ? COL.gold : c; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 16, -Math.PI / 2, -Math.PI / 2 + TAU * e.hp / e.maxHp); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/* ---------------- giocatore e armi ---------------- */
function drawShip(x, y, ang, alpha, dashing, time, speed) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = alpha;
  const fl = Math.min(1, speed / 270) * (0.75 + Math.random() * 0.4);
  if (fl > 0.05) {
    ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-8 - 26 * fl, 0); ctx.lineTo(-8, -5); ctx.closePath(); ctx.fillStyle = rgba(COL.blue, 0.8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, 2.5); ctx.lineTo(-8 - 14 * fl, 0); ctx.lineTo(-8, -2.5); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  const c = dashing ? COL.magenta : COL.cyan;
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-4, 7); ctx.lineTo(-13, 15); ctx.lineTo(-8, 0); ctx.lineTo(-13, -15); ctx.lineTo(-4, -7); ctx.closePath();
  ctx.fillStyle = rgba(c, 0.22); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-2, 3.5); ctx.lineTo(-2, -3.5); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-4, 7); ctx.lineTo(4, 10); ctx.moveTo(-4, -7); ctx.lineTo(4, -10); ctx.strokeStyle = rgba(COL.magenta, 0.9); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawReticle(t, time) {
  const r = t.r + 10, a0 = time * 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6;
  for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; ctx.beginPath(); ctx.arc(t.x, t.y, r, a - 0.3, a + 0.3); ctx.stroke(); }
}
function drawWorld(time) {
  const p = G.p;
  // comparse: colonna di luce e anello che si stringe
  for (const s of G.spawns) {
    const k = s.t / s.max, c = ETYPES[s.type].color, big = !!ETYPES[s.type].boss, R = (big ? 90 : 16) + k * (big ? 170 : 44);
    ctx.strokeStyle = rgba(c, 0.25 + (1 - k) * 0.6); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y, R * 0.55, time * 4, time * 4 + 2); ctx.stroke();
    const h = (big ? 600 : 160) * (1 - k);
    const g = ctx.createLinearGradient(s.x, s.y - h, s.x, s.y);
    g.addColorStop(0, rgba(c, 0)); g.addColorStop(1, rgba(c, 0.5 * (1 - k)));
    ctx.fillStyle = g; ctx.fillRect(s.x - (big ? 10 : 3), s.y - h, big ? 20 : 6, h);
  }
  // oggetti speciali
  for (const it of G.items) {
    const c = it.kind === 'magnet' ? COL.lime : COL.red, pul = 1 + Math.sin(it.t * 6) * 0.12, blink = it.t > 25 && Math.floor(it.t * 8) % 2;
    if (blink) continue;
    glow(it.x, it.y, 50 * pul, c, 0.9);
    ctx.beginPath(); ctx.arc(it.x, it.y, 13 * pul, 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath();
    if (it.kind === 'magnet') { ctx.arc(it.x, it.y + 1, 6, Math.PI, 0); ctx.moveTo(it.x - 6, it.y + 1); ctx.lineTo(it.x - 6, it.y + 6); ctx.moveTo(it.x + 6, it.y + 1); ctx.lineTo(it.x + 6, it.y + 6); }
    else { ctx.moveTo(it.x - 6, it.y); ctx.lineTo(it.x + 6, it.y); ctx.moveTo(it.x, it.y - 6); ctx.lineTo(it.x, it.y + 6); }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
  }
  // cristalli
  for (const g of G.gems) {
    const c = g.v >= 10 ? COL.gold : g.v >= 3 ? COL.violet : COL.lime, sz = g.v >= 10 ? 10 : g.v >= 3 ? 7 : 5;
    glow(g.x, g.y, sz * 3.6, c, 0.85);
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.t * 2);
    ctx.beginPath(); ctx.moveTo(0, -sz * 1.3); ctx.lineTo(sz * 0.8, 0); ctx.lineTo(0, sz * 1.3); ctx.lineTo(-sz * 0.8, 0); ctx.closePath();
    ctx.fillStyle = rgba(c, 0.6); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -sz * 1.3); ctx.lineTo(0, sz * 1.3); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  for (const e of G.enemies) drawEnemy(e, time);
  if (p.target && !p.target.dead && p.alive) drawReticle(p.target, time);
  // proiettili nemici
  for (const b of G.ebullets) {
    glow(b.x, b.y, b.r * 4, b.color, 0.9);
    if (b.home) { ctx.strokeStyle = rgba(b.color, 0.5); ctx.lineWidth = b.r; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.08, b.y - b.vy * 0.08); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = b.color; ctx.lineWidth = 2.4; ctx.stroke();
  }
  // proiettili del giocatore raggruppati per colore
  if (G.bullets.length) {
    const groups = {};
    for (const b of G.bullets) (groups[b.color] || (groups[b.color] = [])).push(b);
    ctx.lineCap = 'round';
    for (const col in groups) {
      ctx.beginPath();
      for (const b of groups[col]) { const k = b.kind === 'pellet' ? 0.02 : 0.03; ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * k, b.y - b.vy * k); }
      ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 9; ctx.stroke();
      ctx.strokeStyle = '#f2ffff'; ctx.lineWidth = 2.6; ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  // missili
  for (const m of G.missiles) {
    const a = Math.atan2(m.vy, m.vx);
    glow(m.x, m.y, 30, COL.orange, 0.8);
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, 4); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = COL.orange; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 2.5); ctx.lineTo(-14 - Math.random() * 8, 0); ctx.lineTo(-6, -2.5); ctx.fillStyle = COL.gold; ctx.fill();
    ctx.restore();
  }
  // dischi
  for (const d of G.discs) {
    const tr = d.trail;
    for (let i = 2; i < tr.length; i += 2) { const k = i / tr.length; ctx.strokeStyle = rgba(COL.lime, k * 0.5); ctx.lineWidth = k * 10; ctx.beginPath(); ctx.moveTo(tr[i - 2], tr[i - 1]); ctx.lineTo(tr[i], tr[i + 1]); ctx.stroke(); }
    glow(d.x, d.y, 40, COL.lime, 0.9);
    star(d.x, d.y, d.r * 1.25, 6, d.spin, 0.62); ctx.fillStyle = rgba(COL.lime, 0.3); ctx.fill(); ctx.strokeStyle = COL.lime; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.35, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  // raggi laser
  for (const bm of G.beams) {
    const k = bm.t / bm.dur, I = Math.sqrt(Math.sin(Math.PI * k)), fl = 1 + Math.sin(time * 90) * 0.12;
    const ex = p.x + Math.cos(bm.ang) * bm.len, ey = p.y + Math.sin(bm.ang) * bm.len;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ex, ey);
    ctx.strokeStyle = rgba(COL.cyan, 0.12 * I); ctx.lineWidth = bm.w * 2 * fl; ctx.stroke();
    ctx.strokeStyle = rgba(COL.cyan, 0.55 * I); ctx.lineWidth = bm.w * 0.7 * fl; ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.9 * I); ctx.lineWidth = bm.w * 0.22; ctx.stroke();
    ctx.lineCap = 'butt';
    glow(p.x + Math.cos(bm.ang) * 18, p.y + Math.sin(bm.ang) * 18, 60 * I, COL.cyan, 1);
  }
  // lame orbitali
  if (G.orbN > 0 && p.alive) {
    ctx.strokeStyle = rgba(COL.cyan, 0.14); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, G.orbR, 0, TAU); ctx.stroke();
    for (let i = 0; i < G.orbN; i++) {
      const a = G.orbA + i * TAU / G.orbN, ox = p.x + Math.cos(a) * G.orbR, oy = p.y + Math.sin(a) * G.orbR;
      ctx.strokeStyle = rgba(COL.cyan, 0.35); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, G.orbR, a - 0.35, a); ctx.stroke();
      glow(ox, oy, 36, COL.cyan, 0.8);
      star(ox, oy, 13, 3, a * 3, 0.35); ctx.fillStyle = '#eaffff'; ctx.fill(); ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  // droni gregari
  for (const d of G.drones) {
    glow(d.x, d.y, 30, COL.violet, 0.8);
    poly(d.x, d.y, 8, 4, d.ang + Math.PI / 4); ctx.fillStyle = rgba(COL.violet, 0.3); ctx.fill(); ctx.strokeStyle = COL.violet; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(d.x, d.y, 12, time * 12, time * 12 + 1); ctx.arc(d.x, d.y, 12, time * 12 + Math.PI, time * 12 + Math.PI + 1); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // giocatore
  if (p.alive) {
    const tr = p.trail;
    for (let i = 2; i < tr.length; i += 2) { const k = i / tr.length; ctx.strokeStyle = rgba(p.dashT > 0 ? COL.magenta : COL.cyan, k * 0.5); ctx.lineWidth = k * 8; ctx.beginPath(); ctx.moveTo(tr[i - 2], tr[i - 1]); ctx.lineTo(tr[i], tr[i + 1]); ctx.stroke(); }
    for (const gh of p.ghosts) drawShip(gh.x, gh.y, gh.ang, gh.life / 0.3 * 0.5, true, time, 0);
    const blink = p.inv > 0 && p.dashT <= 0 && Math.floor(time * 24) % 2 === 0;
    glow(p.x, p.y, 80, COL.cyan, 0.9);
    if (!blink) drawShip(p.x, p.y, p.ang, 1, p.dashT > 0, time, Math.hypot(p.vx, p.vy));
    // anello di posizione: la nave resta leggibile anche nella mischia
    ctx.strokeStyle = rgba(COL.cyan, 0.5); ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) { const a = -time * 1.5 + k * TAU / 3; ctx.beginPath(); ctx.arc(p.x, p.y, 30, a, a + 1.4); ctx.stroke(); }
    if (p.inv > 0 && p.dashT <= 0) { ctx.strokeStyle = rgba(COL.cyan, 0.35 + Math.sin(time * 30) * 0.15); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 24, 0, TAU); ctx.stroke(); }
    ctx.strokeStyle = rgba(COL.lime, 0.07); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, G.s.magnet, 0, TAU); ctx.stroke();
  }
}
function drawAttract(time) {
  for (const s of attract.ships) {
    glow(s.x, s.y, s.r * 3.4, s.color, 0.7);
    poly(s.x, s.y, s.r, s.sides, s.rot); ctx.fillStyle = rgba(s.color, 0.15); ctx.fill(); ctx.strokeStyle = s.color; ctx.lineWidth = 2.5; ctx.stroke();
    poly(s.x, s.y, s.r * 0.45, s.sides, -s.rot); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
}
function drawFx(F) {
  for (const l of F.lights) { const k = l.life / l.max; glow(l.x, l.y, l.r * (0.6 + 0.4 * k), l.color, k * 0.8); }
  for (const q of F.parts) {
    ctx.strokeStyle = q.color; ctx.globalAlpha = Math.max(0, q.life / q.max) * (0.5 + 0.5 * glowDensity); ctx.lineWidth = q.w;
    ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.035 - 0.5, q.y - q.vy * 0.035); ctx.stroke();
  }
  for (const s of F.shards) {
    const k = Math.max(0, s.life / s.max), cx = Math.cos(s.ang) * s.len / 2, cy = Math.sin(s.ang) * s.len / 2;
    ctx.globalAlpha = k; ctx.strokeStyle = s.color; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(s.x - cx, s.y - cy); ctx.lineTo(s.x + cx, s.y + cy); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const r of F.rings) {
    const k = r.t / r.life, e = 1 - Math.pow(1 - k, 3);
    ctx.strokeStyle = r.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = r.w * (1 - k) + 0.5;
    ctx.beginPath(); ctx.arc(r.x, r.y, 4 + Math.max(0, r.max - 4) * e, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const b of F.bolts) {
    ctx.globalAlpha = b.life / b.max;
    ctx.beginPath(); for (let i = 0; i < b.pts.length; i += 2) i ? ctx.lineTo(b.pts[i], b.pts[i + 1]) : ctx.moveTo(b.pts[i], b.pts[i + 1]);
    ctx.strokeStyle = rgba(b.color || COL.violet, 0.6); ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = '#f6f0ff'; ctx.lineWidth = 2.2; ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawTexts() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const t of G.texts) {
    ctx.globalAlpha = Math.min(1, t.life / 0.35);
    ctx.font = `700 ${t.size}px "Chakra Petch", system-ui, sans-serif`;
    ctx.strokeStyle = 'rgba(6,2,20,0.85)'; ctx.lineWidth = 4; ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

/* ---------------- fotogramma ---------------- */
function render(dt, time) {
  const pal = palette();
  const crowd = G ? G.enemies.length + G.ebullets.length * 0.5 + G.parts.length * 0.05 : 0;
  glowDensity = clamp(1.15 - crowd / 380, 0.35, 1);
  cam.sx = (Math.random() * 2 - 1) * cam.shake; cam.sy = (Math.random() * 2 - 1) * cam.shake;
  cam.shake *= Math.exp(-dt * 9);
  beat *= Math.exp(-dt * 6);

  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  drawBackground(pal, time);

  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(ZOOM, ZOOM); ctx.translate(-cam.x + cam.sx, -cam.y + cam.sy);
  ctx.globalCompositeOperation = 'lighter';
  const hw = W / 2 / ZOOM + 60, hh = H / 2 / ZOOM + 60;
  const lx = G ? G.p.x : cam.x, ly = G ? G.p.y : cam.y;
  drawGrid(pal, cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh, lx, ly);
  drawWalls(pal, time);
  if (G) drawWorld(time); else drawAttract(time);
  drawFx(G || attract);
  ctx.globalCompositeOperation = 'source-over';
  if (G) drawTexts();
  ctx.restore();

  if (joy.active) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(COL.cyan, 0.45); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 55, 0, TAU); ctx.stroke();
    const jx = joy.x - joy.ox, jy = joy.y - joy.oy, l = Math.hypot(jx, jy), m = Math.min(l, 55) / (l || 1);
    ctx.fillStyle = rgba(COL.cyan, 0.35); ctx.beginPath(); ctx.arc(joy.ox + jx * m, joy.oy + jy * m, 22, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  if (GL_ON && POST.ok) {
    const F = G || attract, arr = POST.waves; arr.fill(0);
    let i = 0;
    for (const w of F.waves) {
      if (i >= 8) break;
      const k = w.t / w.life, sx = (w.x - cam.x) * ZOOM + W / 2, sy = (w.y - cam.y) * ZOOM + H / 2;
      arr[i * 4] = sx / W; arr[i * 4 + 1] = 1 - sy / H; arr[i * 4 + 2] = w.speed * w.t * ZOOM / H; arr[i * 4 + 3] = (REDUCED ? 0.4 : 1) * w.amp * (1 - k) * (1 - k);
      i++;
    }
    POST.render(sc, {
      thr: 0.42, bloomK: 0.85 * (0.6 + 0.4 * glowDensity), time, aberr: 0.0016 + (G ? G.aberr : 0), hurt: G ? G.hurtFx : 0,
      grain: 0.035, curve: 0.07, flash: G ? G.flash * 0.35 : 0, waves: arr
    });
    if (!POST.ok) { GL_ON = false; applyCanvasMode(); resize(); }
  } else {
    // bloom semplificato senza WebGL
    bctx.globalCompositeOperation = 'copy';
    if (FILTER_OK) bctx.filter = 'blur(3px)';
    bctx.drawImage(sc, 0, 0, bloomC.width, bloomC.height);
    if (FILTER_OK) bctx.filter = 'none';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9;
    ctx.drawImage(bloomC, 0, 0, sc.width, sc.height);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}

/* ---------------- icone disegnate per armi e moduli ---------------- */
const iconCache = {};
function iconURL(id, color) {
  const key = id + color;
  if (iconCache[key]) return iconCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  g.translate(48, 48); g.lineCap = 'round'; g.lineJoin = 'round';
  g.shadowColor = color; g.shadowBlur = 14; g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 5;
  const P = (pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); g.stroke(); };
  const C = (x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); fill ? g.fill() : g.stroke(); };
  switch (id) {
    case 'blaster': P([[26, 0], [-12, 14], [-4, 0], [-12, -14]], true); P([[-22, 0], [-34, 0]]); break;
    case 'laser': C(-26, 0, 8); g.lineWidth = 9; P([[-16, 0], [34, 0]]); g.lineWidth = 3; g.strokeStyle = '#fff'; P([[-16, 0], [34, 0]]); break;
    case 'missile': for (const o of [-14, 14]) { P([[22, o], [-8, o + 7], [-8, o - 7]], true); P([[-14, o], [-28, o]]); } break;
    case 'tesla': P([[-8, -32], [10, -6], [-8, 2], [12, 32]]); C(-8, -32, 4, true); C(12, 32, 4, true); break;
    case 'pulse': C(0, 0, 6, true); C(0, 0, 18); g.globalAlpha = 0.6; C(0, 0, 30); g.globalAlpha = 1; break;
    case 'disc': g.beginPath(); for (let i = 0; i <= 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 18 : 30; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); C(0, 0, 6, true); break;
    case 'orbit': C(0, 0, 6, true); g.globalAlpha = 0.5; C(0, 0, 26); g.globalAlpha = 1; for (let i = 0; i < 3; i++) { const a = i * TAU / 3; C(Math.cos(a) * 26, Math.sin(a) * 26, 7, true); } break;
    case 'shotgun': C(-26, 0, 5, true); for (let i = -2; i <= 2; i++) { const a = i * 0.28; C(Math.cos(a) * 28, Math.sin(a) * 28, 5, true); } break;
    case 'drone': g.strokeRect(-10, -10, 20, 20); for (const [x, y] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) C(x, y, 8); break;
    case 'dmg': g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 12 : 32; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); break;
    case 'rate': g.beginPath(); g.arc(0, 0, 24, -0.4, 4.6); g.stroke(); P([[24, -16], [22, -2], [8, -6]]); break;
    case 'proj': P([[-28, -12], [24, -12]]); P([[12, -22], [24, -12], [12, -2]]); P([[-28, 14], [24, 14]]); P([[12, 4], [24, 14], [12, 24]]); break;
    case 'area': g.setLineDash([8, 8]); C(0, 0, 30); g.setLineDash([]); C(0, 0, 14); break;
    case 'speed': P([[-24, -20], [-4, 0], [-24, 20]]); P([[2, -20], [22, 0], [2, 20]]); break;
    case 'hp': g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 + Math.PI / 6; i ? g.lineTo(Math.cos(a) * 30, Math.sin(a) * 30) : g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); } g.stroke(); P([[-12, 0], [12, 0]]); P([[0, -12], [0, 12]]); break;
    case 'regen': C(0, 0, 28); P([[-10, 0], [10, 0]]); P([[0, -10], [0, 10]]); g.globalAlpha = 0.6; C(0, 0, 18); g.globalAlpha = 1; break;
    case 'magnet': g.beginPath(); g.arc(0, -2, 18, Math.PI, 0); g.stroke(); P([[-18, -2], [-18, 22]]); P([[18, -2], [18, 22]]); break;
    case 'crit': C(0, 0, 22); P([[-34, 0], [-12, 0]]); P([[12, 0], [34, 0]]); P([[0, -34], [0, -12]]); P([[0, 12], [0, 34]]); C(0, 0, 4, true); break;
    case 'armor': P([[0, -30], [26, -18], [22, 12], [0, 30], [-22, 12], [-26, -18]], true); P([[0, -18], [0, 18]]); break;
    case 'dash': P([[0, -22], [24, 0], [0, 22]]); P([[-28, -10], [-8, -10]]); P([[-32, 10], [-12, 10]]); break;
    case 'nova': C(0, 0, 10, true); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; P([[Math.cos(a) * 18, Math.sin(a) * 18], [Math.cos(a) * 32, Math.sin(a) * 32]]); } break;
    case 'chain': P([[-30, -20], [-10, 0], [-22, 6], [0, 28]]); P([[-10, 0], [14, -14], [8, -2], [30, 2]]); break;
    case 'repair': g.lineWidth = 10; P([[-22, 0], [22, 0]]); P([[0, -22], [0, 22]]); break;
  }
  return (iconCache[key] = c.toDataURL());
}
