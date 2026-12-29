// The glass's eye on a work. The app cannot see into a work's frame; this can. Added to every page tiffin plays, it does nothing
// until the app asks ({tiffin:'glass', id, at:[[x, y, w, h], …]}, in the frame's own CSS pixels) where its glass stands. Then,
// once the work has drawn its frame, it hands back those pieces of the canvas or film behind them, and no more.
// {tiffin:'glass', id, at:null} takes that asker's boxes away. Over a page of words and boxes there is no canvas to cut from:
// it asks once for the painter ({tiffin:'glass-need'}), which the app sends ({tiffin:'glass-paint', code}).
// Plain ES2020 in one function, no imports: it runs inside other people's pages.
(function () {
  var asks = new Map(), fresh = new Set(), busy = new Set(), barred = new WeakSet(), looping = false;
  var drawn = window.requestAnimationFrame.bind(window), undrawn = window.cancelAnimationFrame.bind(window);
  var batch = null, waiting = new Map();

  // Thirty pieces a second are plenty through a glass that bends them, and none is cut while the app moves under a finger ({tiffin:'ease', on}): on a
  // phone's one thread each stops the work and the app. The first of an asker comes at once.
  var cut = new Map(), easing = false;
  var paint = null, needed = false, last = -1e9, gap = 180;

  function behind(box) {
    var all = document.elementsFromPoint(box[0] + box[2] / 2, box[1] + box[3] / 2);
    for (var i = 0; i < all.length; i++) if (all[i].tagName === "CANVAS" || all[i].tagName === "VIDEO") return all[i];
    return null;
  }

  // Called in the same frame as the work's own drawing: a WebGL canvas is still full then.
  function take(video) {
    if (document.hidden) return;
    asks.forEach(function (boxes, id) { boxes.forEach(function (box, i) { one(video, id, i, box); }); });
  }
  function one(video, id, i, box) {
    var key = id + " " + i, now = performance.now(), was = cut.get(key); if (busy.has(key) || was !== undefined && (easing || now - was < 30)) return;
    var el = behind(box); if (!el || barred.has(el) || (el.tagName === "VIDEO") !== video) return;
    var r = el.getBoundingClientRect(), w = el.videoWidth || el.width, h = el.videoHeight || el.height; if (!w || !h || !r.width) return;
    // A film that covers its box is cut at the sides or at top and foot; a canvas is stretched to its box.
    var kx = w / r.width, ky = h / r.height, ox = 0, oy = 0;
    if (video) { var k = Math.min(kx, ky); ox = (w - r.width * k) / 2; oy = (h - r.height * k) / 2; kx = ky = k; }
    var x = Math.round(ox + (box[0] - r.left) * kx), y = Math.round(oy + (box[1] - r.top) * ky), pw = Math.round(box[2] * kx), ph = Math.round(box[3] * ky);
    if (pw < 1 || ph < 1) return;
    busy.add(key); cut.set(key, now);
    // A canvas or film drawn from another origin may not leave the page: it is not asked for again.
    var no = function () { busy.delete(key); barred.add(el); };
    createImageBitmap(el, x, y, pw, ph).then(function (b) {
      try { parent.postMessage({ tiffin: "glassed", id: id, i: i, at: box, bitmap: b }, "*", [b]); busy.delete(key); } catch (e) { if (b.close) b.close(); no(); }
    }, no);
  }

  // Words and boxes: only what has changed or is moving; thirty times a second where a drawing is cheap, five where it is not.
  function words(t) {
    if (document.hidden || easing || t - last < gap) return;
    asks.forEach(function (boxes, id) {
      if (boxes.some(behind)) return;
      if (!paint) { if (!needed) { needed = true; parent.postMessage({ tiffin: "glass-need", id: id }, "*"); } return; }
      last = t;
      var pieces, from = performance.now(); try { pieces = paint(boxes, fresh.delete(id)); } catch (e) { asks.delete(id); return; }
      gap = pieces && performance.now() - from < 4 ? 33 : 180;
      if (pieces) pieces.forEach(function (c, i) {
        createImageBitmap(c).then(function (b) { try { parent.postMessage({ tiffin: "glassed", id: id, i: i, at: boxes[i], bitmap: b }, "*", [b]); } catch (e) { if (b.close) b.close(); asks.delete(id); } }, function () { asks.delete(id); });
      });
    });
  }

  // Every frame the work asks for is counted, so what it drew is read once the last of them has run.
  window.requestAnimationFrame = function (f) {
    var mine = batch || (batch = { n: 0 }); mine.n++;
    var id = drawn(function (t) {
      waiting.delete(id); if (batch === mine) batch = null;
      try { f(t); } finally { if (--mine.n === 0) take(false); }
    });
    waiting.set(id, mine); return id;
  };
  window.cancelAnimationFrame = function (id) { var mine = waiting.get(id); if (mine) { waiting.delete(id); mine.n--; } undrawn(id); };
  // A film plays without the page asking for frames.
  function films() { if (!asks.size) { looping = false; return; } drawn(function (t) { take(true); words(t || 0); films(); }); }

  addEventListener("message", function (e) {
    var m = e.data; if (e.source !== parent || !m) return;
    if (m.tiffin === "glass-paint" && typeof m.code === "string" && !paint) { try { new Function("window", m.code)(window); paint = window.__tiffinPainter(); } catch (x) { paint = null; } return; }
    if (m.tiffin === "ease") { easing = m.on === true; return; }
    if (m.tiffin !== "glass" || typeof m.id !== "string") return;
    var at = Array.isArray(m.at) ? m.at.slice(0, 8).filter(function (b) { return Array.isArray(b) && b.length === 4 && b.every(isFinite); }) : [];
    if (at.length) { asks.set(m.id, at); fresh.add(m.id); cut.clear(); } else asks.delete(m.id);
    if (asks.size && !looping) { looping = true; films(); }
  });
})();
