// After GemJam midi-capture-and-assessment, Copyright 2026 Google LLC, Apache-2.0. Changed: one pure function, each played note used once.
/** Each target note with the nearest played note of its pitch: 'on' within `near` beats, 'early' or 'late' within `far`, else 'missed'. */
function gradeTake(target, played, { near = 0.12, far = 0.35 } = {}) {
  const left = played.map((p) => ({ ...p }));
  const notes = [...target].sort((a, b) => a.startBeat - b.startBeat).map((t) => {
    let best = -1;
    left.forEach((p, i) => { const d = Math.abs(p.startBeat - t.startBeat); if (p.pitch === t.pitch && d <= far && (best < 0 || d < Math.abs(left[best].startBeat - t.startBeat))) best = i; });
    if (best < 0) return { id: t.id, how: 'missed', off: null };
    const off = left.splice(best, 1)[0].startBeat - t.startBeat;
    return { id: t.id, how: Math.abs(off) <= near ? 'on' : off < 0 ? 'early' : 'late', off };
  });
  return { notes, extra: left.length, on: notes.filter((n) => n.how === 'on').length, of: notes.length };
}
