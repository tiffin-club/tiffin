// tiffin touch-effects. Effects made for a pointer or a scroll, driven by a finger on a screen that does not scroll.
/** One number from 0 to 1 by drag, wheel or arrow keys: it takes the scroll's place (a zoom, a row of scenes, a helix, a tunnel). */
function dragProgress(el, set, { axis = 'x', steps = 0, value = 0 } = {}) {
  let v = value, from = null, raf = 0; el.style.touchAction = 'none'; if (el.tabIndex < 0) el.tabIndex = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, to = (n) => { v = Math.min(1, Math.max(0, n)); set(v); };
  const glide = (goal) => { cancelAnimationFrame(raf); if (calm) return to(goal); const tick = () => { if (Math.abs(goal - v) < 0.002) return to(goal); to(v + (goal - v) * 0.2); raf = requestAnimationFrame(tick); }; tick(); };
  const rest = (n) => (steps > 1 ? Math.round(n * (steps - 1)) / (steps - 1) : n), step = steps > 1 ? 1 / (steps - 1) : 0.1;
  const spot = (e) => (axis === 'x' ? e.clientX : e.clientY), size = () => (axis === 'x' ? el.clientWidth : el.clientHeight) || 1;
  el.addEventListener('pointerdown', (e) => { cancelAnimationFrame(raf); el.setPointerCapture(e.pointerId); from = { at: spot(e), v, last: spot(e), time: e.timeStamp, speed: 0, id: e.pointerId }; });
  el.addEventListener('pointermove', (e) => { if (!from || e.pointerId !== from.id) return; const now = spot(e); from.speed = (from.last - now) / Math.max(1, e.timeStamp - from.time); from.last = now; from.time = e.timeStamp; to(from.v + (from.at - now) / size() * (steps > 1 ? step : 1)); });
  const up = (e) => { if (!from || e.pointerId !== from.id) return; const throwBy = steps > 1 && Math.abs(from.speed) > 0.3 ? Math.sign(from.speed) * step * 0.5 : 0; from = null; glide(Math.min(1, Math.max(0, rest(v + throwBy)))); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); to(v + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 1600); }, { passive: false });
  el.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (by) { e.preventDefault(); glide(rest(Math.min(1, Math.max(0, v + by * step)))); } });
  set(v); return { get value() { return v; }, to: glide };
}
/** Letters pass through others and settle, left to right; spaces and points stand still. The word stays the element's name for a screen reader. */
function scramble(el, word, { ms = 700, from = 'abcdefghijklmnopqrstuvwxyz' } = {}) {
  cancelAnimationFrame(el._scramble); el.setAttribute('aria-label', word);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = word; return; }
  const start = performance.now(), tick = (now) => {
    const k = Math.min(1, (now - start) / ms), done = Math.floor(k * word.length);
    el.textContent = [...word].map((c, i) => (i < done || /[^\p{L}\p{N}]/u.test(c) ? c : from[(i * 7 + Math.floor((now - start) / 45)) % from.length])).join('');
    if (k < 1) el._scramble = requestAnimationFrame(tick); else el.textContent = word;
  }; el._scramble = requestAnimationFrame(tick);
}
/** The finger wipes the canvas on top away with a soft edge; heal is how much of it comes back each second. */
function wipeReveal(canvas, paintTop, { size = 46, heal = 0 } = {}) {
  const g = canvas.getContext('2d'), brush = document.createElement('canvas'), last = new Map(); let px = 1; canvas.style.touchAction = 'none';
  const seen = new ResizeObserver(() => {
    px = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.max(1, canvas.clientWidth * px); canvas.height = Math.max(1, canvas.clientHeight * px);
    brush.width = brush.height = size * 2 * px; const b = brush.getContext('2d'), c = size * px, r = b.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0.35, '#000'); r.addColorStop(1, 'transparent'); b.fillStyle = r; b.fillRect(0, 0, c * 2, c * 2); paintTop(g, canvas.width, canvas.height);
  }); seen.observe(canvas);
  const rub = (e) => {
    const box = canvas.getBoundingClientRect(), x = (e.clientX - box.left) * px, y = (e.clientY - box.top) * px, was = last.get(e.pointerId) || { x, y }, n = Math.max(1, Math.ceil(Math.hypot(x - was.x, y - was.y) / (size * px * 0.25)));
    g.globalCompositeOperation = 'destination-out'; for (let i = 1; i <= n; i++) g.drawImage(brush, was.x + (x - was.x) * i / n - size * px, was.y + (y - was.y) * i / n - size * px);
    g.globalCompositeOperation = 'source-over'; last.set(e.pointerId, { x, y });
  };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); rub(e); }); canvas.addEventListener('pointermove', (e) => { if (last.has(e.pointerId)) rub(e); });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => last.delete(e.pointerId));
  return { heal(dt) { if (heal) { g.globalAlpha = Math.min(1, heal * dt); paintTop(g, canvas.width, canvas.height); g.globalAlpha = 1; } }, stop() { seen.disconnect(); } };
}
/** Points that draw a word or a mark, burst from a touch and come home. paint(g, w, h) draws the mark once, in any colour. */
function pointMark(paint, w, h, { step = 5, most = 4000 } = {}) {
  const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); const g = c.getContext('2d', { willReadFrequently: true }); paint(g, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, spots = [];
  for (let y = 0; y < c.height; y += step) for (let x = 0; x < c.width; x += step) if (d[(y * c.width + x) * 4 + 3] > 128) spots.push(x, y);
  const every = Math.max(1, Math.ceil(spots.length / 2 / most)), n = Math.floor(spots.length / 2 / every), hx = new Float32Array(n), hy = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n);
  for (let i = 0; i < n; i++) { hx[i] = spots[i * every * 2]; hy[i] = spots[i * every * 2 + 1]; }
  const x = hx.slice(), y = hy.slice();
  return { count: n, x, y,
    burst(bx, by, reach = 140, force = 900) { for (let i = 0; i < n; i++) { const dx = x[i] - bx, dy = y[i] - by, far = Math.hypot(dx, dy) || 1; if (far < reach) { const f = force * (1 - far / reach) / far; vx[i] += dx * f; vy[i] += dy * f; } } },
    step(dt, pull = 38, drag = 7) { const keep = Math.exp(-drag * dt); let moving = 0; for (let i = 0; i < n; i++) { vx[i] = (vx[i] + (hx[i] - x[i]) * pull * dt) * keep; vy[i] = (vy[i] + (hy[i] - y[i]) * pull * dt) * keep; x[i] += vx[i] * dt; y[i] += vy[i] * dt; if (Math.abs(vx[i]) + Math.abs(vy[i]) > 1) moving++; } return moving; } };
}
