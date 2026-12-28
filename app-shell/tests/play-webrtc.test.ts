import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vitest';
import { withBridge, withStore } from '../src/play/bridge.js';
import { playHeaders } from '../src/play/serve.js';
import { STORE_CLIENT } from '../src/play/store.gen.js';

/*
 * A page reaches no server (src/play/serve.ts). connect-src does not govern WebRTC: a page that made an RTCPeerConnection
 * and set a remote description naming any address had its browser send that address STUN packets, with what the page
 * knew in their username (measured in Chromium on a local copy, 12-24: the viewer's link key, with no tap, 813 packets).
 * No header stops it there (Chromium 159: "Unrecognized Content-Security-Policy directive 'webrtc'", an error on every
 * page, and the connection is made all the same), so the first script every page gets takes the constructors away, and
 * gives itself to each child document the page writes, whose window is a new one.
 */
const ORIGIN = 'https://app.tiffin.club';
const GONE = ['RTCPeerConnection', 'webkitRTCPeerConnection', 'mozRTCPeerConnection', 'RTCDataChannel', 'RTCIceTransport', 'RTCDtlsTransport', 'RTCSctpTransport', 'RTCRtpSender', 'RTCRtpReceiver'];

type W = Record<string, any>;
function played(): W {
  const window: W = { origin: 'null' };
  for (const n of GONE) Object.defineProperty(window, n, { configurable: true, writable: true, value: class {} });
  new Function('window', 'self', 'document', STORE_CLIENT)(window, window, {});
  return window;
}

describe('a playing page and WebRTC', () => {
  it('the policy does not name it: Chromium reads no webrtc directive and logs an error for one on every page', () => {
    for (const how of [false, true, ['images.example.com'], { own: `${ORIGIN}/play/pg_abcdefghijkl/` }] as const) {
      expect(playHeaders(ORIGIN, how as never).get('content-security-policy')).not.toMatch(/\bwebrtc\b/);
    }
  });

  it('the first script a page gets takes the constructors away, and a page cannot put them back', () => {
    const w = played();
    for (const n of GONE) {
      expect(w[n], n).toBeUndefined();
      expect(() => { 'use strict'; w[n] = class {}; }, n).toThrow(TypeError);
      expect(() => Object.defineProperty(w, n, { value: class {} }), n).toThrow(TypeError);
      expect(Reflect.deleteProperty(w, n), n).toBe(false);
      expect(w[n], n).toBeUndefined();
    }
  });

  it('a browser that never had them is left as it was', () => {
    const window: W = { origin: 'null' };
    expect(() => new Function('window', 'self', 'document', STORE_CLIENT)(window, window, {})).not.toThrow();
    expect(window.RTCPeerConnection).toBeUndefined();
  });

  it('that script is the first in the page, in the app and in the look alike', () => {
    const page = '<!doctype html><html><head><script>new RTCPeerConnection()</script></head><body></body></html>';
    for (const h of [withBridge(page), withStore(page)]) {
      expect(h.indexOf(STORE_CLIENT.slice(0, 80))).toBeGreaterThan(0);
      expect(h.indexOf(STORE_CLIENT.slice(0, 80))).toBeLessThan(h.indexOf('new RTCPeerConnection()'));
    }
  });
  it('a child document a page writes is given that script first: its window is a new one', async () => {
    const { window, document, MutationObserver, Element } = parseHTML('<!doctype html><html><head></head><body><iframe srcdoc="<p>there</p>"></iframe></body></html>') as any;
    new Function('window', 'self', 'document', 'MutationObserver', 'Element', STORE_CLIENT)(window, window, document, MutationObserver, Element);
    const made = document.createElement('iframe');
    made.setAttribute('srcdoc', '<script>new RTCPeerConnection()</script>');
    document.body.appendChild(made);
    const plain = document.createElement('iframe');
    document.body.appendChild(plain);
    await new Promise((r) => setTimeout(r, 20));
    for (const [f, was] of [[document.querySelector('iframe'), '<p>there</p>'], [made, '<script>new RTCPeerConnection()</script>']] as const) {
      const d = String(f.getAttribute('srcdoc'));
      expect(d.endsWith(was)).toBe(true);
      expect(d.startsWith('<script>(function')).toBe(true);
      expect(d.slice(0, -was.length)).toContain('RTCPeerConnection');
      // Its own closing tag is the only one before the page's words: nothing in the script ends it early.
      expect(d.slice(0, -was.length).match(/<\/script/gi)).toHaveLength(1);
    }
    expect(plain.hasAttribute('srcdoc')).toBe(false);
    // Said once: the script's own change does not call it again.
    const once = made.getAttribute('srcdoc');
    await new Promise((r) => setTimeout(r, 20));
    expect(made.getAttribute('srcdoc')).toBe(once);
  });
});
