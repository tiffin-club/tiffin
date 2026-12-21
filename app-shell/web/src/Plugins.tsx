import { useState, type JSX } from 'react';
import type { HermesView } from './api.js';
import { face } from './Connections.js';
import { Command } from './HermesConnect.js';
import { HermesMark } from './HermesMark.js';
import { Check } from './icons.js';
import { PLUGINS, type Plugin } from './plugins.js';

/*
 * Profile → Plugins (hermes.tiffin.club alone): one row a plugin, its mark, name and what it adds, and Add. Add copies its
 * line and opens it under the row, so what was copied is in sight; a Hermes already seated shows a check instead, which
 * leads to Profile → Hermes. The state is the pill's shape, never a sentence.
 */
const markOf = (p: Plugin, size: number): JSX.Element => (p.id === 'hermes' ? <HermesMark size={size} /> : face('Claude'));

export function Plugins({ hermes, onHermes }: { hermes: HermesView | null; onHermes: () => void }): JSX.Element {
  const [open, setOpen] = useState<Plugin['id'] | null>(null);
  return <div className="pf-group pl">
    {PLUGINS.map((p) => {
      const line = p.install(location.origin), on = p.id === 'hermes' && Boolean(hermes?.seats.length), shown = open === p.id;
      return <div key={p.id} className="pl-item">
        <div className="pf-row">
          <span className="pl-mark">{markOf(p, 28)}</span>
          <span className="pf-label">{p.name}<small>{p.kind}</small></span>
          {on
            ? <button className="tap pl-on" type="button" aria-label={`${p.name}, connected`} onClick={onHermes}><Check /></button>
            : <button className="tap pf-make" type="button" aria-label={`Add ${p.name}`} aria-expanded={shown}
              onClick={() => { if (!shown) void navigator.clipboard?.writeText(line).catch(() => undefined); setOpen(shown ? null : p.id); }}>Add</button>}
        </div>
        {shown && <div className="pl-cmd"><Command text={line} mark={markOf(p, 32)} /></div>}
      </div>;
    })}
  </div>;
}
