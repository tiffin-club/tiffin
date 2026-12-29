import { useState, type JSX } from 'react';
import { Connect } from './Connect.js';
import { Connections } from './Connections.js';
import { Command } from './Command.js';
import { PasteAgent } from './PasteAgent.js';

/*
 * Profile > AI apps (owner 2026-12-24): any agent joins with one tap and one paste. Chat: the line to paste
 * (PasteAgent.tsx), and under it the dial of the apps that sign their person in by themselves. Editor: the setting an MCP client keeps in a file. Below,
 * always, what is connected, each with its switch and its way out.
 */
type Tab = 'chat' | 'editor';
const TABS: [Tab, string][] = [['chat', 'Chat'], ['editor', 'Editor']];

/** The two files' settings: Cursor takes an address as it is; Claude Desktop's file starts programs alone, so a small one carries it. */
export const settings = (url: string): [string, string][] => ([
  ['Cursor', { url }],
  ['Claude Desktop', { command: 'npx', args: ['-y', 'mcp-remote', url] }],
] as const).map(([name, tiffin]) => [name, JSON.stringify({ mcpServers: { tiffin } }, null, 2)]);

/** `google`: where the place has an agent to talk with, what that agent reads is connected here too. */
export function Linkup({ google = false }: { google?: boolean } = {}): JSX.Element {
  const [tab, setTab] = useState<Tab>('chat');
  const [came, setCame] = useState(0);
  const url = location.origin + '/mcp';
  return <div className="linkup">
    <div className="pf-seg" role="tablist" aria-label="Connect an agent">{TABS.map(([id, name]) =>
      <button key={id} className="tap" type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
    <div role="tabpanel" aria-label={TABS.find(([id]) => id === tab)![1]}>
      {tab === 'chat' ? <PasteAgent onPaired={() => setCame((n) => n + 1)}><Connect bare /></PasteAgent>
        : settings(url).map(([name, json]) => <section key={name} className="setting" aria-label={name}><h3>{name}</h3><Command text={json} mark={<></>} /></section>)}
    </div>
    <Connections came={came} google={google} />
  </div>;
}
