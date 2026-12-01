// Costanti di gioco: tutte le regole numeriche in un solo posto.

export const TILE = 48;                 // lato di una tavola della zattera (px mondo)
export const WORLD_H = 2400;            // altezza del mare
export const ISLAND_X = 18000;          // dove inizia l'isola: chi la tocca è salvo
export const START_X = 400;
export const MAX_PLAYERS = 4;

export const PHYS = {
  paddle: 230,        // spinta di un giocatore che rema
  sail: 120,          // spinta extra di ogni vela (nella direzione comune)
  drag: 1.0,          // attrito dell'acqua (1/s)
  baseMass: 1.5,      // massa fissa di una zattera
  tileMass: 0.6,      // massa per tavola
  equipMass: 0.25,    // massa per attrezzo
  linkBonus: 1.15,    // zattere agganciate remano meglio insieme
  linkDist: 36,       // distanza massima per agganciarsi (px tra i bordi)
  swimSpeed: 70,
  boardDist: 22,      // distanza per risalire su una zattera nuotando
  hitCooldown: 1.2,
  bounce: 70,
};

export const STORM = {
  startX: -1200,
  speed: 40,          // px/s all'inizio
  accel: 0.08,        // aumento della velocità (px/s ogni secondo)
  push: 22,           // le onde spingono indietro chi è nella tempesta
  tileEvery: 3.0,     // secondi tra una tavola persa e l'altra
  hurt: 1.5,          // salute persa al secondo nella tempesta
};

export const SURVIVAL = {
  hungerTime: 170,    // secondi perché la fame passi da 100 a 0
  thirstTime: 130,
  eatBelow: 45,       // si mangia/beve da soli sotto questa soglia
  foodValue: 35,
  waterValue: 40,
  starveHurt: 2,      // salute persa al secondo per fame o sete a zero
  regen: 1,
  swimHurt: 1.5,
  swimStormHurt: 5,
};

// Risorse: w = legno, r = corda, f = cibo, a = acqua
export const RESOURCES = ['w', 'r', 'f', 'a'];
export const START_INV = { w: 3, r: 1, f: 2, a: 2 };

// Quanto dà ogni rottame raccolto
export const DEBRIS_GIVES = { w: 2, r: 1, f: 2, a: 2 };

// Costruzioni. 'p' aggiunge una tavola; gli altri si montano su una tavola libera.
export const BUILD = {
  p: { cost: { w: 3 }, key: '1' },
  v: { cost: { w: 5, r: 2 }, key: '2' },   // vela
  n: { cost: { w: 2, r: 3 }, key: '3' },   // rete
  d: { cost: { w: 4, r: 1 }, key: '4' },   // depuratore
  l: { cost: { w: 2, r: 2 }, key: '5' },   // lenza
};
export const BUILD_ORDER = ['p', 'v', 'n', 'd', 'l'];

export const EQUIP = {
  netRadius: 40,      // raggio di raccolta in più per ogni rete
  baseRadius: 14,
  purifierEvery: 20,  // secondi per 1 acqua
  rodEvery: 24,       // secondi per 1 cibo
};

export const NET = {
  tickHz: 30,
  snapEvery: 2,       // invia uno snapshot ogni N tick (15 al secondo)
};

export const COLORS = ['#e8574b', '#3f8fe0', '#f2b134', '#5cbf6a'];
