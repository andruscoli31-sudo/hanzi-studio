// Implementazione del repository dell'archivio su IndexedDB (Dexie), con log immutabile degli eventi.
import { archiveToCsv, planCsvImport } from '../core/archiveCsv';
import type { ImportPlan, LemmaWithRelations } from '../core/archiveCsv';
import { parseCsv } from '../core/csv';
import { cleanHanzi } from '../core/hanzi';
import { newId } from '../core/id';
import { cleanLemmaInput } from '../core/lemmaValidation';
import { normalizeTagName } from '../core/model';
import type {
  ArchiveEvent,
  ArchiveSnapshot,
  Category,
  EntityType,
  EventType,
  Example,
  Lemma,
  LemmaInput,
  MediaAsset,
  Tag,
} from '../core/model';
import { pinyinNormalize, pinyinPlain, pinyinToNumeric } from '../core/pinyin';
import { indexLemma, searchLemmas } from '../core/search';
import type { IndexedLemma, SearchParams } from '../core/search';
import { HanziDb, SCHEMA_VERSION } from './db';
import type {
  ArchiveRepository,
  AudioFile,
  CategoryWithCount,
  LemmaDetails,
  LemmaListItem,
  NewExample,
  TagWithCount,
} from './repository';

export const SETTING_DEVICE_ID = 'deviceId';
export const SETTING_FIRST_USE = 'firstUseAt';
export const SETTING_LAST_EXPORT = 'export.lastAt';

interface Cache {
  indexed: IndexedLemma[];
  byId: Map<string, Lemma>;
  tags: Map<string, Tag>;
  tagIdsByLemma: Map<string, string[]>;
  categories: Map<string, Category>;
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64ToBlob(data: string, type: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

export class DexieArchiveRepository implements ArchiveRepository {
  private cache: Cache | null = null;
  private listeners = new Set<() => void>();
  private deviceId: string | null = null;

  constructor(
    readonly db: HanziDb = new HanziDb(),
    private readonly appVersion = '0.0.0',
    private readonly now: () => Date = () => new Date(),
  ) {}

  // ---------- infrastruttura ----------

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed(): void {
    this.cache = null;
    this.listeners.forEach((l) => l());
  }

  private iso(): string {
    return this.now().toISOString();
  }

  async init(): Promise<void> {
    await this.getDeviceId();
    if (!(await this.getSetting(SETTING_FIRST_USE))) {
      await this.setSetting(SETTING_FIRST_USE, this.iso());
    }
  }

  private async getDeviceId(): Promise<string> {
    if (this.deviceId) return this.deviceId;
    let id = await this.getSetting<string>(SETTING_DEVICE_ID);
    if (!id) {
      id = newId();
      await this.setSetting(SETTING_DEVICE_ID, id);
    }
    this.deviceId = id;
    return id;
  }

  /** Scrive un evento immutabile nel log (va chiamato dentro la transazione della modifica). */
  private async log(
    type: EventType,
    entityType: EntityType,
    entityId: string,
    payload: unknown,
  ): Promise<ArchiveEvent> {
    const event: ArchiveEvent = {
      id: newId(),
      type,
      entityType,
      entityId,
      payload,
      createdAt: this.iso(),
      deviceId: this.deviceId ?? (await this.getDeviceId()),
    };
    await this.db.events.add(event);
    return event;
  }

  private async load(): Promise<Cache> {
    if (this.cache) return this.cache;
    const [lemmas, tags, links, categories] = await Promise.all([
      this.db.lemmas.toArray(),
      this.db.tags.toArray(),
      this.db.lemmaTags.toArray(),
      this.db.categories.toArray(),
    ]);
    const tagIdsByLemma = new Map<string, string[]>();
    for (const l of links) {
      const list = tagIdsByLemma.get(l.lemmaId);
      if (list) list.push(l.tagId);
      else tagIdsByLemma.set(l.lemmaId, [l.tagId]);
    }
    this.cache = {
      indexed: lemmas.map((l) => indexLemma(l, tagIdsByLemma.get(l.id) ?? [])),
      byId: new Map(lemmas.map((l) => [l.id, l])),
      tags: new Map(tags.map((t) => [t.id, t])),
      tagIdsByLemma,
      categories: new Map(categories.map((c) => [c.id, c])),
    };
    return this.cache;
  }

  private tagsOf(cache: Cache, lemmaId: string): Tag[] {
    return (cache.tagIdsByLemma.get(lemmaId) ?? [])
      .map((id) => cache.tags.get(id))
      .filter((t): t is Tag => !!t)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // ---------- lemmi ----------

  async search(params: SearchParams): Promise<LemmaListItem[]> {
    const cache = await this.load();
    return searchLemmas(cache.indexed, params).map((lemma) => ({
      lemma,
      tags: this.tagsOf(cache, lemma.id),
    }));
  }

  async getLemma(id: string): Promise<LemmaDetails | null> {
    const cache = await this.load();
    const lemma = cache.byId.get(id);
    if (!lemma) return null;
    return {
      lemma,
      tags: this.tagsOf(cache, id),
      category: lemma.categoryId
        ? (cache.categories.get(lemma.categoryId) ?? null)
        : null,
    };
  }

  async findDuplicates(
    simplified: string,
    pinyin: string,
    excludeId?: string,
  ): Promise<Lemma[]> {
    const numeric = pinyinToNumeric(pinyin);
    const found = await this.db.lemmas
      .where('[simplified+pinyinNumeric]')
      .equals([cleanHanzi(simplified), numeric])
      .toArray();
    return found.filter((l) => l.id !== excludeId);
  }

  async findLemmasInText(text: string): Promise<Lemma[]> {
    const cache = await this.load();
    return [...cache.byId.values()].filter(
      (l) => !l.archived && text.includes(l.simplified),
    );
  }

  private buildLemma(
    input: LemmaInput,
    base: Pick<Lemma, 'id' | 'createdAt' | 'archived'>,
  ): Lemma {
    return {
      ...base,
      simplified: input.simplified,
      pinyin: pinyinNormalize(input.pinyin),
      pinyinNumeric: pinyinToNumeric(input.pinyin),
      pinyinPlain: pinyinPlain(input.pinyin),
      meaningsIt: input.meaningsIt,
      meaningsEn: input.meaningsEn,
      partOfSpeech: input.partOfSpeech,
      hskLevel: input.hskLevel,
      notes: input.notes,
      categoryId: input.categoryId,
      updatedAt: this.iso(),
    };
  }

  /** Collega i tag (per nome) al lemma, creando quelli che mancano. Restituisce i nomi. */
  private async writeTags(lemmaId: string, names: string[]): Promise<string[]> {
    const wanted = [...new Set(names.map(normalizeTagName).filter(Boolean))];
    const tagIds: string[] = [];
    for (const name of wanted) {
      let tag = await this.db.tags.where('name').equals(name).first();
      if (!tag) {
        tag = { id: newId(), name };
        await this.db.tags.add(tag);
        await this.log('create', 'tag', tag.id, tag);
      }
      tagIds.push(tag.id);
    }
    await this.db.lemmaTags.where('lemmaId').equals(lemmaId).delete();
    await this.db.lemmaTags.bulkAdd(tagIds.map((tagId) => ({ lemmaId, tagId })));
    return wanted.sort();
  }

  private async tagNamesOf(lemmaId: string): Promise<string[]> {
    const links = await this.db.lemmaTags.where('lemmaId').equals(lemmaId).toArray();
    const tags = await this.db.tags.bulkGet(links.map((l) => l.tagId));
    return tags
      .filter((t): t is Tag => !!t)
      .map((t) => t.name)
      .sort();
  }

  private async insertLemma(
    raw: LemmaInput,
    id: string,
    eventType: EventType,
    extra: Record<string, unknown> = {},
    archived = false,
  ): Promise<Lemma> {
    const input = cleanLemmaInput(raw);
    const lemma = this.buildLemma(input, { id, createdAt: this.iso(), archived });
    await this.db.lemmas.add(lemma);
    const tags = await this.writeTags(id, input.tags);
    await this.log(eventType, 'lemma', id, { ...extra, lemma, tags });
    return lemma;
  }

  private async modifyLemma(
    id: string,
    raw: LemmaInput,
    eventType: EventType,
    extra: Record<string, unknown> = {},
    archived?: boolean,
  ): Promise<Lemma> {
    const before = await this.db.lemmas.get(id);
    if (!before) throw new Error(`Lemma ${id} non trovato`);
    const input = cleanLemmaInput(raw);
    const tagsBefore = await this.tagNamesOf(id);
    const after = this.buildLemma(input, {
      id,
      createdAt: before.createdAt,
      archived: archived ?? before.archived,
    });
    await this.db.lemmas.put(after);
    const tagsAfter = await this.writeTags(id, input.tags);
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const key of Object.keys(after) as (keyof Lemma)[]) {
      if (key === 'updatedAt') continue;
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
        changes[key] = { from: before[key], to: after[key] };
      }
    }
    if (JSON.stringify(tagsBefore) !== JSON.stringify(tagsAfter)) {
      changes.tags = { from: tagsBefore, to: tagsAfter };
    }
    await this.log(eventType, 'lemma', id, { ...extra, changes });
    return after;
  }

  private get lemmaTables() {
    return [
      this.db.lemmas,
      this.db.tags,
      this.db.lemmaTags,
      this.db.events,
      this.db.settings,
    ];
  }

  async createLemma(input: LemmaInput): Promise<Lemma> {
    await this.getDeviceId();
    const lemma = await this.db.transaction('rw', this.lemmaTables, () =>
      this.insertLemma(input, newId(), 'create'),
    );
    this.changed();
    return lemma;
  }

  async updateLemma(id: string, input: LemmaInput): Promise<Lemma> {
    await this.getDeviceId();
    const lemma = await this.db.transaction('rw', this.lemmaTables, () =>
      this.modifyLemma(id, input, 'update'),
    );
    this.changed();
    return lemma;
  }

  async setArchived(id: string, archived: boolean): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction('rw', this.db.lemmas, this.db.events, async () => {
      const lemma = await this.db.lemmas.get(id);
      if (!lemma || lemma.archived === archived) return;
      await this.db.lemmas.update(id, { archived, updatedAt: this.iso() });
      await this.log(archived ? 'archive' : 'unarchive', 'lemma', id, {
        simplified: lemma.simplified,
      });
    });
    this.changed();
  }

  async countLemmas(): Promise<{ total: number; archived: number }> {
    const cache = await this.load();
    const archived = cache.indexed.filter((i) => i.lemma.archived).length;
    return { total: cache.indexed.length, archived };
  }

  async purgeArchived(): Promise<number> {
    await this.getDeviceId();
    const count = await this.db.transaction(
      'rw',
      [
        this.db.lemmas,
        this.db.lemmaTags,
        this.db.examples,
        this.db.mediaAssets,
        this.db.events,
      ],
      async () => {
        const archived = await this.db.lemmas.filter((l) => l.archived).toArray();
        for (const l of archived) {
          await this.db.lemmaTags.where('lemmaId').equals(l.id).delete();
          await this.db.mediaAssets.where('lemmaId').equals(l.id).delete();
          const examples = await this.db.examples
            .where('lemmaIds')
            .equals(l.id)
            .toArray();
          for (const ex of examples) {
            const rest = ex.lemmaIds.filter((x) => x !== l.id);
            if (rest.length) await this.db.examples.update(ex.id, { lemmaIds: rest });
            else await this.db.examples.delete(ex.id);
          }
          await this.db.lemmas.delete(l.id);
          await this.log('purge', 'lemma', l.id, {
            simplified: l.simplified,
            pinyin: l.pinyin,
          });
        }
        return archived.length;
      },
    );
    this.changed();
    return count;
  }

  // ---------- frasi d'esempio ----------

  async listExamples(lemmaId: string): Promise<Example[]> {
    const list = await this.db.examples.where('lemmaIds').equals(lemmaId).toArray();
    return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async addExample(input: NewExample): Promise<Example> {
    await this.getDeviceId();
    const example: Example = {
      id: newId(),
      lemmaIds: [...new Set(input.lemmaIds)],
      chinese: input.chinese.trim(),
      pinyin: input.pinyin.trim() ? pinyinNormalize(input.pinyin) : '',
      translationIt: input.translationIt.trim(),
      createdAt: this.iso(),
    };
    await this.db.transaction('rw', this.db.examples, this.db.events, async () => {
      await this.db.examples.add(example);
      await this.log('create', 'example', example.id, example);
    });
    this.changed();
    return example;
  }

  async deleteExample(id: string): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction('rw', this.db.examples, this.db.events, async () => {
      const ex = await this.db.examples.get(id);
      if (!ex) return;
      await this.db.examples.delete(id);
      await this.log('purge', 'example', id, ex);
    });
    this.changed();
  }

  // ---------- categorie e tag ----------

  async listCategories(): Promise<CategoryWithCount[]> {
    const cache = await this.load();
    const counts = new Map<string, number>();
    for (const { lemma } of cache.indexed) {
      if (lemma.categoryId && !lemma.archived) {
        counts.set(lemma.categoryId, (counts.get(lemma.categoryId) ?? 0) + 1);
      }
    }
    return [...cache.categories.values()]
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
      .map((category) => ({ category, count: counts.get(category.id) ?? 0 }));
  }

  async createCategory(name: string, parentId: string | null): Promise<Category> {
    await this.getDeviceId();
    const category = await this.db.transaction(
      'rw',
      this.db.categories,
      this.db.events,
      () => this.insertCategory(name, parentId),
    );
    this.changed();
    return category;
  }

  private async insertCategory(name: string, parentId: string | null): Promise<Category> {
    const clean = name.trim();
    if (!clean) throw new Error('Nome della categoria vuoto');
    if (parentId) {
      const parent = await this.db.categories.get(parentId);
      // Gerarchia di un solo livello: il padre deve essere una categoria principale.
      if (!parent || parent.parentId) throw new Error('Categoria padre non valida');
    }
    const last = await this.db.categories.orderBy('order').last();
    const category: Category = {
      id: newId(),
      name: clean,
      parentId,
      order: (last?.order ?? 0) + 1,
    };
    await this.db.categories.add(category);
    await this.log('create', 'category', category.id, category);
    return category;
  }

  async renameCategory(id: string, name: string): Promise<void> {
    await this.getDeviceId();
    const clean = name.trim();
    if (!clean) throw new Error('Nome della categoria vuoto');
    await this.db.transaction('rw', this.db.categories, this.db.events, async () => {
      const before = await this.db.categories.get(id);
      if (!before || before.name === clean) return;
      await this.db.categories.update(id, { name: clean });
      await this.log('update', 'category', id, {
        changes: { name: { from: before.name, to: clean } },
      });
    });
    this.changed();
  }

  async deleteCategory(id: string): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction(
      'rw',
      this.db.categories,
      this.db.lemmas,
      this.db.events,
      async () => {
        const category = await this.db.categories.get(id);
        if (!category) return;
        // I lemmi non vengono eliminati: perdono solo la categoria.
        const lemmas = await this.db.lemmas.where('categoryId').equals(id).toArray();
        for (const l of lemmas) {
          await this.db.lemmas.update(l.id, { categoryId: null, updatedAt: this.iso() });
          await this.log('update', 'lemma', l.id, {
            changes: { categoryId: { from: id, to: null } },
            reason: 'categoryDeleted',
          });
        }
        // Le sottocategorie diventano categorie principali.
        const children = await this.db.categories.where('parentId').equals(id).toArray();
        for (const c of children)
          await this.db.categories.update(c.id, { parentId: null });
        await this.db.categories.delete(id);
        await this.log('purge', 'category', id, category);
      },
    );
    this.changed();
  }

  async listTags(): Promise<TagWithCount[]> {
    const cache = await this.load();
    const counts = new Map<string, number>();
    for (const { lemma, tagIds } of cache.indexed) {
      if (lemma.archived) continue;
      for (const t of tagIds) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return [...cache.tags.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((tag) => ({ tag, count: counts.get(tag.id) ?? 0 }));
  }

  async createTag(name: string): Promise<Tag> {
    await this.getDeviceId();
    const clean = normalizeTagName(name);
    if (!clean) throw new Error('Nome del tag vuoto');
    const tag = await this.db.transaction(
      'rw',
      this.db.tags,
      this.db.events,
      async () => {
        const existing = await this.db.tags.where('name').equals(clean).first();
        if (existing) return existing;
        const created: Tag = { id: newId(), name: clean };
        await this.db.tags.add(created);
        await this.log('create', 'tag', created.id, created);
        return created;
      },
    );
    this.changed();
    return tag;
  }

  async renameTag(id: string, name: string): Promise<void> {
    await this.getDeviceId();
    const clean = normalizeTagName(name);
    if (!clean) throw new Error('Nome del tag vuoto');
    await this.db.transaction('rw', this.db.tags, this.db.events, async () => {
      const before = await this.db.tags.get(id);
      if (!before || before.name === clean) return;
      const clash = await this.db.tags.where('name').equals(clean).first();
      if (clash) throw new Error('TAG_EXISTS');
      await this.db.tags.update(id, { name: clean });
      await this.log('update', 'tag', id, {
        changes: { name: { from: before.name, to: clean } },
      });
    });
    this.changed();
  }

  async deleteTag(id: string): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction(
      'rw',
      this.db.tags,
      this.db.lemmaTags,
      this.db.events,
      async () => {
        const tag = await this.db.tags.get(id);
        if (!tag) return;
        const links = await this.db.lemmaTags.where('tagId').equals(id).toArray();
        await this.db.lemmaTags.where('tagId').equals(id).delete();
        await this.db.tags.delete(id);
        await this.log('purge', 'tag', id, {
          ...tag,
          lemmaIds: links.map((l) => l.lemmaId),
        });
      },
    );
    this.changed();
  }

  // ---------- audio ----------

  async listAudio(lemmaId: string): Promise<MediaAsset[]> {
    const list = await this.db.mediaAssets.where('lemmaId').equals(lemmaId).toArray();
    return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async addAudio(lemmaId: string, file: AudioFile): Promise<MediaAsset> {
    await this.getDeviceId();
    const asset: MediaAsset = {
      id: newId(),
      lemmaId,
      kind: 'audio',
      mimeType: file.type,
      name: file.name,
      size: file.size,
      blob: file.blob,
      createdAt: this.iso(),
    };
    await this.db.transaction('rw', this.db.mediaAssets, this.db.events, async () => {
      await this.db.mediaAssets.add(asset);
      const { blob: _blob, ...meta } = asset;
      void _blob;
      await this.log('create', 'media', asset.id, meta);
    });
    this.changed();
    return asset;
  }

  async deleteAudio(id: string): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction('rw', this.db.mediaAssets, this.db.events, async () => {
      const asset = await this.db.mediaAssets.get(id);
      if (!asset) return;
      await this.db.mediaAssets.delete(id);
      await this.log('purge', 'media', id, { lemmaId: asset.lemmaId, name: asset.name });
    });
    this.changed();
  }

  // ---------- cronologia ----------

  async listEvents(entityId: string): Promise<ArchiveEvent[]> {
    const list = await this.db.events.where('entityId').equals(entityId).toArray();
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // ---------- import / export ----------

  private async withRelations(): Promise<LemmaWithRelations[]> {
    const cache = await this.load();
    return cache.indexed
      .map(({ lemma }) => ({
        lemma,
        categoryName: lemma.categoryId
          ? (cache.categories.get(lemma.categoryId)?.name ?? null)
          : null,
        tagNames: this.tagsOf(cache, lemma.id).map((t) => t.name),
      }))
      .sort((a, b) => a.lemma.createdAt.localeCompare(b.lemma.createdAt));
  }

  private async recordExport(format: 'csv' | 'json', count: number): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction('rw', this.db.events, this.db.settings, async () => {
      await this.log('export', 'archive', 'archive', { format, count });
      await this.db.settings.put({ key: SETTING_LAST_EXPORT, value: this.iso() });
    });
  }

  async exportCsv(): Promise<string> {
    const items = await this.withRelations();
    const csv = archiveToCsv(items);
    await this.recordExport('csv', items.length);
    return csv;
  }

  async exportJson(): Promise<ArchiveSnapshot> {
    const snapshot = await this.snapshot({ includeMedia: true });
    await this.recordExport('json', snapshot.data.lemmas.length);
    return snapshot;
  }

  async snapshot({ includeMedia }: { includeMedia: boolean }): Promise<ArchiveSnapshot> {
    const deviceId = await this.getDeviceId();
    const db = this.db;
    return db.transaction(
      'r',
      [
        db.lemmas,
        db.examples,
        db.categories,
        db.tags,
        db.lemmaTags,
        db.mediaAssets,
        db.events,
      ],
      async () => {
        const media = await db.mediaAssets.toArray();
        const mediaAssets = await Promise.all(
          media.map(async ({ blob, ...meta }) =>
            includeMedia ? { ...meta, dataBase64: await blobToBase64(blob) } : meta,
          ),
        );
        return {
          format: 'hanzi-studio-archive' as const,
          formatVersion: 1 as const,
          schemaVersion: SCHEMA_VERSION,
          appVersion: this.appVersion,
          exportedAt: this.iso(),
          deviceId,
          data: {
            lemmas: await db.lemmas.toArray(),
            examples: await db.examples.toArray(),
            categories: await db.categories.toArray(),
            tags: await db.tags.toArray(),
            lemmaTags: await db.lemmaTags.toArray(),
            mediaAssets,
            events: await db.events.orderBy('createdAt').toArray(),
          },
        };
      },
    );
  }

  async previewCsvImport(text: string): Promise<ImportPlan> {
    return planCsvImport(parseCsv(text), await this.withRelations(), newId);
  }

  async applyCsvImport(plan: ImportPlan): Promise<ImportPlan> {
    await this.getDeviceId();
    await this.db.transaction(
      'rw',
      [...this.lemmaTables, this.db.categories],
      async () => {
        const categoryByName = new Map(
          (await this.db.categories.toArray()).map((c) => [c.name.toLowerCase(), c]),
        );
        for (const row of plan.rows) {
          if (row.outcome === 'skip' || !row.input) {
            await this.log('import', 'lemma', row.lemmaId || 'none', {
              line: row.line,
              outcome: row.outcome,
              reason: row.reason,
              simplified: row.simplified,
            });
            continue;
          }
          let categoryId: string | null = null;
          if (row.input.categoryName) {
            const key = row.input.categoryName.toLowerCase();
            let category = categoryByName.get(key);
            if (!category) {
              category = await this.insertCategory(row.input.categoryName, null);
              categoryByName.set(key, category);
            }
            categoryId = category.id;
          }
          const input: LemmaInput = { ...row.input, categoryId };
          const extra = { line: row.line, outcome: row.outcome, reason: row.reason };
          const archived = row.input.archived ?? undefined;
          if (row.outcome === 'new') {
            await this.insertLemma(
              input,
              row.lemmaId,
              'import',
              extra,
              archived ?? false,
            );
          } else {
            await this.modifyLemma(row.lemmaId, input, 'import', extra, archived);
          }
        }
      },
    );
    this.changed();
    return plan;
  }

  async restoreSnapshot(snapshot: ArchiveSnapshot, source: string): Promise<void> {
    if (snapshot.format !== 'hanzi-studio-archive')
      throw new Error('Formato di backup non valido');
    await this.getDeviceId();
    const db = this.db;
    const d = snapshot.data;
    await db.transaction(
      'rw',
      [
        db.lemmas,
        db.examples,
        db.categories,
        db.tags,
        db.lemmaTags,
        db.mediaAssets,
        db.events,
      ],
      async () => {
        // Gli audio senza dati nel backup restano quelli locali, se il lemma esiste ancora.
        const keptMedia = await db.mediaAssets.toArray();
        const lemmaIds = new Set(d.lemmas.map((l) => l.id));
        const restoredMedia: MediaAsset[] = [];
        for (const m of d.mediaAssets) {
          if (m.dataBase64) {
            const { dataBase64, ...meta } = m;
            restoredMedia.push({ ...meta, blob: base64ToBlob(dataBase64, m.mimeType) });
          }
        }
        const restoredIds = new Set(restoredMedia.map((m) => m.id));
        for (const m of keptMedia) {
          if (lemmaIds.has(m.lemmaId) && !restoredIds.has(m.id)) restoredMedia.push(m);
        }
        await Promise.all([
          db.lemmas.clear(),
          db.examples.clear(),
          db.categories.clear(),
          db.tags.clear(),
          db.lemmaTags.clear(),
          db.mediaAssets.clear(),
        ]);
        await db.lemmas.bulkAdd(d.lemmas);
        await db.examples.bulkAdd(d.examples);
        await db.categories.bulkAdd(d.categories);
        await db.tags.bulkAdd(d.tags);
        await db.lemmaTags.bulkAdd(d.lemmaTags);
        await db.mediaAssets.bulkAdd(restoredMedia);
        // Il log è immutabile: si aggiungono gli eventi del backup che mancano, senza cancellarne.
        await db.events.bulkPut(d.events);
        await this.log('restore', 'archive', 'archive', {
          source,
          exportedAt: snapshot.exportedAt,
          appVersion: snapshot.appVersion,
          lemmaCount: d.lemmas.length,
        });
      },
    );
    this.changed();
  }

  // ---------- impostazioni ----------

  async getSetting<T>(key: string): Promise<T | undefined> {
    const entry = await this.db.settings.get(key);
    return entry?.value as T | undefined;
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.db.settings.put({ key, value });
  }
}
