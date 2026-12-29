/*
 * The microphone's sound, taken where sound runs (hearing.ts): the screen's own work, a heavy 3D scene or a page being laid out,
 * cannot make it miss any. Each piece goes to the app as it is; a piece that waits there waits in order.
 */
const PIECE = 2048;
registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.piece = new Float32Array(PIECE); this.at = 0; }
  process([input]) {
    const x = input[0];
    if (!x) return true;
    for (let i = 0; i < x.length; i++) {
      this.piece[this.at++] = x[i];
      if (this.at === PIECE) { this.port.postMessage(this.piece, [this.piece.buffer]); this.piece = new Float32Array(PIECE); this.at = 0; }
    }
    return true;
  }
});
