/*
 * What the TV heard, turned into what the TV does. Scribe's words come back as spoken (Korean, English, or the two
 * mixed), so the command is read off the words it carries, never off an exact phrase; anything that names no command is
 * a search of the public Lounge the shelf holds. DOM-free, held by tests/tv-data.test.ts.
 */
import type { TvPage } from './tvData.js';

export type VoiceCommand =
  | { kind: 'next' } | { kind: 'prev' }
  | { kind: 'play' } | { kind: 'pause' } | { kind: 'again' }
  | { kind: 'shelf' } | { kind: 'exit' } | { kind: 'listen' }
  | { kind: 'search'; q: string };

/** The words as the matcher reads them: lower case, no spaces or punctuation (so "다음 채널!" is "다음채널"). */
export const plainWords = (raw: string): string => raw.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** The command a spoken line carries; a line that names none searches the Lounge for what was said. */
export function voiceCommandOf(raw: string): VoiceCommand {
  const t = plainWords(raw);
  const q = raw.trim();
  if (!t) return { kind: 'search', q: '' };
  // Leaving comes first: "그만 보고 꺼줘" carries "보고" and "꺼줘" both.
  if (/(꺼줘|꺼라|종료|끝내|나가줘|나갈래|exit|close|turnoff|shutdown)/.test(t)) return { kind: 'exit' };
  if (/(처음부터|다시틀|다시시작|처음으로|again|replay|restart)/.test(t)) return { kind: 'again' };
  // Channel moves before play: "다음 거 틀어줘" is a move, not a resume.
  if (/(다음|넥스트|next)/.test(t)) return { kind: 'next' };
  if (/(이전|앞에|앞거|뒤로가|뒤로|previous|prev|lastchannel)/.test(t)) return { kind: 'prev' };
  if (/(선반|채널목록|목록|리스트|shelf|list|guide)/.test(t)) return { kind: 'shelf' };
  if (/(일시정지|정지|멈춰|멈춰줘|스톱|세워|stop|pause)/.test(t)) return { kind: 'pause' };
  if (/(재생|계속|플레이|틀어|보여줘|play|resume)/.test(t)) return { kind: 'play' };
  if (/(말하기|마이크|mic|listen)/.test(t)) return { kind: 'listen' };
  // "… 검색해줘" / "… 찾아줘": the words left once the asking verb is taken out.
  const asked = t.replace(/(검색해줘|검색해|검색|찾아줘|찾아|틀어줘|틀어|열어줘|열어|보여줘|해줘)$/u, '');
  return { kind: 'search', q: q.replace(/(검색해줘|검색해|검색|찾아줘|찾아|틀어줘|틀어|열어줘|열어|보여줘)/gu, ' ').trim() || asked || q };
}

/** Every way the TV's talk about a page is written, as the matcher reads it: title, tiffin, maker. */
const hayOf = (p: TvPage): { title: string; rest: string } => ({ title: plainWords(p.title), rest: plainWords(`${p.tiffin} ${p.maker ?? ''}`) });

/**
 * The Lounge page a spoken search names: every word of the search found in a page's title, tiffin or maker, a title hit
 * weighing most; null where none holds them. Words of one letter are let go (Korean particles and the like).
 */
export function matchLounge(pages: readonly TvPage[], q: string): TvPage | null {
  const words = q.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/gu).filter((w) => w.length >= 2);
  if (!words.length) return null;
  let best: TvPage | null = null, top = 0;
  for (const p of pages) {
    const h = hayOf(p);
    let score = 0, hit = 0;
    for (const w of words) {
      if (h.title.includes(w)) { score += 3; hit++; }
      else if (h.rest.includes(w)) { score += 1; hit++; }
    }
    // A page that holds every word beats one that holds only the longest of them, however long the title is.
    if (hit === 0) continue;
    const total = score + hit * 4;
    if (total > top) { top = total; best = p; }
  }
  return best;
}

/** Why the TV could not hear, and what it tells the person: never silent, never a pretend mic. */
export type VoiceMissReason = 'noserver' | 'signin' | 'nomic' | 'mic' | 'spent' | 'down';

export const voiceMissSaid = (why: VoiceMissReason): string => {
  switch (why) {
    case 'noserver': return '이 서버에는 말하기가 켜져 있지 않아요 · 페어링된 폰 마이크로 말해 주세요';
    case 'signin': return 'TV가 로그인돼 있지 않아요 · tiffin에 로그인하거나 페어링된 폰 마이크로 말해 주세요';
    case 'nomic': return 'TV 마이크 권한/미지원 — 페어링된 폰 마이크로 말해 주세요';
    case 'mic': return 'TV 마이크 권한/미지원 — 페어링된 폰 마이크로 말해 주세요';
    case 'spent': return '오늘의 말하기 시간을 다 썼어요 · 내일 다시 말할 수 있어요';
    default: return '말하기 서버에 닿지 못했어요 · 잠시 후 다시, 또는 페어링된 폰 마이크로 말해 주세요';
  }
};
