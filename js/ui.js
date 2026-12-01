'use strict';
/* Interfaccia (HUD, schermate, carte potenziamento), input e ciclo principale */

const $ = id => document.getElementById(id);
const scr = { title: $('title'), levelup: $('levelup'), pause: $('pause'), dead: $('dead') };
function showScreen(name) { for (const k in scr) scr[k].hidden = k !== name; }
function fmtTime(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }
let bannerTimer = 0;
function banner(txt) {
  const b = $('banner'); b.hidden = true; void b.offsetWidth; b.textContent = txt; b.hidden = false;
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { b.hidden = true; }, 2700);
}
function showBossBar(name) { $('bossname').textContent = name; $('bossbar').hidden = false; }
function hideBossBar() { $('bossbar').hidden = true; }

const hudCache = {};
function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function setW(id, frac) { const v = (clamp(frac, 0, 1) * 100).toFixed(1) + '%'; if (hudCache[id] !== v) { hudCache[id] = v; $(id).style.width = v; } }
function pips(lvl, max) { let s = ''; for (let i = 1; i <= max; i++) s += i <= lvl ? '◆' : '◇'; return s; }
function buildLoadout(el, withPassives) {
  el.textContent = '';
  for (const w of G.weapons) {
    const d = WEAPONS[w.id], div = document.createElement('div'); div.className = 'wp';
    const img = document.createElement('img'); img.src = iconURL(w.id, d.color); img.alt = d.name; img.title = d.name;
    const pp = document.createElement('span'); pp.className = 'pips'; pp.textContent = pips(w.lvl, d.max);
    div.append(img, pp); el.appendChild(div);
  }
  if (withPassives) for (const id in G.passives) {
    if (id === 'repair') continue;
    const d = PASSIVES[id], div = document.createElement('div'); div.className = 'wp pas';
    const img = document.createElement('img'); img.src = iconURL(id, RAR[d.rar].color); img.alt = d.name; img.title = d.name;
    const pp = document.createElement('span'); pp.className = 'pips'; pp.textContent = '×' + G.passives[id];
    div.append(img, pp); el.appendChild(div);
  }
}
function updateHud() {
  if (!G) return;
  setText('lvl', String(G.level)); setText('clock', fmtTime(G.t)); setText('kills', String(G.kills)); setText('score', G.score.toLocaleString('it-IT'));
  setText('hptext', `${Math.ceil(Math.max(0, G.p.hp))} / ${G.p.maxHp}`);
  setW('hpfill', G.p.hp / G.p.maxHp); setW('xpfill', G.xp / G.xpNext);
  if (G.boss) setW('bossfill', G.boss.hp / G.boss.maxHp);
  if (hudCache.build !== G.buildVer) { hudCache.build = G.buildVer; buildLoadout($('loadout'), false); }
  const cool = G.p.dashCd > 0; if (hudCache.dash !== cool) { hudCache.dash = cool; $('dashbtn').classList.toggle('cool', cool); }
}

function startGame() {
  Sound.init(); Sound.intensity = 1; Sound.key = 0;
  G = newGame(); cam.x = 0; cam.y = 0;
  for (const k in hudCache) delete hudCache[k];
  showScreen(null); $('hud').hidden = false; hideBossBar(); $('dashbtn').hidden = !COARSE;
  state = 'play';
  ring(0, 0, COL.cyan, 320, 0.8, 4); wave(0, 0, 0.9, 1, 900); light(0, 0, 400, COL.cyan, 0.6); gridImpulse(0, 0, 1600, 420); Sound.sfx('level');
  banner(SECTORS[0].name);
}

let offered = [];
function openLevelUp() {
  state = 'levelup'; Sound.sfx('level');
  $('banner').hidden = true;
  offered = rollUpgrades();
  $('lvnum').textContent = String(G.level - G.pending + 1);
  const wrap = $('cards'); wrap.textContent = '';
  offered.forEach((u, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card ' + RAR[u.rar].cls; b.id = 'card-' + i;
    let name, desc, tag, lvTxt, color;
    if (u.kind === 'pas') {
      const d = PASSIVES[u.id], st = G.passives[u.id] || 0;
      name = d.name; desc = d.desc; tag = 'MODULO'; color = RAR[u.rar].color;
      lvTxt = d.max < 99 ? pips(st + 1, d.max) : 'consumabile';
    } else {
      const d = WEAPONS[u.id], w = G.weapons.find(x => x.id === u.id), lv = w ? w.lvl + 1 : 1;
      name = d.name; color = d.color;
      tag = w ? 'ARMA' : 'NUOVA ARMA';
      desc = w ? d.up[lv] : d.info;
      lvTxt = pips(lv, d.max);
    }
    b.innerHTML = `<span class="key kb-only">${i + 1}</span><span class="rar"></span><img class="icon" alt=""><span class="name"></span><span class="desc"></span><span class="lv"></span>`;
    b.querySelector('.rar').textContent = `${tag} · ${RAR[u.rar].label}`;
    b.querySelector('.icon').src = iconURL(u.id, color);
    b.querySelector('.name').textContent = name; b.querySelector('.desc').textContent = desc; b.querySelector('.lv').textContent = lvTxt;
    if (u.kind === 'wnew') b.classList.add('isnew');
    b.addEventListener('click', () => choose(i));
    wrap.appendChild(b);
  });
  showScreen('levelup');
  setTimeout(() => { const c = $('card-0'); if (c && !COARSE) c.focus({ preventScroll: true }); }, 50);
}
function choose(i) {
  if (state !== 'levelup' || !offered[i]) return;
  applyUpgrade(offered[i]); G.pending--;
  Sound.sfx('pick');
  const p = G.p;
  ring(p.x, p.y, COL.cyan, 280, 0.6, 5); wave(p.x, p.y, 0.8, 0.7, 900); light(p.x, p.y, 300, COL.cyan, 0.4); gridImpulse(p.x, p.y, 1500, 380);
  for (const e of G.enemies) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) + 0.1; if (d < 260 && mass(e) === 1 && !e.follow) { e.vx += dx / d * 700; e.vy += dy / d * 700; } }
  p.inv = Math.max(p.inv, 0.6);
  if (G.pending > 0) openLevelUp(); else { showScreen(null); state = 'play'; }
}
function pause() {
  if (state !== 'play') return;
  state = 'pause';
  buildLoadout($('build'), true);
  showScreen('pause');
}
function resume() { if (state === 'pause') { showScreen(null); state = 'play'; } }
function showDeath() {
  state = 'dead';
  const best = store.get('ipn.best', 0), isBest = G.score > best;
  if (isBest) store.set('ipn.best', G.score);
  $('d-time').textContent = fmtTime(G.t); $('d-lvl').textContent = String(G.level); $('d-kills').textContent = String(G.kills); $('d-score').textContent = G.score.toLocaleString('it-IT');
  $('newbest').hidden = !isBest;
  $('d-best').textContent = `record: ${Math.max(best, G.score).toLocaleString('it-IT')} pt · settore ${G.bossCount + 1}`;
  buildLoadout($('d-build'), true);
  $('dashbtn').hidden = true; Sound.intensity = 0.5;
  showScreen('dead'); setTimeout(() => $('retry').focus({ preventScroll: true }), 50);
}
function toTitle() {
  state = 'title'; G = null; Sound.intensity = 0; Sound.key = 0; $('hud').hidden = true; $('dashbtn').hidden = true;
  refreshBest(); showScreen('title');
}
function refreshBest() { const b = store.get('ipn.best', 0); $('bestline').textContent = b ? `record: ${b.toLocaleString('it-IT')} pt` : ''; }

$('play').addEventListener('click', startGame);
$('retry').addEventListener('click', startGame);
$('menu').addEventListener('click', toTitle);
$('resume').addEventListener('click', resume);
$('quit').addEventListener('click', () => { if (state === 'pause' && G.p.alive) { showScreen(null); die(); } });
$('dashbtn').addEventListener('pointerdown', e => { e.preventDefault(); tryDash(); });
if (COARSE) $('touchhint').hidden = false;
refreshBest();

addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyM') Sound.toggle();
  if (state === 'play') {
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') tryDash();
    if (e.code === 'KeyP' || e.code === 'Escape') pause();
  } else if (state === 'pause') {
    if (e.code === 'KeyP' || e.code === 'Escape') resume();
  } else if (state === 'levelup') {
    if (e.code === 'Digit1' || e.code === 'Numpad1') choose(0);
    if (e.code === 'Digit2' || e.code === 'Numpad2') choose(1);
    if (e.code === 'Digit3' || e.code === 'Numpad3') choose(2);
  } else if (state === 'title' && e.code === 'Enter') startGame();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

const stage = $('stage');
stage.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || state !== 'play') return;
  if (joy.active) { tryDash(); return; }
  joy.active = true; joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY;
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignorato */ }
});
stage.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; } });
const endJoy = e => { if (e.pointerId === joy.id) { joy.active = false; joy.id = null; } };
stage.addEventListener('pointerup', endJoy); stage.addEventListener('pointercancel', endJoy);

/* ---------------- ciclo principale ---------------- */
let last = performance.now(), perfAcc = 0, perfN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  const time = now / 1000;
  if (state === 'title') { updateAttract(dt); gridUpdate(dt); }
  else if (G) {
    realtime(dt);
    if (state === 'play' || state === 'dying') {
      const sdt = dt * G.timeScale;
      if (state === 'play') update(sdt);
      else { updateEnemies(sdt); updateBullets(sdt); G.enemies = G.enemies.filter(e => !e.dead); updateFx(sdt, G); }
      gridUpdate(sdt);
      const p = G.p, look = 0.12;
      cam.x += (p.x + p.vx * look - cam.x) * Math.min(1, dt * 6); cam.y += (p.y + p.vy * look - cam.y) * Math.min(1, dt * 6);
      Sound.intensity = G.boss ? 3 : G.t > 60 ? 2 : 1;
    } else if (state === 'dead') { updateFx(dt, G); gridUpdate(dt); }
  }
  render(dt, time);
  updateHud();
  // qualità automatica: se il dispositivo fatica riduce la risoluzione interna
  if (state === 'play' && dt > 0) {
    perfAcc += dt; perfN++;
    if (perfN >= 120) {
      if (perfAcc / perfN > 1 / 42 && QUALITY > 0.56) { QUALITY = Math.max(0.55, QUALITY * 0.8); resize(); }
      perfAcc = 0; perfN = 0;
    }
  }
}
requestAnimationFrame(frame);

// accesso per i test automatici
window.__ipn = { get state() { return state; }, get game() { return G; }, choose, startGame, get gl() { return GL_ON && POST.ok; } };
