// Mappa libera della rete: parola di riferimento grande al centro, le altre piccole intorno; zoom e spostamento, opacità per distanza, filtri per famiglia, ordine scelto, parole esterne salvabili nelle bozze.
import { Loading } from '../../app/Quiet';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { SAVED_RELATION_KINDS, type SavedRelationKind } from '../../core/model';
import { neighboursOf, type NetworkKind } from '../../core/relations';
import {
  buildMapNodes,
  FAMILIES,
  inFamily,
  KIND_WEIGHT,
  opacityAt,
  orderNodes,
  worldLayout,
  type FamilyKey,
  type MapNode,
  type MapOrder,
} from '../../core/networkMap';
import { useNetworkData } from './networkData';
import { KIND_COLOR } from './networkColors';

/** Massimo di parole disegnate; oltre, si mostrano le prime secondo l'ordine scelto. */
const MAX_RENDER = 400;
const ZOOM_MIN = 0.35;
const ZOOM_MAX = 3;
const ORDERS: MapOrder[] = ['semantic', 'hsk', 'alpha'];
const FAMILY_KEYS = Object.keys(FAMILIES) as FamilyKey[];

interface View {
  zoom: number;
  panX: number;
  panY: number;
}
const START: View = { zoom: 1, panX: 0, panY: 0 };

/** Zoom attorno a un punto (coordinate relative al centro della vista): il punto sotto il cursore resta fermo. */
function zoomAt(v: View, sx: number, sy: number, factor: number): View {
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v.zoom * factor));
  const f = zoom / v.zoom;
  return { zoom, panX: sx - (sx - v.panX) * f, panY: sy - (sy - v.panY) * f };
}

const strongest = (kinds: readonly NetworkKind[]): NetworkKind =>
  kinds.reduce((a, b) => (KIND_WEIGHT[b] > KIND_WEIGHT[a] ? b : a));

const colorVar = (color: string) => ({ '--net': color }) as CSSProperties;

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
  const { data: savedRelations, reload: reloadSaved } = useRepoQuery(
    (r) => r.listLemmaRelations(),
    [],
  );
  const { data: externals, reload: reloadExternals } = useRepoQuery(
    (r) => r.listExternalWords(),
    [],
  );
  const [centreId, setCentreId] = useState(rootId);
  const [families, setFamilies] = useState<Set<FamilyKey>>(() => new Set());
  const [order, setOrder] = useState<MapOrder>('semantic');
  const [showExternal, setShowExternal] = useState(true);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>(START);

  const model = useMemo(() => {
    if (!items || !savedRelations || !externals) return undefined;
    const root = items.find((i) => i.lemma.id === centreId);
    if (!root) return null;
    const lemmaById = new Map(items.map((i) => [i.lemma.id, i.lemma]));
    const computed = neighboursOf(root, items, lookup);
    const built = buildMapNodes({
      centreId,
      computed,
      lemmaById,
      saved: savedRelations,
      externals,
    });
    return { root, ...built };
  }, [items, lookup, savedRelations, externals, centreId]);

  // Misura la vista: serve per l'opacità in base alla distanza dal centro.
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!viewport) return;
    const update = () => setSize({ w: viewport.clientWidth, h: viewport.clientHeight });
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(viewport);
    return () => ro.disconnect();
  }, [viewport]);

  // Rotella: zoom attorno al cursore. Non passiva, per poter impedire lo scorrimento della pagina.
  useEffect(() => {
    if (!viewport) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const sx = e.clientX - rect.left - rect.width / 2;
      const sy = e.clientY - rect.top - rect.height / 2;
      const factor = Math.exp(-e.deltaY * 0.0015);
      setView((v) => zoomAt(v, sx, sy, factor));
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [viewport]);

  // Trascinamento con uno dito o il mouse; pizzico con due dita.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const pinch = useRef<number | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = false;
    pinch.current = null;
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !viewport) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      if (Math.hypot(dx, dy) > 0) {
        if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 0) moved.current = true;
        setView((v) => ({ ...v, panX: v.panX + dx, panY: v.panY + dy }));
      }
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      moved.current = true;
      if (pinch.current) {
        const rect = viewport.getBoundingClientRect();
        const mx = (a.x + b.x) / 2 - rect.left - rect.width / 2;
        const my = (a.y + b.y) / 2 - rect.top - rect.height / 2;
        const factor = d / pinch.current;
        setView((v) => zoomAt(v, mx, my, factor));
      }
      pinch.current = d;
    }
  };
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  if (items === undefined || savedRelations === undefined || externals === undefined)
    return <Loading />;
  if (model === null || model === undefined) return <p>{t('lemma.notFound')}</p>;

  const { root, nodes, relationsByKey } = model;
  const hasExternal = nodes.some((n) => !n.inArchive);
  const visible = nodes.filter((n) => showExternal || n.inArchive);
  const ordered = orderNodes(visible, order, new Map());
  const shown = ordered.slice(0, MAX_RENDER);
  const layout = worldLayout(shown.map((n) => ({ id: n.id, kind: strongest(n.kinds) })));
  const familyCount = (f: FamilyKey) => visible.filter((n) => inFamily(n, f)).length;
  const highlighting = families.size > 0;
  const isLit = (n: MapNode) =>
    !highlighting || [...families].some((f) => inFamily(n, f));

  const selected = shown.find((n) => n.id === selectedKey) ?? null;
  const selectedLinks = selected ? (relationsByKey.get(selected.id) ?? []) : [];
  const halfW = size.w / 2;
  const halfH = size.h / 2;
  const radius = Math.min(size.w, size.h) / 2 || 1;

  const toggleFamily = (f: FamilyKey) =>
    setFamilies((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  const recentre = (id: string) => {
    setCentreId(id);
    setSelectedKey(null);
    setFamilies(new Set());
    setView(START);
    setError(null);
    onCenter?.(id);
  };

  const saveDraft = async (externalId: string) => {
    setError(null);
    try {
      const lemma = await repo.saveExternalWord(externalId);
      reloadExternals();
      reloadSaved();
      setSelectedKey(lemma.id);
    } catch {
      setError(t('network.relationFailed'));
    }
  };

  const addLink = async (kind: SavedRelationKind) => {
    if (!selected?.lemmaId) return;
    setError(null);
    try {
      await repo.addLemmaRelation({
        fromId: centreId,
        toId: selected.lemmaId,
        kind,
        source: 'manual',
      });
      reloadSaved();
    } catch (e) {
      const duplicate = e instanceof Error && e.message.includes('già presente');
      setError(duplicate ? t('network.relationExists') : t('network.relationFailed'));
    }
  };

  const removeLink = async (id: string) => {
    setError(null);
    try {
      await repo.archiveLemmaRelation(id);
      reloadSaved();
    } catch {
      setError(t('network.relationFailed'));
    }
  };

  const zoomBy = (factor: number) => setView((v) => zoomAt(v, 0, 0, factor));

  return (
    <section className="rmap" aria-label={t('network.treeTitle')}>
      <div className="rmap__bar" role="group" aria-label={t('network.filters')}>
        {FAMILY_KEYS.map((f) => (
          <button
            key={f}
            type="button"
            className="rmap__pill"
            aria-pressed={families.has(f)}
            disabled={familyCount(f) === 0}
            style={colorVar(KIND_COLOR[FAMILIES[f][0]])}
            onClick={() => toggleFamily(f)}
          >
            <span className="rmap__dot" aria-hidden="true" />
            {t(`network.family.${f}`)} <b>{familyCount(f)}</b>
          </button>
        ))}
      </div>

      <div className="rmap__controls">
        <div className="rmap__segment" role="group" aria-label={t('network.order.label')}>
          {ORDERS.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={order === o}
              onClick={() => setOrder(o)}
            >
              {t(`network.order.${o}`)}
            </button>
          ))}
        </div>
        {hasExternal && (
          <button
            type="button"
            className="rmap__pill"
            aria-pressed={showExternal}
            onClick={() => setShowExternal((v) => !v)}
          >
            {t('network.showExternal')}
          </button>
        )}
        {highlighting && (
          <button
            type="button"
            className="rmap__pill"
            onClick={() => setFamilies(new Set())}
          >
            {t('network.reset')}
          </button>
        )}
      </div>

      {nodes.length === 0 && <p className="muted">{t('network.empty')}</p>}
      {visible.length > shown.length && (
        <p className="muted rmap__showing">
          {t('network.capped', { shown: shown.length, total: visible.length })}
        </p>
      )}

      <div
        ref={setViewport}
        className="rmap__viewport"
        aria-label={t('network.mapHint')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={onPointerEnd}
      >
        <div
          className="rmap__world"
          style={{
            transform: `translate(${halfW + view.panX}px, ${halfH + view.panY}px) scale(${view.zoom})`,
          }}
        >
          <svg className="rmap__lines" aria-hidden="true">
            {shown.map((n) => {
              const p = layout.get(n.id);
              if (!p) return null;
              const d = Math.hypot(
                p.x * view.zoom + view.panX,
                p.y * view.zoom + view.panY,
              );
              // I derivati sono molti (parole composte): la linea resta solo se illuminati dal filtro o non solo derivati.
              const onlyDerived = n.kinds.every((k) => k === 'derived');
              if (onlyDerived && !highlighting) return null;
              const op = opacityAt(d, radius) * (isLit(n) ? 0.3 : 0.05);
              return (
                <line
                  key={n.id}
                  x1={0}
                  y1={0}
                  x2={p.x}
                  y2={p.y}
                  stroke={KIND_COLOR[strongest(n.kinds)]}
                  strokeWidth={1 / view.zoom}
                  opacity={op}
                />
              );
            })}
          </svg>

          {shown.map((n) => {
            const p = layout.get(n.id);
            if (!p) return null;
            const kind = strongest(n.kinds);
            const d = Math.hypot(
              p.x * view.zoom + view.panX,
              p.y * view.zoom + view.panY,
            );
            const lit = isLit(n);
            const isSel = n.id === selectedKey;
            return (
              <button
                key={n.id}
                type="button"
                className={`rmap__word${n.inArchive ? '' : ' rmap__word--ext'}${isSel ? ' rmap__word--sel' : ''}`}
                style={{
                  left: p.x,
                  top: p.y,
                  opacity: lit ? opacityAt(d, radius) : opacityAt(d, radius) * 0.2,
                  ...colorVar(KIND_COLOR[kind]),
                }}
                aria-pressed={isSel}
                aria-label={`${n.simplified} ${n.pinyin}, ${n.meaning}`}
                onClick={() => {
                  if (moved.current) return;
                  setSelectedKey(isSel ? null : n.id);
                }}
              >
                <span className="rmap__hanzi hanzi" lang="zh-CN">
                  {n.simplified}
                </span>
                <Pinyin text={n.pinyin} className="rmap__pinyin" />
              </button>
            );
          })}

          <div className="rmap__centre" style={{ left: 0, top: 0 }}>
            <span className="rmap__hanzi hanzi" lang="zh-CN">
              {root.lemma.simplified}
            </span>
            <Pinyin text={root.lemma.pinyin} className="rmap__pinyin" />
          </div>
        </div>

        <div className="rmap__zoom" role="group" aria-label={t('network.zoom')}>
          <button
            type="button"
            onClick={() => zoomBy(1.25)}
            aria-label={t('network.zoomIn')}
          >
            +
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1 / 1.25)}
            aria-label={t('network.zoomOut')}
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setView(START)}
            aria-label={t('network.zoomReset')}
          >
            ⌖
          </button>
        </div>
      </div>

      {selected && (
        <div className="rmap__panel card">
          <p>
            <b className="hanzi" lang="zh-CN">
              {selected.simplified}
            </b>{' '}
            <Pinyin text={selected.pinyin} className="rmap__pinyin" /> ·{' '}
            {selected.meaning}
          </p>
          <p className="muted rmap__source">
            {selected.inArchive ? t('network.archiveTag') : t('network.externalTag')}
            {!selected.inArchive && ` · ${t('network.sourceNote')}`}
          </p>
          <div className="rmap__actions">
            {selected.kinds.map((k) => (
              <span key={k} className="rmap__kind" style={colorVar(KIND_COLOR[k])}>
                {t(`network.kind.${k}`)}
              </span>
            ))}
          </div>
          <div className="rmap__actions">
            {selected.lemmaId ? (
              <>
                <button
                  type="button"
                  className="rtree__btn"
                  onClick={() => recentre(selected.lemmaId!)}
                >
                  {t('network.makeCentre')}
                </button>
                <Link className="rtree__btn" to={`/archivio/lemma/${selected.lemmaId}`}>
                  {t('network.openCard')}
                </Link>
              </>
            ) : (
              <button
                type="button"
                className="rtree__btn"
                onClick={() => void saveDraft(selected.externalId!)}
              >
                {t('network.saveDraft')}
              </button>
            )}
          </div>
          {selected.lemmaId && (
            <>
              <p className="rmap__addLabel muted">{t('network.addRelation')}</p>
              <div className="rmap__actions">
                {SAVED_RELATION_KINDS.map((k) => (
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
            </>
          )}
          {selectedLinks.length > 0 && (
            <ul className="rmap__saved">
              {selectedLinks.map((r) => (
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
