// Hook: apre la riga del giorno (scadute a inizio giornata, obiettivo) all'avvio, a mezzanotte e quando si torna sull'app.
import { useEffect } from 'react';
import { useData } from './DataContext';
import { useToday } from './useToday';

export function useStartDay(): void {
  const { repo } = useData();
  const today = useToday();
  useEffect(() => {
    // Se fallisce, i punti funzionano lo stesso: manca solo l'extra delle parole nuove.
    repo.openDay().catch((e: unknown) => console.warn('Giorno non aperto', e));
  }, [repo, today]);
}
