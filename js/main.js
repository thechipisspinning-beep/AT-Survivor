// Flusso dell'applicazione: menu, stanza, partita, fine.

import { COLORS, MAX_PLAYERS, NET, BUILD, BUILD_ORDER, RESOURCES } from './config.js';
import { Sim, generateWorld, canAfford } from './sim.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { hostRoom, joinRoom, cleanCode } from './net.js';
import { t, ITEM_NAMES, ITEM_ICONS, BUILD_NAMES, BUILD_DESC } from './strings.js';

const $ = id => document.getElementById(id);
const DT = 1 / NET.tickHz;

const canvas = $('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas, $('joy'), $('knob'));

// ---------- Testi statici ----------
document.title = t('title');
for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = t(el.dataset.t);
for (const el of document.querySelectorAll('[data-ph]')) el.placeholder = t(el.dataset.ph);
$('how-list').innerHTML = t('how').map(s => `<li>${s}</li>`).join('');

// ---------- Stato dell'applicazione ----------
const app = {
  mode: null,          // 'solo' | 'host' | 'client'
  net: null,
  myId: null,
  code: null,
  lobby: [],           // [{ id, name, color, peer }]
  peerToId: new Map(),
  nextId: 1,
  sim: null,
  world: null,
  alive: null,
  view: null,
  meta: {},
  running: false,
  ended: false,
  timer: null,
  acc: 0,
  lastTick: 0,
  tick: 0,
  pend: { ev: [], rm: [] },
  lastSent: { x: 0, y: 0, at: 0 },
};

const demoWorld = generateWorld(12345);
const demoAlive = new Uint8Array(demoWorld.debris.length).fill(1);

// ---------- Interpolazione degli snapshot ----------
class View {
  constructor(delay) { this.buf = []; this.delay = delay; }
  push(s) {
    s._at = performance.now();
    this.buf.push(s);
    if (this.buf.length > 40) this.buf.shift();
  }
  latest() { return this.buf[this.buf.length - 1] || null; }
  get(now) {
    const b = this.buf;
    if (!b.length) return null;
    const t = now - this.delay;
    let j = b.length - 1;
    while (j > 0 && b[j - 1]._at > t) j--;
    if (j === 0 || b[j]._at <= t) return b[j];
    const a = b[j - 1], c = b[j];
    const f = Math.max(0, Math.min(1, (t - a._at) / Math.max(1, c._at - a._at)));
    const lerp = (x, y) => x + (y - x) * f;
    const ra = new Map(a.rafts.map(r => [r.id, r]));
    const pa = new Map(a.pl.map(p => [p.id, p]));
    return {
      ...c,
      storm: lerp(a.storm, c.storm),
      rafts: c.rafts.map(r => {
        const o = ra.get(r.id);
        return o ? { ...r, x: lerp(o.x, r.x), y: lerp(o.y, r.y) } : r;
      }),
      pl: c.pl.map(p => {
        const o = pa.get(p.id);
        return o && o.st === 'swim' && p.st === 'swim' ? { ...p, x: lerp(o.x, p.x), y: lerp(o.y, p.y) } : p;
      }),
    };
  }
}

// ---------- Schermate ----------
function show(name) {
  for (const id of ['menu', 'lobby', 'end', 'busy']) $('screen-' + id).hidden = id !== name;
  $('hud').hidden = !(name === 'game' || name === 'end');
  input.enabled = name === 'game';
  if (name !== 'game') $('buildmenu').hidden = true;
}

function busy(text) {
  $('busy-text').textContent = text;
  show('busy');
}

function menuError(text) {
  $('menu-error').textContent = text || '';
  show('menu');
}

function playerName() {
  const n = $('name').value.trim().slice(0, 14);
  return n || t('name_default');
}

function cleanName(n) {
  return String(n || '').replace(/[<>&"']/g, '').trim().slice(0, 14) || t('name_default');
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

try { $('name').value = localStorage.getItem('isola.nome') || ''; } catch { /* storage non disponibile */ }
$('name').addEventListener('change', () => {
  try { localStorage.setItem('isola.nome', $('name').value.trim()); } catch { /* ignora */ }
});
const qs = new URLSearchParams(location.search);
if (qs.get('stanza')) $('code').value = cleanCode(qs.get('stanza'));

function errorText(err) {
  const type = err && (err.type || err.message);
  if (type === 'peerjs') return t('err_peerjs');
  if (type === 'peer-unavailable') return t('err_not_found');
  if (type === 'timeout') return t('err_timeout');
  return t('err_network');
}

function reset() {
  clearInterval(app.timer);
  if (app.net) { try { app.net.close(); } catch { /* già chiusa */ } }
  Object.assign(app, {
    mode: null, net: null, myId: null, code: null, lobby: [], peerToId: new Map(), nextId: 1,
    sim: null, world: null, alive: null, view: null, meta: {}, running: false, ended: false, timer: null,
  });
  $('toasts').innerHTML = '';
  lastSeen.clear();
  hostSeen = 0;
}

// ---------- Menu ----------
$('btn-solo').onclick = () => {
  reset();
  app.mode = 'solo';
  app.myId = 'p0';
  app.lobby = [{ id: 'p0', name: playerName(), color: COLORS[0] }];
  beginGame(randomSeed(), app.lobby, true);
};

$('btn-create').onclick = async () => {
  reset();
  busy(t('connecting'));
  try {
    const net = await hostRoom();
    app.net = net;
    app.mode = 'host';
    app.code = net.code;
    app.myId = 'p0';
    app.lobby = [{ id: 'p0', name: playerName(), color: COLORS[0], peer: null }];
    net.on('msg', onHostMessage);
    net.on('leave', onHostLeave);
    showLobby();
  } catch (err) {
    reset();
    menuError(errorText(err));
  }
};

$('btn-join').onclick = async () => {
  const code = cleanCode($('code').value);
  if (code.length !== 5) { $('menu-error').textContent = t('err_code'); return; }
  reset();
  busy(t('connecting'));
  try {
    const net = await joinRoom(code);
    app.net = net;
    app.mode = 'client';
    app.code = code;
    hostSeen = performance.now();
    net.on('msg', onClientMessage);
    net.on('close', () => {
      if (app.net !== net) return;
      reset();
      menuError(t('err_host_left'));
    });
    net.send({ t: 'hello', name: playerName() });
  } catch (err) {
    reset();
    menuError(errorText(err));
  }
};
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join').click(); });

// ---------- Stanza ----------
function shareLink() {
  const q = new URLSearchParams(location.search);
  q.set('stanza', app.code);
  return location.origin + location.pathname + '?' + q.toString();
}

function showLobby() {
  $('lobby-code').textContent = app.code;
  $('lobby-link').hidden = app.mode !== 'host';
  $('btn-start').hidden = app.mode !== 'host';
  $('lobby-wait').hidden = app.mode === 'host';
  $('lobby-players').innerHTML = app.lobby.map(p =>
    `<li><span class="dot" style="background:${p.color}"></span>${esc(p.name)}` +
    `${p.id === app.myId ? ` <em>(${t('you')})</em>` : ''}${p.id === 'p0' ? ` <em>· ${t('host')}</em>` : ''}</li>`
  ).join('');
  show('lobby');
}

$('btn-copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(shareLink());
    toast(t('copied'));
  } catch {
    prompt('Link', shareLink());
  }
};
$('btn-leave').onclick = () => { reset(); show('menu'); };
$('btn-start').onclick = () => {
  if (app.mode !== 'host' || app.running) return;
  const seed = randomSeed();
  const players = app.lobby.map(({ id, name, color }) => ({ id, name, color }));
  app.net.broadcast({ t: 'start', seed, players });
  beginGame(seed, players, true);
};

function broadcastLobby() {
  const players = app.lobby.map(({ id, name, color }) => ({ id, name, color }));
  for (const p of app.lobby) {
    if (p.peer) app.net.send(p.peer, { t: 'lobby', code: app.code, players, you: p.id });
  }
  if (!app.running) showLobby();
}

function onHostMessage(peer, m) {
  if (!m || typeof m !== 'object') return;
  lastSeen.set(peer, performance.now());
  if (m.t === 'ping') return;
  if (m.t === 'hello') {
    if (app.peerToId.has(peer)) return;
    if (app.running) { app.net.send(peer, { t: 'started' }); app.net.kick(peer); return; }
    if (app.lobby.length >= MAX_PLAYERS) { app.net.send(peer, { t: 'full' }); app.net.kick(peer); return; }
    const used = new Set(app.lobby.map(p => p.color));
    const id = 'p' + app.nextId++;
    app.lobby.push({ id, name: cleanName(m.name), color: COLORS.find(c => !used.has(c)), peer });
    app.peerToId.set(peer, id);
    broadcastLobby();
    return;
  }
  const pid = app.peerToId.get(peer);
  if (!pid || !app.running || !app.sim) return;
  if (m.t === 'in') app.sim.setInput(pid, m.x, m.y);
  else if (m.t === 'act' && ['link', 'unlink', 'build'].includes(m.a)) app.sim.action(pid, m.a, m.arg);
}

function onHostLeave(peer) {
  lastSeen.delete(peer);
  const pid = app.peerToId.get(peer);
  if (!pid) return;
  app.peerToId.delete(peer);
  app.lobby = app.lobby.filter(p => p.id !== pid);
  if (app.sim && app.running) app.sim.removePlayer(pid);
  broadcastLobby();
}

function onClientMessage(m) {
  if (!m || typeof m !== 'object') return;
  hostSeen = performance.now();
  if (m.t === 'ping') return;
  if (m.t === 'lobby') {
    app.myId = m.you;
    app.lobby = m.players;
    if (!app.running || app.ended) {
      app.running = false;
      showLobby();
    }
  } else if (m.t === 'full' || m.t === 'started') {
    const text = t(m.t === 'full' ? 'err_full' : 'err_started');
    reset();
    menuError(text);
  } else if (m.t === 'start') {
    beginGame(m.seed, m.players, false);
  } else if (m.t === 's' && app.running && app.view) {
    for (const id of m.rm || []) if (id >= 0 && id < app.alive.length) app.alive[id] = 0;
    delete m.t;
    app.view.push(m);
    handleEvents(m.ev || []);
    if (m.over && !app.ended) endGame(m.res);
  }
}

// ---------- Battito: WebRTC non sempre segnala subito chi chiude la pagina ----------
const lastSeen = new Map();
let hostSeen = 0;
const TIMEOUT_MS = 9000;
setInterval(() => {
  const now = performance.now();
  if (!app.net) return;
  if (app.mode === 'host') {
    app.net.broadcast({ t: 'ping' });
    for (const [peer, at] of lastSeen) {
      if (now - at > TIMEOUT_MS) { app.net.kick(peer); onHostLeave(peer); }
    }
  } else if (app.mode === 'client') {
    app.net.send({ t: 'ping' });
    if (hostSeen && now - hostSeen > TIMEOUT_MS) {
      reset();
      menuError(t('err_host_left'));
    }
  }
}, 2000);
addEventListener('pagehide', () => { if (app.net) { try { app.net.close(); } catch { /* già chiusa */ } } });

// ---------- Partita ----------
function randomSeed() { return Math.floor(Math.random() * 2 ** 31); }

function beginGame(seed, players, authoritative) {
  clearInterval(app.timer);
  app.meta = {};
  for (const p of players) app.meta[p.id] = { name: p.name, color: p.color };
  app.running = true;
  app.ended = false;
  app.tick = 0;
  app.pend = { ev: [], rm: [] };
  $('toasts').innerHTML = '';
  renderer.cam.init = false;
  if (authoritative) {
    app.sim = new Sim(seed, players);
    app.world = app.sim.world;
    app.alive = app.sim.alive;
    app.view = new View(DT * 1000 * 1.2);
    app.view.push(app.sim.snapshot());
    app.acc = 0;
    app.lastTick = performance.now();
    app.timer = setInterval(hostTick, 1000 / NET.tickHz);
  } else {
    app.sim = null;
    app.world = generateWorld(seed);
    app.alive = new Uint8Array(app.world.debris.length).fill(1);
    app.view = new View(140);
  }
  show('game');
  toast(t(matchMedia('(pointer: coarse)').matches ? 'touch_hint' : 'keys_hint'), 5000);
}

function hostTick() {
  const sim = app.sim;
  if (!sim || !app.running) return;
  const now = performance.now();
  app.acc = Math.min(0.25, app.acc + (now - app.lastTick) / 1000);
  app.lastTick = now;
  while (app.acc >= DT && !app.ended) {
    app.acc -= DT;
    const v = input.vector();
    sim.setInput(app.myId, v.x, v.y);
    sim.step(DT);
    app.tick++;
    const ev = sim.takeEvents(), rm = sim.takeRemoved();
    handleEvents(ev);
    const snap = sim.snapshot();
    app.view.push(snap);
    if (app.net) {
      app.pend.ev.push(...ev);
      app.pend.rm.push(...rm);
      if (app.tick % NET.snapEvery === 0 || sim.over) {
        app.net.broadcast({ t: 's', ...snap, ev: app.pend.ev, rm: app.pend.rm });
        app.pend = { ev: [], rm: [] };
      }
    }
    if (sim.over) endGame(sim.results);
  }
}

function doAction(a, arg) {
  if (!app.running || app.ended) return;
  if (app.sim) app.sim.action(app.myId, a, arg);
  else if (app.net) app.net.send({ t: 'act', a, arg });
}

input.onAction = name => {
  if (name === 'menu') toggleBuildMenu();
  else if (name === 'closemenu') $('buildmenu').hidden = true;
  else if (name === 'link' || name === 'unlink') doAction(name);
  else if (name.startsWith('build')) doAction('build', BUILD_ORDER[Number(name.slice(5)) - 1]);
};

function endGame(res) {
  app.ended = true;
  clearInterval(app.timer);
  input.enabled = false;
  const list = (res && res.players) || [];
  const saved = list.filter(p => p.st === 'saved').length;
  $('end-title').textContent = t(saved === list.length && saved ? 'end_title_win' : saved ? 'end_title_some' : 'end_title_none');
  const secs = res ? res.time : 0;
  $('end-time').textContent = t('end_time', { m: Math.floor(secs / 60), s: secs % 60 });
  $('end-players').innerHTML = list.map(p =>
    `<li><span class="dot" style="background:${p.color}"></span>${esc(p.name)} — ` +
    `<b class="st-${p.st}">${t('st_' + p.st)}</b></li>`
  ).join('');
  $('btn-again').hidden = app.mode === 'client';
  $('end-wait').hidden = app.mode !== 'client';
  setTimeout(() => { if (app.ended) show('end'); }, 1200);
}

$('btn-again').onclick = () => {
  if (app.mode === 'solo') {
    beginGame(randomSeed(), app.lobby, true);
  } else if (app.mode === 'host') {
    app.running = false;
    app.ended = false;
    app.sim = null;
    broadcastLobby();
  }
};
$('btn-menu').onclick = () => { reset(); show('menu'); };

// ---------- Interfaccia di gioco ----------
const buildList = $('buildlist');
buildList.innerHTML = BUILD_ORDER.map((k, i) => {
  const cost = Object.entries(BUILD[k].cost).map(([r, n]) => `${n}${ITEM_ICONS[r]}`).join(' ');
  return `<button data-build="${k}"><span class="key">${i + 1}</span><b>${BUILD_NAMES[k]}</b>` +
    `<span class="cost">${cost}</span><small>${BUILD_DESC[k]}</small></button>`;
}).join('');
buildList.addEventListener('click', e => {
  const b = e.target.closest('[data-build]');
  if (b) doAction('build', b.dataset.build);
});
function toggleBuildMenu() { $('buildmenu').hidden = !$('buildmenu').hidden; }
$('btn-build').onclick = toggleBuildMenu;
$('btn-closebuild').onclick = () => { $('buildmenu').hidden = true; };
$('btn-link').onclick = () => doAction('link');
$('btn-unlink').onclick = () => doAction('unlink');
for (const id of ['btn-build', 'btn-link', 'btn-unlink']) {
  $(id).addEventListener('pointerdown', e => e.stopPropagation());
}

function myGroupInfo(state) {
  const me = state && state.pl.find(p => p.id === app.myId);
  if (!me) return { me: null };
  const raft = me.r != null ? state.rafts.find(r => r.id === me.r) : null;
  if (!raft) return { me };
  const rafts = state.rafts.filter(r => r.g === raft.g);
  const inv = { w: 0, r: 0, f: 0, a: 0 };
  for (const r of rafts) for (const k of RESOURCES) inv[k] += r.inv[k];
  return { me, raft, rafts, inv, g: raft.g };
}

let hudAt = 0;
function updateHud(state, now) {
  if (now - hudAt < 120) return;
  hudAt = now;
  const { me, raft, rafts, inv } = myGroupInfo(state);
  if (!me) return;
  setBar('bar-health', me.h);
  setBar('bar-hunger', me.hu);
  setBar('bar-thirst', me.th);
  $('stock').innerHTML = inv
    ? RESOURCES.map(k => `<span title="${ITEM_NAMES[k]}">${ITEM_ICONS[k]} <b>${inv[k]}</b></span>`).join('')
    : '';
  const canAct = me.st === 'ok' && raft && !raft.sv && !app.ended;
  $('btn-build').hidden = !canAct;
  $('btn-link').hidden = !canAct;
  $('btn-unlink').hidden = !(canAct && rafts.length > 1);
  if (!canAct) $('buildmenu').hidden = true;
  if (inv) {
    for (const b of buildList.querySelectorAll('[data-build]')) {
      b.classList.toggle('poor', !canAfford(inv, BUILD[b.dataset.build].cost));
    }
  }
  let status = '';
  if (me.st === 'swim') status = t('you_swim');
  else if (me.st === 'saved') status = t('you_saved');
  else if (me.st === 'lost') status = t('you_lost');
  else if (raft && raft.x - state.storm < 450) status = t('storm_near');
  $('status').textContent = status;
  $('status').className = me.st === 'ok' && status ? 'warn' : '';
  $('status').hidden = !status;
}

function setBar(id, v) {
  const el = $(id);
  el.style.width = Math.max(0, Math.min(100, v)) + '%';
  el.classList.toggle('low', v < 30);
}

// ---------- Messaggi ----------
function toast(text, ms = 2600) {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), ms);
}

let pickBuf = {}, pickTimer = null;
function handleEvents(list) {
  if (!list.length) return;
  const info = myGroupInfo(app.view && app.view.latest());
  const me = app.myId;
  const nameOf = id => (app.meta[id] ? app.meta[id].name : '?');
  for (const e of list) {
    switch (e.k) {
      case 'pick':
        if (e.g !== info.g) break;
        pickBuf[e.item] = (pickBuf[e.item] || 0) + e.n;
        if (!pickTimer) {
          pickTimer = setTimeout(() => {
            toast(Object.entries(pickBuf).map(([k, n]) => `+${n} ${ITEM_ICONS[k]} ${ITEM_NAMES[k]}`).join('  '), 1800);
            pickBuf = {}; pickTimer = null;
          }, 350);
        }
        break;
      case 'prod': if (e.g === info.g) toast(t('ev_prod', { item: ITEM_ICONS[e.item] + ' ' + ITEM_NAMES[e.item] }), 1800); break;
      case 'hit': if (e.g === info.g) { toast(t('ev_hit')); shake(); } break;
      case 'storm': if (e.g === info.g) { toast(t('ev_storm')); shake(); } break;
      case 'build':
        if (e.p === me) toast(t('ev_build_me', { item: BUILD_NAMES[e.item] }));
        else if (e.g === info.g) toast(t('ev_build_other', { name: nameOf(e.p), item: BUILD_NAMES[e.item] }));
        break;
      case 'link': toast(t('ev_link', { name: nameOf(e.p) })); break;
      case 'unlink': toast(t('ev_unlink', { name: nameOf(e.p) })); break;
      case 'nolink': if (e.p === me) toast(t('ev_nolink')); break;
      case 'poor': if (e.p === me) toast(t('ev_poor')); break;
      case 'nospace': if (e.p === me) toast(t('ev_nospace')); break;
      case 'swim': toast(e.p === me ? t('ev_swim_me') : t('ev_swim_other', { name: nameOf(e.p) }), 3500); break;
      case 'board': toast(t('ev_board', { name: nameOf(e.p) })); break;
      case 'newraft': toast(t('ev_newraft', { name: nameOf(e.p) }), 3000); break;
      case 'saved': toast(t('ev_saved', { name: nameOf(e.p) }), 3500); break;
      case 'lost': toast(t('ev_lost', { name: nameOf(e.p) }), 3500); break;
      case 'left': toast(t('ev_left', { name: nameOf(e.p) })); break;
      case 'eat': if (e.p === me) toast(t('ev_eat'), 1500); break;
      case 'drink': if (e.p === me) toast(t('ev_drink'), 1500); break;
      default: break;
    }
  }
}

function shake() {
  canvas.classList.remove('shake');
  void canvas.offsetWidth;
  canvas.classList.add('shake');
  if (navigator.vibrate) navigator.vibrate(80);
}

// ---------- Ciclo di disegno ----------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const state = app.view && app.view.get(now);
  if (state && (app.running || app.ended)) {
    renderer.draw(state, app.world, app.alive, app.meta, app.myId, now / 1000, dt);
    updateHud(state, now);
    if (app.mode === 'client' && !app.ended) sendInput(now);
  } else {
    // Sfondo animato dietro ai menu
    renderer.cam.x = 2600 + Math.sin(now / 20000) * 600;
    renderer.cam.y = 1100 + Math.cos(now / 26000) * 300;
    renderer.draw({ storm: -1e9, rafts: [], pl: [] }, demoWorld, demoAlive, {}, null, now / 1000, dt, false);
  }
  requestAnimationFrame(frame);
}

function sendInput(now) {
  const v = input.vector();
  const ls = app.lastSent;
  const changed = Math.abs(v.x - ls.x) > 0.03 || Math.abs(v.y - ls.y) > 0.03;
  if ((changed && now - ls.at > 45) || now - ls.at > 400) {
    app.net.send({ t: 'in', x: Math.round(v.x * 100) / 100, y: Math.round(v.y * 100) / 100 });
    app.lastSent = { x: v.x, y: v.y, at: now };
  }
}

show('menu');
requestAnimationFrame(frame);

// Per i test automatici
window.__isola = app;
