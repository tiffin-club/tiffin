import { contactKinds } from './contacts.js';
import { healthIn } from './health.js';
import { DATA_FILES, walk } from './private.js';

/*
 * Whether a work may go to the Lounge by itself (src/page/byitself.ts, owner 2026-12-26): what in it may be somebody's own. Rules
 * over its words, its data and the names of its files, in Korean and English; no model and no network. It refuses nothing and
 * takes nothing out. It only leaves the choice to the person, so it is made to hold back too much rather than too little: what
 * it cannot tell (a picture nobody is credited for, a recording, a document) it says it saw. Only the kind is ever said, never
 * the words. It is not a check for harm: that is hygiene.ts, purpose.ts and the report.
 */
export const KINDS = {
  contact: 'a phone number or an address to write to', address: 'where somebody lives or stays', name: 'somebody\'s name',
  family: 'family or somebody close', health: 'somebody\'s health', money: 'somebody\'s money', company: 'a company\'s own matters',
  picture: 'a picture or a recording with no source', own: 'a person\'s own words or days',
} as const;
export type Kind = keyof typeof KINDS;

export interface Work { title?: string; html: string; data?: unknown; files: readonly { name: string; bytes?: Uint8Array }[]; /** Whose the pictures and sounds are, and what it was made after, as its upload said. */ credit?: string | null }

/** A quoted string on one line, from where it opens; the gap before a `/` that opens a pattern and does not divide; that pattern. */
const QUOTED = /"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'/y, OPENS = /(?:^|[(,=:[!&|?{};+\-*%~^<>]|\b(?:return|typeof|case|in|of|do|else|void|yield|await))\s*$/, PATTERN = /\/(?:[^/\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[a-z]*/y;
/**
 * The strings written in code, as a page that draws its words with a script says them, and its notes. Read from the start, so that what
 * lies between two strings is never taken for one: in a script packed on one line that was most of its code. A template is one string,
 * with a gap where a value goes, and the strings inside that value are read too.
 */
export function strings(js: string, gap = ' '): { said: { s: string; at: number }[]; notes: string[] } {
  const said: { s: string; at: number }[] = [], notes: string[] = [], open: { s: string; at: number; depth: number }[] = [];
  const stop = /["'`/{}]/g, rest = /`|\$\{|\\[\s\S]/g;
  let i = 0;
  /** On through a template, to its end or to the next value in it. */
  const template = (): void => {
    const t = open.at(-1)!;
    for (;;) {
      rest.lastIndex = i;
      const m = rest.exec(js);
      if (!m) { open.pop(); i = js.length; return; }
      t.s += js.slice(i, m.index); i = m.index + m[0].length;
      if (m[0] === '`') { open.pop(); said.push({ s: t.s, at: t.at }); return; }
      if (m[0] === '${') { t.s += gap; t.depth = 0; return; }
      t.s += m[0];
    }
  };
  for (;;) {
    stop.lastIndex = i;
    const m = stop.exec(js);
    if (!m) break;
    const c = m[0], at = m.index;
    i = at + 1;
    if (c === '`') { open.push({ s: '', at, depth: 0 }); template(); }
    else if (c === '{') { const t = open.at(-1); if (t) t.depth++; }
    else if (c === '}') { const t = open.at(-1); if (t && t.depth-- === 0) template(); }
    else if (c === '/') {
      const next = js[i];
      if (next === '/' || next === '*') {
        const end = next === '/' ? js.indexOf('\n', i) : js.indexOf('*/', i + 1), to = end < 0 ? js.length : next === '/' ? end : end + 2;
        notes.push(js.slice(at, to)); i = to;
      } else if (OPENS.test(js.slice(Math.max(0, at - 12), at))) { PATTERN.lastIndex = at; const r = PATTERN.exec(js); if (r) i = at + r[0].length; }
    } else { QUOTED.lastIndex = at; const q = QUOTED.exec(js); if (q) { i = at + q[0].length; said.push({ s: q[0].slice(1, -1), at }); } }
  }
  return { said, notes };
}
/** Code kept in a string (a shader, or a script cut at a quote): nobody reads it on the page. One with words of its own in Korean, or with markup, is read. */
const CODE = /\bgl_[A-Z]\w+|\bvoid\s+main\s*\(|\b(?:uniform|varying|attribute)\s+\w+\s+\w+\s*;|#include\s*<|\bvec[234]\s*\(|\bfunction\s*\w*\s*\(|\bthis\.\w+\s*=|[!=]==|>>>/;
const isCode = (s: string): boolean => CODE.test(s) && !/[가-힣]|<\/?[a-z]\w*[\s>]/i.test(s);
const KEY = /([\p{L}_][\p{L}\p{N}_]{0,30})["']?\s*:\s*$/u;
const unescaped = (s: string): string => s.replace(/\\u([0-9a-f]{4})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
const plain = (s: string): string => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/&[a-z]+;/g, ' ');
const markup = (html: string): string => plain(html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '\n')
  .replace(/<[^>]*?\b(?:alt|title|placeholder|aria-label|content|value)\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi, (_, a?: string, b?: string) => `\n${a ?? b ?? ''}\n`)
  .replace(/<\/?(?:b|strong|em|i|span|a|small|mark|u)\b[^>]*>/gi, '').replace(/<[^>]+>/g, '\n'));
/** A note in the code of a page is copied with it. A library's own are left: they name its authors. */
const LICENCE = /copyright|\(c\)|©|licen[cs]e|@\w+|https?:|\bMIT\b/i;
/**
 * A list the code calls samples, and where it ends: lines to try the app by, in nobody's voice. A list by any other name is read as
 * anybody's. Where a page that takes words has samples said as `I`, it is made for whoever opens it, and so is what else its code says as `I`.
 */
const SAMPLES = /\b(?:const|let|var)\s+\w*(?:preset|sample|example|demo)\w*\s*=\s*[[{]/gi, TAKES = /<(?:textarea|input)\b|SpeechRecognition|getUserMedia/i, SAID_AS_I = /\b(?:I|[Mm]y)\b|(?<![가-힣])(?:내가|나는|제가|저는|내|제)(?![가-힣])/, SAMPLES_END = /[\]}]\s*(?:;|$|,\s*[\w$]+\s*=)/;
/** Whether what stands there in the code is in such a list. */
function samplesIn(js: string): (at: number) => boolean {
  const samples = [...js.matchAll(SAMPLES)].map((m) => { const n = js.slice(m.index).search(SAMPLES_END); return [m.index, n < 0 ? m.index : m.index + n] as const; });
  return (at) => samples.some(([from, to]) => at > from && at < to);
}
function code(js: string, aside: Set<string>, takes: boolean): string {
  const { said, notes } = strings(js), out: string[] = js.length > 60_000 ? [] : notes.filter((c) => !LICENCE.test(c));
  const sample = samplesIn(js), forAnybody = takes && said.some((x) => sample(x.at) && SAID_AS_I.test(x.s));
  for (const { s: raw, at } of said) {
    if (raw.length < 2 || raw.length > 4000) continue;
    const s = unescaped(raw), key = KEY.exec(js.slice(Math.max(0, at - 40), at))?.[1];
    // A class, a colour or a file, and not a number to call.
    if (/^[a-z0-9_\-./#:%,()]+$/.test(s) && !/\d{3}[-. ]?\d{4}/.test(s) && !key) continue;
    if (isCode(s)) continue;
    if (forAnybody || sample(at)) for (const line of s.split('\n')) aside.add(line.trim());
    out.push((key ? `${key}: ` : '') + (/<\w/.test(s) ? markup(s) : s));
  }
  return out.join('\n');
}
const JSON_TYPE = /type\s*=\s*["']?application\/(?:ld\+)?json/i;

/** A picture, a sound or a typeface kept in the page as letters: none of it is a word. */
const KEPT = /[A-Za-z0-9+/=]{80,}/g;
/** What an empty field says of itself, and what a button says: it speaks to whoever presses it, `My list`. */
const HINT = /\bplaceholder\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const BUTTON = /<button\b[^>]*>([\s\S]{1,400}?)<\/button>/gi;

/** What a row written in code holds: its names, and the numbers and words set down beside them. */
const ROW = /\{[^{}]{3,600}\}/g, PAIR = /([\p{L}_][\p{L}\p{N}_]*)["']?\s*:\s*(?:(-?\d+(?:\.\d+)?)(?![\w.])|"([^"\n]*)"|'([^'\n]*)'|\[([-\d.,\s]+)\])/gu;
function rows(js: string): Record<string, unknown>[] {
  const sample = samplesIn(js);
  return [...js.matchAll(ROW)].filter((m) => !sample(m.index)).map((m) => Object.fromEntries([...m[0].matchAll(PAIR)].map(([, k, n, a, b, l]) => [k!, n !== undefined ? Number(n) : l !== undefined ? l.split(',').map(Number) : a ?? b])));
}
/** So many real values written in the code are a log; one or two are how it starts. */
const LOGGED = 3;
/** Whether somebody's health is kept in it: in its data, in its files, in the page or in its code (health.ts). */
function healthKept(w: Work): boolean {
  if (healthIn(w.data)) return true;
  const parsed = (t: string): unknown => { try { return JSON.parse(t) as unknown; } catch { return null; } }, js: string[] = [];
  for (const m of w.html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) if (!JSON_TYPE.test(m[1]!)) js.push(m[2]!); else if (healthIn(parsed(m[2]!))) return true;
  for (const f of w.files) if (f.bytes) {
    if (/\.(?:m?js|jsx|tsx?)$/i.test(f.name)) js.push(new TextDecoder().decode(f.bytes));
    else if (/\.json$/i.test(f.name) ? healthIn(parsed(new TextDecoder().decode(f.bytes))) : /\.(?:csv|tsv)$/i.test(f.name) && healthIn(new TextDecoder().decode(f.bytes))) return true;
  }
  return js.some((t) => healthIn(rows(t)) >= LOGGED);
}

/** Every word of a work a person could read, one thing to a line, a value of its data after its name. `aside` takes the lines that are said in nobody's voice. */
export function wordsOf(w: Work, aside = new Set<string>()): string {
  const out: string[] = [w.title ?? '', markup(w.html)], takes = TAKES.test(w.html);
  const said = (v: unknown): void => walk(v, (t, name) => { out.push(name ? `${name}: ${t}` : t); });
  for (const m of w.html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (JSON_TYPE.test(m[1]!)) { try { said(JSON.parse(m[2]!)); continue; } catch { /* read as code */ } }
    out.push(code(m[2]!, aside, takes));
  }
  if (w.data !== undefined && w.data !== null) said(w.data);
  // A library's licence is not a word of the work's.
  for (const f of w.files) if (f.bytes && !/(?:^|\/)(?:LICEN[CS]E|NOTICE|OFL)[^/]*$/i.test(f.name)) {
    if (/\.(?:m?js|jsx|tsx?)$/i.test(f.name)) out.push(code(new TextDecoder().decode(f.bytes), aside, takes));
    else if (/\.html?$/i.test(f.name)) out.push(markup(new TextDecoder().decode(f.bytes)));
    else if (/\.json$/i.test(f.name)) { try { said(JSON.parse(new TextDecoder().decode(f.bytes))); } catch { out.push(new TextDecoder().decode(f.bytes)); } }
    else if (DATA_FILES.test(f.name) || /\.(?:vtt|srt|ics|vcf)$/i.test(f.name)) out.push(new TextDecoder().decode(f.bytes));
  }
  for (const m of w.html.matchAll(BUTTON)) aside.add(markup(m[1]!).trim());
  for (const m of w.html.matchAll(HINT)) aside.add(plain(m[1] ?? m[2] ?? '').trim());
  return out.join('\n').replace(KEPT, ' ');
}

const any = (...of: (RegExp | ((t: string) => boolean))[]) => (t: string): boolean => of.some((r) => (typeof r === 'function' ? r(t) : r.test(t)));
/** Mine, ours: whose it is, in front of what it is. */
const MY = "(?:\\b(?:my|our|mine(?!\\s*:))\\b|(?<![가-힣])(?:내|나의|제|저희|우리|저의)(?=\\s))";
const mine = (what: string): RegExp => new RegExp(`${MY}[^\\n.!?]{0,24}?(?:${what})`, 'i');
const KIN = 'mom|mum|mother|dad|father|parents?|wife|husband|partner|fianc[ée]e?|girlfriend|boyfriend|sons?|daughters?|kids?|child(?:ren)?|baby|toddler|sisters?|brothers?|siblings?|grand(?:ma|pa|mother|father|parents|kids|son|daughter)|nephews?|nieces?|aunt|uncle|cousins?|family|in-laws|엄마|아빠|어머니|아버지|부모님|아내|와이프|남편|신랑|신부|여자친구|남자친구|여친|남친|딸|아들|아이|애들|아기|애기|동생|언니|오빠|누나|(?<![가-힣])형|할머니|할아버지|이모|고모|삼촌|조카|가족|부부|(?<![가-힣])집';
/** Said of somebody close, with no word of whose. A story has them too, and waits with the rest: it cannot be told from one about a real child. */
const CLOSE = /(?<![가-힣])(?:엄마|아빠|어머니|아버지|할머니|할아버지|큰?오빠|언니|누나|올케|형수|형부|매형|제부|이모|고모|삼촌|조카|남편|아내|와이프|시부모|부모님)(?![가-힣]{3})|\b(?:[Mm]om|[Dd]ad|[Mm]ommy|[Dd]addy)\b|\b(?:custody|mediator|divorce lawyer|step(?:mom|dad|son|daughter)|adopted)\b|시어머니|시아버지|시댁|친정|장모|장인\s?어른|외할머니|외할아버지|큰애|큰아이|작은애|둘째(?:가|는|랑|도|\s?(?:아이|애))|막내(?:가|는|랑|도)|애들\s?(?:아빠|엄마)|분유|기저귀|이유식|태어난\s?지|\b(?:Nana|Grandma|Grandpa|Granny|Gran|Auntie|Mommy|Daddy|Mum|Uncle [A-Z]\w+|Aunt [A-Z]\w+)\b|\b(?:his|her|their) (?:mom|dad|mum|wife|husband|kids|sister|brother|ex)\b|\bfuneral\b|\bbridesmaids?\b|\bHappy \d+(?:st|nd|rd|th)\b/;
/** A family name and a given one, with what a colleague is called after them. */
const SURNAME = '[김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용]';
/** Words that only look like a name and a rank. */
const NOT_RANKED = '(?!하부장|위원장|유형별)';
const RANK = '(?:팀장|대리|과장|부장|차장|사원|대표|이사|상무|전무|실장|본부장|매니저|책임|선임|주임|인턴|원장|간사|총무)';
/** Called politely by a word that is no name. */
const NOT_NAMED = '(?!선생|회장|고객|부모|손|회원|사용자|하나|하느|임금|스|주인|형|누|아드|따|사장|교수|의사|간호사|기사|작가|독자|여러|이웃|어르|장군|공주|왕자|도련|아가|신령|별|달|해|햇|각|스승|담임|감독|시장|대통령|플레이어|관람객|방문자|참가자|개발자|이모|고모)';
/** What stands before a person in a list or a form. */
const LABEL = '(?:이름|성명|성함|참석자|참석|담당자|담당|신청자|작성자|발신|수신|보호자|하객|룸메이트|학생|환자|예약자|받는\\s?사람|보내는\\s?사람|owner|assignee|assigned\\s?to|attendees?|guests?|invitees?|roommates?|housemates?|students?|patients?|clients?|contact|contact\\s?person|organi[sz]er|host(?:ed)?\\s?by|prepared\\s?by|prepared\\s?for|from|to|who|person|member|members|teammates?|full\\s?name|first\\s?name)';
const GIVEN = 'James|John|Mike|Michael|David|Dave|Chris|Dan|Daniel|Matt|Mark|Paul|Kevin|Brian|Steve|Tom|Tim|Jeff|Ryan|Eric|Jake|Josh|Ben|Sam|Alex|Nick|Tyler|Adam|Luke|Noah|Liam|Ethan|Mason|Lucas|Leo|Max|Jack|Henry|Oliver|Owen|Theo|Mary|Jen|Jennifer|Jessica|Sarah|Emily|Emma|Olivia|Ava|Mia|Sophia|Sophie|Grace|Chloe|Lily|Zoe|Hannah|Anna|Kate|Katie|Laura|Lisa|Megan|Rachel|Amy|Nina|Maya|Priya|Ravi|Raj|Wei|Maria|Carlos|Diego|Sofia|Elena|Marcus|Dana|Tara|Becca|Claire|Ellie|Nora|Ruby|Owen|Callum|Imogen|Bethany|Wes|Noor|Josie|Amara|Lucia|Tilly|Rob|Irene|Desmond|Hana|Talia|Valerie|Ruth|Colm|Maureen|Declan|Aoife|Sinead|Kieran|Ingrid|Peter|Felix|Jamal|Shreya|Marisol|Bea|Tomasz|Andrew|Anthony|Joe|Joseph|Robert|Bob|Bill|William|Will|Richard|Rick|Charlie|Charles|George|Frank|Greg|Scott|Sean|Shawn|Justin|Brandon|Jordan|Aaron|Nathan|Zach|Kyle|Evan|Ian|Simon|Martin|Oscar|Hugo|Arthur|Harry|Freddie|Toby|Isaac|Caleb|Elijah|Logan|Aiden|Jayden|Omar|Ali|Ahmed|Hassan|Yusuf|Ibrahim|Arjun|Rohan|Sanjay|Anil|Vikram|Ken|Kenji|Hiro|Yuki|Haruto|Mei|Ling|Chen|Juan|Jose|Luis|Miguel|Pedro|Pablo|Mateo|Andre|Pierre|Louis|Hans|Lars|Sven|Olga|Ivan|Natasha|Anya|Katya|Linda|Susan|Sue|Karen|Nancy|Betty|Helen|Sandra|Donna|Carol|Diane|Julie|Joyce|Judy|Janet|Alice|Rose|Rosa|Eva|Eve|Ella|Isla|Freya|Poppy|Daisy|Evie|Molly|Lucy|Lauren|Rebecca|Samantha|Sam|Nicole|Michelle|Stephanie|Ashley|Amanda|Melissa|Heather|Tiffany|Vanessa|Natalie|Victoria|Vicky|Charlotte|Amelia|Harper|Evelyn|Abigail|Abby|Madison|Aria|Layla|Leila|Fatima|Aisha|Zara|Yasmin|Ines|Camila|Valentina|Gabriela|Lena|Greta|Astrid|Ingrid|Fiona|Moira|Sheila|Bridget|Tess|Beth|Liz|Elizabeth|Margaret|Maggie|Peggy|Patty|Pat|Penny|Wendy|Holly|Hazel|Iris|Ivy|Jade|Jin|Minji|Jisoo|Yuna|Hana|Sora|Kai';
const GIVEN_KO = '민지|지은|서연|민준|지훈|현우|수진|지영|은지|유진|지민|하은|서준|도윤|예준|시우|주원|하준|지호|준서|건우|우진|선우|연우|서윤|지우|서현|민서|하윤|윤서|지유|채원|수아|지아|다은|예은|수빈|소율|예린|지안|소윤|민재|현준|준혁|승현|성민|동현|태현|영수|철수|영희|미영|정훈|상우|혜진|나연|다현|유나|태민|준호|은영|경희|미경|성호|재민';

const SURELY = new RegExp(`^(?:[김박최]|.(?:${GIVEN_KO})$)`), TYPEFACES = /\b(?:Mono|Sans|Serif|Condensed|Display)\b/;
/** Somebody named after what stands before a person in a list or a form. */
const LABELLED = new RegExp(`(?:^|\\n|[,(\\s])${LABEL}\\s*[:：]\\s*(?:${SURNAME}[가-힣]{1,3}(?![가-힣])|(?:${GIVEN})\\b|[A-Z][a-z]+ [A-Z][a-z]+)`, 'i');
/** Painters whose works pages are made of: named, they are what a page is about, and nobody's own. The last name alone is read so too, but for those that many people have. */
const PAINTERS = 'Paul Signac|Claude Monet|Paul Cézanne|Paul Cezanne|Georges Seurat|Camille Pissarro|Alfred Sisley|Édouard Manet|Edouard Manet|Edgar Degas|Berthe Morisot|Mary Cassatt|Pierre Bonnard|Paul Gauguin|Vincent van Gogh|Vincent Van Gogh|Auguste Renoir|Henri Matisse|Pablo Picasso|Georges Braque|Gustav Klimt|Egon Schiele|Edvard Munch|Wassily Kandinsky|Paul Klee|Piet Mondrian|Kazimir Malevich|Marc Chagall|Amedeo Modigliani|Joan Miró|Salvador Dalí|René Magritte|Frida Kahlo|Jackson Pollock|Mark Rothko|Andy Warhol|Alphonse Mucha|Katsushika Hokusai|Utagawa Hiroshige|Johannes Vermeer|Sandro Botticelli|Diego Velázquez|Francisco Goya|Albrecht Dürer|Pieter Bruegel|Hieronymus Bosch|Eugène Delacroix|Gustave Courbet|Leonardo da Vinci';
const PAINTERS_WHOLE = 'Edward Hopper|William Turner|John Constable|Winslow Homer|John Singer Sargent|Caspar David Friedrich|Henri Rousseau|Georgia O[\'’]Keeffe';
const PAINTER = new RegExp(`(?<!\\p{L})(?:${PAINTERS}|${PAINTERS_WHOLE}|${PAINTERS.split('|').map((n) => n.slice(n.indexOf(' ') + 1)).join('|')})(?!\\p{L})`, 'gu');
/** A first name and a last one or more, in a credit; not the word that says what they did. */
const CREDITED = /(?<!\p{L})(?!(?:After|By|From|Via|The|Thanks|Photos?|Photographs?|Pictures?|Paintings?|Drawings?|Music|Score|Words|Art|Played|Inspired|Based|Original)\b)\p{Lu}\p{L}+(?:[ -]\p{Lu}\p{L}+){1,3}/gu;
/** Said of a credit that names what anybody can find: its licence, where it is kept, or what the work was made after. */
const FOUND = /public domain|\bCC(?:0|[ -]BY)\b|licen[cs]e|\bvia\b|https?:|©|\b(?:museum|archive|library|commons)\b|\b(?:after|inspired by|based on)\b/i;
/** Whose names a credit makes public. Three or more with nothing to find them by are a list of people, such as a class. */
const publicIn = (credit: string): string[] => credit.split(/[.;\n]\s*/).flatMap((s) => { const names = s.match(CREDITED) ?? []; return names.length < 3 || FOUND.test(s) ? names : []; });
/** Whether somebody's name is in it, the painters' and the credited aside. Where a list or a form names somebody credited, it names them as anybody. */
const named = (t: string, credit: string | null | undefined): boolean => {
  const of = t.replace(PAINTER, '·'), names = publicIn(credit ?? '');
  return LABELLED.test(of) || RULES.name(names.length ? of.replace(new RegExp(`(?<!\\p{L})(?:${names.join('|')})(?!\\p{L})`, 'gu'), '·') : of);
};

/** What a log of somebody's health is called. The name is no health: it is one's once something is written in it. */
const KO_LOG = '(?:복용|투약|수면|혈압|혈당|체중|몸무게|증상|생리|기분|통증|재활|운동|금주|금연|단주)', EN_LOG = '(?:medications?|meds?|pills?|sleep|mood|symptoms?|period|cycle|weight|migraine|headache|pain|blood pressure|glucose|blood sugar|heart rate|insulin)';
const LOG = new RegExp(`${KO_LOG}\\s?(?:기록|일지|일기|다이어리|체크|시간)|\\b${EN_LOG}\\s(?:log|diary|journal|tracker|schedule|record|chart|reminder)\\b`, 'gi');
const LOG_ALONE = new RegExp(`^(?:(?:my|your|our|the|a|daily|내|나의|우리)\\s+)?(?:${EN_LOG}|${KO_LOG})(?:\\s(?:log|diary|journal|tracker|schedule|record|chart|reminder)|\\s?(?:기록|일지|일기|다이어리|체크|시간))?$`, 'i');
/** Something written in one: a reading, or a day and what it was like. Not what is aimed at, nor the hours along an axis. */
const READING = /(?<![\d.a-z])(?=[\d.]*[1-9])\d{1,3}(?:\.\d+)?\s?(?:h|hrs?|hours?|kg|lbs?|bpm|mm ?hg|mg(?:\/dl)?|시간|키로|킬로)(?![a-z\d가-힣])|\b(?:[89]\d|1\d\d|2[0-3]\d)\s?\/\s?(?:[4-9]\d|1[0-3]\d)\b/i, AIMED = /\b(?:goals?|aim|targets?|recommend\w*|ideal|normal|at least|up to|e\.g|adults?|average|need)\b|목표|권장|정상|이상|최대|평균|예:/i;
const ON_A_DAY = /^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*|\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}|\d{1,2}월 ?\d{1,2}일|[월화수목금토일]요일)[ ,:–-]+\S+ \S+/;
function written(lines: readonly string[], data: unknown): boolean {
  const at = lines.filter((l) => !AIMED.test(l)), bare = at.flatMap((l) => { const m = /^(\d{1,2})\s?(?:h|hours?|시간)$/.exec(l.trim()); return m ? [Number(m[1])] : []; });
  return at.some((l) => ON_A_DAY.test(l.trim()) || (READING.test(l) && !/^\d{1,2}\s?(?:h|hours?|시간)$/.test(l.trim())))
    || (bare.length > 2 && bare.some((n, i) => i > 1 && n - bare[i - 1]! !== bare[1]! - bare[0]!)) || entries(data);
}
/** Whether a list of what was written has something in it. */
const entries = (v: unknown, name = ''): boolean => Array.isArray(v) ? /^(?:entries|logs?|records?|history|nights|days|readings|기록|내역|)$/i.test(name) && v.some((x) => typeof x === 'number' ? x !== 0 : typeof x === 'object' && x !== null && Object.values(x).some((y) => y !== null && y !== '' && y !== 0 && y !== false && !(Array.isArray(y) && !y.length)))
  : typeof v === 'object' && v !== null && Object.entries(v).some(([k, x]) => entries(x, k));

const RULES: Record<Exclude<Kind, 'contact' | 'picture' | 'address'>, (t: string) => boolean> = {
  name: any(
    new RegExp(`(?<![가-힣])${NOT_NAMED}[가-힣]{2,4}\\s?(?:님|(?<!날|글|솜|마음|맘|말|불|홀|꽃|볍|아저|아가)씨)(?=[\\s,.!?의이가은는을를께에과와도]|$)`, 'm'),
    new RegExp(`(?<![가-힣\\d])${NOT_RANKED}(?:${SURNAME}[가-힣]{2}\\s?|${SURNAME}\\s?)${RANK}(?:님)?(?![가-힣]{2})`),
    new RegExp(`(?<![가-힣])(?:${GIVEN_KO})(?:이|아|야|랑|이랑|이가|이는|이의|한테|에게|이한테)?(?=[\\s,.!?:~♥]|$)`, 'm'),
    /\bmy name is\b|\bI['’]m [A-Z][a-z]+\b(?! (?:going|not|a|an|the)\b)|\bI am [A-Z][a-z]+ [A-Z][a-z]+/,
    /제 이름은|저는\s?[가-힣]{2,4}\s?(?:입니다|이에요|예요|라고)/,
    new RegExp(`\\b(?:Dear|Hi|Hey|Hello|To|Love|Thanks|Congrats|Congratulations|For),? (?:${GIVEN})\\b`),
    new RegExp(`\\b(?:${GIVEN})(?:['’]s)? (?:said|asked|told|wants|owes|paid|will|is bringing|birthday|turns|and I|& I|called|emailed|room|shift)\\b`),
    new RegExp(`\\b(?:Love|From|Yours|Tell|Ask|Text|Call|Thanks),? [A-Z][a-z]+(?:,| and | on |\\b(?= (?:on|at|if|about)\\b))`),
    /\b(?:Mrs|Mr|Ms|Miss|Coach|Pastor|Rev|Nurse|Prof)\.? [A-Z][a-z]+/,
    /\b(?:Ask|Tell|Ring|Call|Text(?! Scramble)|Email|Thank|Remind|Meet|With|From(?! \w+ (?:to [A-Z]|as ))|Invite) [A-Z][a-z]+\b(?! (?:Of|The|And)\b)(?=[ ,.'’](?:[a-z]|$))/m,
    // A list of particular people: who does what, and when.
    /당번|순번|자리\s?(?:뽑기|배치)|반\s?배정|조\s?(?:편성|짜기)|명단|\d학년\s?\d반|우리\s?반|동아리|동호회|교회|성당|구역\s?모임|조모임|\broster\b|\brota\b|\b(?:chores?|duty|shift|snacks?|dish(?:es)?|pick-?up|carpool|on-?call)\s+rotation\b|\brotation (?:schedule|list|sheet)\b|\bsign-?up sheet\b|\bauditions?\b|\bcarpool\b|\bpotluck\b|\bcongregation\b|\bbook club\b|\bteam ?mates?\b/i,
    (t) => new Set([...t.matchAll(new RegExp(`\\b(?:${GIVEN})\\b`, 'g'))].map((m) => m[0])).size >= 3,
    // Five words of three letters are a list of words too, `전망대`: one of them is surely a name.
    (t) => { const of = [...new Set([...t.matchAll(new RegExp(`(?<=^|\\n|: )${SURNAME}[가-힣]{2}(?=$|\\n)`, 'g'))].map((m) => m[0]))]; return of.length >= 5 && of.some((n) => SURELY.test(n)); },
    // Names set out as names: a table of them, or a list with commas.
    (t) => /이름|명단|참석|출석|담당|멤버|조원|팀원/.test(t) && (t.match(new RegExp(`^(?:[^\\n:]{1,12}: )?${SURNAME}[가-힣]{2}$`, 'gm')) ?? []).length >= 3,
    (t) => [...t.matchAll(/(?:[A-Z][a-zà-ÿ]+(?: [A-Z][a-zà-ÿ]+(?:-[A-Z][a-z]+)?)?(?: \(\d+\))?, ){2,}(?:and |& )?[A-Z][a-zà-ÿ]+ [A-Z][a-zà-ÿ]+/g)].some((m) => !TYPEFACES.test(m[0]) && m[0].split(', ').filter((n) => / [A-Z]/.test(n)).length > 1),
    /\bguest list\b|\bseating (?:plan|chart)\b|\bRSVP\b|\bcurriculum vitae\b|\br(?:ésum[ée]|esumé)\b|이력서|자기소개서|경력\s?사항|명함|\bbusiness card\b|\bhire me\b|\broommates?\b|룸메/i,
    // The word alone is a button of a game.
    (t) => /\bresume\b/i.test(t) && /\bexperience\b/i.test(t) && /\beducation\b/i.test(t)),
  family: any(
    CLOSE, mine(KIN), /(?:엄마|아빠|여보|자기야|할머니|할아버지|어머니|아버지)\s?(?:께|에게|한테|사랑|고마|생신|칠순|환갑|팔순|보고|야|,|!|♥)/,
    /생일\s?(?:을\s?)?(?:진심으로\s?)?축하|생신|돌잔치|첫\s?돌|백일\s?(?:잔치|상)|청첩장|결혼(?:합니다|해요|식에)|저희\s?(?:두|둘)\s?사람|신랑|집안일|알림장|등원|하원|육아\s?(?:일기|기록)|수유/,
    /사랑하는\s|사랑해|보고\s?싶(?:어|다|네|은)|\bI (?:love|miss) you\b|\bmiss you\b|\bmy love\b|\bsweetheart\b/i,
    /\bhappy (?:\d+\w* )?(?:birthday|anniversary)\b|\bbaby shower\b|\bsave the date\b|\b(?:getting|we got|just) married\b|\bjoin us (?:for|as|to)\b|\byou(?:['’]re| are) invited\b|\bbride\b|\bgroom\b|\bbachelorette\b|\bchores?\b|\bdaycare\b|\bbabysit/i,
    // Sleep is anybody's: a child's stands beside the child.
    /\b(?:bab(?:y|ies)|toddlers?|newborn|infants?|kids?|child(?:ren)?|twins|she|he)\b[^\n]{0,60}\b(?:naps?|bedtime)\b|\b(?:naps?|bedtime)\b[^\n]{0,60}\b(?:bab(?:y|ies)|toddlers?|newborn|infants?|kids?|child(?:ren)?|twins|she|he)\b/i),
  health: any(
    mine('혈압|체중|몸무게|혈당|수면|약(?:을|은|이|\\s)|증상|생리|임신|진단|검사\\s?결과|수술|병원|통증|우울|불안|blood pressure|weight|blood sugar|glucose|sleep|meds?\\b|medications?|symptoms?|period\\b|pregnan|diagnos|therap|anxiety|depress|surgery|recovery|migraines?|allerg|pain\\b|doctor'),
    /(?:금주|금연|단주)\s?\d+\s?일/, new RegExp(`${KO_LOG}\\s?\\d+\\s?일`),
    /\b(?:slept|took|taking|takes)\b[^\n]{0,24}\d+(?:\.\d+)?\s?(?:h|hrs?|hours?|mg)\b|^(?:blood pressure|(?:resting )?heart rate|pulse|glucose|blood sugar)\s?[:–-]\s?\d{2}/im,
    /진단\s?(?:받|을 받)|처방\s?(?:받|전)|항암|투석|재활\s?치료|상담\s?(?:기록|일지|선생)|정신과|한의원|내과|통원|입원|퇴원|혈액\s?검사|건강\s?검진|피\s?검사|진료|복약|약\s?(?:바꾼|바꿨|먹|챙)|갑상선|어지러|울렁|(?:혈압|당뇨|혈전|파킨슨|변비|감기|두통|수면|위장|진통)\s?약|(?:반|한|두|세)\s?알(?=씩|을?\s?(?:먹|삼))|약[^\n]{0,20}(?:반|한|두|세)\s?알|외래|손\s?떨림/,
    /\b(?:diagnosed|prescri(?:bed|ption)|chemo|dialysis|physio|sober|sobriety|relapse|refill|co-?pay|my doctor|the dose|stims|two-week wait|IVF|scan on|my (?:scan|results|surgery|symptoms)|medical bill)\b|\bDr\.? [A-Z][a-z]+\b(?! [A-Z][a-z])|(?<!light-)\bdays? (?:sober|clean|without|since)\b/i,
    /\d\s?(?:mg|㎎|정|알|캡슐|tablets?|pills?|capsules?)\b[^\n]{0,40}(?:아침|점심|저녁|식후|취침|자기 전|morning|noon|evening|night|bedtime|daily|\bAM\b|\bPM\b)|(?:아침|점심|저녁|식후|취침|자기 전|morning|evening|bedtime)[^\n]{0,40}\d\s?(?:mg|㎎|정|알|캡슐|tablets?|pills?)/i),
  money: any(
    mine('월급|연봉|급여|통장|예산|가계부|지출|대출|빚|저축|적금|주식|자산|보험료|salary|paycheck|budget|spending|expenses?|loans?|debt|savings?|rent\\b|mortgage|portfolio|net worth|bills?\\b|income|raise\\b'),
    /가계부|통장|(?<!수주\s?)잔고|계좌|입금|송금|월세|전세금|보증금|관리비|생활비|용돈|정산(?=\s?(?:금|서|표|내역|해|했|완료))|(?:회비|비용|모임|여행|우리)[^\n]{0,10}정산|미수금|미납|연체|축의금|곗돈|실수령|비상금|적금/,
    /\b(?:household|family|monthly|wedding|personal) (?:budget|expenses|spending)\b|\bnet worth\b|\b(?:bank|account|checking|savings) (?:balance|number|account)\b|\bowes?\b|\bIOU\b|\binvoices?\b|\bpaid back\b|\boverdue\b|\brent split\b|\bsplit (?:the )?rent\b|\bVenmo\b|\bZelle\b|\btake-home\b|\bemergency fund\b|갚(?:는|아|기|을|았)|빌린\s?돈|\bowe(?:s|d)?\b|\bpay(?:ing)? (?:him|her|them|back)\b|\bstudent loans?\b|\bstore card\b|\bcar loan\b|\bcredit card (?:debt|balance)\b|\bdebt (?:snowball|free|payoff)\b|\bpaid off\b|집주인|연봉\s?협상|만기/i),
  company: any(
    /대외비|사내|내부\s?(?:용|자료|공유|검토|보고|문서)|(?<![가-힣])기밀|외부\s?(?:공유|유출)\s?금지|\bconfidential\b|\binternal(?:\s|-)(?:only|use|roadmap|doc|memo|draft|review|dashboard|tool)|\bdo not (?:share|distribute|forward)\b|\bnot for distribution\b|\bunder NDA\b|\bpre-?release\b|\bunannounced\b|\bembargo/i,
    mine('매출|고객사|고객|실적|팀|로드맵|회사|분기|제안|거래처|신제품|출시|revenue|customers?|clients?|pipeline|roadmap|sprint|team|quarter|OKRs?|churn|launch|deck|boss|manager|company|office|investors?|runway|headcount'),
    /회의록|미팅\s?(?:노트|메모)|안건|액션\s?아이템|제안서|견적|순이익|시급|알바|발주|공급처|주간\s?보고|업무\s?(?:보고|분장|일지)|영업\s?(?:현황|실적)|거래처|고객사|인수인계|인사\s?평가|채용\s?현황|투자\s?유치|납품|당사|자사(?!주)|\d분기\s?(?:매출|실적|목표|계획)/,
    /\bmeeting (?:notes|minutes)\b|\baction items?\b|\bstand-?up\b(?! (?:hood|collar|comed))|\bretrospective\b|\b1:1s\b|\b1:1 (?:with|meeting|notes|agenda)\b|1:1\s?(?:면담|미팅)|\bstatement of work\b|\bprepared for\b|\bproposal (?:for|to)\b|\bsales (?:pipeline|dashboard|team)\b|\bQ[1-4] (?:targets?|goals?|plan|roadmap|forecast|review|launch|revenue)\b|\bhand-?off (?:to|from|with|doc|notes?|meeting)\b|\bon-?call\b|\bMRR\b|\bARR\b|\bpost-?mortem\b|\bheadcount\b|\b(?:months?|weeks?) of runway\b|\bterm sheet\b|\bperformance review\b|코드명|대리점|경쟁사|출시\s?일정|미공개|대외비|\blayoffs?\b|\broles (?:are|will be) (?:affected|cut)\b|\ball-hands\b|\btalking points\b|\bproposal\b|\bcost price\b|\bwholesale\b|\bsuppliers?\b|\bpayroll\b|\bprofit margins?\b|\bretro\b|\bthe client\b|\b(?:sales|my|our|the|team|hit|annual|quarterly) quotas?\b|\bre-?org\b|\brenewals?\b|\bforecast call\b|\bgross margin\b|\bprocurement\b|\blegal (?:has|needs|cleared|signs?)\b|\bthe agency\b|\bon signature\b|\b\w+['’]s (?:boss|manager)\b/i,
    // One word of a trade explains it; two are somebody's sums.
    (t) => new Set(t.match(/원가|마진|단가|매입(?!해)|수주(?!잔고)/g)).size > 1),
  own: (t) => {
    if (/일기(?!예보)|\bdiary\b|\bdear diary\b|\bjournal entry\b|\btoday I\b|버킷\s?리스트|\bbucket list\b|비밀번호|\bpassword\s?[:：]|(?:\bwi-?fi\b|와이파이)\s?(?:[:：]|name|network|password|code|이름|비번|비밀)/i.test(t)) return true;
    // Days with no year, or the clock, set down one after another: somebody's log or plan. Each stands first in its line, or alone in
    // it: in the middle of one it tells when something is.
    const first = (re: string): string[] => [...new Set([...t.matchAll(new RegExp(`(?<=^|\\n)[ \\t]*(?:[\\p{L}_]{1,20}: )?[(\\[]?(${re})`, 'gu'))].map((m) => m[1]!))];
    const days = first('(?:1[0-2]|0?[1-9])/(?:3[01]|[12]\\d|0?[1-9])(?![\\d/])|\\d{1,2}월\\s?\\d{1,2}일|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? \\d{1,2}(?: [A-Z][a-z]{2})?\\b');
    // One of so many, 1/8, 2/8 and 3/8, is no day.
    const over = days.map((d) => d.split('/')[1]);
    if (days.filter((d, i) => !d.includes('/') || over.filter((n) => n === over[i]).length < 3).length >= 3) return true;
    // Full hours with nothing said of them are an axis, and no plan.
    if (first('(?!00:)(?:[01]?\\d|2[0-3]):[0-5]\\d(?![\\d:])(?!(?<=:00)\\s*(?:\\n|$))').length >= 4) return true;
    // Said by somebody of their own things more than once: no way to tell whose, so it is theirs to say. Not what is quoted, or a
    // shop's own menu. A name that says it stands in the page twice, and is enough.
    const told = t.replace(/“[^”\n]{0,400}”/g, ' ');
    const en = [...told.matchAll(/(?<![-\w])(?:I['’](?:m|ve|d|ll)|I [a-z]+|[Mm]y|[Ww]e['’](?:re|ve|ll|d)|[Ww]e (?:went|had|met|are|were|need|want|found|just|didn['’]t)|[Oo]ur)\b(?! (?:menu|teas?|coffees?|story|services|prices?|price list|studio|collections?|solar|sun|galaxy|planet|species|ancestors|universe|world|Earth|own Milky))/g)].length;
    const ko = [...told.matchAll(/(?<![가-힣])(?:내가|나는|나의|제가|저는|저의|저희|(?<!(?:사업|기간|지역|시간|범위|시장|업종|부문|TOP ?\d*|\d+[가-힣%]*) )내|우리(?!나라|\s?(?:은하|몸|나라|말|태양계|눈|뇌|조상|인류|행성|사회|역사)))(?=\s|[^가-힣]|는|가|의|집)/g)].length;
    return en >= 2 || ko >= 2;
  },
};

const STREET = /(?<!\d)\d{1,5}[A-Z]?\s+(?:[NSEW]\.?\s+)?[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Ct|Court|Way|Pl|Place|Terrace|Close)\b/g;
/** A road or a village with its number, written as an address is: after its district, with a branch or a second number, or as a lot. */
const STREET_KO = /[가-힣]{1,6}(?:로|길) ?\d{1,4}(?:번길|길)(?: ?\d{1,3})?(?:-\d{1,3})?(?![\d가-힣%])|[가-힣]{1,6}(?:로|길) ?\d{1,4}-\d{1,3}(?![\d가-힣%])|[가-힣]{2,6}(?:로|길) ?\d{1,4},? \d{1,4}[층호](?![선차기])|[가-힣]{1,5}(?:시|군|구|읍|면|동) [가-힣]{1,6}(?:로|길) ?\d{1,4}(?![\d가-힣%])|[가-힣]{1,5}(?:동|읍|면|리) (?:\d{1,4}-\d{1,3}(?:번지)?|\d{1,4}번지)(?![\d%])/g;
/** The same with nothing around it, `새창로 14`, reads as a count too, `투영도로 3`: an address where somebody is asked over, or lives. */
const ROAD_KO = /[가-힣]{2,6}(?:로|길) ?\d{1,4}(?![\d가-힣%])/, OVER = /주소|오세요|오시|와\s?주세요|이사|사는\s?곳|(?:우리|저희|내|제|친구|부모님)\s?집|집들이|만나(?:요|자)/;
const HOME = any(/\d{1,4}\s?동\s?\d{2,4}\s?호|[가-힣]+(?:아파트|빌라|오피스텔|원룸)\s?\d|\b(?:Apt|Apartment|Unit|Suite)\.?\s?#?\d+[A-Z]?\b/i,
  /열쇠|현관문|집이?\s?비(?:어|워|는)|\d+단지|빌라|아파트\s?\d|(?<!(?:공지|제|통권|고시|공고|훈령|법률|특허|호외)\s?)(?<!\d)\d{3,4}호(?![선차기])|\bspare key\b|\bkeys? (?:is|are) (?:under|in|with|behind)\b|\bnobody is home\b|\bour (?:drive|street|building|front door)\b|집\s?주소|집\s?(?:현관|에서\s?출발)|현관\s?(?:비밀번호|비번)|공동\s?현관|오시는\s?길|찾아오시는|숙소|체크(?:인|아웃)(?=[^\n]{0,8}\d)|예약\s?번호|\b(?:home address|door code|gate code|lockbox|key code|check-?in(?=[^\n]{0,12}\d)|confirmation (?:number|code|#)|booking (?:ref|reference|number|code)|our (?:house|place|apartment|flat|airbnb|hotel)|my (?:house|place|apartment|flat|address|street)|pick me up|flight [A-Z]{2}\s?\d{2,4}|flat \d+|check out by|leave it (?:at|by|behind|with)|delivery person|Hotel [A-Z]\w+)\b|집\s?앞|나동|택배|배달\s?기사/i);
/** One address is somebody's until it is said whose; a list of them is a list of places. */
const placed = (t: string): boolean => { const n = new Set([...t.matchAll(STREET), ...t.matchAll(STREET_KO)].map((m) => m[0])).size; return HOME(t) || (n > 0 && n < 4) || (n === 0 && ROAD_KO.test(t) && OVER.test(t)) || WALK.test(t) && SPOT.test(t); };
/** A point to within a few steps, in a work about where somebody goes. */
const SPOT = /(?<![\d.])-?(?:[1-8]\d\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}|\d\.\d{4,}\s*,\s*-?1?\d\d\.\d{4,})|\b(?:lat|lng|lon|latitude|longitude)"?\s*:\s*-?\d{1,3}\.\d{4,}/i, WALK = /산책|러닝|달리기|조깅|출근|퇴근|등교|통학|집|\b(?:walk|run|jog|commute|home|route|school)\b/i;

const MEDIA = /\.(?:jpe?g|png|webp|avif|heic|heif|gif|bmp|tiff?|mp4|mov|m4v|webm|mp3|m4a|wav|ogg|oga|opus|aac|flac|pdf|docx?|xlsx?|pptx?|hwpx?)$/i;
/** Named as a phone, a camera or a chat names what it saved. */
const TAKEN = /(?:^|\/)(?:IMG|DSC[FN]?|PXL|MVIMG|VID|WP|GOPR|DJI|P\d{7}|KakaoTalk|Screenshot|Screen[ _-]?Shot|스크린샷|WhatsApp|Photo|사진|Snapchat|WIN_|Webcam|Recording|녹음|Voice)[ _\-\d(]/i;
const DOCUMENT = /\.(?:pdf|docx?|xlsx?|pptx?|hwpx?)$/i;

/** The field a value of its data is said after. */
const NAMED_AS = /^[\p{L}_][\p{L}\p{N}_]{0,30}: /u;
/** What in a work may be somebody's own, by kind, in the order of KINDS; nothing where nothing was seen. */
export function personalIn(w: Work): Kind[] {
  const aside = new Set<string>(), t = wordsOf(w, aside), seen = new Set<Kind>();
  const told = t.split('\n').filter((l) => !aside.has(l.replace(NAMED_AS, '').trim())).join('\n');
  if (contactKinds(t).length) seen.add('contact');
  // A point in its data is a number, and no word of it.
  if (placed(t) || (w.data != null && WALK.test(t) && SPOT.test(JSON.stringify(w.data)))) seen.add('address');
  // An empty log is called what it is for: its name is read once something is written in it.
  LOG.lastIndex = 0;
  const log = LOG.test(t), full = log && written(told.split('\n').flatMap((l) => [l, l.replace(NAMED_AS, '')]), w.data), unnamed = (x: string): string => x.split('\n').filter((l) => !LOG_ALONE.test(l.replace(NAMED_AS, '').trim())).join('\n');
  const read: Partial<Record<string, string>> = full ? { own: told } : { own: unnamed(told).replace(LOG, ' '), health: unnamed(t) };
  if (full || healthKept(w)) seen.add('health');
  for (const [k, is] of Object.entries(RULES)) if (k === 'name' ? named(t, w.credit) : is(read[k] ?? t)) seen.add(k as Kind);
  // A picture made for its card and shown nowhere in the page is of the work, and none that is in it.
  const shown = (name: string): boolean => w.html.includes(name) || w.files.some((f) => /\.(?:m?js|css|json)$/i.test(f.name) && f.bytes && new TextDecoder().decode(f.bytes).includes(name));
  const media = w.files.filter((f) => MEDIA.test(f.name) && (!/^cover\.\w+$/i.test(f.name) || shown(f.name)));
  if (media.some((f) => TAKEN.test(f.name) || DOCUMENT.test(f.name)) || (media.length && !w.credit?.trim())) seen.add('picture');
  return (Object.keys(KINDS) as Kind[]).filter((k) => seen.has(k));
}
