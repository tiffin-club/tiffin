// The three curves are of Emil Kowalski's skills (animate), Copyright (c) 2026 Emil Kowalski, MIT; springCurve and moveFrom are tiffin's.
const MOTION = { press: 140, small: 200, sheet: 320, out: 'cubic-bezier(.23,1,.32,1)', inOut: 'cubic-bezier(.77,0,.175,1)', drawer: 'cubic-bezier(.32,.72,0,1)' };
/** { ms, ease }: `transition: transform ${ms}ms ${ease}`. bounce 0 settles without passing the end; 0.2 passes it a little. */
function springCurve({ ms = 420, bounce = 0, points = 24 } = {}) {
  const damping = 1 - Math.min(0.8, Math.max(0, bounce)), w = 2 * Math.PI / (ms / 1000);
  const at = (t) => { if (damping >= 1) return 1 - Math.exp(-w * t) * (1 + w * t); const d = w * Math.sqrt(1 - damping ** 2); return 1 - Math.exp(-damping * w * t) * (Math.cos(d * t) + damping * w / d * Math.sin(d * t)); };
  let end = ms / 1000; while (end < 4 && [0, 0.02, 0.04, 0.06].some((e) => Math.abs(1 - at(end + e)) > 0.002)) end += 0.02;
  const list = Array.from({ length: points + 1 }, (_, i) => (i === points ? 1 : +at(end * i / points).toFixed(4)));
  return { ms: Math.round(end * 1000), ease: `linear(${list.join(',')})` };
}
/** Moves an element from where it was to where change() puts it: only transform moves, so nothing is laid out as it plays. */
function moveFrom(el, change, { ms, ease } = springCurve()) {
  const a = el.getBoundingClientRect(); change(); const b = el.getBoundingClientRect();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !b.width || !b.height) return null;
  return el.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: ms, easing: ease });
}
