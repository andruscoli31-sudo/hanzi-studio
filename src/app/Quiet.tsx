// Attese e schermate vuote: il testo di sempre, con la mascotte accanto se è accesa.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MascotIcon } from '../features/pond/Mascot';
import { lastSeenMascot, useMascotOn } from '../features/pond/usePond';

/** Caricamento: la mascotte compare solo se l'attesa si sente. */
export function Loading() {
  const { t } = useTranslation();
  const on = useMascotOn();
  if (!on) return <p>{t('common.loading')}</p>;
  return (
    <p className="quiet quiet--loading">
      <MascotIcon {...lastSeenMascot()} />
      {t('common.loading')}
    </p>
  );
}

/** Schermata vuota: una piccola scena sopra il testo. */
export function EmptyScene({ children }: { children: ReactNode }) {
  const on = useMascotOn();
  if (!on) return <>{children}</>;
  return (
    <div className="quiet quiet--empty">
      <span className="quiet__pool">
        <MascotIcon {...lastSeenMascot()} />
      </span>
      {children}
    </div>
  );
}
