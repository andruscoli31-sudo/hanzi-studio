// Radice dell'app: provider globali e definizione delle route delle cinque aree più impostazioni.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './ThemeProvider';
import { Layout } from './Layout';
import { TodayPage } from '../features/today';
import { TrainPage } from '../features/train';
import { ImmersionPage } from '../features/immersion';
import { ArchivePage } from '../features/archive';
import { StatsPage } from '../features/stats';
import { SettingsPage } from '../features/settings';

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<TodayPage />} />
            <Route path="allenamento" element={<TrainPage />} />
            <Route path="immersione" element={<ImmersionPage />} />
            <Route path="archivio" element={<ArchivePage />} />
            <Route path="statistiche" element={<StatsPage />} />
            <Route path="impostazioni" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
