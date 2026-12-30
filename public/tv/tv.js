import { esc, $, fmtNum, reducedMotion } from '/shared/util.js';

const stage = $('#stage');
let S = null;            // latest state from the laptop
let counts = {};

// Fit the 1920×1080 stage to any screen.
function fit() {
  const k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.transform = `translate(${(window.innerWidth - 1920 * k) / 2}px, ${(window.innerHeight - 1080 * k) / 2}px) scale(${k})`;
}
window.addEventListener('resize', fit); fit();

function clock() { $('#clock').textContent = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase(); }
setInterval(clock, 10000); clock();

const socket = io({ auth: { role: 'tv' } });
socket.on('disconnect', () => $('#offline').classList.remove('hidden'));
socket.on('connect', () => $('#offline').classList.add('hidden'));
socket.on('state', (s) => { S = s; counts = s.session.counts; render(); });
socket.on('rx', (r) => { counts = r.counts; if (S) { S.session.people = r.people; renderCounts(); } spawn(r.c); });
socket.on('burst', showBurst);
socket.on('wrap', showWrap);

const LABEL = { react: 'REACTIONS', poll: 'LIVE POLL', agenda: 'AGENDA', focus: 'AGENDA' };

function render() {
  const s = S;
  document.body.classList.toggle('th-dark', s.tv.theme === 'dark');
  document.body.classList.toggle('th-light', s.tv.theme !== 'dark');
  $('#viewLabel').textContent = LABEL[s.tv.view];
  $('#online').textContent = s.online;
  for (const v of ['react', 'poll', 'agenda', 'focus']) $('#v-' + v).classList.toggle('hidden', s.tv.view !== v);
  renderNow(); renderCounts(); renderPoll(); renderAgenda(); renderFocus();
  if (s.burst && s.tv.view === 'react') showBurst(s.burst); else hideBurst();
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

// Small floating emojis for every reaction.
function spawn(c) {
  if (!S || S.tv.view !== 'react' || reducedMotion()) return;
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
  if (!b || !S || S.tv.view !== 'react') return hideBurst();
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
