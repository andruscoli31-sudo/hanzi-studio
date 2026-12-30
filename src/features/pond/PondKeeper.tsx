// Lavoro silenzioso dello stagno: apre gli obiettivi del giorno e accredita le monete all'avvio, a mezzanotte e quando cambia l'archivio. Mai durante una sessione.
import { useEffect } from 'react';
import { useMatch } from 'react-router-dom';
import { useData } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { pondReady } from '../../core/pond/switch';
import { openDailyGoals, settlePond } from './settling';

/** Attesa dopo un cambiamento: più scritture vicine fanno un solo controllo. */
const QUIET_MS = 1200;

export function PondKeeper() {
  const { repo, catalog } = useData();
  const today = useToday();
  const inSession = useMatch('/allenamento/sessione') !== null;

  useEffect(() => {
    if (!pondReady()) return;
    let timer = 0;
    let planned = false;
    const run = async () => {
      try {
        // Il piano nasce anche se la giornata comincia da una sessione: conta ciò che c'era prima di rispondere.
        if (!planned) {
          await openDailyGoals({ repo, catalog });
          planned = (await repo.pond.goals()) !== null;
        }
        if (!inSession) await settlePond({ repo });
      } catch (e) {
        // Lo studio non dipende da qui: si riprova al prossimo cambiamento.
        console.warn('Obiettivi e monete non aggiornati', e);
      }
    };
    void run();
    const later = () => {
      if (inSession && planned) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void run(), QUIET_MS);
    };
    const stop = repo.subscribe(later);
    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, [repo, catalog, today, inSession]);
  return null;
}
