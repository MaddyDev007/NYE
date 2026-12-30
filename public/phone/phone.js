import { esc, $, fmtNum, reducedMotion, initTheme, ICON, svg, connBanner, serverClock, cdParts, pad2, reloadOnNewBuild } from '/shared/util.js?v=2';
import { fireworks } from '/shared/fireworks.js?v=2';

const theme = initTheme('eve-theme');
const NAMES = { '😂': 'Laugh', '🔥': 'Fire', '😍': 'Love', '👏': 'Clap', '🎉': 'Party', '😮': 'Wow' };
const TYPES = {
  Song: ['Song name', 'e.g. Karuppa Kooda Vaa', 'Spotify or YouTube link (optional)'],
  Video: ['What is the video?', 'e.g. Jai Shree speaks about Denkanikottai', 'YouTube link (optional)'],
  Reel: ['What is the reel about?', 'e.g. Comedy about Monday stand-ups', 'Instagram link (optional)'],
  Photo: ['Photo caption', 'e.g. Our team at the 2026 trip', 'Photo link: Drive or Instagram (optional)']
};
let socket = null, S = null, now = () => Date.now();
const ui = { tab: 'react', pollId: null, picks: [], editing: false, mine: 0, sessionKey: null, showPlayed: false, dropType: 'Song', toastTimer: null };

// ---------- theme buttons ----------
function paintThemeButtons() {
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
    b.innerHTML = svg(theme.get() === 'dark' ? ICON.sun : ICON.moon, 20);
    b.setAttribute('aria-label', theme.get() === 'dark' ? 'Light theme' : 'Dark theme');
  });
  document.querySelector('meta[name=theme-color]').content = theme.get() === 'dark' ? '#0E0806' : '#FBF5EA';
}
document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => { theme.toggle(); paintThemeButtons(); }));
paintThemeButtons();
document.querySelectorAll('[data-icon]').forEach((i) => { i.innerHTML = svg(ICON[i.dataset.icon], 24); });

// ---------- login ----------
const auth = { get token() { return localStorage.getItem('eve-token'); } };
function showLogin(step) {
  $('#loading').classList.add('hidden');
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  $('#fEmail').classList.toggle('hidden', step !== 'email');
  $('#fCode').classList.toggle('hidden', step !== 'code');
  (step === 'email' ? $('#email') : $('#code')).focus();
}
async function post(url, body) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch { return { ok: false, error: 'No connection. Check the Wi-Fi and try again.' }; }
}
async function sendCode() {
  const email = $('#email').value.trim().toLowerCase();
  $('#emailErr').textContent = '';
  if (!email) { $('#emailErr').textContent = 'Type your @hash8.io email.'; return false; }
  const btn = $('#fEmail .gb'); btn.disabled = true;
  const r = await post('/api/login/code', { email });
  btn.disabled = false;
  if (!r.ok) { $('#emailErr').textContent = r.error; return false; }
  localStorage.setItem('eve-email', email);
  $('#resend').classList.toggle('hidden', !!r.fixed);
  $('#codeLabel').textContent = r.fixed ? 'Enter the event code' : r.mailed ? `6-digit code sent to ${email}` : `Ask the event team for your 6-digit code (${email})`;
  return true;
}
$('#fEmail').addEventListener('submit', async (e) => { e.preventDefault(); if (await sendCode()) { $('#code').value = ''; $('#codeErr').textContent = ''; showLogin('code'); } });
$('#fCode').addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = $('#code').value.replace(/\D/g, '');
  if (code.length !== 6) { $('#codeErr').textContent = 'Enter all 6 digits.'; return; }
  const btn = $('#fCode .gb'); btn.disabled = true;
  const r = await post('/api/login/verify', { email: localStorage.getItem('eve-email'), code });
  btn.disabled = false;
  if (!r.ok) { $('#codeErr').textContent = r.error; return; }
  localStorage.setItem('eve-token', r.token); localStorage.setItem('eve-name', r.name);
  start();
});
$('#code').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
$('#changeEmail').addEventListener('click', () => showLogin('email'));
$('#resend').addEventListener('click', async () => { $('#email').value = localStorage.getItem('eve-email') || ''; $('#codeErr').textContent = (await sendCode()) ? 'New code sent.' : $('#emailErr').textContent; });

// ---------- profile menu: tap the avatar, then Log out ----------
function toggleMe(open) {
  const m = $('#meMenu'); const show = open ?? m.classList.contains('hidden');
  m.classList.toggle('hidden', !show); $('#avatar').setAttribute('aria-expanded', String(show));
  if (show) $('#logoutBtn').focus();
}
$('#avatar').addEventListener('click', (e) => { e.stopPropagation(); toggleMe(); });
document.addEventListener('click', (e) => { if (!e.target.closest('#meMenu')) toggleMe(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleMe(false); });
$('#logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('eve-token'); localStorage.removeItem('eve-name'); // the email stays filled in for next time
  if (socket) socket.disconnect();
  location.replace('/');
});

// ---------- app ----------
function start() {
  if (socket) socket.disconnect();
  socket = io({ auth: { role: 'phone', token: auth.token } });
  connBanner(socket);
  now = serverClock(socket);
  socket.on('connect_error', (err) => {
    if (err.message === 'login') { localStorage.removeItem('eve-token'); socket.disconnect(); socket = null; showLogin('email'); return; }
    if (!S) $('#loading').textContent = 'Cannot reach the party server. Check the Wi-Fi; retrying…';
  });
  socket.on('state', (s) => { reloadOnNewBuild(s.build); const first = !S; S = s; if (first) showApp(); render(); });
  socket.on('rx', (r) => { if (!S) return; S.session.total = r.total; $('#room').textContent = fmtNum(r.total); });
  socket.on('burst', (b) => {
    if (!b) return;
    const el = $('#banner');
    el.innerHTML = `<span>${b.e}</span>${esc(b.line.replace(/^THE (WHOLE )?/, ''))} · ×${b.n} ON TV`;
    el.classList.remove('hidden');
    clearTimeout(ui.bannerTimer); ui.bannerTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  });
}
function showApp() {
  $('#loading').classList.add('hidden');
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  const name = S.me.name || 'You';
  $('#avatar').textContent = name.charAt(0).toUpperCase();
  $('#avatar').title = S.me.email;
  $('#meName').textContent = name; $('#meEmail').textContent = S.me.email;
  $('#emoGrid').innerHTML = S.emojis.map((e) => `<button data-e="${e}" aria-label="React ${NAMES[e]}"><span>${e}</span>${NAMES[e]}</button>`).join('');
  $('#emoGrid').addEventListener('pointerdown', (ev) => { const b = ev.target.closest('button[data-e]'); if (b) react(b.dataset.e); });
  $('#emoGrid').addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.dataset.e) { ev.preventDefault(); react(ev.target.dataset.e); } });
  renderTypes();
}
function setTab(t) {
  ui.tab = t;
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'));
  for (const k of ['react', 'poll', 'vote', 'drop']) $('#t-' + k).classList.toggle('hidden', k !== t);
  $('#tabTitle').textContent = { react: 'React', poll: 'Poll', vote: 'Up vote', drop: 'Drop' }[t];
  if (t !== 'vote') $('#toast').classList.add('hidden');
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

function render() {
  if (!S) return;
  const key = S.session.startedAt;
  if (ui.sessionKey !== key) { ui.sessionKey = key; ui.mine = 0; }
  renderReact(); renderPoll(); renderVote();
  renderPreview(); tickCountdown(); renderBirthday();
}

// React
function renderReact() {
  const n = S.now;
  $('#nType').textContent = n ? n.type.toUpperCase() : 'LIVE';
  $('#nTitle').textContent = n ? n.title : S.session.what;
  $('#nBy').textContent = n ? (n.src === 'library' ? 'from our library' : 'dropped by ' + n.by) : 'React to what is on stage';
  $('#mine').textContent = fmtNum(ui.mine);
  $('#room').textContent = fmtNum(S.session.total);
  $('#ruleN').textContent = S.rules ? S.rules.people : 3;
}
function react(e) {
  if (!socket) return;
  socket.emit('react', e);
  ui.mine++; $('#mine').textContent = fmtNum(ui.mine);
  if (navigator.vibrate) navigator.vibrate(8);
  if (reducedMotion()) return;
  const box = $('#myFloats'); if (box.childElementCount > 14) return;
  const el = document.createElement('span'); el.textContent = e; el.style.left = (8 + Math.random() * 78) + '%';
  box.appendChild(el); setTimeout(() => el.remove(), 1350);
}

// ---------- Birthday wish ----------
// Priority: the moment Control puts the birthday on the TV, every phone opens a full-screen wish pop-up,
// and a banner stays on top of every tab until the birthday leaves the TV.
const firstName = (n) => String(n || '').split(' ')[0];
const bdName = (b) => b.name || 'our birthday star';
function bdPic(b) { return b.photo ? `<img src="${esc(b.photo)}" alt="${esc(bdName(b))}">` : `<span class="ini">🎂</span>`; }
const bdUi = { wasOn: false, closeTimer: null };
function renderBirthday() {
  const b = S.birthday; const on = S.tv.view === 'birthday';
  const card = $('#bdCard'); card.classList.toggle('hidden', !on);
  if (on) card.innerHTML = `${bdPic(b)}<div class="tx"><div class="k">BIRTHDAY 🎂</div><div class="n">${esc(bdName(b))}</div></div><button type="button" data-bdwish ${b.mine ? 'disabled' : ''}>${b.mine ? 'Wished ✓' : 'Wish 🎂'}</button>`;
  if (on && !bdUi.wasOn) openBirthday(b);          // just switched on (or the page opened during it)
  else if (on && !$('#bdOv').classList.contains('hidden')) fillBirthday(b); // name or photo changed while open
  if (!on && bdUi.wasOn) closeBirthday();
  bdUi.wasOn = on;
}
function fillBirthday(b) {
  const img = $('#bdImg');
  if (b.photo) { if (img.getAttribute('src') !== b.photo) img.src = b.photo; img.alt = bdName(b); img.classList.remove('hidden'); $('#bdInit').classList.add('hidden'); }
  else { img.classList.add('hidden'); $('#bdInit').textContent = '🎂'; $('#bdInit').classList.remove('hidden'); }
  $('#bdName').textContent = bdName(b); $('#bdNote').textContent = b.note || '';
  if (b.mine) { $('#bdWish').classList.add('hidden'); $('#bdDone').textContent = 'You wished! Your name is on the TV 🎉'; $('#bdDone').classList.remove('hidden'); }
  else { $('#bdWish').textContent = b.name ? `Wish ${firstName(b.name)} 🎂` : 'Send your wish 🎂'; $('#bdWish').classList.remove('hidden'); }
}
function openBirthday(b) {
  clearTimeout(bdUi.closeTimer);
  $('#bdDone').classList.add('hidden');
  fillBirthday(b);
  $('#bdOv').classList.remove('hidden');
  if (b.mine) bdUi.closeTimer = setTimeout(closeBirthday, 2500); else $('#bdWish').focus();
  if (navigator.vibrate) navigator.vibrate([80, 50, 80, 50, 120]);
}
function closeBirthday() { clearTimeout(bdUi.closeTimer); $('#bdOv').classList.add('hidden'); }
function sendWish() {
  if (!socket || !S) return;
  socket.emit('birthday:wish', (r) => {
    if (!r || !r.ok) { $('#bdDone').textContent = (r && r.error) || 'Could not send. Try again.'; $('#bdDone').classList.remove('hidden'); return; }
    $('#bdWish').classList.add('hidden');
    $('#bdDone').textContent = 'Sent! Your name is on the TV 🎉'; $('#bdDone').classList.remove('hidden');
    if (navigator.vibrate) navigator.vibrate(30);
    bdUi.closeTimer = setTimeout(closeBirthday, 1800);
  });
}
$('#bdWish').addEventListener('click', sendWish);
$('#bdLater').addEventListener('click', closeBirthday);
document.addEventListener('click', (e) => { if (e.target.closest('[data-bdwish]')) sendWish(); });

// ---------- New Year countdown ----------
// The card shows in the last 30 minutes (or when the TV shows the countdown); the full screen takes over for the last 10 seconds.
const pfw = fireworks($('#pfw'), { rate: 1.2, scale: 1, isLight: () => document.body.classList.contains('th-light') });
const cd = { last: null, ov: null, closedFor: null };
function tickCountdown() {
  if (!S || !S.countdown) return;
  const c = S.countdown; const left = c.to - now(); const p = cdParts(left);
  const show = S.tv.view === 'countdown' || (left <= 30 * 60000 && left > -20 * 60000);
  const card = $('#cdCard'); card.classList.toggle('hidden', !show);
  if (show) {
    const done = left <= 0;
    card.classList.toggle('done', done);
    const time = p.h > 0 ? `${p.h}:${pad2(p.m)}:${pad2(p.s)}` : `${pad2(p.m)}:${pad2(p.s)}`;
    card.innerHTML = done
      ? `<div><div class="k">HAPPY NEW YEAR</div><div class="s">Welcome to ${c.year}!</div></div><b>🎉 ${c.year}</b>`
      : `<div><div class="k">COUNTDOWN TO ${c.year}</div><div class="s">until midnight</div></div><b>${time}</b>`;
  }
  // Full screen: the last 10 seconds, then Happy New Year for 2 minutes (unless closed).
  const mode = left > 0 && left <= 10000 ? 'count' : left <= 0 && left > -120000 ? 'happy' : null;
  if (cd.closedFor === c.to) return setOverlay(null);
  setOverlay(mode, p.secs, c.year);
}
function setOverlay(mode, secs, year) {
  const ov = $('#hnyOv');
  if (!mode) { if (cd.ov) { ov.classList.add('hidden'); pfw.stop(); cd.ov = null; } return; }
  if (cd.ov !== mode) {
    cd.ov = mode; ov.classList.remove('hidden');
    document.querySelectorAll('.ovYear').forEach((e) => { e.textContent = year; });
    $('#ovCount').classList.toggle('hidden', mode !== 'count');
    $('#ovHappy').classList.toggle('hidden', mode !== 'happy');
    if (mode === 'happy') { if (!reducedMotion()) pfw.start(); if (navigator.vibrate) navigator.vibrate([80, 60, 80, 60, 200]); }
  }
  if (mode === 'count' && cd.last !== secs) {
    cd.last = secs; const n = $('#ovNum'); n.textContent = secs;
    n.classList.remove('tick'); void n.offsetWidth; n.classList.add('tick');
    if (navigator.vibrate) navigator.vibrate(30);
  }
}
setInterval(tickCountdown, 200);
$('#ovClose').addEventListener('click', () => { if (S) cd.closedFor = S.countdown.to; setOverlay(null); });
$('#ovSend').addEventListener('click', () => react('🎉'));

// Poll
function renderPoll() {
  const p = S.poll; const box = $('#t-poll');
  const badge = $('#pollBadge');
  badge.classList.toggle('hidden', !(p && p.status === 'open' && !p.mine));
  badge.textContent = 'NEW';
  if (!p) { box.innerHTML = `<div class="emptybox"><div class="serif">No poll right now</div><p>When the team starts a poll, it shows up here.</p></div>`; return; }
  if (ui.pollId !== p.id) { ui.pollId = p.id; ui.picks = p.mine ? p.mine.slice() : []; ui.editing = false; }
  const ended = p.status === 'ended';
  const voted = !!p.mine && !ui.editing;
  const picks = ended || voted ? (p.mine || []) : ui.picks;
  const c = p.counts || []; const tot = c.reduce((a, b) => a + b, 0) || 1; const max = Math.max(1, ...c);
  const opts = p.opts.map((o, i) => {
    const on = picks.includes(i); const win = ended && c[i] === max && c[i] > 0;
    return `<button class="opt${p.multi ? ' multi' : ''}${on ? ' on' : ''}${win ? ' win' : ''}" data-i="${i}" aria-pressed="${on}" ${ended || voted ? 'aria-disabled="true"' : ''}>
      <span class="fill" style="width:${ended ? Math.round(c[i] / max * 100) : 0}%"></span>
      <span class="r"><span class="box" aria-hidden="true"></span><span class="t">${esc(o)}</span>${ended ? `<span class="pc">${Math.round(c[i] / tot * 100)}%</span>` : ''}</span></button>`;
  }).join('');
  let foot = '';
  if (ended) foot = `<p class="endnote">Poll ended · ${p.voters} voted.${p.mine ? ' Gold ring = your pick.' : ''}</p>`;
  else if (voted) foot = `<div class="saved"><b>Vote saved ✓</b><p>Results show here when the poll ends.</p><button id="changeVote">Change my vote</button></div>`;
  else foot = `<button id="submitVote" class="gb" style="margin-top:14px" ${ui.picks.length ? '' : 'aria-disabled="true"'}>Submit my vote</button><p id="voteErr" class="err msg" role="alert"></p>`;
  box.innerHTML = `<div class="caps pk2">${ended ? '' : '<span class="dot"></span>'}${ended ? 'POLL RESULT' : 'VOTING OPEN'}</div>
    <h2 class="serif pq">${esc(p.q)}</h2><div class="muted" style="font-size:14px">${ended ? 'Here is how the room voted' : p.multi ? 'Choose all you like' : 'Choose one'}</div>
    <div class="opts">${opts}</div>${foot}`;
  if (!ended && !voted) $('#submitVote').style.opacity = ui.picks.length ? '1' : '.5';
}
$('#t-poll').addEventListener('click', (ev) => {
  const p = S && S.poll; if (!p) return;
  const opt = ev.target.closest('.opt');
  if (opt && opt.getAttribute('aria-disabled') !== 'true') {
    const i = Number(opt.dataset.i);
    ui.picks = p.multi ? (ui.picks.includes(i) ? ui.picks.filter((x) => x !== i) : ui.picks.concat(i)) : [i];
    renderPoll(); return;
  }
  if (ev.target.id === 'changeVote') { ui.editing = true; ui.picks = (p.mine || []).slice(); renderPoll(); return; }
  if (ev.target.id === 'submitVote') {
    if (!ui.picks.length) { $('#voteErr').textContent = p.multi ? 'Pick at least one option.' : 'Pick one option.'; return; }
    socket.emit('vote', { pollId: p.id, picks: ui.picks }, (r) => { if (r && r.ok) { ui.editing = false; } else if (r) { $('#voteErr').textContent = r.error; } });
  }
});

// Up vote
function renderVote() {
  const n = S.now;
  $('#vNow').innerHTML = n ? `<span class="dot"></span><span><b>NOW PLAYING</b>${esc(n.type)} · ${esc(n.title)}</span>` : `<span><b>NOW PLAYING</b>Nothing yet</span>`;
  $('#queue').innerHTML = S.queue.length ? S.queue.map((m, i) => `<div class="qi${m.mine ? ' mine' : ''}"><span class="rk">${i + 1}</span>
      <span class="bd"><span class="ty">${esc(m.type.toUpperCase())}</span><span class="ti">${esc(m.title)}</span><span class="by">by ${esc(m.by)}</span></span>
      <button class="upb" data-id="${m.id}" aria-pressed="${m.mine}" aria-label="Upvote ${esc(m.title)}">${svg(ICON.up, 16, 2.4)}${m.votes}</button></div>`).join('')
    : '<div class="emptybox"><p>Nothing in the list yet. Be the first to drop something!</p></div>';
  $('#playedBtn').textContent = (ui.showPlayed ? 'Hide played' : 'Show played') + ' · ' + S.played.length;
  $('#playedBtn').setAttribute('aria-expanded', ui.showPlayed);
  $('#played').classList.toggle('hidden', !ui.showPlayed);
  $('#played').innerHTML = S.played.map((m) => `<div><span>${esc(m.type)} · ${esc(m.title)}</span><span>played</span></div>`).join('');
}
$('#queue').addEventListener('click', (ev) => { const b = ev.target.closest('.upb'); if (b) socket.emit('upvote', b.dataset.id); });
$('#playedBtn').addEventListener('click', () => { ui.showPlayed = !ui.showPlayed; renderVote(); });

// Drop
function renderTypes() {
  $('#types').innerHTML = Object.keys(TYPES).map((t) => `<button type="button" data-t="${t}" aria-pressed="${ui.dropType === t}">${t}</button>`).join('');
  const [label, ph, linkPh] = TYPES[ui.dropType];
  $('#nameLabel').textContent = label; $('#dTitle').placeholder = ph; $('#dLink').placeholder = linkPh;
  renderPreview();
}
function renderPreview() {
  $('#pType').textContent = ui.dropType.toUpperCase();
  $('#pTitle').textContent = $('#dTitle').value.trim() || TYPES[ui.dropType][1].replace('e.g. ', '');
  $('#pBy').textContent = 'by ' + (S ? S.me.name : localStorage.getItem('eve-name') || 'you');
}
$('#types').addEventListener('click', (ev) => { const b = ev.target.closest('button[data-t]'); if (b) { ui.dropType = b.dataset.t; renderTypes(); } });
$('#dTitle').addEventListener('input', () => { $('#dropErr').textContent = ''; renderPreview(); });
$('#fDrop').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const title = $('#dTitle').value.trim();
  if (!title) { $('#dropErr').textContent = 'Give it a name first.'; return; }
  const btn = $('#fDrop .gb'); btn.disabled = true;
  socket.emit('drop', { type: ui.dropType, title, link: $('#dLink').value.trim() }, (r) => {
    btn.disabled = false;
    if (!r || !r.ok) { $('#dropErr').textContent = (r && r.error) || 'Could not drop it. Try again.'; return; }
    $('#dTitle').value = ''; $('#dLink').value = ''; renderPreview();
    setTab('vote');
    $('#toast').classList.remove('hidden');
    clearTimeout(ui.toastTimer); ui.toastTimer = setTimeout(() => $('#toast').classList.add('hidden'), 5000);
  });
});

// ---------- go ----------
if (auth.token) start(); else { $('#email').value = localStorage.getItem('eve-email') || ''; showLogin('email'); }
