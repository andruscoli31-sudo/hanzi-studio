// Pagina «Collega»: da una parola si cerca un'altra, si scelgono uno o più tipi di legame e un tag, che va su entrambe le parole.
import { Loading } from '../../app/Quiet';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Network, Search } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { meaningText } from '../../core/lemmaText';
import { SAVED_RELATION_KINDS, type SavedRelationKind } from '../../core/model';
import { DEFAULT_SEARCH } from '../../core/search';
import { KIND_COLOR } from './networkColors';

const MAX_RESULTS = 30;

interface Target {
  id: string;
  simplified: string;
  pinyin: string;
  meaning: string;
}

export function LinkPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const { repo } = useData();
  const { data: detail, reload } = useRepoQuery((r) => r.getLemma(id), [id]);
  const [query, setQuery] = useState('');
  const { data: found } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, query: query.trim() }),
    [query],
  );
  const [target, setTarget] = useState<Target | null>(null);
  const [kinds, setKinds] = useState<Set<SavedRelationKind>>(() => new Set());
  const [tag, setTag] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const results = useMemo(
    () => (found ?? []).filter((item) => item.lemma.id !== id).slice(0, MAX_RESULTS),
    [found, id],
  );

  if (detail === undefined) return <Loading />;
  if (detail === null) return <p>{t('lemma.notFound')}</p>;
  const { lemma } = detail;

  const toggleKind = (k: SavedRelationKind) =>
    setKinds((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const save = async () => {
    if (!target) return;
    const cleanTag = tag.trim();
    if (kinds.size === 0 && !cleanTag) {
      setMessage(t('link.needChoice'));
      return;
    }
    setBusy(true);
    setMessage('');
    let created = 0;
    let existing = 0;
    try {
      for (const k of kinds) {
        try {
          await repo.addLemmaRelation({
            fromId: lemma.id,
            toId: target.id,
            kind: k,
            source: 'manual',
          });
          created++;
        } catch (e) {
          if (e instanceof Error && e.message.includes('già presente')) existing++;
          else throw e;
        }
      }
      if (cleanTag) await repo.addTagToLemmas([lemma.id, target.id], cleanTag);
      const parts = [t('link.done', { created, existing })];
      if (cleanTag) parts.push(t('link.tagDone', { tag: cleanTag.toLowerCase() }));
      setMessage(parts.join(' '));
      setKinds(new Set());
      setTag('');
      reload();
    } catch {
      setMessage(t('network.relationFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card link-page" aria-labelledby="link-title">
      <p>
        <Link className="link-page__back" to={`/archivio/lemma/${lemma.id}`}>
          ← {t('lemma.backToCard')}
        </Link>
      </p>
      <h1 id="link-title" className="link-page__title">
        <Network aria-hidden="true" size={22} /> {t('link.title')}{' '}
        <span className="hanzi" lang="zh-CN">
          {lemma.simplified}
        </span>
      </h1>
      <p className="muted">{t('link.hint')}</p>

      <label className="link-page__label" htmlFor="link-search">
        {t('link.search')}
      </label>
      <div className="link-page__search">
        <Search aria-hidden="true" size={18} />
        <input
          id="link-search"
          type="search"
          className="input"
          value={query}
          placeholder={t('link.searchPlaceholder')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <ul className="link-page__results" aria-label={t('link.results')}>
        {results.map((item) => (
          <li key={item.lemma.id}>
            <button
              type="button"
              className="link-page__result"
              aria-pressed={target?.id === item.lemma.id}
              onClick={() =>
                setTarget({
                  id: item.lemma.id,
                  simplified: item.lemma.simplified,
                  pinyin: item.lemma.pinyin,
                  meaning: meaningText(item.lemma),
                })
              }
            >
              <span className="hanzi" lang="zh-CN">
                {item.lemma.simplified}
              </span>{' '}
              <Pinyin text={item.lemma.pinyin} className="link-page__pinyin" />{' '}
              <span className="muted">{meaningText(item.lemma)}</span>
            </button>
          </li>
        ))}
        {query.trim() && results.length === 0 && (
          <li className="muted">{t('link.noResults')}</li>
        )}
      </ul>

      {target && (
        <div className="link-page__choice">
          <p>
            <b>{t('link.chosen')}</b>{' '}
            <span className="hanzi" lang="zh-CN">
              {lemma.simplified}
            </span>{' '}
            ↔{' '}
            <span className="hanzi" lang="zh-CN">
              {target.simplified}
            </span>{' '}
            <Pinyin text={target.pinyin} className="link-page__pinyin" /> ·{' '}
            {target.meaning}
          </p>

          <p className="link-page__label" id="link-kinds-label">
            {t('link.kinds')}
          </p>
          <div
            className="link-page__pills"
            role="group"
            aria-labelledby="link-kinds-label"
          >
            {SAVED_RELATION_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                className="rmap__pill"
                aria-pressed={kinds.has(k)}
                style={{ '--net': KIND_COLOR[k] } as React.CSSProperties}
                onClick={() => toggleKind(k)}
              >
                <span className="rmap__dot" aria-hidden="true" />
                {t(`network.kind.${k}`)}
              </button>
            ))}
          </div>

          <label className="link-page__label" htmlFor="link-tag">
            {t('link.tag')}
          </label>
          <input
            id="link-tag"
            className="input"
            value={tag}
            placeholder={t('link.tagPlaceholder')}
            onChange={(e) => setTag(e.target.value)}
          />
          {detail.tags.length > 0 && (
            <p className="muted link-page__tags">
              {t('link.currentTags')}: {detail.tags.map((g) => g.name).join(', ')}
            </p>
          )}

          <div className="link-page__actions">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => void save()}
            >
              <Network aria-hidden="true" size={18} /> {t('link.save')}
            </button>
          </div>
          {message && (
            <p role="status" className="link-page__message">
              {message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
