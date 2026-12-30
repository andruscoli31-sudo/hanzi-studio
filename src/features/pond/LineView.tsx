// Vista «Stirpe»: le forme raggiunte e quelle da scoprire, e i draghi delle generazioni passate. Toccando una forma se ne rivede la festa.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import { FORMS, FORM_INFO, currentForm } from '../../core/pond/mascot';
import type { MascotForm, MascotGeneration } from '../../core/pond/mascot';
import type { PondState } from '../../data/pond';
import { Ceremony } from './Ceremony';
import { MascotIcon } from './Mascot';
import { useLevelName } from './usePond';

export function LineView({ pond }: { pond: PondState }) {
  const { t, i18n } = useTranslation();
  const levelName = useLevelName();
  const [again, setAgain] = useState<{ g: MascotGeneration; form: MascotForm } | null>(
    null,
  );
  const { current, generations, look } = pond;
  const elders = generations.filter((g) => g !== current).reverse();
  const date = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleDateString(i18n.language, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '';
  return (
    <div className="line-view">
      <h2>{t('pond.line.now')}</h2>
      <ul className="line-view__forms">
        {FORMS.map((form) => {
          const reached = current.reached[form];
          return (
            <li key={form} data-reached={!!reached}>
              {reached ? (
                <button
                  type="button"
                  aria-label={t('pond.line.again', { form: t(`pond.form.${form}`) })}
                  onClick={() => setAgain({ g: current, form })}
                >
                  <MascotIcon form={form} look={look} />
                </button>
              ) : (
                <span className="line-view__shadow">
                  <MascotIcon form={form} />
                </span>
              )}
              {reached ? (
                <p>
                  <span lang="zh-CN" className="hanzi">
                    {FORM_INFO[form].zh}
                  </span>
                  <Pinyin text={FORM_INFO[form].pinyin} />
                  <span>{t(`pond.form.${form}`)}</span>
                  <small className="muted">
                    {t('pond.line.since', { date: date(reached.at) })}
                  </small>
                </p>
              ) : (
                <p className="muted">{t('pond.line.unknown')}</p>
              )}
            </li>
          );
        })}
      </ul>
      <h2>{t('pond.line.elders')}</h2>
      {elders.length ? (
        <ul className="line-view__elders">
          {elders.map((g) => {
            const form = currentForm(g);
            return (
              <li key={g.id}>
                <button
                  type="button"
                  aria-label={t('pond.line.again', { form: g.name })}
                  onClick={() => setAgain({ g, form })}
                >
                  <MascotIcon form={form} />
                </button>
                <p>
                  <b>{g.name}</b>
                  <span>
                    {t('pond.line.generation', { n: g.generation })} ·{' '}
                    {levelName(g.level)}
                  </span>
                  <small className="muted">
                    {t(`pond.form.${form}`)}{' '}
                    {t('pond.line.since', { date: date(g.reached[form]?.at) })}
                  </small>
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">{t('pond.line.noElders')}</p>
      )}
      {again && (
        <Ceremony
          name={again.g.name}
          form={again.form}
          look={again.g === current ? look : undefined}
          onClose={() => setAgain(null)}
        />
      )}
    </div>
  );
}
