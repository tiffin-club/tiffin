import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import { applyTone, savedTone } from './Tones.js';
import { startGlass } from './glassway.js';
import { readIn } from './inplace.js';
import { hearsWaiting, tongueNow } from './tongue.js';
import { hearsLines } from './translator.js';

applyTone(savedTone());
startGlass();
readIn(tongueNow());
hearsWaiting();
hearsLines();

createRoot(document.getElementById('root')!).render(<App />);
