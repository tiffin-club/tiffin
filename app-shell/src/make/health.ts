/*
 * Whether what a work keeps is somebody's health, told by its fields: one whose name means health, with a real value in it. What the work
 * is called has no say. An empty field, a goal, a limit, the name of a field and what is said of a species or a country are nobody's.
 * It is made to hold back too much rather than too little (personal.ts). Rules over names and values, in English and Korean; no model.
 */

/** A field's name as words: `restingHeartRate`, `heart_rate`. */
const words = (key: string): string => key.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_\-./\s]+/g, ' ').trim().toLowerCase();

/** Measured of a body: a number under it is somebody's. */
const MEASURED = /\b(?:blood (?:pressure|sugar|glucose|oxygen)|systolic|diastolic|heart ?rates?|resting (?:hr|pulse)|(?:avg|average|max|min|mean) hr|rhr|hrv|sp ?o ?2|oxygen saturation|glucose|(?:hb ?)?a ?1 ?c|bmi|body (?:fat|weight|temp(?:erature)?)|sleep(?! (?:ms|mode|timer|after|delay|app)\b)|slept|asleep|insulin|dos(?:e|age) (?:mg|mcg|ml|iu)|cycle day|(?:pain|symptom) (?:level|score|severity))\b|혈압|수축기|이완기|심박|맥박|혈당|당화\s?혈색소|체중|몸무게|체지방|체온|산소\s?포화도|(?<!해)수면|인슐린|복용량/;
/** What somebody takes: its name is enough. */
const TAKEN = /\b(?:medications?|medicines?|meds?|pills?)\b|약\s?이름|^약$|복용\s?(?:약|중)|투약|영양제/;
/** Of a body too, and of much else: read only of a day, or beside what is surely health. */
const MAYBE = /^(?:(?:my|body|current) )?(?:weight|pulse|hr|bp|cholesterol|pain|anxiety|stress|headaches?|migraines?|nausea|fatigue)(?: (?:kg|lbs?|bpm))?$|\b(?:symptoms?|diagnos[ie]s|allerg(?:y|ies)|prescriptions?)\b|통증|스트레스|컨디션|처방|진단|증상/;
/** How somebody felt: a log of it is of several days. */
const FELT = /^(?:mood|feeling)s?(?: \w+)?$|기분/;
const DOSE = /\bdos(?:e|age)\b|용량/, UNITS = /\d\s?(?:mg|mcg|µg|㎎|ml|iu|units?|tablets?|pills?|capsules?|정|알|캡슐)(?![a-z])/i;
/** Asked, aimed at or drawn with: not what was measured. */
const SETTING = /\b(?:goals?|targets?|units?|labels?|steps?|defaults?|colou?rs?|thresholds?|limits?|ranges?|normal|enabled|show|icons?|titles?|desc(?:ription)?|options?|hints?|placeholders?|tips?|facts?|questions?|index|order|min|max)\b|목표|권장|단위|최소|최대/;
const SETTINGS = /^(?:goals?|targets?|settings?|config|schema|fields?|labels?|units?|ranges?|limits?|defaults?|thresholds?|options?|placeholders?|strings|i18n|reference|목표|설정)$/;
const DAY = /\b(?:dates?|days?|datetime|timestamp|nights?|logged(?: at)?|recorded(?: at)?)\b|날짜|일자|일시|요일/, IS_DAY = /^(?:\d{4}-\d\d-\d\d.*|\d{1,2}[/.]\d{1,2}[/.]\d{2,4}|\d{1,2}월 ?\d{1,2}일|(?:mon|tue(?:s)?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?|[월화수목금토일]요일)$/i;
/** A day two numbers tell, `1/3`: so only where it names what stands under it, for it is a share anywhere else. */
const DAY_KEY = (k: string): boolean => IS_DAY.test(k) || /^\d{1,2}\/\d{1,2}$/.test(k);
const WHO = /^(?:sex|gender|patient|dob|성별|환자)$/;
const NAMES = /^(?:name|label|metric|measure(?:ment)?|type|kind|title|key|id|category|항목|이름|제목|지표|종류)$/, VALUES = /^(?:values?|v|y|amount|readings?|data|points|today|last|latest|current|avg|average|hours|minutes|result|score|entries|값|수치|기록|결과|평균|오늘)$/;
/** After a field's name, where it is said as a title: `Heart rate (bpm)`, `혈압 기록`. */
const NAMED = /^(?:(?:my|our|avg|average|resting|daily|last night|내|나의) )*(.+?)(?: ?\(.*\))?(?: (?:hours?|minutes?|log|diary|journal|tracker|record|today|bpm|mmhg|kg|lbs?|기록|일지|일기|시간|수치|추이))*$/;
/** Rows that each tell of another species, country or thing. */
const SORT = /^(?:species|animal|country|nation|region|state|city|continent|age group|cohort|population|occupation|profession|food|product|model|zone|동물|나라|국가|지역|연령대|직업)$/;
/** The field's own name said back, or what is asked in it. */
const ASKS = /^(?:(?:add|new|your|my|select|enter|choose|other|an?|the|none|unknown|n\/?a)\b\s*)*(?:(?:medications?|medicines?|meds?|pills?|symptoms?|diagnos[ie]s|prescriptions?|allerg(?:y|ies)|moods?|rx|supplements?)\b\s*)*(?:name|taken|type|list|log)?$|\?$|^(?:약|약\s?이름|증상|진단|처방|기분|없음|추가)$/i;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const sum = (n: number[]): number => n.reduce((a, b) => a + b, 0);
/** A number that was measured: not nothing, and in words it is said at once, `6h 40m`, `142/91`. */
function measured(v: unknown): number {
  if (typeof v === 'number') return Number(Number.isFinite(v) && v !== 0);
  if (typeof v === 'string') return Number(v.length < 40 && /^[^\d?]{0,12}(?=[\d.:]*[1-9])\d/.test(v) && !/^\s*(?:e\.?g|ex\b|예\))/i.test(v));
  if (Array.isArray(v)) return sum(v.map(measured));
  return isObj(v) ? sum(Object.entries(v).map(([k, x]) => (SETTING.test(words(k)) ? 0 : measured(x)))) : 0;
}
/** Something said: a medicine by its name, a symptom. */
function said(v: unknown): number {
  if (typeof v === 'string') return Number(v.length < 80 && /[\p{L}]{2}/u.test(v) && !ASKS.test(v.trim()));
  if (Array.isArray(v)) return sum(v.map(said));
  return isObj(v) ? sum(Object.entries(v).map(([k, x]) => (NAMES.test(words(k)) && !/^(?:id|key|type|kind)$/.test(words(k)) || TAKEN.test(words(k)) ? said(x) : 0))) : 0;
}
const filled = (v: unknown): boolean => v !== null && v !== undefined && v !== '' && v !== 0 && v !== false && !(Array.isArray(v) && !v.length);
const rowsOf = (head: readonly unknown[], rows: readonly unknown[]): Obj[] => rows.filter(Array.isArray).map((r) => Object.fromEntries(head.map((h, i) => [String(h), (r as unknown[])[i]])));
const isHealth = (name: string): boolean => MEASURED.test(name) || TAKEN.test(name);
/** A table written as text, its first line the names. */
function table(text: string): Obj[] {
  const [first = '', ...rest] = text.trim().split(/\r?\n/), by = /[\t;,]/.exec(first)?.[0]; if (!by || !rest.length) return [];
  const cells = (l: string): string[] => l.split(by).map((c) => c.trim().replace(/^"|"$/g, ''));
  return cells(first).some((h) => isHealth(words(h)) || MAYBE.test(words(h))) ? rowsOf(cells(first), rest.map(cells)) : [];
}

/** How many real values of somebody's health stand in `v`. `day`: it is of one; `row`: it is one of several. */
export function healthIn(v: unknown, day = false, row = false, depth = 0): number {
  if (depth > 40) return 0;
  if (typeof v === 'string') { const t = v.includes('\n') ? table(v) : []; return t.length ? healthIn(t, day, row, depth + 1) : 0; }
  if (Array.isArray(v)) {
    const [head, ...rest] = v as unknown[];
    if (Array.isArray(head) && rest.length && head.every((h) => typeof h === 'string') && head.some((h) => isHealth(words(h as string)) || MAYBE.test(words(h as string)))) return healthIn(rowsOf(head, rest), day, row, depth + 1);
    const rows = v.filter(isObj), sort = rows.length > 2 && Object.keys(rows[0]!).find((k) => SORT.test(words(k)));
    if (sort && new Set(rows.map((r) => r[sort])).size === rows.length && !rows.some((r) => Object.keys(r).some((k) => DAY.test(words(k))))) return 0;
    return sum(v.map((x) => healthIn(x, day, v.length > 1, depth + 1)));
  }
  if (!isObj(v)) return 0;
  const all = Object.entries(v).map(([k, x]) => [words(k), x, DAY_KEY(k)] as const), of = (is: RegExp): unknown => all.find(([k, x]) => is.test(k) && Array.isArray(x))?.[1];
  const head = of(/^(?:columns?|headers?|head|fields?|cols)$/), rows = of(/^(?:rows|data|values|body)$/);
  if (Array.isArray(head) && Array.isArray(rows) && rows.some(Array.isArray)) return healthIn(rowsOf(head.map((h) => (isObj(h) ? h.name ?? h.label ?? h.key : h)), rows), day, row, depth + 1);
  const dated = day || all.some(([k, x]) => (DAY.test(k) || WHO.test(k)) && filled(x) || typeof x === 'string' && IS_DAY.test(x));
  let sure = 0, maybe = 0;
  const reads = (name: string, x: unknown): number => {
    const own = sum(isObj(x) ? Object.entries(x).map(([k, y]) => (DAY_KEY(k) ? measured(y) + said(y) : 0)) : []);
    if (DOSE.test(name) && typeof x === 'string') return sure += Number(UNITS.test(x));
    if (MEASURED.test(name)) { const n = measured(x); sure += n; return n; }
    if (TAKEN.test(name)) { const n = said(x); sure += n; maybe += n ? 0 : measured(x) + Number(x === true); return n; }
    if (MAYBE.test(name)) { const n = measured(x) + said(x); if (own || /\d{2,3}\s?\/\s?\d{2,3}/.test(String(x))) sure += n; else maybe += n; return n; }
    if (FELT.test(name) && row) { const n = measured(x) + said(x); maybe += n; return n; }
    return 0;
  };
  for (const [k, x, on] of all) {
    if (SETTINGS.test(k) || (SETTING.test(k) && !(dated && /\b(?:min|max)\b/.test(k)))) continue;
    if (!reads(k, x) && typeof x === 'object') sure += healthIn(x, dated || on, row || on, depth + 1);
  }
  // One that names what it holds beside it: `{ label: 'Heart rate', value: 61 }`.
  for (const [k, x] of all) if (NAMES.test(k) && typeof x === 'string') {
    const name = NAMED.exec(words(x))?.[1]; if (!name) continue;
    const only = new RegExp(`^(?:${MEASURED.source}|${MAYBE.source})(?: \\w+)?$|^(?:${MEASURED.source})`), put = all.filter(([n]) => VALUES.test(n));
    if (only.test(name) && name.split(' ').length < 4) for (const [, y] of put) reads(name, y);
  }
  return sure ? sure + maybe : dated ? maybe : 0;
}
