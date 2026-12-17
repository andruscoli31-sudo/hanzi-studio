// Test della scheda d'esercizio: il pinyin è nascosto nella domanda e compare dopo la risposta; opzioni e lacuna.
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../../i18n';
import { PreferencesProvider } from '../../app/PreferencesProvider';
import { buildExercise, seededRandom } from '../../core/exercises';
import type { Exercise } from '../../core/exercises';
import type { Competency, Example, Lemma } from '../../core/model';
import { ExerciseCard } from './ExerciseCard';
import type { Phase } from './ExerciseCard';

const lemma = (id: string, simplified: string, pinyin: string): Lemma => ({
  id,
  simplified,
  pinyin,
  pinyinNumeric: '',
  pinyinPlain: '',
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

const target = lemma('t', '喜欢', 'xǐhuan');
const pool = [
  target,
  lemma('a', '书', 'shū'),
  lemma('b', '水', 'shuǐ'),
  lemma('c', '山', 'shān'),
];
const example: Example = {
  id: 'e',
  lemmaIds: ['t'],
  chinese: '我喜欢你',
  pinyin: 'wǒ-pinyin-frase',
  translationIt: 'Mi piaci',
  createdAt: '',
};

function make(competency: Competency): Exercise {
  return buildExercise({
    competency,
    lemma: target,
    pool,
    examples: [example],
    rng: seededRandom(3),
  });
}

function show(exercise: Exercise, phase: Phase) {
  return render(
    <PreferencesProvider>
      <ExerciseCard
        exercise={exercise}
        phase={phase}
        onReveal={() => {}}
        onChoose={() => {}}
      />
    </PreferencesProvider>,
  );
}

/** Testo del pinyin mostrato: ogni sillaba è in uno span con il suo tono. */
const pinyinOnScreen = () =>
  [...document.querySelectorAll('.pinyin')].map((e) => e.textContent ?? '').join('|');

describe('pinyin nella scheda', () => {
  it.each(['recognition', 'recall', 'listening', 'cloze'] as Competency[])(
    '%s: nascosto nella domanda, visibile dopo la risposta',
    (competency) => {
      const ex = make(competency);
      const { unmount } = show(ex, { kind: 'question' });
      expect(pinyinOnScreen()).not.toContain('xǐhuan');
      expect(pinyinOnScreen()).not.toContain('wǒ-pinyin-frase');
      unmount();
      show(ex, { kind: 'revealed' });
      const expected = competency === 'cloze' ? 'wǒ-pinyin-frase' : 'xǐhuan';
      expect(pinyinOnScreen()).toContain(expected);
    },
  );

  it('con il pulsante «nascondi pinyin» il pinyin resta nascosto anche dopo la risposta', () => {
    localStorage.setItem('hanzi.pinyin', 'hidden');
    show(make('recognition'), { kind: 'revealed' });
    expect(pinyinOnScreen()).not.toContain('xǐhuan');
  });

  it('modalità pinyin: le opzioni sono pinyin e il caratteri sono la domanda', () => {
    const ex = make('pinyin');
    show(ex, { kind: 'question' });
    const list = screen.getByRole('list', { name: 'Opzioni di risposta' });
    expect(within(list).getAllByRole('button')).toHaveLength(4);
    expect(within(list).getByText('xǐhuan')).toBeTruthy();
    expect(screen.getByText('喜欢')).toBeTruthy();
  });

  it('frase con lacuna: la parola non compare finché non si risponde', () => {
    const ex = make('cloze');
    const { container, unmount } = show(ex, { kind: 'question' });
    expect(container.querySelector('.exercise__sentence')?.textContent).toBe(
      '我＿＿＿你',
    );
    unmount();
    const after = show(ex, { kind: 'chosen', optionId: 't', correct: true });
    expect(after.container.querySelector('.exercise__sentence')?.textContent).toBe(
      '我喜欢你',
    );
  });

  it('dopo la scelta segna giusta e sbagliata con testo accessibile, non solo con il colore', () => {
    const ex = make('recall');
    const wrong = ex.options.find((o) => !o.correct)!;
    show(ex, { kind: 'chosen', optionId: wrong.lemmaId, correct: false });
    expect(screen.getByText('(risposta giusta)')).toBeTruthy();
    expect(screen.getByText('(risposta sbagliata)')).toBeTruthy();
    for (const b of within(screen.getByRole('list')).getAllByRole('button')) {
      expect((b as HTMLButtonElement).disabled).toBe(true);
    }
  });
});

describe('fronte e retro (PR M)', () => {
  it('riconoscimento: il fronte ha solo il carattere, il retro pinyin, significato ed esempio', () => {
    const ex = make('recognition');
    const { unmount } = show(ex, { kind: 'question' });
    expect(screen.getByText('喜欢')).toBeTruthy();
    expect(screen.queryByText('senso-t')).toBeNull();
    expect(pinyinOnScreen()).not.toContain('xǐhuan');
    unmount();
    show(ex, { kind: 'revealed' });
    expect(screen.getByText('senso-t')).toBeTruthy();
    expect(pinyinOnScreen()).toContain('xǐhuan');
  });

  it('senza audio il fronte non mostra testo: solo l’emoji della voce del dispositivo, se disponibile', () => {
    show(make('recognition'), { kind: 'question' });
    expect(screen.queryByText('Questo lemma non ha audio.')).toBeNull();
  });
});
