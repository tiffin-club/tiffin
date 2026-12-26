import { useMemo, type JSX } from 'react';
import qrcode from 'qrcode-generator';

/*
 * The gate's QR, drawn here as one SVG path: no picture asked of any server, no script of another site, so it stands on a TV
 * with nothing but tiffin's own page loaded (the shell's CSP allows images of this origin and data only). Its size is the
 * card's (CSS: 100% width, square), so it is crisp at 1920×1080 lying down and at 1080×1920 standing up alike.
 */
export function Qr({ text }: { text: string }): JSX.Element {
  const { n, d, count } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    const m = q.getModuleCount(), pad = 4;
    let path = '', dark = 0;
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < m; c++) {
        if (!q.isDark(r, c)) continue;
        dark++;
        path += `M${c + pad} ${r + pad}h1v1h-1z`;
      }
    }
    return { n: m + pad * 2, d: path, count: dark };
  }, [text]);
  return (
    <svg className="tv-qr" viewBox={`0 0 ${n} ${n}`} role="img" aria-label={`TV 페어링 QR 코드 (${count} 모듈)`} shapeRendering="crispEdges" data-qr={n} data-modules={count}>
      <rect width={n} height={n} fill="#ffffff" />
      <path d={d} fill="#0a0a0a" />
    </svg>
  );
}
