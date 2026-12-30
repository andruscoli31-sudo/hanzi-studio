// Lo stagno (`/stagno`): la carpa che nuota e quattro viste — carpa, negozio, borsellino, stirpe — con «La leggenda» sempre in testata.
import { Loading } from '../../app/Quiet';
import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ScrollText } from 'lucide-react';
import { PageHeading } from '../../app/PageHeading';
import { ViewTabs } from '../../app/ViewTabs';
import { currentForm } from '../../core/pond/mascot';
import type { Look } from '../../core/pond/shop';
import type { PondState } from '../../data/pond';
import { CarpView } from './CarpView';
import { CeremonyGate } from './CeremonyGate';
import { Balance } from './Balance';
import { Legend } from './Legend';
import { LineView } from './LineView';
import { LiveMascot } from './LiveMascot';
import { useSpeech } from './speech';
import { PondScene } from './PondScene';
import { PurseView } from './PurseView';
import { ShopView } from './ShopView';
import { useMascotOn, usePond } from './usePond';

const VIEWS = [
  { key: '', label: 'carp' },
  { key: 'negozio', label: 'shop' },
  { key: 'borsellino', label: 'purse' },
  { key: 'stirpe', label: 'line' },
] as const;

export function PondPage() {
  const { t } = useTranslation();
  const on = useMascotOn();
  const pond = usePond();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.key === (params.get('vista') ?? ''))?.key ?? '';
  const reading = params.get('leggenda') === '1';

  if (on === false) return <Navigate to="/" replace />;
  // Non ancora nata: si comincia dalla leggenda, che la fa nascere.
  if (on && pond === null)
    return (
      <section>
        <h1 className="visually-hidden">{t('pond.title')}</h1>
        <Legend replay={false} onClose={() => navigate('/stagno', { replace: true })} />
      </section>
    );

  const legend = (open: boolean) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (open) next.set('leggenda', '1');
        else next.delete('leggenda');
        return next;
      },
      { replace: true },
    );

  return (
    <section className="pond">
      <PageHeading
        title={t('pond.title')}
        section="stats"
        back="/"
        backLabel={t('pond.back')}
        actions={
          <button type="button" className="pond__legend" onClick={() => legend(true)}>
            <ScrollText aria-hidden="true" size={18} /> {t('pond.legend.title')}
          </button>
        }
      />
      {pond ? <Views pond={pond} view={view} /> : <Loading />}
      {pond && !reading && <CeremonyGate pond={pond} />}
      {reading && pond && <Legend replay onClose={() => legend(false)} />}
    </section>
  );
}

function Views({ pond, view }: { pond: PondState; view: (typeof VIEWS)[number]['key'] }) {
  const { t } = useTranslation();
  const speech = useSpeech();
  /** Aspetto in prova nel negozio, prima di comprare. */
  const [trying, setTrying] = useState<{ look: Look; onScene: boolean } | null>(null);
  const shop = view === 'negozio';
  const tried = shop ? trying : null;
  const { current, progress, generations } = pond;
  const elders = generations
    .filter((g) => g !== current)
    .map(currentForm)
    .reverse();

  return (
    <>
      <ViewTabs
        path="/stagno"
        label={t('pond.views.label')}
        current={view}
        views={VIEWS.map((v) => ({ key: v.key, label: t(`pond.views.${v.label}`) }))}
      />
      {(view === '' || shop) && (
        <div
          className="pond__stage"
          data-compact={shop}
          data-focus={shop && !tried?.onScene ? 'mascot' : 'scene'}
        >
          <PondScene look={tried?.look ?? pond.look} elders={shop ? [] : elders}>
            <LiveMascot
              name={current.name}
              form={progress.form}
              look={tried?.look ?? pond.look}
              scale={progress.scale}
              speech={speech}
              wander={!shop}
            />
          </PondScene>
          <Balance value={pond.balance} />
        </div>
      )}
      {view === '' && <CarpView pond={pond} onSpeak={speech.speak} />}
      {shop && <ShopView pond={pond} onTry={setTrying} onSpeak={speech.speak} />}
      {view === 'borsellino' && <PurseView pond={pond} />}
      {view === 'stirpe' && <LineView pond={pond} />}
    </>
  );
}
