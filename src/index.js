// Eve Night server: runs on the Control laptop and serves all three apps.
//   /          Participant (phone)
//   /tv        TV screen
//   /control   Control (laptop)
const http = require('http');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');
const cfg = require('./config');
const auth = require('./auth');
const QR = require('qrcode');
const { EventStore, PHOTOS } = require('./event');

const store = new EventStore();

// Build id: a hash of the app files. When a deploy changes them, open pages see a new id and reload themselves.
function buildId() {
  const h = crypto.createHash('sha1');
  const walk = (dir) => { for (const f of require('fs').readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p); else h.update(f.name).update(require('fs').readFileSync(p)); } };
  walk(path.join(cfg.ROOT, 'public'));
  return h.digest('hex').slice(0, 12);
}
const BUILD = buildId();
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true }, pingInterval: 10000, pingTimeout: 8000, maxHttpBufferSize: 2.5e6 }); // room for one birthday photo
const PUB = path.join(cfg.ROOT, 'public');

app.disable('x-powered-by');
app.set('trust proxy', /^\d+$/.test(cfg.TRUST_PROXY) ? Number(cfg.TRUST_PROXY) : cfg.TRUST_PROXY);
app.use(express.json({ limit: '20kb' }));
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); next(); });
// Browsers must check for a newer file every time (cheap with ETag), so a new deploy shows at once.
const fresh = { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') };
app.use('/shared', express.static(path.join(PUB, 'shared'), fresh));
app.use('/assets/tv', express.static(path.join(PUB, 'tv'), fresh));
app.use('/assets/control', express.static(path.join(PUB, 'control'), fresh));
app.use('/assets/phone', express.static(path.join(PUB, 'phone'), fresh));
const page = (file) => (req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(PUB, file)); };
app.get('/', page('phone/index.html'));
app.get('/join', async (req, res) => {
  const url = joinUrl(req);
  const svg = await QR.toString(url, { type: 'svg', margin: 1, color: { dark: '#2A1B0F', light: '#FFFFFF' } });
  res.type('html').send(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Join Eve Night</title><link rel="stylesheet" href="/shared/theme.css"><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 30%,#FFFDF8,#F3E6CF);font-family:Jost,sans-serif;color:#2A1B0F;text-align:center}
.k{font-family:Cinzel,serif;letter-spacing:.4em;color:#8A5A12;font-size:clamp(14px,1.6vw,26px)}h1{font-family:'Playfair Display',serif;font-style:italic;font-size:clamp(40px,6vw,110px);margin:.1em 0 .3em;color:#7A4A0A}
.qr{width:min(60vh,70vw);margin:0 auto;padding:18px;background:#fff;border:2px solid #D9B36A;border-radius:24px}.qr svg{display:block;width:100%;height:auto}
.u{margin-top:24px;font-size:clamp(18px,2.4vw,40px);font-weight:600;word-break:break-all}.s{margin-top:10px;color:#6B5640;font-size:clamp(14px,1.5vw,24px)}
</style></head><body><main><div class="k">HASH8 · NEW YEAR'S EVE</div><h1>Join Eve Night</h1><div class="qr" role="img" aria-label="QR code for ${esc(url)}">${svg}</div>
<div class="u">${esc(url)}</div><div class="s">Scan with your phone camera · use your @${esc(cfg.ALLOWED_DOMAIN)} email${cfg.PUBLIC_URL ? '' : ' · be on the same Wi-Fi'}</div></main></body></html>`);
});
app.get('/tv', page('tv/index.html'));
app.get('/control', page('control/index.html'));
// Birthday photos uploaded from Control (kept in the data folder, never in git). Names are unique per upload.
app.get('/photos/:file', (req, res) => {
  if (!/^bday-\d+\.(jpg|png|webp)$/.test(req.params.file)) return res.status(404).end();
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.sendFile(path.join(PHOTOS, req.params.file), (err) => { if (err && !res.headersSent) res.status(404).end(); });
});
app.get('/favicon.ico', (req, res) => res.status(204).end());
app.get('/health', (req, res) => res.json({ ok: true }));

// Simple per-IP limit for the login endpoints.
const hits = new Map();
function limited(req, max) {
  // Behind the laptop's Cloudflare tunnel everyone arrives from this machine, so use the header the tunnel adds.
  const viaTunnel = !cfg.CLOUD && /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || '');
  const who = (viaTunnel && req.headers['cf-connecting-ip']) || req.ip;
  const k = who + req.path; const now = Date.now();
  const h = (hits.get(k) || []).filter((t) => now - t < 60000);
  h.push(now); hits.set(k, h);
  return h.length > max;
}
app.post('/api/login/code', async (req, res) => {
  if (limited(req, 30)) return res.status(429).json({ ok: false, error: 'Too many tries. Wait a minute.' });
  res.json(await auth.requestCode(req.body && req.body.email));
});
app.post('/api/login/verify', (req, res) => {
  if (limited(req, 60)) return res.status(429).json({ ok: false, error: 'Too many tries. Wait a minute.' });
  const r = auth.verifyCode(req.body && req.body.email, req.body && req.body.code);
  if (!r.ok) return res.json(r);
  store.addToken(r.token, r.email, r.name);
  res.json({ ok: true, token: r.token, email: r.email, name: r.name });
});

// ---------- realtime ----------
const safeEq = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
io.use((socket, next) => {
  const a = socket.handshake.auth || {};
  if (a.role === 'tv') { socket.data.role = 'tv'; socket.data.preview = !!a.preview; return next(); }
  if (a.role === 'control') {
    if (!safeEq(a.key || '', cfg.CONTROL_KEY)) return next(new Error('bad_key'));
    socket.data.role = 'control'; return next();
  }
  if (a.role === 'phone') {
    const u = store.userFor(a.token || '');
    if (!u) return next(new Error('login'));
    Object.assign(socket.data, { role: 'phone', email: u.email, name: u.name }); return next();
  }
  next(new Error('role'));
});

function online() {
  const set = new Set();
  for (const s of io.sockets.sockets.values()) if (s.data.role === 'phone') set.add(s.data.email);
  return set.size;
}
function viewFor(socket, n) {
  const v = store.view(socket.data.role, socket.data.email, n);
  v.build = BUILD;
  if (socket.data.role === 'control') {
    v.codes = auth.codesForControl(); v.mailReady = auth.mailReady;
    v.cloud = cfg.CLOUD;
    v.tvs = [...io.sockets.sockets.values()].filter((x) => x.data.role === 'tv' && !x.data.preview).length;
  }
  return v;
}
let pushTimer = null;
function pushAll() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    const n = online();
    for (const s of io.sockets.sockets.values()) s.emit('state', viewFor(s, n));
  }, 60);
}
store.on('change', pushAll);
store.on('burst', (b) => io.emit('burst', b));
store.on('wrap', (w) => io.emit('wrap', w));
store.on('wish', (w) => io.to('tv').to('control').emit('wish', w));
setInterval(() => {
  const t = store.takeTick(); if (!t) return;
  const ses = store.s.session;
  io.emit('rx', { c: t, counts: ses.counts, people: ses.people.length, total: Object.values(ses.counts).reduce((a, b) => a + b, 0) });
}, 250);
setInterval(() => store.countdownTick(), 1000);
setInterval(() => { // keep Control's login codes and online count fresh
  for (const s of io.sockets.sockets.values()) if (s.data.role === 'control') s.emit('state', viewFor(s, online()));
}, 5000);

const guard = (socket, fn) => (...args) => {
  const ack = typeof args[args.length - 1] === 'function' ? args.pop() : () => {};
  try { const r = fn(...args); ack(r || { ok: true }); } catch (e) { console.error('[action]', e); ack({ ok: false, error: 'Something went wrong.' }); }
};

io.on('connection', (socket) => {
  const { role } = socket.data;
  socket.join(role);
  socket.emit('state', viewFor(socket, online()));
  pushAll();
  socket.on('disconnect', pushAll);
  // Clock sync: every app asks the server for its time, so the countdown hits zero together everywhere.
  socket.on('time', (ack) => { if (typeof ack === 'function') ack(Date.now()); });

  if (role === 'phone') {
    const { email, name } = socket.data;
    socket.on('react', (e) => store.react(email, e));
    socket.on('vote', guard(socket, (b) => store.vote(email, b && b.pollId, b && b.picks)));
    socket.on('upvote', guard(socket, (mid) => store.upvote(email, mid)));
    socket.on('drop', guard(socket, (b) => store.drop(email, name, b || {})));
    socket.on('birthday:wish', guard(socket, () => store.birthdayWish(email)));
  }
  if (role === 'control') {
    const on = (ev, fn) => socket.on(ev, guard(socket, fn));
    on('tv', (b) => store.setTv(b || {}));
    on('poll:start', (b) => store.startPoll(b || {}));
    on('poll:end', () => store.endPoll());
    on('poll:clear', () => store.clearPoll());
    on('media:play', (mid) => store.play(mid));
    on('media:played', (mid) => store.markPlayed(mid));
    on('media:remove', (mid) => store.removeMedia(mid));
    on('media:back', (mid) => store.putBack(mid));
    on('media:add', (b) => store.addLibrary(b || {}));
    on('session:end', () => store.endSession());
    on('rules', (b) => store.setRules(b || {}));
    on('agenda:add', (b) => store.agendaAdd(b || {}));
    on('agenda:remove', (aid) => store.agendaRemove(aid));
    on('agenda:move', (aid, dir) => store.agendaMove(aid, dir));
    on('agenda:now', (aid) => store.agendaNow(aid));
    on('countdown', (b) => store.setCountdown(b || {}));
    on('birthday', (b) => store.setBirthday(b || {}));
    on('birthday:clear', () => store.clearWishes());
  }
});

// The address phones on the same Wi-Fi can reach: prefer the Wi-Fi / Ethernet card, skip Docker and VPN ones.
function lanAddress() {
  const skip = /^(docker|br-|veth|virbr|vbox|vmnet|vethernet|tailscale|zt|utun|tun|tap|wg|lo)/i;
  const prefer = /^(wl|wi-?fi|wlan|wireless|en|eth|ethernet)/i;
  const isPrivate = (a) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);
  const list = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal || skip.test(name) || a.address.startsWith('169.254.')) continue;
      list.push({ name, address: a.address, score: (prefer.test(name) ? 2 : 0) + (/^(wl|wi-?fi|wlan|wireless)/i.test(name) ? 1 : 0) + (isPrivate(a.address) ? 2 : 0) });
    }
  }
  list.sort((x, y) => y.score - x.score);
  return list[0] ? list[0].address : 'localhost';
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The link phones should open. On a cloud host it is the public address; on the laptop the Wi-Fi address.
function joinUrl(req) {
  if (cfg.PUBLIC_URL) return cfg.PUBLIC_URL;
  const host = req && req.get('host');
  if (host && !/^(localhost|127\.|\[::1\])/.test(host)) return `${req.protocol}://${host}/`;
  return `http://${lanAddress()}:${cfg.PORT}/`;
}

server.listen(cfg.PORT, '0.0.0.0', async () => {
  const login = auth.fixedCode ? 'one code for everyone (LOGIN_CODE), no email' : auth.mailReady ? 'codes go by email' : 'mail NOT set up: codes show in Control and here';
  const key = cfg.KEY_FROM_ENV ? '(from CONTROL_KEY)' : cfg.CONTROL_KEY;
  console.log(`\n  ${cfg.EVENT_NAME} is running\n`);
  if (cfg.CLOUD) {
    const base = cfg.PUBLIC_URL || `(your service address, port ${cfg.PORT})/`;
    console.log(`  Control:   ${base}control   key: ${key}`);
    console.log(`  TV screen: ${base}tv`);
    console.log(`  Phones:    ${base}`);
    console.log(`  Join QR:   ${base}join`);
    console.log(`  Login:     ${login}`);
    console.log(`  Data:      ${cfg.DATA}\n`);
    return;
  }
  const host = lanAddress();
  console.log(`  Control (this laptop):  http://localhost:${cfg.PORT}/control   key: ${key}`);
  console.log(`  TV screen:              http://${host}:${cfg.PORT}/tv`);
  console.log(`  Phones (same Wi-Fi):    http://${host}:${cfg.PORT}/`);
  if (cfg.PUBLIC_URL) console.log(`  Phones (any network):   ${cfg.PUBLIC_URL}`);
  console.log(`  Join QR for the TV:     http://${host}:${cfg.PORT}/join`);
  console.log(`  Login:                  ${login}\n`);
  try { console.log('  Scan to join:\n\n' + (await QR.toString(joinUrl(), { type: 'terminal', small: true })).replace(/^/gm, '    ')); } catch {}
});

// Save everything before the host stops or restarts the server (a cloud deploy sends SIGTERM).
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    try { store.saveNow(); } catch (err) { console.error('could not save on exit:', err.message); }
    io.close(); server.close(); process.exit(0);
  });
}
