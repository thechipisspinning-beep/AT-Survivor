import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, generateWorld, raftBounds, raftCenter } from '../js/sim.js';
import { TILE, ISLAND_X, STORM, BUILD, DEBRIS_GIVES } from '../js/config.js';

const PLAYERS = [
  { id: 'a', name: 'Anna', color: '#f00' },
  { id: 'b', name: 'Bruno', color: '#00f' },
];

function run(sim, seconds, dt = 1 / 30) {
  for (let t = 0; t < seconds; t += dt) sim.step(dt);
}

// Mondo senza scogli né rottami: per provare le regole isolate
function emptySim(players = PLAYERS) {
  const sim = new Sim(1, players);
  sim.world.rocks = [];
  sim.world.debris = [];
  sim.alive = new Uint8Array(0);
  sim.stormX = -1e9; // tempesta lontanissima, salvo dove serve
  return sim;
}

test('il mondo è identico a parità di seme', () => {
  const a = generateWorld(42), b = generateWorld(42), c = generateWorld(43);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.debris[0], c.debris[0]);
  assert.ok(a.debris.length > 500 && a.rocks.length > 100);
  for (let i = 1; i < a.debris.length; i++) assert.ok(a.debris[i].x >= a.debris[i - 1].x);
  assert.ok(a.rocks.every(r => r.x > 1200), 'zona di partenza libera da scogli');
});

test('si parte con una zattera 2x2 a testa', () => {
  const sim = new Sim(7, PLAYERS);
  assert.equal(sim.rafts.length, 2);
  for (const r of sim.rafts) assert.equal(r.tiles.length, 4);
  assert.notEqual(sim.rafts[0].g, sim.rafts[1].g);
});

test('remare sposta la zattera verso la direzione scelta', () => {
  const sim = emptySim();
  const r = sim.raft(sim.player('a').raft);
  const x0 = r.x;
  sim.setInput('a', 1, 0);
  run(sim, 5);
  assert.ok(r.x - x0 > 150, `spostamento ${r.x - x0}`);
  const other = sim.raft(sim.player('b').raft);
  assert.ok(Math.abs(other.x - 400) < 1, 'chi non rema resta fermo');
});

test('un input fuori scala viene limitato', () => {
  const sim = emptySim();
  sim.setInput('a', 50, 0);
  assert.equal(sim.player('a').ix, 1);
  sim.setInput('a', 'x', null);
  assert.equal(sim.player('a').ix, 0);
});

test('la vela rende la zattera più veloce', () => {
  const a = emptySim(), b = emptySim();
  const rb = b.raft(b.player('a').raft);
  rb.tiles[0].eq = 'v';
  a.setInput('a', 1, 0); b.setInput('a', 1, 0);
  run(a, 8); run(b, 8);
  assert.ok(rb.x > a.raft(a.player('a').raft).x + 40);
});

test('passando sopra un rottame lo si raccoglie', () => {
  const sim = emptySim();
  const r = sim.raft(sim.player('a').raft);
  const c = raftCenter(r);
  sim.world.debris = [{ id: 0, x: c.x + 150, y: c.y, k: 'w', rot: 0 }];
  sim.alive = new Uint8Array(1).fill(1);
  const w0 = r.inv.w;
  sim.setInput('a', 1, 0);
  run(sim, 4);
  assert.equal(r.inv.w, w0 + DEBRIS_GIVES.w);
  assert.deepEqual(sim.takeRemoved(), [0]);
  assert.ok(sim.takeEvents().some(e => e.k === 'pick' && e.item === 'w'));
});

test('costruire una tavola costa legno e allarga la zattera', () => {
  const sim = emptySim();
  const r = sim.raft(sim.player('a').raft);
  r.inv.w = 3;
  sim.action('a', 'build', 'p');
  assert.equal(r.tiles.length, 5);
  assert.equal(r.inv.w, 0);
  const cells = new Set(r.tiles.map(t => t.cx + ',' + t.cy));
  assert.equal(cells.size, 5, 'nessuna tavola sovrapposta');
  sim.action('a', 'build', 'p');
  assert.equal(r.tiles.length, 5, 'senza legno non si costruisce');
  assert.ok(sim.takeEvents().some(e => e.k === 'poor'));
});

test('gli attrezzi occupano una tavola libera e servono spazi liberi', () => {
  const sim = emptySim();
  const r = sim.raft(sim.player('a').raft);
  r.inv = { w: 100, r: 100, f: 0, a: 0 };
  for (let i = 0; i < 4; i++) sim.action('a', 'build', 'v');
  assert.equal(r.tiles.filter(t => t.eq === 'v').length, 4);
  sim.action('a', 'build', 'n');
  assert.ok(sim.takeEvents().some(e => e.k === 'nospace'));
  assert.equal(r.inv.w, 100 - 4 * BUILD.v.cost.w);
});

test('agganciarsi unisce le zattere e le risorse; sganciarsi le separa', () => {
  const sim = emptySim();
  const ra = sim.raft(sim.player('a').raft), rb = sim.raft(sim.player('b').raft);
  sim.action('a', 'link');
  assert.notEqual(ra.g, rb.g, 'troppo lontane per agganciarsi');
  rb.y = ra.y + 2 * TILE + 10;
  sim.action('a', 'link');
  assert.equal(ra.g, rb.g);
  // Le risorse della squadra sono in comune per costruire
  ra.inv.w = 0; rb.inv.w = 5; rb.inv.r = 2;
  sim.action('a', 'build', 'v');
  assert.equal(ra.tiles.some(t => t.eq === 'v'), true);
  assert.equal(rb.inv.w, 0);
  // Si muovono insieme
  sim.setInput('b', 1, 0);
  run(sim, 3);
  assert.ok(Math.abs(ra.x - rb.x) < 1e-6);
  sim.action('b', 'unlink');
  assert.notEqual(ra.g, rb.g);
});

test('urtare uno scoglio fa perdere una tavola', () => {
  const sim = emptySim();
  const r = sim.raft(sim.player('a').raft);
  const b = raftBounds(r);
  sim.world.rocks = [{ x: b.x2 + 80, y: (b.y1 + b.y2) / 2, r: 40, shape: [1] }];
  sim.setInput('a', 1, 0);
  for (let i = 0; i < 200 && r.tiles.length === 4; i++) sim.step(1 / 30);
  sim.setInput('a', 0, 0);
  run(sim, 2);
  assert.equal(r.tiles.length, 3);
  assert.ok(r.x + TILE * 2 < 400 + TILE * 2 + 80, 'la zattera rimbalza');
});

test('perse tutte le tavole si finisce in acqua e si può risalire', () => {
  const sim = emptySim();
  const pa = sim.player('a');
  const ra = sim.raft(pa.raft), rb = sim.raft(sim.player('b').raft);
  while (ra.tiles.length) sim.removeTile(ra, 0);
  assert.equal(pa.st, 'swim');
  assert.equal(sim.rafts.includes(ra), false);
  // nuota verso la zattera di Bruno
  const target = raftCenter(rb);
  for (let i = 0; i < 600 && pa.st === 'swim'; i++) {
    sim.setInput('a', target.x - pa.x, target.y - pa.y);
    sim.step(1 / 30);
  }
  assert.equal(pa.st, 'ok');
  assert.equal(pa.raft, rb.id);
});

test('in acqua, afferrando un rottame di legno si improvvisa una zattera', () => {
  const sim = emptySim([PLAYERS[0]]);
  const p = sim.player('a');
  const ra = sim.raft(p.raft);
  while (ra.tiles.length) sim.removeTile(ra, 0);
  assert.equal(p.st, 'swim');
  sim.world.debris = [{ id: 0, x: p.x + 60, y: p.y, k: 'w', rot: 0 }];
  sim.alive = new Uint8Array(1).fill(1);
  sim.setInput('a', 1, 0);
  run(sim, 1.5);
  assert.equal(p.st, 'ok');
  assert.equal(sim.raft(p.raft).tiles.length, 1);
  assert.deepEqual(sim.takeRemoved(), [0]);
});

test('fame e sete: si mangia da soli finché ci sono scorte', () => {
  const sim = emptySim([PLAYERS[0]]);
  const p = sim.player('a');
  const r = sim.raft(p.raft);
  run(sim, 100);
  assert.ok(r.inv.f < 2 || r.inv.a < 2, 'ha consumato scorte');
  r.inv.f = 0; r.inv.a = 0;
  p.hunger = 0; p.thirst = 0;
  run(sim, 10);
  assert.ok(p.health < 70);
});

test('la tempesta avanza, spinge indietro e distrugge tavole', () => {
  const sim = emptySim([PLAYERS[0]]);
  const r = sim.raft(sim.player('a').raft);
  sim.stormX = 2000;
  const s0 = sim.stormX;
  run(sim, STORM.tileEvery + 0.2);
  assert.ok(sim.stormX > s0);
  assert.equal(r.tiles.length, 3);
  assert.ok(r.vx < 0, 'le onde spingono indietro');
});

test('chi raggiunge l\'isola è salvo e la partita finisce', () => {
  const sim = emptySim();
  const ra = sim.raft(sim.player('a').raft), rb = sim.raft(sim.player('b').raft);
  ra.x = ISLAND_X - 2 * TILE - 2;
  sim.setInput('a', 1, 0);
  run(sim, 1);
  assert.equal(sim.player('a').st, 'saved');
  assert.equal(ra.saved, true);
  assert.equal(sim.over, false);
  sim.player('b').health = 0.01;
  rb.inv.f = 0; rb.inv.a = 0; sim.player('b').hunger = 0;
  run(sim, 1);
  assert.equal(sim.player('b').st, 'lost');
  assert.equal(sim.over, true);
  assert.deepEqual(sim.results.players.map(p => p.st), ['saved', 'lost']);
});

test('le collisioni tengono separate le zattere non agganciate', () => {
  const sim = emptySim();
  const ra = sim.raft(sim.player('a').raft), rb = sim.raft(sim.player('b').raft);
  rb.x = ra.x; rb.y = ra.y + 2 * TILE + 60;
  sim.setInput('a', 0, 1);
  run(sim, 4);
  assert.ok(rb.y - ra.y >= 2 * TILE - 1, `sovrapposte: ${rb.y - ra.y}`);
});

test('una partita simulata con giocatori automatici resta coerente', () => {
  const sim = new Sim(99, PLAYERS);
  for (let i = 0; i < 30 * 600 && !sim.over; i++) {
    for (const p of sim.players) sim.setInput(p.id, 1, Math.sin(i / 90 + (p.id === 'a' ? 0 : 2)) * 0.6);
    if (i % 300 === 0) { sim.action('a', 'build', 'v'); sim.action('b', 'build', 'n'); }
    sim.step(1 / 30);
    const snap = sim.snapshot();
    for (const r of snap.rafts) assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y));
  }
  assert.equal(sim.over, true, 'entro 10 minuti la partita si conclude');
  JSON.stringify(sim.snapshot());
});
