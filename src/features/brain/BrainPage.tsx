// Brain: scelte (aree, periodo, categorie, interessi, intensità, materiali), preparazione del documento e ritorno a Oggi.
import { reducedMotion } from '../../app/look';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { downloadText, fileStamp } from '../../app/download';
import {
  BRAIN_INTENSITIES,
  BRAIN_MATERIAL_LIST,
  BRAIN_WINDOWS,
  buildBrainAnalysis,
  buildBrainPrompt,
  materialCounts,
} from '../../core/brain';
import type { BrainIntensity, BrainMaterial, BrainWindow } from '../../core/brain';
import { COMPETENCIES } from '../../core/model';
import type { Competency } from '../../core/model';
import { HOME_EXIT_MS } from '../today/blackHoleTiming';

/** Tempo di preparazione del documento (il calcolo è locale: la schermata mostra comunque lo stato). */
const PREPARE_MS = 1200;

export function BrainPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: study } = useRepoQuery((r) => r.loadStudyData(), []);
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  const [competencies, setCompetencies] = useState<Competency[]>([...COMPETENCIES]);
  const [windowDays, setWindowDays] = useState<BrainWindow>(7);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [interests, setInterests] = useState('');
  const [intensity, setIntensity] = useState<BrainIntensity>('medium');
  const [materials, setMaterials] = useState<BrainMaterial[]>([...BRAIN_MATERIAL_LIST]);
  // Il documento è pronto per il testo attuale: ogni modifica delle scelte lo riporta in preparazione.
  const [preparedFor, setPreparedFor] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const toggle = <T extends string>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const analysis = useMemo(
    () =>
      study
        ? buildBrainAnalysis(study, { competencies, windowDays, categoryIds }, new Date())
        : null,
    [study, competencies, windowDays, categoryIds],
  );
  const plan = useMemo(
    () => ({ intensity, materials: materialCounts(intensity, materials) }),
    [intensity, materials],
  );
  const prompt = useMemo(
    () => (analysis ? buildBrainPrompt(analysis, interests.trim(), plan) : ''),
    [analysis, interests, plan],
  );

  // Ogni modifica delle scelte rimette la preparazione in corso; quando finisce compare «Tutto pronto».
  useEffect(() => {
    const id = window.setTimeout(() => setPreparedFor(prompt), PREPARE_MS);
    return () => window.clearTimeout(id);
  }, [prompt]);
  const ready = preparedFor === prompt;

  const backHome = () => {
    if (closing) return;
    const reduce = reducedMotion();
    setClosing(true);
    window.setTimeout(
      () => navigate('/', { state: { spit: true } }),
      reduce ? 0 : HOME_EXIT_MS,
    );
  };

  if (!analysis) return <p>{t('common.loading')}</p>;

  const exportFile = () => {
    downloadText(`brain-${fileStamp()}.md`, `${prompt}\n`, 'text/markdown');
  };

  return (
    <section className={`brain${closing ? ' brain--close' : ' brain--open'}`}>
      <h1 className="sr-only">{t('brain.title')}</h1>
      <p className="muted">{t('brain.intro')}</p>
      <p>
        <Link to="/brain/importa">{t('brain.import')}</Link>
      </p>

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

      <div className="card">
        <h2>{t('brain.intensity')}</h2>
        <div className="toolbar" role="radiogroup" aria-label={t('brain.intensity')}>
          {BRAIN_INTENSITIES.map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={intensity === i}
              className={intensity === i ? 'button' : 'button button--secondary'}
              onClick={() => setIntensity(i)}
            >
              {t(`brain.intensityLevel.${i}`)}
            </button>
          ))}
        </div>

        <h2>{t('brain.materials')}</h2>
        <div className="toolbar" role="group" aria-label={t('brain.materials')}>
          {BRAIN_MATERIAL_LIST.map((m) => (
            <label key={m} className="checkbox-row">
              <input
                type="checkbox"
                checked={materials.includes(m)}
                onChange={() => setMaterials((v) => toggle(v, m))}
              />{' '}
              {t(`brain.material.${m}`)}
            </label>
          ))}
        </div>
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
                {row.retention !== null
                  ? `· ${t('brain.remembered', { percent: Math.round(row.retention * 100) })}`
                  : `· ${t('brain.noReviews')}`}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card" data-testid="brain-status">
        {ready ? (
          <p role="status" className="brain-ready">
            {t('brain.ready')}
          </p>
        ) : (
          <p role="status" className="brain-loading">
            <span className="brain-spinner" aria-hidden="true" />
            {t('brain.preparing')}
          </p>
        )}
        <details>
          <summary>{t('brain.readPrompt')}</summary>
          <pre className="brain-prompt" lang="it">
            {prompt}
          </pre>
        </details>
        <div className="toolbar">
          <button type="button" className="button" disabled={!ready} onClick={exportFile}>
            {t('brain.export')}
          </button>
          <button type="button" className="button button--secondary" onClick={backHome}>
            {t('brain.backHome')}
          </button>
        </div>
        <p className="muted small">{t('brain.exportHint')}</p>
        <ul className="plain-list">
          {(
            [
              'texts',
              'sentences',
              'exercises',
              'grammar',
              'etymology',
              'curiosities',
            ] as const
          ).map((sec) => (
            <li key={sec}>
              <Link to={`/materiale/${sec}`}>{t(`materials.section.${sec}`)}</Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
