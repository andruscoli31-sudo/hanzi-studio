// Mostra il pinyin rispettando la scelta globale "nascondi pinyin"; ogni sillaba col colore del suo tono (come la vecchia app).
import { splitPinyin } from '../core/pinyin';
import { usePreferences } from './PreferencesProvider';

/** Pinyin con i toni colorati: ogni sillaba in uno span `tone-N`; senza tono resta testo neutro. */
export function TonedPinyin({ text }: { text: string }) {
  const pieces = splitPinyin(text);
  if (!pieces) return <>{text}</>;
  return (
    <>
      {pieces.map((p, i) =>
        p.tone ? (
          <span key={i} className={`tone-${p.tone}`}>
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

export function Pinyin({ text, className = '' }: { text: string; className?: string }) {
  const { showPinyin } = usePreferences();
  if (!showPinyin || !text) return null;
  return (
    <span className={`pinyin ${className}`} lang="zh-Latn-pinyin">
      <TonedPinyin text={text} />
    </span>
  );
}
