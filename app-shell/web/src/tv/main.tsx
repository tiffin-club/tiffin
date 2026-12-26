import { createRoot } from 'react-dom/client';
import './tv.css';
import { PAIR_CODE, parseTvQuery } from './tvData.js';
import { registerTvKeys, tizenOf } from './tvKeys.js';
import { PairPage } from './PairPage.js';
import { TvApp } from './TvApp.js';

// The TV's own entry (web/tv.html → dist/tv.html, served at /tv): none of the app's bundle or styles is loaded here.
// On a Tizen TV the remote's media, channel and colour keys are registered before the first render (a browser ignores it).
registerTvKeys(tizenOf(window));

const path = location.pathname.replace(/\/+$/, '') || '/';
const query = parseTvQuery(location.search);
const root = document.getElementById('tv-root')!;
// The pair page's code is the QR's `c` (/tv/pair?c=XXXX); the TV's own `?code=` is the dev skip on the gate.
const pairCode = new URLSearchParams(location.search).get('c');
createRoot(root).render(path === '/tv/pair' ? <PairPage code={pairCode && PAIR_CODE.test(pairCode) ? pairCode : null} /> : <TvApp query={query} />);
