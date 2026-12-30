// Festeggia una forma nuova appena c'è, se nessun altro foglio è aperto. Una volta sola per forma.
import { useEffect, useState } from 'react';
import { useData } from '../../app/DataContext';
import type { PondState } from '../../data/pond';
import { Ceremony } from './Ceremony';

const WAIT_MS = 500;

export function CeremonyGate({ pond }: { pond: PondState }) {
  const { repo } = useData();
  const [shown, setShown] = useState<PondState['toCelebrate']>(null);
  const due = pond.toCelebrate;
  useEffect(() => {
    if (!due || shown) return;
    const timer = window.setInterval(() => {
      if (!document.querySelector('dialog[open], [role="dialog"]')) setShown(due);
    }, WAIT_MS);
    return () => window.clearInterval(timer);
  }, [due, shown]);
  if (!shown) return null;
  const mascot = pond.generations.find((g) => g.generation === shown.generation);
  return (
    <Ceremony
      name={mascot?.name ?? pond.current.name}
      form={shown.form}
      look={mascot === pond.current ? pond.look : undefined}
      coins
      onClose={() =>
        void repo.pond
          .celebrate(shown.generation, shown.form)
          .finally(() => setShown(null))
      }
    />
  );
}
