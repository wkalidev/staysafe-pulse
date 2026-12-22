import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import './styles/main.css';
import { App } from './app';
import { runDemo } from './demo';

async function boot(): Promise<void> {
  const root = document.getElementById('app');
  if (!root || !window.pulse) return;
  const info = await window.pulse.info();
  const app = new App(info, root);
  if (info.demo) runDemo(app, info.demo);
  else app.start();
  await document.fonts.ready;
  document.body.dataset.ready = 'true';
}

void boot();
