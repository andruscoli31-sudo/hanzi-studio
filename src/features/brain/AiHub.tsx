// La tua AI: una pagina sola, a cui porta il buco nero. Testo del giorno, contenuti ricevuti, materiale su misura.
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ViewTabs } from '../../app/ViewTabs';
import { AddContentPage } from '../activities/AddContentPage';
import { ContentsPage } from '../activities/ContentsPage';
import { BrainPage } from './BrainPage';

export function AiHub() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const asked = params.get('vista');
  const view = asked === 'contenuti' || asked === 'misura' ? asked : '';
  return (
    <div className="brain brain--open">
      <ViewTabs
        path="/brain"
        label={t('ai.views')}
        current={view}
        views={[
          { key: '', label: t('ai.prepare') },
          { key: 'contenuti', label: t('ai.contents') },
          { key: 'misura', label: t('ai.custom') },
        ]}
      />
      {view === 'contenuti' ? (
        <ContentsPage />
      ) : view === 'misura' ? (
        <BrainPage />
      ) : (
        <AddContentPage />
      )}
    </div>
  );
}
