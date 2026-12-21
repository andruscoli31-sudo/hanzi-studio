// Riepilogo della rete nella scheda lemma: quanti collegamenti per tipo, e il tasto per aprire l'albero dedicato.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { neighboursOf, NETWORK_KINDS, type NetworkKind } from '../../core/relations';
import type { Lemma, Tag } from '../../core/model';
import { KIND_COLOR } from './networkColors';
import { useNetworkData } from './networkData';

export function RelationsSection({ lemma }: { lemma: Lemma; tags: Tag[] }) {
  const { t } = useTranslation();
  const { items, lookup } = useNetworkData();

  const counts = useMemo(() => {
    const map = new Map<NetworkKind, number>();
    const root = items?.find((i) => i.lemma.id === lemma.id);
    if (!items || !root) return map;
    for (const n of neighboursOf(root, items, lookup)) {
      for (const k of n.kinds) map.set(k, (map.get(k) ?? 0) + 1);
    }
    return map;
  }, [items, lookup, lemma.id]);

  const present = NETWORK_KINDS.filter((k) => counts.has(k));
  const total = present.reduce((sum, k) => sum + (counts.get(k) ?? 0), 0);

  return (
    <section className="card network" aria-labelledby="network-title">
      <h2 id="network-title">{t('network.title')}</h2>
      {items === undefined && <p className="muted">{t('common.loading')}</p>}
      {items !== undefined && present.length === 0 && (
        <p className="muted">{t('network.empty')}</p>
      )}
      {present.length > 0 && (
        <ul
          className="network__summary"
          aria-label={t('network.summaryLabel', { count: total })}
        >
          {present.map((k) => (
            <li
              key={k}
              className="rtree__kind"
              style={{ ['--net' as string]: KIND_COLOR[k] }}
            >
              {t(`network.kind.${k}`)} <b>{counts.get(k)}</b>
            </li>
          ))}
        </ul>
      )}
      <p>
        <Link
          className="button button--secondary"
          to={`/archivio/lemma/${lemma.id}/rete`}
        >
          {t('network.openTree')}
        </Link>
      </p>
    </section>
  );
}
