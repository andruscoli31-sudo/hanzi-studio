// Monete: registro a sola aggiunta, saldo e accrediti dovuti. Gli id sono deterministici: due dispositivi non accreditano due volte.
import type { ChallengeId } from '../challenges';
import { FORMS } from './mascot';
import type { MascotForm, MascotGeneration } from './mascot';

/** Tutti i valori in un posto solo. */
export const COINS = {
  welcome: 100,
  goal: 10,
  allGoals: 15,
  challenge: 40,
  words: 25,
  wordsStep: 25,
  form: 100,
} as const;
/** Le sfide della settimana sono tre: cambiando le competenze attive non se ne guadagnano altre. */
export const PAID_CHALLENGES = 3;

/** `test` è riservato al futuro test di livello, `topup` alle monete acquistate: oggi non li scrive nessuno. */
export type CoinKind =
  | 'welcome'
  | 'goal'
  | 'allGoals'
  | 'challenge'
  | 'words'
  | 'form'
  | 'purchase'
  | 'test'
  | 'topup';

/** Un movimento: non si modifica e non si cancella. */
export interface CoinMove {
  /** Deterministico, per esempio `obiettivo:2026-12-30:1`. */
  id: string;
  kind: CoinKind;
  /** Positivo se entra, negativo se esce. */
  amount: number;
  /** Origine delle monete che entrano: guadagnate studiando o acquistate. */
  origin?: 'earned' | 'purchased';
  at: string;
  /** A che cosa si riferisce: giorno, sfida, oggetto, forma. */
  ref: string;
}

export const COIN_IDS = {
  welcome: () => 'benvenuto',
  goal: (day: string, index: number) => `obiettivo:${day}:${index + 1}`,
  allGoals: (day: string) => `obiettivi:${day}`,
  challenge: (week: string, id: ChallengeId) => `sfida:${week}:${id}`,
  words: (count: number) => `parole:${count}`,
  form: (generation: number, form: MascotForm) => `forma:${generation}:${form}`,
  purchase: (item: string) => `acquisto:${item}`,
} as const;

export const earned = (
  id: string,
  kind: CoinKind,
  amount: number,
  ref: string,
  at: string,
): CoinMove => ({ id, kind, amount, origin: 'earned', at, ref });

export const rawBalance = (moves: readonly Pick<CoinMove, 'amount'>[]): number =>
  moves.reduce((n, m) => n + m.amount, 0);

/** Due acquisti fatti senza rete possono superare il saldo: gli oggetti restano e si mostra zero. */
export const balanceOf = (moves: readonly Pick<CoinMove, 'amount'>[]): number =>
  Math.max(0, rawBalance(moves));

export interface CreditInput {
  at: string;
  /** Giorni da controllare, con gli obiettivi completati. */
  days: readonly { day: string; done: readonly boolean[] }[];
  /** Settimane da controllare, con le sfide completate dopo l'attivazione. */
  weeks: readonly { week: string; done: readonly ChallengeId[] }[];
  generations: readonly MascotGeneration[];
  /** Id già nel registro. */
  known: ReadonlySet<string>;
}

/** Gli accrediti maturati e non ancora scritti. */
export function dueCredits({
  at,
  days,
  weeks,
  generations,
  known,
}: CreditInput): CoinMove[] {
  const out: CoinMove[] = [];
  const add = (id: string, kind: CoinKind, amount: number, ref: string) => {
    if (!known.has(id)) out.push(earned(id, kind, amount, ref, at));
  };
  for (const { day, done } of days) {
    done.forEach((d, i) => {
      if (d) add(COIN_IDS.goal(day, i), 'goal', COINS.goal, `${day}:${i + 1}`);
    });
    if (done.length && done.every(Boolean))
      add(COIN_IDS.allGoals(day), 'allGoals', COINS.allGoals, day);
  }
  for (const { week, done } of weeks) {
    const paid = [...known].filter((id) => id.startsWith(`sfida:${week}:`)).length;
    done
      .filter((id) => !known.has(COIN_IDS.challenge(week, id)))
      .slice(0, Math.max(0, PAID_CHALLENGES - paid))
      .forEach((id) =>
        add(COIN_IDS.challenge(week, id), 'challenge', COINS.challenge, `${week}:${id}`),
      );
  }
  // Le parole si contano dalla prima attivazione, qualunque sia la generazione di adesso.
  const words = generations.find((g) => g.generation === 1)?.words ?? 0;
  for (let n = COINS.wordsStep; n <= words; n += COINS.wordsStep)
    add(COIN_IDS.words(n), 'words', COINS.words, String(n));
  for (const g of generations)
    for (const form of FORMS)
      if (form !== 'fry' && g.reached[form])
        add(
          COIN_IDS.form(g.generation, form),
          'form',
          COINS.form,
          `${g.generation}:${form}`,
        );
  return out;
}
