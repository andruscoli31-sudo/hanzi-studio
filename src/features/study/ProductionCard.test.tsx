// Test della scheda di produzione scritta: risposta giusta, sbagliata (con il tipo di errore) e da verificare.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { PreferencesProvider } from '../../app/PreferencesProvider';
import type { Example, Lemma } from '../../core/model';
import { buildProductionExercise } from '../../core/production';
import { ProductionCard } from './ProductionCard';

const lemma = (
  id: string,
  simplified: string,
  pinyin: string,
  numeric: string,
): Lemma => ({
  id,
  simplified,
  pinyin,
  pinyinNumeric: numeric,
  pinyinPlain: numeric.replace(/\d/g, ''),
  meaningsIt: [`senso-${id}`],
  meaningsEn: [],
  partOfSpeech: null,
  hskLevel: 1,
  notes: '',
  categoryId: null,
  createdAt: '',
  updatedAt: '',
  archived: false,
});

const target = lemma('t', '喜欢', 'xǐhuan', 'xi3huan5');
const archive = [target, lemma('b', '书', 'shū', 'shu1')];
const example: Example = {
  id: 'e',
  lemmaIds: ['t'],
  chinese: '我喜欢你',
  pinyin: 'wǒ xǐhuan nǐ',
  translationIt: 'Mi piaci',
  createdAt: '',
};

function setup(rotation: number, settled: 'contested' | 'admitted' | null = null) {
  const onEvaluated = vi.fn();
  const onContest = vi.fn();
  const onAdmitWrong = vi.fn();
  const exercise = buildProductionExercise(target, [example], rotation);
  render(
    <PreferencesProvider>
      <ProductionCard
        exercise={exercise}
        archive={archive}
        onEvaluated={onEvaluated}
        onContest={onContest}
        onAdmitWrong={onAdmitWrong}
        settled={settled}
        busy={false}
      />
    </PreferencesProvider>,
  );
  const answer = (text: string) => {
    fireEvent.change(screen.getByLabelText('La tua risposta'), {
      target: { value: text },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verifica' }));
  };
  return { onEvaluated, onContest, onAdmitWrong, answer };
}

describe('ProductionCard', () => {
  it('risposta giusta: esito «correct» e nessun errore', () => {
    const { onEvaluated, answer } = setup(0);
    answer(' 喜欢。');
    expect(screen.getByTestId('production-result').getAttribute('data-verdict')).toBe(
      'correct',
    );
    expect(onEvaluated.mock.calls[0][0]).toMatchObject({
      verdict: 'correct',
      answer: '喜欢。',
    });
    expect(screen.queryByTestId('production-why')).toBeNull();
  });

  it('risposta sbagliata: spiega il tipo di errore (significato)', () => {
    const { onEvaluated, answer } = setup(0);
    answer('书');
    expect(screen.getByTestId('production-result').getAttribute('data-verdict')).toBe(
      'wrong',
    );
    expect(screen.getByTestId('production-why').getAttribute('data-error')).toBe(
      'meaning',
    );
    expect(screen.getByTestId('production-why').textContent).toContain('significato');
    expect(onEvaluated.mock.calls[0][0]).toMatchObject({
      verdict: 'wrong',
      errorKind: 'meaning',
    });
  });

  it('risposta da verificare: si può contestare o ammettere l’errore', () => {
    const { onContest, onAdmitWrong, answer } = setup(2); // traduzione
    answer('我很喜欢你');
    expect(screen.getByTestId('production-result').getAttribute('data-verdict')).toBe(
      'unverified',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Contesto: è giusta' }));
    expect(onContest).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Era sbagliata' }));
    expect(onAdmitWrong).toHaveBeenCalledTimes(1);
  });

  it('nella domanda il pinyin della risposta non compare', () => {
    setup(0);
    expect(document.body.textContent).not.toContain('xǐhuan');
  });
});
