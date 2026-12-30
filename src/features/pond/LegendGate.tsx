// La leggenda la prima volta: in Home, con parole già in archivio, mascotte accesa e nessun altro foglio aperto.
import { useEffect, useState } from 'react';
import { useRepoQuery } from '../../app/DataContext';
import { Legend } from './Legend';
import { useMascotOn } from './usePond';

/** Un attimo per lasciar comparire la Home (e altri fogli, che hanno la precedenza). */
const WAIT_MS = 700;

export function LegendGate() {
  const on = useMascotOn();
  const { data: active } = useRepoQuery((r) => r.pond.isActive(), []);
  const [open, setOpen] = useState(false);
  const due = on === true && active === false;
  useEffect(() => {
    if (!due || open) return;
    const timer = window.setInterval(() => {
      if (!document.querySelector('dialog[open], [role="dialog"]')) setOpen(true);
    }, WAIT_MS);
    return () => window.clearInterval(timer);
  }, [due, open]);
  return open ? <Legend replay={false} onClose={() => setOpen(false)} /> : null;
}
