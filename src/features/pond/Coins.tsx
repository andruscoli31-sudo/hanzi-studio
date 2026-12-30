// Un numero di monete con la moneta di rame accanto.
import { useTranslation } from 'react-i18next';

/** La moneta con il foro quadrato: disegno unico per tutta l'app. */
export function CoinIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      className="coin"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="10.4"
        fill="#f5b32f"
        stroke="#1a2b23"
        strokeWidth="1.6"
      />
      <circle cx="12" cy="12" r="7.6" fill="none" stroke="#b9741a" strokeWidth="1.1" />
      <path
        d="M5 8.4a8 8 0 0 1 5-4"
        fill="none"
        stroke="#fff3dc"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect
        x="9"
        y="9"
        width="6"
        height="6"
        rx="0.8"
        fill="#7a3f12"
        stroke="#1a2b23"
        strokeWidth="1.3"
      />
    </svg>
  );
}

export function Coins({
  value,
  plus = false,
  size,
}: {
  value: number;
  /** Mostra il segno: «+10». */
  plus?: boolean;
  size?: number;
}) {
  const { t, i18n } = useTranslation();
  const shown = Math.abs(value).toLocaleString(i18n.language);
  return (
    <span className="coins">
      <CoinIcon size={size} />
      <span aria-hidden="true">
        {value < 0 ? '−' : plus ? '+' : ''}
        {shown}
      </span>
      <span className="visually-hidden">{t('coins.count', { count: value })}</span>
    </span>
  );
}
