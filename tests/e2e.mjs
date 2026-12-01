// Prova nel browser (Playwright + Chromium). Avviare prima un server statico:
//   python3 -m http.server 8080
// poi: node tests/e2e.mjs [http://localhost:8080] [cartella-screenshot]
// Parametri extra dell'URL (es. per un server PeerJS locale) via env E2E_QUERY.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright'); // installato globalmente o in node_modules

const BASE = process.argv[2] || 'http://localhost:8080';
const SHOTS = process.argv[3] || null;
const QUERY = process.env.E2E_QUERY || 'net=local';
const errors = [];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });

async function open(name) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  await page.goto(`${BASE}/?${QUERY}`);
  await page.fill('#name', name);
  return page;
}
const shot = async (page, file) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${file}` }); };
const hold = async (page, key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };

// ---- 1. Partita da solo ----
{
  const page = await open('Solo');
  await shot(page, '01-menu.png');
  await page.click('#btn-solo');
  await page.waitForSelector('#hud:not([hidden])');
  const x0 = await page.evaluate(() => window.__isola.sim.rafts[0].x);
  await hold(page, 'd', 2500);
  const x1 = await page.evaluate(() => window.__isola.sim.rafts[0].x);
  assert.ok(x1 - x0 > 60, `la zattera avanza (${x0} -> ${x1})`);
  // Dà risorse e costruisce una vela e una piattaforma da tastiera
  await page.evaluate(() => { const r = window.__isola.sim.rafts[0]; r.inv.w = 20; r.inv.r = 10; });
  await page.keyboard.press('2');
  await page.keyboard.press('1');
  await page.keyboard.press('b');
  await page.waitForTimeout(400);
  const tiles = await page.evaluate(() => window.__isola.sim.rafts[0].tiles.map(t => t.eq).join(','));
  assert.ok(tiles.includes('v'), 'vela costruita: ' + tiles);
  assert.equal(tiles.split(',').length, 5);
  await shot(page, '02-solo.png');
  await page.close();
  console.log('ok - partita da solo');
}

// ---- 2. Due giocatori ----
{
  const host = await open('Anna');
  await host.click('#btn-create');
  await host.waitForSelector('#screen-lobby:not([hidden])', { timeout: 20000 });
  const code = (await host.textContent('#lobby-code')).trim();
  assert.match(code, /^[A-Z]{5}$/);

  const guest = await open('Bruno');
  await guest.fill('#code', code);
  await guest.click('#btn-join');
  await guest.waitForSelector('#screen-lobby:not([hidden])', { timeout: 20000 });
  await host.waitForFunction(() => document.querySelectorAll('#lobby-players li').length === 2);
  await shot(host, '03-lobby.png');

  await host.click('#btn-start');
  await guest.waitForSelector('#hud:not([hidden])');
  await host.waitForSelector('#hud:not([hidden])');

  const guestRaftX = () => host.evaluate(() => {
    const s = window.__isola.sim; const p = s.player('p1'); return s.raft(p.raft).x;
  });
  const gx0 = await guestRaftX();
  await guest.bringToFront();
  await hold(guest, 'ArrowRight', 2500);
  const gx1 = await guestRaftX();
  assert.ok(gx1 - gx0 > 60, `l'ospite muove la sua zattera (${gx0} -> ${gx1})`);

  // Il client vede le stesse zattere dell'host
  const seen = await guest.evaluate(() => window.__isola.view.latest().rafts.length);
  assert.equal(seen, 2);

  // Aggancio: avvicina le zattere sull'host, poi l'ospite preme Spazio
  await host.evaluate(() => {
    const s = window.__isola.sim;
    const a = s.raft(s.player('p0').raft), b = s.raft(s.player('p1').raft);
    b.x = a.x; b.y = a.y + 2 * 48 + 12; b.vx = a.vx = 0; b.vy = a.vy = 0;
  });
  await guest.keyboard.press(' ');
  await host.waitForFunction(() => {
    const s = window.__isola.sim;
    return s.raft(s.player('p0').raft).g === s.raft(s.player('p1').raft).g;
  }, null, { timeout: 3000 });
  await guest.waitForFunction(() => !document.getElementById('btn-unlink').hidden, null, { timeout: 3000 });
  await guest.waitForTimeout(500);
  await shot(guest, '04-ospite-agganciato.png');

  // Raccolta: il client vede sparire il rottame raccolto
  const picked = await host.evaluate(() => {
    const s = window.__isola.sim;
    const r = s.raft(s.player('p0').raft);
    const d = s.world.debris.find((d, i) => s.alive[i] && d.x > r.x + 200);
    d.x; // rottame più vicino davanti
    // sposta la zattera sopra il rottame
    const dx = d.x - r.x - 48, dy = d.y - r.y - 48;
    for (const rr of s.rafts.filter(q => q.g === r.g)) { rr.x += dx; rr.y += dy; }
    return d.id;
  });
  await guest.waitForFunction(id => window.__isola.alive[id] === 0, picked, { timeout: 3000 });

  // Fine partita: entrambi sull'isola
  await host.evaluate(() => {
    const s = window.__isola.sim;
    for (const r of s.rafts) r.x += 18000 - r.x - 40;
  });
  await guest.waitForSelector('#screen-end:not([hidden])', { timeout: 5000 });
  await host.waitForSelector('#screen-end:not([hidden])', { timeout: 5000 });
  const title = await guest.textContent('#end-title');
  assert.equal(title, 'Tutti in salvo!');
  await shot(guest, '05-fine.png');

  // Nuova partita: tutti tornano nella stanza
  await host.click('#btn-again');
  await guest.waitForSelector('#screen-lobby:not([hidden])', { timeout: 5000 });
  console.log('ok - due giocatori: stanza, movimento, aggancio, raccolta, fine, nuova partita');

  // L'host chiude: l'ospite viene avvisato
  await host.close();
  await guest.waitForSelector('#screen-menu:not([hidden])', { timeout: 20000 });
  assert.match(await guest.textContent('#menu-error'), /chiuso/);
  console.log('ok - uscita dell\'host gestita');
  await guest.close();
}

// ---- 3. Telefono (touch) ----
{
  const phone = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await phone.newPage();
  page.on('pageerror', e => errors.push(`telefono: ${e.message}`));
  await page.goto(`${BASE}/?${QUERY}`);
  await shot(page, '06-telefono-menu.png');
  await page.click('#btn-solo');
  await page.waitForSelector('#hud:not([hidden])');
  const x0 = await page.evaluate(() => window.__isola.sim.rafts[0].x);
  const cdp = await phone.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 100, 500);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', 100 + i * 6, 500); await page.waitForTimeout(20); }
  await page.waitForTimeout(2000);
  await shot(page, '07-telefono-gioco.png');
  await touch('touchEnd');
  const x1 = await page.evaluate(() => window.__isola.sim.rafts[0].x);
  assert.ok(x1 - x0 > 50, `joystick touch (${x0} -> ${x1})`);
  console.log('ok - controlli touch');
  await phone.close();
}

await browser.close();
const relevant = errors.filter(e => !/favicon/.test(e));
assert.deepEqual(relevant, [], 'nessun errore nella console');
console.log('tutte le prove nel browser superate');
