// The glass's eye on a work. The app cannot see into a work's frame; this can. Added to every page tiffin plays, it does nothing
// until the app asks ({tiffin:'glass', at:[x, y, w, h]}, in the frame's own CSS pixels) where its glass stands. Then, just after
// the work has drawn, it hands back that piece of the canvas or film behind it, and no more. {tiffin:'glass', at:null} stops it.
// A page of words and boxes has nothing to hand over: the glass over it stays plain.
// Plain ES2020 in one function, no imports: it runs inside other people's pages.
(function () {
  var at = null, busy = false, looping = false, drawn = window.requestAnimationFrame.bind(window);

  function behind() {
    var all = document.elementsFromPoint(at[0] + at[2] / 2, at[1] + at[3] / 2);
    for (var i = 0; i < all.length; i++) if (all[i].tagName === "CANVAS" || all[i].tagName === "VIDEO") return all[i];
    return null;
  }

  // Called in the same frame as the work's own drawing: a WebGL canvas is still full then.
  function take(video) {
    if (!at || busy || document.hidden) return;
    var el = behind(); if (!el || (el.tagName === "VIDEO") !== video) return;
    var r = el.getBoundingClientRect(), w = el.videoWidth || el.width, h = el.videoHeight || el.height; if (!w || !h || !r.width) return;
    // A film that covers its box is cut at the sides or at top and foot; a canvas is stretched to its box.
    var kx = w / r.width, ky = h / r.height, ox = 0, oy = 0;
    if (video) { var k = Math.min(kx, ky); ox = (w - r.width * k) / 2; oy = (h - r.height * k) / 2; kx = ky = k; }
    var box = at, x = Math.round(ox + (box[0] - r.left) * kx), y = Math.round(oy + (box[1] - r.top) * ky), pw = Math.round(box[2] * kx), ph = Math.round(box[3] * ky);
    if (pw < 1 || ph < 1) return;
    busy = true;
    createImageBitmap(el, x, y, pw, ph).then(function (b) { busy = false; parent.postMessage({ tiffin: "glassed", at: box, bitmap: b }, "*", [b]); }, function () { busy = false; });
  }

  window.requestAnimationFrame = function (f) { return drawn(function (t) { f(t); take(false); }); };
  // A film plays without the page asking for frames.
  function films() { if (!at) { looping = false; return; } drawn(function () { take(true); films(); }); }

  addEventListener("message", function (e) {
    var m = e.data; if (e.source !== parent || !m || m.tiffin !== "glass") return;
    at = Array.isArray(m.at) && m.at.length === 4 && m.at.every(isFinite) ? m.at : null;
    if (at && !looping) { looping = true; films(); }
  });
})();
