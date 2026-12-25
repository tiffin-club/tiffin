// After GemJam piano-roll-visualization, Copyright 2026 Google LLC, Apache-2.0.
// Changed: its layout rules kept; drawn on one canvas for touch: a drag scrubs, a tap answers the cell under it.
function rollLayout(clip, { low, high, span = 12, beatsPerBar = 4 } = {}) {
  const pitches = clip.notes.map((n) => n.pitch);
  let min = low ?? (pitches.length ? Math.min(...pitches) - 1 : 60), max = high ?? (pitches.length ? Math.max(...pitches) + 1 : 72);
  if (max - min < span) { min = Math.max(0, Math.round((min + max) / 2) - Math.floor(span / 2)); max = Math.min(127, min + span); }
  const beats = Math.max(1, Math.ceil((clip.beats - 1e-4) / beatsPerBar)) * beatsPerBar, rows = max - min + 1;
  return { min, max, rows, beats, beatsPerBar,
    box: (n) => ({ x: n.startBeat / beats, y: (max - n.pitch) / rows, w: Math.max(0.004, n.durationBeats / beats), h: 1 / rows }),
    cell: (x, y) => ({ beat: Math.min(beats - 1e-6, Math.max(0, x * beats)), pitch: Math.min(max, Math.max(min, max - Math.floor(y * rows))) }) };
}
function mountRoll(canvas, { clip, layout, color = () => '#e8a33d', ink = 'rgba(0,0,0,.16)', head = '#1b1b1b', onScrub, onTap }) {
  const g = canvas.getContext('2d'), base = document.createElement('canvas'), b = base.getContext('2d');
  let lay, w = 0, h = 0, px = 1, beat = 0, from = null;
  // The grid and the notes are drawn once on a layer of their own; a frame only copies it and draws the playhead.
  const paint = () => {
    lay = rollLayout(clip, layout); b.clearRect(0, 0, base.width, base.height);
    for (let i = 0; i <= lay.beats; i++) { b.globalAlpha = i % lay.beatsPerBar ? 0.4 : 1; b.fillStyle = ink; b.fillRect(Math.round(i / lay.beats * base.width), 0, px, base.height); }
    b.globalAlpha = 1;
    for (const n of clip.notes) { const r = lay.box(n); if (n.pitch < lay.min || n.pitch > lay.max) continue; b.fillStyle = color(n); b.beginPath(); b.roundRect(r.x * base.width + px, r.y * base.height + px / 2, Math.max(3 * px, r.w * base.width - 2 * px), Math.max(2 * px, r.h * base.height - px), 2 * px); b.fill(); }
    draw(beat);
  };
  const draw = (at) => { beat = at; if (!lay) return; g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(base, 0, 0); g.fillStyle = head; g.fillRect(Math.round(at / lay.beats * canvas.width) - px, 0, 2 * px, canvas.height); };
  const seen = new ResizeObserver(() => { px = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; for (const c of [canvas, base]) { c.width = Math.max(1, Math.round(w * px)); c.height = Math.max(1, Math.round(h * px)); } paint(); });
  seen.observe(canvas); canvas.style.touchAction = 'none';
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return lay.cell((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, id: e.pointerId, drag: false }; });
  canvas.addEventListener('pointermove', (e) => { if (!from || from.id !== e.pointerId) return; if (!from.drag && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) from.drag = true; if (from.drag) onScrub?.(spot(e).beat); });
  canvas.addEventListener('pointerup', (e) => { if (from && !from.drag) onTap?.(spot(e)); from = null; });
  canvas.addEventListener('pointercancel', () => { from = null; });
  return { draw, setClip(next) { clip = next; paint(); }, get layout() { return lay; } };
}
