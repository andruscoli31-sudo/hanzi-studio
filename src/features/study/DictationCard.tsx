// Dettato (fase 7b): si ascolta una parola o una frase e si scrive il pinyin o i caratteri, con verifica e tipo di errore.
import { TappableZh } from '../../app/TappableZh';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { checkDictation } from '../../core/listening';
import type { DictationVerdict, ListeningOutcome } from '../../core/listening';
import type { ListeningExercise } from '../../core/exercises';

interface Props {
  exercise: ListeningExercise;
  /** Velocità e ascolti fatti finora (li tiene chi ospita il lettore). */
  playback: () => { rate: number; plays: number };
  onDone: (outcome: ListeningOutcome) => void;
}

export function DictationCard({ exercise, playback, onDone }: Props) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<DictationVerdict | null>(null);

  const submit = (text: string) => {
    if (verdict) return;
    const v = checkDictation(text, exercise.target);
    setVerdict(v);
    const { rate, plays } = playback();
    onDone({
      kind: 'dictation',
      target: exercise.sentence ? 'sentence' : 'word',
      answer: text.trim(),
      correct: v.correct,
      ...(v.correct ? {} : { errorKind: v.errorKind }),
      rate,
      plays,
    });
  };

  return (
    <div className="dictation">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(answer);
        }}
      >
        <label className="field__label" htmlFor="dictation-answer">
          {exercise.sentence
            ? t('listening.dictation.sentence')
            : t('listening.dictation.word')}
        </label>
        <input
          id="dictation-answer"
          className="input"
          value={answer}
          disabled={!!verdict}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => setAnswer(e.target.value)}
        />
        <p className="field__hint">{t('listening.dictation.hint')}</p>
        {!verdict && (
          <div className="toolbar">
            <button type="submit" className="button">
              {t('listening.dictation.check')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => submit('')}
            >
              {t('production.dontKnow')}
            </button>
          </div>
        )}
      </form>
      {verdict && (
        <div
          className="dictation__result"
          role="status"
          data-testid="dictation-result"
          data-correct={verdict.correct ? 'true' : 'false'}
          data-error={verdict.correct ? 'none' : verdict.errorKind}
        >
          {verdict.correct ? (
            <strong>{t('production.correct')}</strong>
          ) : (
            <p>
              <strong>{t('production.wrong')}</strong>{' '}
              {t(`listening.errorKind.${verdict.errorKind}`)}
            </p>
          )}
          <p className="hanzi" lang="zh-Hans">
            {exercise.sentence ? (
              <TappableZh
                text={exercise.target.chinese}
                translation={exercise.example?.translationIt}
              />
            ) : (
              exercise.target.chinese
            )}
          </p>
          <p className="pinyin">{exercise.target.pinyin}</p>
        </div>
      )}
    </div>
  );
}
