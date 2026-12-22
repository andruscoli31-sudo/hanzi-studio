// Ponte con Interactive Hanzi, parte pura: fotografia dei lemmi per i testi, proposta per ogni parola in arrivo, attività del giorno.
import type { Arrivo, GruppoArrivi, StatoLemma } from '../ponte/contratto';
import { draftReasons } from './drafts';
import type { ArchiveEvent, Lemma, LemmaInput, SrsState } from './model';
import { meaningText } from './lemmaText';
import { parsePinyin, pinyinPlain } from './pinyin';
import { groupStates, knowledgeOf } from './reader';
import { CONSOLIDATED_DAYS } from './statsBoxes';

/** Tag delle parole nate da un incontro in Interactive. */
export const BRIDGE_TAG = 'interactive';
/** Stabilità sotto la quale una parola è fragile, come nella coda del ripasso. */
const WEAK_DAYS = 2;
const RANK = { bozza: 0, studio: 1, consolidata: 2 } as const;

/** Una riga per parola (non per lemma): con più lemmi uguali vale quello più avanti. */
export function projectLemmas(
  lemmas: readonly Lemma[],
  states: readonly SrsState[],
): StatoLemma[] {
  const byLemma = groupStates(states);
  const out = new Map<string, StatoLemma>();
  for (const l of lemmas) {
    if (l.archived) continue;
    const mine = byLemma.get(l.id) ?? [];
    const knowledge = knowledgeOf(l.id, byLemma, CONSOLIDATED_DAYS);
    const stato =
      knowledge === 'known'
        ? 'consolidata'
        : !mine.length && draftReasons(l).length
          ? 'bozza'
          : 'studio';
    const row: StatoLemma = {
      zh: l.simplified,
      lemmaId: l.id,
      stato,
      pinyin: l.pinyin,
      significato: meaningText(l),
      hsk: l.hskLevel,
      scadenza: mine.length ? mine.map((s) => s.due).sort()[0] : null,
      debole: mine.some((s) => s.state === 3 || s.stability < WEAK_DAYS),
    };
    const old = out.get(l.simplified);
    if (!old || RANK[row.stato] > RANK[old.stato]) out.set(l.simplified, row);
  }
  return [...out.values()];
}

/** Il lemma che corrisponde all'arrivo: stessi caratteri e stessa lettura (o una delle due mancante). */
export function matchLemma(
  arrivo: Pick<Arrivo, 'zh' | 'pinyin'>,
  lemmas: readonly Lemma[],
): Lemma | null {
  const plain = pinyinPlain(arrivo.pinyin);
  const same = lemmas.filter((l) => l.simplified === arrivo.zh);
  return (
    same
      .filter((l) => !plain || !l.pinyinPlain || l.pinyinPlain === plain)
      .sort((a, b) => Number(a.archived) - Number(b.archived))[0] ?? null
  );
}

export interface ArrivalEdit {
  pinyin: string;
  meaning: string;
}

/** Valori proposti per il gruppo: il primo pinyin leggibile e il primo significato italiano scritto dall'utente. */
export function proposeEdit(group: GruppoArrivi): ArrivalEdit {
  const pinyin =
    group.arrivi.map((a) => a.pinyin).find((p) => p && parsePinyin(p).valid) ?? '';
  return {
    pinyin,
    meaning: group.arrivi.map((a) => a.significatoIt).find(Boolean) ?? '',
  };
}

export interface ArrivalContext {
  chinese: string;
  pinyin: string;
  translationIt: string;
}

/** Le frasi del gruppo, senza ripetizioni. La parola da sola non è una frase. */
export function contextsOf(group: GruppoArrivi): ArrivalContext[] {
  const seen = new Map<string, ArrivalContext>();
  for (const a of group.arrivi) {
    const chinese = (a.tipo === 'frase' ? a.zh : a.frase).trim();
    if (!chinese || (a.tipo === 'parola' && chinese === a.zh)) continue;
    const pinyin = a.tipo === 'frase' ? a.pinyin || a.frasePinyin : a.frasePinyin;
    const old = seen.get(chinese);
    seen.set(chinese, {
      chinese,
      pinyin: old?.pinyin || (parsePinyin(pinyin).valid ? pinyin : ''),
      translationIt:
        old?.translationIt || a.fraseIt || (a.tipo === 'frase' ? a.significatoIt : ''),
    });
  }
  return [...seen.values()];
}

/** Nuovo lemma da un arrivo. L'inglese del dizionario resta inglese: senza italiano la parola va tra le bozze. */
export function lemmaFromArrival(group: GruppoArrivi, edit: ArrivalEdit): LemmaInput {
  const gloss = group.arrivi.map((a) => a.glossaEn).find(Boolean);
  return {
    simplified: group.zh,
    pinyin: parsePinyin(edit.pinyin).valid ? edit.pinyin : '',
    meaningsIt: edit.meaning
      .split(/[;；]/)
      .map((m) => m.trim())
      .filter(Boolean),
    meaningsEn: gloss ? [gloss] : [],
    partOfSpeech: group.tipo === 'frase' ? 'phrase' : null,
    hskLevel: null,
    notes: '',
    categoryId: null,
    tags: [BRIDGE_TAG],
  };
}

interface Answered {
  reviewId: string;
  responseMs: number;
  first?: boolean;
  competency?: string;
}

/** Attività di oggi su questo dispositivo, ricavata dal log (così un annullamento si toglie da solo). */
export function dayActivity(
  events: readonly ArchiveEvent[],
  deviceId: string,
): { minuti: number; attivita: number; parole: number } {
  const undone = new Set<string>();
  const answered: Answered[] = [];
  for (const e of events) {
    if (e.deviceId !== deviceId) continue;
    const p = e.payload as Answered;
    if (e.type === 'review.undone') undone.add(p.reviewId);
    else if (e.type === 'review.answered') answered.push(p);
  }
  const real = answered.filter((p) => !undone.has(p.reviewId));
  // Una carta lasciata aperta non è mezz'ora di studio: al massimo un minuto per risposta.
  const ms = real.reduce((sum, p) => sum + Math.min(p.responseMs, 60_000), 0);
  return {
    minuti: Math.round(ms / 6000) / 10,
    attivita: real.length,
    // Una parola nuova comincia sempre dal riconoscimento.
    parole: real.filter((p) => p.first && p.competency === 'recognition').length,
  };
}
