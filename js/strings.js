// Tutti i testi del gioco (italiano).

export const ITEM_NAMES = {
  w: 'legno', r: 'corda', f: 'cibo', a: 'acqua',
};
export const ITEM_ICONS = { w: '🪵', r: '🪢', f: '🐟', a: '💧' };

export const BUILD_NAMES = {
  p: 'Piattaforma', v: 'Vela', n: 'Rete', d: 'Depuratore', l: 'Lenza',
};
export const BUILD_DESC = {
  p: 'Una tavola in più: zattera più grande e resistente, ma più pesante.',
  v: 'Più velocità nella direzione in cui remate.',
  n: 'Raccoglie i rottami da più lontano.',
  d: 'Produce acqua da bere ogni 20 secondi.',
  l: 'Pesca un pesce ogni 24 secondi.',
};

const S = {
  title: 'Isola alla deriva',
  tagline: 'Una tempesta sta arrivando. Raccogliete rottami, ingrandite le zattere e raggiungete l\'isola: insieme o da soli.',
  name_label: 'Il tuo nome',
  name_default: 'Naufrago',
  create: 'Crea partita online',
  join: 'Entra',
  code_placeholder: 'CODICE',
  solo: 'Gioca da solo',
  how_title: 'Come si gioca',
  how: [
    'Muovi la zattera con <b>WASD</b> o le <b>frecce</b> (sul telefono: trascina il dito a sinistra).',
    'Passa sopra i rottami per raccoglierli: 🪵 legno, 🪢 corda, 🐟 cibo, 💧 acqua.',
    '<b>B</b> o il pulsante Costruisci: piattaforme, vele, reti, depuratori, lenze.',
    '<b>Spazio</b>: aggancia la tua zattera a quella di un amico vicino (risorse in comune, più spinta). <b>X</b>: sganciati.',
    'Se la zattera affonda, nuota verso un amico o afferra un rottame di legno per improvvisarne una nuova.',
    'Evita gli scogli e resta davanti alla tempesta. Chi tocca l\'isola a destra è salvo!',
  ],
  connecting: 'Connessione in corso…',
  lobby_title: 'Stanza',
  lobby_share: 'Condividi il codice o il link con gli amici (massimo 4 giocatori):',
  copy_link: 'Copia link',
  copied: 'Link copiato!',
  start: 'Inizia la partita',
  waiting_host: 'In attesa che chi ospita avvii la partita…',
  need_host_open: 'Chi ospita deve tenere il gioco aperto in primo piano fino alla fine.',
  leave: 'Esci',
  you: 'tu',
  host: 'ospita',
  err_peerjs: 'Libreria di rete non caricata. Ricarica la pagina.',
  err_network: 'Impossibile collegarsi al servizio di rete. Controlla la connessione e riprova.',
  err_not_found: 'Stanza non trovata. Controlla il codice.',
  err_full: 'La stanza è piena (massimo 4 giocatori).',
  err_started: 'La partita in questa stanza è già iniziata.',
  err_timeout: 'Nessuna risposta dalla stanza. Riprova.',
  err_host_left: 'Chi ospitava ha chiuso la partita.',
  err_code: 'Scrivi il codice di 5 lettere.',
  build: 'Costruisci',
  link: 'Aggancia',
  unlink: 'Sgancia',
  close: 'Chiudi',
  health: 'Salute',
  hunger: 'Fame',
  thirst: 'Sete',
  team_stock: 'Scorte',
  you_swim: 'Sei in acqua! Nuota fino a una zattera o afferra un rottame di legno.',
  you_saved: 'Sei salvo sull\'isola! Guarda come se la cavano gli altri.',
  you_lost: 'Sei stato sopraffatto dalla tempesta. Guarda gli altri.',
  storm_near: 'La tempesta è vicina!',
  ev_pick: '+{n} {item}',
  ev_hit: 'Scoglio! Persa una tavola.',
  ev_storm: 'La tempesta strappa via una tavola!',
  ev_build_me: 'Costruito: {item}.',
  ev_build_other: '{name} ha costruito: {item}.',
  ev_link: '{name} ha agganciato le zattere.',
  ev_unlink: '{name} si è sganciato.',
  ev_nolink: 'Nessuna zattera abbastanza vicina.',
  ev_poor: 'Non hai abbastanza risorse.',
  ev_nospace: 'Nessuna tavola libera: costruisci prima una piattaforma.',
  ev_swim_me: 'La tua zattera è affondata! Nuota verso un\'altra zattera.',
  ev_swim_other: '{name} è finito in acqua!',
  ev_board: '{name} è salito a bordo.',
  ev_newraft: '{name} ha improvvisato una zattera con un rottame di legno!',
  ev_saved: '{name} ha raggiunto l\'isola!',
  ev_lost: '{name} non ce l\'ha fatta.',
  ev_left: '{name} ha lasciato la partita.',
  ev_eat: 'Hai mangiato.',
  ev_drink: 'Hai bevuto.',
  ev_prod: '+1 {item} prodotto a bordo',
  end_title_win: 'Tutti in salvo!',
  end_title_some: 'Qualcuno ce l\'ha fatta',
  end_title_none: 'La tempesta ha vinto',
  end_time: 'Durata: {m} min {s} s',
  st_saved: 'In salvo',
  st_lost: 'Disperso',
  st_left: 'Uscito',
  again: 'Nuova partita',
  back_lobby: 'Torna alla stanza',
  wait_new: 'Chi ospita può avviare una nuova partita.',
  menu: 'Menu principale',
  keys_hint: 'WASD muovi · Spazio aggancia · X sgancia · B costruisci',
  touch_hint: 'Trascina il dito sul lato sinistro per remare.',
};

export function t(key, vars) {
  let s = S[key];
  if (s === undefined) return key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}
