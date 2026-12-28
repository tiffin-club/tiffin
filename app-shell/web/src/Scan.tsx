import { useEffect, useRef, useState, type JSX } from 'react';
import { Camera } from './icons.js';
import { linkFromQr } from './scan.js';

/*
 * The camera in the talk, pointed at the QR a Hermes terminal shows (Campsite's ScanCurtain, the way a
 * phone links a device to a computer). It is off until its button is pressed, which is when the phone asks, and runs only while it is shown; a hit closes the corners in green and hands
 * the link on, and a QR that is not this host's own link shakes the view. Camera refused or absent: it shows so, and
 * the four letters still work.
 */
type Detect = (frame: HTMLCanvasElement) => Promise<string | null>;

/** The platform's own detector where there is one (Chrome, Android); jsQR, loaded on first use, elsewhere (Safari). */
async function detector(): Promise<Detect> {
  const BD = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
  if (BD) {
    try {
      const d = new BD({ formats: ['qr_code'] });
      return async (frame) => (await d.detect(frame))[0]?.rawValue ?? null;
    } catch { /* no qr_code support: jsQR below */ }
  }
  const jsQR = (await import('jsqr')).default;
  return async (frame) => {
    const g = frame.getContext('2d', { willReadFrequently: true })!;
    const img = g.getImageData(0, 0, frame.width, frame.height);
    return jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
  };
}

type Cam = 'asleep' | 'starting' | 'on' | 'off';

export function Scan({ onFound }: { onFound: (link: string) => void }): JSX.Element {
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onFound); found.current = onFound;
  const [cam, setCam] = useState<Cam>('asleep');
  const [miss, setMiss] = useState(0);
  const [hit, setHit] = useState(false);

  const end = useRef<(() => void) | null>(null);
  useEffect(() => () => end.current?.(), []);
  /** In the press itself: the button says what the camera is for, so the phone's own question comes at once. */
  const start = (): void => {
    end.current?.(); setCam('starting');
    let stream: MediaStream | null = null, stop = false, timer = 0, lastMiss = '';
    const frame = document.createElement('canvas');
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch { if (!stop) setCam('off'); return; }
      if (stop) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => undefined);
      setCam('on');
      const detect = await detector();
      const tick = async (): Promise<void> => {
        if (stop) return;
        if (v.videoWidth) {
          const s = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
          frame.width = Math.round(v.videoWidth * s); frame.height = Math.round(v.videoHeight * s);
          frame.getContext('2d', { willReadFrequently: true })!.drawImage(v, 0, 0, frame.width, frame.height);
          const text = await detect(frame).catch(() => null);
          if (stop) return;
          const lk = text ? linkFromQr(text) : null;
          if (lk) {
            stop = true; setHit(true); navigator.vibrate?.(30);
            stream?.getTracks().forEach((t) => t.stop());
            window.setTimeout(() => found.current(lk), 320);
            return;
          }
          if (text && text !== lastMiss) { lastMiss = text; setMiss((n) => n + 1); }
        }
        timer = window.setTimeout(() => void tick(), 140);
      };
      void tick();
    })();
    end.current = () => { stop = true; window.clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  };

  return <div className="scan" data-cam={cam} data-hit={hit || undefined}>
    <div className="sc-view" key={miss} data-miss={miss > 0 || undefined}>
      <video ref={video} muted playsInline aria-hidden="true" />
      {cam === 'off' && <svg className="sc-off" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-label="Camera off"><path d="M3 3l18 18M9.5 5H15l1.5 2H19a2 2 0 0 1 2 2v8M17 19H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2" /><path d="M9.9 10.2a3 3 0 0 0 4 4" /></svg>}
      <i /><i /><i /><i />
      {(cam === 'asleep' || cam === 'off') && <button className="sc-go tap" type="button" aria-label="Scan the QR with the camera" onClick={start}>{cam === 'asleep' && <Camera size={34} />}</button>}
    </div>
  </div>;
}
