// tiffin eco-stage. A canvas loop that stays cool on a phone: a set rate, a capped pixel ratio, still when hidden or held.
// A page's largest canvas is drawn at the phone's own ratio up to 2, or tiffin's check calls it blurred; a small one may take 1.5.
function ecoStage(canvas, draw, { hz = 30, dpr = 2, still = 1.2 } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, t = calm ? still : 0, w = 0, h = 0, px = 1, held = false;
  const poke = (dt = 0) => { if (calm) t += dt; if (w && h) draw({ t, dt, w, h, px }); };
  const fit = () => {
    px = Math.min(window.devicePixelRatio || 1, dpr); w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * px)); canvas.height = Math.max(1, Math.round(h * px)); poke();
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = (now - last) / 1000;
    if (dt < 1 / hz - 0.004) return;
    last = now; const step = Math.min(dt, 0.25); t += step; poke(step);
  };
  const run = () => { cancelAnimationFrame(raf); if (!calm && !held && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const hold = () => { held = true; run(); }, on = () => { held = false; run(); };
  const seen = new ResizeObserver(fit); seen.observe(canvas);
  document.addEventListener('visibilitychange', run); addEventListener('tiffinhold', hold); addEventListener('tiffinresume', on);
  run();
  // calm: the person asked for less motion, so only poke() draws: call it from a touch, and with the seconds gone by where something still has to happen in time.
  return { calm, poke, stop() { cancelAnimationFrame(raf); seen.disconnect(); document.removeEventListener('visibilitychange', run); removeEventListener('tiffinhold', hold); removeEventListener('tiffinresume', on); } };
}
// A fixed pool: nothing is allocated while it plays. add() takes the oldest place when it is full.
function createPool(size, fields = ['x', 'y', 'vx', 'vy', 'life']) {
  const p = Object.fromEntries(fields.map((f) => [f, new Float32Array(size)])); let next = 0;
  return { size, ...p, add(values) { const i = next; next = (next + 1) % size; for (const f of fields) p[f][i] = values[f] ?? 0; return i; } };
}
