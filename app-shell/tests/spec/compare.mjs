// How two measured parts are told apart: the tolerances of the screen spec, as pure functions (tests/spec-compare.test.ts).

export const TOL = { px: 1, channel: 6, mean: 2.6, big: 0.025, /** A pixel is far off when a channel differs by more than this. */ bigBy: 32 };

/** `rgb()`, `rgba()` or `color(srgb …)` as [r, g, b, a], r g b in 0..255; null where it is none of them. */
export function rgba(css) {
  let m = /^rgba?\(([^)]*)\)$/.exec(css.trim());
  if (m) { const n = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return [n[0], n[1], n[2], n[3] ?? 1]; }
  m = /^color\(srgb ([^)]*)\)$/.exec(css.trim());
  if (!m) return null;
  const n = m[1].split(/[\s/]+/).filter(Boolean).map(Number);
  return [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1];
}

export function sameColor(a, b) {
  const x = rgba(a), y = rgba(b);
  if (!x || !y) return a === b;
  if (x[3] === 0 && y[3] === 0) return true;
  return [0, 1, 2].every((i) => Math.abs(x[i] - y[i]) <= TOL.channel) && Math.abs(x[3] - y[3]) * 255 <= TOL.channel;
}

/** What differs between the part as drawn in the mock and in the app; `only` names the properties judged. */
export function judge(mock, app, only = ['box', 'type', 'color', 'ground', 'radius']) {
  if (!mock && !app) return [];
  if (!mock) return ['extra: the mock has no such part'];
  if (!app) return ['missing: the app has no such part'];
  const wrong = [], say = (what, m, a) => wrong.push(`${what}: mock ${m}, app ${a}`);
  if (only.includes('box') || only.includes('size')) {
    const keys = only.includes('box') ? ['x', 'y', 'w', 'h'] : ['w', 'h'];
    for (const k of keys) if (Math.abs(mock[k] - app[k]) > TOL.px) say(k, mock[k], app[k]);
  }
  if (only.includes('type')) {
    for (const k of ['family', 'size', 'weight', 'line', 'spacing']) if (mock[k] !== app[k]) say(k, mock[k], app[k]);
  }
  if (only.includes('color') && !sameColor(mock.color, app.color)) say('color', mock.color, app.color);
  if (only.includes('ground') && !sameColor(mock.ground, app.ground)) say('ground', mock.ground, app.ground);
  // Both round to the end is the same shape, whatever their heights.
  if (only.includes('radius') && !(mock.radius >= mock.h / 2 && app.radius >= app.h / 2) && Math.abs(Math.min(mock.radius, mock.h / 2) - Math.min(app.radius, app.h / 2)) > TOL.px) say('radius', mock.radius, app.radius);
  return wrong;
}

/** Two same-sized RGBA buffers: the mean difference a channel (0..255) and the share of pixels far off. */
export function pixels(a, b) {
  if (a.length !== b.length) return null;
  let sum = 0, big = 0;
  for (let i = 0; i < a.length; i += 4) {
    let most = 0;
    for (let j = 0; j < 3; j++) { const d = Math.abs(a[i + j] - b[i + j]); sum += d; if (d > most) most = d; }
    if (most > TOL.bigBy) big++;
  }
  const n = a.length / 4;
  return { mean: sum / (n * 3), big: big / n };
}
