import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import { followSystem } from './look.js';
import { applyTone, savedTone } from './Tones.js';

followSystem();
applyTone(savedTone());

createRoot(document.getElementById('root')!).render(<App />);
