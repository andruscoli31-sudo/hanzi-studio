// Regressione: «traduci» non deve mai mostrare una frase senza traduzione.
import { describe, expect, it } from 'vitest';
import { availableKinds, buildProductionExercise } from './production';
import type { Example, Lemma } from './model';

const lemma = {
  id: 'l1',
  simplified: '水',
  pinyin: 'shuǐ',
  meaningsIt: ['acqua'],
  meaningsEn: ['water'],
  acceptedAnswers: [],
} as unknown as Lemma;
const ex = (id: string, translationIt: string) =>
  ({
    id,
    lemmaId: 'l1',
    chinese: '我喝水。',
    pinyin: 'wǒ hē shuǐ',
    translationIt,
  }) as unknown as Example;

describe('traduci', () => {
  it('non si propone senza una frase con traduzione', () => {
    expect(availableKinds(lemma, [ex('a', '')])).not.toContain('translate');
  });
  it('quando si propone, la frase ha la traduzione', () => {
    for (let r = 0; r < 6; r++) {
      const p = buildProductionExercise(lemma, [ex('a', ''), ex('b', 'Bevo acqua.')], r);
      if (p.kind === 'translate') expect(p.example?.translationIt).toBe('Bevo acqua.');
    }
  });
});
