// Punto di ingresso: inizializza lingua e tema e monta l'app React.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import './styles/editoriale.css';
import './i18n';
import { App } from './app/App';
import { disableZoom } from './app/noZoom';

disableZoom();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
