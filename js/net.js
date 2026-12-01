// Rete: chi ospita è il "server", gli altri si collegano a lui.
// Due trasporti con la stessa interfaccia:
//  - PeerJS (WebRTC peer-to-peer, per giocare online)
//  - BroadcastChannel (?net=local: più schede dello stesso browser, per i test)

const PREFIX = 'isola-deriva-v1-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // niente I/O per evitare confusione

export function randomCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

export function cleanCode(text) {
  return String(text || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
}

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const opts = { debug: 0 };
  if (q.get('peerhost')) {
    opts.host = q.get('peerhost');
    opts.port = Number(q.get('peerport') || 9000);
    opts.path = q.get('peerpath') || '/';
    opts.secure = q.get('peersecure') === '1';
  }
  return opts;
}

export function netMode() {
  return new URLSearchParams(location.search).get('net') === 'local' ? 'local' : 'peer';
}

function emitter() {
  const handlers = {};
  return {
    on(name, fn) { (handlers[name] ||= []).push(fn); },
    emit(name, ...args) { for (const fn of handlers[name] || []) fn(...args); },
  };
}

// ---------- Host ----------
// Restituisce { code, send(peer,msg), broadcast(msg), on('join'|'msg'|'leave'), close() }
export async function hostRoom() {
  return netMode() === 'local' ? hostLocal() : hostPeer();
}

async function hostPeer() {
  if (typeof Peer === 'undefined') throw new Error('peerjs');
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = randomCode();
    try {
      return await new Promise((resolve, reject) => {
        const ev = emitter();
        const conns = new Map();
        const peer = new Peer(PREFIX + code, peerOptions());
        let opened = false;
        peer.on('open', () => {
          opened = true;
          resolve({
            code,
            on: ev.on,
            send(id, msg) { const c = conns.get(id); if (c && c.open) c.send(msg); },
            broadcast(msg) { for (const c of conns.values()) if (c.open) c.send(msg); },
            kick(id) { const c = conns.get(id); if (c) setTimeout(() => c.close(), 300); },
            close() { peer.destroy(); },
          });
        });
        peer.on('connection', conn => {
          conn.on('open', () => { conns.set(conn.peer, conn); ev.emit('join', conn.peer); });
          conn.on('data', msg => ev.emit('msg', conn.peer, msg));
          const gone = () => {
            if (conns.get(conn.peer) === conn) { conns.delete(conn.peer); ev.emit('leave', conn.peer); }
          };
          conn.on('close', gone);
          conn.on('error', gone);
        });
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
        peer.on('error', err => {
          if (!opened) { peer.destroy(); reject(err); }
          else ev.emit('error', err);
        });
      });
    } catch (err) {
      if (err && err.type === 'unavailable-id') continue; // codice già in uso
      throw err;
    }
  }
  throw new Error('unavailable-id');
}

function hostLocal() {
  const code = randomCode();
  const ch = new BroadcastChannel(PREFIX + code);
  const ev = emitter();
  const peers = new Set();
  ch.onmessage = e => {
    const m = e.data;
    if (m.to !== 'host') return;
    if (m.type === 'join') {
      peers.add(m.from);
      ch.postMessage({ to: m.from, type: 'welcome' });
      ev.emit('join', m.from);
    } else if (m.type === 'leave') {
      if (peers.delete(m.from)) ev.emit('leave', m.from);
    } else if (m.type === 'msg' && peers.has(m.from)) {
      ev.emit('msg', m.from, m.msg);
    }
  };
  let closed = false;
  addEventListener('pagehide', () => { if (!closed) ch.postMessage({ to: '*', type: 'close' }); });
  return Promise.resolve({
    code,
    on: ev.on,
    send(id, msg) { ch.postMessage({ to: id, type: 'msg', msg }); },
    broadcast(msg) { for (const id of peers) ch.postMessage({ to: id, type: 'msg', msg }); },
    kick(id) { setTimeout(() => ch.postMessage({ to: id, type: 'close' }), 300); },
    close() { if (closed) return; closed = true; ch.postMessage({ to: '*', type: 'close' }); ch.close(); },
  });
}

// ---------- Client ----------
// Restituisce { send(msg), on('msg'|'close'), close() }
export async function joinRoom(code) {
  return netMode() === 'local' ? joinLocal(code) : joinPeer(code);
}

function joinPeer(code) {
  if (typeof Peer === 'undefined') return Promise.reject(new Error('peerjs'));
  return new Promise((resolve, reject) => {
    const ev = emitter();
    const peer = new Peer(peerOptions());
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; peer.destroy(); reject(Object.assign(new Error('timeout'), { type: 'timeout' })); }
    }, 15000);
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => {
        done = true; clearTimeout(timer);
        resolve({
          on: ev.on,
          send(msg) { if (conn.open) conn.send(msg); },
          close() { peer.destroy(); },
        });
      });
      conn.on('data', msg => ev.emit('msg', msg));
      conn.on('close', () => ev.emit('close'));
      conn.on('error', () => ev.emit('close'));
    });
    peer.on('error', err => {
      if (!done) { done = true; clearTimeout(timer); peer.destroy(); reject(err); }
      else ev.emit('close');
    });
  });
}

function joinLocal(code) {
  return new Promise((resolve, reject) => {
    const id = 'c' + Math.random().toString(36).slice(2, 9);
    const ch = new BroadcastChannel(PREFIX + code);
    const ev = emitter();
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; closed = true; ch.close(); reject(Object.assign(new Error('peer-unavailable'), { type: 'peer-unavailable' })); }
    }, 2000);
    ch.onmessage = e => {
      const m = e.data;
      if (m.to !== id && m.to !== '*') return;
      if (m.type === 'welcome' && !done) {
        done = true; clearTimeout(timer);
        resolve({
          on: ev.on,
          send(msg) { ch.postMessage({ to: 'host', from: id, type: 'msg', msg }); },
          close() {
            if (closed) return;
            closed = true;
            ch.postMessage({ to: 'host', from: id, type: 'leave' });
            ch.close();
          },
        });
      } else if (m.type === 'msg') {
        ev.emit('msg', m.msg);
      } else if (m.type === 'close') {
        ev.emit('close');
      }
    };
    let closed = false;
    addEventListener('pagehide', () => { if (!closed) ch.postMessage({ to: 'host', from: id, type: 'leave' }); });
    ch.postMessage({ to: 'host', from: id, type: 'join' });
  });
}
