// Collegamento a Interactive Hanzi: apre una parola nel mondo reale e ricorda il punto a cui tornare.
import type { MouseEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { linkParola } from '../../ponte/contratto';

/** Indirizzo di questa schermata, da passare come ritorno. */
export function hereUrl(extra: Record<string, string> = {}): string {
  const q = new URLSearchParams(window.location.search);
  q.delete('da');
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  const s = q.toString();
  return `${window.location.pathname}${s ? `?${s}` : ''}`;
}

/** Il sigillo di Interactive: porta della luna con la foglia di tè. */
export function MoonGate({ size = 20 }: { size?: number }) {
  return (
    <svg
      className="moon-gate"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="10.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M7 15.5C7 10 11 7 17 7c0 6-3.5 9.5-8 9.5M6.5 18c1.2-3.6 3.6-6 7-7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface Props {
  zh: string;
  /** `icon` = solo il sigillo, nelle righe degli elenchi. */
  variant?: 'button' | 'icon' | 'quiet';
  children?: ReactNode;
  /** Da fare prima di uscire (nella sessione: salvare il punto). Restituisce l'indirizzo di ritorno. */
  beforeLeave?: () => Promise<string>;
}

export function InteractiveLink({
  zh,
  variant = 'button',
  children,
  beforeLeave,
}: Props) {
  const { t } = useTranslation();
  const label = t('bridge.openWord', { zh });
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    // Il ritorno si calcola adesso: la schermata può essere cambiata (schede, filtri) senza ridisegnare il link.
    e.preventDefault();
    void (beforeLeave ? beforeLeave() : Promise.resolve(hereUrl())).then((da) =>
      window.location.assign(linkParola(zh, da)),
    );
  };
  return (
    <a
      href={linkParola(zh, hereUrl())}
      onClick={onClick}
      className={`to-interactive to-interactive--${variant}`}
      {...(variant === 'icon' ? { 'aria-label': label, title: label } : {})}
    >
      <MoonGate size={variant === 'icon' ? 18 : 20} />
      {variant !== 'icon' && <span>{children ?? t('bridge.open')}</span>}
    </a>
  );
}
