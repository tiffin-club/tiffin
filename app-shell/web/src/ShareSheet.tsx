import { useEffect, useRef, useState, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { REACH, ReachMark } from './Beside.js';
import { Check, Down, More as Ellipsis } from './icons.js';
import { backCloses } from './opener.js';
import { useDragToClose } from './drag-close.js';
import { useFalls } from './falls.js';
import { shareLink, xPost } from './share.js';
import { titleParts } from './titleparts.js';

/*
 * Sharing a work: the card it goes as, and the ways for it to go. The link plays the work for whoever has it; the card is a picture of it.
 */
const I = ({ children }: { children: JSX.Element | JSX.Element[] }): JSX.Element => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
const Chain = (): JSX.Element => <I><path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" /></I>;
const Say = (): JSX.Element => <I><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" /></I>;
const Ex = (): JSX.Element => <I><path d="M4.5 4.5h4L19.5 19.5h-4z" /><path d="M19 4.5l-6.1 6.6M11 13.1L5 19.5" /></I>;
const Story = (): JSX.Element => <I><rect x="6.5" y="3" width="11" height="18" rx="3" /><path d="M12 9v6M9 12h6" /></I>;
const Pin = (): JSX.Element => <I><rect x="4" y="4" width="6.5" height="6.5" rx="1.75" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.75" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.75" /><path d="M16.75 13.5V20M13.5 16.75H20" /></I>;
const Mail = (): JSX.Element => <I><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4.5 7.5l7.5 6 7.5-6" /></I>;

const [W, H, PAD, PIC_H, SHARP] = [208, 300, 8, 240, 4];
const picture = (src: string): Promise<HTMLImageElement> => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** Words in the width there is, the end of them away where there is no room. */
export function fitted(text: string, room: number, wide: (t: string) => number): string {
  if (wide(text) <= room) return text;
  const all = [...text]; while (all.length && wide(`${all.join('').trimEnd()}…`) > room) all.pop();
  return `${all.join('').trimEnd()}…`;
}
/** The card as a picture, as it stands in the sheet. */
async function drawn(page: PageInfo, cover: string | undefined): Promise<Blob | null> {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W * SHARP; c.height = H * SHARP; g.scale(SHARP, SHARP);
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, W, H, 22); g.fill();
  const w = W - 2 * PAD, [pic, mark] = await Promise.all([cover ? picture(cover).catch(() => null) : null, picture('/wordmark.png')]);
  g.save(); g.beginPath(); g.roundRect(PAD, PAD, w, PIC_H, 14); g.clip(); g.fillStyle = page.color; g.fillRect(PAD, PAD, w, PIC_H);
  if (pic) { const k = Math.max(w / pic.naturalWidth, PIC_H / pic.naturalHeight), pw = pic.naturalWidth * k, ph = pic.naturalHeight * k; g.drawImage(pic, PAD + (w - pw) / 2, PAD + (PIC_H - ph) / 2, pw, ph); }
  g.restore();
  const mw = 14 * mark.naturalWidth / mark.naturalHeight, room = w - 12 - 12 - mw, x = PAD + 6, face = getComputedStyle(document.body).fontFamily, write = (t: string, y: number, font: string, ink: string): void => { g.font = `${font} ${face}`; g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText(fitted(t, room, (s) => g.measureText(s).width), x, y); };
  write(titleParts(page.title).name, PAD + PIC_H + 17, '500 14px', '#161614'); if (page.maker) write(page.maker.name, PAD + PIC_H + 34, '400 12px', '#6c6c66');
  g.filter = 'invert(1)'; g.drawImage(mark, W - x - mw, PAD + PIC_H + 42 - 3 - 14, mw, 14); g.filter = 'none';
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

type Way = 'link' | 'home' | 'x' | 'msg' | 'story' | 'save' | 'more' | 'mail';
export function ShareSheet({ page, url, maker, shut, onHome, onWent, onFail, onClose }: { page: PageInfo; /** Null until it is known. */ url: string | null; /** Only its maker can open it: its link opens as it goes. */ shut?: boolean; /** Theirs is not told to them elsewhere. */ maker?: PageInfo['maker']; /** Puts it on the Home Screen (homescreen.ts); none where the browser cannot. */ onHome?: () => void; onWent: (how: Way) => void; onFail: (line: string) => void; onClose: () => void }): JSX.Element {
  const of = { ...page, maker: page.maker ?? maker } as PageInfo, name = titleParts(page.title).name, [ok, setOk] = useState<Way | null>(null), card = useRef<Promise<File | null> | null>(null), sheet = useRef<HTMLDivElement>(null), none = useRef<HTMLElement>(null), [was] = useState(Boolean(shut)), close = useRef(onClose); close.current = onClose;
  const touch = matchMedia('(hover: none)').matches, sheets = typeof navigator.share === 'function', file = (): Promise<File | null> => (card.current ??= drawn(of, page.cover).then((b) => b && new File([b], `${name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'tiffin'}.png`, { type: 'image/png' }), () => null));
  // The picture is made as the sheet comes up: a phone hears a share only in the press itself.
  const [made, setMade] = useState<File | null>(null);
  useEffect(() => { let is = true; void file().then((f) => { if (is) setMade(f); }); return () => { is = false; }; }, []);
  useEffect(() => backCloses(() => close.current()), []);
  useDragToClose(sheet, none, () => close.current()); useFalls(sheet, 320);
  // Over the whole screen the keys go back to what plays (Pages.tsx), not to the rail.
  useEffect(() => { const was = document.activeElement; sheet.current?.focus(); return () => { if (was instanceof HTMLElement && !was.closest('.rail')) was.focus(); }; }, []);
  useEffect(() => { const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); close.current(); } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }, []);
  useEffect(() => { if (!ok) return; const t = setTimeout(() => setOk(null), 1600); return () => clearTimeout(t); }, [ok]);
  const went = (how: Way): void => { setOk(how); onWent(how); }, at = url ?? '';
  const given = (how: Way, what: ShareData): void => { void navigator.share(what).then(() => went(how), (e: unknown) => { if ((e as { name?: string } | null)?.name !== 'AbortError') onFail(at); }); };
  const go: Record<Way, () => void> = {
    link: () => { void (navigator.clipboard?.writeText(at) ?? Promise.reject()).then(() => went('link'), () => onFail(at)); },
    home: () => onHome?.(),
    x: () => went('x'),
    msg: () => { location.href = `sms:?&body=${encodeURIComponent(`${name} ${at}`)}`; went('msg'); },
    mail: () => { location.href = `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(at)}`; went('mail'); },
    story: () => { if (made) given('story', { files: [made], ...(at && navigator.canShare?.({ files: [made], url: at }) ? { url: at } : {}) }); },
    save: () => { if (!made) return; const a = document.createElement('a'), of = URL.createObjectURL(made); a.href = of; a.download = made.name; a.click(); setTimeout(() => URL.revokeObjectURL(of), 10_000); went('save'); },
    more: () => { void shareLink(navigator, { title: page.title, url: at }).then((d) => { if (d === 'failed') onFail(at); else if (d !== 'cancelled') went(d === 'copied' ? 'link' : 'more'); }); },
  };
  const story = sheets && (!made || navigator.canShare?.({ files: [made] }));
  // The phone's own sheet, behind More, has its messages at the top: they stand here where there is no More, so X makes the row no longer.
  const ex = ['x', <Ex />, 'X'], texts = [ex, ...(sheets ? [] : [['msg', <Say />, 'Messages']])], tale = story ? [['story', <Story />, 'Story']] : [];
  const ways: [Way, JSX.Element, string][] = [['link', <Chain />, 'Copy link'], ...(touch ? [...(onHome ? [['home', <Pin />, 'Home Screen'], ...tale, ...texts] : [...texts, ...tale]), ['save', <Down />, 'Save'], ...(sheets ? [['more', <Ellipsis />, 'More']] : [])] : [ex, ['mail', <Mail />, 'Email'], ['save', <Down />, 'Save picture']]) as [Way, JSX.Element, string][]];
  return <><button className="share-veil" type="button" aria-label="Close" tabIndex={-1} onClick={onClose} />
    <div className="share" role="dialog" aria-modal="true" aria-label={`Share ${name}`} ref={sheet} tabIndex={-1}>
      <div className="share-card"><i style={{ background: `${page.color}${page.cover ? ` center / cover url("${page.cover}")` : ''}` }} /><div><span><b>{name}</b>{of.maker && <span>{of.maker.name}</span>}</span><img src="/wordmark.png" alt="tiffin" /></div></div>
      {was && <span className="share-who" role="status"><ReachMark at={shut ? 0 : 1} /><b>{REACH[shut ? 0 : 1]}</b></span>}
      <div className="share-ways">{ways.map(([w, icon, says]) => { const inner = <><span>{ok === w ? <Check /> : icon}</span><b>{says}</b></>; return w === 'x' && url
        // A link of its own, not a window a script opens: never held back as a popup, and a phone may hand it to the X app.
        ? <a key={w} href={xPost(name, url)} target="_blank" rel="noopener" data-ok={ok === w ? '' : undefined} onClick={go.x}>{inner}</a>
        : <button key={w} type="button" data-ok={ok === w ? '' : undefined} disabled={(w === 'save' || w === 'story') && !made || w !== 'save' && w !== 'home' && !url} onClick={go[w]}>{inner}</button>; })}</div>
    </div></>;
}
