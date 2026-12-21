// Mappa della rete: la parola di riferimento al centro, le altre intorno; toccarne una la ingrandisce e la collega al centro con una freccia del colore del tipo, e sotto si aggiungono o tolgono i legami salvati.
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { meaningText } from '../../core/lemmaText';
import type { SavedRelationKind } from '../../core/model';
import {
  choose,
  mergeSavedLinks,
  neighboursOf,
  NETWORK_KINDS,
  SAVED_NETWORK_KINDS,
  scatterLayout,
  type Neighbour,
  type NetworkKind,
  type SavedLink,
} from '../../core/relations';
import { useNetworkData } from './networkData';
import { KIND_COLOR } from './networkColors';

const colorVar = (color: string) => ({ '--net': color }) as CSSProperties;

/** Punta della freccia dal centro (50, 50) verso il nodo selezionato, in unità del riquadro 0–100. */
function arrowPoints(x: number, y: number): string {
  const dx = x - 50;
  const dy = y - 50;
  const d = Math.hypot(dx, dy) || 0.0001;
  const ux = dx / d;
  const uy = dy / d;
  const tip = { x: x - ux * 6, y: y - uy * 6 };
  const base = { x: x - ux * 12, y: y - uy * 12 };
  const side = { x: -uy * 2.4, y: ux * 2.4 };
  return [
    `${tip.x},${tip.y}`,
    `${base.x + side.x},${base.y + side.y}`,
    `${base.x - side.x},${base.y - side.y}`,
  ].join(' ');
}

export function RelationMap({
  rootId,
  onCenter,
}: {
  rootId: string;
  onCenter?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { items, lookup } = useNetworkData();
  const { data: savedRelations, reload } = useRepoQuery(
    (r) => r.listLemmaRelations(),
    [],
  );
  const [centreId, setCentreId] = useState(rootId);
  const [picked, setPicked] = useState<Set<NetworkKind>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const model = useMemo(() => {
    if (!items || !savedRelations) return undefined;
    const root = items.find((i) => i.lemma.id === centreId);
    if (!root) return null;
    const lemmaById = new Map(items.map((i) => [i.lemma.id, i.lemma]));
    const computed = neighboursOf(root, items, lookup);
    const saved: SavedLink[] = savedRelations.map((r) => ({
      id: r.id,
      fromId: r.fromId,
      toId: r.toId,
      kind: r.kind,
    }));
    const all = mergeSavedLinks(centreId, computed, saved, lemmaById);
    const counts = new Map<NetworkKind, number>();
    for (const n of all) for (const k of n.kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
    return { root, all, counts, saved, lemmaById };
  }, [items, lookup, savedRelations, centreId]);

  if (items === undefined || savedRelations === undefined)
    return <p>{t('common.loading')}</p>;
  if (model === null || model === undefined) return <p>{t('lemma.notFound')}</p>;

  const { root, all, counts, saved, lemmaById } = model;
  const shown = choose(all, picked);
  const layout = scatterLayout(shown.map((n) => n.lemma.id));
  const present = NETWORK_KINDS.filter((k) => counts.has(k));
  const highlighting = picked.size > 0;
  const matches = (kinds: NetworkKind[]) =>
    !highlighting || kinds.some((k) => picked.has(k));

  const selected: Neighbour | undefined = shown.find((n) => n.lemma.id === selectedId);
  const selectedPos = selected ? layout.get(selected.lemma.id) : undefined;
  const linksWithSelected = selected
    ? saved.filter(
        (r) =>
          (r.fromId === centreId && r.toId === selected.lemma.id) ||
          (r.toId === centreId && r.fromId === selected.lemma.id),
      )
    : [];

  const togglePick = (k: NetworkKind) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const recentre = (id: string) => {
    setCentreId(id);
    setSelectedId(null);
    setPicked(new Set());
    setError(null);
    onCenter?.(id);
  };

  const addLink = async (kind: SavedRelationKind) => {
    if (!selected) return;
    setError(null);
    try {
      await repo.addLemmaRelation({
        fromId: centreId,
        toId: selected.lemma.id,
        kind,
        source: 'manual',
      });
      reload();
    } catch (e) {
      const duplicate = e instanceof Error && e.message.includes('già presente');
      setError(duplicate ? t('network.relationExists') : t('network.relationFailed'));
    }
  };

  const removeLink = async (id: string) => {
    setError(null);
    try {
      await repo.archiveLemmaRelation(id);
      reload();
    } catch {
      setError(t('network.relationFailed'));
    }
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
      {all.length > shown.length && (
        <p className="muted rmap__showing">
          {t('network.showing', { shown: shown.length, total: all.length })}
        </p>
      )}

      <div className="rmap__stage">
        <svg className="rmap__lines" viewBox="0 0 100 100" aria-hidden="true">
          {shown.map((n) => {
            const pos = layout.get(n.lemma.id);
            if (!pos) return null;
            const on = matches(n.kinds);
            const isSel = n.lemma.id === selectedId;
            const colour = KIND_COLOR[n.kinds[0]!];
            return (
              <g key={n.lemma.id} className={on ? undefined : 'rmap__line--dim'}>
                <line
                  x1={50}
                  y1={50}
                  x2={pos.x}
                  y2={pos.y}
                  stroke={colour}
                  strokeWidth={isSel ? 1.1 : n.kinds.length > 1 ? 0.7 : 0.4}
                  className="rmap__line"
                />
                {isSel && <polygon points={arrowPoints(pos.x, pos.y)} fill={colour} />}
              </g>
            );
          })}
        </svg>

        {shown.map((n) => {
          const pos = layout.get(n.lemma.id);
          if (!pos) return null;
          const on = matches(n.kinds);
          const isSel = n.lemma.id === selectedId;
          const lemma = lemmaById.get(n.lemma.id) ?? n.lemma;
          return (
            <button
              key={n.lemma.id}
              type="button"
              className={`rmap__node${on ? '' : ' rmap__node--dim'}${isSel ? ' rmap__node--selected' : ''}`}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                ...colorVar(KIND_COLOR[n.kinds[0]!]),
              }}
              aria-pressed={isSel}
              aria-label={`${lemma.simplified} ${lemma.pinyin}, ${meaningText(lemma)}`}
              onClick={() => setSelectedId(isSel ? null : n.lemma.id)}
            >
              <span className="rmap__hanzi hanzi" lang="zh-CN">
                {lemma.simplified}
              </span>
              <Pinyin text={lemma.pinyin} className="rmap__pinyin" />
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

      {selected && selectedPos && (
        <div className="rmap__panel card">
          <p>
            <b className="hanzi" lang="zh-CN">
              {selected.lemma.simplified}
            </b>{' '}
            <Pinyin text={selected.lemma.pinyin} className="rmap__pinyin" /> ·{' '}
            {meaningText(selected.lemma)}
          </p>
          <div className="rmap__actions">
            <button
              type="button"
              className="rtree__btn"
              onClick={() => recentre(selected.lemma.id)}
            >
              {t('network.makeCentre')}
            </button>
            <Link className="rtree__btn" to={`/archivio/lemma/${selected.lemma.id}`}>
              {t('network.openCard')}
            </Link>
          </div>
          <p className="rmap__addLabel muted">{t('network.addRelation')}</p>
          <div className="rmap__actions">
            {SAVED_NETWORK_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                className="rtree__filter"
                style={colorVar(KIND_COLOR[k])}
                onClick={() => void addLink(k)}
              >
                <span className="rtree__swatch" aria-hidden="true" />
                {t(`network.kind.${k}`)}
              </button>
            ))}
          </div>
          {linksWithSelected.length > 0 && (
            <ul className="rmap__saved">
              {linksWithSelected.map((r) => (
                <li key={r.id} style={colorVar(KIND_COLOR[r.kind])}>
                  <span className="rtree__swatch" aria-hidden="true" />{' '}
                  {t(`network.kind.${r.kind}`)}{' '}
                  <button
                    type="button"
                    className="rtree__btn"
                    onClick={() => void removeLink(r.id)}
                  >
                    {t('network.removeRelation')}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <p role="alert" className="rmap__error">
              {error}
            </p>
          )}
        </div>
      )}
      {!selected && <p className="muted rmap__hint">{t('network.selectHint')}</p>}

      <p className="rmap__open">
        <Link className="rtree__btn" to={`/archivio/lemma/${root.lemma.id}`}>
          {t('network.openCard')}
        </Link>
      </p>
    </section>
  );
}
