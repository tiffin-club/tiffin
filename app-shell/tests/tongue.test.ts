import { describe, expect, it } from 'vitest';
import { keysOf, spoken, textsIn, wordsIn, wordsInScript, MOST_LETTERS } from '../src/tongue/gather.js';
import { filled, keyOf, sameNumbers } from '../src/tongue/key.js';
import { calls, CALL_LETTERS, CALL_STRINGS, kept, NoAnswer, translate } from '../src/tongue/translate.js';
import { needs, speechOf, tongueOf, type Speech } from '../src/tongue/which.js';

/*
 * What a work says, and which of it is put into another tongue (src/tongue/). The strings are those of works in the Lounge.
 */
describe('a string\'s key', () => {
  it('is the same wherever the string is read, with each number a place', () => {
    expect(keyOf('  점수\n  1,200 점 ')).toEqual({ key: '점수 {0} 점', nums: ['1,200'] });
    expect(keyOf('4월 27일, 12:30')).toEqual({ key: '{0}월 {1}일, {2}', nums: ['4', '27', '12:30'] });
    expect(keyOf('해녀의\u00a0한 숨')!.key).toBe('해녀의 한 숨');
    expect(keyOf('가'.normalize('NFD'))!.key).toBe('가');
  });
  it('leaves a number that is part of a name', () => {
    for (const s of ['H2O', 'A4 용지', '3D 프린터', 'NODE_60']) expect(keyOf(s)!.nums, s).toEqual([]);
  });
  it('is none for what has no letters', () => {
    for (const s of ['', '  ', '12:30', '— · —', '2026.12.27', 'x'.repeat(1201)]) expect(keyOf(s), s.slice(0, 9)).toBeNull();
  });
  it('takes its numbers back, in whatever order the tongue has them', () => {
    expect(filled('{1} of {0}', ['12', '3'], 'en')).toBe('3 of 12');
    expect(sameNumbers('{0}개 중 {1}번째', '{1} of {0}')).toBe(true);
    expect(sameNumbers('{0}개', 'some')).toBe(false);
    expect(sameNumbers('{0}개', '{0} of {1}')).toBe(false);
  });
});

describe('a count with a word for its size', () => {
  const read = (s: string, to: Parameters<typeof filled>[2]): string => { const k = keyOf(s)!; return filled(k.key, k.nums, to); };
  it('is one number, whatever word it is written with', () => {
    expect(keyOf('약 100만 명')).toEqual({ key: '약 {0} 명', nums: ['100만'] });
    expect(keyOf('45만 5천 명, 2천5백만 원')).toEqual({ key: '{0} 명, {1} 원', nums: ['45만 5천', '2천5백만'] });
    expect(keyOf('매출 3조 2,000억 원')).toEqual({ key: '매출 {0} 원', nums: ['3조 2,000억'] });
    expect(keyOf('1億2000万人')).toEqual({ key: '{0}人', nums: ['1億2000万'] });
    expect(keyOf('About 1.2 million people')).toEqual({ key: 'About {0} people', nums: ['1.2 million'] });
  });
  it('is written as each tongue writes it, and stays the same count', () => {
    expect((['en', 'ja', 'zh-Hans', 'zh-Hant', 'es', 'ko'] as const).map((to) => read('100만', to))).toEqual(['1 million', '100万', '100万', '100萬', '1,000,000', '100만']);
    expect((['en', 'ja', 'es'] as const).map((to) => read('45만 5천', to))).toEqual(['455,000', '45.5万', '455,000']);
    expect((['en', 'zh-Hans', 'de'] as const).map((to) => read('1억 2,000만', to))).toEqual(['120 million', '1.2亿', '120,000,000']);
    expect((['ko', 'ja', 'zh-Hant', 'fr'] as const).map((to) => read('1.2 million people', to))).toEqual(['120만 people', '120万 people', '120萬 people', '1,200,000 people']);
    expect([read('2천5백만 원', 'en'), read('5천 명', 'en'), read('3조 2,000억 원', 'en'), read('1.2万亿元', 'ko')]).toEqual(['25 million 원', '5,000 명', '3.2 trillion 원', '1.2조元']);
    expect([read('0만 명', 'en'), read('123,456 명', 'en'), read('1억 2,345만 6,789명', 'ja'), read('3만 5000원', 'en'), read('1억 2,345만 명', 'ja')]).toEqual(['0 명', '123,456 명', '123,456,789명', '35,000원', '12,345万 명']);
  });
  it('is not made of a word that only begins like one', () => {
    for (const [s, nums] of [['₩39,900만 확인', ['39,900']], ['12,000만 남았다', ['12,000']], ['레벨 5만큼', ['5']], ['3조각', ['3']], ['3조 모임', ['3']], ['5千米', ['5']], ['2026 조회', ['2026']], ['3억 2026년', ['3억', '2026']], ['12:30만', ['12:30']], ['10 millionaires', ['10']]] as const) expect(keyOf(s)!.nums, s).toEqual(nums);
  });
});

describe('the words in a work\'s files', () => {
  it('are the text nodes a browser makes, and the labels', () => {
    expect(textsIn('<title>x</title><style>.a{}</style><h1>둥글게 <b>열둘</b></h1><!-- 메모 --><p>Tea &amp; Coffee&nbsp;bar</p><input placeholder="이름을 쓰세요"><img alt=\'달항아리\'><script>let a="안"</script>'))
      .toEqual(['둥글게 ', '열둘', 'Tea & Coffee bar', '이름을 쓰세요', '달항아리']);
  });
  it('are told from code in a script', () => {
    for (const s of ['다시 시작', 'Press and hold to breathe', 'Wedding cake', 'Start', 'the smith left this island owing me a ship']) expect(spoken(s), s).toBe(true);
    for (const s of ['use strict', 'flex-start', 'ArrowUp', 'rgba(0,0,0,.4)', 'ease-in-out', 'THREE.Material: missing', 'color', 'translate(-50%)', './a.js', 'void main(){ 가 }', 'E', 'sans serif']) expect(spoken(s), s).toBe(false);
  });
  it('are read in order, out of templates and markup too', () => {
    expect(wordsInScript('const a = "\\uC2DC\\uC791", n = 3; el.innerHTML = `<b>남은 숨</b><i>${n}초 남음</i>`; t = `총 ${n}개의 작품`; k = /"가짜"/; // "메모"'))
      .toEqual(['시작', '남은 숨', '0초 남음', '총 0개의 작품']);
  });
  it('are each a line where a string breaks into more, as a page sets it', () => {
    expect(wordsInScript('const a = { headline: "읽히는 문서 대신,\\n손끝으로 연주하는 오브제" }')).toEqual(['읽히는 문서 대신,', '손끝으로 연주하는 오브제']);
    expect(wordsIn({ html: '<body></body>', data: { a: '첫 줄\n\n둘째 줄' }, files: [] }).carried).toEqual(['첫 줄', '둘째 줄']);
  });
  it('come from its data and its own scripts, and not from a library', () => {
    const g = wordsIn({ html: '<html><head><title>t</title></head><body><p>봄</p><script type="application/json">{"a":["여름"]}</script><script src="a.js">"안"</script></body></html>', data: { items: [{ name: '가을', id: 'fall_01' }] },
      files: [{ name: 'app.js', text: 'say("겨울")' }, { name: 'lib/three.module.min.js', text: 'warn("Context Lost.")' }, { name: 'd.json', text: '{"x":"다시 봄"}' }] });
    expect(g).toEqual({ shown: ['봄'], carried: ['여름', '가을', '겨울', '다시 봄'] });
  });
  it('are kept once each, what is shown first, up to a limit', () => {
    expect(keysOf(['점수 10', '시작'], ['점수 20', '끝'])).toEqual({ keys: ['점수 {0}', '시작', '끝'], nums: { '점수 {0}': ['10'] } });
    // A template's place says nothing of what goes there; the work as it plays does.
    expect(keysOf(['0만 명'], ['30만 명']).nums).toEqual({ '{0} 명': ['30만'] });
    expect(keysOf(['0년 0월', '점수 0'], ['2027년 1월'])).toEqual({ keys: ['{0}년 {1}월', '점수 {0}'], nums: { '{0}년 {1}월': ['2027', '1'] } });
    expect(keysOf(Array.from({ length: 60 }, (_, i) => String.fromCodePoint(0xac00 + i).repeat(1000))).keys.join('').length).toBeLessThanOrEqual(MOST_LETTERS);
  });
});

describe('which strings a tongue needs', () => {
  const ko: Speech = { main: 'ko', latin: 'en' }, en: Speech = { main: 'en', latin: 'en' };
  it('is told by what most of the work is in, whatever its html says', () => {
    expect(speechOf(['점수', '다시 시작', 'SCORE'], 'en')).toEqual(ko);
    expect(speechOf(['Harlow & Sons', 'Book a chair', '이발소'])).toEqual(en);
    expect(speechOf(['Le vin et les fruits sont dans une assiette, avec du pain pour vous']).main).toBe('fr');
    expect(speechOf(['富士見小路', '歌う借金取り']).main).toBe('ja');
    expect(speechOf(['山水之間', '這個國家']).main).toBe('zh-Hant');
    expect(speechOf(['山水之间', '这个国家']).main).toBe('zh-Hans');
    expect(speechOf(['Studio', 'MIT licence', 'Die']).main).toBe('en');
  });
  it('is none for a reader of the work\'s own tongue, whose labels in Latin letters stand', () => {
    expect(['해녀의 한 숨', 'LISTEN', '花'].filter((s) => needs(s, 'ko', ko))).toEqual([]);
    expect(['Book a chair', 'Open'].filter((s) => needs(s, 'en', en))).toEqual([]);
  });
  it('is what is in another tongue, for everyone else', () => {
    expect(['해녀의 한 숨', 'LISTEN', '花'].filter((s) => needs(s, 'en', ko))).toEqual(['해녀의 한 숨', '花']);
    expect(['해녀의 한 숨', 'LISTEN'].filter((s) => needs(s, 'ja', ko))).toEqual(['해녀의 한 숨', 'LISTEN']);
    expect(['Book a chair', '이발소'].filter((s) => needs(s, 'en', en))).toEqual(['이발소']);
    expect(['Book a chair', '이발소'].filter((s) => needs(s, 'ko', en))).toEqual(['Book a chair']);
    expect(needs('S', 'ko', en)).toBe(false);
  });
  it('is asked by a language tag', () => {
    expect(['ko-KR', 'en', 'zh-CN', 'zh-TW', 'zh-Hant-HK', 'es-419', 'pt-BR'].map(tongueOf)).toEqual(['ko', 'en', 'zh-Hans', 'zh-Hant', 'zh-Hant', 'es', null]);
  });
});

describe('a translation', () => {
  const env = { ANTHROPIC_API_KEY: 'k' };
  const answers = (...of: unknown[]) => { const sent: Record<string, any>[] = []; let i = 0; return { sent, get: (async (_u: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body))); const o = of[Math.min(i++, of.length - 1)] as { status?: number }; return o.status ? new Response('no', { status: o.status }) : Response.json(o); }) as unknown as typeof fetch }; };
  const out = (o: unknown, stop = 'end_turn') => ({ stop_reason: stop, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify({ out: o }) }], usage: { input_tokens: 9, output_tokens: 4 } });

  it('is kept only where it is one of the string: its numbers, tiffin\'s name and its length hold', () => {
    expect(kept('{0}초 남음', '{0} s left')).toBe('{0} s left');
    expect(kept('LISTEN', 'LISTEN')).toBe('');
    expect(kept('{0}초 남음', 'a few seconds left')).toBeNull();
    expect(kept('티핀에 올리기', 'Put it in the lunch box')).toBeNull();
    expect(kept('티핀에 올리기', 'Put it on tiffin')).toBe('Put it on tiffin');
    expect(kept('시작', 'x'.repeat(400))).toBeNull();
    // An amount is in its own money.
    expect([kept('+ 배송 {0}원', '+ 送料 {0}円'), kept('+ 배송 {0}원', '+ 运费 {0} 元'), kept('{0}円', '{0}원')]).toEqual([null, null, null]);
    expect([kept('+ 배송 {0}원', '+ 送料 {0}ウォン'), kept('+ 배송 {0}원', '+ 运费 {0}韩元'), kept('{0}元', '{0}元起')]).toEqual(['+ 送料 {0}ウォン', '+ 运费 {0}韩元', '{0}元起']);
    expect(kept('시작', 3)).toBeNull();
  });
  it('goes by the number of each string, and what was not sent is let go of', async () => {
    const a = answers(out([{ i: 1, t: 'End' }, { i: 0, t: 'Start' }, { i: 7, t: 'Seven' }, { i: 0, t: 'Again' }]));
    expect(await translate(env, { title: '숨', to: 'en', words: ['시작', '끝', '사이'] }, a.get)).toEqual({ said: new Map([['끝', 'End'], ['시작', 'Start']]), calls: 1, in: 9, out: 4 });
    const q = a.sent[0]!;
    expect(JSON.parse(q.messages[0].content)).toEqual({ title: '숨', into: 'American English', words: [{ i: 0, s: '시작' }, { i: 1, s: '끝' }, { i: 2, s: '사이' }] });
    // A work's words are material: they are nowhere in what the model is told to do.
    expect(q.system).not.toContain('시작');
    expect(q.output_config.format.type).toBe('json_schema');
  });
  it('leaves a name in Latin letters whole, and puts one in other letters into the reader\'s, but a title is a line to read', async () => {
    const a = answers(out([]));
    await translate(env, { title: '', to: 'ko', words: ['Copperline', 'Gym'] }, a.get);
    expect(a.sent[0]!.system).toMatch(/in Latin letters stays as it is written, in every language and in every piece it is cut into/);
    expect(a.sent[0]!.system).toMatch(/Hangul for a reader of Japanese/);
    expect(a.sent[0]!.system).toMatch(/own title is a line to read/);
  });
  it('is asked for at OpenRouter where there is a key for it, and at Anthropic where there is not', async () => {
    const at = async (e: Parameters<typeof translate>[0]) => { let seen: unknown; await translate(e, { title: '', to: 'en', words: ['시작'] }, (async (u: string, i: RequestInit) => { seen = [u, new Headers(i.headers).get('x-api-key'), new Headers(i.headers).get('authorization'), (JSON.parse(String(i.body)) as { model: string }).model]; return Response.json(out([{ i: 0, t: 'Start' }])); }) as unknown as typeof fetch); return seen; };
    expect(await at({ ANTHROPIC_API_KEY: 'a' })).toEqual(['https://api.anthropic.com/v1/messages', 'a', null, 'claude-haiku-5-5']);
    expect(await at({ ANTHROPIC_API_KEY: 'a', OPENROUTER_API_KEY: 'o' })).toEqual(['https://openrouter.ai/api/v1/messages', null, 'Bearer o', 'anthropic/claude-haiku-5.5']);
  });
  it('is asked for in two halves where one answer is too long, and holds nothing of a refusal', async () => {
    const a = answers(out([], 'max_tokens'), out([{ i: 0, t: 'Start' }]), out([{ i: 0, t: 'End' }]));
    expect([...(await translate(env, { title: '', to: 'en', words: ['시작', '끝'] }, a.get)).said]).toEqual([['시작', 'Start'], ['끝', 'End']]);
    const n = answers(out([]));
    await translate(env, { title: '', to: 'zh-Hans', words: ['Jan {0}, {1}', 'Speed'], nums: { 'Jan {0}, {1}': ['27', '2024'] } }, n.get);
    expect(JSON.parse(n.sent[0]!.messages[0].content).words).toEqual([{ i: 0, s: 'Jan {0}, {1}', eg: 'Jan 27, 2024' }, { i: 1, s: 'Speed' }]);
    expect((await translate(env, { title: '', to: 'en', words: ['시작'] }, answers({ stop_reason: 'refusal', content: [] }).get)).said.size).toBe(0);
    await expect(translate(env, { title: '', to: 'en', words: ['시작'] }, answers({ status: 529 }).get)).rejects.toThrow('529');
    // Nobody is answered, or this work alone is not.
    for (const [status, body, is] of [[529, 'busy', true], [429, '', true], [401, '', true], [400, 'Your credit balance is too low', true], [400, 'prompt is too long', false], [413, '', false]] as const) {
      const e = await translate(env, { title: '', to: 'en', words: ['시작'] }, (async () => new Response(body, { status })) as unknown as typeof fetch).catch((x: unknown) => x);
      expect([status, e instanceof NoAnswer]).toEqual([status, is]);
    }
  });
  it('is asked for a call\'s worth at a time, in order', () => {
    const words = [...Array.from({ length: 200 }, (_, i) => `줄 ${i}`), 'x'.repeat(CALL_LETTERS + 1), '끝'], c = calls(words);
    expect(c.flat()).toEqual(words);
    expect(c.every((x) => x.length > 0 && x.length <= CALL_STRINGS && (x.length === 1 || x.join('').length <= CALL_LETTERS))).toBe(true);
    expect(calls([])).toEqual([]);
  });
});
