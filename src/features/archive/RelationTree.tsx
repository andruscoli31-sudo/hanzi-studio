// Albero della rete di parole: la parola al centro, i vicini si aprono un livello alla volta, con filtri per tipo e collegamenti colorati con frecce.
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import { meaningText } from '../../core/lemmaText';
import {
  neighboursOf,
  NETWORK_KINDS,
  type NetworkItem,
  type NetworkKind,
} from '../../core/relations';
import { useNetworkData } from './networkData';
import { KIND_COLOR } from './networkColors';

const colorVar = (color: string) => ({ '--net': color }) as CSSProperties;

function KindChip({ kind }: { kind: NetworkKind }) {
  const { t } = useTranslation();
  return (
    <span className="rtree__kind" style={colorVar(KIND_COLOR[kind])}>
      {t(`network.kind.${kind}`)}
    </span>
  );
}

interface Ctx {
  items: NetworkItem[];
  byId: Map<string, NetworkItem>;
  lookup: ReturnType<typeof useNetworkData>['lookup'];
  enabled: ReadonlySet<NetworkKind>;
  open: ReadonlySet<string>;
  toggle: (key: string) => void;
  onCenter: (id: string) => void;
}

function TreeNode({
  item,
  path,
  ctx,
  root = false,
}: {
  item: NetworkItem;
  path: string[];
  ctx: Ctx;
  root?: boolean;
}) {
  const { t } = useTranslation();
  const key = path.join('>');
  const isOpen = ctx.open.has(key);
  const children = isOpen
    ? neighboursOf(item, ctx.items, ctx.lookup, ctx.enabled).filter(
        (n) => !path.includes(n.lemma.id),
      )
    : [];

  return (
    <div className={`rtree__node${root ? ' rtree__node--root' : ''}`}>
      <div className="rtree__card">
        <span className="rtree__hanzi hanzi" lang="zh-CN">
          {item.lemma.simplified}
        </span>
        <div className="rtree__info">
          <Pinyin text={item.lemma.pinyin} className="rtree__pinyin" />
          <span className="rtree__meaning">{meaningText(item.lemma)}</span>
        </div>
        <div className="rtree__actions">
          <button
            type="button"
            className="rtree__btn"
            aria-expanded={isOpen}
            onClick={() => ctx.toggle(key)}
          >
            {isOpen ? t('network.collapse') : t('network.expand')}
          </button>
          {!root && (
            <button
              type="button"
              className="rtree__btn"
              onClick={() => ctx.onCenter(item.lemma.id)}
            >
              {t('network.center')}
            </button>
          )}
          <Link className="rtree__btn" to={`/archivio/lemma/${item.lemma.id}`}>
            {t('network.openCard')}
          </Link>
        </div>
      </div>
      {isOpen && (
        <ul className="rtree__children">
          {children.length === 0 && (
            <li className="rtree__empty">{t('network.noneFiltered')}</li>
          )}
          {children.map((c) => (
            <li
              key={c.lemma.id}
              className="rtree__child"
              style={colorVar(KIND_COLOR[c.kinds[0]!])}
            >
              <div className="rtree__edge">
                <span className="rtree__arrow" aria-hidden="true">
                  →
                </span>
                {c.kinds.map((k) => (
                  <KindChip key={k} kind={k} />
                ))}
              </div>
              <TreeNode
                item={ctx.byId.get(c.lemma.id) ?? { lemma: c.lemma, tagNames: [] }}
                path={[...path, c.lemma.id]}
                ctx={ctx}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Albero della rete a partire da una parola. Il centro cambia con «Centra» (onCenter). */
export function RelationTree({
  rootId,
  onCenter,
}: {
  rootId: string;
  onCenter: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { items, lookup } = useNetworkData();
  const [enabled, setEnabled] = useState<Set<NetworkKind>>(() => new Set(NETWORK_KINDS));
  const [open, setOpen] = useState<Set<string>>(() => new Set([rootId]));

  if (items === undefined) return <p>{t('common.loading')}</p>;
  const root = items.find((i) => i.lemma.id === rootId);
  if (!root) return <p>{t('lemma.notFound')}</p>;

  const all = neighboursOf(root, items, lookup);
  const counts = new Map<NetworkKind, number>();
  for (const n of all) for (const k of n.kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  const present = NETWORK_KINDS.filter((k) => counts.has(k));

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const toggleKind = (k: NetworkKind) =>
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const ctx: Ctx = {
    items,
    byId: new Map(items.map((i) => [i.lemma.id, i])),
    lookup,
    enabled,
    open,
    toggle,
    onCenter,
  };

  return (
    <section className="rtree" aria-label={t('network.treeTitle')}>
      <div className="rtree__filters" role="group" aria-label={t('network.filters')}>
        {present.map((k) => (
          <button
            key={k}
            type="button"
            className="rtree__filter"
            aria-pressed={enabled.has(k)}
            style={colorVar(KIND_COLOR[k])}
            onClick={() => toggleKind(k)}
          >
            <span className="rtree__swatch" aria-hidden="true" />
            {t(`network.kind.${k}`)} <b>{counts.get(k)}</b>
          </button>
        ))}
        {present.length === 0 && <span className="muted">{t('network.empty')}</span>}
        {present.length > 0 && (
          <button
            type="button"
            className="rtree__filter rtree__filter--reset"
            onClick={() => setEnabled(new Set(NETWORK_KINDS))}
          >
            {t('network.reset')}
          </button>
        )}
      </div>
      <TreeNode item={root} path={[rootId]} ctx={ctx} root />
    </section>
  );
}
