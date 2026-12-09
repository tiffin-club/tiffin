import { describe, expect, it } from 'vitest';
import { joined, offered, WIN, type TalkTurn as Turn } from '../web/src/talked.js';

/* Owner 12-09: "챗 창이 여러개의 창에서 열려있을때 연동되지 않음". What another window said joins this one's talk. */
describe('the talk said in another window', () => {
  const other = 'w_windowBBBBBBBB';
  it('the person\'s words answer the last turn, and the agent\'s come as a turn of their own with its taps and visual', () => {
    const turns: Turn[] = [{ step: 'home' }];
    expect(joined(turns, [
      { n: 1, win: other, who: 'me', text: 'Ramen in Seoul?' },
      { n: 2, win: other, who: 'agent', text: 'Three places.\n\nAll near Euljiro.', offers: ['Map them'], unsure: 'Not sure', visual: '<b>3</b>' },
    ])).toEqual([
      { step: 'home', answer: 'Ramen in Seoul?' },
      { step: 'talk', lines: ['Three places.', 'All near Euljiro.'], choices: [{ label: 'Map them', kind: 'quiet', say: true }, { label: 'Not sure', kind: 'quiet', say: true }], visual: '<b>3</b>' },
    ]);
  });
  it('a turn this window is still waiting on stays last', () => {
    const turns: Turn[] = [{ step: 'talk', lines: ['Hi'], answer: 'Mine' }, { step: 'talk', lines: [], waiting: true }];
    expect(joined(turns, [{ n: 3, win: other, who: 'agent', text: 'From the other window.' }])).toEqual([
      { step: 'talk', lines: ['Hi'], answer: 'Mine' },
      { step: 'talk', lines: ['From the other window.'] },
      { step: 'talk', lines: [], waiting: true },
    ]);
  });
  it('each window has its own id, in the shape the server keeps', () => {
    expect(WIN).toMatch(/^w_[A-Za-z0-9]{8,32}$/);
  });
});

describe('the agent’s first mission as taps (owner 12-09)', () => {
  it('Google comes as connect and not now, naming only the place it asked about', () => {
    expect(offered({ google: 'calendar' })).toEqual([
      { label: 'Connect Google', kind: 'solid', icon: 'google', href: '/auth/workspace/start?connect=calendar' },
      { label: 'Not now', kind: 'quiet', later: true },
    ]);
    expect(offered({ google: 'mail' })[0]).toMatchObject({ href: '/auth/workspace/start?connect=gmail' });
    expect(offered({})).toEqual([]);
  });
});
