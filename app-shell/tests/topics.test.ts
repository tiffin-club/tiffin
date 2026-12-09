import { describe, expect, it } from 'vitest';
import { TOPICS, TOPIC_MARKS, wayOn } from '../web/src/topics.js';

// Owner 12-09: topics tapped, then the thumb went down and hit "Rather not say", which threw the taps away.
describe('the topics have one way on, so a choice is never thrown away', () => {
  it('nothing tapped: the one way on is "Rather not say", and it tells nothing', () => {
    expect(wayOn([])).toEqual({ label: 'Rather not say', topics: [] });
  });
  it('once a topic is tapped, the same place goes on with the taps, and "Rather not say" is gone', () => {
    expect(wayOn(['music', 'food'])).toEqual({ label: 'Continue', topics: ['music', 'food'] });
  });
});

describe('every topic tile carries its own mark, so it is known by shape before its word is read', () => {
  it('twelve topics fill three across and four down, each with a mark of its own', () => {
    expect(TOPICS.length % 3).toBe(0);
    const marks = TOPICS.map(([k]) => TOPIC_MARKS[k]);
    for (const m of marks) expect(m).toMatch(/^<(path|circle|rect) /);
    expect(new Set(marks).size).toBe(TOPICS.length);
  });
  it('a mark is drawn in strokes only, so it takes the tile\'s colour when tapped', () => {
    for (const m of Object.values(TOPIC_MARKS)) expect(m).not.toMatch(/fill=|stroke=|style=|<script/);
  });
});
