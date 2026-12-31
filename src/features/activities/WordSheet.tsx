// Scheda di una parola toccata: lettura, significato, stato nello studio, frase e «+ Bozze».
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Volume2, X } from 'lucide-react';
import { TonedPinyin } from '../../app/Pinyin';
import type { Knowledge } from '../../core/reader';

export interface WordInfo {
  zh: string;
  pinyin: string | null;
  meaning: string | null;
  /** Da dove viene il significato quando la parola non è in archivio. */
  origin: 'archive' | 'activity' | 'catalog' | null;
  lemmaId: string | null;
  knowledge: Knowledge;
  hskLevel: number | null;
}

export function WordSheet({
  word,
  sentence,
  onAdd,
  onSpeak,
  onClose,
  onOpenLemma,
}: {
  word: WordInfo;
  /** Traduzione della frase in cui sta la parola. */
  sentence: string;
  onAdd: () => Promise<void>;
  onSpeak?: () => void;
  onClose: () => void;
  /** Apre la scheda qui sopra, senza lasciare la pagina (frasi toccabili). */
  onOpenLemma?: (lemmaId: string) => void;
}) {
  const { t } = useTranslation();
  const [showSentence, setShowSentence] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <aside
      className="act-sheet"
      role="dialog"
      aria-label={word.zh}
      data-testid="activity-word"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="act-sheet__head">
        <p className="act-sheet__zh" lang="zh-CN">
          {word.zh}
        </p>
        {word.pinyin && (
          <p className="act-sheet__py pinyin" lang="zh-Latn-pinyin">
            <TonedPinyin text={word.pinyin} />
          </p>
        )}
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label={t('reader.panel.close')}
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <p className="act-sheet__meaning">{word.meaning ?? t('activities.noMeaning')}</p>
      <p className="act-sheet__state">
        {[
          t(`reader.knowledge.${word.knowledge}`),
          word.hskLevel ? `HSK ${word.hskLevel}` : '',
          word.origin === 'activity' ? t('activities.fromActivity') : '',
        ]
          .filter(Boolean)
          .join(', ')}
      </p>
      <div className="toolbar">
        {word.lemmaId && onOpenLemma ? (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => onOpenLemma(word.lemmaId!)}
          >
            {t('reader.panel.open')}
          </button>
        ) : word.lemmaId ? (
          <Link
            className="button button--secondary"
            to={`/archivio/lemma/${word.lemmaId}`}
          >
            {t('reader.panel.open')}
          </Link>
        ) : (
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void onAdd().finally(() => setBusy(false));
            }}
          >
            <Plus aria-hidden="true" size={18} /> {t('activities.toDrafts')}
          </button>
        )}
        {onSpeak && (
          <button type="button" className="button button--secondary" onClick={onSpeak}>
            <Volume2 aria-hidden="true" size={18} /> {t('activities.voice')}
          </button>
        )}
      </div>
      {sentence &&
        (showSentence ? (
          <p className="act-sheet__sentence">{sentence}</p>
        ) : (
          <button
            type="button"
            className="act__later"
            onClick={() => setShowSentence(true)}
          >
            {t('activities.showSentence')}
          </button>
        ))}
    </aside>
  );
}
