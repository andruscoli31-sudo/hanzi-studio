// Come la sincronizzazione legge e scrive l'archivio di Studio: righe per tabella, ripassi intrecciati, doppioni nati su due dispositivi uniti.
import type { Table } from 'dexie';
import { newId } from '../../core/id';
import { scheduleGrammar } from '../../core/grammar';
import type { GrammarReview, GrammarState } from '../../core/grammar';
import type {
  ArchiveEvent,
  EntityType,
  Example,
  Lemma,
  LemmaTag,
  ReviewRecord,
  SettingEntry,
  SrsState,
  Tag,
} from '../../core/model';
import { mergePlans } from '../../core/pond/goals';
import { mergeGenerations } from '../../core/pond/mascot';
import { mergeReviewHistory } from '../../core/reviewMerge';
import { isBackupSetting } from '../../core/settingsClassification';
import { scheduleReview } from '../../core/srs';
import type { Chiave, Porta, RigaLocale, RigaRemota } from '../../ponte/sincro';
import type { HanziDb } from '../db';

type Row = Record<string, unknown>;

/** Tabelle con una riga per `id` che viaggiano così come sono, con il campo della data di modifica. */
const PLAIN = {
  examples: 'createdAt',
  categories: undefined,
  events: 'createdAt',
  reviews: 'answeredAt',
  sessions: 'startedAt',
  texts: 'updatedAt',
  grammarReviews: 'answeredAt',
  lemmaRelations: 'createdAt',
  externalWords: 'createdAt',
  aiItems: 'importedAt',
  activities: 'updatedAt',
  activityProgress: 'updatedAt',
  days: 'updatedAt',
  coinMoves: 'at',
  // Senza data: ciò che arriva si unisce sempre a ciò che c'è (vedi MERGED), poi il risultato riparte.
  dailyPlans: undefined,
  mascots: undefined,
} as const satisfies Record<string, string | undefined>;
type PlainTable = keyof typeof PLAIN;
const PLAIN_NAMES = Object.keys(PLAIN) as PlainTable[];

/** Righe che non si sostituiscono: la versione arrivata e quella locale diventano una sola. */
const MERGED: Partial<Record<PlainTable, (a: Row, b: Row) => Row>> = {
  dailyPlans: (a, b) => mergePlans(a as never, b as never) as unknown as Row,
  mascots: (a, b) => mergeGenerations(a as never, b as never) as unknown as Row,
};
/**
 * Tabelle da cui niente si elimina. Un dispositivo con una versione dell'app che non le conosce le segnala
 * come sparite: qui restano, e al giro dopo tornano sul server.
 */
const KEPT = new Set<string>(['coinMoves', 'dailyPlans', 'mascots']);

/** Eventi che riguardano solo questo dispositivo: non viaggiano. */
const LOCAL_EVENTS = new Set(['backup', 'export']);

/** Il lemma viaggia con i nomi dei suoi tag: gli id dei tag possono essere diversi su ogni dispositivo. */
type TravellingLemma = Lemma & { tags: string[] };

const pairKey = (lemmaId: string, competency: string) => `${lemmaId}|${competency}`;
const splitPair = (id: string): [string, string] => {
  const cut = id.lastIndexOf('|');
  return [id.slice(0, cut), id.slice(cut + 1)];
};

export interface StudioPortOptions {
  /** Dopo una scrittura arrivata da fuori: svuota le cache e aggiorna le schermate. */
  onChange?: () => void;
  deviceId?: () => Promise<string>;
  now?: () => Date;
}

export function portaStudio(db: HanziDb, options: StudioPortOptions = {}): Porta {
  const onChange = options.onChange ?? (() => {});
  const now = options.now ?? (() => new Date());

  /** Da ricontrollare: all'avvio (il giro prima può essersi interrotto) e dopo ogni riga arrivata. */
  let toCheck = true;

  // ---------- lettura ----------

  async function readLemmas(ids?: string[]): Promise<RigaLocale[]> {
    const [lemmas, links, tags] = await Promise.all([
      ids
        ? db.lemmas.bulkGet(ids).then((l) => l.filter((x): x is Lemma => !!x))
        : db.lemmas.toArray(),
      ids ? db.lemmaTags.where('lemmaId').anyOf(ids).toArray() : db.lemmaTags.toArray(),
      db.tags.toArray(),
    ]);
    const names = new Map(tags.map((t) => [t.id, t.name]));
    const byLemma = new Map<string, string[]>();
    for (const l of links) {
      const name = names.get(l.tagId);
      if (name) byLemma.set(l.lemmaId, [...(byLemma.get(l.lemmaId) ?? []), name]);
    }
    return lemmas.map((lemma) => ({
      tabella: 'lemmas',
      id: lemma.id,
      dati: { ...lemma, tags: (byLemma.get(lemma.id) ?? []).sort() },
      aggiornato: lemma.updatedAt,
    }));
  }

  /** Il log può avere decine di migliaia di eventi: di quelli già inviati si legge solo l'id. */
  async function readNewEvents(
    known: (table: string, id: string) => boolean,
  ): Promise<RigaLocale[]> {
    const ids = await db.events.toCollection().primaryKeys();
    const rows: RigaLocale[] = [];
    const fresh: string[] = [];
    for (const id of ids) {
      if (known('events', id))
        rows.push({ tabella: 'events', id, dati: null, fissa: true });
      else fresh.push(id);
    }
    for (const e of await db.events.bulkGet(fresh)) {
      if (e && !LOCAL_EVENTS.has(e.type))
        rows.push({
          tabella: 'events',
          id: e.id,
          dati: e,
          aggiornato: e.createdAt,
          fissa: true,
        });
    }
    return rows;
  }

  async function leggi(
    solo?: readonly Chiave[],
    known?: (table: string, id: string) => boolean,
  ): Promise<RigaLocale[]> {
    const wanted = (table: string) =>
      solo?.filter((k) => k.tabella === table).map((k) => k.id);
    const skip = (ids: string[] | undefined) => ids?.length === 0;
    const out: RigaLocale[] = [];

    const lemmaIds = wanted('lemmas');
    if (!skip(lemmaIds)) out.push(...(await readLemmas(lemmaIds)));

    for (const name of PLAIN_NAMES) {
      const ids = wanted(name);
      if (skip(ids)) continue;
      if (name === 'events' && !ids && known) {
        out.push(...(await readNewEvents(known)));
        continue;
      }
      const table = db.table(name) as Table<Row, string>;
      const rows = ids ? await table.bulkGet(ids) : await table.toArray();
      const date = PLAIN[name];
      for (const row of rows) {
        if (!row) continue;
        if (name === 'events' && LOCAL_EVENTS.has(row.type as string)) continue;
        out.push({
          tabella: name,
          id: String(row.id),
          dati: row,
          ...(date ? { aggiornato: row[date] as string } : {}),
          ...(name === 'events' ? { fissa: true } : {}),
        });
      }
    }

    const tagNames = wanted('tags');
    if (!skip(tagNames)) {
      const tags = tagNames
        ? await db.tags.where('name').anyOf(tagNames).toArray()
        : await db.tags.toArray();
      for (const t of tags)
        out.push({ tabella: 'tags', id: t.name, dati: { name: t.name } });
    }

    const pairs = wanted('srsStates');
    if (!skip(pairs)) {
      const states = pairs
        ? await db.srsStates
            .where('[lemmaId+competency]')
            .anyOf(pairs.map(splitPair))
            .toArray()
        : await db.srsStates.toArray();
      for (const s of states) {
        out.push({
          tabella: 'srsStates',
          id: pairKey(s.lemmaId, s.competency),
          dati: s,
          aggiornato: s.updatedAt,
        });
      }
    }

    const structures = wanted('grammarStates');
    if (!skip(structures)) {
      const states = structures
        ? await db.grammarStates.where('structureId').anyOf(structures).toArray()
        : await db.grammarStates.toArray();
      for (const s of states) {
        out.push({
          tabella: 'grammarStates',
          id: s.structureId,
          dati: s,
          aggiornato: s.updatedAt,
        });
      }
    }

    const keys = wanted('settings');
    if (!skip(keys)) {
      const entries = keys
        ? await db.settings.bulkGet(keys)
        : await db.settings.toArray();
      for (const e of entries) {
        if (e && isBackupSetting(e.key))
          out.push({ tabella: 'settings', id: e.key, dati: e });
      }
    }
    return out;
  }

  // ---------- scrittura ----------

  const tables = [
    db.lemmas,
    db.tags,
    db.lemmaTags,
    db.srsStates,
    db.grammarStates,
    db.settings,
    db.mediaAssets,
    ...PLAIN_NAMES.map((n) => db.table(n)),
  ];

  async function tagId(name: string): Promise<string> {
    const found = await db.tags.where('name').equals(name).first();
    if (found) return found.id;
    const tag: Tag = { id: newId(), name };
    await db.tags.add(tag);
    return tag.id;
  }
  async function writeLemma(travelling: TravellingLemma): Promise<void> {
    const { tags = [], ...lemma } = travelling;
    await db.lemmas.put(lemma);
    await db.lemmaTags.where('lemmaId').equals(lemma.id).delete();
    const links: LemmaTag[] = [];
    for (const name of new Set(tags))
      links.push({ lemmaId: lemma.id, tagId: await tagId(name) });
    await db.lemmaTags.bulkPut(links);
  }

  async function applyRow(row: RigaRemota): Promise<void> {
    const { tabella, id, eliminato } = row;
    if (tabella in PLAIN) {
      const table = db.table(tabella) as Table<Row, string>;
      // Il log degli eventi è in sola aggiunta: un evento arrivato non cambia e non sparisce.
      if (tabella === 'events') {
        if (!eliminato && !(await table.get(id))) await table.add(row.dati as Row);
      } else if (eliminato) {
        if (!KEPT.has(tabella)) await table.delete(id);
      } else {
        const merge = MERGED[tabella as PlainTable];
        const mine = merge && (await table.get(id));
        await table.put(mine ? merge(mine, row.dati as Row) : (row.dati as Row));
      }
      return;
    }
    switch (tabella) {
      case 'lemmas':
        if (!eliminato) return writeLemma(row.dati as TravellingLemma);
        await db.lemmas.delete(id);
        await db.lemmaTags.where('lemmaId').equals(id).delete();
        return;
      case 'tags': {
        if (!eliminato) return void (await tagId(id));
        const tag = await db.tags.where('name').equals(id).first();
        if (!tag) return;
        await db.lemmaTags.where('tagId').equals(tag.id).delete();
        await db.tags.delete(tag.id);
        return;
      }
      case 'srsStates':
        await db.srsStates.where('[lemmaId+competency]').equals(splitPair(id)).delete();
        if (!eliminato) await db.srsStates.put(row.dati as SrsState);
        return;
      case 'grammarStates':
        await db.grammarStates.where('structureId').equals(id).delete();
        if (!eliminato) await db.grammarStates.put(row.dati as GrammarState);
        return;
      case 'settings':
        // Mai le chiavi tecniche del dispositivo, qualunque cosa arrivi.
        if (!isBackupSetting(id)) return;
        if (eliminato) await db.settings.delete(id);
        else await db.settings.put(row.dati as SettingEntry);
        return;
      default: // tabella di una versione più nuova dell'app: si ignora
    }
  }

  async function applica(rows: RigaRemota[]): Promise<void> {
    toCheck = true;
    await db.transaction('rw', tables, async () => {
      for (const row of rows) await applyRow(row);
    });
    onChange();
  }

  // ---------- dopo lo scarico: doppioni e ripassi ----------

  /** Evento con id fisso: se lo stesso doppione si unisce su due dispositivi, l'evento resta uno. */
  async function logMerge(entity: EntityType, from: string, to: string, row: unknown) {
    const id = `merge:${from}`;
    if (await db.events.get(id)) return;
    const event: ArchiveEvent = {
      id,
      type: 'merge',
      entityType: entity,
      entityId: to,
      payload: { from, to, removed: row },
      createdAt: now().toISOString(),
      deviceId: (await options.deviceId?.()) ?? '',
    };
    await db.events.add(event);
  }

  /** Dispositivo che ha creato la riga, dal log. */
  async function creator(id: string): Promise<string | null> {
    const events = await db.events.where('entityId').equals(id).sortBy('createdAt');
    return (
      events.find((e) => e.type === 'create' || e.type === 'import')?.deviceId ?? null
    );
  }

  /** Le parole unite in passato: chi le cita ancora (da un dispositivo rimasto indietro) passa a quella rimasta. */
  async function readAliases(): Promise<Map<string, string>> {
    const direct = new Map<string, string>();
    for (const e of await db.events.where('type').equals('merge').toArray()) {
      const p = e.payload as { from: string; to: string };
      direct.set(p.from, p.to);
    }
    const out = new Map<string, string>();
    for (const from of direct.keys()) {
      let to = from;
      for (let i = 0; i < 20 && direct.has(to); i++) to = direct.get(to) as string;
      out.set(from, to);
    }
    return out;
  }

  async function mergeLemmas(aliases: Map<string, string>): Promise<boolean> {
    const lemmas = await db.lemmas.toArray();
    const groups = new Map<string, Lemma[]>();
    const push = (key: string, l: Lemma) => {
      const g = groups.get(key);
      if (g) g.push(l);
      else groups.set(key, [l]);
    };
    for (const l of lemmas) {
      if (aliases.has(l.id)) continue;
      push(`f:${l.simplified}|${l.pinyinNumeric}`, l);
      if (l.legacyId) push(`l:${l.legacyId}`, l);
    }
    let merged = false;
    for (const [key, group] of groups) {
      const alive = group.filter((l) => !aliases.has(l.id));
      if (alive.length < 2) continue;
      alive.sort(
        (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
      );
      const keep = alive[0];
      const keepBy = await creator(keep.id);
      for (const other of alive.slice(1)) {
        // Due schede uguali create apposta sullo stesso dispositivo restano due.
        if (!key.startsWith('l:')) {
          const by = await creator(other.id);
          if (!keepBy || !by || by === keepBy) continue;
        }
        const current = (await db.lemmas.get(keep.id)) as Lemma;
        await db.lemmas.put(joinLemmas(current, other));
        const kept = await db.lemmaTags.where('lemmaId').equals(keep.id).toArray();
        const extra = await db.lemmaTags.where('lemmaId').equals(other.id).toArray();
        await db.lemmaTags.bulkPut(
          [...kept, ...extra].map((l) => ({ lemmaId: keep.id, tagId: l.tagId })),
        );
        await logMerge('lemma', other.id, keep.id, other);
        aliases.set(other.id, keep.id);
        merged = true;
      }
    }
    return merged;
  }

  async function mergeCategories(aliases: Map<string, string>): Promise<boolean> {
    const seen = new Map<string, string>();
    let merged = false;
    const categories = (await db.categories.toArray()).sort((a, b) =>
      a.id.localeCompare(b.id),
    );
    // Prima le radici: un figlio segue la radice rimasta.
    for (const c of [
      ...categories.filter((x) => !x.parentId),
      ...categories.filter((x) => x.parentId),
    ]) {
      if (aliases.has(c.id)) continue;
      const parent = c.parentId ? (aliases.get(c.parentId) ?? c.parentId) : '';
      const key = `${parent}|${c.name.trim().toLowerCase()}`;
      const keep = seen.get(key);
      if (!keep) seen.set(key, c.id);
      else {
        await logMerge('category', c.id, keep, c);
        aliases.set(c.id, keep);
        merged = true;
      }
    }
    return merged;
  }

  /** Sposta sulla riga rimasta tutto ciò che cita una riga unita. */
  async function followAliases(aliases: Map<string, string>): Promise<boolean> {
    let changed = false;
    const to = (id: string) => aliases.get(id) ?? id;
    const move = async <T extends object>(
      table: Table<T, string>,
      fields: (keyof T)[],
    ): Promise<void> => {
      for (const row of await table.toArray()) {
        const patch: Partial<T> = {};
        for (const f of fields) {
          const v = row[f];
          if (typeof v === 'string' && aliases.has(v)) patch[f] = to(v) as T[keyof T];
        }
        if (Object.keys(patch).length) {
          await table.put({ ...row, ...patch });
          changed = true;
        }
      }
    };
    await move(db.lemmas, ['categoryId']);
    await move(db.categories, ['parentId']);
    await move(db.mediaAssets, ['lemmaId']);
    for (const r of await db.reviews.toArray()) {
      const before = r.previousState;
      if (
        !aliases.has(r.lemmaId) &&
        !(before && aliases.has(before.lemmaId)) &&
        !(r.confusedWith && aliases.has(r.confusedWith))
      )
        continue;
      const lemmaId = to(r.lemmaId);
      await db.reviews.put({
        ...r,
        lemmaId,
        previousState: before && { ...before, lemmaId },
        ...(r.confusedWith ? { confusedWith: to(r.confusedWith) } : {}),
      });
      changed = true;
    }
    await move(db.externalWords, ['savedLemmaId']);
    await move(db.lemmaRelations, ['fromId', 'toId']);

    for (const s of await db.srsStates.toArray()) {
      if (!aliases.has(s.lemmaId)) continue;
      const target = { ...s, lemmaId: to(s.lemmaId) };
      const there = await db.srsStates
        .where('[lemmaId+competency]')
        .equals([target.lemmaId, target.competency])
        .first();
      await db.srsStates.delete(s.id);
      // Con le risposte in comune lo stato si ricalcola subito dopo; senza, resta il più recente.
      if (!there || there.updatedAt < target.updatedAt) {
        if (there) await db.srsStates.delete(there.id);
        await db.srsStates.put(target);
      }
      changed = true;
    }

    const touched = new Set<string>();
    for (const e of await db.examples.toArray()) {
      if (!e.lemmaIds.some((id) => aliases.has(id))) continue;
      const lemmaIds = [...new Set(e.lemmaIds.map(to))];
      await db.examples.put({ ...e, lemmaIds });
      lemmaIds.forEach((id) => touched.add(id));
      changed = true;
    }
    for (const id of touched) await dropTwinExamples(id);

    for (const from of aliases.keys()) {
      if (await db.lemmas.get(from)) {
        await db.lemmas.delete(from);
        await db.lemmaTags.where('lemmaId').equals(from).delete();
        changed = true;
      }
      if (await db.categories.get(from)) {
        await db.categories.delete(from);
        changed = true;
      }
    }
    if (changed) await dropTwins();
    return changed;
  }

  async function dropTwinExamples(lemmaId: string): Promise<void> {
    const seen = new Map<string, Example>();
    const list = (await db.examples.where('lemmaIds').equals(lemmaId).toArray()).sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
    for (const e of list) {
      const keep = seen.get(e.chinese.trim());
      if (!keep) {
        seen.set(e.chinese.trim(), e);
        continue;
      }
      await db.examples.put({
        ...keep,
        lemmaIds: [...new Set([...keep.lemmaIds, ...e.lemmaIds])],
        translationIt: keep.translationIt || e.translationIt,
        pinyin: keep.pinyin || e.pinyin,
      });
      const audio = await db.mediaAssets.where('exampleId').equals(e.id).toArray();
      for (const m of audio) await db.mediaAssets.update(m.id, { exampleId: keep.id });
      await db.examples.delete(e.id);
      await logMerge('example', e.id, keep.id, e);
    }
  }

  /** Righe uguali rimaste dopo l'unione: la stessa risposta importata due volte, la stessa relazione. */
  async function dropTwins(): Promise<void> {
    const imported = new Map<string, string>();
    const legacy = (await db.reviews.where('legacyId').above('').toArray()).sort((a, b) =>
      a.id.localeCompare(b.id),
    );
    for (const r of legacy) {
      const key = `${r.legacyId}|${r.lemmaId}|${r.answeredAt}`;
      if (imported.has(key)) await db.reviews.delete(r.id);
      else imported.set(key, r.id);
    }
    const links = new Map<string, string>();
    const relations = (await db.lemmaRelations.toArray()).sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
    for (const r of relations) {
      if (r.archived) continue;
      const key = `${r.fromId}|${r.toId}|${r.kind}`;
      if (r.fromId === r.toId || links.has(key)) await db.lemmaRelations.delete(r.id);
      else links.set(key, r.id);
    }
  }

  /**
   * Una risposta annullata su un dispositivo può essere la base di una data altrove. Se quella è rimasta la prima,
   * deve ripartire dallo stato che c'era prima dell'annullata, scritto nell'evento.
   */
  async function dropUndoneBases(byPair: Map<string, ReviewRecord[]>): Promise<boolean> {
    const undone = new Map<string, SrsState | null>();
    for (const e of await db.events.where('type').equals('review.undone').toArray()) {
      const p = e.payload as {
        competency: string;
        answeredAt?: string;
        previousState?: SrsState | null;
      };
      if (p.answeredAt)
        undone.set(`${p.competency}|${p.answeredAt}`, p.previousState ?? null);
    }
    if (!undone.size) return false;
    let changed = false;
    for (const reviews of byPair.values()) {
      const answered = new Set(reviews.map((r) => r.answeredAt));
      const first = reviews
        .filter((r) => !r.legacyId)
        .sort((x, y) => x.answeredAt.localeCompare(y.answeredAt))[0];
      let base = first?.previousState ?? null;
      while (base?.lastReview && !answered.has(base.lastReview)) {
        const key = `${base.competency}|${base.lastReview}`;
        if (!undone.has(key)) break;
        base = undone.get(key) ?? null;
      }
      if (!first || base === first.previousState) continue;
      first.previousState = base && { ...base, lemmaId: first.lemmaId };
      await db.reviews.put(first);
      changed = true;
    }
    return changed;
  }

  async function mergeReviews(): Promise<boolean> {
    let changed = false;
    const group = <R>(rows: R[], key: (r: R) => string) => {
      const m = new Map<string, R[]>();
      for (const r of rows) {
        const g = m.get(key(r));
        if (g) g.push(r);
        else m.set(key(r), [r]);
      }
      return m;
    };
    const states = new Map(
      (await db.srsStates.toArray()).map((s) => [pairKey(s.lemmaId, s.competency), s]),
    );
    const byPair = group(await db.reviews.toArray(), (r) =>
      pairKey(r.lemmaId, r.competency),
    );
    if (await dropUndoneBases(byPair)) changed = true;
    for (const [key, reviews] of byPair) {
      const { lemmaId, competency } = reviews[0];
      const before = states.get(key) ?? null;
      const result = mergeReviewHistory<SrsState, ReviewRecord>(
        reviews,
        before,
        (previous, r, id) => {
          const next = scheduleReview(
            previous,
            { lemmaId, competency, newId: id },
            r.rating,
            new Date(r.answeredAt),
          );
          if (previous?.legacyId) next.legacyId = previous.legacyId;
          return next;
        },
      );
      if (!result) continue;
      if (before && before.id !== result.state.id) await db.srsStates.delete(before.id);
      await db.srsStates.put(result.state);
      await db.reviews.bulkPut(result.reviews);
      changed = true;
    }
    const grammar = new Map(
      (await db.grammarStates.toArray()).map((s) => [s.structureId, s]),
    );
    const byStructure = group(await db.grammarReviews.toArray(), (r) => r.structureId);
    for (const [structureId, reviews] of byStructure) {
      const before = grammar.get(structureId) ?? null;
      const result = mergeReviewHistory<GrammarState, GrammarReview>(
        reviews,
        before,
        (previous, r, id) =>
          scheduleGrammar(previous, structureId, r.rating, new Date(r.answeredAt), id),
      );
      if (!result) continue;
      if (before && before.id !== result.state.id)
        await db.grammarStates.delete(before.id);
      await db.grammarStates.put(result.state);
      await db.grammarReviews.bulkPut(result.reviews);
      changed = true;
    }
    return changed;
  }

  async function fine(): Promise<void> {
    if (!toCheck) return;
    const changed = await db.transaction('rw', tables, async () => {
      const aliases = await readAliases();
      const categories = await mergeCategories(aliases);
      const lemmas = await mergeLemmas(aliases);
      const moved = aliases.size > 0 && (await followAliases(aliases));
      const reviews = await mergeReviews();
      return categories || lemmas || moved || reviews;
    });
    toCheck = false;
    if (changed) onChange();
  }

  return { app: 'studio', leggi, applica, fine };
}

/** Unisce due schede della stessa parola senza perdere niente: resta la prima, completata con la seconda. */
export function joinLemmas(keep: Lemma, other: Lemma): Lemma {
  const recent = other.updatedAt > keep.updatedAt ? other : keep;
  const old = recent === other ? keep : other;
  const pick = (list: (l: Lemma) => string[]) =>
    list(recent).some((m) => m.trim()) ? list(recent) : list(old);
  const accepted = [
    ...new Set([...(keep.acceptedAnswers ?? []), ...(other.acceptedAnswers ?? [])]),
  ];
  const notes = [...new Set([keep.notes.trim(), other.notes.trim()].filter(Boolean))];
  const level = keep.hskLevel === null && other.hskLevel !== null ? other : keep;
  const out: Lemma = {
    ...keep,
    meaningsIt: pick((l) => l.meaningsIt),
    meaningsEn: pick((l) => l.meaningsEn),
    partOfSpeech: recent.partOfSpeech ?? old.partOfSpeech,
    hskLevel: level.hskLevel,
    notes: notes.join('\n\n'),
    categoryId: recent.categoryId ?? old.categoryId,
    archived: keep.archived && other.archived,
    updatedAt: recent.updatedAt,
  };
  if (level.hskLevelSource) out.hskLevelSource = level.hskLevelSource;
  if (accepted.length) out.acceptedAnswers = accepted;
  if (keep.favorite || other.favorite) out.favorite = true;
  const legacyId = keep.legacyId ?? other.legacyId;
  if (legacyId) out.legacyId = legacyId;
  return out;
}
