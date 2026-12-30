// Pagina di un'attività aperta dalla Home o dall'archivio dei contenuti.
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { useToday } from '../../app/useToday';
import { ActivityClosing } from './ActivityClosing';
import { ActivityRunner } from './ActivityRunner';

export function ActivityPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const today = useToday();
  const { data: row } = useRepoQuery((r) => r.getActivity(id), [id]);
  const canPostpone = row?.shelf === 'today' && row.progress?.laterOn !== today;
  return (
    <ActivityRunner
      key={id}
      id={id}
      onLater={canPostpone ? () => navigate('/') : undefined}
      closing={(progress) => (
        <ActivityClosing progress={progress}>
          <Link className="button" to="/">
            {t('activities.home')}
          </Link>
          <Link className="button button--secondary" to="/brain?vista=contenuti">
            {t('activities.all')}
          </Link>
        </ActivityClosing>
      )}
    />
  );
}
