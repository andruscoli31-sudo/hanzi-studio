// Arrivando da Interactive (indirizzo con `da`) resta visibile il ritorno al punto esatto, finché non si usa o si chiude.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, X } from 'lucide-react';
import { PERCORSO_INTERACTIVE, ritornoValido } from '../../ponte/contratto';

const KEY = 'hanzi.ritorno';
const read = (): string | null => {
  try {
    return ritornoValido(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};
const write = (v: string | null) => {
  try {
    if (v) sessionStorage.setItem(KEY, v);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* il ritorno resta nell'indirizzo */
  }
};

export function ReturnBar() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const da = ritornoValido(params.get('da'));
  const [saved, setSaved] = useState(read);
  const [closed, setClosed] = useState<string | null>(null);
  if (da && da !== saved) {
    write(da);
    setSaved(da);
    setClosed(null);
  }
  // Il ritorno a Studio stesso non serve: è il pulsante indietro del telefono.
  if (!saved || saved === closed || !saved.startsWith(PERCORSO_INTERACTIVE)) return null;
  return (
    <div className="return-bar" data-testid="return-bar">
      <a href={saved} onClick={() => write(null)}>
        <ArrowLeft aria-hidden="true" size={18} /> {t('bridge.back')}
      </a>
      <button
        type="button"
        aria-label={t('bridge.backClose')}
        onClick={() => {
          write(null);
          setClosed(saved);
        }}
      >
        <X aria-hidden="true" size={18} />
      </button>
    </div>
  );
}
