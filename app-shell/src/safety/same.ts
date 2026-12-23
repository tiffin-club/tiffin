/*
 * Equal in time that does not depend on where the two first differ (security audit 12-23): both strings are walked to
 * the end, and unequal lengths come out unequal. A `!==` on a digest (an upload's key, a test key, a page's link) can
 * tell through its timing how much of a guess was right.
 */
export function same(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
