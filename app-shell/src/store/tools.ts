import { SAID } from '../connector/mcp/refusals.js';
import { text } from '../connector/mcp/rpc.js';
import type { MoreTools } from '../connector/more.js';
import { storeUrl } from './read.js';
import { makeTiffin, publishTiffin, spendMake } from './routes.js';

/** A store's tiffin, on hold and so not listed (CONTEXT.md): an app that already calls it is still answered. */
export const storeTools: MoreTools = {
  says: '',
  tools: [],
  needs: { make_tiffin: ['pages:create'] },
  async call(env, person, name, args, origin, get) {
    if (name !== 'make_tiffin') return null;
    const at = storeUrl(args.url);
    if (!at) return text(SAID.BAD_URL!, true);
    if (!(await spendMake(env, person))) return text(SAID.MAKE_LIMIT!, true);
    const [made] = await makeTiffin(env, person, at, get);
    if ('error' in made) return text(SAID[made.error] ?? made.error, true);
    // Someone else holds this store's tiffin: it was refreshed, not published again.
    if (!made.yours) return text(`${made.tiffin.name} is already in tiffin, made by someone else: ${origin}/?p=t-${made.tiffin.id}`);
    const lead = typeof args.lead === 'string' && made.leads.some((l) => l.name === args.lead) ? args.lead : made.leads[0]!.name;
    const [out] = await publishTiffin(env, person, made.tiffin.id, lead, args.pages ?? 3);
    if ('error' in out) return text(SAID[out.error] ?? out.error, true);
    return text(`${made.tiffin.name} is ready in tiffin, ${out.pages} product page${out.pages === 1 ? '' : 's'} led by ${lead}: ${origin}/?p=t-${made.tiffin.id}\nProducts that could lead: ${made.leads.map((l) => l.name).join('; ')}`);
  },
};
