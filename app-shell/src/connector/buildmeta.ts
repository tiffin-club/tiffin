import { BASIS_MAX, BUILD_NUMBERS, NOTE_MAX, buildOf } from '../page/build.js';

/*
 * What a work took to make, as an upload may say it (src/page/build.ts): the argument as it is listed, and what its answer says of it.
 * It is public, so the numbers are measured or not said, and what it cost is said only where the person asked for that.
 */
export const BUILD_META = {
  type: 'object',
  description: 'Optional, and public: what this work took to make, shown in its Details to everyone who opens it. Only numbers you read from a log or a meter, for the whole work and not this call alone; leave out each one you do not have, and all of it where you have none: never a guess. Its spin-offs do not carry it. Left out, it stays as it was; "" takes it off; sent, it takes the place of all that was said before. With update_page it can go alone with id',
  properties: {
    model: { type: 'string', maxLength: 80, description: 'The same as model beside it: say it there' },
    active_time_min: { type: 'number', description: 'Minutes of work, without the waits between' },
    total_tokens: { type: 'number', description: 'All of them, those read from cache too' },
    cache_hit_pct: { type: 'number', description: 'The part of the input read from cache, 0 to 100' },
    est_cost_usd: { type: 'number', description: 'Only where the person asked to show what it cost. Those tokens at the provider\'s list price, in US dollars, worked out by you: shown as Est., never as what was paid' },
    threads: { type: 'number', description: 'How many sessions it was made in' },
    pricing_basis: { type: 'string', maxLength: BASIS_MAX, description: 'With est_cost_usd: what it was worked out at, such as "API standard rate estimate (excl. image/audio/hosting)"' },
    note: { type: 'string', maxLength: NOTE_MAX, description: 'One line on how it was made, for anyone to read' },
  },
  additionalProperties: false,
} as const;

/** What an answer adds where a call said it: what of it was left out, and that the rest is there for everyone. Nothing where none was sent. */
export function buildSaid(args: Record<string, unknown>, page: string, /** The change it came with is not up yet. */ held = false): string {
  const v = args.build_meta;
  if (v === undefined) return '';
  if (v === null || v === '') return '\nbuild_meta: its Details say nothing of what it took to make.';
  const { build, left } = buildOf(v), has = build ? BUILD_NUMBERS.filter((k) => build[k] !== undefined) : [];
  return `\nbuild_meta: ${build ? `shown to everyone in its Details${held ? ' once this change is up' : ''}: ${has.join(', ')}${build.note ? ', note' : ''}.` : 'nothing of it was kept, and its Details say what they did.'}${left.length ? ` Left out:\n${left.map((l) => `- ${l}`).join('\n')}\nWhere you have the right number, call update_page with id ${page} and the whole build_meta, and nothing else; else leave it so.` : ''}`;
}
