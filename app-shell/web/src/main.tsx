import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import { applyTone, savedTone } from './Tones.js';

applyTone(savedTone());

createRoot(document.getElementById('root')!).render(<App />);
