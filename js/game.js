'use strict';
/* Logica di gioco: stato, giocatore, armi, nemici, boss, progressione */

const ARENA = 1600;
let state = 'title';
let G = null;
const cam = { x: 0, y: 0, shake: 0, sx: 0, sy: 0 };

function xpFor(l) { return Math.round(5 + l * 3.2 + l * l * 0.55); }

function newGame() {
  return {
    t: 0, kills: 0, score: 0, level: 1, xp: 0, xpNext: xpFor(1), pending: 0, timeScale: 1, slowT: 0, dyingT: 0,
    p: { x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, r: 13, hp: 100, maxHp: 100, ang: 0, inv: 0, dashT: 0, dashCd: 0, dx: 0, dy: 0, trail: [], ghosts: [], alive: true, target: null },
    s: { dmgMult: 1, cdMult: 1, proj: 0, area: 1, moveSpeed: 270, regen: 0, magnet: 110, crit: 0.05, dashCd: 1.4, dashWave: 0, armor: 1, nova: 0, chain: 0 },
    weapons: [{ id: 'blaster', lvl: 1, cd: 0 }], passives: {}, buildVer: 1,
    enemies: [], bullets: [], ebullets: [], missiles: [], discs: [], beams: [], gems: [], items: [], spawns: [], timers: [],
    parts: [], rings: [], bolts: [], texts: [], shards: [], lights: [], waves: [],
    drones: [], orbA: 0, orbN: 0, orbR: 80, droneA: 0,
    spawnAcc: 0, nextEvent: 26, eventIdx: 0, nextBoss: 150, bossCount: 0, boss: null,
    comboT: 0, combo: 0, sector: 0, secFrom: 0, secT: 1, aberr: 0, hurtFx: 0, flash: 0
  };
}

/* ---------------- effetti ---------------- */
function fxTarget() { return G || attract; }
function burst(x, y, color, n, speed, life, w) {
  const F = fxTarget();
  if (F.parts.length > 1600) n = Math.min(n, 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = speed * (0.25 + Math.random() * 0.9);
    F.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * rand(0.5, 1), max: life, color, w: w || 2, drag: 2.6 });
  }
}
function ring(x, y, color, max, life, w) { fxTarget().rings.push({ x, y, max, life, t: 0, color, w: w || 3 }); }
function light(x, y, r, color, life) { const F = fxTarget(); if (F.lights.length < 70) F.lights.push({ x, y, r, color, life, max: life }); }
function wave(x, y, amp, life, speed) { const F = fxTarget(); F.waves.push({ x, y, amp, life, t: 0, speed }); if (F.waves.length > 8) F.waves.shift(); }
function shake(a) { cam.shake = Math.min(28, cam.shake + a * (REDUCED ? 0.3 : 1)); }
function aberr(a) { if (G) G.aberr = Math.min(0.02, G.aberr + a); }
function floatText(x, y, txt, color, size) { if (G && G.texts.length < 90) G.texts.push({ x, y, txt, color, size: size || 14, life: 0.7, vy: -70 }); }
function shatter(e) {
  const F = fxTarget(); if (F.shards.length > 800) return;
  const n = e.boss ? 20 : Math.max(3, e.sides), r = e.r;
  for (let i = 0; i < n; i++) {
    const a0 = e.rot + i * TAU / n, a1 = e.rot + (i + 1) * TAU / n, out = (a0 + a1) / 2;
    const sp = rand(90, 280) * (e.boss ? 2.4 : 1);
    F.shards.push({ x: e.x + Math.cos(out) * r * 0.9, y: e.y + Math.sin(out) * r * 0.9, vx: Math.cos(out) * sp + e.vx * 0.3, vy: Math.sin(out) * sp + e.vy * 0.3,
      ang: out + Math.PI / 2, spin: rand(-12, 12), len: 2 * r * Math.sin(Math.PI / n), life: rand(0.5, 0.95) * (e.boss ? 2 : 1), max: e.boss ? 1.9 : 0.95, color: e.color });
  }
}
function jagged(x0, y0, x1, y1) {
  const pts = [x0, y0], n = 7, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  for (let i = 1; i < n; i++) { const t = i / n, o = rand(-16, 16) * Math.sin(t * Math.PI); pts.push(x0 + dx * t + nx * o, y0 + dy * t + ny * o); }
  pts.push(x1, y1); return pts;
}

/* ---------------- nemici ---------------- */
function hpScale(t) { return 1 + t / 95 + Math.pow(t / 260, 2); }
function spawnEnemy(type, x, y) {
  const d = ETYPES[type], boss = !!d.boss;
  const sc = boss ? (1 + 0.7 * G.bossCount) * (1 + G.t / 600) : hpScale(G.t);
  const e = { type, x, y, vx: 0, vy: 0, r: d.r, sides: d.sides, color: d.color, speed: d.speed * (boss ? 1 : 1 + Math.min(0.35, G.t / 900)),
    hp: d.hp * sc, maxHp: d.hp * sc, dmg: d.dmg * (1 + G.t / 500), xp: d.xp, score: d.score, boss,
    rot: Math.random() * TAU, spin: rand(-2, 2), flash: 0, shieldFlash: 0, t: 0, st: 0, timer: rand(1, 3), t2: 3, t3: 6, spiral: 0,
    orbCd: 0, dead: false, seed: Math.random() * 100, face: Math.random() * TAU, alpha: 1, ghost: false, elite: false, follow: false };
  if (!boss && !['hseg', 'mini', 'swarm', 'viper'].includes(type) && G.t > 70 && Math.random() < Math.min(0.07, 0.025 + G.t / 8000)) {
    e.elite = true; e.hp *= 4; e.maxHp *= 4; e.r *= 1.35; e.dmg *= 1.3; e.xp *= 5; e.score *= 5;
  }
  if (type === 'sniper') e.timer = rand(2, 3.5);
  if (type === 'nest') e.timer = 2;
  if (boss) { G.boss = e; e.spin = 0.6; e.timer = 1; showBossBar(d.name); }
  G.enemies.push(e);
  return e;
}
function spawnSnake(x, y, len) {
  let prev = spawnEnemy('viper', x, y);
  for (let i = 1; i < len; i++) {
    const s = spawnEnemy('viper', x, y + i * 14);
    s.leader = prev; s.r = Math.max(7, 11 - i * 0.35); prev = s;
  }
}
function spawnIdra(x, y) {
  const head = spawnEnemy('idra', x, y);
  head.segs = [];
  let prev = head;
  for (let i = 0; i < 16; i++) {
    const s = spawnEnemy('hseg', x, y + (i + 1) * 20);
    s.owner = head; s.leader = prev; s.r = 26 - i * 0.75; s.idx = i; s.dmg = head.dmg * 0.7;
    head.segs.push(s); prev = s;
  }
}
function edgePoint() {
  const a = Math.random() * TAU, dist = Math.max(W, H) / ZOOM * 0.55 + rand(40, 160);
  return { x: clamp(G.p.x + Math.cos(a) * dist, -ARENA + 40, ARENA - 40), y: clamp(G.p.y + Math.sin(a) * dist, -ARENA + 40, ARENA - 40) };
}
function queueSpawn(type, x, y, extra) {
  if (x === undefined) { const c = edgePoint(); x = c.x; y = c.y; }
  const big = !!ETYPES[type].boss, tt = big ? 2.4 : 0.75;
  G.spawns.push({ type, x, y, extra, t: tt, max: tt });
}
function pickType(t) {
  const pool = [['drone', 10]];
  if (t > 15) pool.push(['swarm', 2.2 + t / 120]);
  if (t > 25) pool.push(['dart', 4 + t / 60]);
  if (t > 40) pool.push(['viper', 1.2 + t / 200]);
  if (t > 50) pool.push(['splitter', 3 + t / 90]);
  if (t > 60) pool.push(['bomber', 2.4 + t / 120]);
  if (t > 80) pool.push(['turret', 2.2 + t / 120]);
  if (t > 100) pool.push(['phantom', 2.2 + t / 150]);
  if (t > 110) pool.push(['brute', 1.2 + t / 160]);
  if (t > 125) pool.push(['shielder', 1.8 + t / 160]);
  if (t > 145) pool.push(['sniper', 1.6 + t / 180]);
  if (t > 200) pool.push(['nest', 0.5]);
  let tot = 0; for (const p of pool) tot += p[1];
  let r = Math.random() * tot; for (const p of pool) { r -= p[1]; if (r <= 0) return p[0]; }
  return 'drone';
}
function spawnGroup(type) {
  if (type === 'swarm') { const c = edgePoint(); const n = randi(6, 9); for (let i = 0; i < n; i++) queueSpawn('swarm', c.x + rand(-45, 45), c.y + rand(-45, 45)); }
  else if (type === 'viper') { const c = edgePoint(); queueSpawn('viper', c.x, c.y, randi(7, 11)); }
  else if (type === 'nest') { if (G.enemies.filter(e => e.type === 'nest').length < 3) queueSpawn('nest'); else queueSpawn('drone'); }
  else queueSpawn(type);
}
function director(dt) {
  const t = G.t;
  const rate = Math.min(11, 0.9 + t * 0.03 + Math.pow(t / 60, 1.6) * 0.55) * (G.boss ? 0.35 : 1);
  G.spawnAcc += rate * dt;
  while (G.spawnAcc >= 1) { G.spawnAcc -= 1; if (G.enemies.length + G.spawns.length < 340) spawnGroup(pickType(t)); }
  if (t >= G.nextEvent) {
    G.nextEvent += 26;
    const kind = ['ring', 'swarm', t > 90 ? 'bombers' : 'ring', t > 60 ? 'snakes' : 'swarm'][G.eventIdx++ % 4];
    const p = G.p;
    if (kind === 'ring' || kind === 'bombers') {
      const n = Math.min(26, 10 + Math.floor(t / 12)), rad = 430, type = kind === 'bombers' ? 'bomber' : (t > 140 && Math.random() < 0.5 ? 'dart' : 'drone');
      for (let i = 0; i < n; i++) { const a = i / n * TAU; queueSpawn(type, clamp(p.x + Math.cos(a) * rad, -ARENA + 30, ARENA - 30), clamp(p.y + Math.sin(a) * rad, -ARENA + 30, ARENA - 30)); }
    } else if (kind === 'swarm') { for (let i = 0; i < 3 + Math.floor(t / 80); i++) spawnGroup('swarm'); }
    else { for (let i = 0; i < 3; i++) spawnGroup('viper'); }
  }
  if (t >= G.nextBoss && !G.boss) {
    G.nextBoss += 170;
    const type = BOSS_ORDER[G.bossCount % BOSS_ORDER.length], a = Math.random() * TAU;
    queueSpawn(type, clamp(G.p.x + Math.cos(a) * 400, -ARENA + 140, ARENA - 140), clamp(G.p.y + Math.sin(a) * 400, -ARENA + 140, ARENA - 140));
    banner('ALLERTA · ' + ETYPES[type].name); Sound.sfx('warn');
  }
}
function eShoot(e, a, sp, color, r, home) {
  if (G.ebullets.length < 520) G.ebullets.push({ x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: r || 6, life: home ? 5 : 7, color, home: !!home, sp });
}
function mass(e) { return e.boss || e.type === 'hseg' || e.type === 'nest' ? 25 : e.type === 'brute' || e.elite ? 4 : 1; }

function updateEnemies(dt) {
  const p = G.p, E = G.enemies;
  for (const e of E) {
    if (e.dead) continue;
    e.t += dt; e.flash -= dt; e.shieldFlash -= dt; e.orbCd -= dt; e.rot += e.spin * dt;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) + 0.001, ux = dx / d, uy = dy / d;
    let tx = ux * e.speed, ty = uy * e.speed, steer = 4;
    e.follow = false;
    switch (e.type) {
      case 'swarm': { const a = Math.atan2(dy, dx) + Math.sin(e.t * 4 + e.seed) * 0.6; tx = Math.cos(a) * e.speed; ty = Math.sin(a) * e.speed; steer = 3; break; }
      case 'dart':
        if (e.st === 0) { tx *= 0.6; ty *= 0.6; e.timer -= dt; if (e.timer <= 0 && d < 560) { e.st = 1; e.timer = 0.55; e.dx = ux; e.dy = uy; } }
        else if (e.st === 1) { tx = ty = 0; steer = 8; e.timer -= dt; e.rot += dt * 20; if (e.timer <= 0) { e.st = 2; e.timer = 0.45; e.vx = e.dx * 640; e.vy = e.dy * 640; } }
        else { tx = e.dx * 640; ty = e.dy * 640; steer = 0; e.timer -= dt; if (Math.random() < 0.6) G.parts.push({ x: e.x, y: e.y, vx: -e.dx * 60, vy: -e.dy * 60, life: 0.3, max: 0.3, color: e.color, w: 2, drag: 3 }); if (e.timer <= 0) { e.st = 0; e.timer = rand(1.8, 3); } }
        break;
      case 'viper': case 'hseg': {
        const L = e.leader;
        if (L && !L.dead) {
          const lx = L.x - e.x, ly = L.y - e.y, ld = Math.hypot(lx, ly) + 0.001, sp = (e.r + L.r) * 0.78;
          if (ld > sp) { e.x += lx / ld * (ld - sp); e.y += ly / ld * (ld - sp); }
          e.face = Math.atan2(ly, lx); e.vx = e.vy = 0; e.follow = true;
        } else if (e.type === 'viper') {
          e.leader = null;
          const a = Math.atan2(dy, dx) + Math.sin(e.t * 3 + e.seed) * 0.7;
          tx = Math.cos(a) * e.speed; ty = Math.sin(a) * e.speed;
          e.face = Math.atan2(e.vy, e.vx);
        } else { killEnemy(e, true); continue; }
        break;
      }
      case 'bomber':
        if (e.st === 0) { if (d < 125) { e.st = 1; e.timer = 0.85; } }
        else {
          tx *= 0.25; ty *= 0.25; e.timer -= dt; Sound.sfx('fuse');
          if (e.timer <= 0) { e.dead = true; G.kills++; G.score += e.score; shatter(e); dropGem(e.x, e.y, e.xp); explode(e.x, e.y, 115, 45 * hpScale(G.t) * 0.5, 26, COL.ember, false); continue; }
        }
        break;
      case 'turret':
        if (d < 280) { tx = -ux * e.speed; ty = -uy * e.speed; } else if (d < 380) { tx = -uy * e.speed * 0.7; ty = ux * e.speed * 0.7; }
        e.face = Math.atan2(dy, dx);
        e.timer -= dt;
        if (e.timer <= 0 && d < 700) {
          e.timer = 2.3; const a = e.face;
          if (G.t > 160) { eShoot(e, a - 0.2, 250, COL.orange); eShoot(e, a + 0.2, 250, COL.orange); }
          eShoot(e, a, 260, COL.orange); burst(e.x + ux * e.r, e.y + uy * e.r, COL.orange, 5, 120, 0.25); light(e.x, e.y, 50, COL.orange, 0.12);
        }
        break;
      case 'phantom':
        e.timer -= dt;
        if (e.st === 0) { e.alpha = Math.min(1, e.alpha + dt * 4); if (e.timer <= 0) { e.st = 1; e.timer = 0.35; } }
        else if (e.st === 1) {
          e.alpha = Math.max(0.08, e.timer / 0.35); tx *= 0.3; ty *= 0.3;
          if (e.timer <= 0) {
            burst(e.x, e.y, e.color, 12, 240, 0.4);
            const a = rand(0, TAU), r = rand(150, 230);
            e.x = clamp(p.x + Math.cos(a) * r, -ARENA + 20, ARENA - 20); e.y = clamp(p.y + Math.sin(a) * r, -ARENA + 20, ARENA - 20);
            e.vx = e.vy = 0; e.st = 3; e.timer = 0.4; Sound.sfx('blink'); ring(e.x, e.y, e.color, 70, 0.4, 2);
          }
        } else { e.alpha = 0.08 + (1 - e.timer / 0.4) * 0.92; tx = ty = 0; if (e.timer <= 0) { e.st = 0; e.timer = rand(2.2, 3.2); } }
        e.ghost = e.alpha < 0.6;
        break;
      case 'shielder': e.face += angDiff(e.face, Math.atan2(dy, dx)) * Math.min(1, dt * 3); break;
      case 'sniper':
        if (e.st === 0) {
          if (d < 460) { tx = -ux * e.speed; ty = -uy * e.speed; } else if (d < 600) { tx = -uy * e.speed * 0.6; ty = ux * e.speed * 0.6; }
          e.face = Math.atan2(dy, dx); e.timer -= dt;
          if (e.timer <= 0 && d < 900) { e.st = 1; e.timer = 1.15; Sound.sfx('charge'); }
        } else {
          tx = ty = 0; steer = 6; e.timer -= dt;
          if (e.timer > 0.3) e.face += angDiff(e.face, Math.atan2(dy, dx)) * Math.min(1, dt * 10);
          if (e.timer <= 0) {
            e.st = 0; e.timer = rand(3, 4.2);
            eShoot(e, e.face, 950, COL.acid, 5); Sound.sfx('snipe');
            burst(e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, COL.acid, 10, 320, 0.3); light(e.x, e.y, 90, COL.acid, 0.15);
          }
        }
        break;
      case 'nest':
        e.timer -= dt;
        if (e.timer <= 0) {
          e.timer = 4.6;
          if (G.enemies.length < 330) {
            for (let k = 0; k < 5; k++) { const a = rand(0, TAU); const s = spawnEnemy('swarm', e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r); s.vx = Math.cos(a) * 260; s.vy = Math.sin(a) * 260; }
            ring(e.x, e.y, e.color, e.r * 2.6, 0.5, 3); Sound.sfx('spawn');
          }
        }
        break;
      case 'prisma': {
        tx *= d > 260 ? 1 : 0.2; ty *= d > 260 ? 1 : 0.2;
        const enr = e.hp < e.maxHp * 0.5;
        e.timer -= dt; e.st += dt;
        if (e.st % 4.6 < 2.6 && e.timer <= 0) {
          e.timer = enr ? 0.075 : 0.1; e.spiral += enr ? 0.27 : 0.22;
          const arms = enr ? 3 : 2;
          for (let k = 0; k < arms; k++) eShoot(e, e.spiral + k * TAU / arms, enr ? 230 : 200, k % 2 ? COL.magenta : COL.violet, 7);
        }
        e.t2 -= dt;
        if (e.t2 <= 0) {
          e.t2 = enr ? 2.6 : 3.6; const n = enr ? 28 : 20, off = Math.random();
          for (let k = 0; k < n; k++) eShoot(e, off + k * TAU / n, 170, COL.cyan, 8);
          ring(e.x, e.y, COL.violet, 170, 0.5, 4); gridImpulse(e.x, e.y, 700, 260); wave(e.x, e.y, 0.35, 0.6, 500);
        }
        e.t3 -= dt;
        if (e.t3 <= 0) { e.t3 = 7.5; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; queueSpawn('drone', clamp(e.x + Math.cos(a) * 130, -ARENA + 30, ARENA - 30), clamp(e.y + Math.sin(a) * 130, -ARENA + 30, ARENA - 30)); } }
        e.spin = enr ? 1.4 : 0.6;
        break;
      }
      case 'idra': {
        const enr = e.hp < e.maxHp * 0.5;
        e.speed = enr ? 205 : 150;
        const a = Math.atan2(dy, dx) + Math.sin(e.t * 1.6) * 0.8;
        tx = Math.cos(a) * e.speed; ty = Math.sin(a) * e.speed; steer = 2;
        e.face = Math.atan2(e.vy, e.vx);
        e.timer -= dt;
        if (e.timer <= 0) {
          e.timer = enr ? 1.5 : 2.2; const n = enr ? 11 : 7, base = Math.atan2(dy, dx);
          for (let k = 0; k < n; k++) eShoot(e, base + (k - (n - 1) / 2) * 0.16, 260, COL.pink, 7);
          light(e.x, e.y, 120, COL.pink, 0.2);
        }
        e.t2 -= dt;
        if (e.t2 <= 0) {
          e.t2 = enr ? 4.5 : 6;
          e.segs.forEach((s, i) => G.timers.push({ t: i * 0.05, fn: () => {
            if (s.dead) return; const sa = s.face + Math.PI / 2;
            eShoot(s, sa, 180, COL.magenta, 6); eShoot(s, sa + Math.PI, 180, COL.magenta, 6); light(s.x, s.y, 50, COL.magenta, 0.1);
          } }));
        }
        break;
      }
      case 'nucleo': {
        if (d < 260) { tx = -tx; ty = -ty; } else if (d < 400) { tx = -uy * e.speed; ty = ux * e.speed; }
        e.face = Math.atan2(dy, dx);
        const enr = e.hp < e.maxHp * 0.5;
        e.timer -= dt;
        if (e.st === 0) {
          if (e.timer <= 0) {
            const n = enr ? 4 : 2 + (G.bossCount >= 3 ? 1 : 0), base = e.face + Math.PI / n;
            e.beams = []; for (let k = 0; k < n; k++) e.beams.push(base + k * TAU / n);
            e.warm = 1.1; e.st = 1; e.timer = 6.5; e.bdir = -(e.bdir || 1); Sound.sfx('charge');
          }
        } else if (e.st === 1) {
          if (e.warm > 0) { e.warm -= dt; if (e.warm <= 0) { Sound.sfx('laser'); shake(5); aberr(0.006); } }
          else {
            const spd = (enr ? 0.75 : 0.55) * e.bdir;
            for (let k = 0; k < e.beams.length; k++) {
              e.beams[k] += spd * dt;
              const b = e.beams[k], x1 = e.x + Math.cos(b) * 1500, y1 = e.y + Math.sin(b) * 1500;
              if (Math.random() < 0.5) { const tt = Math.random(); G.parts.push({ x: lerp(e.x, x1, tt), y: lerp(e.y, y1, tt), vx: rand(-80, 80), vy: rand(-80, 80), life: 0.3, max: 0.3, color: COL.gold, w: 2, drag: 3 }); }
              if (p.alive && p.inv <= 0 && distToSeg(p.x, p.y, e.x, e.y, x1, y1) < 11 + p.r * 0.6) hurt(22, e.x, e.y);
            }
          }
          if (e.timer <= 0) { e.beams = null; e.st = 2; e.timer = 3.6; e.t3 = 0; }
        } else {
          e.t3 -= dt;
          if (e.t3 <= 0) { e.t3 = enr ? 0.3 : 0.45; eShoot(e, e.face + rand(-0.8, 0.8), 170, COL.gold, 9, true); light(e.x, e.y, 110, COL.gold, 0.12); }
          if (e.timer <= 0) { e.st = 0; e.timer = 1.2; }
        }
        e.spin = enr ? 1.1 : 0.5;
        break;
      }
    }
    if (!e.follow) { const k = Math.min(1, dt * steer); e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k; }
  }
  // separazione fra nemici (i segmenti di una stessa catena si ignorano)
  for (let i = 0; i < E.length; i++) {
    const a = E[i]; if (a.dead) continue;
    for (let j = i + 1; j < E.length; j++) {
      const b = E[j]; if (b.dead) continue;
      const dx = b.x - a.x, rr = a.r + b.r; if (dx > rr || dx < -rr) continue;
      const dy = b.y - a.y; if (dy > rr || dy < -rr) continue;
      if (a.leader === b || b.leader === a || (a.owner && (a.owner === b || a.owner === b.owner)) || b.owner === a) continue;
      const d2 = dx * dx + dy * dy; if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2), o = rr - d, nx = dx / d, ny = dy / d, ma = mass(a), mb = mass(b), wa = mb / (ma + mb), wb = ma / (ma + mb);
      a.x -= nx * o * wa; a.y -= ny * o * wa; b.x += nx * o * wb; b.y += ny * o * wb;
    }
  }
  for (const e of E) {
    if (e.dead) continue;
    if (!e.follow) { e.x += e.vx * dt; e.y += e.vy * dt; }
    e.x = clamp(e.x, -ARENA + e.r, ARENA - e.r); e.y = clamp(e.y, -ARENA + e.r, ARENA - e.r);
    if (p.alive && !e.ghost && e.dmg > 0) {
      const dx = p.x - e.x, dy = p.y - e.y, rr = p.r + e.r;
      if (dx * dx + dy * dy < rr * rr) {
        if (p.inv <= 0) hurt(e.dmg, e.x, e.y);
        if (mass(e) === 1 && !e.follow) { const d = Math.hypot(dx, dy) + 0.01; e.vx -= dx / d * 260; e.vy -= dy / d * 260; }
      }
    }
  }
}

function dmgRoll(base) { const crit = Math.random() < G.s.crit; return [base * G.s.dmgMult * rand(0.9, 1.1) * (crit ? 2.2 : 1), crit]; }
function hitEnemy(e, dmg, crit, kx, ky) {
  if (e.dead || e.ghost) return false;
  if (e.type === 'hseg') {
    e.flash = 0.06;
    if (e.owner && !e.owner.dead) { floatText(e.x + rand(-6, 6), e.y - e.r, Math.round(dmg * 0.35), '#ffd6f4', 12); return hitEnemy(e.owner, dmg * 0.35, false, 0, 0, true); }
    return false;
  }
  e.hp -= dmg; e.flash = 0.07;
  if (!e.follow) { const k = mass(e) > 1 ? 0.12 : 1; e.vx += (kx || 0) * k; e.vy += (ky || 0) * k; }
  if (arguments.length < 6) floatText(e.x + rand(-6, 6), e.y - e.r, Math.round(dmg) + (crit ? '!' : ''), crit ? COL.gold : '#ffffff', crit ? 18 : 13);
  if (e.hp <= 0) killEnemy(e); else Sound.sfx('hit');
  return true;
}
function killEnemy(e, silent) {
  if (e.dead) return;
  e.dead = true;
  shatter(e);
  if (silent) {
    burst(e.x, e.y, e.color, 14, 380, 0.6); ring(e.x, e.y, e.color, e.r * 3, 0.4, 3); light(e.x, e.y, e.r * 5, e.color, 0.25);
    gridImpulse(e.x, e.y, 400, 160); Sound.sfx('kill'); return;
  }
  G.kills++; G.score += e.score;
  const big = e.boss;
  burst(e.x, e.y, e.color, big ? 170 : 10 + e.r, big ? 950 : 320 + e.r * 6, big ? 1.6 : 0.6, big ? 3 : 2);
  burst(e.x, e.y, '#ffffff', big ? 40 : 4, big ? 600 : 200, 0.35);
  ring(e.x, e.y, e.color, big ? 560 : e.r * 4 + 30, big ? 1.1 : 0.4, big ? 7 : 2.5);
  light(e.x, e.y, big ? 700 : e.r * 6 + 50, e.color, big ? 0.8 : 0.25);
  if (big) wave(e.x, e.y, 1.3, 1.4, 900); else if (e.r >= 20 || e.elite) wave(e.x, e.y, 0.4, 0.5, 650);
  gridImpulse(e.x, e.y, big ? 2600 : 220 + e.r * 18, big ? 650 : 120 + e.r * 3);
  shake(big ? 26 : e.r > 20 ? 5 : 1.5);
  Sound.sfx(big ? 'big' : 'kill');
  if (big) { for (let i = 0; i < 14; i++) dropGem(e.x, e.y, Math.ceil(e.xp / 14)); }
  else if (e.elite) { dropGem(e.x, e.y, e.xp); dropItem(e.x, e.y, Math.random() < 0.5 ? 'heal' : 'magnet'); }
  else {
    dropGem(e.x, e.y, e.xp);
    const r = Math.random();
    if (r < 0.006) dropItem(e.x, e.y, 'magnet'); else if (r < 0.018) dropItem(e.x, e.y, 'heal');
  }
  if (e.type === 'splitter') for (let i = 0; i < 3; i++) { const m = spawnEnemy('mini', e.x + rand(-8, 8), e.y + rand(-8, 8)); const a = i / 3 * TAU; m.vx = Math.cos(a) * 300; m.vy = Math.sin(a) * 300; }
  if (e.type === 'bomber') { const x = e.x, y = e.y; G.timers.push({ t: 0.08, fn: () => explode(x, y, 100, 60, 0, COL.ember, true) }); }
  if (big) bossDefeated(e);
}
function bossDefeated(e) {
  const p = G.p;
  G.boss = null; hideBossBar();
  G.timeScale = 0.2; G.slowT = 1.4; G.flash = 1; aberr(0.02);
  p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
  for (const b of G.ebullets) burst(b.x, b.y, b.color, 2, 120, 0.3);
  G.ebullets.length = 0;
  if (e.segs) e.segs.forEach((s, i) => G.timers.push({ t: i * 0.07, fn: () => { if (!s.dead) killEnemy(s, true); } }));
  banner(ETYPES[e.type].name + ' DISTRUTTO');
  G.bossCount++;
  G.timers.push({ t: 1.5, fn: () => {
    G.secFrom = G.sector; G.sector = (G.sector + 1) % SECTORS.length; G.secT = 0;
    Sound.key = SECTORS[G.sector].key; Sound.sfx('sector'); banner(SECTORS[G.sector].name);
    wave(G.p.x, G.p.y, 0.9, 1.6, 1200);
  } });
}
function explode(x, y, R, enemyDmg, playerDmg, color, fromPlayer) {
  const k = clamp(R / 100, 0.5, 1.6);
  ring(x, y, color, R, 0.45, 5 * k); ring(x, y, '#ffffff', R * 0.6, 0.3, 3);
  burst(x, y, color, Math.round(30 * k), 560 * k, 0.65, 3); burst(x, y, COL.gold, Math.round(14 * k), 320 * k, 0.45);
  light(x, y, R * 2.4, color, 0.35); wave(x, y, 0.45 * k, 0.55, R * 2.6);
  gridImpulse(x, y, 1300 * k, R * 2); shake(6 * k); Sound.sfx('boom');
  for (const o of G.enemies) {
    if (o.dead || o.ghost) continue;
    const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
    if (d < R + o.r) {
      const [dmg, crit] = fromPlayer ? dmgRoll(enemyDmg) : [enemyDmg, false];
      hitEnemy(o, dmg, crit, dx / (d + 0.1) * 320, dy / (d + 0.1) * 320);
    }
  }
  const p = G.p;
  if (playerDmg > 0 && p.alive && p.inv <= 0 && Math.hypot(p.x - x, p.y - y) < R + p.r) hurt(playerDmg, x, y);
}
function dropGem(x, y, v) {
  if (G.gems.length > 400) { const g = G.gems[(Math.random() * G.gems.length) | 0]; g.v += v; return; }
  const a = Math.random() * TAU, s = rand(40, 180);
  G.gems.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, v, t: Math.random() * 6, pull: false });
}
function dropItem(x, y, kind) { G.items.push({ x, y, kind, t: 0 }); }

/* ---------------- giocatore ---------------- */
const keys = new Set();
const moveVec = { x: 0, y: 0 };
const joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };

function hurt(dmg, sx, sy) {
  const p = G.p;
  dmg *= G.s.armor;
  p.hp -= dmg; p.inv = 0.7; G.hurtFx = 1; shake(10); aberr(0.012);
  const d = Math.hypot(p.x - sx, p.y - sy) + 0.01; p.kx += (p.x - sx) / d * 420; p.ky += (p.y - sy) / d * 420;
  burst(p.x, p.y, COL.red, 18, 380, 0.5); ring(p.x, p.y, COL.red, 90, 0.35, 3); light(p.x, p.y, 160, COL.red, 0.3);
  gridImpulse(p.x, p.y, 500, 200); wave(p.x, p.y, 0.35, 0.45, 600);
  floatText(p.x, p.y - 24, '-' + Math.round(dmg), COL.red, 16);
  Sound.sfx('hurt');
  G.timeScale = 0.35; G.slowT = 0.12;
  if (p.hp <= 0) die();
}
function die() {
  const p = G.p; p.hp = 0; p.alive = false;
  burst(p.x, p.y, COL.cyan, 150, 850, 1.4, 3); burst(p.x, p.y, '#ffffff', 60, 520, 0.8);
  ring(p.x, p.y, COL.cyan, 650, 1.2, 7); ring(p.x, p.y, COL.magenta, 420, 0.9, 4);
  light(p.x, p.y, 800, COL.cyan, 1.2); wave(p.x, p.y, 1.4, 1.6, 900);
  gridImpulse(p.x, p.y, 3200, 750); shake(28); aberr(0.02); Sound.sfx('big');
  G.timeScale = 0.3; G.slowT = 99; G.dyingT = 1.7;
  state = 'dying';
}
function tryDash() {
  if (state !== 'play') return;
  const p = G.p; if (p.dashCd > 0 || p.dashT > 0 || !p.alive) return;
  let mx = moveVec.x, my = moveVec.y;
  if (Math.hypot(mx, my) < 0.2) { mx = Math.cos(p.ang); my = Math.sin(p.ang); }
  const l = Math.hypot(mx, my); p.dx = mx / l; p.dy = my / l;
  p.dashT = 0.17; p.dashCd = G.s.dashCd; p.inv = Math.max(p.inv, 0.25);
  Sound.sfx('dash'); gridImpulse(p.x, p.y, 380, 160); shake(3); wave(p.x, p.y, 0.25, 0.35, 500);
}
function readMove() {
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (joy.active) { const jx = (joy.x - joy.ox) / 55, jy = (joy.y - joy.oy) / 55, l = Math.hypot(jx, jy); if (l > 0.12) { x = jx / Math.max(1, l); y = jy / Math.max(1, l); } }
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  moveVec.x = x; moveVec.y = y;
}
function nearestEnemy(x, y, maxD, exclude) {
  let best = null, bd = maxD * maxD;
  for (const e of G.enemies) {
    if (e.dead || e.ghost || (exclude && exclude.includes(e))) continue;
    const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function nearestN(x, y, maxD, n) {
  const out = [];
  for (const e of G.enemies) { if (e.dead || e.ghost) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < maxD) out.push([d, e]); }
  out.sort((a, b) => a[0] - b[0]);
  return out.slice(0, n).map(o => o[1]);
}
function updatePlayer(dt) {
  const p = G.p, s = G.s;
  readMove();
  p.inv -= dt; p.dashCd -= dt;
  if (p.dashT > 0) {
    p.dashT -= dt; p.vx = p.dx * 1150; p.vy = p.dy * 1150;
    p.ghosts.push({ x: p.x, y: p.y, ang: p.ang, life: 0.3 });
    for (let i = 0; i < 3; i++) G.parts.push({ x: p.x + rand(-6, 6), y: p.y + rand(-6, 6), vx: -p.dx * 100, vy: -p.dy * 100, life: 0.35, max: 0.35, color: i ? COL.cyan : COL.magenta, w: 3, drag: 4 });
    if (p.dashT <= 0 && s.dashWave > 0) {
      const R = (120 + s.dashWave * 25) * s.area, dmg = 22 * s.dashWave;
      ring(p.x, p.y, COL.magenta, R, 0.4, 4); gridImpulse(p.x, p.y, 900, R + 60); wave(p.x, p.y, 0.5, 0.45, R * 2.4);
      for (const e of G.enemies) { if (e.dead) continue; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); if (d < R + e.r) { const [v, c] = dmgRoll(dmg); hitEnemy(e, v, c, dx / (d + 0.1) * 400, dy / (d + 0.1) * 400); } }
    }
  } else {
    const k = Math.min(1, dt * 12);
    p.vx += (moveVec.x * s.moveSpeed - p.vx) * k; p.vy += (moveVec.y * s.moveSpeed - p.vy) * k;
  }
  for (const g of p.ghosts) g.life -= dt;
  p.ghosts = p.ghosts.filter(g => g.life > 0);
  p.kx *= Math.exp(-dt * 8); p.ky *= Math.exp(-dt * 8);
  p.x = clamp(p.x + (p.vx + p.kx) * dt, -ARENA + p.r, ARENA - p.r);
  p.y = clamp(p.y + (p.vy + p.ky) * dt, -ARENA + p.r, ARENA - p.r);
  p.hp = Math.min(p.maxHp, p.hp + s.regen * dt);
  p.trail.push(p.x, p.y); if (p.trail.length > 40) p.trail.splice(0, 2);
  p.target = nearestEnemy(p.x, p.y, 700);
  let aimA = Math.hypot(p.vx, p.vy) > 30 ? Math.atan2(p.vy, p.vx) : p.ang;
  if (p.target) aimA = Math.atan2(p.target.y - p.y, p.target.x - p.x);
  p.ang += angDiff(p.ang, aimA) * Math.min(1, dt * 18);
}

/* ---------------- armi ---------------- */
function updateWeapons(dt) {
  const s = G.s;
  G.orbN = 0;
  for (const w of G.weapons) {
    const st = WEAPONS[w.id].stats(w.lvl);
    if (w.id === 'orbit') { updateOrbit(dt, st); continue; }
    if (w.id === 'drone') { updateDrones(dt, st); continue; }
    w.cd -= dt;
    if (w.cd > 0 || !G.p.alive) continue;
    if (fireWeapon(w.id, st)) w.cd = st.cd * s.cdMult;
  }
}
function fireWeapon(id, st) {
  const p = G.p, s = G.s;
  switch (id) {
    case 'blaster': {
      const t = nearestEnemy(p.x, p.y, 650); if (!t) return false;
      const a0 = Math.atan2(t.y - p.y, t.x - p.x), n = st.n + s.proj;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i - (n - 1) / 2) * 0.12;
        G.bullets.push({ x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16, vx: Math.cos(a) * 780, vy: Math.sin(a) * 780, r: 5, life: 1.0, pierce: st.pierce, hit: [], dmg: st.dmg, kind: 'blaster', color: COL.cyan });
      }
      light(p.x + Math.cos(a0) * 18, p.y + Math.sin(a0) * 18, 46, COL.cyan, 0.08);
      G.parts.push({ x: p.x + Math.cos(a0) * 18, y: p.y + Math.sin(a0) * 18, vx: Math.cos(a0) * 200, vy: Math.sin(a0) * 200, life: 0.08, max: 0.08, color: '#ffffff', w: 4, drag: 1 });
      Sound.sfx('shoot'); return true;
    }
    case 'shotgun': {
      const t = nearestEnemy(p.x, p.y, 430); if (!t) return false;
      const a0 = Math.atan2(t.y - p.y, t.x - p.x), n = st.n + s.proj * 2;
      for (let i = 0; i < n; i++) {
        const a = a0 + rand(-0.32, 0.32), sp = rand(650, 900);
        G.bullets.push({ x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4, life: rand(0.32, 0.42), pierce: st.pierce, hit: [], dmg: st.dmg, kind: 'pellet', color: COL.gold });
      }
      burst(p.x + Math.cos(a0) * 18, p.y + Math.sin(a0) * 18, COL.gold, 10, 300, 0.2);
      light(p.x, p.y, 90, COL.gold, 0.12); shake(1.5); p.kx -= Math.cos(a0) * 80; p.ky -= Math.sin(a0) * 80;
      Sound.sfx('shotgun'); return true;
    }
    case 'laser': {
      const ts = nearestN(p.x, p.y, 780, st.beams); if (!ts.length) return false;
      for (let i = 0; i < st.beams; i++) {
        const t = ts[i % ts.length];
        let a = Math.atan2(t.y - p.y, t.x - p.x); if (i >= ts.length) a += i * 0.45;
        G.beams.push({ ang: a, t: 0, dur: 0.45, w: st.w * Math.sqrt(s.area), dmg: st.dmg, tick: 0, len: 1100 });
      }
      Sound.sfx('laser'); shake(2); aberr(0.003); return true;
    }
    case 'missile': {
      const t = nearestEnemy(p.x, p.y, 800); if (!t) return false;
      const n = st.n + s.proj;
      for (let i = 0; i < n; i++) {
        const a = p.ang + Math.PI + (i - (n - 1) / 2) * 0.7 + rand(-0.15, 0.15);
        G.missiles.push({ x: p.x, y: p.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, target: t, life: 3.2, dmg: st.dmg, R: st.R * s.area, age: 0 });
      }
      Sound.sfx('missile'); return true;
    }
    case 'tesla': {
      let cur = nearestEnemy(p.x, p.y, st.range); if (!cur) return false;
      let fx = p.x, fy = p.y; const hit = [];
      for (let j = 0; j < st.jumps && cur; j++) {
        G.bolts.push({ pts: jagged(fx, fy, cur.x, cur.y), life: 0.22, max: 0.22, color: COL.violet });
        hit.push(cur);
        const [v, c] = dmgRoll(st.dmg); hitEnemy(cur, v, c, 0, 0);
        light(cur.x, cur.y, 70, COL.violet, 0.15); burst(cur.x, cur.y, '#e9dcff', 5, 250, 0.25);
        fx = cur.x; fy = cur.y; cur = nearestEnemy(fx, fy, 240, hit);
      }
      Sound.sfx('zap'); aberr(0.0015); return true;
    }
    case 'pulse': {
      const R = st.R * s.area; if (!nearestEnemy(p.x, p.y, R * 1.1)) return false;
      ring(p.x, p.y, COL.sky, R, 0.55, 6); ring(p.x, p.y, '#ffffff', R * 0.7, 0.4, 3);
      wave(p.x, p.y, 0.7, 0.55, R * 2.2); light(p.x, p.y, R * 1.6, COL.sky, 0.3);
      for (const e of G.enemies) {
        if (e.dead || e.ghost) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) + 0.1;
        if (d < R + e.r) { const [v, c] = dmgRoll(st.dmg); hitEnemy(e, v, c, dx / d * st.push, dy / d * st.push); }
      }
      gridImpulse(p.x, p.y, 1800, R + 80); shake(4); Sound.sfx('pulse'); return true;
    }
    case 'disc': {
      const t = nearestEnemy(p.x, p.y, 650); if (!t) return false;
      const a0 = Math.atan2(t.y - p.y, t.x - p.x), n = st.n + s.proj;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i - (n - 1) / 2) * 0.35;
        G.discs.push({ x: p.x, y: p.y, vx: Math.cos(a) * st.speed, vy: Math.sin(a) * st.speed, r: 11, bounces: st.bounces, dmg: st.dmg, last: null, life: 5, spin: 0, trail: [], speed: st.speed });
      }
      Sound.sfx('disc'); return true;
    }
  }
  return false;
}
function updateOrbit(dt, st) {
  const p = G.p, R = st.R * G.s.area;
  G.orbA += dt * st.spin; G.orbN = st.n; G.orbR = R;
  if (!p.alive) return;
  for (let i = 0; i < st.n; i++) {
    const a = G.orbA + i * TAU / st.n, ox = p.x + Math.cos(a) * R, oy = p.y + Math.sin(a) * R;
    for (const e of G.enemies) {
      if (e.dead || e.ghost || e.orbCd > 0) continue;
      const dx = e.x - ox, dy = e.y - oy, rr = e.r + 12;
      if (dx * dx + dy * dy < rr * rr) {
        e.orbCd = 0.3; const [v, c] = dmgRoll(st.dmg);
        hitEnemy(e, v, c, Math.cos(a + Math.PI / 2) * 250, Math.sin(a + Math.PI / 2) * 250);
        burst(ox, oy, COL.cyan, 4, 200, 0.2);
      }
    }
  }
}
function updateDrones(dt, st) {
  const p = G.p;
  while (G.drones.length < st.n) G.drones.push({ x: p.x, y: p.y, fire: rand(0, 0.5), ang: 0 });
  G.droneA += dt * 0.9;
  G.drones.forEach((d, i) => {
    const a = G.droneA + i * TAU / st.n, tx = p.x + Math.cos(a) * 62, ty = p.y + Math.sin(a) * 62;
    d.x += (tx - d.x) * Math.min(1, dt * 8); d.y += (ty - d.y) * Math.min(1, dt * 8);
    d.fire -= dt;
    if (d.fire <= 0 && p.alive) {
      const t = nearestEnemy(d.x, d.y, 520);
      if (t) {
        d.fire = st.cd * G.s.cdMult; const ang = Math.atan2(t.y - d.y, t.x - d.x); d.ang = ang;
        G.bullets.push({ x: d.x, y: d.y, vx: Math.cos(ang) * 720, vy: Math.sin(ang) * 720, r: 4, life: 0.9, pierce: 0, hit: [], dmg: st.dmg, kind: 'drone', color: COL.violet });
        light(d.x, d.y, 34, COL.violet, 0.08);
      } else d.fire = 0.1;
    }
  });
}
function updateMissiles(dt) {
  for (const m of G.missiles) {
    m.age += dt; m.life -= dt;
    if (!m.target || m.target.dead || m.target.ghost) m.target = nearestEnemy(m.x, m.y, 700);
    const sp = Math.min(720, 260 + m.age * 900);
    let ang = Math.atan2(m.vy, m.vx);
    if (m.target) { const want = Math.atan2(m.target.y - m.y, m.target.x - m.x); ang += clamp(angDiff(ang, want), -7 * dt, 7 * dt) * (m.age > 0.15 ? 1 : 0.3); }
    m.vx = Math.cos(ang) * sp; m.vy = Math.sin(ang) * sp; m.x += m.vx * dt; m.y += m.vy * dt;
    if (Math.random() < 0.9) G.parts.push({ x: m.x - Math.cos(ang) * 8, y: m.y - Math.sin(ang) * 8, vx: rand(-30, 30) - m.vx * 0.1, vy: rand(-30, 30) - m.vy * 0.1, life: 0.5, max: 0.5, color: Math.random() < 0.5 ? '#7a6aa8' : COL.orange, w: 3, drag: 2 });
    let boom = m.life <= 0 || Math.abs(m.x) > ARENA || Math.abs(m.y) > ARENA;
    if (!boom) for (const e of G.enemies) { if (e.dead || e.ghost) continue; const dx = e.x - m.x, dy = e.y - m.y, rr = e.r + 8; if (dx * dx + dy * dy < rr * rr) { boom = true; break; } }
    if (boom) { m.dead = true; explode(clamp(m.x, -ARENA, ARENA), clamp(m.y, -ARENA, ARENA), m.R, m.dmg, 0, COL.orange, true); }
  }
  G.missiles = G.missiles.filter(m => !m.dead);
}
function updateDiscs(dt) {
  for (const d of G.discs) {
    d.life -= dt; d.spin += dt * 25;
    d.x += d.vx * dt; d.y += d.vy * dt;
    d.trail.push(d.x, d.y); if (d.trail.length > 20) d.trail.splice(0, 2);
    if (Math.abs(d.x) > ARENA - d.r) { d.vx = -d.vx; d.x = clamp(d.x, -ARENA + d.r, ARENA - d.r); d.bounces--; burst(d.x, d.y, COL.lime, 6, 220, 0.25); }
    if (Math.abs(d.y) > ARENA - d.r) { d.vy = -d.vy; d.y = clamp(d.y, -ARENA + d.r, ARENA - d.r); d.bounces--; burst(d.x, d.y, COL.lime, 6, 220, 0.25); }
    for (const e of G.enemies) {
      if (e.dead || e.ghost || e === d.last) continue;
      const dx = e.x - d.x, dy = e.y - d.y, rr = e.r + d.r;
      if (dx * dx + dy * dy < rr * rr) {
        const [v, c] = dmgRoll(d.dmg); const sp = Math.hypot(d.vx, d.vy);
        hitEnemy(e, v, c, d.vx / sp * 120, d.vy / sp * 120);
        d.last = e; d.bounces--; burst(d.x, d.y, COL.lime, 8, 280, 0.3); light(d.x, d.y, 60, COL.lime, 0.12); Sound.sfx('disc');
        const nx = nearestEnemy(d.x, d.y, 450, [e]);
        const a = nx ? Math.atan2(nx.y - d.y, nx.x - d.x) : rand(0, TAU);
        d.vx = Math.cos(a) * d.speed; d.vy = Math.sin(a) * d.speed;
        break;
      }
    }
    if (d.bounces < 0 || d.life <= 0) { d.dead = true; burst(d.x, d.y, COL.lime, 14, 320, 0.4); ring(d.x, d.y, COL.lime, 40, 0.3, 2); }
  }
  G.discs = G.discs.filter(d => !d.dead);
}
function updateBeams(dt) {
  const p = G.p;
  for (const bm of G.beams) {
    bm.t += dt; bm.tick -= dt;
    const ox = p.x, oy = p.y, ex = ox + Math.cos(bm.ang) * bm.len, ey = oy + Math.sin(bm.ang) * bm.len;
    if (bm.tick <= 0) {
      bm.tick = 0.07;
      for (const e of G.enemies) {
        if (e.dead || e.ghost) continue;
        if (distToSeg(e.x, e.y, ox, oy, ex, ey) < bm.w * 0.5 + e.r) {
          const [v, c] = dmgRoll(bm.dmg); hitEnemy(e, v, c, Math.cos(bm.ang) * 40, Math.sin(bm.ang) * 40);
          G.parts.push({ x: e.x, y: e.y, vx: rand(-200, 200), vy: rand(-200, 200), life: 0.25, max: 0.25, color: '#ffffff', w: 2, drag: 3 });
        }
      }
    }
  }
  G.beams = G.beams.filter(b => b.t < b.dur);
}
function chainFrom(e, dmg) {
  const s = G.s; if (s.chain <= 0 || Math.random() > 0.2 + s.chain * 0.1) return;
  const hit = [e]; let from = e;
  for (let j = 0; j < 1 + s.chain; j++) {
    const nx = nearestEnemy(from.x, from.y, 240, hit); if (!nx) break;
    G.bolts.push({ pts: jagged(from.x, from.y, nx.x, nx.y), life: 0.18, max: 0.18, color: COL.cyan });
    hit.push(nx); hitEnemy(nx, dmg * 0.6, false, 0, 0); from = nx;
  }
  Sound.sfx('zap');
}
function updateBullets(dt) {
  const s = G.s;
  for (const b of G.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) { b.dead = true; continue; }
    if (Math.abs(b.x) > ARENA || Math.abs(b.y) > ARENA) { b.dead = true; burst(clamp(b.x, -ARENA, ARENA), clamp(b.y, -ARENA, ARENA), b.color, 5, 200, 0.3); gridImpulse(b.x, b.y, 120, 80); continue; }
    for (const e of G.enemies) {
      if (e.dead || e.ghost || b.hit.includes(e)) continue;
      const dx = e.x - b.x, dy = e.y - b.y;
      if (e.type === 'shielder') {
        const sr = e.r + 18 + b.r;
        if (dx * dx + dy * dy < sr * sr && Math.abs(angDiff(Math.atan2(b.y - e.y, b.x - e.x), e.face)) < 1.15) {
          b.dead = true; e.shieldFlash = 0.12; burst(b.x, b.y, COL.sky, 6, 260, 0.25); light(b.x, b.y, 40, COL.sky, 0.1); Sound.sfx('tink'); break;
        }
      }
      const rr = e.r + b.r;
      if (dx * dx + dy * dy < rr * rr) {
        const [dmg, crit] = dmgRoll(b.dmg), sp = Math.hypot(b.vx, b.vy);
        b.hit.push(e);
        hitEnemy(e, dmg, crit, b.vx / sp * 90, b.vy / sp * 90);
        burst(b.x, b.y, crit ? COL.gold : b.color, crit ? 8 : 4, 260, 0.25);
        gridImpulse(b.x, b.y, 60, 60);
        if (b.kind === 'blaster' && s.nova > 0) {
          const R = (40 + s.nova * 16) * s.area;
          ring(b.x, b.y, COL.gold, R, 0.3, 3); burst(b.x, b.y, COL.orange, 8, 300, 0.35); light(b.x, b.y, R * 1.8, COL.orange, 0.15);
          for (const o of G.enemies) { if (o === e || o.dead || o.ghost) continue; const ox = o.x - b.x, oy = o.y - b.y; if (ox * ox + oy * oy < (R + o.r) ** 2) hitEnemy(o, dmg * (0.3 + s.nova * 0.12), false, 0, 0); }
        }
        if (b.kind === 'blaster') chainFrom(e, dmg);
        if (b.pierce-- <= 0) { b.dead = true; break; }
      }
    }
  }
  G.bullets = G.bullets.filter(b => !b.dead);
  const p = G.p;
  for (const b of G.ebullets) {
    if (b.home && p.alive) {
      let a = Math.atan2(b.vy, b.vx); a += clamp(angDiff(a, Math.atan2(p.y - b.y, p.x - b.x)), -1.6 * dt, 1.6 * dt);
      b.vx = Math.cos(a) * b.sp; b.vy = Math.sin(a) * b.sp;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || Math.abs(b.x) > ARENA || Math.abs(b.y) > ARENA) { b.dead = true; continue; }
    if (p.alive && p.inv <= 0) {
      const dx = p.x - b.x, dy = p.y - b.y, rr = p.r * 0.7 + b.r;
      if (dx * dx + dy * dy < rr * rr) { b.dead = true; hurt(G.boss ? 14 : 12, b.x, b.y); }
    }
  }
  G.ebullets = G.ebullets.filter(b => !b.dead);
}
function updateGems(dt) {
  const p = G.p, s = G.s;
  G.comboT -= dt; if (G.comboT <= 0) G.combo = 0;
  for (const g of G.gems) {
    g.t += dt;
    const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) + 0.01;
    if (d < s.magnet || g.pull) { g.pull = true; const a = 2600 * dt; g.vx += dx / d * a; g.vy += dy / d * a; g.vx *= 0.92; g.vy *= 0.92; }
    else { g.vx *= Math.exp(-dt * 4); g.vy *= Math.exp(-dt * 4); }
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (d < p.r + 10 && p.alive) {
      g.dead = true; G.xp += g.v; G.score += g.v * 2; G.combo++; G.comboT = 0.5; Sound.sfx('pickup', G.combo);
      while (G.xp >= G.xpNext) { G.xp -= G.xpNext; G.level++; G.xpNext = xpFor(G.level); G.pending++; }
    }
  }
  G.gems = G.gems.filter(g => !g.dead);
  for (const it of G.items) {
    it.t += dt;
    const d = Math.hypot(p.x - it.x, p.y - it.y);
    if (d < p.r + 18 && p.alive) {
      it.dead = true;
      if (it.kind === 'magnet') { for (const g of G.gems) g.pull = true; ring(p.x, p.y, COL.lime, 900, 0.8, 4); wave(p.x, p.y, 0.6, 0.8, 1200); banner('CAMPO MAGNETICO'); }
      else { p.hp = Math.min(p.maxHp, p.hp + 30); ring(p.x, p.y, COL.red, 120, 0.5, 4); floatText(p.x, p.y - 24, '+30', COL.lime, 18); }
      light(p.x, p.y, 220, it.kind === 'magnet' ? COL.lime : COL.red, 0.4); Sound.sfx('level');
    }
    if (it.t > 30) it.dead = true;
  }
  G.items = G.items.filter(i => !i.dead);
}
function updateFx(dt, F) {
  for (const q of F.parts) { q.life -= dt; const k = Math.exp(-dt * q.drag); q.vx *= k; q.vy *= k; q.x += q.vx * dt; q.y += q.vy * dt; }
  F.parts = F.parts.filter(q => q.life > 0);
  for (const r of F.rings) r.t += dt;
  F.rings = F.rings.filter(r => r.t < r.life);
  for (const b of F.bolts) b.life -= dt;
  F.bolts = F.bolts.filter(b => b.life > 0);
  for (const t of F.texts) { t.life -= dt; t.y += t.vy * dt; t.vy *= 0.92; }
  F.texts = F.texts.filter(t => t.life > 0);
  for (const s of F.shards) { s.life -= dt; const k = Math.exp(-dt * 2.2); s.vx *= k; s.vy *= k; s.x += s.vx * dt; s.y += s.vy * dt; s.ang += s.spin * dt; }
  F.shards = F.shards.filter(s => s.life > 0);
  for (const l of F.lights) l.life -= dt;
  F.lights = F.lights.filter(l => l.life > 0);
  for (const w of F.waves) w.t += dt;
  F.waves = F.waves.filter(w => w.t < w.life);
}

/* ---------------- ciclo di aggiornamento ---------------- */
function update(dt) {
  G.t += dt;
  const T = G.timers; G.timers = [];
  for (const x of T) { x.t -= dt; if (x.t <= 0) x.fn(); else G.timers.push(x); }
  director(dt);
  for (const s of G.spawns) {
    s.t -= dt;
    if (s.t <= 0) {
      s.dead = true;
      if (s.type === 'viper') spawnSnake(s.x, s.y, s.extra || 8);
      else if (s.type === 'idra') spawnIdra(s.x, s.y);
      else spawnEnemy(s.type, s.x, s.y);
      const big = !!ETYPES[s.type].boss;
      burst(s.x, s.y, ETYPES[s.type].color, big ? 60 : 8, big ? 700 : 220, big ? 1 : 0.35);
      light(s.x, s.y, big ? 500 : 60, ETYPES[s.type].color, big ? 0.6 : 0.15);
      if (big) { wave(s.x, s.y, 1, 1, 900); shake(16); gridImpulse(s.x, s.y, 2000, 500); }
      Sound.sfx('spawn');
    }
  }
  G.spawns = G.spawns.filter(s => !s.dead);
  updatePlayer(dt);
  updateWeapons(dt);
  updateMissiles(dt);
  updateDiscs(dt);
  updateBeams(dt);
  updateEnemies(dt);
  updateBullets(dt);
  G.enemies = G.enemies.filter(e => !e.dead);
  updateGems(dt);
  updateFx(dt, G);
  if (G.pending > 0 && state === 'play' && G.p.alive) openLevelUp();
}
function realtime(dt) {
  if (!G) return;
  if (G.slowT > 0) { G.slowT -= dt; if (G.slowT <= 0) G.timeScale = 1; }
  G.aberr *= Math.exp(-dt * 4); G.hurtFx *= Math.exp(-dt * 4); G.flash *= Math.exp(-dt * 3);
  if (G.secT < 1) G.secT = Math.min(1, G.secT + dt / 2.5);
  if (state === 'dying') { G.dyingT -= dt; if (G.dyingT <= 0) showDeath(); }
}

/* ---------------- potenziamenti ---------------- */
function rollUpgrades() {
  const pool = [];
  for (const w of G.weapons) { const d = WEAPONS[w.id]; if (w.lvl < d.max) pool.push({ kind: 'wup', id: w.id, rar: d.rar, w: RAR[d.rar].w * 1.1 }); }
  if (G.weapons.length < MAX_WEAPONS) for (const id in WEAPONS) {
    if (!G.weapons.find(w => w.id === id)) { const d = WEAPONS[id]; pool.push({ kind: 'wnew', id, rar: d.rar, w: RAR[d.rar].w * (G.weapons.length < 3 ? 1.6 : 1) }); }
  }
  for (const id in PASSIVES) {
    const d = PASSIVES[id], st = G.passives[id] || 0;
    if (st >= d.max || (d.cond && !d.cond(G.p)) || (d.needs && !G.weapons.find(w => w.id === d.needs))) continue;
    pool.push({ kind: 'pas', id, rar: d.rar, w: RAR[d.rar].w * 0.8 });
  }
  const out = [];
  while (out.length < 3 && pool.length) {
    let tot = 0; for (const u of pool) tot += u.w;
    let r = Math.random() * tot, idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) { idx = i; break; } }
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}
function applyUpgrade(u) {
  if (u.kind === 'wnew') G.weapons.push({ id: u.id, lvl: 1, cd: 0.2 });
  else if (u.kind === 'wup') G.weapons.find(w => w.id === u.id).lvl++;
  else { PASSIVES[u.id].apply(G.s, G.p); G.passives[u.id] = (G.passives[u.id] || 0) + 1; }
  G.buildVer++;
}
