// Lista ufficiale HSK 3.0: parser tipizzato, indice per caratteri e assegnazione di livello e stato ai lemmi (funzioni pure).
import { HSK_LEVELS } from './model';
import type { HskLevel, HskState, Lemma } from './model';

/** Una parola della lista. `level` 7 indica la fascia 7–9 (la lista non distingue 7, 8 e 9). */
export interface HskEntry {
  level: HskLevel;
  /** Caratteri semplificati. */
  zh: string;
  /** Pinyin della lista (con diacritici). */
  py: string;
  /** Primo significato inglese. */
  en: string;
  /** Posizione nella lista (livello, poi frequenza): ordine di aggiunta automatica. */
  order: number;
}

/** Cerca la stringa del file: `HSK30="..."` o `window.HSK30="..."`, con le virgolette di JSON. */
const SOURCE_RE = /HSK30\s*=\s*("(?:[^"\\]|\\.)*")/;

/**
 * Legge il file `hsk30.js`: una riga per parola, `livello<TAB>zh<TAB>py<TAB>en`.
 * Rifiuta il file se non contiene la lista o se una riga è malformata (livello fuori scala, campi mancanti).
 */
export function parseHsk30(source: string): HskEntry[] {
  const match = SOURCE_RE.exec(source);
  if (!match) throw new Error('Lista HSK 3.0: variabile HSK30 non trovata');
  const body = JSON.parse(match[1]) as string;
  const entries: HskEntry[] = [];
  const lines = body.split('\n');
  lines.forEach((line, i) => {
    if (!line) return;
    const [lv, zh, py, en] = line.split('\t');
    const level = Number(lv);
    if (!(HSK_LEVELS as readonly number[]).includes(level) || !zh || py === undefined)
      throw new Error(`Lista HSK 3.0: riga ${i + 1} non valida`);
    entries.push({
      level: level as HskLevel,
      zh,
      py,
      en: en ?? '',
      order: entries.length,
    });
  });
  return entries;
}

/** Pinyin della lista pronto per un lemma: l'erhua finale `r5` (es. `yǒukòngr5`) diventa `r`, come nel resto dell'app. */
export function listPinyin(py: string): string {
  return py.replace(/r5\b/g, 'r').trim();
}

/** Indice per caratteri: per ogni parola il livello più basso (a parità di caratteri vince la prima voce). */
export interface HskIndex {
  entries: readonly HskEntry[];
  byZh: ReadonlyMap<string, HskEntry>;
}

export function buildHskIndex(entries: readonly HskEntry[]): HskIndex {
  const byZh = new Map<string, HskEntry>();
  for (const e of entries) {
    const cur = byZh.get(e.zh);
    if (!cur || e.level < cur.level) byZh.set(e.zh, e);
  }
  return { entries, byZh };
}

/** Quante parole ha ogni livello nella lista (voci uniche per caratteri). */
export function countByLevel(index: HskIndex): Record<number, number> {
  const out: Record<number, number> = {};
  for (const e of index.byZh.values()) out[e.level] = (out[e.level] ?? 0) + 1;
  return out;
}

/** Cambiamenti da applicare a un lemma per la lista: stato sempre; livello solo se manca. */
export interface HskAssignment {
  hskState: HskState;
  /** Presente solo se il lemma non aveva livello e la parola è in lista. */
  hskLevel?: HskLevel;
}

/** Stato e livello di una parola secondo la lista. Un livello già presente (manuale o da backup) non si tocca. */
export function assignHsk(
  lemma: Pick<Lemma, 'simplified' | 'hskLevel'>,
  index: HskIndex,
): HskAssignment {
  const entry = index.byZh.get(lemma.simplified);
  if (!entry) return { hskState: 'fuori lista' };
  return lemma.hskLevel === null
    ? { hskState: 'in lista', hskLevel: entry.level }
    : { hskState: 'in lista' };
}

export interface HskAssignResult {
  /** Solo i lemmi cambiati. */
  lemmas: Lemma[];
  /** Un elemento per lemma cambiato, per il log degli eventi. */
  changes: {
    lemmaId: string;
    hskState: { from: HskState | undefined; to: HskState };
    hskLevel?: { from: null; to: HskLevel };
  }[];
  inList: number;
  outOfList: number;
}

/** Assegna stato e livello a tutti i lemmi che non hanno ancora lo stato (o lo hanno diverso dalla lista). */
export function assignHskToLemmas(
  lemmas: readonly Lemma[],
  index: HskIndex,
): HskAssignResult {
  const changedLemmas: Lemma[] = [];
  const changes: HskAssignResult['changes'] = [];
  let inList = 0;
  let outOfList = 0;
  for (const lemma of lemmas) {
    const a = assignHsk(lemma, index);
    if (a.hskState === 'in lista') inList++;
    else outOfList++;
    if (lemma.hskState === a.hskState && a.hskLevel === undefined) continue;
    const next: Lemma = { ...lemma, hskState: a.hskState };
    if (a.hskLevel !== undefined) {
      next.hskLevel = a.hskLevel;
      next.hskLevelSource = 'list';
    }
    changedLemmas.push(next);
    changes.push({
      lemmaId: lemma.id,
      hskState: { from: lemma.hskState, to: a.hskState },
      ...(a.hskLevel !== undefined ? { hskLevel: { from: null, to: a.hskLevel } } : {}),
    });
  }
  return { lemmas: changedLemmas, changes, inList, outOfList };
}
