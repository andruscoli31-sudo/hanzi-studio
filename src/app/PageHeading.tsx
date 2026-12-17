// Titolo di pagina della vecchia app: pulsante indietro quadrato, titolo con barra verticale del colore della sezione.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export type SectionKey = 'train' | 'dict' | 'drafts' | 'stats' | 'settings' | 'writing';

export function PageHeading({
  title,
  section,
  back,
  backLabel,
  actions,
}: {
  title: string;
  section: SectionKey;
  back?: string;
  backLabel?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head" data-sec={section}>
      {back && (
        <Link to={back} className="page-head__back" aria-label={backLabel ?? 'Indietro'}>
          <ArrowLeft aria-hidden="true" size={20} />
        </Link>
      )}
      <h1 className="page-title">{title}</h1>
      {actions}
    </header>
  );
}
