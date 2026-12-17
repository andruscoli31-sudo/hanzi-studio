// I quattro pulsanti di valutazione (Di nuovo, Difficile, Bene, Facile) con sottotitolo e scorciatoie 1-4.
import { useTranslation } from 'react-i18next';
import type { Rating } from '../../core/model';

const RATINGS: Rating[] = [1, 2, 3, 4];

export function RatingBar({
  onRate,
  disabled,
}: {
  onRate: (r: Rating) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="rating" role="group" aria-label={t('study.rating.label')}>
      {RATINGS.map((r) => (
        <button
          key={r}
          type="button"
          className={`button rating__button rating__button--${r}`}
          disabled={disabled}
          aria-keyshortcuts={String(r)}
          onClick={() => onRate(r)}
        >
          <span className="exercise__key" aria-hidden="true">
            {r}
          </span>
          <span className="rating__text">
            <span className="rating__label">{t(`study.rating.${r}`)}</span>
            <span className="rating__hint">{t(`study.ratingHint.${r}`)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
