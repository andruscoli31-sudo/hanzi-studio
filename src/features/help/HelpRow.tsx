// Riga delle pagine di aiuto: tondo colorato con icona, titolo, una riga di spiegazione.
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export function HelpRow({
  to,
  icon: Icon,
  tint,
  title,
  text,
}: {
  to: string;
  icon: LucideIcon;
  tint: string;
  title: string;
  text: string;
}) {
  return (
    <Link to={to} className="help-row" style={{ '--tint': tint } as CSSProperties}>
      <span className="help-row__icon">
        <Icon aria-hidden="true" size={22} />
      </span>
      <span className="help-row__text">
        <b>{title}</b>
        <small>{text}</small>
      </span>
      <ChevronRight aria-hidden="true" size={20} />
    </Link>
  );
}
