import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import { applyTone, savedTone } from './Tones.js';
import { listenForPress } from './press.js';

applyTone(savedTone());
listenForPress();

createRoot(document.getElementById('root')!).render(<App />);
