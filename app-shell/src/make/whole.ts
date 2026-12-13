/*
 * What a model's answer must be to be a page at all: one whole html document with two faces and its own time. The
 * leaf the maker, the fixer's edits and the gate read, so none of them restates it.
 */
export const MAX_PAGE = 600_000;

/** The page in a model's answer: the document whole, with two faces and its own time, or null. */
export function pageIn(answer: string): string | null {
  return pageFaults(answer).length ? null : wholeIn(answer);
}

const wholeIn = (answer: string): string | null => {
  const start = answer.search(/<!doctype html|<html[\s>]/i), end = answer.toLowerCase().lastIndexOf('</html>');
  return start < 0 || end < start ? null : answer.slice(start, end + 7);
};

/**
 * What an answer lacks to be a page, each as the builder can fix it (staging 2026-12-11: "not one whole html document"
 * told it nothing, twice). A face's classes are taken in either order: "face front" or "front face".
 */
export function pageFaults(answer: string): string[] {
  const html = wholeIn(answer);
  if (!html) return ['the answer is one whole html document, from <!doctype html> to </html>'];
  const face = (side: string): boolean => [...html.matchAll(/class=["']([^"']*)["']/gi)].some((m) => { const c = m[1]!.split(/\s+/); return c.includes('face') && c.includes(side); }) || new RegExp(`class=["'][^"']*\\bface\\b[^"']*\\b${side}\\b`, 'i').test(html);
  return [
    ...(html.length > MAX_PAGE ? [`the page is under ${MAX_PAGE} characters`] : []),
    ...(face('front') ? [] : ['the page has <section class="face front">']),
    ...(face('back') ? [] : ['the page has <section class="face back">']),
    ...(/tiffinTime/.test(html) ? [] : ['the page calls window.tiffinTime(t, d) every frame']),
  ];
}
