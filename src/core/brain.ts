// Brain: raccolta dei dati di studio per il documento d'analisi, filtrati per interessi, aree e periodo; poi il prompt.
import { COMPETENCIES } from './model';
import type { Competency, Lemma, ReviewRecord, SrsState } from './model';
import { masteryOf } from './mastery';

export const BRAIN_SCHEMA = 'hanzi-studio/analysis@1';
export const BRAIN_IMPORT_SCHEMA = 'hanzi-studio/import@1';
export const BRAIN_WINDOWS = [1, 7, 30] as const;
export type BrainWindow = (typeof BRAIN_WINDOWS)[number];

export interface BrainOptions {
  competencies: readonly Competency[];
  windowDays: BrainWindow;
  /** Vuoto = tutte le categorie. */
  categoryIds: readonly string[];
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
    { reviews: number; accuracy: number | null; avgSeconds: number | null }
  >;
  /** Parole da rafforzare: stabilità bassa o risposte sbagliate nel periodo. */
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
  /** Mai in ritardo: il periodo è limitato a quanto caricato dall'app. */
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
    const good = rs.filter((r) => r.rating >= 3).length;
    const ms = rs.reduce((acc, r) => acc + r.responseMs, 0);
    byCompetency[c] = {
      reviews: rs.length,
      accuracy: rs.length ? Math.round((good / rs.length) * 100) / 100 : null,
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

/** Il prompt: regole fisse, schema di ritorno e, sotto, i dati dell'analisi. Stesso testo che si legge in app. */
export function buildBrainPrompt(analysis: BrainAnalysis, interests: string): string {
  const data = JSON.stringify(analysis, null, 2);
  return [
    `Sei un tutor di cinese mandarino per uno studente italiano (caratteri semplificati, pinyin con i toni).`,
    `Ti invio l'analisi del suo studio. Crea materiale di studio mirato alle sue carenze e restituiscilo in UN SOLO blocco JSON con schema "${BRAIN_IMPORT_SCHEMA}".`,
    ``,
    `Regole obbligatorie:`,
    `- Rispondi solo con il blocco JSON, senza testo fuori dal blocco.`,
    `- Ogni elemento ha "kind" (grammarCard, lemma, sentence, exercise, text, info), "id" stabile e, dove serve, "targets" con gli id delle strutture o delle parole collegate.`,
    `- Ogni testo cinese ha il pinyin con i toni. Le spiegazioni sono in italiano e in inglese, in campi separati.`,
    `- Non inventare livelli HSK: se non sei sicuro, usa null e una nota.`,
    `- Tutto il materiale generato ha "status": "toVerify".`,
    `- Non ripetere parole già presenti nei dati; concentrati sulle parole più deboli e sulle aree con accuratezza bassa.`,
    `- Massimo 10 frasi, 2 testi e 3 esercizi per richiesta.`,
    ``,
    `Interessi e aree scelti dallo studente: ${interests || 'nessuna preferenza specifica'}.`,
    ``,
    `Dati dell'analisi:`,
    '```json',
    data,
    '```',
  ].join('\n');
}
