import { esc, $, fmtNum, reducedMotion, serverClock, cdParts, pad2, reloadOnNewBuild } from '/shared/util.js?v=2';
import { fireworks } from '/shared/fireworks.js?v=2';

const stage = $('#stage');
let S = null;            // latest state from the laptop
let counts = {};

// Fit the 1920×1080 stage to any screen.
function fit() {
  const k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.transform = `translate(${(window.innerWidth - 1920 * k) / 2}px, ${(window.innerHeight - 1080 * k) / 2}px) scale(${k})`;
}
window.addEventListener('resize', fit); fit();

const preview = new URLSearchParams(location.search).has('preview'); // small live copy inside Control
const socket = io({ auth: { role: 'tv', preview } });
const now = serverClock(socket);
function clock() { $('#clock').textContent = new Date(now()).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase(); }
setInterval(clock, 10000); clock();

socket.on('disconnect', () => $('#offline').classList.remove('hidden'));
socket.on('connect', () => $('#offline').classList.add('hidden'));
socket.on('state', (s) => { reloadOnNewBuild(s.build); S = s; counts = s.session.counts; render(); });
socket.on('rx', (r) => { counts = r.counts; if (S) { S.session.people = r.people; renderCounts(); } spawn(r.c); });
socket.on('burst', showBurst);
socket.on('wrap', showWrap);
socket.on('wish', () => { if (S && S.tv.view === 'birthday') popCake(); });

const LABEL = { react: 'REACTIONS', poll: 'LIVE POLL', agenda: 'AGENDA', focus: 'AGENDA', countdown: 'NEW YEAR', birthday: 'BIRTHDAY' };
const VIEWS = { react: 'react', poll: 'poll', agenda: 'agenda', focus: 'focus', countdown: 'count', birthday: 'bday' };

function render() {
  const s = S;
  const dark = s.tv.theme === 'dark';
  document.body.classList.toggle('th-dark', dark);
  document.body.classList.toggle('th-light', !dark);
  stage.classList.toggle('counting', s.tv.view === 'countdown');
  $('#viewLabel').textContent = LABEL[s.tv.view];
  $('#online').textContent = s.online;
  for (const [k, v] of Object.entries(VIEWS)) $('#v-' + v).classList.toggle('hidden', s.tv.view !== k);
  renderNow(); renderCounts(); renderPoll(); renderAgenda(); renderFocus();
  cdKey = null; tickCountdown(); renderBirthday();
  if (s.burst && burstOk()) showBurst(s.burst); else hideBurst();
  if (s.wrap && s.tv.view === 'react') showWrap(s.wrap); else showWrap(null);
}

function renderNow() {
  const n = S.now;
  $('#nowType').textContent = n ? n.type.toUpperCase() : 'LIVE';
  const t = n ? n.title : S.session.what;
  const el = $('#nowTitle'); el.textContent = t; el.classList.toggle('long', t.length > 26);
  $('#nowBy').textContent = n ? (n.src === 'library' ? 'from our library' : `dropped by ${n.by}`) + ` · ${n.votes} upvotes` : 'React on your phone';
}

let hotKey = null;
function renderCounts() {
  if (!S) return;
  $('#emoCounts').innerHTML = S.emojis.map((e) => `<div class="ec${hotKey === e ? ' hot' : ''}"><span>${e}</span><b>${fmtNum(counts[e] || 0)}</b></div>`).join('');
  $('#people').textContent = `${S.session.people} / ${Math.max(S.roomSize, S.online)}`;
}

function renderPoll() {
  const p = S.poll;
  if (!p) { $('#pollQ').textContent = 'No poll right now'; $('#pollOpts').innerHTML = ''; $('#pollTag').textContent = 'POLL'; $('#pollLine').textContent = ''; $('#pollHow').textContent = ''; $('#pollDot').classList.add('hidden'); $('#pollBar').style.width = '0'; return; }
  const ended = p.status === 'ended';
  $('#pollTag').textContent = ended ? 'POLL RESULT' : 'VOTING OPEN';
  $('#pollDot').classList.toggle('hidden', ended);
  $('#pollHow').textContent = (p.multi ? 'Pick all you like' : 'Pick one') + ' · vote on your phone';
  const q = $('#pollQ'); q.textContent = p.q; q.classList.toggle('long', p.q.length > 40);
  const c = p.counts || []; const tot = c.reduce((a, b) => a + b, 0) || 1; const max = Math.max(1, ...c);
  const voters = p.voters;
  $('#pollOpts').className = 'pollopts n' + p.opts.length;
  $('#pollOpts').innerHTML = p.opts.map((o, i) => {
    const win = ended && c[i] === max && c[i] > 0;
    return `<div class="po${win ? ' win' : ''}"><div class="fill" style="width:${ended ? Math.round(c[i] / max * 100) : 0}%"></div><div class="row">
      <span class="let">${'ABCDEF'[i]}</span><span class="txt">${esc(o)}</span>${win ? '<span class="wtag">WINNER</span>' : ''}
      ${ended ? `<span class="pct">${Math.round(c[i] / tot * 100)}%<small>${c[i]} votes</small></span>` : ''}</div></div>`;
  }).join('');
  const room = Math.max(S.roomSize, S.online, voters);
  $('#pollBar').style.width = Math.min(100, Math.round(voters / room * 100)) + '%';
  $('#pollLine').textContent = `${voters} of ${room} voted${ended ? ' · poll closed' : ''}`;
}

function renderAgenda() {
  const a = S.agenda;
  const list = $('#agList'); list.classList.toggle('many', a.length > 7);
  const show = a.length > 10 ? a.slice(Math.max(0, a.findIndex((x) => x.status === 'now') - 2)).slice(0, 10) : a;
  const chip = { done: 'DONE', now: 'ON NOW', next: 'UP NEXT', later: 'LATER' };
  list.innerHTML = show.length ? show.map((x) => `<div class="ag ${x.status}"><span class="tm">${esc(x.time)}</span><span class="tt"><b>${esc(x.title)}</b>${x.note ? `<span>${esc(x.note)}</span>` : ''}</span><span class="chip">${chip[x.status]}</span></div>`).join('') : '<div class="empty">The agenda will appear here.</div>';
}

function renderFocus() {
  const f = S.focus;
  if (!f) { $('#fTitle').textContent = ''; $('#fLabel').textContent = 'AGENDA'; return; }
  $('#fLabel').textContent = f.status === 'now' ? 'ON NOW' : f.status === 'done' ? 'DONE' : 'UP NEXT';
  const t = $('#fTitle'); t.textContent = f.title; t.style.fontSize = f.title.length > 22 ? '112px' : '140px';
  $('#fNote').textContent = f.note || '';
  $('#fTime').textContent = f.time;
  const now = S.agenda.find((x) => x.status === 'now');
  $('#fAfter').textContent = now && now.id !== f.id ? 'On now: ' + now.title : '';
}

// ---------- New Year countdown (follows the TV look) ----------
const fw = fireworks($('#fw'), { rate: 2.6, scale: 1.9, isLight: () => document.body.classList.contains('th-light') });
let cdKey = null;
const cdLeft = () => (S ? S.countdown.to - now() : 1);
function tickCountdown() {
  if (!S || S.tv.view !== 'countdown') { if (fw.running) fw.stop(); return; }
  const c = S.countdown; const left = cdLeft(); const p = cdParts(left); const done = left <= 0;
  const key = done ? 'done' : p.secs;
  if (key === cdKey) return;
  cdKey = key;
  $('#cdRehearsal').classList.toggle('hidden', !c.rehearsal);
  $('#cdWrap').classList.toggle('hidden', done);
  $('#hny').classList.toggle('hidden', !done);
  $('#viewLabel').textContent = done ? 'HAPPY NEW YEAR' : 'NEW YEAR';
  if (done) { $('#hnyY').textContent = c.year; if (!fw.running && !reducedMotion()) fw.start(); return; }
  if (fw.running) fw.stop();
  $('#cdTag').textContent = 'COUNTDOWN TO ' + c.year;
  const big = $('#cdBig'); const final = p.secs <= 60;
  $('#cdClock').classList.toggle('hidden', final); big.classList.toggle('hidden', !final);
  if (final) {
    big.textContent = p.secs;
    big.classList.toggle('final', p.secs <= 10);
    big.classList.remove('tick'); void big.offsetWidth; big.classList.add('tick');
    $('#cdSub').textContent = p.secs <= 10 ? 'Count with us!' : 'seconds to ' + c.year;
  } else {
    const units = p.h > 0 ? [[p.h, 'hours'], [p.m, 'minutes'], [p.s, 'seconds']] : [[p.m, 'minutes'], [p.s, 'seconds']];
    $('#cdClock').innerHTML = units.map(([v, l]) => `<div class="cdunit"><b>${pad2(v)}</b><span>${l}</span></div>`).join('<div class="cdsep">:</div>');
    const at = new Date(c.to);
    $('#cdSub').textContent = `until ${at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()} · ${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  }
}
setInterval(tickCountdown, 100);
// Bursts: on Reactions, and on the countdown only after midnight (never over the last seconds).
const burstOk = () => S && (S.tv.view === 'react' || (S.tv.view === 'countdown' && cdLeft() <= 0));

// ---------- Birthday wish ----------
const bfw = fireworks($('#bfw'), { rate: 0.7, scale: 1.6, isLight: () => document.body.classList.contains('th-light') });
const seenWishes = new Set(); let bdId = null;
function renderBirthday() {
  const on = S.tv.view === 'birthday'; const b = S.birthday;
  if (!on) { if (bfw.running) bfw.stop(); $('#confetti').innerHTML = ''; return; }
  if (!reducedMotion()) { if (!bfw.running) bfw.start(); if (!$('#confetti').childElementCount) makeConfetti(); }
  const img = $('#bImg');
  if (b.photo) { if (img.getAttribute('src') !== b.photo) img.src = b.photo; img.alt = b.name; img.classList.remove('hidden'); $('#bInit').classList.add('hidden'); }
  else { img.classList.add('hidden'); img.removeAttribute('src'); $('#bInit').textContent = (b.name || '?').charAt(0).toUpperCase(); $('#bInit').classList.remove('hidden'); }
  const n = $('#bName'); n.textContent = b.name || 'Birthday star'; n.classList.toggle('long', (b.name || '').length > 16);
  $('#bNote').textContent = b.note || '';
  $('#bCount').textContent = fmtNum(b.count);
  if (bdId !== b.id) { bdId = b.id; seenWishes.clear(); b.wishes.forEach((w) => seenWishes.add(w.at + w.name)); } // no slide-in for wishes already there
  $('#bList').innerHTML = b.wishes.length ? b.wishes.slice(0, 14).map((w) => {
    const k = w.at + w.name; const isNew = !seenWishes.has(k); seenWishes.add(k);
    return `<div class="bw${isNew ? ' new' : ''}"><span>🎂</span><b>${esc(w.name)}</b></div>`;
  }).join('') : '<div class="bempty">Be the first to wish!</div>';
}
function makeConfetti() {
  const colors = ['#E9B949', '#B3202B', '#F8DA8B', '#C8901F', '#FFF3DC', '#7A0F17', '#E0701A'];
  $('#confetti').innerHTML = Array.from({ length: 70 }, (_, i) => {
    const d = 6 + Math.random() * 6;
    return `<span class="cf" style="left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-duration:${d}s;animation-delay:${-Math.random() * d}s;width:${8 + Math.random() * 10}px;height:${14 + Math.random() * 14}px"></span>`;
  }).join('');
}
function popCake() { // a little burst of cakes when a wish arrives
  if (reducedMotion()) return;
  const box = $('#floats');
  for (let i = 0; i < 3; i++) {
    const el = document.createElement('span'); el.className = 'fl'; el.textContent = ['🎂', '🎉', '🎈'][i];
    const dur = 4 + Math.random() * 2; el.style.cssText = `left:${55 + Math.random() * 15}%;font-size:${50 + Math.round(Math.random() * 24)}px;animation-duration:${dur}s`;
    box.appendChild(el); setTimeout(() => el.remove(), dur * 1000 + 300);
  }
}

// Small floating emojis for every reaction.
function spawn(c) {
  if (!S || !['react', 'countdown', 'birthday'].includes(S.tv.view) || reducedMotion()) return;
  const box = $('#floats');
  for (const [e, n] of Object.entries(c)) {
    for (let i = 0; i < Math.min(n, 6); i++) {
      if (box.childElementCount > 45) return;
      const el = document.createElement('span');
      el.className = 'fl'; el.textContent = e;
      const dur = 4 + Math.random() * 2.5;
      el.style.cssText = `left:${3 + Math.random() * 90}%;font-size:${40 + Math.round(Math.random() * 30)}px;animation-duration:${dur}s;animation-delay:${Math.random() * 0.2}s`;
      box.appendChild(el);
      setTimeout(() => el.remove(), dur * 1000 + 400);
    }
  }
}

let burstKey = null;
function showBurst(b) {
  if (!b || !burstOk()) return hideBurst();
  const el = $('#burst');
  if (b.key !== burstKey) {
    burstKey = b.key; hotKey = b.e; renderCounts();
    const parts = Array.from({ length: 14 }, (_, i) => `<div class="part" style="transform:rotate(${i * 360 / 14}deg)"><span class="${i % 2 ? 'fly2' : 'fly1'}" style="font-size:${i % 2 ? 54 : 70}px;animation-delay:${(i % 4) * 0.08}s">${b.e}</span></div>`).join('');
    el.innerHTML = `<div class="bcenter" aria-hidden="true"><div class="ring"></div>${parts}</div><div class="big">${b.e}</div><div class="bn">× <span id="bn">${b.n}</span></div><div class="bl">${esc(b.line)}</div>`;
    el.classList.remove('hidden');
  } else { const n = $('#bn'); if (n) n.textContent = b.n; }
}
function hideBurst() { burstKey = null; hotKey = null; $('#burst').classList.add('hidden'); $('#burst').innerHTML = ''; renderCounts(); }

let wrapKey = null;
function showWrap(w) {
  const el = $('#wrap');
  if (!w || !S || S.tv.view !== 'react') { wrapKey = null; el.classList.add('hidden'); return; }
  if (w.key === wrapKey) return;
  wrapKey = w.key;
  const title = w.what.replace(/^(Song|Video|Reel|Photo|Live) · /, '');
  el.innerHTML = `<div class="wcard"><div class="k">THAT MOMENT, IN NUMBERS</div><div class="t serif">${esc(title)}</div>
    <div class="wgrid"><div><b>${fmtNum(w.total)}</b><span>reactions</span></div><div><b>${w.people} / ${Math.max(S ? S.roomSize : 0, w.people)}</b><span>people reacted</span></div>
    <div><b>${esc(w.top)}</b><span>top reaction</span></div><div><b>${esc(w.big)}</b><span>biggest burst</span></div></div>
    <div class="f">Counts start fresh for the next one</div></div>`;
  el.classList.remove('hidden');
}
