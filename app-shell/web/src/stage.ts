/** How far down the header reaches (CSS .header: the safe top, 4, and its 44), and a gap: where a page's content may start. */
export function headerBottom(): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:var(--safe-top)';
  document.body.appendChild(probe);
  const safe = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return Math.round(safe + 4 + 44 + 8);
}
