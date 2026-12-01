// Disegno su canvas 2D. Tutto procedurale: nessuna immagine esterna.

import { TILE, WORLD_H, ISLAND_X } from './config.js';
import { lowerBound, seatPos, mulberry32 } from './sim.js';

const C = {
  sea: '#2386ad', seaDeep: '#1a6f96', wave: 'rgba(255,255,255,0.22)',
  plank: '#b9814a', plankLight: '#cf9a62', plankDark: '#6f4724',
  rock: '#5f6a78', rockLight: '#8792a1', foam: 'rgba(255,255,255,0.45)',
  sand: '#f1d9a0', sandWet: '#d9bf86', shallow: '#4fc6c9', grass: '#5fae57', grassDark: '#3f8a44',
  storm: 'rgba(16,22,38,', rope: '#e5cf98',
  wood: '#9a6a3b', crate: '#c68a4c', barrel: '#3c6fb4', coil: '#dcc286',
  text: '#ffffff', shadow: 'rgba(0,0,0,0.25)',
};

// Posizione di ogni giocatore (sulla zattera o in acqua)
export function playerPositions(state) {
  const out = new Map();
  const byRaft = new Map();
  for (const p of state.pl) {
    if (p.r != null && (p.st === 'ok' || p.st === 'saved')) {
      if (!byRaft.has(p.r)) byRaft.set(p.r, []);
      byRaft.get(p.r).push(p);
    } else if (p.st === 'swim') {
      out.set(p.id, { x: p.x, y: p.y, swim: true });
    }
  }
  for (const r of state.rafts) {
    const list = byRaft.get(r.id);
    if (!list) continue;
    const raft = { x: r.x, y: r.y, tiles: r.tiles.map(([cx, cy]) => ({ cx, cy })) };
    list.forEach((p, i) => {
      // con un solo giocatore a bordo si siede verso il centro
      const pos = r.tiles.length >= 4 && list.length === 1 ? centerOf(r) : seatPos(raft, i);
      out.set(p.id, { x: pos.x, y: pos.y, swim: false, raft: r });
    });
  }
  return out;
}

function centerOf(r) {
  let sx = 0, sy = 0;
  for (const [cx, cy] of r.tiles) { sx += cx; sy += cy; }
  const n = r.tiles.length;
  return { x: r.x + (sx / n + 0.5) * TILE, y: r.y + (sy / n + 0.5) * TILE };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 400, y: WORLD_H / 2, init: false };
    this.flash = 0;
    this.palms = [];
    const rnd = mulberry32(7);
    for (let i = 0; i < 40; i++) this.palms.push({ x: ISLAND_X + 260 + rnd() * 900, y: rnd() * WORLD_H, s: 0.8 + rnd() * 0.5, a: rnd() * 6 });
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.w = innerWidth; this.h = innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
    // Su schermi verticali (telefono) si guarda il lato corto, così la zattera resta leggibile
    const fit = Math.max(Math.min(this.w / 1100, this.h / 700), Math.min(this.w, this.h) / 650);
    this.scale = Math.max(0.5, Math.min(1.3, fit));
  }

  // state: vista interpolata; world: scogli e rottami; alive: rottami ancora in mare
  draw(state, world, alive, meta, meId, time, dt, ui = true) {
    const ctx = this.ctx, s = this.scale, dpr = this.dpr;
    const pos = playerPositions(state);

    // Telecamera: segue me, o un compagno ancora in gioco
    let focus = pos.get(meId);
    const me = state.pl.find(p => p.id === meId);
    if (!focus || (me && me.st !== 'ok' && me.st !== 'swim')) {
      const mate = state.pl.find(p => (p.st === 'ok' || p.st === 'swim') && pos.has(p.id));
      if (mate) focus = pos.get(mate.id);
    }
    if (focus) {
      const halfH = this.h / 2 / s;
      const ty = Math.max(Math.min(focus.y, WORLD_H - halfH + 80), halfH - 80);
      const tx = focus.x + 120; // si guarda un po' avanti, verso l'isola
      if (!this.cam.init) { this.cam.x = tx; this.cam.y = ty; this.cam.init = true; }
      const k = 1 - Math.exp(-dt * 4);
      this.cam.x += (tx - this.cam.x) * k;
      this.cam.y += (ty - this.cam.y) * k;
    }
    const cx = this.cam.x, cy = this.cam.y;
    const vw = this.w / s, vh = this.h / s;
    const view = { x1: cx - vw / 2, x2: cx + vw / 2, y1: cy - vh / 2, y2: cy + vh / 2 };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.sea;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (this.w / 2 - cx * s), dpr * (this.h / 2 - cy * s));
    this.drawSea(ctx, view, time);
    this.drawIsland(ctx, view, time);
    this.drawRocks(ctx, world.rocks, view, time);
    this.drawDebris(ctx, world.debris, alive, view, time);
    this.drawRopes(ctx, state.rafts);
    for (const r of state.rafts) this.drawRaft(ctx, r, meta, time);
    for (const p of state.pl) {
      const ps = pos.get(p.id);
      if (!ps) continue;
      this.drawPlayer(ctx, p, ps, meta[p.id], p.id === meId, time, state);
    }
    for (const r of state.rafts) this.drawSails(ctx, r, meta, time);
    this.drawStorm(ctx, state.storm, view, time);

    // Interfaccia sul canvas (coordinate schermo)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawRain(ctx, state.storm, view, time, dt);
    if (ui) {
      this.drawOffscreen(ctx, state, pos, meta, meId, view);
      this.drawMinimap(ctx, state, pos, meta, meId);
    }
  }

  drawSea(ctx, v, time) {
    const cell = 120;
    ctx.strokeStyle = C.wave;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    const gx1 = Math.floor(v.x1 / cell) - 1, gx2 = Math.ceil(v.x2 / cell) + 1;
    const gy1 = Math.floor(v.y1 / cell) - 1, gy2 = Math.ceil(v.y2 / cell) + 1;
    ctx.beginPath();
    for (let gx = gx1; gx <= gx2; gx++) {
      for (let gy = gy1; gy <= gy2; gy++) {
        const h = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
        const f = h - Math.floor(h);
        const x = gx * cell + f * 80 + Math.sin(time * 0.8 + f * 6) * 8;
        const y = gy * cell + ((f * 7.3) % 1) * 80;
        const w = 14 + f * 18;
        ctx.moveTo(x - w, y);
        ctx.quadraticCurveTo(x, y - 6 - Math.sin(time * 1.6 + f * 9) * 3, x + w, y);
      }
    }
    ctx.stroke();
    // Bordi del mare (sopra e sotto): acqua profonda
    ctx.fillStyle = C.seaDeep;
    if (v.y1 < 0) ctx.fillRect(v.x1, v.y1, v.x2 - v.x1, -v.y1);
    if (v.y2 > WORLD_H) ctx.fillRect(v.x1, WORLD_H, v.x2 - v.x1, v.y2 - WORLD_H);
  }

  drawIsland(ctx, v, time) {
    if (v.x2 < ISLAND_X - 400) return;
    const g = ctx.createLinearGradient(ISLAND_X - 400, 0, ISLAND_X + 40, 0);
    g.addColorStop(0, 'rgba(79,198,201,0)');
    g.addColorStop(1, C.shallow);
    ctx.fillStyle = g;
    ctx.fillRect(ISLAND_X - 400, v.y1, 440, v.y2 - v.y1);
    // Battigia ondulata
    ctx.fillStyle = C.sandWet;
    ctx.beginPath();
    ctx.moveTo(ISLAND_X + 2000, v.y1 - 50);
    for (let y = Math.floor(v.y1 / 40) * 40 - 40; y <= v.y2 + 40; y += 40) {
      ctx.lineTo(ISLAND_X + 30 + Math.sin(y * 0.02 + time) * 10, y);
    }
    ctx.lineTo(ISLAND_X + 2000, v.y2 + 50);
    ctx.fill();
    ctx.fillStyle = C.sand;
    ctx.fillRect(ISLAND_X + 60, v.y1, 2000, v.y2 - v.y1);
    ctx.fillStyle = C.grass;
    ctx.beginPath();
    ctx.moveTo(ISLAND_X + 3000, v.y1 - 50);
    for (let y = Math.floor(v.y1 / 60) * 60 - 60; y <= v.y2 + 60; y += 60) {
      ctx.lineTo(ISLAND_X + 230 + Math.sin(y * 0.013) * 40, y);
    }
    ctx.lineTo(ISLAND_X + 3000, v.y2 + 50);
    ctx.fill();
    for (const p of this.palms) {
      if (p.y < v.y1 - 100 || p.y > v.y2 + 100 || p.x > v.x2 + 100) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.s, p.s);
      ctx.fillStyle = C.shadow;
      ctx.beginPath(); ctx.ellipse(10, 8, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.grassDark;
      for (let i = 0; i < 6; i++) {
        const a = p.a + i * Math.PI / 3 + Math.sin(time * 1.2 + i) * 0.05;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 20, Math.sin(a) * 20, 24, 8, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  drawRocks(ctx, rocks, v, time) {
    const i0 = lowerBound(rocks, v.x1 - 100);
    for (let i = i0; i < rocks.length && rocks[i].x < v.x2 + 100; i++) {
      const r = rocks[i];
      if (r.y < v.y1 - 100 || r.y > v.y2 + 100) continue;
      const n = r.shape.length;
      ctx.strokeStyle = C.foam;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r * 0.95 + 6 + Math.sin(time * 2 + i) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      const poly = (scale, ox, oy) => {
        ctx.beginPath();
        for (let k = 0; k <= n; k++) {
          const a = (k / n) * Math.PI * 2;
          const rr = r.r * r.shape[k % n] * scale;
          const x = r.x + ox + Math.cos(a) * rr, y = r.y + oy + Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      };
      ctx.fillStyle = C.rock;
      poly(1, 0, 0); ctx.fill();
      ctx.fillStyle = C.rockLight;
      poly(0.6, -r.r * 0.18, -r.r * 0.2); ctx.fill();
    }
  }

  drawDebris(ctx, debris, alive, v, time) {
    const i0 = lowerBound(debris, v.x1 - 40);
    for (let i = i0; i < debris.length && debris[i].x < v.x2 + 40; i++) {
      if (!alive[i]) continue;
      const d = debris[i];
      if (d.y < v.y1 - 40 || d.y > v.y2 + 40) continue;
      const bob = Math.sin(time * 2 + i) * 2;
      ctx.save();
      ctx.translate(d.x, d.y + bob);
      ctx.rotate(d.rot + Math.sin(time + i) * 0.08);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.ellipse(0, 3, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
      if (d.k === 'w') {
        ctx.fillStyle = C.wood;
        ctx.fillRect(-18, -8, 36, 7);
        ctx.fillRect(-15, 1, 32, 7);
        ctx.fillStyle = C.plankDark;
        ctx.fillRect(-18, -2, 36, 1.5);
      } else if (d.k === 'r') {
        ctx.strokeStyle = C.coil;
        ctx.lineWidth = 4;
        for (const rr of [12, 7]) { ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke(); }
      } else if (d.k === 'f') {
        ctx.fillStyle = C.crate;
        ctx.fillRect(-13, -13, 26, 26);
        ctx.strokeStyle = C.plankDark;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-13, -13, 26, 26);
        ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(13, 13); ctx.moveTo(13, -13); ctx.lineTo(-13, 13); ctx.stroke();
      } else {
        ctx.fillStyle = C.barrel;
        ctx.beginPath(); ctx.ellipse(0, 0, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#cfd8e3';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(11, -5); ctx.moveTo(-11, 5); ctx.lineTo(11, 5); ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawRopes(ctx, rafts) {
    const byG = new Map();
    for (const r of rafts) {
      if (!byG.has(r.g)) byG.set(r.g, []);
      byG.get(r.g).push(r);
    }
    ctx.strokeStyle = C.rope;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 5]);
    for (const list of byG.values()) {
      for (let i = 1; i < list.length; i++) {
        const a = centerOf(list[i - 1]), b = centerOf(list[i]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  drawRaft(ctx, r, meta, time) {
    const bob = Math.sin(time * 1.5 + r.id) * 1.2;
    ctx.fillStyle = 'rgba(10,50,70,0.35)';
    for (const [cx, cy] of r.tiles) ctx.fillRect(r.x + cx * TILE + 4, r.y + cy * TILE + 6, TILE, TILE);
    for (const [cx, cy, eq] of r.tiles) {
      const x = r.x + cx * TILE, y = r.y + cy * TILE + bob;
      ctx.fillStyle = C.plank;
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = C.plankLight;
      for (let k = 0; k < 3; k++) ctx.fillRect(x + 3, y + 4 + k * 15, TILE - 6, 10);
      ctx.strokeStyle = C.plankDark;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
      if (eq === 'n') {
        ctx.strokeStyle = 'rgba(240,240,230,0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 8; k < TILE; k += 8) {
          ctx.moveTo(x + k, y + 4); ctx.lineTo(x + k, y + TILE - 4);
          ctx.moveTo(x + 4, y + k); ctx.lineTo(x + TILE - 4, y + k);
        }
        ctx.stroke();
        ctx.fillStyle = '#e8574b';
        for (const [fx, fy] of [[6, 6], [TILE - 6, 6], [6, TILE - 6], [TILE - 6, TILE - 6]]) {
          ctx.beginPath(); ctx.arc(x + fx, y + fy, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (eq === 'd') {
        ctx.fillStyle = '#4a7fc1';
        ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9fd3f5';
        ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e6eef6'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 15, 0, Math.PI * 2); ctx.stroke();
      } else if (eq === 'l') {
        const bx = x + TILE + 26 + Math.sin(time * 1.3 + r.id) * 4, by = y + TILE / 2 + Math.cos(time * 1.1) * 4;
        ctx.strokeStyle = '#5a3b1c'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 10, y + TILE - 10); ctx.lineTo(x + TILE - 4, y + 8); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + TILE - 4, y + 8); ctx.quadraticCurveTo(bx, y, bx, by); ctx.stroke();
        ctx.fillStyle = '#e8574b';
        ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Bandierina del proprietario
    if (r.o && meta[r.o] && r.tiles.length) {
      const [cx, cy] = r.tiles[0];
      const x = r.x + cx * TILE + 6, y = r.y + cy * TILE + 6 + bob;
      ctx.fillStyle = meta[r.o].color;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12, y + 4); ctx.lineTo(x, y + 8); ctx.fill();
    }
  }

  drawSails(ctx, r, meta, time) {
    const color = (r.o && meta[r.o]) ? meta[r.o].color : '#ffffff';
    for (const [cx, cy, eq] of r.tiles) {
      if (eq !== 'v') continue;
      const x = r.x + (cx + 0.5) * TILE, y = r.y + (cy + 0.5) * TILE;
      const sway = Math.sin(time * 1.7 + cx + cy) * 3;
      ctx.fillStyle = C.shadow;
      ctx.beginPath(); ctx.moveTo(x + 6, y - 20); ctx.lineTo(x + 34 + sway, y + 6); ctx.lineTo(x + 6, y + 26); ctx.fill();
      ctx.fillStyle = '#f7f3e8';
      ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x + 28 + sway, y); ctx.lineTo(x, y + 20); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 18 + sway * 0.6, y + 2); ctx.lineTo(x, y + 8); ctx.fill();
      ctx.fillStyle = '#5a3b1c';
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawPlayer(ctx, p, ps, m, isMe, time, state) {
    const color = m ? m.color : '#fff';
    if (ps.swim) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      const k = (time * 1.5) % 1;
      ctx.beginPath(); ctx.arc(ps.x, ps.y, 12 + k * 14, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(ps.x, ps.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f3c9a5';
      ctx.beginPath(); ctx.arc(ps.x, ps.y - 2, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      const paddle = Math.sin(time * 6 + p.id.length) * 0.5;
      ctx.fillStyle = C.shadow;
      ctx.beginPath(); ctx.ellipse(ps.x + 3, ps.y + 5, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
      // remo
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ps.x - 14 * Math.cos(paddle), ps.y + 18 * Math.sin(paddle) - 10);
      ctx.lineTo(ps.x + 16 * Math.cos(paddle), ps.y + 10 - 18 * Math.sin(paddle));
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(ps.x, ps.y + 2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#f3c9a5';
      ctx.beginPath(); ctx.arc(ps.x, ps.y - 3, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5b3a1e';
      ctx.beginPath(); ctx.arc(ps.x, ps.y - 5, 7.5, Math.PI, Math.PI * 2); ctx.fill();
    }
    if (m) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      const label = isMe ? '▼' : m.name;
      ctx.strokeText(label, ps.x, ps.y - 18);
      ctx.fillStyle = isMe ? '#ffe680' : '#fff';
      ctx.fillText(label, ps.x, ps.y - 18);
    }
  }

  drawStorm(ctx, stormX, v, time) {
    if (v.x1 > stormX + 300) return;
    const edge = stormX + 120;
    const g = ctx.createLinearGradient(edge - 420, 0, edge, 0);
    g.addColorStop(0, C.storm + '0.62)');
    g.addColorStop(1, C.storm + '0)');
    ctx.fillStyle = g;
    ctx.fillRect(edge - 420, v.y1, 420, v.y2 - v.y1);
    if (v.x1 < edge - 420) {
      ctx.fillStyle = C.storm + '0.62)';
      ctx.fillRect(v.x1, v.y1, edge - 420 - v.x1, v.y2 - v.y1);
    }
    // Onde alte sul fronte
    ctx.strokeStyle = 'rgba(220,235,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let y = Math.floor(v.y1 / 50) * 50; y < v.y2 + 50; y += 50) {
      const x = stormX + Math.sin(y * 0.05 + time * 3) * 14;
      ctx.moveTo(x - 16, y); ctx.quadraticCurveTo(x, y - 12, x + 16, y);
    }
    ctx.stroke();
  }

  drawRain(ctx, stormX, v, time, dt) {
    const dist = v.x1 - stormX; // > 0: lo schermo è tutto fuori dalla tempesta
    let amount = dist > 600 ? 0 : Math.min(1, (600 - dist) / 900);
    if (amount <= 0) { this.flash = 0; return; }
    const n = Math.round(160 * amount);
    ctx.strokeStyle = 'rgba(200,215,240,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const h = Math.sin(i * 91.7) * 10000;
      const f = h - Math.floor(h);
      const x = ((f * this.w * 1.3 + time * 220) % (this.w * 1.3)) - this.w * 0.15;
      const y = ((i * 37.3 + time * 900 * (0.7 + f * 0.6)) % (this.h + 40)) - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16);
    }
    ctx.stroke();
    if (Math.random() < dt * 0.25 * amount) this.flash = 1;
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(235,240,255,${this.flash * 0.35})`;
      ctx.fillRect(0, 0, this.w, this.h);
      this.flash = Math.max(0, this.flash - dt * 3);
    }
  }

  // Frecce ai bordi per i compagni fuori schermo
  drawOffscreen(ctx, state, pos, meta, meId, v) {
    for (const p of state.pl) {
      if (p.id === meId) continue;
      const ps = pos.get(p.id);
      if (!ps || !meta[p.id]) continue;
      if (ps.x > v.x1 && ps.x < v.x2 && ps.y > v.y1 && ps.y < v.y2) continue;
      const sx = (ps.x - this.cam.x) * this.scale + this.w / 2;
      const sy = (ps.y - this.cam.y) * this.scale + this.h / 2;
      const m = 34;
      const x = Math.max(m, Math.min(this.w - m, sx));
      const y = Math.max(m + 70, Math.min(this.h - m - 40, sy));
      const a = Math.atan2(sy - y, sx - x);
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = meta[p.id].color;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(13, -7); ctx.lineTo(13, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(meta[p.id].name.slice(0, 1).toUpperCase(), x, y + 4);
    }
  }

  // Barra in alto: dalla partenza all'isola, con tempesta e giocatori
  drawMinimap(ctx, state, pos, meta, meId) {
    const w = Math.min(560, this.w - 32), h = 14;
    const x0 = (this.w - w) / 2, y0 = 12;
    const minX = -1500, span = ISLAND_X + 200 - minX;
    const toX = wx => x0 + Math.max(0, Math.min(1, (wx - minX) / span)) * w;
    ctx.fillStyle = 'rgba(10,40,60,0.55)';
    roundRect(ctx, x0 - 4, y0 - 4, w + 8, h + 8, 9); ctx.fill();
    ctx.fillStyle = '#2f9bc4';
    roundRect(ctx, x0, y0, w, h, 6); ctx.fill();
    ctx.fillStyle = C.sand;
    ctx.fillRect(toX(ISLAND_X), y0, x0 + w - toX(ISLAND_X), h);
    ctx.fillStyle = 'rgba(25,30,50,0.85)';
    ctx.fillRect(x0, y0, toX(state.storm) - x0, h);
    for (const p of state.pl) {
      const ps = pos.get(p.id);
      if (!ps || !meta[p.id]) continue;
      ctx.fillStyle = meta[p.id].color;
      ctx.strokeStyle = p.id === meId ? '#ffe680' : '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(toX(ps.x), y0 + h / 2, p.id === meId ? 7 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
