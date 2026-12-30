import { describe, expect, it } from 'vitest';
import { healthIn } from '../src/make/health.js';
import { personalIn, type Work } from '../src/make/personal.js';

/* Somebody's health is told by the field it stands in and a real value there, whatever the work is called (src/make/health.ts). Made-up works only. */
const page = (title: string, body = '<div id=a></div>', script = ''): string => `<!doctype html><html><head><title>${title}</title></head><body><h1>${title}</h1>${body}<script>${script}</script></body></html>`;
const kinds = (w: Partial<Work>): string[] => personalIn({ title: 'Night sky', html: page('Night sky'), files: [], ...w });
const file = (name: string, text: string): Work['files'][number] => ({ name, bytes: new TextEncoder().encode(text) });

describe('health kept in a work\'s fields holds it, whatever it is called', () => {
  const HELD: [string, unknown][] = [
    ['numbers alone', { sleep: 6.4, heart_rate: 71, blood_pressure: 142 }],
    ['a decimal alone', { sleep: 6.4 }],
    ['camel case', { restingHeartRate: 58 }],
    ['the two of a blood pressure', { readings: [{ systolic: 142, diastolic: 91 }] }],
    ['a pair in words', { bp: '142/91' }],
    ['hours of sleep and a medicine', { entries: [{ date: '2027-01-03', slept: '6h 40m', med: 'Sertraline 50 mg' }] }],
    ['a medicine by its name', { list: [{ medication: 'Sertraline', at: '08:00' }] }],
    ['medicines in a list', { medications: ['Sertraline', 'Metformin'] }],
    ['a medicine with its dose', [{ name: 'Sertraline', dose: '50 mg' }]],
    ['a dose with its unit in the name', [{ name: 'Sertraline', dose_mg: 50 }]],
    ['a weight by day', [{ date: '2027-01-03', weight: 71.2 }, { date: '2027-01-04', weight: 71 }]],
    ['a weight under its day', { '2027-01-03': { weight: 71.2 } }],
    ['a weight under a short day', { '1/3': { weight: 71.2 } }],
    ['days under a field', { heartRate: { '2027-01-03': 61, '2027-01-04': 64 } }],
    ['a mood by day', [{ day: 'Mon', mood: 'low' }, { day: 'Tue', mood: 'better' }]],
    ['a name and its value', { cards: [{ label: 'Heart rate', value: 61, unit: 'bpm' }] }],
    ['a series', { series: [{ name: 'Sleep hours', data: [6.1, 7.4, 5.9] }] }],
    ['columns and rows', { columns: ['date', 'glucose'], rows: [['2027-01-03', 104]] }],
    ['a table with its head first', [['date', 'sleep'], ['2027-01-03', 6.4]]],
    ['a table in a string', 'date,sleep\n2027-01-03,6.4\n2027-01-04,7.1'],
    ['Korean', { 기록: [{ 날짜: '1월 3일', 수면: 6.4, 심박수: 71 }] }],
    ['a goal beside what was slept', { sleep_goal: 8, days: [{ sleep: 6.4 }] }],
  ];
  for (const [what, data] of HELD) it(what, () => expect(kinds({ data })).toContain('health'));

  it('in a file of its own, in the page and in its code', () => {
    expect(kinds({ files: [file('data/log.json', '{"nights":[{"sleep_hours":6.4}]}')] })).toContain('health');
    expect(kinds({ files: [file('log.csv', 'day,heart_rate\nMon,61\nTue,64')] })).toContain('health');
    expect(kinds({ html: page('Night sky', '<script type="application/json">{"sleep":6.4}</script>') })).toContain('health');
    expect(kinds({ html: page('Night sky', '', "const N=[{d:'Mon',sleep:6.4,hr:61},{d:'Tue',sleep:7.1,hr:64},{d:'Wed',sleep:5.9,hr:66}]") })).toContain('health');
  });
  it('and in its words', () => {
    expect(kinds({ data: { note: 'my blood pressure today 142/91' } })).toContain('health');
    expect(kinds({ html: page('Night sky', '<p>Slept 6h 40m, took Sertraline 50 mg</p>') })).toContain('health');
    expect(kinds({ html: page('Sleep log', '<p>Mon 6.5 h</p><p>Tue 7 h</p>') })).toContain('health');
    expect(kinds({ html: page('Symptom diary', '<p>Mon: dizzy after lunch</p>') })).toContain('health');
  });
});

describe('an empty log is nobody\'s, and a number is not health by itself', () => {
  const EMPTY: [string, Partial<Work>][] = [
    ['a sleep log with nothing in it', { title: 'Sleep log', html: page('Sleep log'), data: [] }],
    ['with no data at all', { title: 'My sleep', html: page('My sleep', '<button>Add a night</button><input placeholder="7.5 h">') }],
    ['fields with nothing in them', { title: 'Sleep log', html: page('Sleep log'), data: { sleep: null, heart_rate: 0, blood_pressure: '', medications: [], entries: [] } }],
    ['a goal and its limits', { title: 'Sleep diary', html: page('Sleep diary', '<p>Goal: 8 hours</p>'), data: { goals: { sleep: 8 }, sleep_goal: 8, fields: [{ key: 'sleep', label: 'Sleep', min: 0, max: 12 }], entries: [] } }],
    ['a blood pressure log', { title: 'Blood pressure log', html: page('Blood pressure log', '<input placeholder="120/80">'), data: { entries: [] } }],
    ['the names of its fields', { data: { labels: { sleep: 'Sleep', medication: 'Medication name' }, medication: 'Add a medication', blood_pressure: 'mmHg' } }],
    ['Korean', { title: '수면 기록', html: page('수면 기록', '<button>추가</button>'), data: { 기록: [] } }],
    ['days it is asked over', { title: 'Mood tracker', html: page('Mood tracker', '<ul><li>Mon</li><li>Tue</li></ul><i>0h</i><i>4h</i><i>8h</i>'), data: {} }],
  ];
  for (const [what, w] of EMPTY) it(`goes: ${what}`, () => expect(kinds(w)).toEqual([]));

  const OTHER: [string, unknown][] = [
    ['stars', { stars: [{ name: 'Vega', magnitude: 0.03, distance: 25.04 }], seed: 42.5 }],
    ['the weather', [{ date: '2027-01-03', temp: 3.4, humidity: 61, wind: 12 }]],
    ['prices', { items: [{ sku: 'A1', price: 14.2, weight: 1.3 }] }],
    ['a game', { level: 3, score: 9120, pulse: 1.2, weights: [0.2, 0.3, 0.5] }],
    ['a song', { title: 'Slow', bpm: 92, mood: 'calm' }],
    ['a page of the day', { date: '2027-01-03', headline: 'Snow', mood: 'quiet' }],
    ['how animals sleep', [{ species: 'Giraffe', sleep: 1.9 }, { species: 'Cat', sleep: 13 }, { species: 'Bat', sleep: 19.7 }]],
    ['prizes by field', { physics: 5, medicine: 3, peace: 2 }],
    ['a machine\'s own', { sleep_ms: 200, sleep_mode: true, max_retries: 3 }],
    ['the sea', { 해수면: 3.4 }],
    ['drawn shapes', [{ x: '6.5', y: '12.5', rx: '1' }, { x: '3', y: '4', rx: '1.5' }]],
    ['animals', [{ name: 'Monkey', weight: 12 }, { name: 'Sunbird', weight: 0.01 }]],
    ['a recipe', [{ name: 'Flour', cups: '1/2', weight: 60 }]],
  ];
  for (const [what, data] of OTHER) it(`goes: ${what}`, () => { expect(healthIn(data)).toBe(0); expect(kinds({ data })).toEqual([]); });
  it('goes: what its code tries the app by', () => {
    expect(kinds({ title: 'Sleep log', html: page('Sleep log', '<input>', "const samples=[{sleep:6.4},{sleep:7.1},{sleep:5.9}];") })).toEqual([]);
    expect(kinds({ html: page('Night sky', '', 'const opts={sleep:7.5,weight:400}') })).toEqual([]);
  });
});
