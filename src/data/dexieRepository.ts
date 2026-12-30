// Implementazione del repository dell'archivio su IndexedDB (Dexie), con log immutabile degli eventi.
import type { Table } from 'dexie';
import { SECTION_OF } from '../core/aiImport';
import type { AiImportItem, AiItemRecord } from '../core/aiImport';
import { confusionPairs } from '../core/confusions';
import type { ConfusionPair } from '../core/confusions';
import { emptyProgress, shelfOf, stepCount } from '../core/activities';
import type {
  ActivityAnswer,
  ActivityProgress,
  SelfGrade,
  ShelvedActivity,
} from '../core/activities';
import { planActivities } from '../core/activityImport';
import type { ActivityDraft, PlannedActivity } from '../core/activityImport';
import { addDays, dayDate, dayKey } from '../core/day';
import { contestedForm } from '../core/production';
import { convertHsk2Levels } from '../core/hskModel';
import { archiveToCsv, planCsvImport } from '../core/archiveCsv';
import type { ImportPlan, LemmaWithRelations } from '../core/archiveCsv';
import { parseCsv } from '../core/csv';
import { cleanHanzi } from '../core/hanzi';
import { newId } from '../core/id';
import { scheduleGrammar } from '../core/grammar';
import type { GrammarReview, GrammarState } from '../core/grammar';
import { cleanLemmaInput } from '../core/lemmaValidation';
import { assignHsk, assignHskToLemmas, listPinyin } from '../core/hskList';
import { streakDays } from '../core/homeProgress';
import type { DailyReportData, ExtraAnswer } from '../core/dailyReport';
import type { HomeProgress } from '../core/homeProgress';
import type { EraseSummary } from './repository';
import {
  SETTING_POINTS_GOAL,
  SETTING_POINTS_SHOW,
  pointsByDay,
  readPointsGoal,
  scoreAnswers,
  sumPoints,
} from '../core/points';
import type { Scored } from '../core/points';
import { wordStateCounts } from '../core/statsBoxes';
import type { DayRecord } from '../core/activities';
import {
  HSK_AUTO_BATCH,
  HSK_AUTO_THRESHOLD,
  countNewLemmas,
  planAutoAdd,
  SETTING_START_LEVEL,
  summarizeAutoAdd,
} from '../core/hskAuto';
import type { HskEntry } from '../core/hskList';
import type { HskAutoAddSummary } from '../core/hskAuto';
import { draftReasons } from '../core/drafts';
import type { DraftChange } from '../core/drafts';
import { getLoadedHskIndex, loadHskIndex } from './hskList';
import { catalogSource } from './catalogo';
import type { CatalogSource } from './catalogo';
import { allCatalogLemmas, orElse, phrasesOf, wordsForEntries } from './catalogoArchivio';
import type { CatalogWord } from './catalogoArchivio';
import type {
  CatalogDialogue,
  CatalogLemma,
  CatalogPhrase,
  CatalogText,
} from '../core/catalogo';
import {
  ArchiveWords,
  catalogLemmaInput,
  catalogTextId,
  catalogTextInput,
  isPhraseOf,
  planCompletion,
} from '../core/catalogoArchivio';
import type { CatalogCompletion } from '../core/catalogoArchivio';
import { SETTING_GRAMMAR_ACTIVE, SETTING_NEW_PER_DAY } from '../core/studySettings';
import type { GrammarChoices } from '../core/grammar';
import { normalizeTagName, SAVED_RELATION_KINDS } from '../core/model';
import { COMPETENCIES } from '../core/model';
import type { ExternalWord, LemmaRelation, SavedRelationKind } from '../core/model';
import { externalRef, planWordImport } from '../core/externalWords';
import { planSeedImport, type SeedPair } from '../core/relationSeed';
import type {
  ArchiveEvent,
  ArchiveSnapshot,
  ArchiveTable,
  Category,
  Competency,
  EntityType,
  EventType,
  Example,
  HskLevel,
  Lemma,
  LemmaInput,
  MediaAsset,
  ReviewRecord,
  SrsState,
  SessionMode,
  Tag,
  StudySession,
} from '../core/model';
import {
  LEGACY_COMPETENCY,
  SETTING_LEGACY_SETTINGS,
  planHanziSrsImport,
} from '../core/hanziSrs';
import type { HanziSrsBackup, HanziSrsPlan } from '../core/hanziSrs';
import { scheduleReview } from '../core/srs';
import { MONTH_DAYS, WEEK_DAYS, windowStart } from '../core/stats';
import { ERROR_WINDOW_MS, startOfLocalDay } from '../core/studyQueue';
import type { StudyData } from '../core/studyQueue';
import { clozeSegments } from '../core/exercises';
import { pinyinNormalize, pinyinPlain, pinyinToNumeric } from '../core/pinyin';
import { indexLemma, searchLemmas } from '../core/search';
import type { IndexedLemma, SearchParams } from '../core/search';
import { suggestReading, buildWordIndex, groupStates } from '../core/reader';
import type { ReadingSuggestion, ReadingText, TextInput } from '../core/reader';
import type { AudioMeta } from '../core/audio';
import {
  AUDIO_SPACE_MB,
  fitsAudioQuota,
  hasAudioMeta,
  validateAudioFile,
  validateAudioMeta,
} from '../core/audio';
import {
  ARCHIVE_FORMAT,
  ARCHIVE_FORMAT_VERSION,
  BackupFormatError,
  diffTable,
  findOrphans,
  parseArchiveText,
  rowKey,
  sealSnapshot,
  validateSnapshot,
} from '../core/archiveBackup';
import type { RestorePreview } from '../core/archiveBackup';
import { isBackupSetting } from '../core/settingsClassification';
import { ARCHIVE_TABLES } from '../core/model';
import { HanziDb, SCHEMA_VERSION } from './db';
import { SafetyCopyStore } from './safetyCopies';
import type { SafetyCopyInfo, SafetyCopyReason } from './safetyCopies';
import type {
  ArchiveRepository,
  ArrivalDecision,
  AudioFile,
  CategoryWithCount,
  LemmaDetails,
  LemmaListItem,
  NewExample,
  ReviewInput,
  ReviewResult,
  ExtraReviewResult,
  ProductionContest,
  TagWithCount,
  StatsData,
  TodayStats,
  AudioUsage,
  CatalogAddSummary,
  AddLemmaRelationInput,
  GrammarReviewInput,
  HskProgressItem,
  PointsHistory,
  PointsToday,
} from './repository';
import { AudioQuotaError } from './repository';
import { PondStore } from './pond';

export const SETTING_DEVICE_ID = 'deviceId';
export const SETTING_FIRST_USE = 'firstUseAt';
export const SETTING_LAST_EXPORT = 'export.lastAt';
/** Copia di sicurezza unica delle versioni precedenti: si legge e si elimina, non si scrive più. */
export const SETTING_SAFETY_COPY = 'backup.safetyCopy';
/** Identificativo con cui quella copia compare nell'elenco. */
const PREVIOUS_COPY_ID = 'previous';
import { SETTING_AUDIO_MAX_MB, SETTING_LAST_SYNC } from './settingKeys';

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

const DRAFT_TAG = 'da-completare';
const SETTING_HSK_AUTO = 'hsk.autoAdd';
const SETTING_HSK_AUTO_THRESHOLD = 'hsk.autoAddThreshold';
const SETTING_HSK_AUTO_LAST = 'hsk.autoAdd.last';

/** Settimane di risposte rilette per i punti; prima di così valgono i punti salvati. */
const POINTS_HISTORY_DAYS = 42;

export class DexieArchiveRepository implements ArchiveRepository {
  private cache: Cache | null = null;
  private listeners = new Set<() => void>();
  private deviceId: string | null = null;
  private readonly safetyCopies: SafetyCopyStore;
  /** Obiettivi del giorno, mascotte e monete: tabelle proprie, mai gli stati di ripasso. */
  readonly pond: PondStore;

  constructor(
    readonly db: HanziDb = new HanziDb(),
    private readonly appVersion = '0.0.0',
    private readonly now: () => Date = () => new Date(),
    private readonly catalog: CatalogSource = catalogSource,
  ) {
    this.safetyCopies = new SafetyCopyStore(db.name);
    this.pond = new PondStore({
      db,
      now,
      ready: () => this.getDeviceId(),
      log: (...event) => this.log(...event),
      notify: () => this.notify(),
      scoredSince: async (from) => this.scoredSince(from, await db.days.toArray()),
      extraReviewIds: async (from) =>
        new Set(
          (await this.extraSince(from)).flatMap(
            (e) => (e.payload as { reviewId?: string }).reviewId ?? [],
          ),
        ),
    });
  }

  // ---------- infrastruttura ----------

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed(): void {
    this.cache = null;
    this.listeners.forEach((l) => l());
  }

  /** Avvisa chi ascolta (per esempio il backup) senza svuotare la cache dei lemmi: i lemmi non sono cambiati. */
  private notify(): void {
    this.listeners.forEach((l) => l());
  }

  /** Dati arrivati dalla sincronizzazione: si rileggono da capo. */
  refresh(): void {
    this.changed();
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

  async getDeviceId(): Promise<string> {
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
    if (!this.deviceId) await this.getDeviceId();
    const event = this.event(type, entityType, entityId, payload);
    await this.db.events.add(event);
    return event;
  }

  /** L'evento da scrivere, per chi ne scrive molti insieme (l'id del dispositivo è già stato letto). */
  private event(
    type: EventType,
    entityType: EntityType,
    entityId: string,
    payload: unknown,
  ): ArchiveEvent {
    return {
      id: newId(),
      type,
      entityType,
      entityId,
      payload,
      createdAt: this.iso(),
      deviceId: this.deviceId!,
    };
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

  async listStatesForLemma(lemmaId: string): Promise<SrsState[]> {
    return this.db.srsStates.where('lemmaId').equals(lemmaId).toArray();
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
    before?: Lemma,
  ): Lemma {
    // Provenienza del livello: quella indicata, altrimenti quella di prima se il livello non cambia,
    // altrimenti `manual` (lo ha inserito l'utente). Nessuna provenienza senza livello.
    const source =
      input.hskLevel === null
        ? undefined
        : (input.hskLevelSource ??
          (before && before.hskLevel === input.hskLevel
            ? before.hskLevelSource
            : undefined) ??
          'manual');
    const built: Lemma = {
      ...base,
      simplified: input.simplified,
      pinyin: pinyinNormalize(input.pinyin),
      pinyinNumeric: pinyinToNumeric(input.pinyin),
      pinyinPlain: pinyinPlain(input.pinyin),
      meaningsIt: input.meaningsIt,
      meaningsEn: input.meaningsEn,
      partOfSpeech: input.partOfSpeech,
      hskLevel: input.hskLevel,
      ...(source ? { hskLevelSource: source } : {}),
      notes: input.notes,
      categoryId: input.categoryId,
      updatedAt: this.iso(),
    };
    // Lista HSK 3.0: stato e (se manca) livello si assegnano al salvataggio. Se la lista non è caricata
    // lo stato resta quello di prima (la rete di sicurezza `ensureHskStates` lo completa).
    const index = getLoadedHskIndex();
    if (index) {
      const a = assignHsk(built, index);
      built.hskState = a.hskState;
      if (a.hskLevel !== undefined) {
        built.hskLevel = a.hskLevel;
        built.hskLevelSource = 'list';
      }
    } else if (before?.hskState) {
      built.hskState = before.hskState;
    }
    return built;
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
    const after = this.buildLemma(
      input,
      {
        id,
        createdAt: before.createdAt,
        archived: archived ?? before.archived,
      },
      before,
    );
    // L'id della vecchia app resta: serve a non duplicare il lemma a una nuova importazione.
    if (before.legacyId) after.legacyId = before.legacyId;
    // Le alternative accettate (produzione scritta) non sono nel modulo: restano quelle di prima.
    if (before.acceptedAnswers) after.acceptedAnswers = before.acceptedAnswers;
    // Il preferito non è nel modulo: resta quello di prima.
    if (before.favorite !== undefined) after.favorite = before.favorite;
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
    await loadHskIndex();
    const lemma = await this.db.transaction('rw', this.lemmaTables, () =>
      this.insertLemma(input, newId(), 'create'),
    );
    this.changed();
    return lemma;
  }

  async updateLemma(id: string, input: LemmaInput): Promise<Lemma> {
    await this.getDeviceId();
    await loadHskIndex();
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

  async setFavorite(id: string, favorite: boolean): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction('rw', this.db.lemmas, this.db.events, async () => {
      const lemma = await this.db.lemmas.get(id);
      if (!lemma || Boolean(lemma.favorite) === favorite) return;
      await this.db.lemmas.update(id, { favorite, updatedAt: this.iso() });
      await this.log('update', 'lemma', id, { simplified: lemma.simplified, favorite });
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
        this.db.srsStates,
        this.db.reviews,
        this.db.events,
      ],
      async () => {
        const archived = await this.db.lemmas.filter((l) => l.archived).toArray();
        for (const l of archived) {
          await this.db.srsStates.where('lemmaId').equals(l.id).delete();
          await this.db.reviews.where('lemmaId').equals(l.id).delete();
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

  async listAllExamples(): Promise<Example[]> {
    return this.db.examples.orderBy('createdAt').toArray();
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

  // ---------- ponte con Interactive Hanzi ----------

  async acceptArrivals(
    decisions: readonly ArrivalDecision[],
  ): Promise<(string | null)[]> {
    await this.getDeviceId();
    await loadHskIndex();
    const db = this.db;
    const result = await db.transaction(
      'rw',
      [...this.lemmaTables, db.examples],
      async () => {
        const out: (string | null)[] = [];
        for (const d of decisions) {
          const origin = { source: 'interactive', arrivalIds: d.arrivalIds };
          let lemmaId = d.lemmaId;
          if (lemmaId) {
            const lemma = await db.lemmas.get(lemmaId);
            if (!lemma) throw new Error(`Lemma ${lemmaId} non trovato`);
            // La parola era stata archiviata: se torna dal mondo reale, torna anche qui.
            if (lemma.archived) {
              await db.lemmas.update(lemmaId, { archived: false, updatedAt: this.iso() });
              await this.log('unarchive', 'lemma', lemmaId, {
                simplified: lemma.simplified,
                ...origin,
              });
            }
          } else if (d.create) {
            lemmaId = (await this.insertLemma(d.create, newId(), 'create', origin)).id;
          }
          const lemmaIds = [...new Set([...(lemmaId ? [lemmaId] : []), ...d.linkTo])];
          if (lemmaIds.length) {
            for (const c of d.contexts) await this.addContext(lemmaIds, c, origin);
          }
          out.push(lemmaId);
        }
        return out;
      },
    );
    this.changed();
    return result;
  }

  /** Aggiunge la frase ai lemmi. Una frase già presente non si ripete: si collega e si completa. */
  private async addContext(
    lemmaIds: string[],
    context: ArrivalDecision['contexts'][number],
    origin: Record<string, unknown>,
  ): Promise<void> {
    const chinese = context.chinese.trim();
    const linked = await this.db.examples.where('lemmaIds').anyOf(lemmaIds).toArray();
    const old = linked.find((e) => e.chinese.trim() === chinese);
    const pinyin = context.pinyin.trim() ? pinyinNormalize(context.pinyin) : '';
    const translationIt = context.translationIt.trim();
    if (old) {
      const next: Example = {
        ...old,
        lemmaIds: [...new Set([...old.lemmaIds, ...lemmaIds])],
        pinyin: old.pinyin || pinyin,
        translationIt: old.translationIt || translationIt,
      };
      if (JSON.stringify(next) === JSON.stringify(old)) return;
      await this.db.examples.put(next);
      await this.log('update', 'example', old.id, {
        ...origin,
        before: old,
        after: next,
      });
      return;
    }
    const example: Example = {
      id: newId(),
      lemmaIds,
      chinese,
      pinyin,
      translationIt,
      createdAt: this.iso(),
    };
    await this.db.examples.add(example);
    await this.log('create', 'example', example.id, { ...example, ...origin });
  }

  async loadBridgeData(now = this.now()) {
    const [lemmas, states, events] = await Promise.all([
      this.db.lemmas.toArray(),
      this.db.srsStates.toArray(),
      this.db.events
        .where('createdAt')
        .aboveOrEqual(startOfLocalDay(now).toISOString())
        .toArray(),
    ]);
    return { lemmas, states, events };
  }

  async deleteExample(id: string): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction(
      'rw',
      this.db.examples,
      this.db.events,
      this.db.mediaAssets,
      async () => {
        const ex = await this.db.examples.get(id);
        if (!ex) return;
        await this.db.examples.delete(id);
        await this.log('purge', 'example', id, ex);
        // L'audio della frase non ha più senso senza la frase (fase 7b).
        const audio = await this.db.mediaAssets.where('exampleId').equals(id).toArray();
        for (const a of audio) {
          await this.db.mediaAssets.delete(a.id);
          await this.log('purge', 'media', a.id, {
            lemmaId: a.lemmaId,
            name: a.name,
            exampleId: id,
          });
        }
      },
    );
    this.changed();
  }

  // ---------- testi del lettore (fase 7a) ----------

  async listTexts(): Promise<ReadingText[]> {
    const all = await this.db.texts.orderBy('updatedAt').reverse().toArray();
    return all.filter((t) => !t.archived);
  }

  async getText(id: string): Promise<ReadingText | null> {
    return (await this.db.texts.get(id)) ?? null;
  }

  async createText(input: TextInput): Promise<ReadingText> {
    await this.getDeviceId();
    const now = this.iso();
    const text: ReadingText = {
      id: newId(),
      title: input.title.trim(),
      body: input.body.trim(),
      source: input.source.trim(),
      customWords: [],
      splitWords: [],
      createdAt: now,
      updatedAt: now,
      archived: false,
    };
    await this.db.transaction('rw', this.db.texts, this.db.events, async () => {
      await this.db.texts.add(text);
      await this.log('create', 'text', text.id, {
        title: text.title,
        source: text.source,
        length: text.body.length,
      });
    });
    this.notify();
    return text;
  }

  async updateText(
    id: string,
    patch: Partial<TextInput & Pick<ReadingText, 'customWords' | 'splitWords'>>,
  ): Promise<ReadingText> {
    await this.getDeviceId();
    const updated = await this.db.transaction(
      'rw',
      this.db.texts,
      this.db.events,
      async () => {
        const before = await this.db.texts.get(id);
        if (!before) throw new Error('Testo non trovato');
        const after: ReadingText = {
          ...before,
          ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
          ...(patch.body !== undefined ? { body: patch.body.trim() } : {}),
          ...(patch.source !== undefined ? { source: patch.source.trim() } : {}),
          ...(patch.customWords ? { customWords: [...new Set(patch.customWords)] } : {}),
          ...(patch.splitWords ? { splitWords: [...new Set(patch.splitWords)] } : {}),
          updatedAt: this.iso(),
        };
        const changes: Record<string, { from: unknown; to: unknown }> = {};
        for (const key of [
          'title',
          'body',
          'source',
          'customWords',
          'splitWords',
        ] as const) {
          if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
            changes[key] =
              key === 'body'
                ? { from: before.body.length, to: after.body.length }
                : { from: before[key], to: after[key] };
          }
        }
        await this.db.texts.put(after);
        await this.log('update', 'text', id, { changes });
        return after;
      },
    );
    this.notify();
    return updated;
  }

  async archiveText(id: string): Promise<void> {
    await this.getDeviceId();
    await this.db.transaction('rw', this.db.texts, this.db.events, async () => {
      const text = await this.db.texts.get(id);
      if (!text || text.archived) return;
      await this.db.texts.put({ ...text, archived: true, updatedAt: this.iso() });
      await this.log('archive', 'text', id, { title: text.title });
    });
    this.notify();
  }

  async readingSuggestion(reviewedLemmaIds: string[]): Promise<ReadingSuggestion> {
    if (!reviewedLemmaIds.length) return null;
    const cache = await this.load();
    const lemmas = [...cache.byId.values()];
    const [texts, states, examples] = await Promise.all([
      this.listTexts(),
      this.db.srsStates.toArray(),
      this.db.examples.where('lemmaIds').anyOf(reviewedLemmaIds).toArray(),
    ]);
    const withExamples = new Set(examples.flatMap((e) => e.lemmaIds));
    return suggestReading(
      texts,
      reviewedLemmaIds,
      buildWordIndex(lemmas),
      groupStates(states),
      withExamples,
    );
  }

  // ---------- grammatica (fase 7c) ----------

  async listGrammarStates(): Promise<GrammarState[]> {
    return this.db.grammarStates.toArray();
  }

  async listGrammarReviews(structureId?: string): Promise<GrammarReview[]> {
    const rows = structureId
      ? await this.db.grammarReviews.where('structureId').equals(structureId).toArray()
      : await this.db.grammarReviews.toArray();
    return rows.sort((a, b) => b.answeredAt.localeCompare(a.answeredAt));
  }

  async recordGrammarReview(input: GrammarReviewInput): Promise<GrammarState> {
    if (!(await this.catalog.grammar()).some((c) => c.id === input.structureId))
      throw new Error('Struttura sconosciuta');
    if (![1, 2, 3, 4].includes(input.rating)) throw new Error('Voto non valido');
    if (input.outcome.steps.some((st) => !st.correct) && input.rating !== 1)
      throw new Error('Con un errore nella sequenza il voto è «Di nuovo»');
    const now = this.now();
    const next = await this.db.transaction(
      'rw',
      this.db.grammarStates,
      this.db.grammarReviews,
      this.db.events,
      async () => {
        const previous =
          (await this.db.grammarStates
            .where('structureId')
            .equals(input.structureId)
            .first()) ?? null;
        const state = scheduleGrammar(
          previous,
          input.structureId,
          input.rating,
          now,
          newId,
        );
        await this.db.grammarStates.put(state);
        const review: GrammarReview = {
          id: newId(),
          structureId: input.structureId,
          rating: input.rating,
          answeredAt: now.toISOString(),
          responseMs: Math.max(0, Math.round(input.responseMs)),
          previousState: previous,
          outcome: input.outcome,
        };
        await this.db.grammarReviews.add(review);
        await this.log('grammar.answered', 'grammar', input.structureId, {
          reviewId: review.id,
          rating: input.rating,
          errors: input.outcome.errors,
          steps: input.outcome.steps.map((st) => ({
            step: st.step,
            correct: st.correct,
          })),
          due: state.due,
        });
        return state;
      },
    );
    this.notify();
    return next;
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

  async addTagToLemmas(lemmaIds: string[], name: string): Promise<void> {
    await this.getDeviceId();
    const clean = normalizeTagName(name);
    if (!clean) return;
    await this.db.transaction(
      'rw',
      [this.db.lemmas, this.db.tags, this.db.lemmaTags, this.db.events],
      async () => {
        let tag = await this.db.tags.where('name').equals(clean).first();
        if (!tag) {
          tag = { id: newId(), name: clean };
          await this.db.tags.add(tag);
        }
        for (const lemmaId of new Set(lemmaIds)) {
          const lemma = await this.db.lemmas.get(lemmaId);
          if (!lemma || lemma.archived) continue;
          if (await this.db.lemmaTags.get([lemmaId, tag.id])) continue;
          await this.db.lemmaTags.put({ lemmaId, tagId: tag.id });
          await this.db.lemmas.update(lemmaId, { updatedAt: this.iso() });
          await this.log('update', 'lemma', lemmaId, { addedTag: clean });
        }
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

  async listAllAudio(): Promise<MediaAsset[]> {
    return this.db.mediaAssets.orderBy('createdAt').toArray();
  }

  async audioUsage(): Promise<AudioUsage> {
    const limitMb =
      (await this.getSetting<number>(SETTING_AUDIO_MAX_MB)) ?? AUDIO_SPACE_MB.default;
    let usedBytes = 0;
    let count = 0;
    await this.db.mediaAssets.each((a) => {
      usedBytes += a.size;
      count += 1;
    });
    return { count, usedBytes, limitMb };
  }

  async addAudio(lemmaId: string, file: AudioFile): Promise<MediaAsset> {
    await this.getDeviceId();
    const fileProblem = validateAudioFile(file);
    if (fileProblem) throw new Error(fileProblem);
    const metaProblem = validateAudioMeta(file.meta);
    if (metaProblem) throw new Error(metaProblem);
    const meta = file.meta;
    const asset: MediaAsset = {
      id: newId(),
      lemmaId,
      kind: 'audio',
      mimeType: file.type,
      name: file.name,
      size: file.size,
      blob: file.blob,
      createdAt: this.iso(),
      source: meta.source.trim(),
      license: meta.license,
      ...(meta.license === 'other' ? { licenseText: meta.licenseText?.trim() } : {}),
      ...(meta.speaker?.trim() ? { speaker: meta.speaker.trim() } : {}),
      ...(file.exampleId ? { exampleId: file.exampleId } : {}),
    };
    await this.db.transaction(
      'rw',
      this.db.mediaAssets,
      this.db.events,
      this.db.examples,
      this.db.settings,
      async () => {
        if (file.exampleId) {
          const ex = await this.db.examples.get(file.exampleId);
          if (!ex || !ex.lemmaIds.includes(lemmaId)) throw new Error('Frase non trovata');
        }
        const usage = await this.audioUsage();
        if (!fitsAudioQuota(usage.usedBytes, file.size, usage.limitMb))
          throw new AudioQuotaError(usage.usedBytes, usage.limitMb);
        await this.db.mediaAssets.add(asset);
        const { blob: _blob, ...meta } = asset;
        void _blob;
        await this.log('create', 'media', asset.id, meta);
      },
    );
    this.changed();
    return asset;
  }

  async updateAudioMeta(id: string, meta: AudioMeta): Promise<void> {
    const problem = validateAudioMeta(meta);
    if (problem) throw new Error(problem);
    await this.getDeviceId();
    await this.db.transaction('rw', this.db.mediaAssets, this.db.events, async () => {
      const before = await this.db.mediaAssets.get(id);
      if (!before) throw new Error('Audio non trovato');
      const after: MediaAsset = {
        ...before,
        source: meta.source.trim(),
        license: meta.license,
      };
      delete after.licenseText;
      delete after.speaker;
      delete after.needsMetadata;
      if (meta.license === 'other') after.licenseText = meta.licenseText?.trim();
      if (meta.speaker?.trim()) after.speaker = meta.speaker.trim();
      await this.db.mediaAssets.put(after);
      const pick = (a: MediaAsset) => ({
        source: a.source,
        license: a.license,
        licenseText: a.licenseText,
        speaker: a.speaker,
        needsMetadata: a.needsMetadata,
      });
      await this.log('update', 'media', id, { from: pick(before), to: pick(after) });
    });
    this.changed();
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

  async exportJson({ includeMedia = false } = {}): Promise<ArchiveSnapshot> {
    // Di norma nessun file audio, solo i metadati (fase 7b); con gli audio solo se l'utente lo chiede.
    const snapshot = await this.snapshot({ includeMedia });
    await this.recordExport('json', snapshot.data.lemmas.length);
    return snapshot;
  }

  /** Le tabelle dell'archivio che finiscono in un backup, nell'ordine di ARCHIVE_TABLES. */
  private get archiveTables(): Table<unknown, unknown>[] {
    return ARCHIVE_TABLES.map((name) => this.db.table(name));
  }

  async snapshot({ includeMedia }: { includeMedia: boolean }): Promise<ArchiveSnapshot> {
    const db = this.db;
    const { media, ...rows } = await db.transaction(
      'r',
      this.archiveTables,
      async () => ({
        media: await db.mediaAssets.toArray(),
        lemmas: await db.lemmas.toArray(),
        examples: await db.examples.toArray(),
        categories: await db.categories.toArray(),
        tags: await db.tags.toArray(),
        lemmaTags: await db.lemmaTags.toArray(),
        events: await db.events.orderBy('createdAt').toArray(),
        srsStates: await db.srsStates.toArray(),
        reviews: await db.reviews.orderBy('answeredAt').toArray(),
        sessions: await db.sessions.toArray(),
        texts: await db.texts.toArray(),
        grammarStates: await db.grammarStates.toArray(),
        grammarReviews: await db.grammarReviews.toArray(),
        lemmaRelations: await db.lemmaRelations.toArray(),
        externalWords: await db.externalWords.toArray(),
        aiItems: await db.aiItems.toArray(),
        activities: await db.activities.toArray(),
        activityProgress: await db.activityProgress.toArray(),
        days: await db.days.toArray(),
        dailyPlans: await db.dailyPlans.toArray(),
        mascots: await db.mascots.toArray(),
        coinMoves: await db.coinMoves.toArray(),
        settings: (await db.settings.toArray()).filter((e) => isBackupSetting(e.key)),
      }),
    );
    // Fuori dalla transazione: leggere i file e calcolare il checksum la farebbe chiudere a metà.
    const mediaAssets = await Promise.all(
      media.map(async ({ blob, ...meta }) =>
        includeMedia ? { ...meta, dataBase64: await blobToBase64(blob) } : meta,
      ),
    );
    return sealSnapshot({
      format: ARCHIVE_FORMAT,
      formatVersion: ARCHIVE_FORMAT_VERSION,
      schemaVersion: SCHEMA_VERSION,
      appVersion: this.appVersion,
      exportedAt: this.iso(),
      data: { ...rows, mediaAssets },
    });
  }

  async previewCsvImport(text: string): Promise<ImportPlan> {
    return planCsvImport(parseCsv(text), await this.withRelations(), newId);
  }

  async applyCsvImport(plan: ImportPlan): Promise<ImportPlan> {
    await loadHskIndex();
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

  // ---------- import da Hanzi SRS (fase 4) ----------

  /** Legge solo ciò che serve alla deduplica, usando l'indice `legacyId` per frasi e risposte. */
  private async existingForLegacyImport() {
    const [lemmas, states, exampleIds, reviewIds] = await Promise.all([
      this.db.lemmas.toArray(),
      this.db.srsStates.toArray(),
      this.db.examples.orderBy('legacyId').keys(),
      this.db.reviews.orderBy('legacyId').keys(),
    ]);
    return {
      lemmas,
      states,
      exampleLegacyIds: new Set(exampleIds.map(String)),
      reviewLegacyIds: new Set(reviewIds.map(String)),
    };
  }

  async previewHanziSrsImport(backup: HanziSrsBackup): Promise<HanziSrsPlan> {
    return planHanziSrsImport(backup, await this.existingForLegacyImport(), {
      now: this.now(),
      newId,
    });
  }

  async applyHanziSrsImport(backup: HanziSrsBackup): Promise<HanziSrsPlan> {
    await this.getDeviceId();
    const db = this.db;
    const plan = await db.transaction(
      'rw',
      [
        db.lemmas,
        db.tags,
        db.lemmaTags,
        db.categories,
        db.examples,
        db.srsStates,
        db.reviews,
        db.events,
        db.settings,
      ],
      async () => {
        // Il piano si ricalcola dentro la transazione: se l'archivio è cambiato dopo l'anteprima, vale lo stato attuale.
        const p = planHanziSrsImport(backup, await this.existingForLegacyImport(), {
          now: this.now(),
          newId,
        });
        const categoryByName = new Map(
          (await db.categories.toArray()).map((c) => [c.name.toLowerCase(), c]),
        );
        for (const planned of p.lemmas) {
          const { lemma } = planned;
          if (planned.categoryName) {
            const key = planned.categoryName.toLowerCase();
            let category = categoryByName.get(key);
            if (!category) {
              category = await this.insertCategory(planned.categoryName, null);
              categoryByName.set(key, category);
            }
            lemma.categoryId = category.id;
          }
          await db.lemmas.add(lemma);
          const tags = await this.writeTags(lemma.id, planned.tags);
          await this.log('import', 'lemma', lemma.id, {
            source: 'hanzi-srs',
            legacyId: lemma.legacyId,
            incomplete: planned.incomplete,
            lemma,
            tags,
          });
        }
        for (const example of p.examples) {
          await db.examples.add(example);
          await this.log('import', 'example', example.id, {
            source: 'hanzi-srs',
            example,
          });
        }
        for (const { state, raw } of p.states) {
          await db.srsStates.add(state);
          await this.log('import', 'review', state.lemmaId, {
            source: 'hanzi-srs',
            legacyId: state.legacyId,
            competency: state.competency,
            state,
            raw,
          });
        }
        await db.reviews.bulkAdd(p.reviews);
        if (Object.keys(p.settings).length) {
          await db.settings.put({
            key: SETTING_LEGACY_SETTINGS,
            value: { ...p.settings, importedAt: this.iso() },
          });
        }
        await this.log('import', 'archive', 'archive', {
          source: 'hanzi-srs',
          counts: p.counts,
          competency: LEGACY_COMPETENCY,
          reviewIds: p.reviews.map((r) => r.id),
          issues: p.issues.length,
          kinds: p.kinds,
          grades: p.grades,
          notMigrated: p.notMigrated,
        });
        return p;
      },
    );
    await this.ensureHskStates();
    this.changed();
    return plan;
  }

  // ---------- ripristino e copie di sicurezza ----------

  async previewRestore(
    source: unknown,
  ): Promise<{ snapshot: ArchiveSnapshot; preview: RestorePreview }> {
    const snapshot =
      typeof source === 'string'
        ? await parseArchiveText(source, SCHEMA_VERSION)
        : await validateSnapshot(source, SCHEMA_VERSION);
    const d = snapshot.data;
    const media = await this.db.mediaAssets.toArray();
    const tables = [];
    for (const table of ARCHIVE_TABLES) {
      let rows: unknown[] =
        table === 'mediaAssets' ? media : await this.db.table(table).toArray();
      if (table === 'settings')
        rows = rows.filter((e) => isBackupSetting((e as { key: string }).key));
      const inFile =
        table === 'settings'
          ? d.settings?.filter((e) => isBackupSetting(e.key))
          : d[table];
      const keys = new Set(rows.map((r) => rowKey(table, r) ?? ''));
      tables.push(diffTable(table, inFile, keys));
    }
    const localMedia = new Set(media.map((m) => m.id));
    const kept = this.keptMedia(media, d);
    const audio = tables.find((x) => x.table === 'mediaAssets')!;
    audio.removed = media.length - kept.length;
    return {
      snapshot,
      preview: {
        formatVersion: snapshot.formatVersion,
        schemaVersion: snapshot.schemaVersion,
        appVersion: snapshot.appVersion,
        exportedAt: snapshot.exportedAt,
        tables,
        orphans: findOrphans(d),
        audioWithoutFile: d.mediaAssets.filter(
          (m) => !m.dataBase64 && !localMedia.has(m.id),
        ).length,
      },
    };
  }

  /** Audio locali che restano: quelli citati dal backup e quelli delle parole che il backup contiene. */
  private keptMedia(local: MediaAsset[], data: ArchiveSnapshot['data']): MediaAsset[] {
    const lemmaIds = new Set(data.lemmas.map((l) => l.id));
    const inFile = new Set(data.mediaAssets.map((m) => m.id));
    return local.filter((m) => lemmaIds.has(m.lemmaId) || inFile.has(m.id));
  }

  async restoreSnapshot(snapshot: ArchiveSnapshot, source: string): Promise<void> {
    // Tutto ciò che può fallire (controlli, checksum, lettura degli audio) avviene prima di scrivere.
    await validateSnapshot(snapshot, SCHEMA_VERSION);
    await this.getDeviceId();
    const db = this.db;
    const d = snapshot.data;
    const orphans = findOrphans(d);
    const restoredMedia = d.mediaAssets.flatMap((m, i): MediaAsset[] => {
      const { dataBase64, ...meta } = m;
      if (!dataBase64) return [];
      try {
        return [{ ...meta, blob: base64ToBlob(dataBase64, m.mimeType) }];
      } catch {
        throw new BackupFormatError('badRow', { table: 'mediaAssets', row: i + 1 });
      }
    });
    const restoredIds = new Set(restoredMedia.map((m) => m.id));
    // Backup di prima della v5: i livelli erano HSK 2.0 e si convertono come nella migrazione.
    const conv =
      snapshot.schemaVersion < 5
        ? convertHsk2Levels(d.lemmas, d.tags, d.lemmaTags, newId)
        : { lemmas: d.lemmas, newTags: [], newLinks: [], changes: [] };
    await db.transaction('rw', this.archiveTables, async () => {
      // Gli audio senza dati nel backup restano quelli locali.
      const media = this.keptMedia(await db.mediaAssets.toArray(), d)
        .filter((m) => !restoredIds.has(m.id))
        .concat(restoredMedia);
      const mediaIds = new Set(media.map((m) => m.id));
      const replaced: Partial<Record<ArchiveTable, readonly unknown[]>> = {
        ...d,
        lemmas: conv.lemmas,
        tags: [...d.tags, ...conv.newTags],
        lemmaTags: [...d.lemmaTags, ...conv.newLinks],
        mediaAssets: media,
      };
      for (const name of ARCHIVE_TABLES) {
        const rows = replaced[name];
        // Tabella assente (backup di una versione precedente): quella locale resta com'è.
        if (!rows || name === 'events' || name === 'settings') continue;
        await db.table(name).clear();
        await db.table(name).bulkAdd(rows);
      }
      if (d.settings) {
        // Solo le preferenze: le chiavi tecniche del dispositivo non si leggono dal file e non si toccano.
        const local = await db.settings.toCollection().primaryKeys();
        await db.settings.bulkDelete(local.filter(isBackupSetting));
        await db.settings.bulkAdd(d.settings.filter((e) => isBackupSetting(e.key)));
      }
      // Il log è immutabile: si aggiungono gli eventi che mancano, senza cancellarne né riscriverne.
      const known = new Set(await db.events.toCollection().primaryKeys());
      await db.events.bulkAdd(d.events.filter((e) => !known.has(e.id)));
      const withoutFile = d.mediaAssets.filter((m) => !mediaIds.has(m.id));
      await this.log('restore', 'archive', 'archive', {
        source,
        exportedAt: snapshot.exportedAt,
        appVersion: snapshot.appVersion,
        lemmaCount: d.lemmas.length,
        ...(conv.changes.length > 0 ? { hsk2Converted: conv.changes } : {}),
        ...(orphans.length > 0 ? { orphans } : {}),
        // Gli audio di cui il backup ha solo i metadati: qui restano scritti, per poterli reimportare.
        ...(withoutFile.length > 0 ? { audioWithoutFile: withoutFile } : {}),
      });
    });
    this.changed();
    try {
      await this.ensureHskStates();
    } catch {
      // Il ripristino è già completo e salvato: la lista HSK che non si carica non è un ripristino fallito.
      // I lemmi senza `hskState` restano così fino al prossimo import o ripristino.
    }
    this.changed();
  }

  async createSafetyCopy(
    reason: SafetyCopyReason,
  ): Promise<{ info: SafetyCopyInfo; text: string }> {
    const snapshot = await this.snapshot({ includeMedia: true });
    const text = JSON.stringify(snapshot);
    // Una copia che non si potrebbe rileggere non protegge niente: meglio fermarsi subito.
    await parseArchiveText(text, SCHEMA_VERSION);
    const info: SafetyCopyInfo = {
      id: newId(),
      createdAt: snapshot.exportedAt,
      reason,
      lemmaCount: snapshot.data.lemmas.length,
      bytes: new Blob([text]).size,
    };
    await this.safetyCopies.add(info, text);
    return { info, text };
  }

  async listSafetyCopies(): Promise<SafetyCopyInfo[]> {
    const copies = await this.safetyCopies.list();
    const old = await this.previousSafetyCopy();
    if (!old) return copies;
    const text = JSON.stringify(old);
    return [
      ...copies,
      {
        id: PREVIOUS_COPY_ID,
        createdAt: old.exportedAt,
        reason: 'previous' as const,
        lemmaCount: old.data.lemmas.length,
        bytes: new Blob([text]).size,
      },
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  private async previousSafetyCopy(): Promise<ArchiveSnapshot | null> {
    const old = await this.getSetting<{ snapshot?: ArchiveSnapshot }>(
      SETTING_SAFETY_COPY,
    );
    return old?.snapshot ?? null;
  }

  async readSafetyCopy(id: string): Promise<string | null> {
    if (id !== PREVIOUS_COPY_ID) return this.safetyCopies.read(id);
    const old = await this.previousSafetyCopy();
    return old && JSON.stringify(old);
  }

  async deleteSafetyCopy(id: string): Promise<void> {
    if (id === PREVIOUS_COPY_ID) await this.db.settings.delete(SETTING_SAFETY_COPY);
    else await this.safetyCopies.remove(id);
  }

  // ---------- ripasso SRS ----------

  async loadStudyData(now: Date = this.now()): Promise<StudyData> {
    const cache = await this.load();
    const lemmas = cache.indexed.filter((i) => !i.lemma.archived).map((i) => i.lemma);
    const cutoff = new Date(now.getTime() - ERROR_WINDOW_MS).toISOString();
    const [states, recent, last, examples, audioIds, relations] = await Promise.all([
      this.db.srsStates.toArray(),
      this.db.reviews.where('answeredAt').aboveOrEqual(cutoff).toArray(),
      this.db.reviews.orderBy('answeredAt').reverse().limit(200).toArray(),
      this.db.examples.toArray(),
      // Ascolto (fase 7b): solo gli audio con fonte e licenza.
      this.db.mediaAssets.filter((a) => hasAudioMeta(a)).toArray(),
      this.db.lemmaRelations.toArray(),
    ]);
    const reviews = [...new Map([...recent, ...last].map((r) => [r.id, r])).values()];
    const clozeLemmaIds = new Set<string>();
    for (const ex of examples) {
      for (const id of ex.lemmaIds) {
        const lemma = cache.byId.get(id);
        if (lemma && clozeSegments(ex.chinese, lemma.simplified)) clozeLemmaIds.add(id);
      }
    }
    return {
      lemmas,
      states,
      reviews,
      clozeLemmaIds,
      audioLemmaIds: new Set(audioIds.map((a) => a.lemmaId)),
      similarPairs: relations
        .filter((x) => !x.archived && (x.kind === 'synonym' || x.kind === 'confusable'))
        .map((x) => [x.fromId, x.toId] as const),
    };
  }

  async recordReview(input: ReviewInput): Promise<ReviewResult> {
    if (![1, 2, 3, 4].includes(input.rating)) throw new Error('Valutazione non valida');
    if (!COMPETENCIES.includes(input.competency)) throw new Error('Modalità non valida');
    await this.getDeviceId();
    const now = this.now();
    const db = this.db;
    const result = await db.transaction(
      'rw',
      [db.lemmas, db.srsStates, db.reviews, db.sessions, db.events],
      async () => {
        if (!(await db.lemmas.get(input.lemmaId))) throw new Error('Lemma non trovato');
        const previous =
          (await db.srsStates
            .where('[lemmaId+competency]')
            .equals([input.lemmaId, input.competency])
            .first()) ?? null;
        const state = scheduleReview(
          previous,
          { lemmaId: input.lemmaId, competency: input.competency, newId },
          input.rating,
          now,
        );
        // Solo l'identificativo della vecchia app passa allo stato nuovo; il calcolo resta quello della fase 2.
        if (previous?.legacyId) state.legacyId = previous.legacyId;
        const review: ReviewRecord = {
          id: newId(),
          lemmaId: input.lemmaId,
          competency: input.competency,
          rating: input.rating,
          answeredAt: now.toISOString(),
          responseMs: Math.max(0, Math.round(input.responseMs)),
          sessionId: input.sessionId,
          previousState: previous,
          ...(input.writing && input.competency === 'writing'
            ? { writing: input.writing }
            : {}),
          ...(input.production && input.competency === 'production'
            ? { production: input.production }
            : {}),
          ...(input.listening && input.competency === 'listening'
            ? { listening: input.listening }
            : {}),
          ...(input.audioSource && input.competency === 'listening'
            ? { audioSource: input.audioSource }
            : {}),
          ...(input.confusedWith ? { confusedWith: input.confusedWith } : {}),
          ...(input.roundId ? { roundId: input.roundId } : {}),
        };
        await db.srsStates.put(state);
        await db.reviews.add(review);
        if (input.sessionId) {
          const session = await db.sessions.get(input.sessionId);
          if (session) {
            await db.sessions.update(session.id, {
              completedCount: session.completedCount + 1,
            });
          }
        }
        await this.log('review.answered', 'review', input.lemmaId, {
          reviewId: review.id,
          competency: input.competency,
          rating: input.rating,
          responseMs: review.responseMs,
          sessionId: input.sessionId,
          ...(review.writing
            ? {
                writing: {
                  correct: review.writing.correct,
                  graphicError: review.writing.graphicError,
                },
              }
            : {}),
          ...(review.production
            ? {
                production: {
                  kind: review.production.kind,
                  verdict: review.production.verdict,
                  errorKind: review.production.errorKind ?? null,
                  contested: review.production.contested === true,
                },
              }
            : {}),
          ...(review.listening
            ? {
                listening: {
                  kind: review.listening.kind,
                  target: review.listening.target,
                  correct: review.listening.correct,
                  errorKind: review.listening.errorKind ?? null,
                  rate: review.listening.rate,
                },
              }
            : {}),
          ...(review.audioSource ? { audioSource: review.audioSource } : {}),
          ...(review.confusedWith ? { confusedWith: review.confusedWith } : {}),
          due: state.due,
          first: previous === null,
        });
        // Ripasso infinito con «aggiorna lo stato» attivo: si conta anche come revisione extra.
        if (input.extra) {
          await this.log('review.extra', 'review', input.lemmaId, {
            competency: input.competency,
            rating: input.rating,
            responseMs: review.responseMs,
            sessionId: input.sessionId,
            updatesState: true,
            reviewId: review.id,
          });
        }
        return { review, state };
      },
    );
    this.notify();
    return result;
  }

  async undoReview(reviewId: string): Promise<void> {
    await this.getDeviceId();
    const db = this.db;
    await db.transaction(
      'rw',
      [db.srsStates, db.reviews, db.sessions, db.events],
      async () => {
        const review = await db.reviews.get(reviewId);
        if (!review) throw new Error('Risposta non trovata');
        // Si annulla solo l'ultima risposta della coppia: le successive partono dallo stato che questa ha prodotto.
        const myReps = review.previousState?.reps ?? 0;
        const later = await db.reviews
          .where('[lemmaId+competency]')
          .equals([review.lemmaId, review.competency])
          .filter((r) => r.id !== review.id && (r.previousState?.reps ?? 0) > myReps)
          .count();
        if (later > 0)
          throw new Error('Si può annullare solo l’ultima risposta di una modalità');
        if (review.previousState) await db.srsStates.put(review.previousState);
        else {
          await db.srsStates
            .where('[lemmaId+competency]')
            .equals([review.lemmaId, review.competency])
            .delete();
        }
        await db.reviews.delete(review.id);
        if (review.sessionId) {
          const session = await db.sessions.get(review.sessionId);
          if (session) {
            await db.sessions.update(session.id, {
              completedCount: Math.max(0, session.completedCount - 1),
            });
          }
        }
        await this.log('review.undone', 'review', review.lemmaId, {
          reviewId: review.id,
          competency: review.competency,
          rating: review.rating,
          sessionId: review.sessionId,
          // Per la sincronizzazione: una risposta data altrove dopo questa riparte dallo stato di prima.
          answeredAt: review.answeredAt,
          previousState: review.previousState,
        });
      },
    );
    this.notify();
  }

  async setConfusion(reviewId: string, confusedWith: string | null): Promise<void> {
    await this.getDeviceId();
    const db = this.db;
    await db.transaction('rw', [db.reviews, db.events], async () => {
      const review = await db.reviews.get(reviewId);
      if (!review) throw new Error('Risposta non trovata');
      const next: ReviewRecord = { ...review };
      if (confusedWith) next.confusedWith = confusedWith;
      else delete next.confusedWith;
      await db.reviews.put(next);
      await this.log('review.confused', 'review', review.lemmaId, {
        reviewId,
        confusedWith,
        previous: review.confusedWith ?? null,
      });
    });
    this.notify();
  }

  async confusionPairs(): Promise<ConfusionPair[]> {
    const cache = await this.load();
    const reviews = await this.db.reviews
      .filter((r) => !!r.confusedWith || !!r.production)
      .toArray();
    return confusionPairs(
      reviews,
      cache.indexed.map((i) => i.lemma),
    );
  }

  async recordExtraReview(input: ReviewInput): Promise<ExtraReviewResult> {
    if (![1, 2, 3, 4].includes(input.rating)) throw new Error('Valutazione non valida');
    if (!COMPETENCIES.includes(input.competency)) throw new Error('Modalità non valida');
    await this.getDeviceId();
    const db = this.db;
    const eventId = await db.transaction(
      'rw',
      [db.lemmas, db.sessions, db.events],
      async () => {
        if (!(await db.lemmas.get(input.lemmaId))) throw new Error('Lemma non trovato');
        if (input.sessionId) {
          const session = await db.sessions.get(input.sessionId);
          if (session)
            await db.sessions.update(session.id, {
              completedCount: session.completedCount + 1,
            });
        }
        // Decisione A: solo l'evento, con data, competenza e voto. Stato e storico non cambiano.
        const ev = await this.log('review.extra', 'review', input.lemmaId, {
          competency: input.competency,
          rating: input.rating,
          responseMs: Math.max(0, Math.round(input.responseMs)),
          sessionId: input.sessionId,
          updatesState: false,
          ...(input.production ? { production: input.production } : {}),
          ...(input.listening ? { listening: input.listening } : {}),
          ...(input.audioSource ? { audioSource: input.audioSource } : {}),
          ...(input.confusedWith ? { confusedWith: input.confusedWith } : {}),
          ...(input.roundId ? { roundId: input.roundId } : {}),
        });
        return ev.id;
      },
    );
    this.notify();
    return { eventId };
  }

  async undoExtraReview(eventId: string): Promise<void> {
    await this.getDeviceId();
    const db = this.db;
    await db.transaction('rw', [db.sessions, db.events], async () => {
      const ev = await db.events.get(eventId);
      if (!ev || ev.type !== 'review.extra')
        throw new Error('Revisione extra non trovata');
      const p = ev.payload as { sessionId?: string | null; competency?: string };
      if (p.sessionId) {
        const session = await db.sessions.get(p.sessionId);
        if (session)
          await db.sessions.update(session.id, {
            completedCount: Math.max(0, session.completedCount - 1),
          });
      }
      await this.log('review.extra.undone', 'review', ev.entityId, {
        extraEventId: eventId,
        competency: p.competency,
      });
    });
    this.notify();
  }

  /** Eventi extra non annullati da una data in poi. */
  private async extraSince(fromIso: string): Promise<ArchiveEvent[]> {
    const [extra, undone] = await Promise.all([
      this.db.events.where('type').equals('review.extra').toArray(),
      this.db.events.where('type').equals('review.extra.undone').toArray(),
    ]);
    const gone = new Set(
      undone.map((e) => (e.payload as { extraEventId?: string }).extraEventId),
    );
    return extra.filter((e) => e.createdAt >= fromIso && !gone.has(e.id));
  }

  async countExtraToday(now: Date = this.now()): Promise<number> {
    return (await this.extraSince(startOfLocalDay(now).toISOString())).length;
  }

  async contestProduction(contest: ProductionContest): Promise<void> {
    await this.getDeviceId();
    const db = this.db;
    const form = contestedForm(contest.answer);
    if (!form) throw new Error('Risposta vuota');
    await db.transaction('rw', [db.lemmas, db.examples, db.events], async () => {
      const lemma = await db.lemmas.get(contest.lemmaId);
      if (!lemma) throw new Error('Lemma non trovato');
      await this.log('production.contest', 'lemma', lemma.id, {
        kind: contest.kind,
        answer: form,
        exampleId: contest.exampleId,
      });
      // La risposta contestata diventa un'alternativa accettata (del lemma o della frase tradotta).
      if (contest.kind === 'translate' && contest.exampleId) {
        const ex = await db.examples.get(contest.exampleId);
        if (ex && !(ex.acceptedAnswers ?? []).includes(form)) {
          const acceptedAnswers = [...(ex.acceptedAnswers ?? []), form];
          await db.examples.update(ex.id, { acceptedAnswers });
          await this.log('update', 'example', ex.id, {
            reason: 'production.contest',
            changes: {
              acceptedAnswers: { from: ex.acceptedAnswers ?? [], to: acceptedAnswers },
            },
          });
        }
      } else if (!(lemma.acceptedAnswers ?? []).includes(form)) {
        const acceptedAnswers = [...(lemma.acceptedAnswers ?? []), form];
        await db.lemmas.update(lemma.id, { acceptedAnswers });
        await this.log('update', 'lemma', lemma.id, {
          reason: 'production.contest',
          changes: {
            acceptedAnswers: { from: lemma.acceptedAnswers ?? [], to: acceptedAnswers },
          },
        });
      }
    });
    this.changed();
  }

  async startSession(mode: SessionMode, plannedCount: number): Promise<StudySession> {
    const session: StudySession = {
      id: newId(),
      startedAt: this.iso(),
      endedAt: null,
      plannedCount,
      completedCount: 0,
      mode,
    };
    await this.openDay();
    await this.db.sessions.add(session);
    this.notify();
    return session;
  }

  async finishSession(id: string): Promise<StudySession | null> {
    const session = await this.db.sessions.get(id);
    if (!session) return null;
    // Si può richiamare dopo un annullamento a fine sessione: la data di chiusura si aggiorna.
    const done = { ...session, endedAt: this.iso() };
    await this.db.sessions.put(done);
    this.notify();
    return done;
  }

  async getTodayStats(now: Date = this.now()): Promise<TodayStats> {
    const start = startOfLocalDay(now).toISOString();
    const [cardsSeen, sessions] = await Promise.all([
      this.db.reviews.where('answeredAt').aboveOrEqual(start).count(),
      this.db.sessions.where('startedAt').aboveOrEqual(start).toArray(),
    ]);
    return {
      cardsSeen,
      sessionsCompleted: sessions.filter((s) => s.endedAt && s.completedCount > 0).length,
    };
  }

  async getHomeProgress(now: Date = this.now()): Promise<HomeProgress> {
    const start = startOfLocalDay(now).toISOString();
    const today = await this.db.reviews.where('answeredAt').aboveOrEqual(start).toArray();
    const lemmaIds = [...new Set(today.map((r) => r.lemmaId))];
    // La prima risposta di una parola decide se è nuova: se è di oggi, la parola è stata introdotta oggi.
    const introduced = new Set<string>();
    for (const id of lemmaIds) {
      const earliest = (
        await this.db.reviews.where('lemmaId').equals(id).sortBy('answeredAt')
      )[0];
      if (earliest && earliest.answeredAt >= start) introduced.add(id);
    }
    const learnedToday = introduced.size;
    const consolidatedToday = lemmaIds.length - learnedToday;
    return {
      learnedToday,
      consolidatedToday,
    };
  }

  async getStreakDays(now: Date = this.now()): Promise<number> {
    const keys = await this.db.reviews.orderBy('answeredAt').keys();
    return streakDays([...keys.map(String), ...(await this.extraTimestamps())], now);
  }

  /** Momenti delle risposte del ripasso infinito (eventi non annullati): contano per costanza e serie. */
  private async extraTimestamps(): Promise<string[]> {
    return (await this.extraSince('')).map((e) => e.createdAt);
  }

  // ---------- punti del giorno ----------

  /** Risposte da un giorno in poi, pronte per il calcolo dei punti. */
  private async scoredSince(from: string, days: readonly DayRecord[]): Promise<Scored[]> {
    const db = this.db;
    const start = startOfLocalDay(dayDate(from)).toISOString();
    const [reviews, extra, grammarReviews, activities, cache] = await Promise.all([
      db.reviews.where('answeredAt').aboveOrEqual(start).toArray(),
      this.extraSince(start),
      db.grammarReviews.toArray(),
      this.listActivities(),
      this.load(),
    ]);
    // Una parola è introdotta dalla sua prima risposta, se prima non aveva stati (per esempio importati).
    const firsts = new Map<string, ReviewRecord>();
    for (const r of reviews) {
      if (r.previousState) continue;
      const old = firsts.get(r.lemmaId);
      if (!old || r.answeredAt < old.answeredAt) firsts.set(r.lemmaId, r);
    }
    const ids = [...firsts.keys()];
    const [older, states] = await Promise.all([
      db.reviews.where('lemmaId').anyOf(ids).toArray(),
      db.srsStates.where('lemmaId').anyOf(ids).toArray(),
    ]);
    const known = new Set<string>();
    for (const r of older)
      if (r.answeredAt < firsts.get(r.lemmaId)!.answeredAt) known.add(r.lemmaId);
    for (const s of states)
      if (s.createdAt < firsts.get(s.lemmaId)!.answeredAt) known.add(s.lemmaId);

    const words = new Map(cache.indexed.map((i) => [i.lemma.id, i.lemma.simplified]));
    const dueOf = new Map(days.map((d) => [d.id, d.dueAtStart]));
    type Extra = {
      competency: Competency;
      sessionId?: string | null;
      reviewId?: string;
      roundId?: string;
      listening?: { kind?: string };
    };
    const extras = extra.map((e) => ({ e, p: e.payload as unknown as Extra }));
    return scoreAnswers({
      reviews,
      extraReviewIds: new Set(extras.flatMap(({ p }) => p.reviewId ?? [])),
      extra: extras
        .filter(({ p }) => !p.reviewId)
        .map(({ e, p }) => ({
          at: e.createdAt,
          lemmaId: e.entityId,
          competency: p.competency,
          sessionId: p.sessionId ?? null,
          dictation: p.listening?.kind === 'dictation',
          ...(p.roundId ? { roundId: p.roundId } : {}),
        })),
      grammarReviews: grammarReviews.filter((g) => g.answeredAt >= start),
      activities: activities.filter((a) => (a.progress?.completedAt ?? '') >= start),
      wordOf: (id) => words.get(id) ?? '',
      introductions: new Set(
        [...firsts.values()].filter((r) => !known.has(r.lemmaId)).map((r) => r.id),
      ),
      dueAtStart: (day) => dueOf.get(day) ?? null,
    });
  }

  private openingDay: Promise<DayRecord> | null = null;

  openDay(): Promise<DayRecord> {
    // Le chiamate insieme (avvio e sessione) aspettano la stessa apertura.
    this.openingDay ??= this.createDay().finally(() => {
      this.openingDay = null;
    });
    return this.openingDay;
  }

  private async createDay(): Promise<DayRecord> {
    const db = this.db;
    const now = this.now();
    const id = dayKey(now);
    const found = await db.days.get(id);
    if (found) return found;
    await this.savePoints(id);
    await this.recoverDays(id);
    const cache = await this.load();
    const active = new Set(
      cache.indexed.filter((i) => !i.lemma.archived).map((i) => i.lemma.id),
    );
    const nowIso = now.toISOString();
    const [states, today, goal] = await Promise.all([
      db.srsStates.toArray(),
      db.reviews
        .where('answeredAt')
        .aboveOrEqual(startOfLocalDay(now).toISOString())
        .toArray(),
      this.getSetting(SETTING_POINTS_GOAL),
    ]);
    // Se oggi si è già risposto (app appena aggiornata, altro dispositivo) quelle carte erano scadute stamattina.
    const answered = new Set(
      today
        .filter((r) => r.previousState && r.previousState.due <= r.answeredAt)
        .map((r) => `${r.lemmaId}|${r.competency}`),
    );
    const due = new Set(
      states
        .filter((s) => active.has(s.lemmaId) && s.due <= nowIso)
        .map((s) => `${s.lemmaId}|${s.competency}`),
    );
    const day: DayRecord = {
      id,
      dueAtStart: new Set([...answered, ...due]).size,
      goal: readPointsGoal(goal),
      points: null,
      consolidated: wordStateCounts(
        cache.indexed.map((i) => i.lemma),
        states,
      ).known,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await db.days.put(day);
    this.notify();
    return day;
  }

  /**
   * Giorni di studio precedenti alla tabella dei giorni: la collezione delle dinastie parte dallo storico.
   * Si fa quando manca il primo giorno con risposte, quindi una volta sola (o dopo un ripristino).
   */
  private async recoverDays(today: string): Promise<void> {
    const first = await this.db.reviews.orderBy('answeredAt').first();
    const from = first && dayKey(new Date(first.answeredAt));
    if (!from || from >= today || (await this.db.days.get(from))) return;
    const [days, setting] = await Promise.all([
      this.db.days.toArray(),
      this.getSetting(SETTING_POINTS_GOAL),
    ]);
    const known = new Set(days.map((d) => d.id));
    const goal = readPointsGoal(setting);
    const totals = pointsByDay(await this.scoredSince(from, days));
    await this.db.days.bulkPut(
      [...totals]
        .filter(([id]) => id < today && !known.has(id))
        .map(([id, points]) => {
          // Data di quel giorno: nella sincronizzazione una riga vera vince su questa.
          const at = startOfLocalDay(dayDate(id)).toISOString();
          return { id, dueAtStart: null, goal, points, createdAt: at, updatedAt: at };
        }),
    );
  }

  /** Salva i punti dei giorni già aperti e non ancora chiusi (fino a `before` escluso), prima che lo storico possa mancare. */
  private async savePoints(before: string): Promise<void> {
    const days = await this.db.days.toArray();
    const open = days.filter((d) => d.points === null && d.id < before);
    if (!open.length) return;
    const totals = pointsByDay(
      await this.scoredSince(open.map((d) => d.id).sort()[0], days),
    );
    await this.db.days.bulkPut(
      open.map((d) => ({ ...d, points: totals.get(d.id) ?? 0, updatedAt: this.iso() })),
    );
  }

  async setPointsGoal(goal: number): Promise<void> {
    const value = readPointsGoal(goal);
    await this.setSetting(SETTING_POINTS_GOAL, value);
    const day = await this.openDay();
    await this.db.days.update(day.id, { goal: value, updatedAt: this.iso() });
    this.notify();
  }

  async setPointsShown(shown: boolean): Promise<void> {
    await this.setSetting(SETTING_POINTS_SHOW, shown);
    this.notify();
  }

  private async pointsFrom(from: string) {
    const day = dayKey(this.now());
    const [days, goal, shown] = await Promise.all([
      this.db.days.toArray(),
      this.getSetting(SETTING_POINTS_GOAL),
      this.getSetting(SETTING_POINTS_SHOW),
    ]);
    const all = await this.scoredSince(from, days);
    const scored = all.filter((s) => s.day === day);
    const today = days.find((d) => d.id === day);
    return {
      all,
      days: days.sort((a, b) => a.id.localeCompare(b.id)),
      today: {
        shown: shown !== false,
        goal: today?.goal ?? readPointsGoal(goal),
        day,
        dueAtStart: today?.dueAtStart ?? null,
        scored,
        total: Math.max(sumPoints(scored).total, today?.points ?? 0),
      },
    };
  }

  private async reportPoints(): Promise<DailyReportData['points']> {
    const { all, days, today } = await this.pointsFrom(
      addDays(dayKey(this.now()), 1 - POINTS_HISTORY_DAYS),
    );
    return today.shown ? { scored: all, days } : null;
  }

  async getPointsToday(): Promise<PointsToday> {
    return (await this.pointsFrom(dayKey(this.now()))).today;
  }

  async loadPointsHistory(): Promise<PointsHistory> {
    const [{ all, days, today }, cache, states] = await Promise.all([
      this.pointsFrom(addDays(dayKey(this.now()), 1 - POINTS_HISTORY_DAYS)),
      this.load(),
      this.db.srsStates.toArray(),
    ]);
    const byDay = pointsByDay(all);
    for (const d of days) byDay.set(d.id, Math.max(byDay.get(d.id) ?? 0, d.points ?? 0));
    return {
      ...today,
      byDay,
      days,
      history: all,
      consolidated: wordStateCounts(
        cache.indexed.map((i) => i.lemma),
        states,
      ).known,
    };
  }

  async loadStatsData(now: Date = this.now()): Promise<StatsData> {
    const cache = await this.load();
    const monthStart = windowStart(now, MONTH_DAYS).toISOString();
    const weekStart = windowStart(now, WEEK_DAYS).toISOString();
    const [states, reviews, keys, sessions] = await Promise.all([
      this.db.srsStates.toArray(),
      this.db.reviews.where('answeredAt').aboveOrEqual(monthStart).toArray(),
      // Solo le chiavi dell'indice: non si leggono le righe complete (con lo stato precedente).
      this.db.reviews.orderBy('answeredAt').keys(),
      this.db.sessions.where('startedAt').aboveOrEqual(weekStart).toArray(),
    ]);
    return {
      lemmas: cache.indexed.map((i) => i.lemma),
      states,
      reviews,
      // Le risposte regolari (indice) più quelle del ripasso infinito: un giorno di sola revisione extra conta.
      reviewTimestamps: [...keys.map(String), ...(await this.extraTimestamps())],
      sessions,
      extra: (await this.extraSince(monthStart)).map((e) => ({
        at: e.createdAt,
        competency: (e.payload as { competency: Competency }).competency,
      })),
      contests: (
        await this.db.events.where('type').equals('production.contest').toArray()
      )
        .map((e) => e.createdAt)
        .filter((at) => at >= monthStart),
    };
  }

  async loadDailyReportData(): Promise<DailyReportData> {
    const [study, lemmas, hsk, catalog] = await Promise.all([
      this.loadStudyData(),
      this.db.lemmas.toArray(),
      loadHskIndex(),
      this.catalog.grammar().catch(() => null),
    ]);
    const [reviews, sessions, grammarReviews, extra, resets] = await Promise.all([
      this.db.reviews.toArray(),
      this.db.sessions.toArray(),
      this.db.grammarReviews.toArray(),
      this.extraSince(''),
      this.db.events.where('type').equals('srs.reset').toArray(),
    ]);
    return {
      lemmas,
      states: study.states,
      reviews,
      sessions,
      grammarReviews,
      grammarCards:
        catalog?.map((c) => ({
          id: c.id,
          title: c.title.it,
          level: c.level,
          verified: c.status === 'verified',
        })) ?? null,
      extra: extra.map((e) => {
        const p = e.payload as Omit<ExtraAnswer, 'at'>;
        return {
          at: e.createdAt,
          competency: p.competency,
          rating: p.rating,
          sessionId: p.sessionId ?? null,
          ...(p.audioSource ? { audioSource: p.audioSource } : {}),
          ...(p.reviewId ? { reviewId: p.reviewId } : {}),
        };
      }),
      hsk,
      clozeLemmaIds: study.clozeLemmaIds,
      audioLemmaIds: study.audioLemmaIds,
      hskAuto: await this.hskAutoSettings(),
      lastSyncAt: (await this.getSetting<string>(SETTING_LAST_SYNC)) ?? null,
      activities: await this.listActivities(),
      points: await this.reportPoints(),
      srsResetAt:
        resets
          .map((e) => e.createdAt)
          .sort()
          .at(-1) ?? null,
    };
  }

  async eraseSummary(): Promise<EraseSummary> {
    const { db } = this;
    const [words, dates, grammar, texts, activities, audio, copies, backup, sync] =
      await Promise.all([
        db.lemmas.count(),
        db.reviews.orderBy('answeredAt').keys(),
        db.grammarReviews.toArray(),
        db.texts.count(),
        db.activities.count(),
        db.mediaAssets.count(),
        this.listSafetyCopies(),
        this.getSetting<string>('backup.lastAt'),
        this.getSetting<string>(SETTING_LAST_SYNC),
      ]);
    const answered = [...dates.map(String), ...grammar.map((g) => g.answeredAt)];
    return {
      words,
      answers: answered.length,
      days: new Set(answered.map((d) => dayKey(new Date(d)))).size,
      texts: texts + activities,
      audio,
      safetyCopies: copies.length,
      everOnline: !!(backup || sync),
    };
  }

  async eraseArchive(): Promise<void> {
    await this.db.delete();
    await this.safetyCopies.destroy();
  }

  async resetSrs(): Promise<{ states: number; reviews: number }> {
    await this.getDeviceId();
    // I punti si calcolano dalle risposte, che qui spariscono: prima si salvano, anche quelli di oggi.
    await this.openDay();
    await this.savePoints(addDays(dayKey(this.now()), 1));
    // Lo stesso vale per obiettivi completati e monete maturate: poi restano, qualunque cosa succeda alle risposte.
    await this.pond.settle();
    const db = this.db;
    const counts = await db.transaction(
      'rw',
      [db.srsStates, db.reviews, db.events],
      async () => {
        const states = await db.srsStates.count();
        const reviews = await db.reviews.count();
        await db.srsStates.clear();
        await db.reviews.clear();
        await this.log('srs.reset', 'archive', 'archive', { states, reviews });
        return { states, reviews };
      },
    );
    this.notify();
    return counts;
  }

  // ---------- lista HSK 3.0 (R2) ----------

  async ensureHskStates(): Promise<number> {
    const index = await loadHskIndex();
    await this.getDeviceId();
    const n = await this.db.transaction(
      'rw',
      [this.db.lemmas, this.db.events, this.db.settings],
      async () => {
        const lemmas = await this.db.lemmas.toArray();
        const result = assignHskToLemmas(lemmas, index);
        if (!result.lemmas.length) return 0;
        await this.db.lemmas.bulkPut(result.lemmas);
        for (const c of result.changes) {
          await this.log('update', 'lemma', c.lemmaId, {
            reason: 'hsk.ensure',
            changes: {
              hskState: c.hskState,
              ...(c.hskLevel ? { hskLevel: c.hskLevel, hskLevelSource: 'list' } : {}),
            },
          });
        }
        return result.lemmas.length;
      },
    );
    if (n) this.changed();
    return n;
  }

  async listHskProgress(): Promise<HskProgressItem[]> {
    const [lemmas, states] = await Promise.all([
      this.db.lemmas.toArray(),
      this.db.srsStates.toArray(),
    ]);
    const started = new Set(states.filter((s) => s.reps > 0).map((s) => s.lemmaId));
    return lemmas
      .filter((l) => !l.archived)
      .map((l) => ({ zh: l.simplified, lemmaId: l.id, started: started.has(l.id) }));
  }

  async studyHskWord(zh: string): Promise<Lemma | null> {
    const index = await loadHskIndex();
    const entry = index.byZh.get(zh);
    if (!entry) return null;
    await this.getDeviceId();
    const words = await orElse(wordsForEntries(this.catalog, [entry]), new Map());
    const lemma = await this.db.transaction('rw', this.catalogTables, async () => {
      const existing = await this.db.lemmas.where('simplified').equals(zh).first();
      if (existing) {
        if (existing.archived) {
          await this.db.lemmas.update(existing.id, {
            archived: false,
            updatedAt: this.iso(),
          });
          await this.log('unarchive', 'lemma', existing.id, {
            simplified: zh,
            reason: 'hsk.study',
          });
        }
        return { ...existing, archived: false };
      }
      return this.insertHskEntry(entry, words.get(zh), 'hsk.study');
    });
    this.changed();
    return lemma;
  }

  /** Parola della lista: completa, con le sue frasi, se il catalogo la conosce; altrimenti bozza in inglese. */
  private async insertHskEntry(
    entry: HskEntry,
    word: CatalogWord | undefined,
    reason: string,
  ): Promise<Lemma> {
    if (!word)
      return this.insertLemma(this.hskEntryInput(entry), newId(), 'create', { reason });
    const lemma = await this.insertLemma(
      catalogLemmaInput(word.item, entry),
      newId(),
      'create',
      { reason, catalogId: word.item.id },
    );
    await this.linkCatalogPhrases(word.phrases.map((p) => [p, [lemma.id]]));
    return lemma;
  }

  private hskEntryInput(entry: HskEntry): LemmaInput {
    return {
      simplified: entry.zh,
      pinyin: listPinyin(entry.py),
      meaningsIt: [],
      meaningsEn: entry.en ? [entry.en] : [],
      partOfSpeech: null,
      hskLevel: entry.level as HskLevel,
      hskLevelSource: 'list',
      notes: '',
      categoryId: null,
      tags: [DRAFT_TAG],
    };
  }

  private autoAddRunning: Promise<HskAutoAddSummary | null> | null = null;

  autoAddHskWords(): Promise<HskAutoAddSummary | null> {
    // Chiamate ravvicinate (per esempio la pagina che si rimonta) condividono lo stesso lavoro: una sola decina.
    this.autoAddRunning ??= this.runAutoAdd().finally(() => {
      this.autoAddRunning = null;
    });
    return this.autoAddRunning;
  }

  /** Aggiunta automatica delle parole HSK: accesa salvo scelta contraria, con la soglia nei limiti. */
  private async hskAutoSettings(): Promise<{ enabled: boolean; threshold: number }> {
    const stored = await this.getSetting<number>(SETTING_HSK_AUTO_THRESHOLD);
    // Le Impostazioni salvano gli interruttori come 1 o 0: anche 0 vuol dire spenta.
    const on = await this.getSetting<boolean | number>(SETTING_HSK_AUTO);
    return {
      enabled: on === undefined || on === null || Boolean(on),
      threshold:
        typeof stored === 'number' && stored >= HSK_AUTO_THRESHOLD.min
          ? Math.min(stored, HSK_AUTO_THRESHOLD.max)
          : HSK_AUTO_THRESHOLD.default,
    };
  }

  private async runAutoAdd(): Promise<HskAutoAddSummary | null> {
    const { enabled, threshold } = await this.hskAutoSettings();
    if (!enabled) return null;
    // Con zero parole nuove al giorno non serve far crescere la riserva.
    if ((await this.getSetting<number>(SETTING_NEW_PER_DAY)) === 0) return null;
    const [lemmas, states] = await Promise.all([
      this.db.lemmas.toArray(),
      this.db.srsStates.toArray(),
    ]);
    // Archivio vuoto: si lascia l'invito di benvenuto, la lista si sceglie a mano.
    if (!lemmas.length) return null;
    if (countNewLemmas(lemmas, states) >= threshold) return null;
    const index = await loadHskIndex();
    const picked = planAutoAdd(
      index,
      new Set(lemmas.map((l) => l.simplified)),
      countNewLemmas(lemmas, states),
      threshold,
      HSK_AUTO_BATCH,
      (await this.getSetting<number>(SETTING_START_LEVEL)) ?? 1,
    );
    if (!picked.length) return null;
    await this.getDeviceId();
    const summary = summarizeAutoAdd(picked, this.iso());
    const words = await orElse(wordsForEntries(this.catalog, picked), new Map());
    await this.db.transaction('rw', this.catalogTables, async () => {
      for (const entry of picked)
        await this.insertHskEntry(entry, words.get(entry.zh), 'hsk.auto');
      await this.setSetting(SETTING_HSK_AUTO_LAST, summary);
    });
    this.changed();
    return summary;
  }

  // ---------- catalogo di partenza (0.10.0) ----------

  private get catalogTables() {
    return [...this.lemmaTables, this.db.examples];
  }

  /**
   * Collega le frasi del catalogo ai lemmi (dentro la transazione della modifica). Una frase già in archivio, anche
   * scritta dall'utente, non si ripete: si aggiunge solo il collegamento. Restituisce quante frasi sono nuove.
   */
  private async linkCatalogPhrases(
    links: readonly (readonly [CatalogPhrase, readonly string[]])[],
  ): Promise<number> {
    if (!links.length) return 0;
    const wanted = new Map<string, { phrase: CatalogPhrase; lemmaIds: Set<string> }>();
    for (const [phrase, lemmaIds] of links) {
      const key = phrase.zh.trim();
      const cur = wanted.get(key) ?? { phrase, lemmaIds: new Set() };
      lemmaIds.forEach((id) => cur.lemmaIds.add(id));
      wanted.set(key, cur);
    }
    const old = new Map<string, Example>();
    await this.db.examples.each((e) => {
      const key = e.chinese.trim();
      if (wanted.has(key) && !old.has(key)) old.set(key, e);
    });
    const fresh: Example[] = [];
    const events: ArchiveEvent[] = [];
    for (const [key, { phrase, lemmaIds }] of wanted) {
      const before = old.get(key);
      if (before) {
        const after = {
          ...before,
          lemmaIds: [...new Set([...before.lemmaIds, ...lemmaIds])],
        };
        if (after.lemmaIds.length === before.lemmaIds.length) continue;
        await this.db.examples.put(after);
        events.push(
          this.event('update', 'example', before.id, {
            reason: 'catalog',
            catalogId: phrase.id,
            before,
            after,
          }),
        );
        continue;
      }
      const example: Example = {
        id: newId(),
        lemmaIds: [...lemmaIds],
        chinese: key,
        pinyin: pinyinNormalize(phrase.pinyin),
        translationIt: phrase.it,
        createdAt: this.iso(),
      };
      fresh.push(example);
      events.push(
        this.event('create', 'example', example.id, {
          ...example,
          reason: 'catalog',
          catalogId: phrase.id,
        }),
      );
    }
    await this.db.examples.bulkAdd(fresh);
    await this.db.events.bulkAdd(events);
    return fresh.length;
  }

  async addCatalogWords(items: readonly CatalogLemma[]): Promise<CatalogAddSummary> {
    await this.getDeviceId();
    const index = await loadHskIndex();
    const phrases = await phrasesOf(this.catalog, items).catch(
      () => new Map<string, CatalogPhrase[]>(),
    );
    const summary = await this.db.transaction('rw', this.catalogTables, async () => {
      const known = new ArchiveWords(await this.db.lemmas.toArray());
      const seen = new Set<string>();
      const out: CatalogAddSummary = { added: 0, present: 0, archived: 0, examples: 0 };
      const lemmas: Lemma[] = [];
      const events: ArchiveEvent[] = [];
      const links: [CatalogPhrase, string[]][] = [];
      for (const item of items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        const old = known.find(item);
        if (old) {
          if (old.archived) out.archived++;
          else out.present++;
          continue;
        }
        const id = newId();
        const lemma = this.buildLemma(
          cleanLemmaInput(catalogLemmaInput(item, index.byZh.get(item.simplified))),
          { id, createdAt: this.iso(), archived: false },
        );
        lemmas.push(lemma);
        events.push(
          this.event('create', 'lemma', id, {
            reason: 'catalog',
            catalogId: item.id,
            lemma,
            tags: [],
          }),
        );
        for (const p of phrases.get(item.id) ?? []) links.push([p, [id]]);
      }
      await this.db.lemmas.bulkAdd(lemmas);
      await this.db.events.bulkAdd(events);
      out.added = lemmas.length;
      out.examples = await this.linkCatalogPhrases(links);
      return out;
    });
    if (summary.added) this.changed();
    return summary;
  }

  async addCatalogPhrases(
    items: readonly CatalogPhrase[],
  ): Promise<{ added: number; skipped: number }> {
    await this.getDeviceId();
    const summary = await this.db.transaction('rw', this.catalogTables, async () => {
      const wanted = new Set(items.flatMap((p) => p.words));
      const lemmas = await this.db.lemmas
        .filter((l) => !l.archived && wanted.has(l.simplified))
        .toArray();
      const links = items
        .map((p) => [p, lemmas.filter((l) => isPhraseOf(p, l)).map((l) => l.id)] as const)
        .filter(([, ids]) => ids.length > 0);
      const added = await this.linkCatalogPhrases(links);
      return { added, skipped: items.length - links.length };
    });
    this.changed();
    return summary;
  }

  async previewCatalogCompletion(): Promise<CatalogCompletion[]> {
    const catalog = await allCatalogLemmas(this.catalog);
    return planCompletion(await this.db.lemmas.toArray(), catalog);
  }

  async applyCatalogCompletion(lemmaIds: readonly string[]): Promise<number> {
    await this.getDeviceId();
    await loadHskIndex();
    const catalog = await allCatalogLemmas(this.catalog);
    const chosen = new Set(lemmaIds);
    const planned = await this.previewCatalogCompletion();
    const phrases = await phrasesOf(
      this.catalog,
      planned.filter((c) => chosen.has(c.lemmaId)).map((c) => c.item),
    ).catch(() => new Map<string, CatalogPhrase[]>());
    const count = await this.db.transaction('rw', this.catalogTables, async () => {
      // Si ricalcola qui: tra l'anteprima e la conferma il lemma può essere cambiato.
      const lemmas = (await this.db.lemmas.bulkGet([...chosen])).filter(
        (l): l is Lemma => !!l,
      );
      const byId = new Map(lemmas.map((l) => [l.id, l]));
      const plan = planCompletion(lemmas, catalog);
      const links: [CatalogPhrase, string[]][] = [];
      for (const c of plan) {
        const before = byId.get(c.lemmaId)!;
        const tags = await this.tagNamesOf(before.id);
        await this.modifyLemma(
          before.id,
          {
            simplified: before.simplified,
            pinyin: before.pinyin,
            meaningsEn: before.meaningsEn,
            partOfSpeech: before.partOfSpeech,
            hskLevel: before.hskLevel,
            notes: before.notes,
            categoryId: before.categoryId,
            ...c.patch,
            tags: tags.filter((t) => t !== DRAFT_TAG),
          },
          'update',
          { reason: 'catalog.complete', catalogId: c.item.id },
        );
        if (!(await this.db.examples.where('lemmaIds').equals(before.id).count()))
          for (const p of phrases.get(c.item.id) ?? []) links.push([p, [before.id]]);
      }
      await this.linkCatalogPhrases(links);
      return plan.length;
    });
    if (count) this.changed();
    return count;
  }

  async openCatalogText(item: CatalogDialogue | CatalogText): Promise<ReadingText> {
    await this.getDeviceId();
    const id = catalogTextId(item.id);
    const text = await this.db.transaction(
      'rw',
      this.db.texts,
      this.db.events,
      async () => {
        const old = await this.db.texts.get(id);
        if (old && !old.archived) return old;
        const now = this.iso();
        if (old) {
          const back: ReadingText = { ...old, archived: false, updatedAt: now };
          await this.db.texts.put(back);
          await this.log('unarchive', 'text', id, { title: old.title });
          return back;
        }
        const input = catalogTextInput(item);
        const created: ReadingText = {
          id,
          ...input,
          customWords: [],
          splitWords: [],
          createdAt: now,
          updatedAt: now,
          archived: false,
        };
        await this.db.texts.add(created);
        await this.log('create', 'text', id, {
          title: input.title,
          source: input.source,
          length: input.body.length,
          catalogId: item.id,
        });
        return created;
      },
    );
    this.notify();
    return text;
  }

  async grammarChoices(): Promise<GrammarChoices> {
    return (await this.getSetting<GrammarChoices>(SETTING_GRAMMAR_ACTIVE)) ?? {};
  }

  async setGrammarActive(ids: readonly string[], active: boolean): Promise<void> {
    await this.db.transaction('rw', this.db.settings, async () => {
      const next = { ...(await this.grammarChoices()) };
      for (const id of ids) next[id] = active;
      await this.db.settings.put({ key: SETTING_GRAMMAR_ACTIVE, value: next });
    });
    this.notify();
  }

  /**
   * Applica le modifiche confermate dall'anteprima: crea le parole nuove, completa le esistenti (senza
   * sovrascrivere un livello già presente) e aggiunge le frasi d'esempio non ancora presenti.
   */
  async applyDraftChanges(changes: readonly DraftChange[]): Promise<number> {
    await this.getDeviceId();
    await loadHskIndex();
    let applied = 0;
    await this.db.transaction('rw', [...this.lemmaTables, this.db.examples], async () => {
      for (const change of changes) {
        if (change.kind === 'create') {
          const lemma = await this.insertLemma(
            {
              simplified: change.zh,
              pinyin: change.patch.pinyin ?? '',
              meaningsIt: change.patch.meaningsIt ?? [],
              meaningsEn: [],
              partOfSpeech: null,
              hskLevel: change.patch.hskLevel ?? null,
              ...(change.patch.hskLevel ? { hskLevelSource: 'ai' as const } : {}),
              notes: '',
              categoryId: null,
              tags: [],
            },
            newId(),
            'create',
            { reason: 'drafts.ai' },
          );
          await this.addDraftExample(lemma.id, change.patch.example);
          applied++;
          continue;
        }
        if (!change.lemmaId) continue;
        const before = await this.db.lemmas.get(change.lemmaId);
        if (!before || before.archived) continue;
        const tags = await this.tagNamesOf(before.id);
        const next = { ...before, ...change.patch };
        const hasLevel = before.hskLevel !== null;
        const levelPatch =
          !hasLevel && change.patch.hskLevel
            ? { hskLevel: change.patch.hskLevel, hskLevelSource: 'ai' as const }
            : {};
        const merged = { ...next, ...levelPatch };
        const complete = draftReasons({ ...merged, hskState: 'in lista' }).length === 0;
        await this.modifyLemma(
          before.id,
          {
            simplified: before.simplified,
            pinyin: merged.pinyin,
            meaningsIt: merged.meaningsIt,
            meaningsEn: merged.meaningsEn,
            partOfSpeech: before.partOfSpeech,
            hskLevel: merged.hskLevel,
            ...(merged.hskLevelSource ? { hskLevelSource: merged.hskLevelSource } : {}),
            notes: before.notes,
            categoryId: before.categoryId,
            tags: complete ? tags.filter((t) => t !== DRAFT_TAG) : tags,
          },
          'update',
          { reason: 'drafts.ai' },
        );
        await this.addDraftExample(before.id, change.patch.example);
        applied++;
      }
    });
    if (applied) this.changed();
    return applied;
  }

  /** Frase d'esempio dalla risposta dell'AI, se la parola non ne ha già una uguale. */
  private async addDraftExample(
    lemmaId: string,
    chinese: string | undefined,
  ): Promise<void> {
    if (!chinese) return;
    const existing = await this.db.examples.where('lemmaIds').equals(lemmaId).toArray();
    if (existing.some((e) => e.chinese === chinese)) return;
    const example = {
      id: newId(),
      lemmaIds: [lemmaId],
      chinese,
      pinyin: '',
      translationIt: '',
      createdAt: this.iso(),
    };
    await this.db.examples.add(example);
    await this.log('create', 'example', example.id, { ...example, reason: 'drafts.ai' });
  }

  // ---------- impostazioni ----------

  async getSetting<T>(key: string): Promise<T | undefined> {
    const entry = await this.db.settings.get(key);
    return entry?.value as T | undefined;
  }

  async importAiItems(
    items: readonly AiImportItem[],
  ): Promise<{ saved: number; skippedWords: string[] }> {
    const now = new Date().toISOString();
    let saved = 0;
    const skippedWords: string[] = [];
    const existing = new Set(
      (await this.load()).indexed
        .filter((i) => !i.lemma.archived)
        .map((i) => i.lemma.simplified),
    );
    for (const item of items) {
      if (item.kind === 'lemma') {
        const word = String(item.data.simplified);
        if (existing.has(word)) {
          skippedWords.push(word);
          continue;
        }
        await this.createLemma({
          simplified: word,
          pinyin: String(item.data.pinyin),
          meaningsIt: item.data.meaningsIt as string[],
          meaningsEn: [],
          partOfSpeech: null,
          hskLevel: null,
          notes: '',
          categoryId: null,
          tags: [],
        });
        existing.add(word);
        saved++;
      } else if (item.kind === 'greeting') {
        await this.setSetting('home.greeting', item.data);
        saved++;
      } else {
        await this.db.aiItems.put({
          id: `${item.kind}:${item.id}`,
          kind: item.kind,
          section: SECTION_OF[item.kind],
          data: item.data,
          importedAt: now,
        });
        saved++;
      }
    }
    this.changed();
    return { saved, skippedWords };
  }

  async listActivities(): Promise<ShelvedActivity[]> {
    const today = dayKey(this.now());
    const [rows, progress] = await Promise.all([
      this.db.activities.toArray(),
      this.db.activityProgress.toArray(),
    ]);
    const byId = new Map(progress.map((p) => [p.id, p]));
    return rows
      .map((activity) => {
        const p = byId.get(activity.id) ?? null;
        return { activity, progress: p, shelf: shelfOf(activity, p, today) };
      })
      .sort(
        (a, b) =>
          (b.activity.day ?? '').localeCompare(a.activity.day ?? '') ||
          a.activity.importedAt.localeCompare(b.activity.importedAt) ||
          a.activity.id.localeCompare(b.activity.id),
      );
  }

  async getActivity(id: string): Promise<ShelvedActivity | null> {
    const [activity, progress = null] = await Promise.all([
      this.db.activities.get(id),
      this.db.activityProgress.get(id),
    ]);
    if (!activity) return null;
    return { activity, progress, shelf: shelfOf(activity, progress, dayKey(this.now())) };
  }

  async importActivities(drafts: readonly ActivityDraft[]): Promise<PlannedActivity[]> {
    await this.getDeviceId();
    const db = this.db;
    const planned = await db.transaction(
      'rw',
      [db.activities, db.activityProgress, db.events],
      async () => {
        const plan = planActivities(
          drafts,
          await db.activities.toArray(),
          new Map((await db.activityProgress.toArray()).map((p) => [p.id, p])),
          { today: dayKey(this.now()), now: this.iso() },
        );
        for (const { outcome, activity } of plan) {
          if (outcome === 'same') continue;
          await db.activities.put(activity);
          await this.log('activity.imported', 'activity', activity.id, {
            outcome,
            kind: activity.kind,
            day: activity.day,
          });
        }
        return plan;
      },
    );
    this.notify();
    return planned;
  }

  async moveActivity(id: string, day: string): Promise<void> {
    await this.db.activities.update(id, { day, updatedAt: this.iso() });
    this.notify();
  }

  /** Modifica l'avanzamento nella stessa transazione in cui lo legge. */
  private async progressOf(
    id: string,
    change: (p: ActivityProgress, questions: number) => Promise<ActivityProgress>,
  ): Promise<ActivityProgress> {
    await this.getDeviceId();
    const db = this.db;
    const next = await db.transaction(
      'rw',
      [db.activities, db.activityProgress, db.events],
      async () => {
        const activity = await db.activities.get(id);
        if (!activity) throw new Error('Attività non trovata');
        const now = this.iso();
        const old = (await db.activityProgress.get(id)) ?? emptyProgress(id, now);
        const p = { ...(await change(old, stepCount(activity))), updatedAt: now };
        await db.activityProgress.put(p);
        return p;
      },
    );
    this.notify();
    return next;
  }

  async postponeActivity(id: string): Promise<void> {
    await this.progressOf(id, async (p) => ({ ...p, laterOn: dayKey(this.now()) }));
  }

  setActivityStep(id: string, step: number, ms: number): Promise<ActivityProgress> {
    return this.progressOf(id, async (p, steps) => {
      const done = step >= steps && !p.completedAt;
      const total = p.ms + ms;
      if (done)
        await this.log('activity.completed', 'activity', id, {
          ms: total,
          answered: p.answers.length,
          correct: p.answers.filter((a) => a.correct).length,
        });
      return {
        ...p,
        step: Math.min(step, steps),
        ms: total,
        startedAt: p.startedAt ?? this.iso(),
        completedAt: done ? this.iso() : p.completedAt,
      };
    });
  }

  answerActivity(id: string, answer: ActivityAnswer): Promise<ActivityProgress> {
    return this.progressOf(id, async (p) => {
      // La prima risposta resta: un doppio tocco non la cambia.
      if (p.answers.some((a) => a.questionId === answer.questionId)) return p;
      await this.log('activity.answered', 'activity', id, { ...answer });
      return {
        ...p,
        ms: p.ms + answer.ms,
        startedAt: p.startedAt ?? this.iso(),
        answers: [...p.answers, answer],
      };
    });
  }

  gradeActivityReason(
    id: string,
    questionId: string,
    grade: SelfGrade,
  ): Promise<ActivityProgress> {
    return this.progressOf(id, async (p) => {
      await this.log('activity.answered', 'activity', id, {
        questionId,
        selfGrade: grade,
      });
      return {
        ...p,
        answers: p.answers.map((a) =>
          a.questionId === questionId ? { ...a, selfGrade: grade } : a,
        ),
      };
    });
  }

  async listLemmaRelations(): Promise<LemmaRelation[]> {
    return (await this.db.lemmaRelations.toArray()).filter((r) => !r.archived);
  }

  async addLemmaRelation(input: AddLemmaRelationInput): Promise<LemmaRelation> {
    if (!(SAVED_RELATION_KINDS as readonly string[]).includes(input.kind))
      throw new Error('Tipo di relazione sconosciuto');
    if (input.fromId === input.toId)
      throw new Error('Una parola non può legarsi a sé stessa');
    const now = this.now();
    const relation = await this.db.transaction(
      'rw',
      this.db.lemmas,
      this.db.lemmaRelations,
      this.db.events,
      async () => {
        const [from, to] = await Promise.all([
          this.db.lemmas.get(input.fromId),
          this.db.lemmas.get(input.toId),
        ]);
        if (!from || !to || from.archived || to.archived)
          throw new Error('Lemma non attivo');
        const active = await this.db.lemmaRelations
          .where('fromId')
          .equals(input.fromId)
          .toArray();
        if (
          active.some(
            (r) => !r.archived && r.toId === input.toId && r.kind === input.kind,
          )
        )
          throw new Error('Relazione già presente');
        const created: LemmaRelation = {
          id: newId(),
          fromId: input.fromId,
          toId: input.toId,
          kind: input.kind,
          source: input.source,
          createdAt: now.toISOString(),
          archived: false,
        };
        await this.db.lemmaRelations.add(created);
        await this.log('relation.create', 'relation', created.id, {
          fromId: created.fromId,
          toId: created.toId,
          kind: created.kind,
          source: created.source,
        });
        return created;
      },
    );
    this.notify();
    return relation;
  }

  async archiveLemmaRelation(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.lemmaRelations, this.db.events, async () => {
      const current = await this.db.lemmaRelations.get(id);
      if (!current || current.archived) return;
      await this.db.lemmaRelations.put({ ...current, archived: true });
      await this.log('relation.archive', 'relation', id, {
        fromId: current.fromId,
        toId: current.toId,
        kind: current.kind,
      });
    });
    this.notify();
  }

  async importRelationSeed(
    pairs: readonly SeedPair[],
    source: string,
  ): Promise<{ created: number; missing: number; duplicates: number }> {
    const lemmas = (await this.db.lemmas.toArray())
      .filter((l) => !l.archived)
      .map((l) => ({ id: l.id, simplified: l.simplified }));
    const existing = (await this.db.lemmaRelations.toArray()).filter((r) => !r.archived);
    const plan = planSeedImport(pairs, lemmas, existing);
    for (const rel of plan.toCreate) {
      await this.addLemmaRelation({ ...rel, source });
    }
    return {
      created: plan.toCreate.length,
      missing: plan.missing,
      duplicates: plan.duplicates,
    };
  }

  async listExternalWords(): Promise<ExternalWord[]> {
    return (await this.db.externalWords.toArray()).filter((w) => !w.archived);
  }

  async importWordRelations(
    pairs: readonly { from: string; to: string; kind: SavedRelationKind }[],
    words: Readonly<Record<string, readonly [string, string]>>,
    source: string,
  ): Promise<{ words: number; created: number; selfLinks: number; duplicates: number }> {
    await this.getDeviceId();
    const result = await this.db.transaction(
      'rw',
      [this.db.lemmas, this.db.externalWords, this.db.lemmaRelations, this.db.events],
      async () => {
        const lemmas = (await this.db.lemmas.toArray())
          .filter((l) => !l.archived)
          .map((l) => ({ id: l.id, simplified: l.simplified }));
        const externals = (await this.db.externalWords.toArray())
          .filter((w) => !w.archived)
          .map((w) => ({ id: w.id, simplified: w.simplified }));
        const existing = (await this.db.lemmaRelations.toArray())
          .filter((r) => !r.archived)
          .map((r) => ({ fromId: r.fromId, toId: r.toId, kind: r.kind }));
        const plan = planWordImport({ pairs, words, lemmas, externals, existing });

        const now = this.iso();
        const idBySimp = new Map<string, string>();
        const wordRows: ExternalWord[] = plan.newWords.map((w) => {
          const id = newId();
          idBySimp.set(w.simplified, id);
          return {
            id,
            simplified: w.simplified,
            pinyin: w.pinyin,
            gloss: w.gloss,
            hskLevel: null,
            source,
            createdAt: now,
            archived: false,
          };
        });
        const resolve = (e: { ref: string } | { newWord: string }): string =>
          'ref' in e ? e.ref : externalRef(idBySimp.get(e.newWord) ?? '');
        const relRows: LemmaRelation[] = plan.relations.map((r) => ({
          id: newId(),
          fromId: resolve(r.from),
          toId: resolve(r.to),
          kind: r.kind,
          source,
          createdAt: now,
          archived: false,
        }));
        await this.db.externalWords.bulkAdd(wordRows);
        await this.db.lemmaRelations.bulkAdd(relRows);
        const summary = {
          words: wordRows.length,
          created: relRows.length,
          selfLinks: plan.selfLinks,
          duplicates: plan.duplicates,
        };
        await this.log('external.import', 'externalWord', source, { source, ...summary });
        return summary;
      },
    );
    this.changed();
    return result;
  }

  async saveExternalWord(id: string): Promise<Lemma> {
    await this.getDeviceId();
    await loadHskIndex();
    const lemma = await this.db.transaction(
      'rw',
      [...this.lemmaTables, this.db.externalWords],
      async () => {
        const word = await this.db.externalWords.get(id);
        if (!word || word.archived) throw new Error('Parola esterna non trovata.');
        if (word.savedLemmaId) {
          const existing = await this.db.lemmas.get(word.savedLemmaId);
          if (existing) return existing;
        }
        const created = await this.insertLemma(
          {
            simplified: word.simplified,
            pinyin: word.pinyin,
            meaningsIt: [],
            meaningsEn: [],
            partOfSpeech: null,
            hskLevel: null,
            notes: word.gloss
              ? `Significato nella fonte (${word.source}): ${word.gloss}`
              : '',
            categoryId: null,
            tags: [],
          },
          newId(),
          'create',
        );
        await this.db.externalWords.update(id, { savedLemmaId: created.id });
        await this.log('external.save', 'externalWord', id, {
          simplified: word.simplified,
          lemmaId: created.id,
        });
        return created;
      },
    );
    this.changed();
    return lemma;
  }

  async listAiItems(section: string): Promise<AiItemRecord[]> {
    return this.db.aiItems.where('section').equals(section).sortBy('importedAt');
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.db.settings.put({ key, value });
  }
}
