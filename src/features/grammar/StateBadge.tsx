// Etichetta dello stato di ripasso di una struttura: mai studiata, da ripassare o prossima data.
import { useTranslation } from 'react-i18next';
import type { GrammarState } from '../../core/grammar';

export function StateBadge({ state }: { state: GrammarState | undefined }) {
  const { t, i18n } = useTranslation();
  if (!state) return <span className="badge badge--muted">{t('grammar.state.new')}</span>;
  const due = new Date(state.due);
  if (due <= new Date()) return <span className="badge">{t('grammar.state.due')}</span>;
  return (
    <span className="badge badge--muted">
      {t('grammar.state.next', { date: due.toLocaleDateString(i18n.language) })}
    </span>
  );
}
