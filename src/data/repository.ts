// Interfaccia unica di accesso all'archivio: i componenti React usano solo questa, mai Dexie o Supabase.
import type { AiImportItem, AiItemRecord } from '../core/aiImport';
import type { WritingOutcome } from '../core/handwriting';
import type { ProductionKind, ProductionOutcome } from '../core/production';
import type { ImportPlan } from '../core/archiveCsv';
import type { HanziSrsBackup, HanziSrsPlan } from '../core/hanziSrs';
import type {
  ArchiveEvent,
  ArchiveSnapshot,
  Category,
  Example,
  Lemma,
  LemmaInput,
  MediaAsset,
  Competency,
  Rating,
  ReviewRecord,
  SessionMode,
  SrsState,
  StudySession,
  Tag,
} from '../core/model';
import type { ReadingSuggestion, ReadingText, TextInput } from '../core/reader';
import type { SearchParams } from '../core/search';
import type {
  ActivityAnswer,
  ActivityProgress,
  DayRecord,
  SelfGrade,
  ShelvedActivity,
} from '../core/activities';
import type { ActivityDraft, PlannedActivity } from '../core/activityImport';
import type { ConfusionPair } from '../core/confusions';
import type { AudioSource, ListeningOutcome } from '../core/listening';
import type { DailyReportData } from '../core/dailyReport';
import type { AudioMeta } from '../core/audio';
import type { RestorePreview } from '../core/archiveBackup';
import type { PondStore } from './pond';
import type { SafetyCopyInfo, SafetyCopyReason } from './safetyCopies';
import type { GrammarOutcome, GrammarReview, GrammarState } from '../core/grammar';
import type { ExternalWord, LemmaRelation, SavedRelationKind } from '../core/model';
import type { SeedPair } from '../core/relationSeed';
import type { StudyData } from '../core/studyQueue';
import type { Scored } from '../core/points';
import type { HomeProgress } from '../core/homeProgress';
import type { HskAutoAddSummary } from '../core/hskAuto';
import type { DraftChange } from '../core/drafts';
import type {
  CatalogDialogue,
  CatalogLemma,
  CatalogPhrase,
  CatalogText,
} from '../core/catalogo';
import type { CatalogCompletion } from '../core/catalogoArchivio';
import type { GrammarChoices } from '../core/grammar';

/** Esito di un'aggiunta dal catalogo. */
export interface CatalogAddSummary {
  added: number;
  /** Già in archivio: lasciate come sono. */
  present: number;
  /** Già in archivio ma archiviate: restano archiviate. */
  archived: number;
  /** Frasi d'esempio nuove. */
  examples: number;
}

export interface AddLemmaRelationInput {
  fromId: string;
  toId: string;
  kind: SavedRelationKind;
  source: string;
}

export interface GrammarReviewInput {
  structureId: string;
  rating: Rating;
  responseMs: number;
  outcome: GrammarOutcome;
}

export interface LemmaListItem {
  lemma: Lemma;
  tags: Tag[];
}

export interface LemmaDetails {
  lemma: Lemma;
  tags: Tag[];
  category: Category | null;
}

export interface TagWithCount {
  tag: Tag;
  count: number;
}

export interface CategoryWithCount {
  category: Category;
  count: number;
}

export type NewExample = Pick<
  Example,
  'lemmaIds' | 'chinese' | 'pinyin' | 'translationIt'
>;

export interface AudioFile {
  name: string;
  type: string;
  size: number;
  blob: Blob;
  /** Fonte, licenza e parlante: obbligatori dalla fase 7b (senza, il file non si importa). */
  meta: AudioMeta;
  /** Frase d'esempio del lemma a cui appartiene l'audio; assente = audio della parola. */
  exampleId?: string;
}

/** Spazio occupato dagli audio e limite configurato. */
export interface AudioUsage {
  count: number;
  usedBytes: number;
  limitMb: number;
}

/** Errore di spazio: il file supera il limite configurato per gli audio. */
export class AudioQuotaError extends Error {
  constructor(
    readonly usedBytes: number,
    readonly limitMb: number,
  ) {
    super('Spazio per gli audio esaurito');
  }
}

/** Una risposta dello studente da registrare. */
export interface ReviewInput {
  lemmaId: string;
  competency: Competency;
  rating: Rating;
  responseMs: number;
  sessionId: string | null;
  /** Esito della scrittura a mano, solo per la competenza `writing`. */
  writing?: WritingOutcome;
  /** Esito della produzione scritta, solo per la competenza `production`. */
  production?: ProductionOutcome;
  /** Esito dell'ascolto (scelta o dettato), solo per la competenza `listening`. */
  listening?: ListeningOutcome;
  /** Fonte del suono, solo per la competenza `listening`. */
  audioSource?: AudioSource;
  /** Parola dell'archivio scritta al posto di quella giusta. */
  confusedWith?: string;
  /** Codice del giro di accoppiamento. */
  roundId?: string;
  /**
   * Ripasso infinito con «aggiorna lo stato» attivo: la risposta aggiorna lo stato come le altre e,
   * nella stessa transazione, scrive anche l'evento `review.extra` (così si conta tra le extra).
   */
  extra?: boolean;
}

export interface PointsToday {
  shown: boolean;
  goal: number;
  day: string;
  dueAtStart: number | null;
  scored: Scored[];
  /** Non scende sotto i punti già salvati, se lo storico è stato azzerato. */
  total: number;
}

export interface PointsHistory extends PointsToday {
  /** Punti per giorno: ricalcolati nelle ultime settimane, salvati per i giorni più vecchi. */
  byDay: Map<string, number>;
  days: DayRecord[];
  /** Tutte le risposte con i loro punti, nelle ultime settimane. */
  history: Scored[];
  /** Parole consolidate adesso. */
  consolidated: number;
}

/** Una revisione extra registrata solo come evento (decisione A: lo stato SRS non cambia). */
export interface ExtraReviewResult {
  eventId: string;
}

/** Contestazione di un esito «da verificare» nella produzione scritta. */
export interface ProductionContest {
  lemmaId: string;
  kind: ProductionKind;
  answer: string;
  /** Frase della traduzione: l'alternativa si aggiunge alla frase, non al lemma. */
  exampleId: string | null;
}

export interface ReviewResult {
  review: ReviewRecord;
  state: SrsState;
}

/** Conteggi di oggi per la schermata Oggi (solo numeri, nessun grafico). */
export type { HomeProgress } from '../core/homeProgress';

export interface TodayStats {
  cardsSeen: number;
  sessionsCompleted: number;
}

/** Dati grezzi per la pagina Statistiche (solo finestre recenti, più i timestamp di tutte le risposte). */
export interface StatsData {
  lemmas: Lemma[];
  states: SrsState[];
  /** Risposte degli ultimi 30 giorni (indice `answeredAt`). */
  reviews: ReviewRecord[];
  /** Data di tutte le risposte, solo le chiavi dell'indice `answeredAt`: serve alla serie di giorni. */
  reviewTimestamps: string[];
  /** Sessioni degli ultimi 7 giorni (indice `startedAt`). */
  sessions: StudySession[];
  /** Revisioni extra degli ultimi 30 giorni (eventi `review.extra` non annullati). */
  extra: { at: string; competency: Competency }[];
  /** Contestazioni della produzione scritta negli ultimi 30 giorni (date). */
  contests: string[];
}

/** Una parola dell'archivio per la griglia HSK: `started` se ha almeno una risposta. */
export interface HskProgressItem {
  zh: string;
  lemmaId: string;
  started: boolean;
}

/** Decisione su un gruppo di parole o frasi arrivate da Interactive Hanzi. */
export interface ArrivalDecision {
  /** Arrivi a cui risponde: restano scritti nell'evento. */
  arrivalIds: string[];
  /** Lemma già presente a cui aggiungere i contesti. */
  lemmaId: string | null;
  /** Lemma da creare, se non ce n'è uno. */
  create: LemmaInput | null;
  /** Altri lemmi contenuti nella frase. */
  linkTo: string[];
  contexts: Pick<Example, 'chinese' | 'pinyin' | 'translationIt'>[];
}

/** Quanto contiene l'archivio di questo dispositivo. */
export interface EraseSummary {
  words: number;
  answers: number;
  /** Giorni con almeno una risposta. */
  days: number;
  /** Testi del lettore e contenuti dell'AI. */
  texts: number;
  audio: number;
  safetyCopies: number;
  /** Su questo dispositivo è riuscito almeno un backup o una sincronizzazione online. */
  everOnline: boolean;
}

export interface ArchiveRepository {
  /** Obiettivi del giorno, mascotte, monete e stagno (docs/mascotte.md). Non scrive mai stati di ripasso. */
  readonly pond: PondStore;
  /** Avvisa quando i dati dell'archivio cambiano (non le impostazioni). Restituisce la disiscrizione. */
  subscribe(listener: () => void): () => void;
  /** Prepara identificativo del dispositivo e data di primo uso. */
  init(): Promise<void>;

  // Lemmi
  search(params: SearchParams): Promise<LemmaListItem[]>;
  getLemma(id: string): Promise<LemmaDetails | null>;
  findDuplicates(
    simplified: string,
    pinyin: string,
    excludeId?: string,
  ): Promise<Lemma[]>;
  findLemmasInText(text: string): Promise<Lemma[]>;
  createLemma(input: LemmaInput): Promise<Lemma>;
  updateLemma(id: string, input: LemmaInput): Promise<Lemma>;
  setArchived(id: string, archived: boolean): Promise<void>;
  setFavorite(id: string, favorite: boolean): Promise<void>;
  /** Stati di ripasso di un lemma, una riga per competenza (vuoto se non ancora studiato). */
  listStatesForLemma(lemmaId: string): Promise<SrsState[]>;
  countLemmas(): Promise<{ total: number; archived: number }>;
  /** Elimina definitivamente i lemmi archiviati (solo da Impostazioni). Restituisce quanti. */
  purgeArchived(): Promise<number>;

  // Frasi d'esempio
  listExamples(lemmaId: string): Promise<Example[]>;
  /** Tutte le frasi d'esempio (area Ascolto, abbinamento degli audio). */
  listAllExamples(): Promise<Example[]>;
  addExample(example: NewExample): Promise<Example>;
  deleteExample(id: string): Promise<void>;

  // Ponte con Interactive Hanzi (docs/ponte.md)
  /**
   * Trasforma gli arrivi accettati in lemmi ed esempi, in una sola transazione con i rispettivi eventi. Nessuno
   * stato di ripasso cambia. Restituisce, per ogni decisione, il lemma creato o completato (null = solo esempio).
   */
  acceptArrivals(decisions: readonly ArrivalDecision[]): Promise<(string | null)[]>;
  /** Lemmi, stati ed eventi di oggi per la fotografia da mostrare in Interactive. */
  loadBridgeData(
    now?: Date,
  ): Promise<{ lemmas: Lemma[]; states: SrsState[]; events: ArchiveEvent[] }>;

  // Categorie e tag
  listCategories(): Promise<CategoryWithCount[]>;
  createCategory(name: string, parentId: string | null): Promise<Category>;
  renameCategory(id: string, name: string): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  listTags(): Promise<TagWithCount[]>;
  createTag(name: string): Promise<Tag>;
  renameTag(id: string, name: string): Promise<void>;
  deleteTag(id: string): Promise<void>;
  /** Aggiunge un tag (creandolo se manca) a più lemmi nella stessa transazione, con un evento per lemma. */
  addTagToLemmas(lemmaIds: string[], name: string): Promise<void>;

  // Audio personale
  listAudio(lemmaId: string): Promise<MediaAsset[]>;
  /** Tutti gli audio (area Ascolto). */
  listAllAudio(): Promise<MediaAsset[]>;
  /** Aggiunge un audio: rifiuta metadati incompleti e file oltre il limite di spazio (AudioQuotaError). */
  addAudio(lemmaId: string, file: AudioFile): Promise<MediaAsset>;
  /** Completa o corregge fonte, licenza e parlante (scrive un evento `update`). */
  updateAudioMeta(id: string, meta: AudioMeta): Promise<void>;
  deleteAudio(id: string): Promise<void>;
  audioUsage(): Promise<AudioUsage>;

  // Cronologia
  listEvents(entityId: string): Promise<ArchiveEvent[]>;

  // Import, export, backup
  exportCsv(): Promise<string>;
  /** Export JSON completo. Gli audio sono solo metadati, a meno di chiedere anche i file con `includeMedia`. */
  exportJson(options?: { includeMedia?: boolean }): Promise<ArchiveSnapshot>;
  /** Istantanea in formato 2; con `includeMedia` contiene anche i file audio (copie di sicurezza, export con gli audio). */
  snapshot(options: { includeMedia: boolean }): Promise<ArchiveSnapshot>;
  previewCsvImport(text: string): Promise<ImportPlan>;
  applyCsvImport(plan: ImportPlan): Promise<ImportPlan>;
  /**
   * Controlla un backup (testo del file o oggetto già letto) e lo confronta con l'archivio, senza scrivere.
   * Solleva `BackupFormatError` se non è valido.
   */
  previewRestore(
    source: unknown,
  ): Promise<{ snapshot: ArchiveSnapshot; preview: RestorePreview }>;
  /** Ricontrolla il backup e sostituisce l'archivio in una sola transazione. Gli eventi locali restano tutti. */
  restoreSnapshot(snapshot: ArchiveSnapshot, source: string): Promise<void>;

  // Copie di sicurezza su questo dispositivo: si cancellano solo su richiesta
  createSafetyCopy(
    reason: SafetyCopyReason,
  ): Promise<{ info: SafetyCopyInfo; text: string }>;
  /** Dalla più recente; comprende la copia unica delle versioni precedenti dell'app. */
  listSafetyCopies(): Promise<SafetyCopyInfo[]>;
  readSafetyCopy(id: string): Promise<string | null>;
  deleteSafetyCopy(id: string): Promise<void>;
  /** Identificativo di questo dispositivo (per i metadati dei backup remoti). */
  getDeviceId(): Promise<string>;

  // Import dalla vecchia app Hanzi SRS (fase 4)
  /** Anteprima: calcola cosa verrebbe importato, senza scrivere. */
  previewHanziSrsImport(backup: HanziSrsBackup): Promise<HanziSrsPlan>;
  /** Importa tutto in una sola transazione; un secondo import dello stesso file non duplica nulla. */
  applyHanziSrsImport(backup: HanziSrsBackup): Promise<HanziSrsPlan>;

  // Ripasso SRS (fase 2)
  /** Legge i dati per costruire la coda del giorno. */
  loadStudyData(now?: Date): Promise<StudyData>;
  /** Contenuti dell'AI, dal più recente, con avanzamento e scaffale rispetto a oggi. */
  listActivities(): Promise<ShelvedActivity[]>;
  getActivity(id: string): Promise<ShelvedActivity | null>;
  /** Aggiunge o aggiorna le attività controllate; le risposte già date restano. */
  importActivities(drafts: readonly ActivityDraft[]): Promise<PlannedActivity[]>;
  moveActivity(id: string, day: string): Promise<void>;
  /** «Più tardi oggi»: resta nella giornata ma non si propone più all'inizio. */
  postponeActivity(id: string): Promise<void>;
  /** Passo raggiunto; quando supera l'ultima domanda l'attività è completata. */
  setActivityStep(id: string, step: number, ms: number): Promise<ActivityProgress>;
  answerActivity(id: string, answer: ActivityAnswer): Promise<ActivityProgress>;
  gradeActivityReason(
    id: string,
    questionId: string,
    grade: SelfGrade,
  ): Promise<ActivityProgress>;
  /** Segna (o toglie) la parola confusa in una risposta già registrata. Il voto non cambia. */
  setConfusion(reviewId: string, confusedWith: string | null): Promise<void>;
  /** Coppie di parole confuse, dalla più frequente. */
  confusionPairs(): Promise<ConfusionPair[]>;

  // ---- punti del giorno ----
  /** Apre la riga del giorno: scadute a inizio giornata, obiettivo, parole consolidate. Una volta sola al giorno. */
  openDay(): Promise<DayRecord>;
  setPointsGoal(goal: number): Promise<void>;
  setPointsShown(shown: boolean): Promise<void>;
  /** Punti di oggi, con ogni risposta che li ha dati. */
  getPointsToday(): Promise<PointsToday>;
  /** Punti degli ultimi giorni e righe salvate di tutti i giorni. */
  loadPointsHistory(): Promise<PointsHistory>;
  /** Registra una risposta: aggiorna lo stato, scrive lo storico e l'evento nella stessa transazione. */
  recordReview(input: ReviewInput): Promise<ReviewResult>;
  /** Annulla una risposta (solo l'ultima della coppia): ripristina lo stato precedente e cancella la riga. */
  undoReview(reviewId: string): Promise<void>;
  /** Ripasso infinito (fase 6): registra una revisione extra solo come evento, senza toccare lo stato. */
  recordExtraReview(input: ReviewInput): Promise<ExtraReviewResult>;
  /** Annulla una revisione extra: aggiunge l'evento `review.extra.undone`, non cancella nulla. */
  undoExtraReview(eventId: string): Promise<void>;
  /** Revisioni extra di oggi (non annullate), per il limite giornaliero. */
  countExtraToday(now?: Date): Promise<number>;
  /** Registra la contestazione e aggiunge la risposta alle alternative accettate. */
  contestProduction(contest: ProductionContest): Promise<void>;
  startSession(mode: SessionMode, plannedCount: number): Promise<StudySession>;
  finishSession(id: string): Promise<StudySession | null>;
  getTodayStats(now?: Date): Promise<TodayStats>;
  /** Progressi di oggi per la Home: parole introdotte, consolidate, ripassi e scrittura. */
  getHomeProgress(now?: Date): Promise<HomeProgress>;
  /** Serie di giorni con almeno una risposta, fino a oggi (per l'anello della Home). */
  getStreakDays(now?: Date): Promise<number>;
  /** Legge i dati per la pagina Statistiche, usando gli indici per leggere solo le finestre recenti. */
  loadStatsData(now?: Date): Promise<StatsData>;
  /** Dati del resoconto per il tutor (core/dailyReport.ts). Nessuna scrittura; niente testi, materiali o dispositivo. */
  loadDailyReportData(): Promise<DailyReportData>;
  /** Azzera stati e storico del ripasso (non l'archivio); lascia un evento "srs.reset". */
  resetSrs(): Promise<{ states: number; reviews: number }>;
  /** Che cosa si perderebbe eliminando tutto: numeri veri, per la schermata di avviso. Nessuna scrittura. */
  eraseSummary(): Promise<EraseSummary>;
  /** Elimina l'archivio intero (eventi compresi) e le copie di sicurezza. Solo da data/eraseAll.ts; poi si ricarica l'app. */
  eraseArchive(): Promise<void>;

  // Lettore di testi (fase 7a)
  listTexts(): Promise<ReadingText[]>;
  getText(id: string): Promise<ReadingText | null>;
  createText(input: TextInput): Promise<ReadingText>;
  /** Modifica titolo, testo, fonte o la divisione a mano delle parole; scrive un evento `update`. */
  updateText(
    id: string,
    patch: Partial<TextInput & Pick<ReadingText, 'customWords' | 'splitWords'>>,
  ): Promise<ReadingText>;
  /** Cancellazione logica del testo (resta nel log). */
  archiveText(id: string): Promise<void>;
  /** Testo (o frasi d'esempio) da proporre dopo il ripasso dei lemmi indicati. */
  readingSuggestion(reviewedLemmaIds: string[]): Promise<ReadingSuggestion>;

  // Grammatica (fase 7c): stato SRS per struttura, separato dagli stati dei lemmi
  listGrammarStates(): Promise<GrammarState[]>;
  /** Risposte a una struttura, dalla più recente; senza id, tutte. */
  listGrammarReviews(structureId?: string): Promise<GrammarReview[]>;
  /** Stato, riga di cronologia ed evento `grammar.answered` nella stessa transazione. */
  recordGrammarReview(input: GrammarReviewInput): Promise<GrammarState>;
  /** Relazioni salvate attive (non archiviate). */
  listLemmaRelations(): Promise<LemmaRelation[]>;
  /** Crea una relazione ed evento `relation.create` nella stessa transazione. Rifiuta duplicati attivi. */
  addLemmaRelation(input: AddLemmaRelationInput): Promise<LemmaRelation>;
  /** Archivia una relazione (resta nel log) ed evento `relation.archive`. */
  archiveLemmaRelation(id: string): Promise<void>;
  /** Importa coppie di una base: solo parole già presenti, senza doppioni. Restituisce i conteggi. */
  importRelationSeed(
    pairs: readonly SeedPair[],
    source: string,
  ): Promise<{ created: number; missing: number; duplicates: number }>;

  /**
   * Importa le relazioni di una fonte (fase 8). Le parole non in archivio diventano parole esterne; quelle in
   * archivio restano privilegiate. Un solo evento `external.import` riassume la transazione.
   */
  importWordRelations(
    pairs: readonly { from: string; to: string; kind: SavedRelationKind }[],
    words: Readonly<Record<string, readonly [string, string]>>,
    source: string,
  ): Promise<{ words: number; created: number; selfLinks: number; duplicates: number }>;
  /** Parole esterne attive. */
  listExternalWords(): Promise<ExternalWord[]>;
  /** Salva una parola esterna come bozza (lemma senza significato) ed evento `external.save`, in una transazione. */
  saveExternalWord(id: string): Promise<Lemma>;

  // Lista HSK 3.0 (R2)
  /** Completa stato e livello dei lemmi che non li hanno (ripristini, backup vecchi). Restituisce quanti ne ha cambiati. */
  ensureHskStates(): Promise<number>;
  /** Parole presenti nell'archivio (non archiviate), con l'indicazione se sono già iniziate. */
  listHskProgress(): Promise<HskProgressItem[]>;
  /**
   * «Studia»: aggiunge la parola della lista (o la riattiva); null se non è in lista. Con significato italiano e
   * frasi se è nel catalogo, altrimenti con il tag `da-completare`.
   */
  studyHskWord(zh: string): Promise<Lemma | null>;
  /** Se le parole nuove sono sotto la soglia aggiunge la decina successiva; restituisce il riepilogo o null. */
  autoAddHskWords(): Promise<HskAutoAddSummary | null>;
  /** Applica le modifiche confermate dall'anteprima delle Bozze; restituisce quante parole ha cambiato. */
  applyDraftChanges(changes: readonly DraftChange[]): Promise<number>;

  // Catalogo di partenza (0.10.0): entra in archivio solo ciò che l'utente sceglie
  /** Aggiunge le parole con le loro frasi in una sola transazione, senza doppioni e senza stati di ripasso. */
  addCatalogWords(items: readonly CatalogLemma[]): Promise<CatalogAddSummary>;
  /** Aggiunge le frasi alle parole già in archivio; `skipped` = frasi senza nessuna parola in archivio. */
  addCatalogPhrases(
    items: readonly CatalogPhrase[],
  ): Promise<{ added: number; skipped: number }>;
  /** Lemmi senza significato italiano che il catalogo può completare. Nessuna scrittura. */
  previewCatalogCompletion(): Promise<CatalogCompletion[]>;
  /** Riempie i campi vuoti dei lemmi indicati; restituisce quanti ne ha completati. */
  applyCatalogCompletion(lemmaIds: readonly string[]): Promise<number>;
  /** Il testo del lettore di un dialogo o di una lettura: lo crea la prima volta, poi ritrova lo stesso. */
  openCatalogText(item: CatalogDialogue | CatalogText): Promise<ReadingText>;
  /** Schede di grammatica che l'utente ha messo o tolto dallo studio. */
  grammarChoices(): Promise<GrammarChoices>;
  setGrammarActive(ids: readonly string[], active: boolean): Promise<void>;

  // Impostazioni locali
  /** Salva gli elementi dell'IA nelle sezioni e aggiorna la frase iniziale; le parole già presenti non cambiano. */
  importAiItems(
    items: readonly AiImportItem[],
  ): Promise<{ saved: number; skippedWords: string[] }>;
  listAiItems(section: string): Promise<AiItemRecord[]>;
  getSetting<T>(key: string): Promise<T | undefined>;
  setSetting(key: string, value: unknown): Promise<void>;
}
