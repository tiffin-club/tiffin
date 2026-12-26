// tiffin sound-phrasing. A score says which notes; this plays them as a hand does: a line over its chords, breath and a pedal.
/**
 * notes: [{ pitch, startBeat, durationBeats }] as written. bar: beats in one.
 * loud: [[beat, velocity], ...] and pace: [[beat, part of the tempo], ...], each a line between its points.
 * Gives { beats, notes, at }: the same notes with a velocity each, their beats bent by the pace, held by the pedal; at(beat) says where a written beat went.
 */
function perform(notes, { beats, bar = 4, loud = [[0, 60]], pace = [[0, 1]], phrase = 4, breath = 0.07, sing = 15, spread = 0.03, pedal = true } = {}) {
  const line = (points, b) => { let i = 0; while (i < points.length - 1 && points[i + 1][0] <= b) i++; const [x, y] = points[i], next = points[i + 1]; return !next || b <= x ? y : y + (next[1] - y) * (b - x) / (next[0] - x); };
  const long = phrase * bar, step = 1 / 16, bent = new Float64Array(Math.ceil(beats / step) + 2);
  // It leans forward into the middle of a phrase and gives the time back at the end.
  for (let i = 1; i < bent.length; i++) { const b = (i - 0.5) * step, p = (b % long) / long; bent[i] = bent[i - 1] + step / (line(pace, b) * (1 + breath * (Math.sin(Math.PI * p) - 0.64) - (p > 0.9 ? breath * (p - 0.9) * 14 : 0))); }
  const at = (b) => { const k = Math.min(Math.max(0, b), beats) / step, i = Math.floor(k); return bent[i] + (bent[i + 1] - bent[i]) * (k - i); };
  const groups = new Map(); for (const n of notes) { const k = Math.round(n.startBeat * 96); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n); }
  const order = [...groups.keys()].sort((a, b) => a - b), lifts = []; let bass = null, lastBar = -1;
  for (const k of order) {
    const g = groups.get(k).sort((a, b) => a.pitch - b.pitch), b = k / 96, nowBar = Math.floor(b / bar + 1e-6);
    if (nowBar !== lastBar || (g[0].pitch < 52 && bass !== null && g[0].pitch % 12 !== bass % 12 && g[0].pitch <= bass + 5)) { lifts.push(b); bass = g[0].pitch; lastBar = nowBar; }
  }
  lifts.push(beats);
  const over = (b, but) => notes.some((n) => n !== but && n.pitch > but.pitch && n.startBeat <= b + 1e-6 && n.startBeat + n.durationBeats > b + 0.05), out = []; let lift = 0, last = 0;
  for (const k of order) {
    const b = k / 96, g = groups.get(k), top = g[g.length - 1], sings = !over(b, top), base = line(loud, b), here = b % bar < 0.01 ? 3 : 0;
    while (lifts[lift + 1] <= b + 1e-6) lift++;
    const rise = sings ? Math.max(-5, Math.min(6, (top.pitch - (last || top.pitch)) * 0.7)) : 0; if (sings) last = top.pitch;
    g.forEach((n, i) => {
      const lead = n === top && sings, chance = Math.sin(k * 12.9898 + n.pitch * 78.233) * 43758.5453, r = chance - Math.floor(chance) - 0.5;
      const velocity = Math.round(Math.min(120, Math.max(12, base + here + r * 5 + (lead ? sing + rise : i === 0 && n.pitch < 52 ? 2 : -7))));
      const start = Math.max(0, at(b) + (i / Math.max(1, g.length - 1) || 0) * Math.min(spread, 0.012 * g.length) + r * 0.008), off = Math.max(b + n.durationBeats, pedal ? lifts[lift + 1] : 0);
      out.push({ ...n, velocity, written: b, startBeat: start, durationBeats: Math.max(0.1, at(Math.min(beats, off)) - start + (pedal ? 0.06 : 0)), sings: lead });
    });
  }
  return { beats: at(beats), notes: out.sort((a, b) => a.startBeat - b.startBeat), at };
}
