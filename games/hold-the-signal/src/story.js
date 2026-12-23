/** What a run remembers: who is gone, what was chosen, what was picked between chapters. */
export const NAMED = ['ban', 'doha', 'sera'];
const fresh = () => ({ ch: 1, lost: {}, choice: '', up: [], kills: 0, tags: [], ships: 0 });
export const story = fresh();
const KEEP = Object.keys(fresh());
/** back to the start of a run, or to what was kept */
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
    const s = JSON.parse(localStorage.hts || '{}');
    return s && s.lost ? s : null;
  } catch {
    return null;
  }
}
export function writeStory(ch) {
  story.ch = ch;
  const s = snapshot();
  try {
    localStorage.hts = JSON.stringify(s);
  } catch {}
  // tiffin keeps it between visits; a visitor who is not signed in is answered no, or not at all
  window.tiffin?.action?.(s)?.catch?.(() => {});
}
/** the run tiffin kept from an earlier visit: on tiffin a page's own storage lasts one visit */
export async function recallStory() {
  try {
    const { mine } = await window.tiffin.load();
    if (mine?.lost && !readStory()) localStorage.hts = JSON.stringify(mine);
  } catch {}
}
export const alive = (id) => !story.lost[id];
/** home: the last ship flew, and there is someone left to take home */
export const goodEnd = () => story.choice === 'guard' && NAMED.some(alive);
// ranks come with what a run has put down; each is worth a little more shield
const STEPS = [0, 180, 420, 760, 1200];
export const rank = () => STEPS.filter((n) => story.kills >= n).length - 1;
export const RANK = [
  ['강하병', 'Trooper'],
  ['상급 강하병', 'Senior trooper'],
  ['조장', 'Section lead'],
  ['분대장', 'Squad lead'],
  ['선봉장', 'Vanguard'],
];
// between chapters: three on the table, one taken
export const PERKS = {
  pierce: { ch: [2], name: ['관통탄', 'Piercing'], d: 'M6 18h18M20 13l6 5-6 5M12 11v14M17 13v10' },
  blast: { ch: [2, 3], name: ['폭발탄', 'Blast rounds'], d: 'M18 8v5M18 23v5M8 18h5M23 18h5M11 11l3.500 3.500M21.500 21.500L25 25M25 11l-3.500 3.500M14.500 21.500L11 25' },
  drum: { ch: [2], name: ['60발 탄창', '60 rounds'], d: 'M13 9h10v18H13zM13 14h10M13 18h10M13 22h10' },
  needle: { ch: [3, 2], name: ['긴 주사', 'Longer needle'], d: 'M10 26l4-4M13 19l4 4 7-7-4-4zM22 14l3-3M23 9l4 4' },
  foam: { ch: [3], name: ['도하의 여분 거품', "Doha's spare foam"], d: 'M18 8c4 5.500 6 8.500 6 11.500a6 6 0 0 1-12 0C12 16.500 14 13.500 18 8z' },
  plate: { ch: [3], name: ['방어막 +50', 'Shield +50'], d: 'M18 8l8 3v7c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-7z' },
};
export const offered = (ch) => Object.keys(PERKS).filter((k) => PERKS[k].ch.includes(ch) && !story.up.includes(k)).slice(0, 3);
