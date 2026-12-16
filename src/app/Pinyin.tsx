// Mostra il pinyin rispettando la scelta globale "nascondi pinyin".
import { usePreferences } from './PreferencesProvider';

export function Pinyin({ text, className = '' }: { text: string; className?: string }) {
  const { showPinyin } = usePreferences();
  if (!showPinyin || !text) return null;
  return (
    <span className={`pinyin ${className}`} lang="zh-Latn-pinyin">
      {text}
    </span>
  );
}
