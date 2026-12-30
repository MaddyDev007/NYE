import { esc, $, fmtNum, initTheme, ICON, svg, serverClock, cdParts, pad2, reloadOnNewBuild } from '/shared/util.js?v=2';

const theme = initTheme('eve-control-theme');
let socket = null, S = null, now = () => Date.now();
const savedTab = localStorage.getItem('eve-control-tab');
const ui = { tab: savedTab === 'tv' ? 'home' : savedTab || 'home', mview: 'queue', src: 'all', ended: null, showCodes: false };
const draft = { q: '', multi: false, opts: ['', ''] };
const TPL = {
  food: { q: 'Which dish did you love most tonight?', multi: false, opts: ['Classic Pepperoni', 'Chicken Diavola Pizza', 'Classic Margherita', 'Chicken Ravioli', 'Spinach & Ricotta Ravioli', 'Chicken Pad Thai'] },
  perf: { q: 'Best performance tonight? Pick all you loved', multi: true, opts: ['', '', ''] },
  blank: { q: '', multi: false, opts: ['', ''] }
};
// What the TV can show, in key order 1 to 6.
const VIEWS = [['react', 'Reactions'], ['poll', 'Poll'], ['agenda', 'Agenda'], ['focus', 'One item'], ['countdown', 'Countdown'], ['birthday', 'Birthday']];
const VIEW_NAME = Object.fromEntries(VIEWS);
const ups = (n) => `${n} upvote${n === 1 ? '' : 's'}`;

// ---------- connection and key gate ----------
function connect(key) {
  if (socket) socket.disconnect();
  socket = io({ auth: { role: 'control', key } });
  now = serverClock(socket);
  socket.on('connect_error', (err) => {
    if (err.message === 'bad_key') { localStorage.removeItem('eve-control-key'); socket.disconnect(); showGate('That key is not right.'); }
    else setConn(false);
  });
  socket.on('connect', () => { localStorage.setItem('eve-control-key', key); setConn(true); });
  socket.on('disconnect', () => setConn(false));
  socket.on('state', (s) => { reloadOnNewBuild(s.build); const first = !S; S = s; if (first) showApp(); render(); });
  socket.on('rx', (r) => { if (!S) return; Object.assign(S.session, { counts: r.counts, people: r.people, total: r.total }); renderSessionBits(); renderLiveStatus(); });
  socket.on('wrap', (w) => { if (w) { ui.ended = w; renderEnded(); } });
  socket.on('wish', (w) => { if (S && S.tv.view === 'birthday') toast(`🎂 ${w.name} wished`); });
}
function showGate(msg) { $('#appRoot').classList.add('hidden'); $('#keyGate').classList.remove('hidden'); $('#keyErr').textContent = msg || ''; $('#keyIn').focus(); }
function showApp() {
  $('#keyGate').classList.add('hidden'); $('#appRoot').classList.remove('hidden');
  if (!$('#tvPreview').src) $('#tvPreview').src = '/tv?preview=1';
  setTab(ui.tab); renderDraft();
}
$('#fKey').addEventListener('submit', (e) => { e.preventDefault(); const k = $('#keyIn').value.trim(); if (k) connect(k); });
let serverOk = false;
function setConn(ok) { serverOk = ok; paintConn(); }
function paintConn() {
  const c = $('#connChip'); const tvOk = serverOk && S && S.tvs > 0;
  c.className = 'chip ' + (tvOk ? 'ok' : 'bad');
  c.innerHTML = `<span class="gdot"></span>${!serverOk ? 'Server offline · reconnecting' : tvOk ? 'TV connected' : 'TV not connected'}`;
}

// Send an action; show a short message when it is done or fails.
async function emit(ev, payload, okMsg) {
  if (!socket) return { ok: false };
  const args = payload === undefined ? [] : Array.isArray(payload) ? payload : [payload];
  const r = await new Promise((res) => socket.timeout(6000).emit(ev, ...args, (err, out) => res(err ? { ok: false, error: 'No answer from the server. Try again.' } : out || { ok: true })));
  if (r.ok === false && r.error) toast(r.error, true);
  else if (okMsg) toast(okMsg);
  return r;
}
let toastTimer = null;
function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (isErr ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

// ---------- theme, nav, keys ----------
function paintTheme() { $('#themeBtn').innerHTML = svg(theme.get() === 'dark' ? ICON.sun : ICON.moon, 16) + (theme.get() === 'dark' ? 'Light' : 'Dark'); }
$('#themeBtn').addEventListener('click', () => { theme.toggle(); paintTheme(); });
paintTheme();
document.querySelectorAll('[data-icon]').forEach((i) => { i.innerHTML = svg(ICON[i.dataset.icon], 20); });
function setTab(t) {
  ui.tab = t; localStorage.setItem('eve-control-tab', t);
  document.querySelectorAll('#nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'));
  for (const k of ['home', 'polls', 'media', 'react', 'agenda']) $('#t-' + k).classList.toggle('hidden', k !== t);
}
$('#nav').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) setTab(b.dataset.tab); });
const showOnTv = (view) => {
  if (view === 'birthday' && S && !S.birthday.name) { // phones need a name to wish; send the operator to the card
    setTab('home'); const n = $('#bdName'); n.scrollIntoView({ block: 'center' }); n.focus();
    toast('Type the birthday name, then press "Save & show on TV".', true); return;
  }
  return emit('tv', { view }, 'TV: ' + VIEW_NAME[view]);
};
document.addEventListener('keydown', (e) => {
  if (!S || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;
  const i = Number(e.key) - 1;
  if (i >= 0 && i < VIEWS.length) { e.preventDefault(); showOnTv(VIEWS[i][0]); }
});

// ---------- render ----------
const room = () => Math.max(S.roomSize, S.online);
function render() {
  if (!S) return;
  renderHeader(); renderLiveBar(); renderHome(); renderPoll(); renderMedia(); renderReact(); renderAgenda();
}
function renderHeader() {
  paintConn();
  if (S.cloud) $('#navNote').innerHTML = 'Running online. TV: <b>/tv</b> · Phones: <b>/</b> · Join QR: <b>/join</b>';
  $('#onlineChip').textContent = `${S.online} online · ${S.joined} joined`;
  const cb = $('#codesBtn');
  cb.classList.toggle('hidden', S.mailReady);
  cb.textContent = `Login codes (${S.codes.length})`;
  cb.setAttribute('aria-expanded', ui.showCodes);
  const box = $('#codes');
  box.classList.toggle('hidden', S.mailReady || !ui.showCodes);
  box.innerHTML = `<div class="ck">Login codes · mail is not set up, so tell people their code</div>` +
    (S.codes.length ? `<table>${S.codes.map((c) => `<tr><td>${esc(c.email)}</td><td class="cd">${esc(c.code)}</td><td class="dim">${new Date(c.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</td></tr>`).join('')}</table>` : '<p class="muted">No codes asked for in the last 10 minutes.</p>');
  const pollOpen = S.poll && S.poll.status === 'open';
  $('#pollBadge').classList.toggle('hidden', !pollOpen);
  $('#mediaBadge').classList.toggle('hidden', !S.queue.length);
  $('#mediaBadge').textContent = S.queue.length;
}
$('#codesBtn').addEventListener('click', () => { ui.showCodes = !ui.showCodes; renderHeader(); });

// Live bar: always on screen
function renderLiveBar() {
  $('#tvSwitch').innerHTML = VIEWS.map(([k, n], i) => `<button class="sb${S.tv.view === k ? ' on' : ''}" data-tv="${k}" aria-pressed="${S.tv.view === k}"><kbd>${i + 1}</kbd>${n}</button>`).join('');
  const top = S.queue[0];
  const pn = $('#playNextBtn');
  pn.disabled = !top;
  pn.title = top ? `Play "${top.title}" (${ups(top.votes)})` : 'The list is empty';
  $('#lbEndPoll').classList.toggle('hidden', !(S.poll && S.poll.status === 'open'));
  renderLiveStatus();
}
function renderLiveStatus() {
  if (!S) return;
  const bits = [];
  bits.push(S.now ? `Now playing <b>${esc(S.now.title)}</b>` : 'Nothing playing');
  if (S.queue[0]) bits.push(`Next: <b>${esc(S.queue[0].title)}</b> (${S.queue[0].votes}▲)`);
  bits.push(`<b>${fmtNum(S.session.total)}</b> reactions from ${S.session.people} / ${room()}`);
  if (S.poll && S.poll.status === 'open') bits.push(`Poll open · <b>${S.poll.voters}</b> voted`);
  if (S.tv.view === 'birthday') bits.push(`Birthday · <b>${S.birthday.count}</b> wishes`);
  $('#lbStatus').innerHTML = bits.join(' · ');
}

// Home
function renderHome() {
  const n = S.now; const top = S.queue[0];
  $('#homeNow').innerHTML = (n
    ? `<div class="bigline"><span class="tag">${esc(n.type.toUpperCase())}</span> ${esc(n.title)}</div>
       <div class="subline">${n.src === 'library' ? 'Our library' : 'Dropped by ' + esc(n.by)} · ${ups(n.votes)}${n.link ? ` · <a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">Open link</a>` : ''}</div>`
    : '<div class="bigline">Nothing playing</div>') +
    `<div class="subline">${top ? `Up next: <b class="ink">${esc(top.title)}</b> · ${ups(top.votes)}` : 'The list is empty.'}</div>
     <div class="rowwrap mt">${top ? '<button class="b g" data-act="playNext">▶ Play next</button>' : ''}${n ? `<button class="b" data-played="${n.id}">Mark as played</button>` : ''}<button class="b" data-go="media">Media list</button></div>`;

  const p = S.poll;
  $('#homePoll').innerHTML = p
    ? `<div class="bigline">${esc(p.q)}</div><div class="subline">${p.status === 'open' ? `Voting open · ${p.voters} of ${room()} voted` : 'Ended · result is showing'}</div>
       <div class="rowwrap mt">${p.status === 'open' ? '<button class="b g" data-act="endPoll">End poll &amp; show result</button>' : ''}<button class="b" data-tv="poll">Show on TV</button><button class="b" data-go="polls">Open polls</button></div>`
    : `<div class="bigline">No poll running</div><div class="rowwrap mt"><button class="b g" data-go="polls">Create a poll</button></div>`;

  const ag = S.agenda; const cur = ag.find((a) => a.status === 'now'); const next = ag.find((a) => a.status === 'next');
  $('#homeAgenda').innerHTML = `<dl class="kv"><dt>On now</dt><dd>${cur ? `${esc(cur.time)} · ${esc(cur.title)}` : '—'}</dd><dt>Up next</dt><dd>${next ? `${esc(next.time)} · ${esc(next.title)}` : '—'}</dd></dl>
    <div class="rowwrap mt">${next ? `<button class="b g" data-agnow="${next.id}">Move to next item</button><button class="b" data-focus="${next.id}">Show next on TV</button>` : ''}<button class="b" data-tv="agenda">Show list on TV</button></div>`;

  const c = S.countdown;
  const card = $('#homeCd').closest('.card'); card.classList.toggle('rehearsing', c.rehearsal);
  const at = new Date(c.real);
  $('#homeCd').innerHTML = `<div class="cdtime" id="cdLeft"></div>
    <div class="subline">${c.rehearsal ? '<b class="ink">Rehearsal running on the TV.</b> Phones keep the real time.' : `To ${at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()}, ${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`}</div>
    <label class="check"><input type="checkbox" id="cdAuto" ${c.auto ? 'checked' : ''}>Switch the TV to the countdown by itself 1 minute before midnight</label>
    <div class="rowwrap mt"><button class="b g" data-tv="countdown">Show countdown on TV</button>${c.rehearsal ? '<button class="b" data-act="stopRehearsal">Stop rehearsal</button>' : '<button class="b" data-act="rehearse">Rehearse on TV (20 sec)</button>'}</div>`;
  $('#cdAuto').addEventListener('change', (e) => emit('countdown', { auto: e.target.checked }, e.target.checked ? 'The TV will switch by itself at 1 minute to midnight' : 'Auto switch is off'));
  tickCd();

  document.querySelectorAll('[data-tvtheme]').forEach((b) => b.classList.toggle('on', b.dataset.tvtheme === S.tv.theme));
  renderBirthday();
  renderSessionBits();
}

// Birthday: the form stays as typed; only the preview and the wish list follow the server.
const bd = { photo: null, loadedId: undefined };
function renderBirthday() {
  const b = S.birthday;
  if (bd.loadedId !== b.id) { bd.loadedId = b.id; if (document.activeElement !== $('#bdName')) $('#bdName').value = b.name; if (document.activeElement !== $('#bdNote')) $('#bdNote').value = b.note; }
  if (!bd.photo) $('#bdPrev').innerHTML = b.photo ? `<img src="${esc(b.photo)}" alt="">` : `<span>${esc((b.name || '🎂').charAt(0).toUpperCase())}</span>`;
  $('#bdWishes').innerHTML = b.name
    ? `<b class="ink">${fmtNum(b.count)}</b> ${b.count === 1 ? 'wish' : 'wishes'} so far${b.count ? ' · <button class="b sm" data-act="clearWishes">Clear wishes</button>' : ''}${b.wishes.length ? `<div class="wl">${b.wishes.slice(0, 12).map((w) => `<span>${esc(w.name)}</span>`).join('')}</div>` : ''}`
    : 'Phones get a "Happy Birthday" pop-up with a Wish button when this shows on the TV. Names appear on the TV as they wish.';
}
// Shrink the photo to a 720 px square on this laptop before sending.
async function squarePhoto(file) {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height); const size = Math.min(720, side);
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.86);
}
$('#bdFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { bd.photo = await squarePhoto(f); $('#bdPrev').innerHTML = `<img src="${bd.photo}" alt="">`; $('#bdFileName').textContent = f.name + ' (not saved yet)'; $('#bdErr').textContent = ''; }
  catch { $('#bdErr').textContent = 'Could not read that photo. Try a JPG or PNG.'; }
});
async function saveBirthday(show) {
  const body = { name: $('#bdName').value, note: $('#bdNote').value };
  if (bd.photo) body.photo = bd.photo;
  const r = await emit('birthday', body);
  if (!r.ok) { $('#bdErr').textContent = r.error || 'Could not save.'; return; }
  bd.photo = null; $('#bdFile').value = ''; $('#bdFileName').textContent = ''; $('#bdErr').textContent = '';
  if (show) emit('tv', { view: 'birthday' }, 'TV: Birthday · phones get the wish pop-up'); else toast('Birthday saved');
}
$('#bdSave').addEventListener('click', () => saveBirthday(false));
$('#bdShow').addEventListener('click', () => saveBirthday(true));
function tickCd() {
  const el = $('#cdLeft'); if (!S || !el) return;
  const c = S.countdown; const left = c.to - now(); const p = cdParts(left);
  el.innerHTML = left <= 0 ? `Happy New Year ${c.year}! <small>🎉</small>` : `${p.h > 0 ? pad2(p.h) + ':' : ''}${pad2(p.m)}:${pad2(p.s)} <small>${c.rehearsal ? 'rehearsal' : 'to go'}</small>`;
}
function fmtTime(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'; }
function renderSessionBits() {
  if (!S) return;
  const ses = S.session;
  $('#homeSession').innerHTML = `<div class="subline">For <b class="ink">${esc(ses.what)}</b></div><div class="big3"><div><b>${fmtNum(ses.total)}</b><div>reactions</div></div><div><b>${ses.people} / ${room()}</b><div>people</div></div><div><b data-timer>${fmtTime(now() - ses.startedAt)}</b><div>running</div></div></div>`;
  const keys = S.emojis; const c = ses.counts; const top = keys.reduce((a, e) => (c[e] > c[a] ? e : a), keys[0]); const max = Math.max(1, ...keys.map((e) => c[e]));
  $('#rWhat').textContent = ses.what;
  $('#rStats').innerHTML = `<div><b>${fmtNum(ses.total)}</b><span>reactions</span></div><div><b>${ses.people} / ${room()}</b><span>people reacted</span></div><div><b>${ses.total ? top + ' ' + fmtNum(c[top]) : '—'}</b><span>top reaction</span></div><div><b data-timer>${fmtTime(now() - ses.startedAt)}</b><span>running</span></div>`;
  $('#rEmo').innerHTML = keys.map((e) => `<div class="eb"><span>${e}</span><div class="track"><div style="width:${Math.round(c[e] / max * 100)}%"></div></div><b>${fmtNum(c[e])}</b></div>`).join('');
}
setInterval(() => {
  if (!S) return;
  document.querySelectorAll('[data-timer]').forEach((el) => { el.textContent = fmtTime(now() - S.session.startedAt); });
  tickCd();
}, 500);

// Polls
function renderPoll() {
  const p = S.poll;
  const live = $('#pollLive');
  $('#pollForm').classList.toggle('hidden', !!p && p.status === 'open');
  if (!p) live.innerHTML = '';
  else {
    const c = p.counts || []; const tot = c.reduce((a, b) => a + b, 0) || 1; const max = Math.max(1, ...c); const ended = p.status === 'ended';
    live.innerHTML = `<section class="card live" style="margin:0 0 16px">
      <div class="rowwrap between"><span class="ptag">${ended ? 'Poll ended · result is showing' : '<span class="dot"></span>Voting open'}</span><span class="muted sm">${p.multi ? 'Many options allowed' : 'Only one option'} · ${p.voters} of ${room()} voted</span></div>
      <h2 class="pq2">${esc(p.q)}</h2>
      ${p.opts.map((o, i) => { const win = ended && c[i] === max && c[i] > 0; return `<div class="prow${win ? ' win' : ''}"><div class="fill" style="width:${Math.round(c[i] / max * 100)}%"></div><div class="r"><span>${esc(o)}${win ? ' 🏆' : ''}</span><b>${c[i]} · ${Math.round(c[i] / tot * 100)}%</b></div></div>`; }).join('')}
      <p class="note">${ended ? 'The TV and phones show this result. Close it to make a new poll.' : 'Only you see these numbers. The TV and phones show the result after you end the poll.'}</p>
      <div class="rowwrap mt">${ended ? '' : '<button class="b g" data-act="endPoll">End poll &amp; show result</button>'}<button class="b" data-tv="poll">Show on TV</button>${ended ? '<button class="b" data-act="clearPoll">Close this poll</button>' : ''}</div></section>`;
  }
  $('#pastPolls').innerHTML = S.pastPolls.length ? S.pastPolls.map((x) => `<div class="li"><span>${esc(x.q)}</span><span class="muted">Winner: <b class="ink">${esc(x.win)}</b> · ${x.n} votes</span></div>`).join('') : '<p class="muted sm">No earlier polls yet.</p>';
}
function renderDraft() {
  $('#pq').value = draft.q;
  document.querySelectorAll('[data-multi]').forEach((b) => b.setAttribute('aria-pressed', String(draft.multi === (b.dataset.multi === '1'))));
  $('#pOpts').innerHTML = draft.opts.map((v, i) => `<div class="popt"><b>${'ABCDEF'[i]}</b><input class="in grow" data-opt="${i}" maxlength="60" value="${esc(v)}" placeholder="Option" aria-label="Option ${'ABCDEF'[i]}"><button class="b sm" data-delopt="${i}" aria-label="Remove option ${'ABCDEF'[i]}" ${draft.opts.length <= 2 ? 'disabled' : ''}>✕</button></div>`).join('');
  $('#addOpt').disabled = draft.opts.length >= 6;
}
$('#pq').addEventListener('input', (e) => { draft.q = e.target.value; $('#pollErr').textContent = ''; });
$('#pOpts').addEventListener('input', (e) => { if (e.target.dataset.opt) { draft.opts[+e.target.dataset.opt] = e.target.value; $('#pollErr').textContent = ''; } });
$('#addOpt').addEventListener('click', () => { if (draft.opts.length < 6) { draft.opts.push(''); renderDraft(); $(`[data-opt="${draft.opts.length - 1}"]`).focus(); } });
$('#startPoll').addEventListener('click', async () => {
  const r = await new Promise((res) => socket.emit('poll:start', { q: draft.q, multi: draft.multi, opts: draft.opts }, res));
  if (!r || !r.ok) { $('#pollErr').textContent = (r && r.error) || 'Could not start the poll.'; return; }
  Object.assign(draft, { q: '', multi: false, opts: ['', ''] }); renderDraft(); toast('Poll started and showing on the TV');
});

// Media
function renderMedia() {
  $('#mediaNow').innerHTML = S.now ? `<section class="nowbox"><div><div class="k"><span class="dot"></span>Now playing</div><div class="t1">${esc(S.now.type)} · ${esc(S.now.title)}</div>
    <div class="muted sm">${S.now.src === 'library' ? 'Our library' : 'by ' + esc(S.now.by)} · ${ups(S.now.votes)}${S.now.link ? ` · <a href="${esc(S.now.link)}" target="_blank" rel="noopener noreferrer">Open link</a>` : ''}</div></div>
    <button class="b g" data-played="${S.now.id}">Mark as played</button></section>` : '';
  document.querySelector('[data-mview="queue"]').textContent = `Up next · ${S.queue.length}`;
  document.querySelector('[data-mview="played"]').textContent = `Played · ${S.played.length}`;
  document.querySelectorAll('[data-mview]').forEach((b) => b.classList.toggle('on', b.dataset.mview === ui.mview));
  document.querySelectorAll('[data-src]').forEach((b) => b.classList.toggle('on', b.dataset.src === ui.src));
  const q = ui.mview === 'queue';
  const list = (q ? S.queue : S.played).filter((m) => ui.src === 'all' || m.src === ui.src);
  $('#mHead').innerHTML = `<tr><th scope="col" style="width:5%">#</th><th scope="col" style="width:9%">Type</th><th scope="col" style="width:32%">Title</th><th scope="col" style="width:16%">${q ? 'Dropped by' : 'Played at'}</th><th scope="col" style="width:10%">${q ? 'Votes' : 'Reactions'}</th><th scope="col" style="width:28%">Actions</th></tr>`;
  $('#mBody').innerHTML = list.map((m, i) => `<tr><td class="dim">${i + 1}</td><td><span class="tag">${esc(m.type.toUpperCase())}</span></td>
    <th scope="row">${esc(m.title)}${m.link ? ` <a href="${esc(m.link)}" target="_blank" rel="noopener noreferrer" class="sm">link</a>` : ''}</th>
    <td class="muted">${q ? esc(m.by) : esc(m.playedAt)}</td><td class="num">${q ? '▲ ' + m.votes : fmtNum(m.rx)}</td>
    <td><div class="acts">${q ? `<button class="b g sm" data-play="${m.id}">▶ Play</button><button class="b sm" data-played="${m.id}">Played</button><button class="b sm danger" data-remove="${m.id}">Remove</button>` : `<button class="b sm" data-back="${m.id}">Put back in list</button>`}</div></td></tr>`).join('');
  $('#mEmpty').classList.toggle('hidden', list.length > 0);
}
$('#libAdd').addEventListener('click', async () => {
  const title = $('#libTitle').value.trim(); if (!title) { $('#libTitle').focus(); return; }
  await emit('media:add', { type: $('#libType').value, title, link: $('#libLink').value.trim() }, 'Added to the list');
  $('#libTitle').value = ''; $('#libLink').value = ''; ui.mview = 'queue'; renderMedia();
});

// Reactions
function renderEnded() {
  const w = ui.ended;
  $('#ended').innerHTML = w ? `<section class="endcard"><div class="rowwrap between"><span class="k">Session ended · totals on the TV for 7 seconds</span><button class="b sm" data-act="closeEnded">Close</button></div>
    <div class="t1">${esc(w.what)}</div><div class="endgrid"><div><b>${fmtNum(w.total)}</b><span>reactions</span></div><div><b>${w.people} / ${Math.max(S.roomSize, w.people)}</b><span>people reacted</span></div>
    <div><b>${esc(w.top)}</b><span>top reaction</span></div><div><b>${esc(w.big)}</b><span>biggest burst</span></div><div><b>${esc(w.dur)}</b><span>how long</span></div></div></section>` : '';
}
function renderReact() {
  renderEnded();
  $('#rBursts').innerHTML = S.bursts.length ? S.bursts.map((b) => `<div class="li"><span><span style="font-size:20px">${b.e}</span> × ${b.n}</span><span class="muted">at ${esc(b.at)}</span></div>`).join('') : '<p class="muted sm">No big bursts yet in this session.</p>';
  $('#ruPeople').textContent = S.rules.people; $('#ruSecs').textContent = S.rules.secs; $('#ruCool').textContent = S.rules.cool;
  $('#autoEnd').checked = S.autoEnd;
  $('#hBody').innerHTML = S.history.length ? S.history.map((h) => `<tr><th scope="row">${esc(h.what)}</th><td class="muted">${esc(h.dur)}</td><td class="num">${fmtNum(h.total)}</td><td>${h.people} / ${Math.max(S.roomSize, h.people)}</td><td>${esc(h.top)}</td><td>${esc(h.big)}</td></tr>`).join('') : '<tr><td colspan="6" class="muted">No ended sessions yet.</td></tr>';
  renderSessionBits();
}
$('#autoEnd').addEventListener('change', (e) => emit('rules', { autoEnd: e.target.checked }));

// Agenda
function renderAgenda() {
  const chip = { done: 'Done', now: 'On now', next: 'Up next', later: 'Later' };
  $('#agList').innerHTML = S.agenda.length ? S.agenda.map((a, i) => `<div class="ag ${a.status}${S.tv.view === 'focus' && S.focus && S.focus.id === a.id ? ' focus' : ''}">
    <span class="tm">${esc(a.time)}</span><span class="tt"><b>${esc(a.title)}</b>${a.note ? `<span>${esc(a.note)}</span>` : ''}</span><span class="st">${chip[a.status]}</span>
    <div class="acts"><button class="b sm" data-agnow="${a.id}">Set as now</button><button class="b sm" data-focus="${a.id}">Show on TV</button>
    <button class="b sm" data-agmove="${a.id}" data-d="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button><button class="b sm" data-agmove="${a.id}" data-d="1" aria-label="Move down" ${i === S.agenda.length - 1 ? 'disabled' : ''}>↓</button>
    <button class="b sm danger" data-agdel="${a.id}" aria-label="Delete ${esc(a.title)}">✕</button></div></div>`).join('') : '<p class="muted">No agenda items yet. Add the first one below.</p>';
}
$('#agAdd').addEventListener('click', async () => {
  const title = $('#agTitle').value.trim(); if (!title) { $('#agTitle').focus(); return; }
  await emit('agenda:add', { time: $('#agTime').value.trim(), title, note: $('#agNote').value.trim() }, 'Added to the agenda');
  $('#agTime').value = ''; $('#agTitle').value = ''; $('#agNote').value = '';
});
$('#agToTv').addEventListener('click', () => showOnTv('agenda'));

// ---------- one click handler for the buttons drawn from state ----------
const titleOf = (mid) => { const m = S && [...S.queue, ...S.played, ...(S.now ? [S.now] : [])].find((x) => x.id === mid); return m ? m.title : 'it'; };
const agTitle = (aid) => { const a = S && S.agenda.find((x) => x.id === aid); return a ? a.title : 'the item'; };
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || !socket || b.disabled) return;
  const d = b.dataset;
  if (d.tv) return showOnTv(d.tv);
  if (d.tvtheme) return emit('tv', { theme: d.tvtheme }, `TV look: ${d.tvtheme === 'dark' ? 'Dark' : 'Light'}`);
  if (d.focus) return emit('tv', { focusId: d.focus }, `TV: ${agTitle(d.focus)}`);
  if (d.go) return setTab(d.go);
  if (d.play) return emit('media:play', d.play, `Playing: ${titleOf(d.play)}`);
  if (d.played) return emit('media:played', d.played, 'Marked as played');
  if (d.remove) { if (confirm(`Remove "${titleOf(d.remove)}" from the list?`)) emit('media:remove', d.remove, 'Removed'); return; }
  if (d.back) return emit('media:back', d.back, 'Back in the list');
  if (d.mview) { ui.mview = d.mview; return renderMedia(); }
  if (d.src) { ui.src = d.src; return renderMedia(); }
  if (d.multi) { draft.multi = d.multi === '1'; return renderDraft(); }
  if (d.delopt) { if (draft.opts.length > 2) { draft.opts.splice(+d.delopt, 1); renderDraft(); } return; }
  if (d.tpl) { Object.assign(draft, JSON.parse(JSON.stringify(TPL[d.tpl]))); renderDraft(); $('#pq').focus(); return; }
  if (d.rule) { const k = d.rule; return emit('rules', { [k]: S.rules[k] + Number(d.d) }); }
  if (d.agnow) return emit('agenda:now', d.agnow, `On now: ${agTitle(d.agnow)}`);
  if (d.agmove) return emit('agenda:move', [d.agmove, Number(d.d)]);
  if (d.agdel) { if (confirm(`Delete "${agTitle(d.agdel)}" from the agenda?`)) emit('agenda:remove', d.agdel, 'Deleted'); return; }
  switch (d.act) {
    case 'playNext': { const top = S.queue[0]; if (top) emit('media:play', top.id, `Playing: ${top.title}`); return; }
    case 'endSession': { const r = await emit('session:end'); if (r && r.what) { ui.ended = r; renderEnded(); toast('Session ended · totals on the TV for 7 seconds'); } return; }
    case 'endPoll': return emit('poll:end', undefined, 'Poll ended · result on the TV');
    case 'clearPoll': return emit('poll:clear');
    case 'rehearse': return emit('countdown', { rehearse: 20 }, 'Rehearsal: 20 second countdown on the TV');
    case 'stopRehearsal': return emit('countdown', { real: true }, 'Back to the real countdown');
    case 'closeEnded': ui.ended = null; return renderEnded();
    case 'clearWishes': if (confirm('Clear all birthday wishes?')) emit('birthday:clear', undefined, 'Wishes cleared'); return;
  }
});

// ---------- go ----------
const saved = localStorage.getItem('eve-control-key');
const fromUrl = new URLSearchParams(location.search).get('key');
if (fromUrl) { history.replaceState(null, '', '/control'); connect(fromUrl); }
else if (saved) connect(saved); else showGate();
