// Light fireworks on a canvas. start() runs until stop(); size follows the canvas box.
// isLight(): true on a light background. Then sparks use deep gold, red and orange, drawn normally;
// on dark they are bright and added together so they glow.
export function fireworks(canvas, { rate = 1.4, scale = 1, isLight = () => false } = {}) {
  const ctx = canvas.getContext('2d');
  const DARK = ['#F8DA8B', '#E9B949', '#FFF3DC', '#E0303C', '#FFB347', '#FFFFFF'];
  const LIGHT = ['#C8901F', '#B3202B', '#E0701A', '#9A6712', '#D9A21B', '#7A0F17'];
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
    const pal = isLight() ? LIGHT : DARK; const color = pal[Math.floor(Math.random() * pal.length)], n = 70 + Math.floor(Math.random() * 40);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n, v = (2.2 + Math.random() * 3.2) * scale;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, decay: 0.008 + Math.random() * 0.01, color, r: (1.6 + Math.random() * 1.6) * scale * (isLight() ? 1.25 : 1) });
    }
  };
  const frame = (t) => {
    if (!running) return;
    const dt = Math.min(50, t - (last || t)); last = t;
    acc += dt / 1000 * rate; while (acc > 1) { burst(); acc -= 1; }
    ctx.clearRect(0, 0, box.width, box.height);
    ctx.globalCompositeOperation = isLight() ? 'source-over' : 'lighter';
    parts = parts.filter((p) => p.life > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.045 * scale; p.vx *= 0.985; p.vy *= 0.985; p.life -= p.decay;
      ctx.globalAlpha = Math.max(0, p.life); ctx.strokeStyle = p.color; ctx.lineWidth = p.r * 1.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - p.vx * 4, p.y - p.vy * 4); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    raf = requestAnimationFrame(frame);
  };
  const onResize = () => { box = size(); };
  return {
    start() { if (running) return; running = true; box = size(); window.addEventListener('resize', onResize); burst(); burst(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); parts = []; last = 0; window.removeEventListener('resize', onResize); ctx.clearRect(0, 0, canvas.width, canvas.height); },
    get running() { return running; }
  };
}
