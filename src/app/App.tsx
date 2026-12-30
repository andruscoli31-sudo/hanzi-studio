import { UiSoundsProvider } from './UiSoundsProvider';
// Radice dell'app: servizi dati, provider globali e route delle cinque aree, dell'archivio e delle impostazioni.
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './ThemeProvider';
import { PreferencesProvider } from './PreferencesProvider';
import { DataProvider } from './DataContext';
import { SettingsValuesProvider } from './SettingsValuesProvider';
import { Layout } from './Layout';
import { TodayPage } from '../features/today';
import { ActivityPage } from '../features/activities/ActivityPage';
import { DynastiesPage } from '../features/points/DynastiesPage';
import { PointsPage } from '../features/points/PointsPage';
import { PondPage } from '../features/pond/PondPage';
import { HelpRoutes } from '../features/help';
import { DraftsHub } from '../features/archive/DraftsHub';
import { AiHub } from '../features/brain/AiHub';
import { MaterialsPage } from '../features/materials/MaterialsPage';
import { WritingTrainPage } from '../features/train/WritingTrainPage';
import { TrainPage } from '../features/train';
import { StudySessionPage } from '../features/study/StudySessionPage';
import { ListeningPage } from '../features/listening/ListeningPage';
import { ImmersionPage } from '../features/immersion';
import { ArchiveRoutes } from '../features/archive';
import { GrammarTrainPage } from '../features/grammar/GrammarTrainPage';
import { GrammarPracticePage } from '../features/grammar/GrammarPracticePage';
import { StatsPage } from '../features/stats';
import { SettingsPage } from '../features/settings';
import { EraseAllPage } from '../features/settings/EraseAllPage';
import { createDataServices } from '../data';
import { requestPersistentStorage } from '../data/storage';

const services = createDataServices();
const SETTING_PERSIST_REQUESTED = 'storage.persistRequested';

/** Dopo l'avvio, senza rallentarlo: scarica il catalogo per l'uso offline e cerca aggiornamenti. */
const CATALOG_DELAY_MS = 4000;
function syncCatalog(): void {
  if (navigator.onLine === false) return;
  // Senza rete o senza spazio si riprova al prossimo avvio o al ritorno della rete.
  void services.catalog.sync().catch(() => undefined);
}

/** Al primo avvio: identificativo del dispositivo, memoria persistente, avvio del backup. */
async function startServices(): Promise<void> {
  await services.repo.init();
  if (!(await services.repo.getSetting(SETTING_PERSIST_REQUESTED))) {
    await services.repo.setSetting(SETTING_PERSIST_REQUESTED, new Date().toISOString());
    await requestPersistentStorage();
  }
  services.bridge.start();
  await services.backup.start();
  await services.sync.start();
}

export function App() {
  useEffect(() => {
    void startServices();
    const catalogTimer = setTimeout(syncCatalog, CATALOG_DELAY_MS);
    window.addEventListener('online', syncCatalog);
    return () => {
      clearTimeout(catalogTimer);
      window.removeEventListener('online', syncCatalog);
      services.backup.stop();
      services.bridge.stop();
      services.sync.stop();
    };
  }, []);

  return (
    <ThemeProvider>
      <UiSoundsProvider />
      <PreferencesProvider>
        <DataProvider services={services}>
          <SettingsValuesProvider>
            <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<TodayPage />} />
                  <Route path="allenamento" element={<TrainPage />} />
                  <Route path="allenamento/sessione" element={<StudySessionPage />} />
                  <Route path="allenamento/ascolto" element={<ListeningPage />} />
                  <Route path="allenamento/scrittura" element={<WritingTrainPage />} />
                  <Route path="allenamento/grammatica" element={<GrammarTrainPage />} />
                  <Route
                    path="allenamento/grammatica/:id"
                    element={<GrammarPracticePage />}
                  />
                  <Route path="immersione/*" element={<ImmersionPage />} />
                  <Route path="bozze" element={<DraftsHub />} />
                  <Route path="brain" element={<AiHub />} />
                  <Route
                    path="brain/importa"
                    element={<Navigate to="/brain" replace />}
                  />
                  <Route path="attivita/:id" element={<ActivityPage />} />
                  <Route path="dinastie" element={<DynastiesPage />} />
                  <Route path="stagno" element={<PondPage />} />
                  <Route path="punti" element={<PointsPage />} />
                  <Route
                    path="contenuti"
                    element={<Navigate to="/brain?vista=contenuti" replace />}
                  />
                  <Route
                    path="contenuti/aggiungi"
                    element={<Navigate to="/brain" replace />}
                  />
                  <Route path="materiale/:section" element={<MaterialsPage />} />
                  <Route path="archivio/*" element={<ArchiveRoutes />} />
                  <Route path="statistiche" element={<StatsPage />} />
                  <Route
                    path="statistiche/approfondimento"
                    element={<Navigate to="/statistiche" replace />}
                  />
                  <Route path="impostazioni" element={<SettingsPage />} />
                  <Route path="impostazioni/elimina-tutto" element={<EraseAllPage />} />
                  <Route path="aiuto/*" element={<HelpRoutes />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </SettingsValuesProvider>
        </DataProvider>
      </PreferencesProvider>
    </ThemeProvider>
  );
}
