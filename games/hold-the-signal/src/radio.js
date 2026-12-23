import { LINES, NAMES } from './lines.js';
import { isKO } from './text.js';

/** One thing is said at a time. `urgent` cuts in; what waits too long is dropped; the lost do not speak. */
export class Radio {
  constructor({ show, voice, gone }) {
    Object.assign(this, { show, voice, gone, q: [], now: null, t: 0, gap: 0 });
  }
  say(key, o = {}) {
    const l = LINES[key];
    if (!l || (this.gone(l[0]) && !o.any)) return false;
    const e = { key, who: o.as || l[0], voice: o.voice, text: l[isKO ? 1 : 2], at: 0, wait: o.wait || 0, keep: o.keep || 9 };
    if (o.urgent) {
      this.q = this.q.filter((x) => x.keep > 20);
      this.q.unshift(e);
      this.t = Math.min(this.t, 0.05);
    } else this.q.push(e);
    return true;
  }
  /** something read, not heard */
  note(name, text) {
    this.q.unshift({ name, text, who: '', at: 0, wait: 0, keep: 9 });
  }
  clear() {
    this.q = [];
    this.now = null;
    this.t = this.gap = 0;
    this.show(null);
    this.voice(null);
  }
  get busy() {
    return !!this.now || this.q.length > 0;
  }
  update(dt) {
    for (const e of this.q) {
      e.wait -= dt;
      if (e.wait <= 0) e.at += dt;
    }
    if (this.now) {
      if ((this.t -= dt) > 0) return;
      this.now = null;
      this.gap = 0.22;
      this.show(null);
    }
    if ((this.gap -= dt) > 0) return;
    this.q = this.q.filter((e) => e.at < e.keep && !(this.gone(e.who) && e.who !== 'nera' && e.who !== 'jun'));
    const i = this.q.findIndex((e) => e.wait <= 0);
    if (i < 0) return;
    const e = (this.now = this.q.splice(i, 1)[0]),
      said = e.name ? 0 : this.voice(e) || 0;
    this.t = Math.max(said + 0.35, 1.3 + e.text.length * (isKO ? 0.085 : 0.045));
    this.show(e.name || NAMES[e.who][isKO ? 0 : 1], e.text, e.who);
  }
}
