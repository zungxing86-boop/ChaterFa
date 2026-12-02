import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Enable offline service worker caching for Windows PWA / local browser offline operation
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
