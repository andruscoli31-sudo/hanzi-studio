// Scheda lemma: tutti i campi, rete di parole, ascolto, frasi d'esempio, audio personali e cronologia degli eventi.
import { Loading } from '../../app/Quiet';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pencil, Archive, ArchiveRestore, Network } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { AudioSection } from './AudioSection';
import { ExamplesSection } from './ExamplesSection';
import { HistorySection } from './HistorySection';
import { ConfusedPairs } from '../stats/ConfusedPairs';
import { RelationsSection } from './RelationsSection';
import { categoryLabel } from './labels';
import { meaningText } from '../../core/lemmaText';
import { ZhNote } from '../../app/ZhNote';
import { EncountersSection } from '../bridge/EncountersSection';
import { InteractiveLink } from '../bridge/InteractiveLink';

export function LemmaDetailPage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const { repo } = useData();
  const { data: details } = useRepoQuery((r) => r.getLemma(id), [id]);
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);

  if (details === undefined) return <Loading />;
  if (details === null) {
    return (
      <section>
        <h1>{t('lemma.notFound')}</h1>
        <Link to="/archivio">{t('lemma.backToArchive')}</Link>
      </section>
    );
  }
  const { lemma, tags } = details;
  const date = (iso: string) => new Date(iso).toLocaleString(i18n.language);

  return (
    <article aria-labelledby="lemma-title">
      <p>
        <Link to="/archivio" className="back-link">
          ← {t('lemma.backToArchive')}
        </Link>
      </p>
      <header className="card lemma-head">
        <span className="lemma-head__ghost" aria-hidden="true" lang="zh-CN">
          {lemma.simplified}
        </span>
        {lemma.hskLevel !== null && (
          <span className="seal lemma-head__seal" aria-hidden="true">
            HSK
            <br />
            {lemma.hskLevel}
          </span>
        )}
        <h1 id="lemma-title" className="lemma-head__hanzi hanzi" lang="zh-CN">
          {lemma.simplified}
        </h1>
        <Pinyin text={lemma.pinyin} className="lemma-head__pinyin" />
        {meaningText(lemma) && (
          <p
            className="lemma-head__meaning"
            data-meaning={meaningText(lemma)}
            aria-hidden="true"
          />
        )}
        {lemma.archived && <p className="badge badge--muted">{t('archive.archived')}</p>}
        <div className="toolbar">
          <AudioSection.ListenButton lemmaId={lemma.id} text={lemma.simplified} />
          <Link
            to={`/archivio/lemma/${lemma.id}/modifica`}
            className="button button--secondary"
          >
            <Pencil aria-hidden="true" size={18} /> {t('lemma.edit')}
          </Link>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void repo.setArchived(lemma.id, !lemma.archived)}
          >
            {lemma.archived ? (
              <>
                <ArchiveRestore aria-hidden="true" size={18} /> {t('lemma.unarchive')}
              </>
            ) : (
              <>
                <Archive aria-hidden="true" size={18} /> {t('lemma.archive')}
              </>
            )}
          </button>
          <Link
            to={`/archivio/lemma/${lemma.id}/collega`}
            className="button button--secondary"
          >
            <Network aria-hidden="true" size={18} /> {t('lemma.link')}
          </Link>
          <InteractiveLink zh={lemma.simplified} />
        </div>
      </header>

      <section className="card" aria-labelledby="fields-title">
        <h2 id="fields-title">
          {t('lemma.details')} <ZhNote text="档案" />
        </h2>
        <dl className="info-list">
          <dt>{t('lemma.meaningsIt')}</dt>
          <dd>
            <ol className="meanings">
              {lemma.meaningsIt.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ol>
          </dd>
          {lemma.meaningsEn.length > 0 && (
            <>
              <dt>{t('lemma.meaningsEn')}</dt>
              <dd>
                <ol className="meanings" lang="en">
                  {lemma.meaningsEn.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ol>
              </dd>
            </>
          )}
          <dt>{t('lemma.pinyinNumeric')}</dt>
          <dd className="mono">{lemma.pinyinNumeric}</dd>
          <dt>{t('lemma.partOfSpeech')}</dt>
          <dd>{lemma.partOfSpeech ? t(`pos.${lemma.partOfSpeech}`) : '—'}</dd>
          <dt>{t('lemma.hskLevel')}</dt>
          <dd>
            {lemma.hskLevel ? `HSK ${lemma.hskLevel}` : '—'}
            {lemma.hskState === 'fuori lista' && (
              <>
                {' '}
                <span className="badge badge--muted" title={t('hsk.outOfListHint')}>
                  {t('archive.outOfList')}
                </span>
              </>
            )}
          </dd>
          <dt>{t('lemma.category')}</dt>
          <dd>
            {categoryLabel(
              categories.map((c) => c.category),
              lemma.categoryId,
            ) || '—'}
          </dd>
          <dt>{t('lemma.tags')}</dt>
          <dd>
            {tags.length
              ? tags.map((tag) => (
                  <span key={tag.id} className="tag">
                    #{tag.name}
                  </span>
                ))
              : '—'}
          </dd>
          <dt>{t('lemma.notes')}</dt>
          <dd className="prewrap">{lemma.notes || '—'}</dd>
          <dt>{t('lemma.createdAt')}</dt>
          <dd>{date(lemma.createdAt)}</dd>
          <dt>{t('lemma.updatedAt')}</dt>
          <dd>{date(lemma.updatedAt)}</dd>
          <dt>{t('lemma.id')}</dt>
          <dd className="mono small">{lemma.id}</dd>
        </dl>
      </section>

      <EncountersSection zh={lemma.simplified} />

      <ConfusedPairs lemmaId={lemma.id} />

      <RelationsSection lemma={lemma} tags={tags} />

      <ExamplesSection lemma={lemma} />
      <AudioSection lemmaId={lemma.id} />
      <HistorySection lemmaId={lemma.id} />
      <p className="small">
        <Link to={`/aiuto/problema?parola=${encodeURIComponent(lemma.simplified)}`}>
          {t('help.reportWord')}
        </Link>
      </p>
    </article>
  );
}
