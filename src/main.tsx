// Punto di ingresso: inizializza lingua e tema e monta l'app React.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import './styles/editoriale.css';
import './styles/ponte.css';
import './styles/dinastie.css';
import './styles/attivita.css';
import './styles/stagno.css';
import './styles/elimina.css';
import './i18n';
import { App } from './app/App';
import { CrashGuard } from './app/CrashGuard';
import { disableZoom } from './app/noZoom';
import { adoptCommonPrefs } from './app/commonPrefs';

adoptCommonPrefs();
disableZoom();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashGuard>
      <App />
    </CrashGuard>
  </StrictMode>,
);
