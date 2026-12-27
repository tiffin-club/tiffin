import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import { applyTone, savedTone } from './Tones.js';
import { readIn } from './inplace.js';
import { hearsWaiting, tongueHere } from './tongue.js';

applyTone(savedTone());
readIn(tongueHere());
hearsWaiting();

createRoot(document.getElementById('root')!).render(<App />);
