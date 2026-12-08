import type { JSX } from 'react';

/* One set: 1.7 stroke, round joins, sized by the caller. Ported from Campsite's icons. */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Heart = ({ on, size = 28 }: { on?: boolean; size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P} fill={on ? 'var(--heart)' : 'none'} stroke={on ? 'var(--heart)' : 'currentColor'}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>;
export const Share = ({ size = 26 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><path d="M12 15V4m0 0-4 4m4-4 4 4M5 13v6h14v-6" /></svg>;
export const More = (): JSX.Element =>
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>;
export const Person = (): JSX.Element =>
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...P}><circle cx="12" cy="9" r="3.6" /><path d="M5 20c1.4-3.4 4-5 7-5s5.6 1.6 7 5" /></svg>;
export const Back = (): JSX.Element =>
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth={2}><path d="M15 5l-7 7 7 7" /></svg>;
export const Up = (): JSX.Element =>
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth={2.2}><path d="M12 19V5m0 0-6 6m6-6 6 6" /></svg>;
/** The agent: the canopy from tiffin's mark. */
export const Canopy = ({ size = 22 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13.5C4.6 8.6 8 6 12 6s7.4 2.6 9 7.5c-2.2-1-4.4-1.2-6.2-.6-.9-.9-1.8-1.3-2.8-1.3s-1.9.4-2.8 1.3C7.4 12.3 5.2 12.5 3 13.5z" fill="currentColor" /><path d="M12 12.2V19a1.6 1.6 0 0 1-3.2 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
export const GoogleG = (): JSX.Element =>
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3.1c1.8-1.7 2.7-4.1 2.7-7z" fill="#4285F4" /><path d="M12 21.5c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-1.9.9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.5A9.5 9.5 0 0 0 12 21.5z" fill="#34A853" /><path d="M6.7 13.8a5.7 5.7 0 0 1 0-3.6V7.7H3.5a9.5 9.5 0 0 0 0 8.6z" fill="#FBBC05" /><path d="M12 6.3c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9.5 9.5 0 0 0 3.5 7.7l3.2 2.5C7.4 8 9.5 6.3 12 6.3z" fill="#EA4335" /></svg>;
