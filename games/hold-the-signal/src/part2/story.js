/** What a run remembers in Doha's part: who is gone, who was brought back, what was picked between chapters. */
export const NAMED = ['rin', 'ban', 'sera', 'sori'];
/** and those who carry no gun */
export const FOLK = ['bongim', 'deoksu', 'haru', 'ina'];
const fresh = () => ({ ch: 1, lost: {}, choice: '', up: [], kills: 0, saved: 0, tags: [], ships: 0 });
export const story = fresh();
const KEEP = Object.keys(fresh()), BOX = 'hts2';
export function setStory(from) {
  const f = fresh();
  for (const k of KEEP) story[k] = from && from[k] !== undefined ? from[k] : f[k];
  story.lost = { ...story.lost };
  story.up = [...story.up];
  story.tags = [...story.tags];
}
export const snapshot = () => JSON.parse(JSON.stringify(Object.fromEntries(KEEP.map((k) => [k, story[k]]))));
export function readStory() {
  try {
    const s = JSON.parse(localStorage[BOX] || '{}');
    return s && s.lost ? s : null;
  } catch {
    return null;
  }
}
export function writeStory(ch) {
  story.ch = ch;
  const s = snapshot();
  try {
    localStorage[BOX] = JSON.stringify(s);
  } catch {}
  window.tiffin?.action?.(s)?.catch?.(() => {});
}
/** on tiffin a page's own storage lasts one visit; tiffin keeps the run between them */
export async function recallStory() {
  try {
    const { mine } = await window.tiffin.load();
    if (mine?.lost && !readStory()) localStorage[BOX] = JSON.stringify(mine);
  } catch {}
}
export const alive = (id) => !story.lost[id];
export const goodEnd = () => story.choice === 'ship';
// a medic's rank is counted in people
const STEPS = [0, 6, 14, 24];
export const rank = () => STEPS.filter((n) => story.saved >= n).length - 1;
export const RANK = [
  ['위생병', 'Medic'],
  ['상급 위생병', 'Senior medic'],
  ['의무조장', 'Section medic'],
  ['의무대장', 'Chief medic'],
];
export const PERKS = {
  tank: { ch: [2], name: ['큰 통', 'Bigger tank'], d: 'M12 13h12v14H12zM15 13v-3h6v3M12 18h12M18 7v3' },
  grip: { ch: [2, 3], name: ['끌기 띠', 'Drag harness'], d: 'M9 25h9M14 21l9-9M23 12l-1 6M23 12l-6 1M24 25h3' },
  cold: { ch: [2], name: ['빠른 경화', 'Fast set'], d: 'M18 8v20M9.500 13l17 10M26.500 13l-17 10M15 10l3 3 3-3M15 26l3-3 3 3' },
  wide: { ch: [3], name: ['넓은 노즐', 'Wide nozzle'], d: 'M9 18h7M16 18l11-7M16 18l11 7M16 18h12' },
  calm: { ch: [3], name: ['긴 숨', 'Longer breath'], d: 'M8 18h5l2-6 4 12 3-8 1 2h5' },
  can: { ch: [3, 2], name: ['통 하나 더', 'Spare canister'], d: 'M10 14h7v12h-7zM19 14h7v12h-7zM12 14v-3h3v3M21 14v-3h3v3' },
};
export const offered = (ch) => Object.keys(PERKS).filter((k) => PERKS[k].ch.includes(ch) && !story.up.includes(k)).slice(0, 3);
