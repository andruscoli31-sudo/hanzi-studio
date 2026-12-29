// Allenamento: scelta delle modalità, dei nuovi lemmi e della categoria di partenza, poi avvio della sessione.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { useStudySettings } from '../../app/useStudySettings';
import { COMPETENCIES } from '../../core/model';
import type { Competency } from '../../core/model';
import { categoryLabel, categoryTree } from '../archive/labels';

/** Carattere decorativo di ogni modalità e di ogni attività (nascosto agli screen reader). */
const MODE_ZH: Record<Competency, string> = {
  recognition: '认',
  recall: '忆',
  listening: '听',
  pinyin: '拼',
  cloze: '填',
  writing: '写',
  production: '打',
};

function Zh({ text }: { text: string }) {
  return (
    <span className="train-zh" aria-hidden="true" lang="zh-CN">
      {text}
    </span>
  );
}

export function TrainPage() {
  const { t } = useTranslation();
  const { settings } = useStudySettings();
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  // Scelte dell'utente; finché non tocca nulla valgono le modalità attive in Impostazioni.
  const [picked, setPicked] = useState<Competency[] | null>(null);
  const [includeNew, setIncludeNew] = useState(true);
  const [categoryId, setCategoryId] = useState('');

  if (!settings) return <p>{t('common.loading')}</p>;
  const selected = picked ?? settings.competencies;
  const toggle = (c: Competency) =>
    setPicked(selected.includes(c) ? selected.filter((x) => x !== c) : [...selected, c]);

  const query = new URLSearchParams({
    modo: 'allenamento',
    c: COMPETENCIES.filter((c) => selected.includes(c)).join(','),
    nuovi: includeNew ? '1' : '0',
  });
  if (categoryId) query.set('cat', categoryId);
  const all = categories.map((c) => c.category);

  return (
    <section>
      <h1 className="sr-only">{t('train.title')}</h1>
      <p>{t('train.intro')}</p>

      <fieldset className="card train-modes">
        <legend className="field__label">
          {t('train.modes')}
          <span className="train-modes__count" aria-hidden="true">
            {t('train.modesCount', {
              count: selected.length,
              total: COMPETENCIES.length,
            })}
          </span>
        </legend>
        <ul className="plain-list train-modes__grid">
          {COMPETENCIES.map((c) => (
            <li key={c}>
              <label className="train-mode">
                <input
                  type="checkbox"
                  checked={selected.includes(c)}
                  onChange={() => toggle(c)}
                />
                <Zh text={MODE_ZH[c]} />
                <span className="train-mode__text">
                  <b>{t(`study.competency.${c}`)}</b>
                  <span className="sr-only"> — </span>
                  <span className="muted">{t(`study.competencyHint.${c}`)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        {selected.length === 0 && <p role="alert">{t('train.selectOne')}</p>}
      </fieldset>

      <div className="card">
        <label className="settings-check train-new">
          <input
            type="checkbox"
            checked={includeNew}
            onChange={(e) => setIncludeNew(e.target.checked)}
          />
          {t('train.includeNew', { count: settings.newCardsPerDay })}
        </label>
        <div className="field">
          <label className="field__label" htmlFor="train-category">
            {t('train.category')}
          </label>
          <select
            id="train-category"
            className="input"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">{t('train.categoryNone')}</option>
            {categoryTree(categories).map(({ category, depth }) => (
              <option key={category.id} value={category.id}>
                {depth ? '— ' : ''}
                {categoryLabel(all, category.id)}
              </option>
            ))}
          </select>
          <p className="field__hint">{t('train.categoryHelp')}</p>
        </div>
      </div>

      {selected.length > 0 ? (
        <Link className="button" to={`/allenamento/sessione?${query.toString()}`}>
          {t('train.start')}
        </Link>
      ) : (
        <button type="button" className="button" disabled>
          {t('train.start')}
        </button>
      )}

      <h2 className="train-toc__title">
        {t('train.more')}
        <Zh text="练" />
      </h2>
      <div className="train-toc">
        <div className="card">
          <h2>
            {t('train.listening.title')}
            <Zh text="听" />
          </h2>
          <p>{t('train.listening.text')}</p>
          <Link className="button button--secondary" to="/allenamento/ascolto">
            {t('train.listening.open')}
          </Link>
        </div>

        <div className="card">
          <h2>
            {t('train.grammar.title')}
            <Zh text="法" />
          </h2>
          <p>{t('train.grammar.text')}</p>
          <Link className="button button--secondary" to="/allenamento/grammatica">
            {t('train.grammar.open')}
          </Link>
        </div>

        <div className="card">
          <h2>
            {t('train.extra.title')}
            <Zh text="复" />
          </h2>
          <p>{t('train.extra.text', { count: settings.extraPerDay })}</p>
          <p className="muted small">
            {t(
              settings.extraUpdatesState
                ? 'train.extra.updates'
                : 'train.extra.noUpdates',
            )}
          </p>
          <Link
            className="button button--secondary"
            to="/allenamento/sessione?modo=extra"
          >
            {t('train.extra.start')}
          </Link>
        </div>

        <div className="card">
          <h2>
            {t('train.writing.title')}
            <Zh text="笔" />
          </h2>
          <p>{t('train.writing.intro')}</p>
          <Link className="button" to="/allenamento/scrittura">
            {t('train.writing.open')}
          </Link>
        </div>

        <div className="card">
          <h2>
            {t('train.immersion.title')}
            <Zh text="读" />
          </h2>
          <p>{t('train.immersion.text')}</p>
          <Link className="button button--secondary" to="/immersione">
            {t('train.immersion.open')}
          </Link>
        </div>

        <div className="card">
          <h2>
            {t('train.production.title')}
            <Zh text="文" />
          </h2>
          <p>{t('train.production.text')}</p>
          <Link
            className="button button--secondary"
            to="/allenamento/sessione?modo=allenamento&c=production&nuovi=0"
          >
            {t('train.production.start')}
          </Link>
        </div>
        <div className="card" data-testid="train-soon">
          <h2>
            {t('train.soon.title')}
            <Zh text="待" />
          </h2>
          <ul className="plain-list">
            {['match', 'quiz', 'translation', 'sentences'].map((k) => (
              <li key={k}>
                {t(`train.soon.${k}`)}{' '}
                <span className="muted">— {t('train.soon.inArrival')}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
