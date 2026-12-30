import { esc, $, fmtNum, initTheme, ICON, svg } from '/shared/util.js';

const theme = initTheme('eve-control-theme');
let socket = null, S = null;
const ui = { tab: localStorage.getItem('eve-control-tab') || 'tv', mview: 'queue', src: 'all', ended: null, showCodes: false };
const draft = { q: '', multi: false, opts: ['', ''] };
const TPL = {
  food: { q: 'Which dish did you love most tonight?', multi: false, opts: ['Classic Pepperoni', 'Chicken Diavola Pizza', 'Classic Margherita', 'Chicken Ravioli', 'Spinach & Ricotta Ravioli', 'Chicken Pad Thai'] },
  perf: { q: 'Best performance tonight? Pick all you loved', multi: true, opts: ['', '', ''] },
  blank: { q: '', multi: false, opts: ['', ''] }
};
const VIEW_NAME = { react: 'Reactions', poll: 'Poll', agenda: 'Agenda list', focus: 'Agenda · one item' };

// ---------- key gate ----------
function connect(key) {
  if (socket) socket.disconnect();
  socket = io({ auth: { role: 'control', key } });
  socket.on('connect_error', (err) => {
    if (err.message === 'bad_key') { localStorage.removeItem('eve-control-key'); socket.disconnect(); showGate('That key is not right.'); }
    else setConn(false);
  });
  socket.on('connect', () => { localStorage.setItem('eve-control-key', key); setConn(true); });
  socket.on('disconnect', () => setConn(false));
  socket.on('state', (s) => { const first = !S; S = s; if (first) showApp(); render(); });
  socket.on('rx', (r) => { if (!S) return; S.session.counts = r.counts; S.session.people = r.people; S.session.total = r.total; renderSessionBits(); });
  socket.on('wrap', (w) => { if (w) { ui.ended = w; renderEnded(); } });
}
function showGate(msg) { $('#appRoot').classList.add('hidden'); $('#keyGate').classList.remove('hidden'); $('#keyErr').textContent = msg || ''; $('#keyIn').focus(); }
function showApp() { $('#keyGate').classList.add('hidden'); $('#appRoot').classList.remove('hidden'); setTab(ui.tab); renderDraft(); }
$('#fKey').addEventListener('submit', (e) => { e.preventDefault(); const k = $('#keyIn').value.trim(); if (k) connect(k); });
let serverOk = false;
function setConn(ok) { serverOk = ok; paintConn(); }
function paintConn() {
  const c = $('#connChip'); if (!c) return;
  const tvOk = serverOk && S && S.tvs > 0;
  c.className = 'chip ' + (tvOk ? 'ok' : 'bad');
  c.innerHTML = `<span class="gdot"></span>${!serverOk ? 'Server offline · reconnecting' : tvOk ? 'TV connected' : 'TV not connected'}`;
}
const emit = (ev, ...args) => new Promise((res) => socket.emit(ev, ...args, (r) => res(r || { ok: true })));

// ---------- theme + nav ----------
function paintTheme() { $('#themeBtn').innerHTML = svg(theme.get() === 'dark' ? ICON.sun : ICON.moon, 16) + (theme.get() === 'dark' ? 'Light theme' : 'Dark theme'); }
$('#themeBtn').addEventListener('click', () => { theme.toggle(); paintTheme(); });
paintTheme();
document.querySelectorAll('[data-icon]').forEach((i) => { i.innerHTML = svg(ICON[i.dataset.icon], 20); });
function setTab(t) {
  ui.tab = t; localStorage.setItem('eve-control-tab', t);
  document.querySelectorAll('#nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'));
  for (const k of ['tv', 'polls', 'media', 'react', 'agenda']) $('#t-' + k).classList.toggle('hidden', k !== t);
}
$('#nav').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) setTab(b.dataset.tab); });

// ---------- render ----------
function render() {
  if (!S) return;
  renderHeader(); renderTv(); renderPoll(); renderMedia(); renderReact(); renderAgenda();
}
function renderHeader() {
  paintConn();
  if (S.cloud) $('#navNote').innerHTML = 'Running online. TV: <b>/tv</b> · Phones: <b>/</b> · Join QR: <b>/join</b>';
  $('#onlineChip').textContent = `${S.online} people online · ${S.joined} joined`;
  $('#onTvChip').textContent = 'On TV: ' + VIEW_NAME[S.tv.view];
  const cb = $('#codesBtn');
  cb.classList.toggle('hidden', S.mailReady);
  cb.textContent = `Login codes (${S.codes.length})`;
  cb.setAttribute('aria-expanded', ui.showCodes);
  const box = $('#codes');
  box.classList.toggle('hidden', S.mailReady || !ui.showCodes);
  box.innerHTML = `<div class="caps ck">LOGIN CODES · MAIL IS NOT SET UP, SO TELL PEOPLE THEIR CODE</div>` +
    (S.codes.length ? `<table>${S.codes.map((c) => `<tr><td>${esc(c.email)}</td><td class="cd">${esc(c.code)}</td><td class="dim">${new Date(c.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</td></tr>`).join('')}</table>` : '<p class="muted">No codes asked for in the last 10 minutes.</p>');
  $('#pollBadge').classList.toggle('hidden', !(S.poll && S.poll.status === 'open'));
  $('#mediaBadge').classList.toggle('hidden', !S.queue.length);
  $('#mediaBadge').textContent = S.queue.length;
}
$('#codesBtn').addEventListener('click', () => { ui.showCodes = !ui.showCodes; renderHeader(); });

function nowHtml(withLink) {
  const n = S.now;
  if (!n) return `<div class="muted" style="margin-top:10px">Nothing playing.${S.queue[0] ? ` Top voted: <b class="ink">${esc(S.queue[0].title)}</b>` : ''}</div>
    ${S.queue[0] ? `<div style="margin-top:14px"><button class="b g" data-play="${S.queue[0].id}">Play top voted</button></div>` : ''}`;
  return `<div class="nowline"><span class="tag">${esc(n.type.toUpperCase())}</span><span class="serif">${esc(n.title)}</span></div>
    <div class="muted sm" style="margin-top:6px">${n.src === 'library' ? 'Our library' : 'by ' + esc(n.by)} · ${n.votes} upvotes${withLink && n.link ? ` · <a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">open link</a>` : ''}</div>
    <div class="rowwrap" style="margin-top:14px"><button class="b g" data-played="${n.id}">Mark as played</button><button class="b" data-go="media">Open media list</button></div>`;
}
function renderTv() {
  const p = S.poll; const tv = S.tv;
  const opts = [
    ['react', 'Reactions', S.now ? 'For ' + S.now.title : 'For what is on stage', ICON.react],
    ['poll', 'Poll', p ? (p.status === 'open' ? `Voting open · ${p.voters} votes` : 'Showing result') : 'No poll yet', ICON.poll],
    ['agenda', 'Agenda list', 'Done, now and next', ICON.agenda],
    ['focus', 'Agenda · one item', S.focus ? S.focus.title : 'Pick an item', ICON.one]
  ];
  $('#tvOpts').innerHTML = opts.map(([k, n, sub, icon]) => `<button class="tvopt${tv.view === k ? ' on' : ''}" data-tv="${k}"><i>${svg(icon, 26)}</i><b>${n}</b><small>${esc(sub)}</small>${tv.view === k ? '<em>ON TV</em>' : ''}</button>`).join('');
  document.querySelectorAll('[data-tvtheme]').forEach((b) => b.classList.toggle('on', b.dataset.tvtheme === tv.theme));
  const fr = $('#focusRow');
  fr.classList.toggle('hidden', tv.view !== 'focus');
  fr.innerHTML = '<span class="muted sm">Which item:</span>' + S.agenda.map((a) => `<button class="b${S.focus && S.focus.id === a.id ? ' on' : ''}" data-focus="${a.id}">${esc(a.title)}</button>`).join('');
  $('#tvNow').innerHTML = nowHtml(true);
  $('#tvPoll').innerHTML = `<div style="margin-top:10px;font-size:17px">${p ? esc(p.q) : 'No poll running'}</div><div class="muted sm" style="margin-top:6px">${p ? (p.status === 'open' ? `Voting open · ${p.voters} voted` : 'Ended · result shown') : 'Create one in Polls'}</div>`;
  renderSessionBits();
}
function fmtTime(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'; }
function renderSessionBits() {
  if (!S) return;
  const ses = S.session; const room = Math.max(S.roomSize, S.online);
  $('#tvSession').innerHTML = `<div class="big3"><div><b>${fmtNum(ses.total)}</b><div>reactions</div></div><div><b>${ses.people} / ${room}</b><div>people</div></div><div><b data-timer>${fmtTime(Date.now() - ses.startedAt)}</b><div>running</div></div></div>`;
  const keys = S.emojis; const c = ses.counts; const top = keys.reduce((a, e) => (c[e] > c[a] ? e : a), keys[0]); const max = Math.max(1, ...keys.map((e) => c[e]));
  $('#rWhat').textContent = ses.what;
  $('#rStats').innerHTML = `<div><b>${fmtNum(ses.total)}</b><span>reactions</span></div><div><b>${ses.people} / ${room}</b><span>people reacted</span></div><div><b>${ses.total ? top + ' ' + fmtNum(c[top]) : '—'}</b><span>top reaction</span></div><div><b data-timer>${fmtTime(Date.now() - ses.startedAt)}</b><span>running</span></div>`;
  $('#rEmo').innerHTML = keys.map((e) => `<div class="eb"><span>${e}</span><div class="track"><div style="width:${Math.round(c[e] / max * 100)}%"></div></div><b>${fmtNum(c[e])}</b></div>`).join('');
}
setInterval(() => { if (S) document.querySelectorAll('[data-timer]').forEach((el) => { el.textContent = fmtTime(Date.now() - S.session.startedAt); }); }, 1000);

// Polls
function renderPoll() {
  const p = S.poll;
  const live = $('#pollLive');
  $('#pollForm').classList.toggle('hidden', !!p && p.status === 'open');
  if (!p) { live.innerHTML = ''; }
  else {
    const c = p.counts || []; const tot = c.reduce((a, b) => a + b, 0) || 1; const max = Math.max(1, ...c); const ended = p.status === 'ended';
    live.innerHTML = `<section class="card live" style="margin-top:0">
      <div class="rowwrap between"><span class="ptag">${ended ? '' : '<span class="dot"></span>'}${ended ? 'POLL ENDED · RESULT SHOWN' : 'VOTING OPEN'}</span><span class="muted sm">${p.multi ? 'Many options allowed' : 'Only one option'} · ${p.voters} of ${Math.max(S.roomSize, S.online)} voted</span></div>
      <h2 class="serif pq2">${esc(p.q)}</h2>
      ${p.opts.map((o, i) => { const win = ended && c[i] === max && c[i] > 0; return `<div class="prow${win ? ' win' : ''}"><div class="fill" style="width:${Math.round(c[i] / max * 100)}%"></div><div class="r"><span>${esc(o)}</span><b>${c[i]} · ${Math.round(c[i] / tot * 100)}%</b></div></div>`; }).join('')}
      <p class="dim sm" style="margin:14px 0 0">${ended ? 'The TV and phones show this result. Create a new poll below when ready.' : 'Only you see these numbers. The TV and phones show the result after you end the poll.'}</p>
      <div class="rowwrap" style="margin-top:16px">${ended ? '' : '<button class="b g" data-act="endPoll">End poll &amp; show result</button>'}<button class="b" data-tv="poll">Show on TV</button>${ended ? '<button class="b" data-act="clearPoll">Close this poll</button>' : ''}</div></section>`;
  }
  $('#pastPolls').innerHTML = S.pastPolls.length ? S.pastPolls.map((x) => `<div class="li"><span>${esc(x.q)}</span><span class="muted">Winner: <b class="num">${esc(x.win)}</b> · ${x.n} votes</span></div>`).join('') : '<p class="muted sm">No earlier polls yet.</p>';
}
function renderDraft() {
  $('#pq').value = draft.q;
  document.querySelectorAll('[data-multi]').forEach((b) => b.setAttribute('aria-pressed', String(draft.multi === (b.dataset.multi === '1'))));
  $('#pOpts').innerHTML = draft.opts.map((v, i) => `<div class="popt"><b>${'ABCDEF'[i]}</b><input class="in grow" data-opt="${i}" maxlength="60" value="${esc(v)}" placeholder="Option" aria-label="Option ${'ABCDEF'[i]}"><button class="b" data-delopt="${i}" aria-label="Remove option ${'ABCDEF'[i]}" ${draft.opts.length <= 2 ? 'disabled' : ''}>✕</button></div>`).join('');
  $('#addOpt').disabled = draft.opts.length >= 6;
}
$('#pq').addEventListener('input', (e) => { draft.q = e.target.value; $('#pollErr').textContent = ''; });
$('#pOpts').addEventListener('input', (e) => { if (e.target.dataset.opt) { draft.opts[+e.target.dataset.opt] = e.target.value; $('#pollErr').textContent = ''; } });
$('#addOpt').addEventListener('click', () => { if (draft.opts.length < 6) { draft.opts.push(''); renderDraft(); $(`[data-opt="${draft.opts.length - 1}"]`).focus(); } });
$('#startPoll').addEventListener('click', async () => {
  const r = await emit('poll:start', { q: draft.q, multi: draft.multi, opts: draft.opts });
  if (!r.ok) { $('#pollErr').textContent = r.error; return; }
  Object.assign(draft, { q: '', multi: false, opts: ['', ''] }); renderDraft();
});

// Media
function renderMedia() {
  $('#mediaNow').innerHTML = S.now ? `<section class="nowbox"><div><div class="caps"><span class="dot"></span>NOW PLAYING</div><div class="serif">${esc(S.now.type)} · ${esc(S.now.title)}</div>
    <div class="muted sm">${S.now.src === 'library' ? 'Our library' : 'by ' + esc(S.now.by)} · ${S.now.votes} upvotes${S.now.link ? ` · <a href="${esc(S.now.link)}" target="_blank" rel="noopener noreferrer">open link</a>` : ''}</div></div>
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
    <td><div class="acts">${q ? `<button class="b g" data-play="${m.id}">Play</button><button class="b" data-played="${m.id}">Played</button><button class="b" data-remove="${m.id}">Remove</button>` : `<button class="b" data-back="${m.id}">Put back in list</button>`}</div></td></tr>`).join('');
  $('#mEmpty').classList.toggle('hidden', list.length > 0);
}
$('#libAdd').addEventListener('click', async () => {
  const title = $('#libTitle').value.trim(); if (!title) { $('#libTitle').focus(); return; }
  await emit('media:add', { type: $('#libType').value, title, link: $('#libLink').value.trim() });
  $('#libTitle').value = ''; $('#libLink').value = ''; ui.mview = 'queue'; renderMedia();
});

// Reactions
function renderEnded() {
  const w = ui.ended;
  $('#ended').innerHTML = w ? `<section class="endcard"><div class="rowwrap between"><span class="k">SESSION ENDED · TOTALS ON TV FOR 7 SEC</span><button class="b" data-act="closeEnded">Close</button></div>
    <div class="serif">${esc(w.what)}</div><div class="endgrid"><div><b>${fmtNum(w.total)}</b><span>reactions</span></div><div><b>${w.people} / ${Math.max(S.roomSize, w.people)}</b><span>people reacted</span></div>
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
  const chip = { done: 'DONE', now: 'ON NOW', next: 'UP NEXT', later: 'LATER' };
  $('#agList').innerHTML = S.agenda.length ? S.agenda.map((a, i) => `<div class="ag ${a.status}${S.tv.view === 'focus' && S.focus && S.focus.id === a.id ? ' focus' : ''}">
    <span class="tm">${esc(a.time)}</span><span class="tt"><b>${esc(a.title)}</b>${a.note ? `<span>${esc(a.note)}</span>` : ''}</span><span class="st">${chip[a.status]}</span>
    <div class="acts"><button class="b" data-agnow="${a.id}">Set as now</button><button class="b" data-focus="${a.id}">Show this on TV</button>
    <button class="b" data-agmove="${a.id}" data-d="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button><button class="b" data-agmove="${a.id}" data-d="1" aria-label="Move down" ${i === S.agenda.length - 1 ? 'disabled' : ''}>↓</button>
    <button class="b" data-agdel="${a.id}" aria-label="Delete ${esc(a.title)}">✕</button></div></div>`).join('') : '<p class="muted">No agenda items yet. Add the first one below.</p>';
}
$('#agAdd').addEventListener('click', async () => {
  const title = $('#agTitle').value.trim(); if (!title) { $('#agTitle').focus(); return; }
  await emit('agenda:add', { time: $('#agTime').value.trim(), title, note: $('#agNote').value.trim() });
  $('#agTime').value = ''; $('#agTitle').value = ''; $('#agNote').value = '';
});
$('#agToTv').addEventListener('click', () => emit('tv', { view: 'agenda' }));

// ---------- one click handler for the buttons drawn from state ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || !socket) return;
  const d = b.dataset;
  if (d.tv) return emit('tv', { view: d.tv });
  if (d.tvtheme) return emit('tv', { theme: d.tvtheme });
  if (d.focus) return emit('tv', { focusId: d.focus });
  if (d.go) return setTab(d.go);
  if (d.play) return emit('media:play', d.play);
  if (d.played) return emit('media:played', d.played);
  if (d.remove) { if (confirm('Remove this from the list?')) emit('media:remove', d.remove); return; }
  if (d.back) return emit('media:back', d.back);
  if (d.mview) { ui.mview = d.mview; return renderMedia(); }
  if (d.src) { ui.src = d.src; return renderMedia(); }
  if (d.multi) { draft.multi = d.multi === '1'; return renderDraft(); }
  if (d.delopt) { if (draft.opts.length > 2) { draft.opts.splice(+d.delopt, 1); renderDraft(); } return; }
  if (d.tpl) { Object.assign(draft, JSON.parse(JSON.stringify(TPL[d.tpl]))); renderDraft(); $('#pq').focus(); return; }
  if (d.rule) { const k = d.rule; return emit('rules', { [k]: S.rules[k] + Number(d.d) }); }
  if (d.agnow) return emit('agenda:now', d.agnow);
  if (d.agmove) return emit('agenda:move', d.agmove, Number(d.d));
  if (d.agdel) { if (confirm('Delete this agenda item?')) emit('agenda:remove', d.agdel); return; }
  switch (d.act) {
    case 'endSession': { const r = await emit('session:end'); if (r && r.what) { ui.ended = r; setTab('react'); renderEnded(); } return; }
    case 'endPoll': return emit('poll:end');
    case 'clearPoll': return emit('poll:clear');
    case 'closeEnded': ui.ended = null; return renderEnded();
  }
});

// ---------- go ----------
const saved = localStorage.getItem('eve-control-key');
const fromUrl = new URLSearchParams(location.search).get('key');
if (fromUrl) { history.replaceState(null, '', '/control'); connect(fromUrl); }
else if (saved) connect(saved); else showGate();
