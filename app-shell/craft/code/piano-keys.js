// After GemJam interactive-piano-keyboard, Copyright 2026 Google LLC, Apache-2.0.
// Changed: a finger's key is found by place and not by pointerenter, which a phone does not send while a finger is down.
const isBlack = (pitch) => [1, 3, 6, 8, 10].includes(((pitch % 12) + 12) % 12);
function keyGeometry(min, max, blackWidth = 0.62, blackHeight = 0.62) {
  const keys = []; let white = 0;
  for (let p = min; p <= max; p++) keys.push(isBlack(p) ? { pitch: p, black: true, left: white } : { pitch: p, black: false, left: white++ });
  const w = 1 / white;
  for (const k of keys) { k.x = k.black ? (k.left - blackWidth / 2) * w : k.left * w; k.w = k.black ? blackWidth * w : w; k.h = k.black ? blackHeight : 1; }
  return { keys, whites: white, at(x, y) { const on = (k) => x >= k.x && x < k.x + k.w && y >= 0 && y < k.h; return (keys.find((k) => k.black && on(k)) || keys.find((k) => !k.black && on(k)))?.pitch ?? null; } };
}
/** Draws the keys into `el` and calls on(pitch, velocity) and off(pitch), whatever plays them: fingers, a computer's keys, a MIDI keyboard. */
function mountKeys(el, { min = 60, max = 76, on, off, label = () => '' }) {
  const geo = keyGeometry(min, max), nodes = new Map(), fingers = new Map(), counts = new Map();
  el.style.position = 'relative'; el.style.touchAction = 'none'; el.replaceChildren();
  for (const k of [...geo.keys].sort((a, b) => a.black - b.black)) {
    const n = document.createElement('button'); n.type = 'button'; n.className = k.black ? 'key black' : 'key'; n.setAttribute('aria-label', label(k.pitch) || String(k.pitch));
    n.style.cssText = `position:absolute;top:0;left:${k.x * 100}%;width:${k.w * 100}%;height:${k.h * 100}%`; n.textContent = k.black ? '' : label(k.pitch);
    n.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press(k.pitch, 96); } });
    n.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') lift(k.pitch); }); n.addEventListener('blur', () => counts.has(k.pitch) && lift(k.pitch));
    nodes.set(k.pitch, n); el.append(n);
  }
  const press = (p, v) => { const n = (counts.get(p) || 0) + 1; counts.set(p, n); if (n === 1) { nodes.get(p)?.setAttribute('data-on', ''); on(p, v); } };
  const lift = (p) => { const n = (counts.get(p) || 0) - 1; if (n > 0) counts.set(p, n); else if (counts.delete(p)) { nodes.get(p)?.removeAttribute('data-on'); off(p); } };
  const under = (e) => { const r = el.getBoundingClientRect(), y = (e.clientY - r.top) / r.height; return { pitch: geo.at((e.clientX - r.left) / r.width, y), velocity: Math.round(60 + 60 * Math.min(1, Math.max(0, y))) }; };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); const { pitch, velocity } = under(e); fingers.set(e.pointerId, pitch); if (pitch !== null) press(pitch, velocity); });
  el.addEventListener('pointermove', (e) => { if (!fingers.has(e.pointerId)) return; const was = fingers.get(e.pointerId), { pitch, velocity } = under(e); if (pitch === was) return; fingers.set(e.pointerId, pitch); if (pitch !== null) press(pitch, velocity); if (was !== null) lift(was); });
  const up = (e) => { const p = fingers.get(e.pointerId); if (fingers.delete(e.pointerId) && p !== null) lift(p); };
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, up);
  const row = 'awsedftgyhujkolp;', typed = new Map(), writing = (t) => t instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
  addEventListener('keydown', (e) => { const i = row.indexOf(e.key.toLowerCase()); if (i < 0 || e.key.length !== 1 || e.repeat || e.metaKey || e.ctrlKey || e.altKey || writing(e.target) || min + i > max || typed.has(e.code)) return; typed.set(e.code, min + i); press(min + i, 96); });
  addEventListener('keyup', (e) => { const p = typed.get(e.code); if (typed.delete(e.code)) lift(p); });
  addEventListener('blur', () => { for (const p of typed.values()) lift(p); typed.clear(); });
  return { press, lift, light(pitches) { for (const [p, n] of nodes) n.toggleAttribute('data-heard', pitches.has(p)); } };
}
/** A key let go comes as note-off, or as note-on with no velocity. */
function midiNote(data) {
  if (!data || data.length < 3) return null;
  const kind = data[0] & 0xf0;
  return kind === 0x90 && data[2] > 0 ? { on: true, pitch: data[1], velocity: data[2] } : kind === 0x80 || kind === 0x90 ? { on: false, pitch: data[1], velocity: 0 } : null;
}
/** Optional, from a tap: false where the browser has no Web MIDI (every iPhone) or the person says no. */
async function connectMidi(keys) {
  if (!navigator.requestMIDIAccess) return false;
  try {
    const midi = await navigator.requestMIDIAccess(), bind = () => midi.inputs.forEach((i) => { i.onmidimessage = (e) => { const n = midiNote(e.data); if (n) n.on ? keys.press(n.pitch, n.velocity) : keys.lift(n.pitch); }; });
    bind(); midi.onstatechange = bind; return true;
  } catch { return false; }
}
