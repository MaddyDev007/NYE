// All event data and rules live here. index.js wires it to the network.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('./config');

const FILE = path.join(cfg.DATA, 'state.json');
const PHOTOS = path.join(cfg.DATA, 'photos');
const EMOJIS = ['😂', '🔥', '😍', '👏', '🎉', '😮'];
const LINES = { '😂': 'THE WHOLE ROOM IS LAUGHING', '🔥': 'THE ROOM IS ON FIRE', '😍': 'SO MUCH LOVE', '👏': 'STANDING OVATION', '🎉': 'PARTY MODE', '😮': 'MIND BLOWN' };
const TYPES = ['Song', 'Video', 'Reel', 'Photo'];
const BURST_MS = 2900;
const WRAP_MS = 7000;

const id = () => crypto.randomBytes(5).toString('hex');
const zero = () => Object.fromEntries(EMOJIS.map((e) => [e, 0]));
const total = (c) => Object.values(c).reduce((a, b) => a + b, 0);
const fmtDur = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'; };
const clockTime = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
const str = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

function freshSession(what) {
  return { id: id(), what: what || 'Next on stage', startedAt: Date.now(), counts: zero(), people: [], bursts: [] };
}

function defaults() {
  return {
    tv: { view: 'react', focusId: null, theme: 'light' },
    media: [], poll: null, pastPolls: [],
    session: freshSession(), history: [],
    rules: { people: 3, secs: 2, cool: 10 }, autoEnd: true,
    countdown: { auto: true, autoDone: false, testTo: null },
    birthday: { id: null, name: '', note: '', photo: null, wishes: [] },
    agenda: [
      ['7:00 PM', 'Welcome & ice-breakers', 'Find your team table'], ['7:40 PM', 'Team awards', 'Best moments of 2026'],
      ['8:00 PM', 'Eve Dinner', 'Main course & dessert'], ['9:00 PM', 'Song & reel requests', 'Top-voted drops play first'],
      ['10:15 PM', 'Open mic & dedications', 'Sing, speak, shout-out'], ['11:30 PM', '2026 in photos', 'Our year on the big screen'],
      ['11:55 PM', 'Countdown to 2027', 'Everyone on the floor']
    ].map(([time, title, note]) => ({ id: id(), time, title, note })),
    nowId: null,
    tokens: {}, users: {}
  };
}

class EventStore {
  constructor() {
    this.s = defaults();
    try {
      if (fs.existsSync(FILE)) Object.assign(this.s, JSON.parse(fs.readFileSync(FILE, 'utf8')));
    } catch (e) { console.error('[data] could not read state.json, starting fresh:', e.message); }
    this.recent = [];          // last reactions: { e, email, t }
    this.lastBurst = {};       // emoji -> time
    this.lastAnyBurst = 0;
    this.burst = null;         // { key, e, n, line }
    this.wrap = null;
    this.tick = zero();        // reactions since last tick
    this.buckets = new Map();  // email -> { n, t } rate limit
    this.listeners = { change: [], burst: [], wrap: [], wish: [] };
  }

  on(ev, fn) { this.listeners[ev].push(fn); }
  emit(ev, data) { this.listeners[ev].forEach((fn) => fn(data)); }
  changed() { this.emit('change'); this.save(); }
  save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 800);
  }
  saveNow() {
    clearTimeout(this.saveTimer);
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.s));
    fs.renameSync(tmp, FILE);
  }

  // ---------- login tokens ----------
  addToken(token, email, name) {
    this.s.tokens[token] = email;
    if (!this.s.users[email]) this.s.users[email] = { name, joinedAt: Date.now() };
    this.save();
  }
  userFor(token) { const email = this.s.tokens[token]; return email ? { email, name: this.s.users[email]?.name || email } : null; }

  // ---------- reactions ----------
  react(email, e) {
    if (!EMOJIS.includes(e)) return;
    const now = Date.now();
    const b = this.buckets.get(email) || { n: 0, t: now };
    if (now - b.t > 1000) { b.n = 0; b.t = now; }
    if (++b.n > 8) return;                       // at most 8 taps a second per person
    this.buckets.set(email, b);
    const ses = this.s.session;
    ses.counts[e]++;
    if (!ses.people.includes(email)) ses.people.push(email);
    this.tick[e]++;
    const r = this.s.rules;
    this.recent = this.recent.filter((x) => now - x.t < r.secs * 1000);
    this.recent.push({ e, email, t: now });
    if (this.burst && this.burst.e === e) {
      this.burst.n++;
      this.emit('burst', this.burst);
      return;
    }
    if (this.burst || this.wrap) return;
    const who = new Set(this.recent.filter((x) => x.e === e).map((x) => x.email));
    if (who.size >= r.people && now - (this.lastBurst[e] || 0) > r.cool * 1000 && now - this.lastAnyBurst > 4000) {
      this.lastBurst[e] = now; this.lastAnyBurst = now;
      this.burst = { key: id(), e, n: this.recent.filter((x) => x.e === e).length, line: LINES[e], at: now };
      this.emit('burst', this.burst);
      setTimeout(() => {
        const b = this.burst; if (!b) return;
        ses.bursts.push({ e: b.e, n: b.n, at: fmtDur(b.at - ses.startedAt) });
        this.burst = null;
        this.emit('burst', null);
        this.changed();
      }, BURST_MS);
    }
  }
  takeTick() { const t = this.tick; this.tick = zero(); return total(t) ? t : null; }

  sessionRow(ses) {
    const c = ses.counts; const top = EMOJIS.reduce((a, e) => (c[e] > c[a] ? e : a), EMOJIS[0]);
    const big = ses.bursts.reduce((a, b) => (b.n > a.n ? b : a), { e: '', n: 0 });
    return {
      id: ses.id, what: ses.what, dur: fmtDur(Date.now() - ses.startedAt), total: total(c),
      people: ses.people.length, top: total(c) ? top + ' ' + c[top] : '—', big: big.n ? big.e + ' ×' + big.n : '—', endedAt: Date.now()
    };
  }
  endSession(nextWhat) {
    const row = this.sessionRow(this.s.session);
    this.s.history.unshift(row);
    this.s.session = freshSession(nextWhat);
    this.recent = []; this.burst = null;
    this.wrap = { ...row, key: id() };
    this.emit('burst', null);
    this.emit('wrap', this.wrap);
    clearTimeout(this.wrapTimer);
    this.wrapTimer = setTimeout(() => { this.wrap = null; this.emit('wrap', null); }, WRAP_MS);
    this.changed();
    return row;
  }

  // ---------- media ----------
  drop(email, name, body) {
    const type = TYPES.includes(body.type) ? body.type : null;
    const title = str(body.title, 90);
    let link = str(body.link, 500);
    if (!type) return { ok: false, error: 'Pick Song, Video, Reel or Photo.' };
    if (!title) return { ok: false, error: 'Give it a name first.' };
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    const mine = this.s.media.filter((m) => m.byEmail === email && m.status === 'queue').length;
    if (mine >= 10) return { ok: false, error: 'You already have 10 drops waiting. Upvote others for now.' };
    const m = { id: id(), type, title, link, by: name, byEmail: email, src: 'people', votes: [email], status: 'queue', at: Date.now() };
    this.s.media.push(m);
    this.changed();
    return { ok: true, id: m.id };
  }
  addLibrary(body) {
    const type = TYPES.includes(body.type) ? body.type : 'Video';
    const title = str(body.title, 90); if (!title) return;
    let link = str(body.link, 500); if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    this.s.media.push({ id: id(), type, title, link, by: 'Our library', byEmail: '', src: 'library', votes: [], status: 'queue', at: Date.now() });
    this.changed();
  }
  upvote(email, mediaId) {
    const m = this.s.media.find((x) => x.id === mediaId && x.status === 'queue');
    if (!m) return;
    const i = m.votes.indexOf(email);
    if (i >= 0) m.votes.splice(i, 1); else m.votes.push(email);
    this.changed();
  }
  playing() { return this.s.media.find((m) => m.status === 'playing') || null; }
  finishPlaying() {
    const p = this.playing();
    if (p) { p.status = 'played'; p.playedAt = Date.now(); p.rx = total(this.s.session.counts); }
  }
  play(mediaId) {
    const m = this.s.media.find((x) => x.id === mediaId && x.status !== 'playing');
    if (!m) return;
    this.finishPlaying();
    m.status = 'playing'; m.startedAt = Date.now();
    const what = m.type + ' · ' + m.title;
    this.s.tv.view = 'react';
    if (this.s.autoEnd && total(this.s.session.counts) > 0) this.endSession(what);
    else { this.s.session.what = what; this.changed(); }
  }
  markPlayed(mediaId) {
    const m = this.s.media.find((x) => x.id === mediaId);
    if (!m) return;
    if (m.status === 'playing') this.finishPlaying();
    else { m.status = 'played'; m.playedAt = Date.now(); m.rx = 0; }
    this.changed();
  }
  removeMedia(mediaId) { const m = this.s.media.find((x) => x.id === mediaId); if (m) { m.status = 'removed'; this.changed(); } }
  putBack(mediaId) { const m = this.s.media.find((x) => x.id === mediaId); if (m) { m.status = 'queue'; this.changed(); } }
  queue() { return this.s.media.filter((m) => m.status === 'queue').sort((a, b) => b.votes.length - a.votes.length || a.at - b.at); }

  // ---------- polls ----------
  startPoll(body) {
    const q = str(body.q, 140);
    const opts = (Array.isArray(body.opts) ? body.opts : []).map((o) => str(o, 60)).filter(Boolean).slice(0, 6);
    if (!q || opts.length < 2) return { ok: false, error: 'Add a question and at least 2 options.' };
    this.archivePoll();
    this.s.poll = { id: id(), q, multi: !!body.multi, opts, votes: {}, status: 'open', startedAt: Date.now() };
    this.s.tv.view = 'poll';
    this.changed();
    return { ok: true };
  }
  archivePoll() {
    const p = this.s.poll; if (!p) return;
    const c = this.pollCounts(p); const max = Math.max(...c);
    this.s.pastPolls.unshift({ q: p.q, win: c.some(Boolean) ? p.opts[c.indexOf(max)] : '—', n: Object.keys(p.votes).length });
    this.s.poll = null;
  }
  pollCounts(p) { const c = p.opts.map(() => 0); Object.values(p.votes).forEach((picks) => picks.forEach((i) => { c[i]++; })); return c; }
  vote(email, pollId, picks) {
    const p = this.s.poll;
    if (!p || p.id !== pollId || p.status !== 'open') return { ok: false, error: 'This poll is closed.' };
    const clean = [...new Set((Array.isArray(picks) ? picks : []).map(Number))].filter((i) => Number.isInteger(i) && i >= 0 && i < p.opts.length);
    if (!clean.length || (!p.multi && clean.length !== 1)) return { ok: false, error: p.multi ? 'Pick at least one option.' : 'Pick one option.' };
    p.votes[email] = clean;
    this.changed();
    return { ok: true };
  }
  endPoll() { const p = this.s.poll; if (p && p.status === 'open') { p.status = 'ended'; p.endedAt = Date.now(); this.s.tv.view = 'poll'; this.changed(); } }
  clearPoll() { this.archivePoll(); this.changed(); }

  // ---------- agenda ----------
  agendaAdd(body) { const title = str(body.title, 80); if (!title) return; this.s.agenda.push({ id: id(), time: str(body.time, 12) || 'Later', title, note: str(body.note, 80) }); this.changed(); }
  agendaRemove(aid) { this.s.agenda = this.s.agenda.filter((a) => a.id !== aid); if (this.s.nowId === aid) this.s.nowId = null; this.changed(); }
  agendaMove(aid, dir) {
    const a = this.s.agenda; const i = a.findIndex((x) => x.id === aid); const j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; this.changed();
  }
  agendaNow(aid) { if (this.s.agenda.some((a) => a.id === aid)) { this.s.nowId = aid; this.changed(); } }
  agendaView() {
    const a = this.s.agenda; const ni = a.findIndex((x) => x.id === this.s.nowId);
    return a.map((x, i) => ({ ...x, status: ni < 0 ? (i === 0 ? 'next' : 'later') : i < ni ? 'done' : i === ni ? 'now' : i === ni + 1 ? 'next' : 'later' }));
  }

  // ---------- TV and settings ----------
  setTv(body) {
    if (['react', 'poll', 'agenda', 'focus', 'countdown', 'birthday'].includes(body.view)) this.s.tv.view = body.view;
    if (body.view === 'birthday' && !this.s.birthday.id) this.s.birthday.id = id();
    if (body.focusId && this.s.agenda.some((a) => a.id === body.focusId)) { this.s.tv.focusId = body.focusId; this.s.tv.view = 'focus'; }
    if (body.theme === 'light' || body.theme === 'dark') this.s.tv.theme = body.theme;
    this.changed();
  }
  // ---------- Birthday wish ----------
  // Control sets the name, a short note and a photo; phones send one wish each; the TV lists who wished.
  setBirthday(body) {
    const b = this.s.birthday;
    if (body.name !== undefined) {
      const name = str(body.name, 40);
      if (!name) return { ok: false, error: 'Type the birthday person\'s name.' };
      if (name !== b.name) { b.name = name; b.id = id(); b.wishes = []; }
    }
    if (body.note !== undefined) b.note = str(body.note, 60);
    if (body.photo) {
      const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.photo));
      if (!m) return { ok: false, error: 'Use a JPG, PNG or WebP photo.' };
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 1.5 * 1024 * 1024) return { ok: false, error: 'The photo is too big. Pick a smaller one.' };
      fs.mkdirSync(PHOTOS, { recursive: true });
      const file = `bday-${Date.now()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
      fs.writeFileSync(path.join(PHOTOS, file), buf);
      if (b.photo) fs.rmSync(path.join(PHOTOS, b.photo), { force: true });
      b.photo = file;
    }
    if (body.removePhoto && b.photo) { fs.rmSync(path.join(PHOTOS, b.photo), { force: true }); b.photo = null; }
    this.changed();
    return { ok: true };
  }
  birthdayWish(email) {
    const b = this.s.birthday;
    if (!b.id && this.s.tv.view !== 'birthday') return { ok: false, error: 'No birthday right now.' };
    if (!b.id) b.id = id();
    if (b.wishes.some((w) => w.email === email)) return { ok: true, already: true };
    const w = { email, name: this.s.users[email]?.name || email.split('@')[0], at: Date.now() };
    b.wishes.push(w); if (b.wishes.length > 1000) b.wishes.shift();
    this.emit('wish', { name: w.name, count: b.wishes.length });
    this.changed();
    return { ok: true };
  }
  clearWishes() { this.s.birthday.wishes = []; this.changed(); }

  // ---------- New Year countdown ----------
  countdownTarget() { return this.s.countdown.testTo || cfg.COUNTDOWN_TO; }
  setCountdown(body) {
    const c = this.s.countdown;
    if (typeof body.auto === 'boolean') { c.auto = body.auto; if (body.auto && Date.now() < cfg.COUNTDOWN_TO - 60000) c.autoDone = false; }
    if (body.rehearse) { // a short practice run on the TV only; phones keep the real time
      const secs = Math.max(5, Math.min(120, Number(body.rehearse) || 20));
      c.testTo = Date.now() + secs * 1000; this.s.tv.view = 'countdown';
    }
    if (body.real) c.testTo = null;
    this.changed();
  }
  // Called every second: switch the TV to the countdown 1 minute before midnight, once.
  countdownTick() {
    const c = this.s.countdown; const now = Date.now();
    if (c.testTo && now > c.testTo + 5 * 60000) { c.testTo = null; this.changed(); }
    if (!c.auto || c.autoDone) return;
    if (now >= cfg.COUNTDOWN_TO - 60000 && now < cfg.COUNTDOWN_TO + 10 * 60000) {
      c.autoDone = true; c.testTo = null; this.s.tv.view = 'countdown'; this.changed();
    }
  }

  setRules(body) {
    const r = this.s.rules;
    if (body.people) r.people = Math.max(2, Math.min(10, Number(body.people) || r.people));
    if (body.secs) r.secs = Math.max(1, Math.min(5, Number(body.secs) || r.secs));
    if (body.cool) r.cool = Math.max(5, Math.min(60, Number(body.cool) || r.cool));
    if (typeof body.autoEnd === 'boolean') this.s.autoEnd = body.autoEnd;
    this.changed();
  }

  // ---------- what each app receives ----------
  publicMedia(m, email) {
    return { id: m.id, type: m.type, title: m.title, by: m.by, votes: m.votes.length, mine: email ? m.votes.includes(email) : false, src: m.src };
  }
  view(role, email, online) {
    const s = this.s; const p = s.poll; const ses = s.session;
    const now = this.playing();
    const agenda = this.agendaView();
    const focus = agenda.find((a) => a.id === s.tv.focusId) || agenda.find((a) => a.status === 'next') || agenda[0] || null;
    const counts = p ? this.pollCounts(p) : [];
    const showCounts = p && (p.status === 'ended' || role === 'control');
    const base = {
      role, event: cfg.EVENT_NAME, roomSize: cfg.ROOM_SIZE, online,
      tv: s.tv, emojis: EMOJIS,
      now: now ? { ...this.publicMedia(now, email), link: role === 'control' ? now.link : undefined } : null,
      agenda, focus,
      poll: p ? { id: p.id, q: p.q, multi: p.multi, opts: p.opts, status: p.status, voters: Object.keys(p.votes).length, counts: showCounts ? counts : null, mine: email ? p.votes[email] || null : null } : null,
      session: { what: ses.what, counts: ses.counts, people: ses.people.length, total: total(ses.counts), startedAt: ses.startedAt },
      burst: this.burst, wrap: this.wrap, rules: s.rules,
      birthday: {
        id: s.birthday.id, name: s.birthday.name, note: s.birthday.note,
        photo: s.birthday.photo ? '/photos/' + s.birthday.photo : null,
        count: s.birthday.wishes.length,
        wishes: s.birthday.wishes.slice(-40).reverse().map((w) => ({ name: w.name, at: w.at })),
        mine: email ? s.birthday.wishes.some((w) => w.email === email) : false
      },
      countdown: {
        to: role === 'phone' ? cfg.COUNTDOWN_TO : this.countdownTarget(), real: cfg.COUNTDOWN_TO,
        year: cfg.COUNTDOWN_YEAR, rehearsal: role !== 'phone' && !!s.countdown.testTo, auto: s.countdown.auto
      }
    };
    if (role === 'tv') return base;
    const q = this.queue();
    if (role === 'phone') {
      return { ...base, queue: q.map((m) => this.publicMedia(m, email)), played: s.media.filter((m) => m.status === 'played').map((m) => this.publicMedia(m)), me: { email, name: s.users[email]?.name || email } };
    }
    const full = (m) => ({ ...this.publicMedia(m), link: m.link, status: m.status, playedAt: m.playedAt ? clockTime(m.playedAt) : '', rx: m.rx || 0 });
    return {
      ...base,
      queue: q.map(full), played: s.media.filter((m) => m.status === 'played').sort((a, b) => b.playedAt - a.playedAt).map(full),
      pastPolls: s.pastPolls.slice(0, 10), history: s.history.slice(0, 50), bursts: ses.bursts,
      rules: s.rules, autoEnd: s.autoEnd, joined: Object.keys(s.users).length
    };
  }
}

module.exports = { EventStore, EMOJIS, PHOTOS };
