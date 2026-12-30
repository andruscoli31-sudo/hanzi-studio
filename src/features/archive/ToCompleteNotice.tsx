// Archivio: avviso con ciò che resta da completare. Se non manca nulla non compare.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ClipboardList } from 'lucide-react';
import { useToComplete } from './useToComplete';

export function ToCompleteNotice() {
  const { t } = useTranslation();
  const todo = useToComplete();
  if (!todo) return null;
  const { drafts, arrivals, noLevel, incomplete } = todo;
  const parts = [
    drafts && t('toComplete.drafts', { count: drafts }),
    arrivals && t('toComplete.arrivals', { count: arrivals }),
    noLevel && t('toComplete.noLevel', { count: noLevel }),
  ].filter(Boolean);
  // Senza bozze resta solo ciò che è facoltativo, per esempio la frase di esempio.
  if (!parts.length && incomplete)
    parts.push(t('toComplete.incomplete', { count: incomplete }));
  if (!parts.length) return null;
  const to = drafts || arrivals ? '/bozze' : `/bozze?vista=${noLevel ? 'livello' : 'ai'}`;
  return (
    <Link to={to} className="to-complete" data-testid="to-complete">
      <ClipboardList aria-hidden="true" size={22} />
      <span>
        <b>{t('toComplete.title')}</b>
        <span>{parts.join(' · ')}</span>
      </span>
      <ArrowRight aria-hidden="true" size={20} />
    </Link>
  );
}
