/*
 * When a web page has settled enough to be read (server.mjs settle). Its words must have stayed the same for 0.75 s.
 * A page filled in by scripts (scores, tables) also waits until its network has been quiet for 0.5 s; an article read
 * for its words does not (settle: 'words'): a news site's advertisements keep its network busy past any cap
 * (12-09, 40 live articles: 31 waited out the 5 s cap, their words the same as at 0.75 s).
 */
export function webSettled({ now, quietSince, sameSince, size, words }) {
  return size > 0 && now - sameSince >= 750 && (words || now - quietSince >= 500);
}

/** What a page that never finished opening still waited on, the longest first, at most three, without their queries. */
export function waitedOn(pending, now) {
  const by = [...pending].sort((a, b) => a.t - b.t).slice(0, 3).map((p) => `${p.url.replace(/^https?:\/\//, '').replace(/[?#].*$/, '').slice(0, 90)} ${((now - p.t) / 1000).toFixed(1)} s`);
  return by.length ? `waited on ${by.join(', ')}` : 'waited on no request: the page itself was busy';
}
