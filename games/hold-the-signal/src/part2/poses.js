/** Poses of Doha's part, in the soldier's own terms (src/anim.js): the chest carries the arms, `local` feet move with the hips. */
const { sin, cos, max, min, PI } = Math, T = PI * 2;
const ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
/** a foot over one stride: on the ground it goes back under the body, off it comes forward */
const foot = (k, reach, on, lift) => {
  k -= Math.floor(k);
  if (k < on) return [0, 0, reach * (k / on - 0.5), 0];
  const q = (k - on) / (1 - on);
  return [0, lift * sin(q * PI), reach * (0.5 - ease(0, 1, q)), -lift * sin(q * PI) * 1.5];
};
/** on the back, the head behind them; one hand on the wound. The hips stay half a metre behind the place they stand at. */
const lying = (s, f, u, o = {}) =>
  s(f, {
    local: 1, px: 1.52, y: -0.87, z: 0.5, py: 0.04,
    cx: 0.02 + 0.018 * sin(u * T) + (o.up || 0), hx: 0.16 + (o.up || 0) * 0.7, hy: 0.42 + 0.05 * sin(u * T),
    gun: [0.5, 1.12, 0.1, 1.5, 0.3, 0.2],
    arms: o.arms || [[-0.5, 1.24, 0.04], [0.06, 1.36, -0.23 - 0.012 * sin(u * T)]],
    feet: [[-0.09, 0.03, -0.05, 0], [0.1, 0.1, -0.26, 0]],
  });
/** someone who is not their own: the head on one side, the arms hanging, slowly after something */
const gone = (s, gun) => (f, u) => {
  const d = u * T, r = 0.52;
  s(f, { y: -0.045 + Math.abs(cos(d)) * 0.02, px: -0.02, py: sin(d) * 0.05, pz: 0.03 * sin(d), cx: -0.07, cz: 0.04, hx: 0.3 + 0.03 * sin(d), hy: 0.12, hz: 0.42 + 0.03 * sin(d), ...(gun ? { gun: [0.34, 0.92, 0.02, -1.25, 0.1, 0.2], arms: [[-0.3, 0.99, -0.05 - 0.05 * sin(d)], [0.3, 1.02, -0.04]] } : { arms: [[-0.29, 1.0, -0.06 - 0.06 * sin(d)], [0.29, 1.0, -0.06 + 0.06 * sin(d)]] }), feet: [foot(u, r, 0.66, 0.05), foot(u + 0.5, r, 0.66, 0.05)] });
};
/** light in the face: an arm thrown up before the eyes, half a step back, and then the room again */
const shade = (s, gun) => (f, u) => {
  const k = ease(0, 0.09, u) * (1 - ease(0.72, 1, u)), q = sin(min(1, u * 5) * PI) * 0.1;
  s(f, { y: -0.05 - 0.09 * k, z: 0.12 * k, px: 0.1 * k + q, cx: 0.1 * k, cy: 0.18 * k, hx: 0.1 - 0.34 * k, hy: -0.3 * k, hz: 0.1 * (1 - k), ...(gun ? { gun: [0.32, 1.06, -0.1, -0.9, 0.2, 0.2] } : {}), arms: [[-0.3 + 0.32 * k, 1.02 + 0.72 * k, -0.06 - 0.24 * k], [0.3, 1.04 + (gun ? 0 : 0.4 * k), -0.1 - 0.1 * k]], feet: [[-0.05, 0, 0.2 * k - 0.05], [0.06, 0, 0.1 - 0.14 * k]] });
};
const more = (s) => ({
  called: { n: 36, dur: 1.36, loop: 1, speed: 1.15, f: gone(s, 1) },
  shade: { n: 32, dur: 1.7, f: shade(s, 1) },
  // Doha with the camera up in his left hand
  flash: { n: 16, dur: 0.6, f: (f, u) => s(f, { y: -0.05, px: -0.04, cx: -0.02, cy: 0.16, hx: -0.02, gun: [0.3, 1.12, -0.12, -0.7, 0.3, 0.1], arms: [[-0.24, 1.02 + 0.56 * ease(0, 0.3, u), -0.12 - 0.42 * ease(0, 0.3, u)], [0.26, 1.16, -0.16]], feet: [[-0.06, 0, -0.18], [0.08, 0, 0.16]] }) },
  lie: { n: 40, dur: 2.4, loop: 1, f: (f, u) => lying(s, f, u) },
  drag: { n: 24, dur: 0.9, loop: 1, f: (f, u) => lying(s, f, u, { up: -0.3 + 0.03 * sin(u * T * 2), arms: [[-0.56, 1.5, 0.05 + 0.03 * sin(u * T)], [0.46, 1.28, -0.02]] }) },
  // Doha, seen by someone looking on. Down beside them: the first half presses, the second draws a quill out
  kneel: { n: 48, dur: 1, f: (f, u) => {
    const p = ease(0, 1, min(1, u * 2)) * (u <= 0.5 ? 1 : 0), q = max(0, u * 2 - 1);
    s(f, { y: -0.52 - 0.03 * p, z: 0.16, px: -0.3 - 0.05 * p, cx: -0.42 - 0.1 * p + 0.2 * q, hx: 0.02, gun: [0.3, 1.3, 0.26, 1.2, 0.5, 0.4], arms: [[-0.05, 1.02 - 0.06 * p + 0.3 * q, -0.5], [0.05, 1.04 - 0.06 * p + 0.42 * q, -0.5]], feet: [[-0.04, 0.06, 0.34, -1.1], [0.1, 0, -0.2, 0]] });
  } },
  // someone by the strap behind him: bent into it, one arm back
  haul: { n: 28, dur: 0.86, loop: 1, speed: 3.2, f: (f, u) => {
    const d = u * T, r = min(0.8, 3.2 * 0.86 * 0.5);
    s(f, { y: -0.16 + Math.abs(cos(d)) * 0.04, px: -0.26, py: sin(d) * 0.1 - 0.22, cx: -0.3, cy: -sin(d) * 0.12, hx: 0.42, hy: 0.16, gun: [0.2, 1.36, -0.26, -0.5, 0.7, 0.1], arms: [[-0.3, 0.98, 0.42], [0.14, 1.32, -0.3]], feet: [foot(u, r, 0.52, 0.14), foot(u + 0.5, r, 0.52, 0.14)] });
  } },
});
/** those who carry no gun */
const folk = (s) => {
  const stand = (o) => (f, u) => {
    const d = u * T;
    s(f, { y: -0.02 + sin(d) * 0.006, pz: 0.02 * sin(d), cx: -0.06 + sin(d) * 0.012 + (o.cx || 0), hx: o.hx ?? 0.06, hy: (o.hy || 0) + sin(d) * (o.look ?? 0.3), arms: o.arms, feet: [[-0.03, 0, -0.05], [0.04, 0, 0.07]] });
  };
  const go = (dur, v, on, lift, lean, arm) => (f, u) => {
    const d = u * T, reach = min(1.05, v * dur * on);
    s(f, {
      y: -0.07 + Math.abs(cos(d)) * 0.05, px: -lean * 0.3, py: sin(d) * 0.12, cx: -lean, cy: -sin(d) * 0.22, hx: lean * 1.1,
      arms: [[-0.33, 1.26, -0.12 - arm * sin(d)], [0.33, 1.26, -0.12 + arm * sin(d)]],
      feet: [foot(u, reach, on, lift), foot(u + 0.5, reach, on, lift)],
    });
  };
  return {
    called: { n: 36, dur: 1.36, loop: 1, speed: 1.15, f: gone(s) },
    shade: { n: 32, dur: 1.7, f: shade(s) },
    idle: { n: 48, dur: 3.6, loop: 1, f: stand({ arms: [[-0.34, 1.12, -0.05], [0.1, 1.52, -0.24]] }) },
    hold: { n: 40, dur: 3, loop: 1, f: stand({ arms: [[-0.05, 1.3, -0.4], [0.08, 1.4, -0.4]], hx: 0.16, look: 0.12 }) },
    hang: { n: 40, dur: 4.4, loop: 1, f: (f, u) => s(f, { y: 0.02, pz: 0.05 * sin(u * T), cx: -0.24, cz: 0.05, hx: 0.5, hz: 0.42 + 0.05 * sin(u * T * 2), arms: [[-0.3, 1.02, -0.1], [0.27, 0.98, -0.16]], feet: [[-0.02, 0.05, 0.02, 0.6], [0.03, 0.03, 0.05, 0.5]] }) },
    run: { n: 20, dur: 0.62, loop: 1, speed: 4.6, f: go(0.62, 4.6, 0.36, 0.28, 0.24, 0.26) },
    walk: { n: 28, dur: 1.02, loop: 1, speed: 1.7, f: go(1.02, 1.7, 0.56, 0.1, 0.08, 0.16) },
    huddle: { n: 40, dur: 3.2, loop: 1, f: (f, u) => s(f, { y: -0.93, z: 0.12, px: 0.08, cx: -0.42 + 0.02 * sin(u * T), hx: 0.12, hy: 0.1 * sin(u * T), arms: [[-0.05, 1.0, -0.5], [0.07, 1.04, -0.5]], feet: [[0.1, 0, -0.42], [-0.1, 0, -0.46]] }) },
    sit: { n: 40, dur: 3.4, loop: 1, f: (f, u) => s(f, { y: -0.64, z: 0.1, px: 0.02, cx: -0.2 + 0.02 * sin(u * T), hx: 0.02, hy: 0.22 * sin(u * T), arms: [[-0.2, 1.06, -0.36], [0.2, 1.06, -0.36]], feet: [[0.05, 0, -0.4], [-0.05, 0, -0.36]] }) },
    duck: { n: 24, dur: 1, loop: 1, f: (f, u) => s(f, { y: -0.62 + 0.012 * sin(u * T * 2), px: -0.25, cx: -0.55, hx: -0.15, arms: [[-0.17, 2.02, -0.02], [0.17, 2.02, -0.02]], feet: [[-0.02, 0, -0.26], [0.04, 0.02, 0.24, -0.5]] }) },
    lie: { n: 40, dur: 2.6, loop: 1, f: (f, u) => lying(s, f, u) },
    drag: { n: 24, dur: 0.9, loop: 1, f: (f, u) => lying(s, f, u, { up: -0.3 + 0.03 * sin(u * T * 2), arms: [[-0.56, 1.5, 0.05], [0.46, 1.28, -0.02]] }) },
    fall: { n: 20, dur: 0.9, f: (f, u) => { const m = ease(0, 0.7, u); s(f, { local: 1, px: 1.52 * m, y: -0.87 * m, z: 0.5 * m, cx: 0.02, hx: 0.16 * m, hy: 0.42 * m, arms: [[-0.4 - 0.1 * m, 1.3, -0.1], [0.06 + 0.3 * (1 - m), 1.36, -0.23]], feet: [[-0.09 * m, 0.03 * m, -0.05 * m], [0.1 * m, 0.1 * m, -0.26 * m]] }); } },
  };
};
export { more, folk };
