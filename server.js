// Voltéa – serveur de jeu multijoueur
// Lancement : npm install puis npm start
// Variables d'environnement :
//   PORT        port d'écoute (Render le fournit tout seul)
//   HOST_CODE   code du panneau animateur (par défaut : voltea)
//   PUBLIC_URL  adresse publique du jeu, pour le QR code (facultatif)

const express = require('express');
const http = require('http');
const path = require('path');
const os = require('os');
const QRCode = require('qrcode');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const HOST_CODE = process.env.HOST_CODE || 'voltea';
const NCH = require('./public/game.js').CH.length; // nombre de chapitres

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 4e6 });

app.use(express.static(path.join(__dirname, 'public')));
app.get(['/animateur', '/ecran'], (req, res) => res.sendFile(path.join(__dirname, 'public', 'host.html')));

function lanIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list || []) if (n.family === 'IPv4' && !n.internal) return n.address;
  }
  return null;
}
function publicUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0];
  if (/^(localhost|127\.)/.test(host)) {
    const ip = lanIp();
    if (ip) return `http://${ip}:${PORT}`;
  }
  return `${proto}://${host}`;
}
// ---------- images envoyées depuis la télécommande (gardées en mémoire) ----------
const IMGS = new Map();
app.get('/img/:id', (req, res) => {
  const im = IMGS.get(req.params.id);
  if (!im) return res.status(404).end();
  res.set('Cache-Control', 'public, max-age=86400').type(im.type).send(im.buf);
});
const imgPath = id => (typeof id === 'string' && IMGS.has(id) ? '/img/' + id : '');
app.get('/url', (req, res) => res.json({ url: publicUrl(req) }));
const sendPin = () => { for (const s of io.sockets.sockets.values()) if (s.data.host) s.emit('pin', S.pin); };
app.get('/qr.svg', async (req, res) => {
  try {
    const svg = await QRCode.toString(publicUrl(req) + '/?pin=' + S.pin, { type: 'svg', margin: 1, color: { dark: '#10161c', light: '#ffffff' } });
    res.type('image/svg+xml').send(svg);
  } catch (e) { res.status(500).end(); }
});

// ---------- état de la partie ----------
const rid = () => Math.random().toString(36).slice(2, 10);
const newPin = () => String(Math.floor(100000 + Math.random() * 900000));
const fresh = () => ({ gid: rid(), pin: newPin(), view: { tab: 'rank', focus: '' }, miracles: {}, timer: 60, deadline: 0, phase: 'lobby', ch: -1, events: [], players: {} });
let S = fresh();

const int = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const clean = (s, n = 24) => String(s == null ? '' : s)
  .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩<>]/g, '')
  .trim().slice(0, n);

function pub() {
  return {
    gid: S.gid, view: S.view, miracles: S.miracles, timer: S.timer, deadline: S.deadline, now: Date.now(), phase: S.phase, ch: S.ch, events: S.events,
    players: Object.values(S.players).map(p => ({ id: p.id, name: p.name, logo: p.logo, picks: p.picks, online: p.sockets > 0 }))
  };
}
let bcTimer = null;
function broadcast() {
  clearTimeout(bcTimer);
  bcTimer = setTimeout(() => io.emit('state', pub()), 60);
}

let voteTimer = null;
function armAt(t) {
  clearTimeout(voteTimer);
  const ch = S.ch, gid = S.gid;
  voteTimer = setTimeout(() => {
    if (S.gid === gid && S.phase === 'q' && S.ch === ch) { S.phase = 'reveal'; S.deadline = 0; broadcast(); }
  }, Math.max(0, t - Date.now()));
}
function arm() {
  clearTimeout(voteTimer);
  S.deadline = S.timer ? Date.now() + S.timer * 1000 : 0;
  if (S.deadline) armAt(S.deadline);
}

io.on('connection', sock => {
  sock.on('hello', (d = {}) => {
    const secret = d.secret;
    if (typeof secret !== 'string' || secret.length < 10 || secret.length > 64) return;
    sock.data.secret = secret;
    const p = S.players[secret];
    if (p && !sock.data.counted) { p.sockets++; sock.data.counted = true; }
    sock.emit('you', { id: p ? p.id : null });
    sock.emit('state', pub());
    if (p) broadcast();
  });

  sock.on('join', (d = {}) => {
    const sec = sock.data.secret;
    if (!sec) return;
    const name = clean(d.name);
    if (!name) return;
    const logo = { i: int(d.logo && d.logo.i, 0, 7), c: int(d.logo && d.logo.c, 0, 7) };
    let p = S.players[sec];
    if (!p) {
      if (String(d.pin || '').trim() !== S.pin) { sock.emit('join:bad'); return; }
      if (Object.keys(S.players).length >= 200) return;
      p = S.players[sec] = { id: rid(), name, logo, picks: {}, sockets: 1 };
      sock.data.counted = true;
    } else {
      p.name = name; p.logo = logo;
      if (!sock.data.counted) { p.sockets++; sock.data.counted = true; }
    }
    sock.emit('you', { id: p.id });
    broadcast();
  });

  sock.on('pick', (d = {}) => {
    const p = S.players[sock.data.secret];
    if (!p || S.phase !== 'q' || d.ch !== S.ch || !(['A', 'B', 'C', 'D'].includes(d.k) || (d.k === 'M' && S.miracles[S.ch]))) return;
    p.picks[S.ch] = d.k;
    broadcast();
  });

  sock.on('host', (d = {}) => {
    if (d.code === HOST_CODE) { sock.data.host = true; sock.emit('host:ok'); sock.emit('pin', S.pin); sock.emit('state', pub()); }
    else sock.emit('host:no');
  });

  const H = (ev, fn) => sock.on(ev, (d) => { if (sock.data.host) { fn(d || {}); broadcast(); } });
  H('h:start', () => { S.phase = 'q'; S.ch = 0; arm(); });
  H('h:reveal', () => { if (S.phase === 'q') { S.phase = 'reveal'; S.deadline = 0; } });
  H('h:next', () => {
    if (S.phase === 'q') { S.phase = 'reveal'; S.deadline = 0; return; }
    if (S.ch >= NCH - 1) { S.phase = 'end'; S.deadline = 0; } else { S.ch++; S.phase = 'q'; arm(); }
  });
  H('h:end', () => { S.phase = 'end'; S.deadline = 0; if (S.ch < 0) S.ch = 0; });
  H('h:timer', (d) => { S.timer = [0, 20, 30, 45, 60, 90, 120].includes(+d.s) ? +d.s : 60; });
  H('h:more', () => { if (S.phase === 'q' && S.deadline) { S.deadline += 15000; armAt(S.deadline); } });
  H('h:event', (d) => {
    const text = clean(d.text, 120);
    if (!text) return;
    const ids = new Set(Object.values(S.players).map(p => p.id));
    const targets = Array.isArray(d.targets) ? d.targets.filter(t => ids.has(t)) : null;
    if (targets && !targets.length) return;
    const e = { id: rid(), ch: Math.max(0, S.ch), text, a: int(d.a, -100000, 100000), m: int(d.m, -50, 50), r: int(d.r, -50, 50),
      img: imgPath(d.img), targets };
    S.events.push(e);
    io.emit('flash', e);
  });
  H('h:reset', (d) => {
    const old = S.players, timer = S.timer;
    clearTimeout(voteTimer);
    S = fresh(); S.timer = timer;
    if (d.keepPlayers) for (const [k, p] of Object.entries(old)) { p.picks = {}; S.players[k] = p; }
    sendPin();
  });
  H('h:view', (d) => {
    S.view = { tab: ['rank', 'flow', 'deb'].includes(d.tab) ? d.tab : 'rank', focus: clean(d.focus, 20) };
  });
  H('h:miracle', (d) => {
    if (S.phase !== 'q') return;
    const text = clean(d.text, 60);
    if (!text) return;
    S.miracles[S.ch] = { text, desc: clean(d.desc, 140), a: int(d.a, -100000, 100000), m: int(d.m, -50, 50), r: int(d.r, -50, 50), p: int(d.p, 0, 3), img: imgPath(d.img) };
  });
  H('h:miracle:del', () => {
    if (S.phase !== 'q' || !S.miracles[S.ch]) return;
    delete S.miracles[S.ch];
    for (const p of Object.values(S.players)) if (p.picks[S.ch] === 'M') delete p.picks[S.ch];
  });
  sock.on('h:img', (d, cb) => {
    if (!sock.data.host || typeof cb !== 'function') return;
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(d && d.data || ''));
    if (!m) return cb({ ok: false });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 3e6) return cb({ ok: false });
    const id = rid();
    IMGS.set(id, { type: m[1], buf });
    while (IMGS.size > 80) IMGS.delete(IMGS.keys().next().value);
    cb({ ok: true, id });
  });
  H('h:kick', (d) => {
    for (const [k, p] of Object.entries(S.players)) if (p.id === d.id) delete S.players[k];
  });

  sock.on('disconnect', () => {
    const p = S.players[sock.data.secret];
    if (p && sock.data.counted) { p.sockets = Math.max(0, p.sockets - 1); broadcast(); }
  });
});

server.listen(PORT, () => {
  const ip = lanIp();
  console.log(`Voltéa est lancé sur le port ${PORT}`);
  console.log(`  Élèves      : http://${ip || 'localhost'}:${PORT}`);
  console.log(`  Animateur   : http://localhost:${PORT}/animateur  (téléphone)`);
  console.log(`  Tableau     : http://localhost:${PORT}/ecran`);
});
