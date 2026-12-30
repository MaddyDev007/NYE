// Light fireworks on a canvas. start() runs until stop(); size follows the canvas box.
export function fireworks(canvas, { rate = 1.4, scale = 1 } = {}) {
  const ctx = canvas.getContext('2d');
  const COLORS = ['#F8DA8B', '#E9B949', '#FFF3DC', '#E0303C', '#FFB347', '#FFFFFF'];
  let parts = [], raf = 0, last = 0, acc = 0, running = false;
  const size = () => {
    const r = { width: canvas.clientWidth, height: canvas.clientHeight }; const d = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, r.width * d); canvas.height = Math.max(1, r.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return r;
  };
  let box = size();
  const burst = () => {
    const x = box.width * (0.15 + Math.random() * 0.7), y = box.height * (0.12 + Math.random() * 0.4);
    const color = COLORS[Math.floor(Math.random() * COLORS.length)], n = 46 + Math.floor(Math.random() * 30);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n, v = (2.2 + Math.random() * 3.2) * scale;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, decay: 0.008 + Math.random() * 0.01, color, r: (1.6 + Math.random() * 1.6) * scale });
    }
  };
  const frame = (t) => {
    if (!running) return;
    const dt = Math.min(50, t - (last || t)); last = t;
    acc += dt / 1000 * rate; while (acc > 1) { burst(); acc -= 1; }
    ctx.clearRect(0, 0, box.width, box.height);
    ctx.globalCompositeOperation = 'lighter';
    parts = parts.filter((p) => p.life > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.045 * scale; p.vx *= 0.985; p.vy *= 0.985; p.life -= p.decay;
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    raf = requestAnimationFrame(frame);
  };
  const onResize = () => { box = size(); };
  return {
    start() { if (running) return; running = true; box = size(); window.addEventListener('resize', onResize); burst(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); parts = []; last = 0; window.removeEventListener('resize', onResize); ctx.clearRect(0, 0, canvas.width, canvas.height); },
    get running() { return running; }
  };
}
