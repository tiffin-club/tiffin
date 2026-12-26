import { createRoot } from 'react-dom/client';
import './tv.css';
import { parseTvQuery } from './tvData.js';
import { registerTvKeys, tizenOf } from './tvKeys.js';
import { PairPhone } from './Overlays.js';
import { TvApp } from './TvApp.js';

// The TV's own entry (web/tv.html → dist/tv.html, served at /tv): none of the app's bundle or styles is loaded here.
// On a Tizen TV the remote's media, channel and colour keys are registered before the first render (a browser ignores it).
registerTvKeys(tizenOf(window));

const path = location.pathname.replace(/\/+$/, '') || '/';
const query = parseTvQuery(location.search);
const root = document.getElementById('tv-root')!;
createRoot(root).render(path === '/tv/pair' ? <PairPhone code={query.code} /> : <TvApp query={query} />);
