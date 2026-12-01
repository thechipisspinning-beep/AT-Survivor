'use strict';
/* Dati di gioco: nemici, armi, moduli passivi */

const ETYPES = {
  drone:    { name: 'Drone',      sides: 3, r: 13, hp: 16,   speed: 125, color: COL.magenta, dmg: 10, xp: 1,  score: 10 },
  swarm:    { name: 'Sciame',     sides: 3, r: 7,  hp: 5,    speed: 215, color: COL.teal,    dmg: 6,  xp: 1,  score: 4 },
  dart:     { name: 'Dardo',      sides: 4, r: 12, hp: 14,   speed: 95,  color: COL.gold,    dmg: 12, xp: 2,  score: 15 },
  viper:    { name: 'Vipera',     sides: 4, r: 11, hp: 20,   speed: 150, color: COL.pink,    dmg: 10, xp: 1,  score: 8 },
  splitter: { name: 'Scissore',   sides: 6, r: 20, hp: 44,   speed: 72,  color: COL.lime,    dmg: 14, xp: 2,  score: 20 },
  mini:     { name: 'Frammento',  sides: 3, r: 8,  hp: 6,    speed: 175, color: COL.lime,    dmg: 6,  xp: 1,  score: 5 },
  bomber:   { name: 'Detonatore', sides: 8, r: 14, hp: 22,   speed: 155, color: COL.ember,   dmg: 0,  xp: 2,  score: 20 },
  turret:   { name: 'Torretta',   sides: 4, r: 16, hp: 40,   speed: 85,  color: COL.orange,  dmg: 10, xp: 3,  score: 25 },
  phantom:  { name: 'Spettro',    sides: 5, r: 15, hp: 30,   speed: 115, color: COL.ghost,   dmg: 12, xp: 3,  score: 30 },
  brute:    { name: 'Bruto',      sides: 8, r: 28, hp: 170,  speed: 55,  color: COL.red,     dmg: 24, xp: 6,  score: 50 },
  shielder: { name: 'Custode',    sides: 6, r: 18, hp: 80,   speed: 70,  color: COL.sky,     dmg: 14, xp: 4,  score: 35 },
  sniper:   { name: 'Cecchino',   sides: 3, r: 14, hp: 36,   speed: 95,  color: COL.acid,    dmg: 10, xp: 4,  score: 35 },
  nest:     { name: 'Alveare',    sides: 6, r: 34, hp: 320,  speed: 16,  color: COL.teal,    dmg: 20, xp: 14, score: 120 },
  prisma:   { name: 'PRISMA',     sides: 7, r: 72, hp: 2600, speed: 48,  color: COL.violet,  dmg: 34, xp: 90, score: 1500, boss: true },
  idra:     { name: 'IDRA',       sides: 5, r: 34, hp: 3000, speed: 150, color: COL.pink,    dmg: 30, xp: 100, score: 1800, boss: true },
  hseg:     { name: 'IDRA',       sides: 5, r: 24, hp: 1,    speed: 0,   color: COL.pink,    dmg: 24, xp: 0,  score: 0 },
  nucleo:   { name: 'NUCLEO',     sides: 12, r: 62, hp: 2900, speed: 42, color: COL.gold,    dmg: 34, xp: 110, score: 2000, boss: true }
};
const BOSS_ORDER = ['prisma', 'idra', 'nucleo'];

/* Armi: stats(livello) restituisce i valori base, poi il gioco applica i moduli */
const WEAPONS = {
  blaster: { name: 'Impulsore', rar: 0, max: 6, color: COL.cyan,
    info: 'Spara al nemico più vicino.',
    up: ['', '', 'Danno e cadenza aumentati.', '+1 proiettile.', 'Danno e cadenza aumentati.', 'I colpi trapassano un nemico.', '+1 proiettile.'],
    stats: l => ({ cd: 1 / (3.0 * (1 + 0.14 * (l - 1))), dmg: 11 * (1 + 0.18 * (l - 1)), n: 1 + (l >= 3 ? 1 : 0) + (l >= 6 ? 1 : 0), pierce: l >= 5 ? 1 : 0 }) },
  laser: { name: 'Lancia fotonica', rar: 1, max: 5, color: COL.white,
    info: 'Un raggio che attraversa tutti i nemici in linea.',
    up: ['', '', 'Raggio più largo e potente.', 'Ricarica più rapida.', 'Spara due raggi.', 'Tre raggi, danno massimo.'],
    stats: l => ({ cd: 2.6 - 0.22 * (l - 1), dmg: 7 + 3.5 * l, w: 10 + 4 * l, beams: l >= 5 ? 3 : l >= 4 ? 2 : 1 }) },
  missile: { name: 'Sciame di missili', rar: 1, max: 5, color: COL.orange,
    info: 'Missili a ricerca che esplodono sul bersaglio.',
    up: ['', '', '+1 missile.', 'Esplosioni più grandi.', '+1 missile.', 'Danno e ricarica migliorati.'],
    stats: l => ({ cd: 1.9 - 0.12 * (l - 1) - (l >= 5 ? 0.2 : 0), dmg: 20 + 6 * l, n: 1 + (l >= 2 ? 1 : 0) + (l >= 4 ? 1 : 0), R: 55 + (l >= 3 ? 20 : 0) + 6 * l }) },
  tesla: { name: 'Bobina tesla', rar: 1, max: 5, color: COL.violet,
    info: 'Fulmini che saltano da un nemico all’altro.',
    up: ['', '', '+1 salto.', 'Più danno e portata.', '+2 salti.', 'Ricarica dimezzata.'],
    stats: l => ({ cd: l >= 5 ? 0.6 : 1.25 - 0.08 * (l - 1), dmg: 13 + 5 * l, jumps: 3 + (l >= 2 ? 1 : 0) + (l >= 4 ? 2 : 0), range: 300 + (l >= 3 ? 60 : 0) }) },
  pulse: { name: 'Onda pulsar', rar: 0, max: 5, color: COL.sky,
    info: 'Onda d’urto intorno alla nave che respinge i nemici.',
    up: ['', '', 'Raggio maggiore.', 'Ricarica più rapida.', 'Danno raddoppiato.', 'Raggio e spinta massimi.'],
    stats: l => ({ cd: 3.4 - 0.3 * (l - 1), dmg: (16 + 6 * l) * (l >= 4 ? 2 : 1), R: 135 + 25 * l + (l >= 5 ? 40 : 0), push: 520 + (l >= 5 ? 300 : 0) }) },
  disc: { name: 'Disco rimbalzante', rar: 0, max: 5, color: COL.lime,
    info: 'Un disco che rimbalza tra i nemici.',
    up: ['', '', '+2 rimbalzi.', '+1 disco.', 'Disco più veloce e dannoso.', '+1 disco, +2 rimbalzi.'],
    stats: l => ({ cd: 2.4 - 0.15 * (l - 1), dmg: 15 + 5 * l, n: 1 + (l >= 3 ? 1 : 0) + (l >= 5 ? 1 : 0), bounces: 3 + (l >= 2 ? 2 : 0) + (l >= 5 ? 2 : 0), speed: 700 + (l >= 4 ? 200 : 0) }) },
  orbit: { name: 'Lame orbitali', rar: 0, max: 5, color: COL.cyan,
    info: 'Lame che ruotano intorno alla nave.',
    up: ['', '', '+1 lama.', 'Rotazione più veloce.', '+1 lama.', '+2 lame, danno maggiore.'],
    stats: l => ({ n: 2 + (l >= 2 ? 1 : 0) + (l >= 4 ? 1 : 0) + (l >= 5 ? 2 : 0), dmg: 9 + 4 * l, spin: 3 + 0.4 * l, R: 80 + 4 * l }) },
  shotgun: { name: 'Frammentatore', rar: 0, max: 5, color: COL.gold,
    info: 'Una rosa di schegge a corto raggio.',
    up: ['', '', '+2 schegge.', 'Le schegge trapassano.', '+2 schegge e più danno.', 'Ricarica dimezzata.'],
    stats: l => ({ cd: l >= 5 ? 0.75 : 1.45 - 0.08 * (l - 1), dmg: 7 + 2 * l, n: 5 + (l >= 2 ? 2 : 0) + (l >= 4 ? 2 : 0), pierce: l >= 3 ? 1 : 0 }) },
  drone: { name: 'Drone gregario', rar: 1, max: 5, color: COL.violet,
    info: 'Un drone alleato che spara da solo.',
    up: ['', '', 'Cadenza aumentata.', '+1 drone.', 'Danno aumentato.', '+1 drone.'],
    stats: l => ({ cd: 0.6 - (l >= 2 ? 0.12 : 0), dmg: 8 + 3 * l + (l >= 4 ? 6 : 0), n: 1 + (l >= 3 ? 1 : 0) + (l >= 5 ? 1 : 0) }) }
};
const MAX_WEAPONS = 6;

const PASSIVES = {
  dmg:    { name: 'Nucleo al plasma',   desc: 'Tutto il danno +20%.', rar: 0, max: 5, apply: s => { s.dmgMult *= 1.2; } },
  rate:   { name: 'Overclock',          desc: 'Ricarica di tutte le armi -10%.', rar: 0, max: 5, apply: s => { s.cdMult *= 0.9; } },
  proj:   { name: 'Duplicatore',        desc: '+1 proiettile a impulsore, missili, dischi e frammentatore.', rar: 2, max: 2, apply: s => { s.proj++; } },
  area:   { name: 'Amplificatore',      desc: 'Area di onde, esplosioni e lame +15%.', rar: 1, max: 4, apply: s => { s.area *= 1.15; } },
  speed:  { name: 'Propulsori',         desc: 'Velocità di movimento +12%.', rar: 0, max: 5, apply: s => { s.moveSpeed *= 1.12; } },
  hp:     { name: 'Matrice scudo',      desc: 'Salute massima +25 e cura di 25.', rar: 0, max: 6, apply: (s, p) => { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 25); } },
  regen:  { name: 'Naniti',             desc: 'Rigeneri 1,2 salute al secondo.', rar: 1, max: 5, apply: s => { s.regen += 1.2; } },
  magnet: { name: 'Campo magnetico',    desc: 'Raggio di raccolta dei cristalli +45%.', rar: 0, max: 4, apply: s => { s.magnet *= 1.45; } },
  crit:   { name: 'Ottica critica',     desc: 'Probabilità di colpo critico +10%.', rar: 0, max: 5, apply: s => { s.crit += 0.10; } },
  armor:  { name: 'Corazza riflettente', desc: 'Danno subito -12%.', rar: 1, max: 4, apply: s => { s.armor *= 0.88; } },
  dash:   { name: 'Scatto di fase',     desc: 'Ricarica dello scatto -20%; a fine scatto rilasci un’onda d’urto.', rar: 1, max: 4, apply: s => { s.dashCd *= 0.8; s.dashWave++; } },
  nova:   { name: 'Colpi nova',         desc: 'I colpi dell’impulsore esplodono all’impatto.', rar: 2, max: 3, needs: 'blaster', apply: s => { s.nova++; } },
  chain:  { name: 'Arco voltaico',      desc: 'I colpi dell’impulsore possono scaricarsi su altri nemici.', rar: 2, max: 3, needs: 'blaster', apply: s => { s.chain++; } },
  repair: { name: 'Riparazione',        desc: 'Ripristina metà della salute massima.', rar: 0, max: 99, cond: p => p.hp < p.maxHp * 0.75, apply: (s, p) => { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.5); } }
};
const RAR = [
  { w: 62, label: 'COMUNE', cls: '', color: COL.cyan },
  { w: 30, label: 'RARO', cls: 'r1', color: COL.magenta },
  { w: 12, label: 'EPICO', cls: 'r2', color: COL.gold }
];
