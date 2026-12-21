// Sezione «Rete» della scheda lemma: parole collegate per carattere, componente, pronuncia, campo e categoria, calcolate al volo.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { DEFAULT_SEARCH } from '../../core/search';
import { meaningText } from '../../core/lemmaText';
import {
  FIELD_TAG_PREFIX,
  networkOf,
  type CharComponents,
  type ComponentLookup,
  type NetworkKind,
} from '../../core/relations';
import type { Lemma, Tag } from '../../core/model';
import {
  etymologyEntry,
  cachedEtymologyIndex,
  loadEtymologyIndex,
} from '../../data/etymologyIndex';
import type { EtymologyIndex } from '../../data/etymologyIndex';
import { categoryLabel } from './labels';

const HAN = /^\p{Script=Han}$/u;

/** Componenti da Make Me a Hanzi: indice 2 = semantico, indice 1 = fonetico; solo caratteri cinesi. */
function lookupFrom(index: EtymologyIndex | null): ComponentLookup {
  return (ch) => {
    if (!index) return null;
    const e = etymologyEntry(index, ch);
    if (!e) return null;
    const han = (v: string | null) => (v && HAN.test(v) ? v : null);
    const parts: CharComponents = { semantic: han(e[2]), phonetic: han(e[1]) };
    return parts;
  };
}

export function RelationsSection({ lemma, tags }: { lemma: Lemma; tags: Tag[] }) {
  const { t } = useTranslation();
  const { data: active } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
    [],
  );
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  const [index, setIndex] = useState<EtymologyIndex | null>(cachedEtymologyIndex());

  useEffect(() => {
    let alive = true;
    void loadEtymologyIndex().then((idx) => {
      if (alive) setIndex(idx);
    });
    return () => {
      alive = false;
    };
  }, []);

  const groups = useMemo(() => {
    if (!active) return [];
    const others = active.map((item) => ({
      lemma: item.lemma,
      tagNames: item.tags.map((tg) => tg.name),
    }));
    return networkOf(
      { lemma, tagNames: tags.map((tg) => tg.name) },
      others,
      lookupFrom(index),
    );
  }, [active, lemma, tags, index]);

  const catLemmas = categories.map((c) => c.category);

  const shownValue = (kind: NetworkKind, value: string): string => {
    if (kind === 'sameCategory') return categoryLabel(catLemmas, value);
    if (kind === 'sameField') return value.slice(FIELD_TAG_PREFIX.length);
    return value;
  };

  return (
    <section className="card network" aria-labelledby="network-title">
      <h2 id="network-title">{t('network.title')}</h2>
      <p className="muted">{t('network.hint')}</p>
      {!index && <p className="muted">{t('network.loadingParts')}</p>}
      {active !== undefined && groups.length === 0 && <p>{t('network.empty')}</p>}
      {groups.map((group) => (
        <div key={group.kind} className={`network__group network__group--${group.kind}`}>
          <h3 className="network__kind">
            {t(`network.kind.${group.kind}`)}{' '}
            <span className="muted">({group.links.length})</span>
          </h3>
          <ul className="network__list">
            {group.links.map((link) => (
              <li key={link.lemma.id}>
                <Link to={`/archivio/lemma/${link.lemma.id}`} className="network__chip">
                  <span className="hanzi network__hanzi" lang="zh-CN">
                    {link.lemma.simplified}
                  </span>
                  <Pinyin text={link.lemma.pinyin} className="network__pinyin" />
                  <span className="network__meaning">{meaningText(link.lemma)}</span>
                  {link.shared.length > 0 &&
                    group.kind !== 'homophone' &&
                    group.kind !== 'sameSyllables' && (
                      <span className="network__shared">
                        {link.shared.map((v) => shownValue(group.kind, v)).join(' · ')}
                      </span>
                    )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
