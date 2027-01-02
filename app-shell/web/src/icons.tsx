import type { JSX } from 'react';
import { TOPIC_MARKS, type Topic } from './topics.js';
import { SCREEN_PATHS } from './ais.js';

/* One set: 1.7 stroke, round joins, sized by the caller. Ported from Campsite's icons. */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Heart = ({ on, size = 28 }: { on?: boolean; size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'var(--heart)' : 'none'} stroke={on ? 'var(--heart)' : 'currentColor'}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>;
export const Bubble = ({ size = 26 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H11l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" /></svg>;
export const ThumbUp = ({ on }: { on?: boolean }): JSX.Element => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'currentColor' : 'none'}><path d="M7 10v10H4V10zM7 10l4-7c1.4 0 2.3 1 2 2.4L12.5 9H19a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 17.7 20H7" /></svg>;
export const ThumbDown = ({ on }: { on?: boolean }): JSX.Element => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'currentColor' : 'none'}><path d="M17 14V4h3v10zM17 14l-4 7c-1.4 0-2.3-1-2-2.4l.5-3.6H5a2 2 0 0 1-2-2.3l1.3-7A2 2 0 0 1 6.3 4H17" /></svg>;
/* The Lounge's first card: the design's own play and three dots. */
export const LeadPlay = (): JSX.Element => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.6c0-1 1-1.6 1.9-1.1l11 6.9c.8.5.8 1.7 0 2.2l-11 6.9C8 20 7 19.4 7 18.4z" fill="currentColor" /></svg>;
/** A work's sound, on or off, as on the card in an AI app's chat (src/connector/view.ts). */
export const Heard = ({ on, at = 1, size = 22 }: { /** None: it has nothing to be heard. */ on: boolean | null; /** How loud: of its two waves, the far one is for the louder half. */ at?: number; size?: number }): JSX.Element => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><path d={`M4.5 9.5v5H8l4.5 3.8V5.7L8 9.5z${on === null ? '' : on ? `M15.6 9.2a4 4 0 0 1 0 5.6${at > .5 ? 'M18.3 6.6a7.6 7.6 0 0 1 0 10.8' : ''}` : 'M16 9.6l4.8 4.8M20.8 9.6L16 14.4'}`} /></svg>;
export const Pen = ({ className, size }: { className?: string; size?: number }): JSX.Element => <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><path d="M5 19l1-4L16 5l3 3L9 18z" /></svg>;
export const LeadMore = (): JSX.Element => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="currentColor" strokeWidth="1.7"><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></svg>;
export const Dots = (): JSX.Element => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>;
export const Trash = (): JSX.Element => <I><path d="M5 7h14M10 4h4M7 7l1 13h8l1-13M10 11v6M14 11v6" /></I>;
export const Send = (): JSX.Element => <I><path d="M12 19V5m0 0-6 6m6-6 6 6" /></I>;
/** Going to the Lounge by itself: a ring that fills until it goes (`at`), round what stops it. */
export const Going = ({ at, size = 26 }: { at: number; size?: number }): JSX.Element =>
  <svg className="going" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><circle cx="12" cy="12" r="9.5" opacity=".28" /><circle className="going-on" cx="12" cy="12" r="9.5" pathLength="1" style={{ animationDelay: `${Math.min(0, at - Date.now() - GOES_MS)}ms` }} /><rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none" /></svg>;
/** How long a work waits before it goes by itself (src/page/byitself.ts WAIT_MS). */
export const GOES_MS = 600_000;
/** Kept in Mine: the tray, shut. */
export const Kept = ({ size = 26 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><rect x="6" y="11" width="12" height="9" rx="2" /><path d="M9 11V8a3 3 0 0 1 6 0v3" /></svg>;
/** Send to the Lounge: up out of the tray; on its way, three dots over it; once it is there, a check in the tray. */
export const Publish = ({ on, waits, size = 26 }: { on?: boolean; waits?: boolean; size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}>{on ? <path d="M8 9.5l3 3 5.5-6M5 13v6h14v-6" /> : waits ? <path d="M8 9h.01M12 9h.01M16 9h.01M5 13v6h14v-6" /> : <path d="M12 15V4m0 0-4 4m4-4 4 4M5 13v6h14v-6" />}</svg>;
/** Share elsewhere: an arrow curving from left to right out of a cup. */
export const Share = ({ size = 20 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><path d="M4 11v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /><path d="M8 15c0-4.4 3.2-7.5 8-7.5h4m0 0-3.5-3.5M20 7.5 16.5 11" /></svg>;
/** A spin-off, and nothing else: a page, and a second taken from it with a plus; struck through where others may take none. */
export const Fork = ({ size = 26, off }: { size?: number; off?: boolean }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><path d="M15 4H7a2 2 0 0 0-2 2v10" /><rect x="9" y="8" width="10" height="12" rx="2" /><path d="M14 11.5v5M11.5 14h5" />{off && <path d="M3 3l18 18" />}</svg>;
/** Out of here, to a page elsewhere. */
export const Out = (): JSX.Element => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth={1.5}><path d="M8 16L16.5 7.5M9.5 7.5h7V14.5" /></svg>;
/** GitHub's own mark, on a link to a repository there. */
export const GitHub = (): JSX.Element =>
  <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" /></svg>;
export const More = (): JSX.Element =>
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>;
export const Person = (): JSX.Element =>
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...P}><circle cx="12" cy="9" r="3.6" /><path d="M5 20c1.4-3.4 4-5 7-5s5.6 1.6 7 5" /></svg>;
export const Find = (): JSX.Element =>
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...P}><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></svg>;
export const Back = (): JSX.Element =>
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth={2}><path d="M15 5l-7 7 7 7" /></svg>;
export const Up = (): JSX.Element =>
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth={2.2}><path d="M12 19V5m0 0-6 6m6-6 6 6" /></svg>;
/** The agent: the canopy from tiffin's mark. */
export const Canopy = ({ size = 22 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13.5C4.6 8.6 8 6 12 6s7.4 2.6 9 7.5c-2.2-1-4.4-1.2-6.2-.6-.9-.9-1.8-1.3-2.8-1.3s-1.9.4-2.8 1.3C7.4 12.3 5.2 12.5 3 13.5z" fill="currentColor" /><path d="M12 12.2V19a1.6 1.6 0 0 1-3.2 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
export const GoogleG = (): JSX.Element =>
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3.1c1.8-1.7 2.7-4.1 2.7-7z" fill="#4285F4" /><path d="M12 21.5c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-1.9.9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.5A9.5 9.5 0 0 0 12 21.5z" fill="#34A853" /><path d="M6.7 13.8a5.7 5.7 0 0 1 0-3.6V7.7H3.5a9.5 9.5 0 0 0 0 8.6z" fill="#FBBC05" /><path d="M12 6.3c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9.5 9.5 0 0 0 3.5 7.7l3.2 2.5C7.4 8 9.5 6.3 12 6.3z" fill="#EA4335" /></svg>;
/* The talk's own: add, hear, and what can be added. */
const I = ({ size = 20, children }: { size?: number; children: JSX.Element | JSX.Element[] }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}>{children}</svg>;
export const Copy = (): JSX.Element => <I><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></I>;
/** Details: a page's numbers, a card with lines of three lengths. */
export const Info = (): JSX.Element => <I><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8 9h8M8 12.5h6M8 16h3" /></I>;
/** Export: an arrow down onto a tray. */
export const Down = (): JSX.Element => <I><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" /></I>;
/** Plays the work this stands on. */
export const PlayMark = (): JSX.Element => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2v12l9-6z" fill="currentColor" /></svg>;
/** The work from its first moment again (Pause.tsx). */
export const FromStart = (): JSX.Element => <I><path d="M5 12a7 7 0 1 0 2.3-5.2M5 4.5v4h4" /></I>;
/** Two tongues' letters: a work as it was written (More.tsx). */
export const Letters = (): JSX.Element => <I><path d="M4 6h9M8.5 4v2M11 6c-.8 3.6-3 6.3-6.5 8M6 9c1 2.2 2.8 3.9 5 5M12.5 20l4-9.5 4 9.5M14 17h5" /></I>;
export const Check = (): JSX.Element => <I><path d="M5 12.5l4.5 4.5L19 7.5" /></I>;
/** Two sliders: what can be set. */
export const Settings = (): JSX.Element => <I><path d="M4 8h8M18 8h2M4 16h2M12 16h8" /><circle cx="15" cy="8" r="3" /><circle cx="9" cy="16" r="3" /></I>;
export const Plus = ({ size }: { size?: number }): JSX.Element => <I size={size}><path d="M12 5v14M5 12h14" /></I>;
export const Mic = ({ size }: { size?: number }): JSX.Element => <I size={size}><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></I>;
/** To speak: a voice, as it stands in the air. While it is heard each bar goes with it (styles.css `.voice`). */
export const Voice = ({ size = 20 }: { size?: number }): JSX.Element => <svg className="voice" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth={2}><path d="M4 10.5v3" /><path d="M8 8v8" /><path d="M12 4.5v15" /><path d="M16 8v8" /><path d="M20 10.5v3" /></svg>;
/** Another work, put with this one. */
export const Beside = ({ size }: { size?: number }): JSX.Element => <I size={size}><rect x="3.5" y="6" width="10" height="14" rx="2.5" /><path d="M9 3.5h8.5a2.5 2.5 0 0 1 2.5 2.5v9.5a2.5 2.5 0 0 1-2.5 2.5" /></I>;
export const Photo = (): JSX.Element => <I><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-9 9" /></I>;
export const Camera = ({ size }: { size?: number }): JSX.Element => <I size={size}><path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.5" /></I>;
export const Clip = (): JSX.Element => <I><path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" /></I>;
export const Plug = (): JSX.Element => <I><path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" /></I>;
export const Close = (): JSX.Element => <I size={14}><path d="M6 6l12 12M18 6L6 18" /></I>;
export const Stop = (): JSX.Element => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" /></svg>;
export const Star = ({ on, size = 20 }: { on?: boolean; size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'var(--star)' : 'none'} stroke={on ? 'var(--star)' : 'currentColor'}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>;
/** Saved, or kept in Living: a ribbon left in the page. */
export const Keep = ({ on, size = 20 }: { on?: boolean; size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'currentColor' : 'none'}><path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.5a1 1 0 0 1 1-1z" /></svg>;
/** Focus: the page takes the whole screen (four corners going out), and its way back (the same corners coming in). The player's full-screen glyph. */
/** The pause menu's own button in Focus: two bars. */
export const Run = (): JSX.Element => <I size={18}><path d="M8 5.5v13l10.5-6.5z" /></I>;
export const Minus = (): JSX.Element => <I><path d="M5 12h14" /></I>;
/** A picture's own frame: back to how the work showed itself. */
export const Frame = (): JSX.Element => <I size={18}><path d="M4 8.5V5.5A1.5 1.5 0 0 1 5.5 4h3M15.5 4h3A1.5 1.5 0 0 1 20 5.5v3M20 15.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3M12 12h.01" /></I>;
/** Roughly where the person is: a ring of dots round them. */
export const Around = ({ size = 22 }: { size?: number }): JSX.Element => <I size={size}><circle cx="12" cy="12" r="8" strokeDasharray="2.5 3.2" /><circle cx="12" cy="12" r="2" fill="currentColor" /></I>;
/** The very spot: an arrow that points from it. */
export const Here = ({ size = 22 }: { size?: number }): JSX.Element => <I size={size}><path d="M19.5 4.5l-6.2 15-2.6-6.2-6.2-2.6z" /></I>;
export const TouchHand = (): JSX.Element => <I size={24}><path d="M9 11V5.5a1.75 1.75 0 0 1 3.5 0V11M12.5 10.5a1.7 1.7 0 0 1 3.4 0V12M15.9 11.5a1.65 1.65 0 0 1 3.3 0V15a6 6 0 0 1-6 6h-1.4c-2 0-3.3-.7-4.4-2l-3-3.7a1.65 1.65 0 0 1 2.5-2.15L9 15V8" /></I>;
export const Halt = (): JSX.Element => <I size={18}><path d="M9 6v12M15 6v12" /></I>;
export const Focus = ({ out = true }: { out?: boolean }): JSX.Element =>
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" {...P}>{out ? <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /> : <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />}</svg>;
export const Turn = (): JSX.Element => <I><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" /></I>;
/** A maker's works, counted (Maker.tsx): four tiles, as their page lays them. */
export const Works = (): JSX.Element => <I size={14}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></I>;
/** A pinned work (Maker.tsx): filled when pinned. */
export const Pin = ({ on }: { on?: boolean }): JSX.Element => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'currentColor' : 'none'}><path d="M9 4h6l-1 5 3 3v2H7v-2l3-3zM12 14v6" /></svg>;
/** A maker's followers, counted (Maker.tsx). */
export const Followers = (): JSX.Element => <I size={14}><circle cx="9" cy="9" r="3.2" /><path d="M3.5 19c1-3 3-4.5 5.5-4.5s4.5 1.5 5.5 4.5M15.5 6.5a3 3 0 0 1 0 5.6M17.5 14.8c1.5.6 2.5 2 3 4.2" /></I>;
export const Eye = (): JSX.Element => <I size={14}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></I>;
export const Hide = (): JSX.Element => <I><path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-2.6 3.2M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.9 8.9 0 0 0 4.4-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2" /></I>;
export const Flag = ({ size }: { size?: number }): JSX.Element => <I size={size}><path d="M5 21V4m0 0h11l-2 4 2 4H5" /></I>;
/** A topic's mark: its shapes from marks.ts, in the same set. */
export const TopicMark = ({ topic }: { topic: Topic }): JSX.Element =>
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" {...P} dangerouslySetInnerHTML={{ __html: TOPIC_MARKS[topic] }} />;
/** A tiffin's chapters: pages stacked, the next one showing behind. */
export const Chapters = (): JSX.Element => <I><rect x="4" y="7" width="12" height="14" rx="2.5" /><path d="M8 3.5h9.5A2.5 2.5 0 0 1 20 6v11" /></I>;
/** Saving a tiffin to Mine: a ribbon, filled once saved. */
export const Ribbon = ({ on }: { on?: boolean }): JSX.Element => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'currentColor' : 'none'}><path d="M6.5 3.5h11v17L12 16.5l-5.5 4z" /></svg>;
/** A kind of screen a page is looked at on (ais.ts). */
export const Screen = ({ kind }: { kind: keyof typeof SCREEN_PATHS }): JSX.Element => <I size={18}><path d={SCREEN_PATHS[kind]} /></I>;
/** A work turned to lie across the screen. */
export const Upright = (): JSX.Element => <I><rect x="7" y="4" width="10" height="16" rx="2.5" /></I>;
export const Wide = (): JSX.Element => <I><rect x="4" y="7" width="16" height="10" rx="2.5" /></I>;
/** The whole screen. */
export const FullScreen = (): JSX.Element => <I><path d="M9 4.5H4.5V9M15 4.5h4.5V9M9 19.5H4.5V15M15 19.5h4.5V15" /></I>;
/** Out of it. */
export const SmallScreen = (): JSX.Element => <I><path d="M4.5 9H9V4.5M19.5 9H15V4.5M4.5 15H9v4.5M19.5 15H15v4.5" /></I>;
/** Every work at once. */
export const Grid = (): JSX.Element => <I><rect x="4.5" y="4.5" width="6" height="6" rx="1.5" /><rect x="13.5" y="4.5" width="6" height="6" rx="1.5" /><rect x="4.5" y="13.5" width="6" height="6" rx="1.5" /><rect x="13.5" y="13.5" width="6" height="6" rx="1.5" /></I>;
export const Menu = ({ size }: { size?: number }): JSX.Element => <I size={size}><path d="M5 9h14M5 15h9" /></I>;

export const Lock = (): JSX.Element => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;
/** What a work took to make: a glass of sand, half run. */
export const Hourglass = (): JSX.Element => <I size={18}><path d="M6.5 4h11M6.5 20h11M8 4v3.5c0 2 4 3 4 4.5s-4 2.5-4 4.5V20M16 4v3.5c0 2-4 3-4 4.5s4 2.5 4 4.5V20" /></I>;
/* The work screen on a wide screen (Beside.tsx). */
export const Nodes = (): JSX.Element => <I><circle cx="6" cy="7" r="2.5" /><circle cx="18" cy="7" r="2.5" /><circle cx="12" cy="18" r="2.5" /><path d="M8.5 7h7M7.3 9.2l3.5 6.6M16.7 9.2l-3.5 6.6" /></I>;
/** A way up or down the works, on a wide screen. */
export const UpDown = ({ down }: { down?: boolean }): JSX.Element => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth={2}><path d={down ? 'M6 9.5l6 6 6-6' : 'M6 14.5l6-6 6 6'} /></svg>;
/** Works that go on from one another. */
export const Layers = (): JSX.Element => <I size={18}><path d="M12 4l8 4.3-8 4.3-8-4.3z" /><path d="M4.5 12.3L12 16.3l7.5-4M4.500 16L12 20l7.5-4" /></I>;
export const Lounge = (): JSX.Element => <I><path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3" /><path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H7v-2a2 2 0 0 0-4 0zM5 18v2M19 18v2" /></I>;
export const Bell = (): JSX.Element => <I><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10.3 20a2 2 0 0 0 3.4 0" /></I>;
export const Chev = (): JSX.Element => <I size={16}><path d="M6 9.5l6 6 6-6" /></I>;
export const Many = (): JSX.Element => <I size={18}><circle cx="9" cy="8.5" r="3" /><path d="M3.5 19c.3-3.2 2.5-5 5.5-5s5.2 1.8 5.5 5M15.5 5.7a3 3 0 0 1 0 5.5M17.2 14.3c2 .7 3.1 2.3 3.3 4.7" /></I>;
export const ByLink = (): JSX.Element => <I size={18}><path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" /></I>;
export const One = (): JSX.Element => <I size={18}><rect x="6" y="11" width="12" height="8.5" rx="2" /><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11" /></I>;
export const Bin = (): JSX.Element => <I size={22}><path d="M5 7h14M9.5 7V5.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7M7 7l.8 11.3a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7" /></I>;
export const Bookmark = ({ on }: { on?: boolean }): JSX.Element => <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'currentColor' : 'none'}><path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.5a1 1 0 0 1 1-1z" /></svg>;
/** All of a line on one screen, and closer to it again. */
export const Whole = (): JSX.Element => <I size={24}><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></I>;
export const Closer = (): JSX.Element => <I size={24}><circle cx="12" cy="12" r="8" strokeDasharray="2.5 3.2" /><circle cx="12" cy="12" r="2" fill="currentColor" /></I>;
export const Step = ({ back }: { back?: boolean }): JSX.Element => <I size={24}><path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></I>;
export const Doc = (): JSX.Element => <I size={20}><path d="M7 3.5h6.5L18 8v11.500a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z" /><path d="M13.500 3.500V8H18" /></I>;
/** What the line opens the work with. */
export const Key = (): JSX.Element => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15.5" r="4" /><path d="M11 12.5L19.5 4M16 7.5l2.5 2.5" /></svg>;
