// Small helpers shared by the three apps.
export const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const fmtNum = (n) => Number(n || 0).toLocaleString('en-IN');
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Theme: light by default, remembered per device.
export function initTheme(key, fallback = 'light') {
  const apply = (t) => { document.body.classList.toggle('th-dark', t === 'dark'); document.body.classList.toggle('th-light', t !== 'dark'); };
  let theme = localStorage.getItem(key) || fallback;
  apply(theme);
  return {
    get: () => theme,
    set: (t) => { theme = t; localStorage.setItem(key, t); apply(t); },
    toggle() { this.set(theme === 'dark' ? 'light' : 'dark'); return theme; },
    applyOnly: apply
  };
}

export const ICON = {
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  tv: 'M3 5h18v11H3zM8 20h8M12 16v4', poll: 'M5 20V10M12 20V4M19 20v-7',
  media: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M10 8l6 4l-6 4z',
  react: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8 14c1 1.6 2.4 2.4 4 2.4s3-.8 4-2.4M9 9.5h.01M15 9.5h.01',
  agenda: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', one: 'M4 5h16v14H4zM8 10h8M8 14h5',
  up: 'M12 19V5M5 12l7-7l7 7', drop: 'M4 4h16v16H4zM12 8v8M8 12h8'
};
export const svg = (d, size = 20, stroke = 1.8) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"></path></svg>`;

// Connection banner shown when the link to the laptop drops.
export function connBanner(socket) {
  const el = document.createElement('div');
  el.className = 'conn hidden';
  el.setAttribute('role', 'status');
  el.textContent = 'Reconnecting…';
  el.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:999;padding:8px 16px;border-radius:20px;background:#7A0F17;color:#FFF3DC;font:500 14px Jost,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25)';
  document.body.appendChild(el);
  socket.on('disconnect', () => el.classList.remove('hidden'));
  socket.on('connect', () => el.classList.add('hidden'));
}

// Server clock: ask the server for its time, so every screen hits zero at the same moment.
export function serverClock(socket) {
  let offset = 0;
  const sync = () => {
    const t0 = Date.now();
    socket.timeout(4000).emit('time', (err, st) => { if (!err && typeof st === 'number') offset = st - (t0 + Date.now()) / 2; });
  };
  socket.on('connect', sync);
  setInterval(sync, 60000);
  return () => Date.now() + offset;
}

// Countdown pieces from milliseconds left.
export function cdParts(ms) {
  const secs = Math.max(0, Math.ceil(ms / 1000));
  return { secs, h: Math.floor(secs / 3600), m: Math.floor(secs / 60) % 60, s: secs % 60 };
}
export const pad2 = (n) => String(n).padStart(2, '0');

// After a deploy the server reports a new build id: reload once so this page runs the new code.
let firstBuild = null;
export function reloadOnNewBuild(build) {
  if (!build) return;
  if (firstBuild === null) { firstBuild = build; return; }
  if (build !== firstBuild) { firstBuild = build; setTimeout(() => location.reload(), 300 + Math.random() * 1500); }
}
