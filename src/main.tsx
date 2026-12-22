import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/jetbrains-mono/400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { resetBoxCache } from './core/node';
import { startPersistence } from './store/persist';
import './ui/global.css';

const FONT_TIMEOUT = 1500;

async function start() {
  // Mətnin çərçivəsi şriftin ölçülərindən hesablanır: əvvəlcə Inter yüklənməlidir.
  const fonts = Promise.all([400, 600, 800].map((w) => document.fonts.load(`${w} 16px Inter`, 'Aəşğ'))).catch(() => {});
  await Promise.all([startPersistence(), Promise.race([fonts, new Promise((r) => setTimeout(r, FONT_TIMEOUT))])]);
  resetBoxCache();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
