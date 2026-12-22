// Categorie d'errore grammaticale come etichette colorate con sigla cinese (decorativa, fuori dal testo).
import { useTranslation } from 'react-i18next';
import type { GrammarErrorCategory } from '../../core/grammar';
import type { MistakeCategory } from '../../core/catalogo';
import { ERROR_ZH } from './grammarZh';

export function ErrorTag({ category }: { category: MistakeCategory }) {
  const { t } = useTranslation();
  return (
    <span className={`error-tag error-tag--${category}`} data-zh={ERROR_ZH[category]}>
      {t(`grammar.errors.${category}`)}
    </span>
  );
}

/** Più categorie: il testo letto resta «Relazione logica, Ordine sintattico». */
export function ErrorTags({ errors }: { errors: GrammarErrorCategory[] }) {
  return (
    <span className="error-tags">
      {errors.map((e, i) => (
        <span key={e} className="error-tags__item">
          {i > 0 && <span className="sr-only">, </span>}
          <ErrorTag category={e} />
        </span>
      ))}
    </span>
  );
}
