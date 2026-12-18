// Importazione della risposta dell'IA: pattern fisso, lettura del JSON, controllo di ogni elemento e smistamento nelle sezioni.
export const AI_IMPORT_SCHEMA = 'hanzi-studio/import@1';

/** Il pattern che l'IA deve seguire. Lo stesso testo finisce nel prompt e si può copiare da Brain. */
export const AI_PATTERN = `Rispondi con UN SOLO blocco JSON (tra \`\`\`json e \`\`\`), nessun testo fuori dal blocco.
Struttura:
{
  "schema": "${AI_IMPORT_SCHEMA}",
  "items": [ ...elementi... ]
}
Ogni elemento ha "kind" e "id" stabile (solo lettere, cifre e trattini). Tipi ammessi:
- "text": { "kind":"text", "id", "title", "body": { "zh", "pinyin", "it" } }  → sezione Testi
- "sentence": { "kind":"sentence", "id", "zh", "pinyin", "it" }  → sezione Frasi
- "exercise": { "kind":"exercise", "id", "exerciseType": "multipleChoice" | "matching" | "writing" | "listening", "question", "options": [...], "answer", "explanation": { "it" } }  → sezione Esercizi. "options" e "answer" sono obbligatori per multipleChoice; "answer" deve essere una delle opzioni.
- "grammarCard": { "kind":"grammarCard", "id", "title": { "it", "en" }, "pattern", "explanation": { "it", "en" }, "examples": [ { "zh", "pinyin", "it" } ] }  → sezione Grammatica
- "etymology": { "kind":"etymology", "id", "character", "pinyin", "body": { "it", "en" } }  → sezione Etimologia
- "curiosity": { "kind":"curiosity", "id", "title", "body": { "it" } }  → sezione Curiosità
- "lemma": { "kind":"lemma", "id", "simplified", "pinyin", "meaningsIt": [ ... ] }  → nuove parole in archivio (le parole già presenti non vengono cambiate)
- "greeting": { "kind":"greeting", "id":"greeting", "morning": { "zh", "pinyin", "it" }, "afternoon": { ... }, "evening": { ... } }  → frase iniziale di Oggi

Regole: ogni cinese ha il pinyin con i toni. Non inventare livelli HSK. Il materiale generato è da verificare.`;

export interface AiImportItem {
  kind: AiKind;
  id: string;
  data: Record<string, unknown>;
}

export const AI_KINDS = [
  'text',
  'sentence',
  'exercise',
  'grammarCard',
  'etymology',
  'curiosity',
  'lemma',
  'greeting',
] as const;
export type AiKind = (typeof AI_KINDS)[number];

/** Sezione dell'app per ogni tipo di elemento. */
export const SECTION_OF: Record<AiKind, string> = {
  text: 'texts',
  sentence: 'sentences',
  exercise: 'exercises',
  grammarCard: 'grammar',
  etymology: 'etymology',
  curiosity: 'curiosities',
  lemma: 'words',
  greeting: 'greeting',
};

export const AI_SECTIONS = [
  'texts',
  'sentences',
  'exercises',
  'grammar',
  'etymology',
  'curiosities',
] as const;

export type ParseResult = { ok: true; items: unknown[] } | { ok: false; error: string };

/** Legge il JSON dal testo incollato, anche se è dentro un blocco markdown. */
export function parseAiImport(text: string): ParseResult {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return { ok: false, error: 'noJson' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    return { ok: false, error: 'badJson' };
  }
  const env = parsed as { schema?: unknown; items?: unknown };
  if (env.schema !== AI_IMPORT_SCHEMA) return { ok: false, error: 'badSchema' };
  if (!Array.isArray(env.items)) return { ok: false, error: 'noItems' };
  return { ok: true, items: env.items };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const hasHan = (v: unknown) => typeof v === 'string' && /\p{Script=Han}/u.test(v);
const ID = /^[A-Za-z0-9-]{1,80}$/;

/** Controlla un elemento: restituisce il motivo del rifiuto oppure l'elemento tipizzato. */
export function checkAiItem(
  raw: unknown,
): { ok: true; item: AiImportItem } | { ok: false; reason: string } {
  if (!isObj(raw)) return { ok: false, reason: 'notObject' };
  const kind = raw.kind as AiKind;
  if (!AI_KINDS.includes(kind)) return { ok: false, reason: 'unknownKind' };
  if (!str(raw.id) || !ID.test(raw.id as string)) return { ok: false, reason: 'badId' };
  const id = raw.id as string;
  const fail = (reason: string) => ({ ok: false as const, reason });
  const ok = (data: Record<string, unknown>) => ({
    ok: true as const,
    item: { kind, id, data },
  });

  switch (kind) {
    case 'text': {
      const b = raw.body;
      if (!str(raw.title) || !isObj(b) || !hasHan(b.zh) || !str(b.pinyin) || !str(b.it))
        return fail('missingText');
      return ok(raw);
    }
    case 'sentence':
      if (!hasHan(raw.zh) || !str(raw.pinyin) || !str(raw.it))
        return fail('missingSentence');
      return ok(raw);
    case 'exercise': {
      if (!str(raw.question) || !str(raw.answer)) return fail('missingExercise');
      const type = raw.exerciseType;
      if (
        !['multipleChoice', 'matching', 'writing', 'listening'].includes(type as string)
      )
        return fail('badExerciseType');
      if (type === 'multipleChoice') {
        const opts = raw.options;
        if (!Array.isArray(opts) || opts.length < 2 || !opts.every(str))
          return fail('badOptions');
        if (!opts.includes(raw.answer)) return fail('answerNotInOptions');
      }
      return ok(raw);
    }
    case 'grammarCard': {
      const t = raw.title;
      if (!isObj(t) || !str(t.it) || !str(t.en) || !str(raw.pattern))
        return fail('missingGrammar');
      return ok(raw);
    }
    case 'etymology': {
      const b = raw.body;
      if (!str(raw.character) || !isObj(b) || !str(b.it)) return fail('missingEtymology');
      return ok(raw);
    }
    case 'curiosity': {
      const b = raw.body;
      if (!str(raw.title) || !isObj(b) || !str(b.it)) return fail('missingCuriosity');
      return ok(raw);
    }
    case 'lemma': {
      const m = raw.meaningsIt;
      if (
        !hasHan(raw.simplified) ||
        !str(raw.pinyin) ||
        !Array.isArray(m) ||
        m.length === 0 ||
        !m.every(str)
      )
        return fail('missingLemma');
      return ok(raw);
    }
    case 'greeting': {
      const parts = ['morning', 'afternoon', 'evening'] as const;
      const good = parts.every(
        (p) =>
          isObj(raw[p]) &&
          hasHan((raw[p] as Record<string, unknown>).zh) &&
          str((raw[p] as Record<string, unknown>).it),
      );
      if (!good) return fail('missingGreeting');
      return ok(raw);
    }
  }
}

export interface AiPlan {
  accepted: AiImportItem[];
  rejected: { index: number; kind: string; reason: string }[];
  /** Conteggio accettato per sezione. */
  counts: Record<string, number>;
}

/** Controlla tutti gli elementi e conta quelli accettati per sezione. Non scrive nulla. */
export function planAiImport(rawItems: readonly unknown[]): AiPlan {
  const accepted: AiImportItem[] = [];
  const rejected: AiPlan['rejected'] = [];
  const counts: Record<string, number> = {};
  rawItems.forEach((raw, index) => {
    const res = checkAiItem(raw);
    if (!res.ok) {
      rejected.push({
        index,
        kind: isObj(raw) && typeof raw.kind === 'string' ? raw.kind : '?',
        reason: res.reason,
      });
      return;
    }
    accepted.push(res.item);
    const section = SECTION_OF[res.item.kind];
    counts[section] = (counts[section] ?? 0) + 1;
  });
  return { accepted, rejected, counts };
}

/** Elemento salvato: una riga per id, sostituita se la stessa risposta viene reimportata. */
export interface AiItemRecord {
  /** `${kind}:${id}` */
  id: string;
  kind: AiKind;
  section: string;
  data: Record<string, unknown>;
  importedAt: string;
}
