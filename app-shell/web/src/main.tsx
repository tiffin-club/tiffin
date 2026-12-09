import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import { followSystem } from './look.js';

followSystem();

createRoot(document.getElementById('root')!).render(<App />);
