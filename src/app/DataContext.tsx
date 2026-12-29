// Contesto React che fornisce repository e backup ai componenti, e hook per leggere dati aggiornati.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { settingStorageKey } from '../core/settingsRegistry';
import { PLAYBACK_RATE, SETTING_AUDIO_RATE } from '../core/listening';
import {
  loadVoices,
  setPreferredRate,
  setPreferredVoice,
  unlockOnFirstTap,
} from './speech';
import type { DataServices } from '../data';
import type { ArchiveRepository } from '../data/repository';

const DataContext = createContext<DataServices | null>(null);

export function DataProvider({
  services,
  children,
}: {
  services: DataServices;
  children: ReactNode;
}) {
  // Voce scelta nelle impostazioni, e subito la richiesta dell'elenco: su molti telefoni arriva in ritardo.
  useEffect(() => {
    void services.repo
      .getSetting<string>(settingStorageKey('voice'))
      .then((name) => setPreferredVoice(typeof name === 'string' ? name : ''))
      .catch(() => undefined);
    void loadVoices();
    // Velocità scelta: vale per ogni pulsante di ascolto, e si aggiorna se cambia.
    const readRate = () =>
      void services.repo
        .getSetting<number>(SETTING_AUDIO_RATE)
        .then((rate) => setPreferredRate(rate ?? PLAYBACK_RATE.default))
        .catch(() => undefined);
    readRate();
    const stop = services.repo.subscribe(readRate);
    const lock = unlockOnFirstTap();
    return () => {
      stop();
      lock();
    };
  }, [services]);
  return <DataContext.Provider value={services}>{children}</DataContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData(): DataServices {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData va usato dentro DataProvider');
  return ctx;
}

/**
 * Esegue una lettura dal repository e la ripete quando l'archivio cambia o cambiano le dipendenze.
 * `data` è undefined finché la prima lettura non è finita.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useRepoQuery<T>(
  query: (repo: ArchiveRepository) => Promise<T>,
  deps: unknown[],
): { data: T | undefined; reload: () => void } {
  const { repo } = useData();
  const [data, setData] = useState<T | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => repo.subscribe(reload), [repo, reload]);
  useEffect(() => {
    let alive = true;
    void query(repo).then((result) => {
      if (alive) setData(result);
    });
    return () => {
      alive = false;
    };
    // La query cambia a ogni render: si rilancia solo quando cambiano le dipendenze dichiarate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, version, ...deps]);

  return { data, reload };
}
