// Simulazione di gioco: logica pura, senza DOM né rete.
// Gira solo su chi ospita la partita; gli altri ricevono snapshot.

import {
  TILE, WORLD_H, ISLAND_X, START_X, PHYS, STORM, SURVIVAL, START_INV,
  DEBRIS_GIVES, BUILD, EQUIP,
} from './config.js';

// ---------- Numeri casuali con seme (identici su tutti i dispositivi) ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Primo indice di arr (ordinato per x) con x >= value
export function lowerBound(arr, value) {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].x < value) lo = mid + 1; else hi = mid;
  }
  return lo;
}

function makeRock(x, y, r, rnd) {
  const shape = [];
  for (let i = 0; i < 9; i++) shape.push(0.78 + rnd() * 0.3);
  return { x, y: Math.max(20, Math.min(WORLD_H - 20, y)), r, shape };
}

// Mondo generato dal seme: scogli e rottami. I client lo rigenerano identico,
// quindi in rete viaggiano solo gli ID dei rottami raccolti.
export function generateWorld(seed) {
  const rnd = mulberry32(seed);
  const clusters = [];
  for (let i = 0; i < 15; i++) {
    clusters.push({ x: 1800 + rnd() * (ISLAND_X - 2600), y: 200 + rnd() * (WORLD_H - 400) });
  }
  const rocks = [];
  for (const c of clusters) {
    const n = 6 + Math.floor(rnd() * 9);
    for (let j = 0; j < n; j++) {
      rocks.push(makeRock(c.x + (rnd() - 0.5) * 520, c.y + (rnd() - 0.5) * 520, 26 + rnd() * 46, rnd));
    }
  }
  for (let i = 0; i < 45; i++) {
    rocks.push(makeRock(1600 + rnd() * (ISLAND_X - 2200), rnd() * WORLD_H, 22 + rnd() * 40, rnd));
  }
  rocks.sort((a, b) => a.x - b.x);

  const kinds = [['w', 0.45], ['r', 0.2], ['f', 0.18], ['a', 0.17]];
  const pickKind = () => {
    let v = rnd();
    for (const [k, p] of kinds) { if ((v -= p) < 0) return k; }
    return 'w';
  };
  const hitsRock = (x, y) => {
    const i0 = lowerBound(rocks, x - 120);
    for (let i = i0; i < rocks.length && rocks[i].x < x + 120; i++) {
      const r = rocks[i];
      if (Math.hypot(r.x - x, r.y - y) < r.r + 22) return true;
    }
    return false;
  };
  const debris = [];
  for (let i = 0; i < 750; i++) {
    let x = 0, y = 0;
    for (let tries = 0; tries < 6; tries++) {
      if (rnd() < 0.3) {
        const c = clusters[Math.floor(rnd() * clusters.length)];
        x = c.x + (rnd() - 0.5) * 700;
        y = c.y + (rnd() - 0.5) * 700;
      } else {
        x = 550 + rnd() * (ISLAND_X - 900);
        y = 80 + rnd() * (WORLD_H - 160);
      }
      y = Math.max(40, Math.min(WORLD_H - 40, y));
      if (!hitsRock(x, y)) break;
    }
    debris.push({ x, y, k: pickKind(), rot: rnd() * Math.PI * 2 });
  }
  debris.sort((a, b) => a.x - b.x);
  debris.forEach((d, i) => { d.id = i; });
  return { seed, rocks, debris };
}

// ---------- Geometria delle zattere ----------
export function tileRect(raft, t) {
  return { x: raft.x + t.cx * TILE, y: raft.y + t.cy * TILE };
}

export function raftBounds(raft) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const t of raft.tiles) {
    const x = raft.x + t.cx * TILE, y = raft.y + t.cy * TILE;
    if (x < x1) x1 = x; if (y < y1) y1 = y;
    if (x + TILE > x2) x2 = x + TILE; if (y + TILE > y2) y2 = y + TILE;
  }
  return { x1, y1, x2, y2 };
}

export function raftCenter(raft) {
  let sx = 0, sy = 0;
  for (const t of raft.tiles) { sx += t.cx; sy += t.cy; }
  const n = Math.max(1, raft.tiles.length);
  return { x: raft.x + (sx / n + 0.5) * TILE, y: raft.y + (sy / n + 0.5) * TILE };
}

// Posto di un giocatore sulla zattera (indice tra i giocatori a bordo)
export function seatPos(raft, index) {
  const tiles = raft.tiles;
  if (!tiles.length) return { x: raft.x, y: raft.y };
  const t = tiles[index % tiles.length];
  return { x: raft.x + (t.cx + 0.5) * TILE, y: raft.y + (t.cy + 0.5) * TILE };
}

function distPointRect(px, py, rx, ry, w, h) {
  const dx = Math.max(rx - px, 0, px - (rx + w));
  const dy = Math.max(ry - py, 0, py - (ry + h));
  return Math.hypot(dx, dy);
}

function rectGap(a, b) {
  const dx = Math.max(a.x1 - b.x2, b.x1 - a.x2, 0);
  const dy = Math.max(a.y1 - b.y2, b.y1 - a.y2, 0);
  return Math.hypot(dx, dy);
}

export function canAfford(inv, cost) {
  for (const k in cost) if ((inv[k] || 0) < cost[k]) return false;
  return true;
}

// ---------- Simulazione ----------
export class Sim {
  constructor(seed, players) {
    this.seed = seed;
    this.world = generateWorld(seed);
    this.rnd = mulberry32((seed ^ 0x9e3779b9) >>> 0);
    this.alive = new Uint8Array(this.world.debris.length).fill(1);
    this.time = 0;
    this.stormX = STORM.startX;
    this.rafts = [];
    this.players = [];
    this.gstate = new Map();
    this.nextRaftId = 1;
    this.nextGroup = 1;
    this.events = [];
    this.removed = [];
    this.over = false;
    this.results = null;

    players.forEach((p, i) => {
      const y = WORLD_H / 2 + (i - (players.length - 1) / 2) * 220 - TILE;
      const raft = this.makeRaft(START_X, y, [[0, 0], [1, 0], [0, 1], [1, 1]]);
      raft.owner = p.id;
      this.players.push({
        id: p.id, name: p.name, color: p.color, raft: raft.id, x: 0, y: 0,
        hunger: 100, thirst: 100, health: 100, st: 'ok', ix: 0, iy: 0,
      });
    });
  }

  makeRaft(x, y, cells) {
    const r = {
      id: this.nextRaftId++, x, y, vx: 0, vy: 0, g: this.nextGroup++,
      tiles: cells.map(([cx, cy]) => ({ cx, cy, eq: '' })),
      inv: { ...START_INV }, saved: false, owner: null, prodD: 0, prodL: 0,
    };
    this.rafts.push(r);
    return r;
  }

  // ----- Accesso -----
  player(id) { return this.players.find(p => p.id === id); }
  raft(id) { return this.rafts.find(r => r.id === id); }
  isActive(r) { return r.tiles.length > 0 && !r.saved; }
  groupRafts(g) { return this.rafts.filter(r => r.g === g && this.isActive(r)); }
  gs(g) {
    let s = this.gstate.get(g);
    if (!s) { s = { hitCd: 0, stormT: 0 }; this.gstate.set(g, s); }
    return s;
  }
  groupInv(g) {
    const inv = { w: 0, r: 0, f: 0, a: 0 };
    for (const r of this.groupRafts(g)) for (const k in inv) inv[k] += r.inv[k];
    return inv;
  }
  takeFromGroup(g, cost) {
    const rafts = this.groupRafts(g);
    for (const k in cost) {
      let need = cost[k];
      for (const r of rafts) {
        const n = Math.min(need, r.inv[k]);
        r.inv[k] -= n; need -= n;
        if (!need) break;
      }
    }
  }
  emit(ev) { this.events.push(ev); }
  takeEvents() { const e = this.events; this.events = []; return e; }
  takeRemoved() { const r = this.removed; this.removed = []; return r; }

  // ----- Comandi dai giocatori -----
  setInput(pid, x, y) {
    const p = this.player(pid);
    if (!p) return;
    x = Number(x) || 0; y = Number(y) || 0;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    p.ix = x; p.iy = y;
  }

  removePlayer(pid) {
    const p = this.player(pid);
    if (!p || p.st === 'saved' || p.st === 'lost') return;
    p.st = 'left'; p.raft = null; p.ix = p.iy = 0;
    this.emit({ k: 'left', p: pid, all: true });
  }

  action(pid, type, arg) {
    if (this.over) return;
    const p = this.player(pid);
    if (!p || p.st !== 'ok') return;
    const raft = this.raft(p.raft);
    if (!raft || !this.isActive(raft)) return;

    if (type === 'link') {
      const mine = this.groupRafts(raft.g);
      let best = null, bestGap = Infinity;
      for (const other of this.rafts) {
        if (other.g === raft.g || !this.isActive(other)) continue;
        for (const m of mine) {
          const gap = rectGap(raftBounds(m), raftBounds(other));
          if (gap < bestGap) { bestGap = gap; best = other; }
        }
      }
      if (!best || bestGap > PHYS.linkDist) { this.emit({ k: 'nolink', p: pid }); return; }
      const og = best.g;
      const all = [...mine, ...this.groupRafts(og)];
      let m = 0, vx = 0, vy = 0;
      for (const r of all) { const mm = this.mass(r); m += mm; vx += r.vx * mm; vy += r.vy * mm; }
      for (const r of all) { r.g = raft.g; r.vx = vx / m; r.vy = vy / m; }
      this.gstate.delete(og);
      this.emit({ k: 'link', p: pid, all: true });
      return;
    }

    if (type === 'unlink') {
      if (this.groupRafts(raft.g).length < 2) return;
      raft.g = this.nextGroup++;
      this.emit({ k: 'unlink', p: pid, all: true });
      return;
    }

    if (type === 'build') {
      const spec = BUILD[arg];
      if (!spec) return;
      if (!canAfford(this.groupInv(raft.g), spec.cost)) { this.emit({ k: 'poor', p: pid }); return; }
      if (arg === 'p') {
        const cell = this.freeCell(raft);
        raft.tiles.push({ cx: cell[0], cy: cell[1], eq: '' });
      } else {
        const tile = this.freeTile(raft);
        if (!tile) { this.emit({ k: 'nospace', p: pid }); return; }
        tile.eq = arg;
      }
      this.takeFromGroup(raft.g, spec.cost);
      this.emit({ k: 'build', p: pid, item: arg, g: raft.g });
    }
  }

  freeCell(raft) {
    const occ = new Set(raft.tiles.map(t => t.cx + ',' + t.cy));
    let sx = 0, sy = 0;
    for (const t of raft.tiles) { sx += t.cx; sy += t.cy; }
    const mx = sx / raft.tiles.length, my = sy / raft.tiles.length;
    let best = null, bestD = Infinity;
    for (const t of raft.tiles) {
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const c = [t.cx + dx, t.cy + dy];
        if (occ.has(c[0] + ',' + c[1])) continue;
        // Preferisce allungare la zattera in orizzontale: avanza meglio tra gli scogli
        const d = (c[0] - mx) ** 2 * 0.8 + (c[1] - my) ** 2 + c[1] * 1e-3 + c[0] * 1e-4;
        if (d < bestD) { bestD = d; best = c; }
      }
    }
    return best;
  }

  freeTile(raft) {
    const c = raftCenter(raft);
    let best = null, bestD = Infinity;
    for (const t of raft.tiles) {
      if (t.eq) continue;
      const p = tileRect(raft, t);
      const d = Math.hypot(p.x + TILE / 2 - c.x, p.y + TILE / 2 - c.y);
      if (d < bestD - 1e-6) { bestD = d; best = t; }
    }
    return best;
  }

  mass(r) {
    let eq = 0;
    for (const t of r.tiles) if (t.eq) eq++;
    return PHYS.baseMass + r.tiles.length * PHYS.tileMass + eq * PHYS.equipMass;
  }

  countEq(rafts, letter) {
    let n = 0;
    for (const r of rafts) for (const t of r.tiles) if (t.eq === letter) n++;
    return n;
  }

  groupCenterX(rafts) {
    let sx = 0, n = 0;
    for (const r of rafts) for (const t of r.tiles) { sx += r.x + (t.cx + 0.5) * TILE; n++; }
    return n ? sx / n : 0;
  }

  // Rimuove una tavola; se la zattera finisce, chi era a bordo va in acqua
  removeTile(raft, idx) {
    const t = raft.tiles[idx];
    const pos = { x: raft.x + (t.cx + 0.5) * TILE, y: raft.y + (t.cy + 0.5) * TILE };
    raft.tiles.splice(idx, 1);
    if (raft.tiles.length) return;
    const others = this.groupRafts(raft.g);
    for (const p of this.players) {
      if (p.raft !== raft.id || p.st !== 'ok') continue;
      if (others.length) {
        p.raft = others[0].id;
      } else {
        p.raft = null; p.st = 'swim'; p.x = pos.x; p.y = pos.y;
        this.emit({ k: 'swim', p: p.id, all: true });
      }
    }
    this.rafts = this.rafts.filter(r => r !== raft);
  }

  // ----- Passo di simulazione -----
  step(dt) {
    if (this.over) return;
    this.time += dt;
    this.stormX += (STORM.speed + STORM.accel * this.time) * dt;

    const groups = new Map();
    for (const r of this.rafts) {
      if (!this.isActive(r)) continue;
      if (!groups.has(r.g)) groups.set(r.g, []);
      groups.get(r.g).push(r);
    }
    const raftById = new Map(this.rafts.map(r => [r.id, r]));

    this.stepSurvival(dt, raftById, groups);
    this.stepMovement(dt, groups, raftById);
    this.stepCollisions(groups);
    this.stepRocks(dt, groups);
    this.stepStorm(dt);
    this.stepPickup();
    this.stepProduction(dt);
    this.stepSwimmers(dt);
    this.stepArrival();

    if (!this.players.some(p => p.st === 'ok' || p.st === 'swim')) {
      this.over = true;
      this.results = {
        time: Math.round(this.time),
        players: this.players.map(p => ({ id: p.id, name: p.name, color: p.color, st: p.st })),
      };
      this.emit({ k: 'over', all: true });
    }
  }

  stepSurvival(dt, raftById, groups) {
    for (const p of this.players) {
      if (p.st !== 'ok' && p.st !== 'swim') continue;
      p.hunger = Math.max(0, p.hunger - (100 / SURVIVAL.hungerTime) * dt);
      p.thirst = Math.max(0, p.thirst - (100 / SURVIVAL.thirstTime) * dt);
      let inStorm;
      if (p.st === 'ok') {
        const raft = raftById.get(p.raft);
        const inv = this.groupInv(raft.g);
        if (p.hunger < SURVIVAL.eatBelow && inv.f > 0) {
          this.takeFromGroup(raft.g, { f: 1 });
          p.hunger = Math.min(100, p.hunger + SURVIVAL.foodValue);
          this.emit({ k: 'eat', p: p.id });
        }
        if (p.thirst < SURVIVAL.eatBelow && inv.a > 0) {
          this.takeFromGroup(raft.g, { a: 1 });
          p.thirst = Math.min(100, p.thirst + SURVIVAL.waterValue);
          this.emit({ k: 'drink', p: p.id });
        }
        inStorm = this.groupCenterX(groups.get(raft.g) || [raft]) < this.stormX;
      } else {
        inStorm = p.x < this.stormX;
      }
      let hurt = 0;
      if (p.hunger <= 0) hurt += SURVIVAL.starveHurt;
      if (p.thirst <= 0) hurt += SURVIVAL.starveHurt;
      if (p.st === 'ok' && inStorm) hurt += STORM.hurt;
      if (p.st === 'swim') hurt += inStorm ? SURVIVAL.swimStormHurt : SURVIVAL.swimHurt;
      if (hurt > 0) p.health -= hurt * dt;
      else p.health = Math.min(100, p.health + SURVIVAL.regen * dt);
      if (p.health <= 0) {
        p.health = 0; p.st = 'lost'; p.raft = null; p.ix = p.iy = 0;
        this.emit({ k: 'lost', p: p.id, all: true });
      }
    }
  }

  stepMovement(dt, groups, raftById) {
    for (const [g, rafts] of groups) {
      let tx = 0, ty = 0, sx = 0, sy = 0, mass = 0;
      for (const p of this.players) {
        if (p.st !== 'ok') continue;
        const r = raftById.get(p.raft);
        if (!r || r.g !== g) continue;
        tx += p.ix * PHYS.paddle; ty += p.iy * PHYS.paddle;
        sx += p.ix; sy += p.iy;
      }
      for (const r of rafts) mass += this.mass(r);
      const sails = this.countEq(rafts, 'v');
      const len = Math.hypot(sx, sy);
      if (len > 0.01 && sails) {
        const k = sails * PHYS.sail * Math.min(1, len) / len;
        tx += sx * k; ty += sy * k;
      }
      if (rafts.length > 1) { tx *= PHYS.linkBonus; ty *= PHYS.linkBonus; }
      const lead = rafts[0];
      let ax = tx / mass - PHYS.drag * lead.vx;
      const ay = ty / mass - PHYS.drag * lead.vy;
      if (this.groupCenterX(rafts) < this.stormX) ax -= STORM.push * PHYS.drag;
      const vx = lead.vx + ax * dt, vy = lead.vy + ay * dt;
      let y1 = Infinity, y2 = -Infinity, x1 = Infinity;
      for (const r of rafts) {
        r.vx = vx; r.vy = vy;
        r.x += vx * dt; r.y += vy * dt;
        const b = raftBounds(r);
        y1 = Math.min(y1, b.y1); y2 = Math.max(y2, b.y2); x1 = Math.min(x1, b.x1);
      }
      let shiftY = 0, shiftX = 0;
      if (y1 < 0) shiftY = -y1; else if (y2 > WORLD_H) shiftY = WORLD_H - y2;
      if (x1 < -3000) shiftX = -3000 - x1;
      if (shiftX || shiftY) {
        for (const r of rafts) {
          r.x += shiftX; r.y += shiftY;
          if (shiftY) r.vy = 0;
          if (shiftX) r.vx = 0;
        }
      }
    }
  }

  stepCollisions(groups) {
    const list = [...groups.values()];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j];
        let best = null;
        for (const ra of A) for (const ta of ra.tiles) {
          const ax = ra.x + ta.cx * TILE, ay = ra.y + ta.cy * TILE;
          for (const rb of B) for (const tb of rb.tiles) {
            const bx = rb.x + tb.cx * TILE, by = rb.y + tb.cy * TILE;
            const ox = Math.min(ax, bx) + TILE - Math.max(ax, bx);
            const oy = Math.min(ay, by) + TILE - Math.max(ay, by);
            if (ox <= 0 || oy <= 0) continue;
            const pen = Math.min(ox, oy);
            if (!best || pen > best.pen) {
              best = ox < oy
                ? { pen, nx: Math.sign(bx - ax) || 1, ny: 0 }
                : { pen, nx: 0, ny: Math.sign(by - ay) || 1 };
            }
          }
        }
        if (!best) continue;
        let ma = 0, mb = 0;
        for (const r of A) ma += this.mass(r);
        for (const r of B) mb += this.mass(r);
        const wa = mb / (ma + mb), wb = ma / (ma + mb);
        const push = best.pen + 0.5;
        for (const r of A) { r.x -= best.nx * push * wa; r.y -= best.ny * push * wa; }
        for (const r of B) { r.x += best.nx * push * wb; r.y += best.ny * push * wb; }
        const va = A[0].vx * best.nx + A[0].vy * best.ny;
        const vb = B[0].vx * best.nx + B[0].vy * best.ny;
        if (va > vb) {
          const v = (va * ma + vb * mb) / (ma + mb);
          for (const r of A) { r.vx += (v - va) * best.nx; r.vy += (v - va) * best.ny; }
          for (const r of B) { r.vx += (v - vb) * best.nx; r.vy += (v - vb) * best.ny; }
        }
      }
    }
  }

  stepRocks(dt, groups) {
    const rocks = this.world.rocks;
    for (const [g, rafts] of groups) {
      const s = this.gs(g);
      if (s.hitCd > 0) { s.hitCd -= dt; continue; }
      let hit = null;
      outer:
      for (const r of rafts) {
        for (let i = 0; i < r.tiles.length; i++) {
          const t = r.tiles[i];
          const tx = r.x + t.cx * TILE, ty = r.y + t.cy * TILE;
          const i0 = lowerBound(rocks, tx - 90);
          for (let k = i0; k < rocks.length && rocks[k].x < tx + TILE + 90; k++) {
            const rock = rocks[k];
            const d = distPointRect(rock.x, rock.y, tx, ty, TILE, TILE);
            const rr = rock.r * 0.85;
            if (d < rr) { hit = { raft: r, idx: i, rock, cx: tx + TILE / 2, cy: ty + TILE / 2, pen: rr - d }; break outer; }
          }
        }
      }
      if (!hit) continue;
      let nx = hit.cx - hit.rock.x, ny = hit.cy - hit.rock.y;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      for (const r of rafts) {
        r.vx = nx * PHYS.bounce; r.vy = ny * PHYS.bounce;
        r.x += nx * (hit.pen + 2); r.y += ny * (hit.pen + 2);
      }
      s.hitCd = PHYS.hitCooldown;
      this.removeTile(hit.raft, hit.idx);
      this.emit({ k: 'hit', g });
    }
  }

  stepStorm(dt) {
    const groups = new Map();
    for (const r of this.rafts) {
      if (!this.isActive(r)) continue;
      if (!groups.has(r.g)) groups.set(r.g, []);
      groups.get(r.g).push(r);
    }
    for (const [g, rafts] of groups) {
      const s = this.gs(g);
      if (this.groupCenterX(rafts) >= this.stormX) { s.stormT = 0; continue; }
      s.stormT += dt;
      if (s.stormT < STORM.tileEvery) continue;
      s.stormT = 0;
      const r = rafts[Math.floor(this.rnd() * rafts.length)];
      this.removeTile(r, Math.floor(this.rnd() * r.tiles.length));
      this.emit({ k: 'storm', g });
    }
  }

  stepPickup() {
    const debris = this.world.debris;
    const byGroup = new Map();
    for (const r of this.rafts) {
      if (!this.isActive(r)) continue;
      if (!byGroup.has(r.g)) byGroup.set(r.g, []);
      byGroup.get(r.g).push(r);
    }
    for (const [g, rafts] of byGroup) {
      const rad = EQUIP.baseRadius + this.countEq(rafts, 'n') * EQUIP.netRadius;
      for (const r of rafts) {
        const b = raftBounds(r);
        const i0 = lowerBound(debris, b.x1 - rad - 10);
        for (let i = i0; i < debris.length && debris[i].x <= b.x2 + rad + 10; i++) {
          if (!this.alive[i]) continue;
          const d = debris[i];
          if (d.y < b.y1 - rad - 10 || d.y > b.y2 + rad + 10) continue;
          let ok = false;
          for (const t of r.tiles) {
            if (distPointRect(d.x, d.y, r.x + t.cx * TILE, r.y + t.cy * TILE, TILE, TILE) <= rad + 8) { ok = true; break; }
          }
          if (!ok) continue;
          this.alive[i] = 0;
          this.removed.push(i);
          const n = DEBRIS_GIVES[d.k];
          r.inv[d.k] += n;
          this.emit({ k: 'pick', g, item: d.k, n });
        }
      }
    }
  }

  stepProduction(dt) {
    for (const r of this.rafts) {
      if (!this.isActive(r)) continue;
      const d = this.countEq([r], 'd'), l = this.countEq([r], 'l');
      r.prodD += d * dt; r.prodL += l * dt;
      while (r.prodD >= EQUIP.purifierEvery) { r.prodD -= EQUIP.purifierEvery; r.inv.a++; this.emit({ k: 'prod', g: r.g, item: 'a' }); }
      while (r.prodL >= EQUIP.rodEvery) { r.prodL -= EQUIP.rodEvery; r.inv.f++; this.emit({ k: 'prod', g: r.g, item: 'f' }); }
      if (!d) r.prodD = 0;
      if (!l) r.prodL = 0;
    }
  }

  stepSwimmers(dt) {
    for (const p of this.players) {
      if (p.st !== 'swim') continue;
      p.x += p.ix * PHYS.swimSpeed * dt;
      p.y = Math.max(10, Math.min(WORLD_H - 10, p.y + p.iy * PHYS.swimSpeed * dt));
      if (p.x < this.stormX) p.x -= STORM.push * 0.3 * dt;
      if (p.x >= ISLAND_X) {
        p.st = 'saved';
        this.emit({ k: 'saved', p: p.id, all: true });
        continue;
      }
      if (this.grabDebrisRaft(p)) continue;
      for (const r of this.rafts) {
        if (!this.isActive(r)) continue;
        let near = false;
        for (const t of r.tiles) {
          if (distPointRect(p.x, p.y, r.x + t.cx * TILE, r.y + t.cy * TILE, TILE, TILE) <= PHYS.boardDist) { near = true; break; }
        }
        if (near) {
          p.st = 'ok'; p.raft = r.id;
          this.emit({ k: 'board', p: p.id, all: true });
          break;
        }
      }
    }
  }

  // Chi nuota e afferra un rottame di legno ne fa una zattera da una tavola
  grabDebrisRaft(p) {
    const debris = this.world.debris;
    const i0 = lowerBound(debris, p.x - 30);
    for (let i = i0; i < debris.length && debris[i].x <= p.x + 30; i++) {
      const d = debris[i];
      if (!this.alive[i] || d.k !== 'w' || Math.hypot(d.x - p.x, d.y - p.y) > 26) continue;
      this.alive[i] = 0;
      this.removed.push(i);
      const raft = this.makeRaft(d.x - TILE / 2, d.y - TILE / 2, [[0, 0]]);
      raft.inv = { w: 0, r: 0, f: 0, a: 0 };
      raft.owner = p.id;
      p.st = 'ok'; p.raft = raft.id;
      this.emit({ k: 'newraft', p: p.id, all: true });
      return true;
    }
    return false;
  }

  stepArrival() {
    const groups = new Map();
    for (const r of this.rafts) {
      if (!this.isActive(r)) continue;
      if (!groups.has(r.g)) groups.set(r.g, []);
      groups.get(r.g).push(r);
    }
    for (const rafts of groups.values()) {
      if (!rafts.some(r => raftBounds(r).x2 >= ISLAND_X)) continue;
      const ids = new Set(rafts.map(r => r.id));
      for (const r of rafts) { r.saved = true; r.vx = r.vy = 0; }
      for (const p of this.players) {
        if (p.st === 'ok' && ids.has(p.raft)) {
          p.st = 'saved';
          this.emit({ k: 'saved', p: p.id, all: true });
        }
      }
    }
  }

  // ----- Stato da inviare ai client -----
  snapshot() {
    const r1 = v => Math.round(v * 10) / 10;
    return {
      time: r1(this.time),
      storm: r1(this.stormX),
      rafts: this.rafts.map(r => ({
        id: r.id, x: r1(r.x), y: r1(r.y), vx: r1(r.vx), vy: r1(r.vy), g: r.g, o: r.owner,
        tiles: r.tiles.map(t => [t.cx, t.cy, t.eq]), inv: { ...r.inv }, sv: r.saved,
      })),
      pl: this.players.map(p => ({
        id: p.id, r: p.raft, x: r1(p.x), y: r1(p.y), st: p.st,
        h: Math.round(p.health), hu: Math.round(p.hunger), th: Math.round(p.thirst),
      })),
      over: this.over,
      res: this.results,
    };
  }
}
