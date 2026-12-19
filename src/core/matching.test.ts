// Test dell'accoppiamento: coppie, mescolamento e valutazione per singola parola.
import { describe, expect, it } from 'vitest';
import type { Lemma } from './model';
import { buildMatchingRound, evaluateMatching, matchingCompetency } from './matching';

const lemma = (id: string, simplified: string, pinyin: string, it: string): Lemma =>
  ({ id, simplified, pinyin, meaningsIt: [it], meaningsEn: [] }) as unknown as Lemma;

const words = [
  lemma('a', '水', 'shuǐ', 'acqua'),
  lemma('b', '火', 'huǒ', 'fuoco'),
  lemma('c', '山', 'shān', 'montagna'),
];
const noRng = () => 0.999;

describe('accoppiamento', () => {
  it('le varianti usano riconoscimento e pinyin', () => {
    expect(matchingCompetency('meaning')).toBe('recognition');
    expect(matchingCompetency('pinyin')).toBe('pinyin');
  });

  it('richiede almeno due parole con il dato', () => {
    expect(buildMatchingRound([words[0]], 'meaning', noRng)).toBeNull();
    expect(buildMatchingRound(words, 'meaning', noRng)?.left).toHaveLength(3);
  });

  it('una coppia sbagliata non penalizza le altre', () => {
    const round = buildMatchingRound(words, 'meaning', noRng)!;
    const indexOf = (id: string) => round.right.findIndex((r) => r.lemmaId === id);
    // Tutte giuste, tranne la prima: la parola a sinistra 0 viene abbinata alla risposta della parola 1.
    const answer = round.left.map((l, i) =>
      i === 0 ? indexOf(round.left[1].lemmaId) : indexOf(l.lemmaId),
    );
    const out = evaluateMatching(round, answer);
    expect(out[0]).toMatchObject({
      lemmaId: round.left[0].lemmaId,
      correct: false,
      rating: 1,
    });
    expect(out.slice(1).every((o) => o.correct && o.rating === 3)).toBe(true);
  });

  it('una coppia non abbinata conta come errore solo per la sua parola', () => {
    const round = buildMatchingRound(words, 'pinyin', noRng)!;
    const out = evaluateMatching(round, [
      null,
      ...round.left
        .slice(1)
        .map((l) => round.right.findIndex((r) => r.lemmaId === l.lemmaId)),
    ]);
    expect(out[0]).toMatchObject({ lemmaId: 'a', correct: false, rating: 1 });
    expect(out.slice(1).every((o) => o.correct)).toBe(true);
  });
});
