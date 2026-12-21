// Mappa radiale della rete: la parola al centro, i vicini intorno con linee colorate; i filtri evidenziano un tipo e attenuano il resto; toccare una parola la rende il nuovo centro.
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import { meaningText } from '../../core/lemmaText';
import {
  choose,
  neighboursOf,
  NETWORK_KINDS,
  type Neighbour,
  type NetworkKind,
} from '../../core/relations';
import { useNetworkData } from './networkData';
import { KIND_COLOR } from './networkColors';

const colorVar = (color: string) => ({ '--net': color }) as CSSProperties;

interface Placed {
  neighbour: Neighbour;
  x: number;
  y: number;
}

/**
 * Posizioni in percentuale (0–100) intorno al centro (50, 50).
 * I legami più forti (più tipi in comune) stanno sull'anello interno: sono più vicini.
 * Gli altri stanno sull'anello esterno, alternati per non sovrapporsi.
 */
function place(neighbours: Neighbour[]): Placed[] {
  const sorted = [...neighbours].sort((a, b) => b.kinds.length - a.kinds.length);
  const start = -Math.PI / 2;
  return sorted.map((neighbour, i) => {
    const strong = neighbour.kinds.length > 1;
    const inner = strong || i % 2 === 0;
    const radius = inner ? 34 : 42;
    const angle = start + (i / sorted.length) * Math.PI * 2;
    return {
      neighbour,
      x: 50 + radius * Math.cos(angle),
      y: 50 + radius * Math.sin(angle),
    };
  });
}

export function RelationMap({
  rootId,
  onCenter,
}: {
  rootId: string;
  onCenter?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { items, lookup } = useNetworkData();
  const [centreId, setCentreId] = useState(rootId);
  const [picked, setPicked] = useState<Set<NetworkKind>>(() => new Set());

  const model = useMemo(() => {
    if (!items) return undefined;
    const root = items.find((i) => i.lemma.id === centreId);
    if (!root) return null;
    const all = neighboursOf(root, items, lookup);
    const counts = new Map<NetworkKind, number>();
    for (const n of all) for (const k of n.kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
    return { root, all, counts };
  }, [items, lookup, centreId]);

  if (items === undefined) return <p>{t('common.loading')}</p>;
  if (model === null || model === undefined) return <p>{t('lemma.notFound')}</p>;

  const { root, all, counts } = model;
  const placed = place(choose(all, picked));
  const present = NETWORK_KINDS.filter((k) => counts.has(k));
  const highlighting = picked.size > 0;
  const matches = (kinds: NetworkKind[]) =>
    !highlighting || kinds.some((k) => picked.has(k));

  const togglePick = (k: NetworkKind) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const recentre = (id: string) => {
    setCentreId(id);
    setPicked(new Set());
    onCenter?.(id);
  };

  return (
    <section className="rmap" aria-label={t('network.treeTitle')}>
      <div className="rtree__filters" role="group" aria-label={t('network.filters')}>
        {present.map((k) => (
          <button
            key={k}
            type="button"
            className="rtree__filter"
            aria-pressed={picked.has(k)}
            style={colorVar(KIND_COLOR[k])}
            onClick={() => togglePick(k)}
          >
            <span className="rtree__swatch" aria-hidden="true" />
            {t(`network.kind.${k}`)} <b>{counts.get(k)}</b>
          </button>
        ))}
        {highlighting && (
          <button
            type="button"
            className="rtree__filter rtree__filter--reset"
            onClick={() => setPicked(new Set())}
          >
            {t('network.reset')}
          </button>
        )}
      </div>

      {present.length === 0 && <p className="muted">{t('network.empty')}</p>}
      {all.length > placed.length && (
        <p className="muted rmap__showing">
          {t('network.showing', { shown: placed.length, total: all.length })}
        </p>
      )}

      <div className="rmap__stage">
        <svg className="rmap__lines" viewBox="0 0 100 100" aria-hidden="true">
          {placed.map(({ neighbour, x, y }) => {
            const on = matches(neighbour.kinds);
            return (
              <line
                key={neighbour.lemma.id}
                x1={50}
                y1={50}
                x2={x}
                y2={y}
                stroke={KIND_COLOR[neighbour.kinds[0]!]}
                strokeWidth={neighbour.kinds.length > 1 ? 0.9 : 0.5}
                className={on ? 'rmap__line' : 'rmap__line rmap__line--dim'}
              />
            );
          })}
        </svg>

        {placed.map(({ neighbour, x, y }) => {
          const on = matches(neighbour.kinds);
          const item = items.find((i) => i.lemma.id === neighbour.lemma.id);
          const lemma = item?.lemma ?? neighbour.lemma;
          return (
            <button
              key={neighbour.lemma.id}
              type="button"
              className={`rmap__node${on ? '' : ' rmap__node--dim'}`}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                ...colorVar(KIND_COLOR[neighbour.kinds[0]!]),
              }}
              aria-label={`${lemma.simplified} ${lemma.pinyin}, ${meaningText(lemma)}`}
              onClick={() => recentre(neighbour.lemma.id)}
            >
              <span className="rmap__hanzi hanzi" lang="zh-CN">
                {lemma.simplified}
              </span>
              <Pinyin text={lemma.pinyin} className="rmap__pinyin" />
              <span className="rmap__dots" aria-hidden="true">
                {neighbour.kinds.map((k) => (
                  <span key={k} style={colorVar(KIND_COLOR[k])} />
                ))}
              </span>
            </button>
          );
        })}

        <div className="rmap__centre" style={{ left: '50%', top: '50%' }}>
          <span className="rmap__hanzi hanzi" lang="zh-CN">
            {root.lemma.simplified}
          </span>
          <Pinyin text={root.lemma.pinyin} className="rmap__pinyin" />
        </div>
      </div>
      <p className="muted rmap__hint">{t('network.mapHint')}</p>
      <p className="rmap__open">
        <Link className="rtree__btn" to={`/archivio/lemma/${root.lemma.id}`}>
          {t('network.openCard')}
        </Link>
      </p>
    </section>
  );
}
