// Foglio delle informazioni della parola in sessione (pressione prolungata sulla carta): modifica, approfondisci, preferita, archivia.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Star, X, ArrowRight, Pencil } from 'lucide-react';
import type { Lemma } from '../../core/model';
import { meaningText } from '../../core/lemmaText';
import { TonedPinyin } from '../../app/Pinyin';
import { useData } from '../../app/DataContext';
import { errorMessage } from '../../core/errorMessage';

interface Props {
  lemma: Lemma;
  onClose: () => void;
  /** Dopo l'archiviazione: la carta corrente esce dalla sessione. */
  onArchived?: (lemmaId: string) => void;
}

export function LemmaSheet({ lemma, onClose, onArchived }: Props) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [favorite, setFavorite] = useState(Boolean(lemma.favorite));
  const [error, setError] = useState('');

  const toggleFavorite = async () => {
    try {
      await repo.setFavorite(lemma.id, !favorite);
      setFavorite(!favorite);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const archive = async () => {
    try {
      await repo.setArchived(lemma.id, true);
      onArchived?.(lemma.id);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={lemma.simplified}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__handle" aria-hidden="true" />
        <div className="sheet__head">
          <div>
            <p className="sheet__hanzi hanzi" lang="zh-Hans">
              {lemma.simplified}
            </p>
            <p className="sheet__pinyin pinyin">
              <TonedPinyin text={lemma.pinyin} />
            </p>
          </div>
          <button
            type="button"
            className="button button--secondary sheet__close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <p className="sheet__meaning">{meaningText(lemma)}</p>

        <div className="sheet__actions">
          <Link
            to={`/archivio/lemma/${lemma.id}/modifica`}
            className="button sheet__edit"
          >
            <Pencil aria-hidden="true" /> {t('study.sheet.edit')}
          </Link>
          <Link to={`/archivio/lemma/${lemma.id}`} className="button sheet__deepen">
            {t('study.sheet.deepen')} <ArrowRight aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="button button--secondary"
            aria-pressed={favorite}
            onClick={() => void toggleFavorite()}
          >
            <Star aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />{' '}
            {favorite ? t('study.sheet.favoriteOn') : t('study.sheet.favorite')}
          </button>
        </div>
        <button
          type="button"
          className="button button--secondary sheet__archive"
          onClick={() => void archive()}
        >
          {t('study.sheet.archive')}
        </button>
        {error && (
          <p className="status--error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
