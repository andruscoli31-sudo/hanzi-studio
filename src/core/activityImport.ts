// Contenuti preparati da un'AI (hanzi-studio/import@2): controllo di ogni attività, errori spiegati e messaggio pronto per l'AI.
import type {
  ActivityFormula,
  ActivityKind,
  ActivityLine,
  ActivityProgress,
  ActivityQuestion,
  GlossaryEntry,
  TutorActivity,
} from './activities';
import { ACTIVITY_KINDS, activityCharacters } from './activities';
import { AI_IMPORT_SCHEMA, planAiImport } from './aiImport';
import type { AiPlan } from './aiImport';
import { isDayKey } from './day';
import { parseLooseJson } from './looseJson';
import type { Repair } from './looseJson';

export const IMPORT_SCHEMA = 'hanzi-studio/import@2';

/** Codici degli errori: il testo per l'utente è in `tutorImport.problem.<codice>`. */
export type ProblemCode =
  | 'noJson'
  | 'badJson'
  | 'cut'
  | 'badSchema'
  | 'empty'
  | 'notObject'
  | 'badKind'
  | 'badId'
  | 'noTitle'
  | 'noLines'
  | 'badLine'
  | 'noPinyin'
  | 'noTranslation'
  | 'noSpeakers'
  | 'noFormula'
  | 'noExamples'
  | 'noQuestions'
  | 'badQuestionType'
  | 'noQuestionText'
  | 'badOptions'
  | 'sameOptions'
  | 'badAnswer'
  | 'noReason'
  | 'noExplanation'
  | 'twice'
  | 'item';

export interface Problem {
  /** Attività a cui si riferisce (posizione da 1 e titolo), assente per gli errori di tutto il testo. */
  activity?: { index: number; title: string };
  /** Posto preciso, nella forma del JSON: serve all'AI (es. `questions[1].answer`). */
  path: string;
  code: ProblemCode;
  /** Numero della frase o della domanda da mostrare all'utente. */
  n?: number;
  detail?: string;
}

/** Attività controllata, senza le date che mette l'archivio. `day` è null se l'AI non l'ha indicato. */
export type ActivityDraft = Omit<TutorActivity, 'importedAt' | 'updatedAt'>;

export interface TutorImport {
  activities: ActivityDraft[];
  /** Elementi della versione 1 (parole, frasi, schede…), se ci sono. */
  items: AiPlan;
  problems: Problem[];
  repairs: Repair[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const hasHan = (s: string) => /\p{Script=Han}/u.test(s);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** Nomi equivalenti usati spesso dalle AI: maiuscole, spazi e trattini non contano. */
const plainName = (v: unknown) =>
  text(v)
    .toLowerCase()
    .replace(/[^a-z]/g, '');

const KIND_NAMES: Record<string, ActivityKind> = {
  reading: 'reading',
  text: 'reading',
  dialogue: 'dialogue',
  dialog: 'dialogue',
  grammar: 'grammar',
  weakness: 'weakness',
  weakpoints: 'weakness',
};
const TYPE_NAMES: Record<string, ActivityQuestion['type']> = {
  choice: 'choice',
  multiplechoice: 'choice',
  truefalse: 'trueFalse',
  tf: 'trueFalse',
};

/** Impronta breve e stabile di un testo (FNV-1a), per id e ordine delle opzioni. */
export function fingerprint(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36).padStart(7, '0');
}

/** Id ammesso negli indirizzi e nel database; un id con spazi o accenti si ripulisce. */
function cleanId(v: unknown): string {
  const raw = typeof v === 'number' ? String(v) : text(v);
  return raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

type Report = (path: string, code: ProblemCode, extra?: Partial<Problem>) => void;

function readLines(raw: unknown, path: string, report: Report): ActivityLine[] {
  return list(raw).flatMap((v, i) => {
    const at = `${path}[${i}]`;
    const n = i + 1;
    const o = isObj(v) ? v : {};
    const zh = text(o.zh);
    const pinyin = text(o.pinyin);
    const it = text(o.it);
    if (!hasHan(zh)) {
      report(at, 'badLine', { n });
      return [];
    }
    if (!pinyin || hasHan(pinyin)) report(`${at}.pinyin`, 'noPinyin', { n, detail: zh });
    if (!it) report(`${at}.it`, 'noTranslation', { n, detail: zh });
    const speaker = text(o.speaker);
    return [
      {
        zh,
        pinyin,
        it,
        ...(speaker ? { speaker } : {}),
        ...(o.paragraph === true ? { paragraph: true } : {}),
      },
    ];
  });
}

function readFormula(raw: unknown, report: Report): ActivityFormula | null {
  if (!isObj(raw)) return null;
  const pattern = text(raw.pattern);
  const explanation = text(raw.explanation);
  if (!pattern || !explanation) {
    report('formula', 'noFormula');
    return null;
  }
  const examples = readLines(raw.examples, 'formula.examples', report);
  if (!examples.length) report('formula.examples', 'noExamples');
  return { pattern, pinyin: text(raw.pinyin), explanation, examples };
}

function readQuestion(
  raw: unknown,
  index: number,
  report: Report,
): ActivityQuestion | null {
  const at = `questions[${index}]`;
  const n = index + 1;
  const o = isObj(raw) ? raw : {};
  const type = TYPE_NAMES[plainName(o.type)];
  if (!type) {
    report(`${at}.type`, 'badQuestionType', { n });
    return null;
  }
  // La domanda può essere in italiano, in cinese o in entrambe le lingue.
  let it = text(o.it);
  let zh = text(o.zh);
  if (!it && !zh) it = text(o.question);
  if (!zh && hasHan(it) && !/[a-z]{3}/i.test(it)) [zh, it] = [it, ''];
  if (!it && !zh) report(at, 'noQuestionText', { n });
  const explanation = text(o.explanation);
  const base = {
    id: cleanId(o.id) || `q${n}`,
    it,
    ...(zh ? { zh } : {}),
    ...(text(o.pinyin) ? { pinyin: text(o.pinyin) } : {}),
    explanation,
  };
  if (type === 'trueFalse') {
    const answer =
      typeof o.answer === 'boolean'
        ? o.answer
        : ({ true: true, vero: true, false: false, falso: false } as const)[
            text(o.answer).toLowerCase() as 'true'
          ];
    if (answer === undefined) report(`${at}.answer`, 'badAnswer', { n });
    const reason = text(o.reason);
    if (!reason) report(`${at}.reason`, 'noReason', { n });
    return { ...base, type, answer: answer ?? false, reason };
  }
  const options = list(o.options).map((v) =>
    isObj(v)
      ? {
          text: text(v.text) || text(v.zh) || text(v.it),
          ...(text(v.pinyin) ? { pinyin: text(v.pinyin) } : {}),
        }
      : { text: text(v) },
  );
  if (options.length < 2 || options.some((x) => !x.text)) {
    report(`${at}.options`, 'badOptions', { n });
    return null;
  }
  if (new Set(options.map((x) => x.text)).size !== options.length)
    report(`${at}.options`, 'sameOptions', { n });
  // Si accetta solo il testo dell'opzione giusta: un numero potrebbe partire da 0 o da 1.
  const wanted = isObj(o.answer)
    ? text(o.answer.text) || text(o.answer.zh) || text(o.answer.it)
    : text(o.answer);
  const right = options.find((x) => x.text === wanted);
  if (!right) report(`${at}.answer`, 'badAnswer', { n, detail: wanted || undefined });
  if (!explanation) report(`${at}.explanation`, 'noExplanation', { n });
  // Le AI mettono spesso la risposta giusta per prima: l'ordine dipende solo dal testo, quindi non cambia mai.
  const mixed = [...options].sort((a, b) =>
    fingerprint(base.it + base.zh + a.text).localeCompare(
      fingerprint(base.it + base.zh + b.text),
    ),
  );
  return {
    ...base,
    type,
    options: mixed,
    answer: right ? mixed.indexOf(right) : 0,
  };
}

/** Minuti stimati se mancano: lettura lenta, più un minuto e mezzo per domanda. */
export function estimateMinutes(
  a: Pick<TutorActivity, 'lines' | 'formula' | 'questions'>,
): number {
  return Math.max(1, Math.round(activityCharacters(a) / 50 + a.questions.length * 1.5));
}

/** Controlla un'attività. Se c'è anche un solo problema l'attività non entra: il testo resta affidabile. */
export function checkActivity(
  raw: unknown,
  index: number,
  ai: string,
): { activity: ActivityDraft | null; problems: Problem[] } {
  const problems: Problem[] = [];
  if (!isObj(raw))
    return {
      activity: null,
      problems: [{ path: `activities[${index}]`, code: 'notObject' }],
    };
  const t = isObj(raw.title) ? raw.title : { it: raw.title };
  const title = { zh: text(t.zh), pinyin: text(t.pinyin), it: text(t.it) };
  if (!title.zh && hasHan(title.it)) title.zh = title.it;
  const name = title.it || title.zh || text(raw.id);
  const report: Report = (path, code, extra) =>
    problems.push({
      activity: { index: index + 1, title: name },
      path: `activities[${index}].${path}`,
      code,
      ...extra,
    });

  const kind = KIND_NAMES[plainName(raw.kind)];
  if (!kind) report('kind', 'badKind', { detail: text(raw.kind) || undefined });
  const id = cleanId(raw.id);
  if (!id) report('id', 'badId');
  if (!title.it) report('title', 'noTitle');
  const lines = readLines(raw.sentences ?? raw.lines, 'sentences', report);
  const formula = readFormula(raw.formula, report);
  if (kind === 'grammar' && !isObj(raw.formula)) report('formula', 'noFormula');
  if ((kind === 'reading' || kind === 'dialogue') && !lines.length)
    report('sentences', 'noLines');
  if (kind === 'weakness' && !lines.length && !formula) report('sentences', 'noLines');
  if (kind === 'dialogue' && lines.length && !lines.every((l) => l.speaker))
    report('sentences', 'noSpeakers');
  const questions = list(raw.questions).flatMap((q, i) => {
    const res = readQuestion(q, i, report);
    return res ? [res] : [];
  });
  if (!list(raw.questions).length) report('questions', 'noQuestions');
  // Due domande con lo stesso id: le risposte si confonderebbero.
  const used = new Set<string>();
  for (const q of questions) {
    let own = q.id;
    for (let k = 2; used.has(own); k++) own = `${q.id}-${k}`;
    q.id = own;
    used.add(own);
  }
  if (problems.length || !kind) return { activity: null, problems };

  const glossary = list(raw.glossary).flatMap((g): GlossaryEntry[] => {
    const o = isObj(g) ? g : {};
    const e = { zh: text(o.zh), pinyin: text(o.pinyin), it: text(o.it) };
    return hasHan(e.zh) && e.it ? [e] : [];
  });
  const minutes = Number(raw.minutes);
  const draft: ActivityDraft = {
    id,
    kind,
    title,
    day: isDayKey(text(raw.day)) ? text(raw.day) : null,
    minutes:
      Number.isFinite(minutes) && minutes > 0 ? Math.min(240, Math.round(minutes)) : 0,
    ai: text(raw.ai) || ai,
    intro: text(raw.intro),
    lines,
    formula,
    glossary,
    words: list(raw.words).map(text).filter(hasHan),
    questions,
  };
  draft.minutes ||= estimateMinutes(draft);
  return { activity: draft, problems };
}

/** Legge la risposta di un'AI (versione 2 o 1). Non scrive nulla. */
export function readTutorImport(source: string): TutorImport {
  const none = (): AiPlan => ({ accepted: [], rejected: [], counts: {} });
  const parsed = parseLooseJson(source);
  if (!parsed.ok)
    return {
      activities: [],
      items: none(),
      repairs: [],
      problems: [{ path: '', code: parsed.error, detail: parsed.near }],
    };
  const activities: ActivityDraft[] = [];
  const rawItems: unknown[] = [];
  const problems: Problem[] = [];
  let index = 0;
  for (const value of parsed.values) {
    const env = Array.isArray(value) ? { activities: value } : isObj(value) ? value : {};
    const schema = text((env as Obj).schema);
    // Una sola attività senza involucro si capisce dal tipo; ogni altro schema sconosciuto si rifiuta.
    const single =
      isObj(env) && !schema && KIND_NAMES[plainName(env.kind)] && env.questions;
    const known =
      schema === IMPORT_SCHEMA ||
      schema === AI_IMPORT_SCHEMA ||
      (!schema && 'activities' in env);
    if (!known && !single) {
      problems.push({ path: 'schema', code: 'badSchema', detail: schema || undefined });
      continue;
    }
    rawItems.push(...list((env as Obj).items));
    const ai = text((env as Obj).ai) || text((env as Obj).source);
    for (const raw of single ? [env] : list((env as Obj).activities)) {
      const res = checkActivity(raw, index++, ai);
      problems.push(...res.problems);
      if (!res.activity) continue;
      if (
        activities.some(
          (a) => a.id === res.activity!.id && !sameContent(a, res.activity!),
        )
      )
        problems.push({
          activity: { index, title: res.activity.title.it },
          path: `activities[${index - 1}].id`,
          code: 'twice',
          detail: res.activity.id,
        });
      else if (!activities.some((a) => a.id === res.activity!.id))
        activities.push(res.activity);
    }
  }
  const items = planAiImport(rawItems);
  for (const r of items.rejected)
    problems.push({
      path: `items[${r.index}]`,
      code: 'item',
      n: r.index + 1,
      detail: r.reason,
    });
  if (!problems.length && !activities.length && !items.accepted.length)
    problems.push({ path: 'activities', code: 'empty' });
  return { activities, items, problems, repairs: parsed.repairs };
}

/** Che cosa correggere, detto all'AI: preciso e senza interpretazioni. */
const FOR_AI: Record<ProblemCode, string> = {
  noJson: 'nella risposta manca il blocco JSON',
  badJson: 'il JSON non è valido: controlla virgole, virgolette e parentesi',
  cut: 'la risposta si interrompe a metà',
  badSchema: `"schema" deve essere "${IMPORT_SCHEMA}"`,
  empty: '"activities" è vuoto',
  notObject: "l'elemento non è un oggetto",
  badKind: `"kind" deve essere uno di: ${ACTIVITY_KINDS.join(', ')}`,
  badId: 'manca "id" (lettere, cifre e trattini)',
  noTitle: 'manca il titolo in italiano ("title.it")',
  noLines: 'mancano le frasi ("sentences")',
  badLine: 'la frase non ha il testo cinese in "zh"',
  noPinyin: 'manca il pinyin con i toni',
  noTranslation: 'manca la traduzione italiana in "it"',
  noSpeakers: 'in un dialogo ogni frase deve avere "speaker"',
  noFormula: 'manca "formula" con "pattern" ed "explanation"',
  noExamples: 'mancano gli esempi della formula',
  noQuestions: 'mancano le domande ("questions")',
  badQuestionType: '"type" deve essere "choice" o "trueFalse"',
  noQuestionText: 'manca il testo della domanda ("it" o "zh")',
  badOptions: 'servono almeno due opzioni, tutte con un testo',
  sameOptions: 'due opzioni sono uguali',
  badAnswer:
    'per "choice" la risposta deve essere identica al testo di una opzione, per "trueFalse" deve essere true o false',
  noReason: 'manca la motivazione modello in "reason"',
  noExplanation: 'manca la spiegazione in "explanation"',
  twice: 'due attività diverse hanno lo stesso "id"',
  item: 'elemento non valido',
};

/** Messaggio da rimandare all'AI: elenca ogni punto da correggere e chiede solo ciò che non è entrato. */
export function messageForAi(problems: readonly Problem[]): string {
  const whole = problems.some((p) => !p.activity && p.code !== 'item');
  const lines = problems.map(
    (p) =>
      `- ${p.path ? `${p.path}: ` : ''}${FOR_AI[p.code]}${p.detail ? ` (${p.detail})` : ''}`,
  );
  return [
    'La tua risposta non è stata importata del tutto. Da correggere:',
    ...lines,
    '',
    whole
      ? `Rimanda tutto il materiale in un solo blocco JSON con "schema": "${IMPORT_SCHEMA}", completo e senza testo fuori dal blocco.`
      : `Rimanda solo le parti da correggere, complete e con lo stesso "id", in un solo blocco JSON con "schema": "${IMPORT_SCHEMA}".`,
    'Non cambiare il resto del contenuto.',
  ].join('\n');
}

const chinese = (a: Pick<TutorActivity, 'lines' | 'formula'>) =>
  [...a.lines, ...(a.formula?.examples ?? [])].map((l) => l.zh).join('');

/** Stesso contenuto: stesso cinese, a parte la punteggiatura. */
function sameContent(
  a: Pick<TutorActivity, 'lines' | 'formula'>,
  b: Pick<TutorActivity, 'lines' | 'formula'>,
): boolean {
  const han = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
  return han(chinese(a)) === han(chinese(b));
}

/** Versione corretta della stessa attività: stesso titolo, o almeno metà delle frasi uguali. */
function isRevision(old: TutorActivity, next: ActivityDraft): boolean {
  if (old.kind !== next.kind) return false;
  if (sameContent(old, next)) return true;
  const mine = new Set([...old.lines, ...(old.formula?.examples ?? [])].map((l) => l.zh));
  const theirs = [...next.lines, ...(next.formula?.examples ?? [])];
  const shared = theirs.filter((l) => mine.has(l.zh)).length;
  return (
    shared * 2 >= theirs.length ||
    (!!old.title.zh && old.title.zh === next.title.zh && old.title.it === next.title.it)
  );
}

export interface PlannedActivity {
  outcome: 'new' | 'updated' | 'same';
  activity: TutorActivity;
}

/**
 * Decide che cosa succede a ogni attività: nuova, aggiornata o già presente. Un id riusato dall'AI per un
 * contenuto diverso non cancella quello di prima: la nuova prende un id proprio, sempre lo stesso.
 */
export function planActivities(
  drafts: readonly ActivityDraft[],
  existing: readonly TutorActivity[],
  progress: ReadonlyMap<string, ActivityProgress>,
  { today, now }: { today: string; now: string },
): PlannedActivity[] {
  const known = new Map(existing.map((a) => [a.id, a]));
  return drafts.map((d) => {
    let old = known.get(d.id);
    let id = d.id;
    if (old && !isRevision(old, d)) {
      id = `${d.id.slice(0, 72)}-${fingerprint(chinese(d))}`;
      old = known.get(id);
    }
    // Lo stesso testo con un altro id è comunque lo stesso testo.
    old ??= [...known.values()].find((a) => a.kind === d.kind && sameContent(a, d));
    if (!old) {
      const activity: TutorActivity = {
        ...d,
        id,
        // Senza giorno, o con un giorno già passato, vale da oggi.
        day: d.day && d.day >= today ? d.day : today,
        importedAt: now,
        updatedAt: now,
      };
      known.set(id, activity);
      return { outcome: 'new', activity };
    }
    // Le domande a cui si è già risposto restano com'erano, con la loro soluzione.
    const answered = new Set(
      (progress.get(old.id)?.answers ?? []).map((a) => a.questionId),
    );
    const kept = new Map(
      old.questions.filter((q) => answered.has(q.id)).map((q) => [q.id, q]),
    );
    const questions = answered.size
      ? [
          ...old.questions.map((q) =>
            kept.has(q.id) ? q : (d.questions.find((x) => x.id === q.id) ?? q),
          ),
          ...d.questions.filter((q) => !old.questions.some((x) => x.id === q.id)),
        ]
      : d.questions;
    const merged: TutorActivity = {
      ...old,
      ...d,
      id: old.id,
      questions: progress.get(old.id)?.completedAt ? old.questions : questions,
      day: d.day && d.day >= today ? d.day : old.day,
    };
    const same = JSON.stringify(merged) === JSON.stringify({ ...old });
    const activity = same ? old : { ...merged, updatedAt: now };
    known.set(old.id, activity);
    return { outcome: same ? 'same' : 'updated', activity };
  });
}
