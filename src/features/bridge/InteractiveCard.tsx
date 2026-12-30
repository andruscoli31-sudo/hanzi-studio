// Home: un solo riquadro per Interactive, con il contenuto consigliato oggi, l'invito alle novità e quante parole aspettano una risposta.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Pinyin } from '../../app/Pinyin';
import { useBridgeQuery } from '../../app/useBridge';
import { COMUNI_PREDEFINITE, leggiComuni } from '../../ponte/comuni';
import { linkContenuto, PERCORSO_INTERACTIVE } from '../../ponte/contratto';
import { hereUrl } from './here';
import { MoonGate } from './InteractiveLink';
import { NewsCard } from './NewsTour';

export function InteractiveCard() {
  const { t } = useTranslation();
  const data = useBridgeQuery(
    async (b) => ({
      show: await b.showcase(),
      count: await b.countPending(),
      minutes: await b.minutesToday(),
    }),
    [],
  );
  if (!data) return null;
  const pick = data.show?.voci[0];
  const target = (leggiComuni() ?? COMUNI_PREDEFINITE).minuti;
  const href = pick ? linkContenuto(pick.id, {}, hereUrl()) : PERCORSO_INTERACTIVE;
  return (
    <section
      className="from-interactive"
      aria-labelledby="from-interactive-title"
      data-testid="interactive-card"
    >
      <h2 id="from-interactive-title" className="from-interactive__kicker">
        <MoonGate size={18} /> {t('bridge.home.title')}
      </h2>
      <a className={`from-interactive__pick${pick?.img ? ' has-image' : ''}`} href={href}>
        {pick?.img && (
          <img
            src={pick.img}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        )}
        <span className="from-interactive__text">
          {pick ? (
            <>
              <strong lang="zh-CN">{pick.titolo}</strong>
              {pick.pinyin && (
                <Pinyin text={pick.pinyin} className="from-interactive__pinyin" />
              )}
              <span>
                {pick.editore}
                {pick.percento > 0 &&
                  ` · ${t('bridge.home.known', { percent: Math.round(pick.percento) })}`}
              </span>
            </>
          ) : (
            <>
              <strong>{t('bridge.home.invite')}</strong>
              <span>{t('bridge.home.inviteText')}</span>
            </>
          )}
        </span>
        <ArrowRight aria-hidden="true" size={20} />
      </a>
      {data.show && target > 0 && (
        <p className="from-interactive__minutes">
          <meter
            min={0}
            max={target}
            value={Math.min(target, data.minutes)}
            aria-hidden="true"
          />
          {t('bridge.home.minutes', { done: Math.round(data.minutes), target })}
        </p>
      )}
      {data.count > 0 && (
        <Link className="from-interactive__arrivals" to="/bozze?vista=arrivi">
          <b>{data.count}</b> {t('bridge.home.arrivals', { count: data.count })}
        </Link>
      )}
      <NewsCard />
    </section>
  );
}
