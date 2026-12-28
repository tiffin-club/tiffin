import file from './notes.mp3';

/*
 * The sign-in's sound: a piano played softly, with cellos and violas under it (docs/SOUND-SOURCES.md). Two notes as each arc
 * leaves the name, `home` when the ring is whole, one bar of a tune each time it turns, `yes` as the person goes on. It is one
 * file, asked for only once the person touches the page.
 */
export type Cue = 0 | 1 | 2 | 3 | 4 | 'home' | 'b0' | 'b1' | 'b2' | 'b3' | 'b4' | 'b5' | 'yes';
/** Where each is in the file, and how long it lasts (s). */
export const CUT: Record<Cue, [number, number]> = { 0: [0, 2.0], 1: [2.12, 2.0], 2: [4.24, 2.0], 3: [6.36, 2.0], 4: [8.48, 2.0], home: [10.6, 5.6], b0: [16.32, 4.7], b1: [21.14, 4.7], b2: [25.96, 4.7], b3: [30.78, 4.7], b4: [35.6, 4.7], b5: [40.42, 4.7], yes: [45.24, 2.6] };

export interface Notes { /** In the touch itself: a phone lets sound begin only there. */ wake: () => void; play: (c: Cue, volume: number) => void; hush: (on: boolean) => void; stop: () => void }

/**
 * The notes, on an audio context of their own that goes with the screen: the app's (sound/engine.ts) is never woken by them, so
 * the app stays silent. `first` is what they begin with, asked once they can be heard.
 */
export function notes(first: () => [Cue, number] | null): Notes {
  let ctx: AudioContext | null = null, all: GainNode | null = null, buf: AudioBuffer | null = null, tune: GainNode | null = null, begun = false, quiet = false;
  const fall = (g: GainNode, s: number): void => { const t = ctx!.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, s / 3); };
  const play = (c: Cue, volume: number): void => {
    if (!ctx || !all || !buf || quiet || document.hidden || ctx.state !== 'running') return;
    const a = ctx.createBufferSource(), g = ctx.createGain(), [at, long] = CUT[c];
    a.buffer = buf; g.gain.value = volume; a.connect(g).connect(all);
    // One tune at a time: the last gives way as the next begins.
    if (typeof c === 'string') { if (tune) fall(tune, .9); tune = g; }
    a.start(0, at, long);
  };
  const begin = (): void => { if (begun || !buf || ctx?.state !== 'running') return; begun = true; const f = first(); if (f) play(...f); };
  return {
    wake: () => {
      if (!ctx) {
        try { ctx = new AudioContext(); } catch { return; }
        const own = ctx; all = own.createGain(); all.connect(own.destination);
        void fetch(file).then((r) => r.arrayBuffer()).then((b) => own.decodeAudioData(b)).then((b) => { buf = b; begin(); }).catch(() => undefined);
      }
      if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().then(begin, () => undefined);
    },
    play,
    hush: (on) => { quiet = on; if (!ctx || !all) return; if (on) fall(all, .2); else { all.gain.cancelScheduledValues(ctx.currentTime); all.gain.value = 1; } },
    stop: () => { const was = ctx; if (!was || !all) return; fall(all, .3); ctx = null; setTimeout(() => void was.close().catch(() => undefined), 500); },
  };
}
