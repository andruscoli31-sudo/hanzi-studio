// Brain: filtri per interessi, aree e periodo; raccolta dati, lettura del prompt ed esportazione in un file Markdown.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { downloadText, fileStamp } from '../../app/download';
import { buildBrainAnalysis, buildBrainPrompt, BRAIN_WINDOWS } from '../../core/brain';
import type { BrainWindow } from '../../core/brain';
import { COMPETENCIES } from '../../core/model';
import type { Competency } from '../../core/model';

export function BrainPage() {
  const { t } = useTranslation();
  useData();
  const { data: study } = useRepoQuery((r) => r.loadStudyData(), []);
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  const [competencies, setCompetencies] = useState<Competency[]>([...COMPETENCIES]);
  const [windowDays, setWindowDays] = useState<BrainWindow>(7);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [interests, setInterests] = useState('');

  const toggle = <T extends string>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const analysis = useMemo(
    () =>
      study
        ? buildBrainAnalysis(study, { competencies, windowDays, categoryIds }, new Date())
        : null,
    [study, competencies, windowDays, categoryIds],
  );
  const prompt = useMemo(
    () => (analysis ? buildBrainPrompt(analysis, interests.trim()) : ''),
    [analysis, interests],
  );

  if (!analysis) return <p>{t('common.loading')}</p>;

  const exportFile = () => {
    downloadText(`brain-${fileStamp()}.md`, `${prompt}\n`, 'text/markdown');
  };

  return (
    <section className="brain">
      <h1>{t('brain.title')}</h1>
      <p className="muted">{t('brain.intro')}</p>

      <div className="card">
        <h2>{t('brain.areas')}</h2>
        <div className="toolbar" role="group" aria-label={t('brain.areas')}>
          {COMPETENCIES.map((c) => (
            <label key={c} className="checkbox-row">
              <input
                type="checkbox"
                checked={competencies.includes(c)}
                onChange={() => setCompetencies((v) => toggle(v, c))}
              />{' '}
              {t(`study.competency.${c}`)}
            </label>
          ))}
        </div>

        <h2>{t('brain.period')}</h2>
        <div className="toolbar" role="radiogroup" aria-label={t('brain.period')}>
          {BRAIN_WINDOWS.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={windowDays === d}
              className={windowDays === d ? 'button' : 'button button--secondary'}
              onClick={() => setWindowDays(d)}
            >
              {t(`brain.window.${d}`)}
            </button>
          ))}
        </div>

        <h2>{t('brain.categories')}</h2>
        {categories.length === 0 ? (
          <p className="muted">{t('brain.noCategories')}</p>
        ) : (
          <div className="toolbar" role="group" aria-label={t('brain.categories')}>
            {categories.map(({ category }) => (
              <label key={category.id} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={categoryIds.includes(category.id)}
                  onChange={() => setCategoryIds((v) => toggle(v, category.id))}
                />{' '}
                {category.name}
              </label>
            ))}
          </div>
        )}

        <label className="field">
          <span className="field__label">{t('brain.interests')}</span>
          <input
            className="input"
            value={interests}
            placeholder={t('brain.interestsHint')}
            onChange={(e) => setInterests(e.target.value)}
          />
        </label>
      </div>

      <div className="card" data-testid="brain-summary">
        <h2>{t('brain.collected')}</h2>
        <p>
          {t('brain.summary', {
            lemmas: analysis.totals.lemmas,
            notStarted: analysis.totals.notStarted,
            learning: analysis.totals.learning,
            diamonds: analysis.totals.diamonds,
            overdue: analysis.overdue,
            reviews: analysis.reviewsLoaded,
          })}
        </p>
        <ul className="plain-list">
          {analysis.competencies.map((c) => {
            const row = analysis.byCompetency[c];
            return (
              <li key={c}>
                {t(`study.competency.${c}`)}: {row.reviews}{' '}
                {row.accuracy !== null
                  ? `· ${Math.round(row.accuracy * 100)}%`
                  : `· ${t('brain.noReviews')}`}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card">
        <details>
          <summary>{t('brain.readPrompt')}</summary>
          <pre className="brain-prompt" lang="it">
            {prompt}
          </pre>
        </details>
        <div className="toolbar">
          <button type="button" className="button" onClick={exportFile}>
            {t('brain.export')}
          </button>
        </div>
        <p className="muted small">{t('brain.exportHint')}</p>
      </div>
    </section>
  );
}
