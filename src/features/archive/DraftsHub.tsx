// Bozze in una pagina sola: parole a cui manca qualcosa, completamento a blocchi con l'AI, parole senza livello HSK.
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ViewTabs } from '../../app/ViewTabs';
import { CompletePage } from './CompletePage';
import { DraftsPage } from './DraftsPage';
import { NoLevelPage } from './NoLevelPage';
import { useToComplete } from './useToComplete';

export function DraftsHub() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const todo = useToComplete();
  const asked = params.get('vista');
  // «arrivi» è la prima scheda, aperta sulle parole arrivate da Interactive.
  const view = asked === 'ai' || asked === 'livello' ? asked : '';
  return (
    <>
      <ViewTabs
        path="/bozze"
        label={t('toComplete.views')}
        current={view}
        views={[
          { key: '', label: t('nav.drafts'), count: todo?.drafts },
          { key: 'ai', label: t('complete.title') },
          { key: 'livello', label: t('noLevel.link'), count: todo?.noLevel },
        ]}
      />
      {view === 'ai' ? (
        <CompletePage />
      ) : view === 'livello' ? (
        <NoLevelPage />
      ) : (
        <DraftsPage />
      )}
    </>
  );
}
