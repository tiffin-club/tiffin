import { useEffect, useState } from 'react';
import { postureOf } from './posture.js';

/** A home-screen app (iPhone "Add to Home Screen"), not a page in Safari. */
export const standalone = (): boolean =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;

/**
 * The home-screen app's height on iPhone, carried over from Campsite (useViewport.ts there, owner 11-25..11-28, measured):
 * iOS draws a home-screen app to the bottom of the screen but reports it one status bar short (innerHeight 812 on an
 * 874 pt screen) and cuts everything position:fixed at that reported height, leaving an empty band under the app.
 * So when the page is drawn under the status bar (safe top > 0) in a window as wide as the screen, the shell is laid
 * out in the page at the screen's height (data-shell="screen", --screen-h; styles.css) instead of fixed. A window
 * below the status bar (safe top 0), a narrower window (iPad split view) or a keyboard keeps the shell on the window.
 * The viewport tag is rewritten when the layout comes up short, which makes WebKit measure again.
 */
export function useViewportHeal(): void {
  useEffect(() => {
    if (!standalone()) return;
    const meta = document.querySelector('meta[name="viewport"]');
    const root = document.documentElement;
    const probe = document.createElement('div');
    probe.className = 'vp-probe';
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    const screenH = (): number => (innerHeight >= innerWidth ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height));
    const screenW = (): number => (innerHeight >= innerWidth ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height));
    const fit = (): void => {
      const full = screenH(), gap = full - innerHeight;
      const wide = Math.abs(innerWidth - screenW()) <= 1;
      if (probe.offsetHeight > 0 && wide && gap >= 0 && gap < 160) { root.dataset.shell = 'screen'; root.style.setProperty('--screen-h', full + 'px'); }
      else { delete root.dataset.shell; root.style.removeProperty('--screen-h'); }
    };
    const typing = (): boolean => document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
    // The page is taller than iOS reports: it never stays scrolled (a focused field can nudge it).
    const unscroll = (): void => { if (root.dataset.shell === 'screen' && window.scrollY && !typing()) window.scrollTo(0, 0); };
    const onFocusOut = (): void => { setTimeout(unscroll, 50); };
    const heal = (): void => {
      fit();
      if (window.scrollY) window.scrollTo(0, 0);
      if (!meta || screenH() - innerHeight <= 90) return;
      const content = meta.getAttribute('content') ?? '';
      meta.setAttribute('content', content + ', maximum-scale=1');
      requestAnimationFrame(() => meta.setAttribute('content', content));
    };
    const onVisible = (): void => { if (document.visibilityState === 'visible') setTimeout(heal, 60); };
    let t = 0;
    // The shell follows the window in the same frame (a keyboard must not leave it at the screen's height); only the heal waits.
    const onResize = (): void => { fit(); clearTimeout(t); t = window.setTimeout(heal, 120); };
    heal();
    // iOS can settle the window's size after the first frame without a resize event.
    const late = [300, 1200].map((ms) => window.setTimeout(fit, ms));
    addEventListener('scroll', unscroll, { passive: true });
    document.addEventListener('focusout', onFocusOut);
    addEventListener('pageshow', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    addEventListener('orientationchange', onResize);
    addEventListener('resize', onResize);
    return () => {
      removeEventListener('scroll', unscroll); document.removeEventListener('focusout', onFocusOut);
      removeEventListener('pageshow', onVisible); document.removeEventListener('visibilitychange', onVisible);
      removeEventListener('orientationchange', onResize); removeEventListener('resize', onResize);
      clearTimeout(t); late.forEach(clearTimeout); probe.remove();
    };
  }, []);
}

/** Puts the window's posture on <html> (`data-posture`, `--panel`) for styles.css, keeps it as the window changes, and returns the panel's width (0: the talk is the curtain). */
export function usePosture(): number {
  const [panel, setPanel] = useState(() => postureOf(innerWidth, innerHeight).panel);
  useEffect(() => {
    const root = document.documentElement;
    const set = (): void => {
      const p = postureOf(innerWidth, innerHeight);
      root.dataset.posture = p.posture;
      root.style.setProperty('--panel', p.panel + 'px');
      setPanel(p.panel);
    };
    set();
    addEventListener('resize', set);
    addEventListener('orientationchange', set);
    return () => {
      removeEventListener('resize', set); removeEventListener('orientationchange', set);
      delete root.dataset.posture; root.style.removeProperty('--panel');
    };
  }, []);
  return panel;
}
