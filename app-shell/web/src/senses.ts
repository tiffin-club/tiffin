/*
 * What the camera and the microphone give a page in Focus (phone.ts). The camera's pictures go to it one by one. Of the
 * microphone it gets how loud it is and how that is spread from low to high, never the sound.
 */
import { HEARD_MS, heardOf, type Senses } from './heard.js';

/** The long side of a picture, at most. */
export const EYE_PX = 640;
const eyeOf: Senses['eyeOf'] = (stream) => {
  const v = document.createElement('video') as HTMLVideoElement & { requestVideoFrameCallback?: (f: () => void) => number };
  v.muted = true; v.playsInline = true; v.setAttribute('aria-hidden', 'true');
  // In the document, for a browser that draws no video out of it.
  v.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:.01;pointer-events:none';
  document.body.append(v); v.srcObject = stream as MediaStream; void v.play().catch(() => undefined);
  let shut = false, wake: (() => void) | undefined;
  const frame = (): Promise<void> => new Promise((done) => { wake = done; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => done()); else requestAnimationFrame(() => done()); });
  return {
    async next() {
      do await frame(); while (!shut && !v.videoWidth);
      if (shut) return null;
      const w = v.videoWidth, h = v.videoHeight, s = Math.min(1, EYE_PX / Math.max(w, h));
      return createImageBitmap(v, s < 1 ? { resizeWidth: Math.round(w * s), resizeHeight: Math.round(h * s) } : undefined);
    },
    close() { shut = true; wake?.(); v.srcObject = null; v.remove(); },
  };
};

/** Made in the person's tap, before the microphone is asked for: a context made after it stands still on an iPhone. */
const ear: Senses['ear'] = () => {
  const c = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  let t: number | undefined;
  void c.resume().catch(() => undefined);
  return {
    open(stream, give) {
      const a = c.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = .5; c.createMediaStreamSource(stream as MediaStream).connect(a);
      const bins = new Uint8Array(a.frequencyBinCount), wave = new Float32Array(a.fftSize);
      void c.resume().catch(() => undefined);
      t = window.setInterval(() => { a.getByteFrequencyData(bins); a.getFloatTimeDomainData(wave); give(heardOf(bins, c.sampleRate / 2, wave)); }, HEARD_MS);
    },
    close() { clearInterval(t); void c.close().catch(() => undefined); },
  };
};
export const SENSES: Senses = { eyeOf, ear };
