import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import { applyTone, savedTone } from './Tones.js';
import { startGlass } from './glassway.js';
import { followsTheWork } from './homescreen.js';
import { readIn } from './inplace.js';
import { followsHands } from './moving.js';
import { tellsPace } from './pace.js';
import { presses } from './press.js';
import { hearsWaiting, tongueNow } from './tongue.js';
import { hearsLines } from './translator.js';
import { standalone } from './viewport.js';

tellsPace();
followsHands(window);
presses(document);
applyTone(savedTone());
startGlass();
readIn(tongueNow());
hearsWaiting();
hearsLines();
if (!standalone()) followsTheWork();

createRoot(document.getElementById('root')!).render(<App />);
