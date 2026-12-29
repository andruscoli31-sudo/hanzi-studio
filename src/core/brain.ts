// Brain: raccolta dei dati di studio, scelte dello studente (intensità, materiali) e prompt per l'IA.
import { COMPETENCIES } from './model';
import type { Competency, Lemma, ReviewRecord, SrsState } from './model';
import { isRemembered, isWellRemembered } from './outcomes';
import { masteryOf } from './mastery';
import { AI_PATTERN } from './aiImport';

export const BRAIN_SCHEMA = 'hanzi-studio/analysis@1';
export const BRAIN_IMPORT_SCHEMA = 'hanzi-studio/import@1';
export const BRAIN_WINDOWS = [1, 7, 30] as const;
export type BrainWindow = (typeof BRAIN_WINDOWS)[number];

export const BRAIN_INTENSITIES = ['light', 'medium', 'intense', 'maximum'] as const;
export type BrainIntensity = (typeof BRAIN_INTENSITIES)[number];
const INTENSITY_FACTOR: Record<BrainIntensity, number> = {
  light: 0.5,
  medium: 1,
  intense: 2,
  maximum: 4,
};

/** Tipi di materiale che l'IA può creare; il numero base vale per l'intensità «media». */
export const BRAIN_MATERIALS = {
  texts: { base: 1, kind: 'text' },
  sentences: { base: 10, kind: 'sentence' },
  multipleChoice: { base: 8, kind: 'exercise' },
  matching: { base: 3, kind: 'exercise' },
  writing: { base: 4, kind: 'exercise' },
  listening: { base: 2, kind: 'exercise' },
  grammarCards: { base: 1, kind: 'grammarCard' },
  etymology: { base: 3, kind: 'info' },
} as const;
export type BrainMaterial = keyof typeof BRAIN_MATERIALS;
export const BRAIN_MATERIAL_LIST = Object.keys(BRAIN_MATERIALS) as BrainMaterial[];

export interface BrainOptions {
  competencies: readonly Competency[];
  windowDays: BrainWindow;
  /** Vuoto = tutte le categorie. */
  categoryIds: readonly string[];
}

export interface BrainPlan {
  intensity: BrainIntensity;
  /** Materiali scelti e quanti (già moltiplicati per l'intensità). */
  materials: Partial<Record<BrainMaterial, number>>;
}

/** Quanti elementi per tipo, dati i materiali attivi e l'intensità scelta. */
export function materialCounts(
  intensity: BrainIntensity,
  enabled: readonly BrainMaterial[],
): BrainPlan['materials'] {
  const f = INTENSITY_FACTOR[intensity];
  const out: BrainPlan['materials'] = {};
  for (const m of BRAIN_MATERIAL_LIST) {
    if (!enabled.includes(m)) continue;
    out[m] = Math.max(1, Math.round(BRAIN_MATERIALS[m].base * f));
  }
  return out;
}

export interface BrainData {
  lemmas: readonly Lemma[];
  states: readonly SrsState[];
  reviews: readonly ReviewRecord[];
}

export interface BrainAnalysis {
  schema: typeof BRAIN_SCHEMA;
  generatedAt: string;
  windowDays: BrainWindow;
  competencies: Competency[];
  totals: { lemmas: number; notStarted: number; learning: number; diamonds: number };
  byCompetency: Record<
    string,
    {
      reviews: number;
      retention: number | null;
      quality: number | null;
      avgSeconds: number | null;
    }
  >;
  /** Parole da rafforzare: risposte sbagliate nel periodo o stabilità bassa. */
  weakest: {
    id: string;
    simplified: string;
    pinyin: string;
    meaningIt: string;
    hskLevel: number | null;
    competencies: string[];
    wrongInPeriod: number;
  }[];
  overdue: number;
  /** Risposte caricate nell'app per il periodo (può essere parziale per periodi lunghi). */
  reviewsLoaded: number;
}

const DAY_MS = 86_400_000;
const WEAK_LIMIT = 15;
const WEAK_STABILITY_DAYS = 3;

/** Analisi dei dati di studio filtrati. Pura: il tempo entra da `now`. */
export function buildBrainAnalysis(
  data: BrainData,
  options: BrainOptions,
  now: Date,
): BrainAnalysis {
  const comps = COMPETENCIES.filter((c) => options.competencies.includes(c));
  const inCategory = (l: Lemma) =>
    options.categoryIds.length === 0 || options.categoryIds.includes(l.categoryId ?? '');
  const lemmas = data.lemmas.filter(inCategory);
  const ids = new Set(lemmas.map((l) => l.id));
  const since = now.getTime() - options.windowDays * DAY_MS;

  const reviews = data.reviews.filter(
    (r) =>
      ids.has(r.lemmaId) &&
      comps.includes(r.competency) &&
      new Date(r.answeredAt).getTime() >= since,
  );
  const states = data.states.filter(
    (s) => ids.has(s.lemmaId) && comps.includes(s.competency),
  );

  const byCompetency: BrainAnalysis['byCompetency'] = {};
  for (const c of comps) {
    const rs = reviews.filter((r) => r.competency === c);
    const share = (n: number) =>
      rs.length ? Math.round((n / rs.length) * 100) / 100 : null;
    const ms = rs.reduce((acc, r) => acc + r.responseMs, 0);
    byCompetency[c] = {
      reviews: rs.length,
      retention: share(rs.filter((r) => isRemembered(r.rating)).length),
      quality: share(rs.filter((r) => isWellRemembered(r.rating)).length),
      avgSeconds: rs.length ? Math.round((ms / rs.length / 1000) * 10) / 10 : null,
    };
  }

  const statesByLemma = new Map<string, SrsState[]>();
  for (const s of states)
    statesByLemma.set(s.lemmaId, [...(statesByLemma.get(s.lemmaId) ?? []), s]);
  let notStarted = 0;
  let learning = 0;
  let diamonds = 0;
  for (const l of lemmas) {
    const m = masteryOf(statesByLemma.get(l.id) ?? []);
    if (m.kind === 'none') notStarted++;
    else if (m.kind === 'diamond') diamonds++;
    else learning++;
  }

  const wrongByLemma = new Map<string, number>();
  for (const r of reviews)
    if (r.rating === 1)
      wrongByLemma.set(r.lemmaId, (wrongByLemma.get(r.lemmaId) ?? 0) + 1);
  const byId = new Map(lemmas.map((l) => [l.id, l]));
  const weakest = [...statesByLemma.entries()]
    .map(([id, ss]) => ({ id, ss, wrong: wrongByLemma.get(id) ?? 0 }))
    .filter(
      ({ ss, wrong }) => wrong > 0 || ss.some((s) => s.stability < WEAK_STABILITY_DAYS),
    )
    .sort(
      (a, b) =>
        b.wrong - a.wrong ||
        Math.min(...a.ss.map((s) => s.stability)) -
          Math.min(...b.ss.map((s) => s.stability)),
    )
    .slice(0, WEAK_LIMIT)
    .flatMap(({ id, ss, wrong }) => {
      const l = byId.get(id);
      if (!l) return [];
      return [
        {
          id,
          simplified: l.simplified,
          pinyin: l.pinyin,
          meaningIt: l.meaningsIt[0] ?? '',
          hskLevel: l.hskLevel,
          competencies: ss.map((s) => s.competency),
          wrongInPeriod: wrong,
        },
      ];
    });

  const overdue = states.filter((s) => new Date(s.due).getTime() <= now.getTime()).length;

  return {
    schema: BRAIN_SCHEMA,
    generatedAt: now.toISOString(),
    windowDays: options.windowDays,
    competencies: comps,
    totals: { lemmas: lemmas.length, notStarted, learning, diamonds },
    byCompetency,
    weakest,
    overdue,
    reviewsLoaded: reviews.length,
  };
}

const MATERIAL_LABEL: Record<BrainMaterial, string> = {
  texts: 'testi di lettura con commento e domande di comprensione',
  sentences: 'frasi d’esempio con pinyin, traduzione e parole collegate',
  multipleChoice:
    'esercizi a scelta multipla (una sola risposta giusta, distrattori plausibili)',
  matching: 'esercizi di abbinamento parola–significato',
  writing: 'esercizi di scrittura (traduzione o completamento da produrre a mano)',
  listening: 'esercizi di ascolto (frasi con pinyin da dettare o riconoscere)',
  grammarCards: 'schede di grammatica con regola, esempi ed errori tipici',
  etymology: 'schede informative sull’etimologia dei caratteri previsti per il giorno',
};

/** Il prompt: scelte dello studente, regole, schema di ritorno e dati. È lo stesso testo che si legge in app. */
export function buildBrainPrompt(
  analysis: BrainAnalysis,
  interests: string,
  plan: BrainPlan,
): string {
  const data = JSON.stringify(analysis, null, 2);
  const wanted = BRAIN_MATERIAL_LIST.filter((m) => plan.materials[m] !== undefined).map(
    (m) =>
      `- ${plan.materials[m]} × ${MATERIAL_LABEL[m]} (kind: ${BRAIN_MATERIALS[m].kind})`,
  );
  return [
    `Sei un tutor di cinese mandarino per uno studente italiano (caratteri semplificati, pinyin con i toni).`,
    `Ti invio l'analisi del suo studio e le sue scelte. Crea materiale di studio ricco e mirato alle sue carenze, seguendo ESATTAMENTE questo pattern di risposta:`,
    AI_PATTERN,
    ``,
    `Intensità scelta: ${plan.intensity}.`,
    `Materiali da creare (quantità esatte):`,
    ...wanted,
    ``,
    `Regole obbligatorie:`,
    `- Rispondi solo con il blocco JSON, senza testo fuori dal blocco.`,
    `- Ogni elemento ha "kind", "id" stabile e, dove serve, "targets" con gli id delle strutture o delle parole collegate.`,
    `- Ogni testo cinese ha il pinyin con i toni. Le spiegazioni sono in italiano e in inglese, in campi separati.`,
    `- Non inventare livelli HSK: se non sei sicuro, usa null e una nota.`,
    `- Tutto il materiale generato ha "status": "toVerify".`,
    `- Non ripetere parole già presenti nei dati; concentrati sulle parole più deboli e sulle aree con "retention" bassa (quota di risposte ricordate, voto ≥ 2; "quality" è la quota di risposte buone, voto ≥ 3).`,
    `- Rispetta le quantità elencate sopra.`,
    ``,
    `Interessi scelti dallo studente: ${interests || 'nessuna preferenza specifica'}.`,
    ``,
    `Dati dell'analisi:`,
    '```json',
    data,
    '```',
  ].join('\n');
}
