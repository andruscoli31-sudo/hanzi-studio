import type { TFunction } from 'i18next';
// Foglio delle informazioni della parola in sessione (pressione prolungata sulla carta): modifica, approfondisci, preferita, archivia.
import { useState } from 'react';
import { useRepoQuery } from '../../app/DataContext';
import { COMPETENCIES } from '../../core/model';
import { CONSOLIDATED_DAYS } from '../../core/statsBoxes';
import type { SrsState } from '../../core/model';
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

/** Testo di una competenza nel foglio: stato, prossimo ripasso, ripassi ed errori. «Non ancora studiata» se non c'è uno stato. */
function versionText(t: TFunction, state: SrsState | undefined, lang: string): string {
  if (!state) return t('study.sheet.notStudied');
  const phase =
    state.stability >= CONSOLIDATED_DAYS
      ? t('study.sheet.consolidated')
      : t('study.sheet.learning');
  const due = new Date(state.due).toLocaleDateString(lang, {
    day: 'numeric',
    month: 'short',
  });
  return t('study.sheet.versionLine', {
    phase,
    due,
    reps: state.reps,
    lapses: state.lapses,
  });
}

export function LemmaSheet({ lemma, onClose, onArchived }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { repo } = useData();
  const [favorite, setFavorite] = useState(Boolean(lemma.favorite));
  const [error, setError] = useState('');
  const { data: states } = useRepoQuery(
    (r) => r.listStatesForLemma(lemma.id),
    [lemma.id],
  );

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

        <section className="sheet__card" aria-labelledby="sheet-versions">
          <h3 id="sheet-versions">{t('study.sheet.versions')}</h3>
          <ul className="plain-list">
            {COMPETENCIES.map((c) => (
              <li key={c} className="sheet__version">
                <span className="session__pill">{t(`study.competency.${c}`)}</span>{' '}
                <span className="muted small">
                  {versionText(
                    t,
                    states?.find((s) => s.competency === c),
                    lang,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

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
        <section className="sheet__card" aria-labelledby="sheet-notes">
          <h3 id="sheet-notes">{t('study.sheet.notes')}</h3>
          <p className="muted">
            {lemma.notes.trim() ? lemma.notes : t('study.sheet.noNotes')}
          </p>
        </section>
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
