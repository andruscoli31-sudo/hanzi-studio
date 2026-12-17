// Scheda di un esercizio: domanda, opzioni, risposta rivelata e spiegazione, per ciascuna delle sei modalità.
import { Check, Volume2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import type { Exercise, ExerciseOption } from '../../core/exercises';
import type { WritingOutcome } from '../../core/handwriting';
import type { Lemma } from '../../core/model';
import { WritingPad } from './WritingPad';
import { ProductionCard } from './ProductionCard';
import type { ProductionOutcome, ProductionVerdict } from '../../core/production';

/** Fase dell'esercizio: domanda, risposta rivelata (voto libero), scelta fatta (giusta o sbagliata). */
export type Phase =
  | { kind: 'question' }
  | { kind: 'revealed' }
  | { kind: 'chosen'; optionId: string; correct: boolean }
  | { kind: 'written'; outcome: WritingOutcome }
  | {
      kind: 'produced';
      outcome: ProductionOutcome;
      verdict: ProductionVerdict;
      /** «Da verificare»: lo studente ha contestato (è giusta) o ammesso l'errore. */
      settled: 'contested' | 'admitted' | null;
    };

interface Props {
  exercise: Exercise;
  phase: Phase;
  onReveal: () => void;
  onChoose: (option: ExerciseOption) => void;
  onPlay: () => void;
  audioProblem: boolean;
  /** Scrittura a mano: esito dell'area di scrittura. */
  onWritten?: (outcome: WritingOutcome) => void;
  /** Caratteri dell'archivio tra cui cercare i candidati della scrittura. */
  writingPool?: readonly string[];
  pinyinOf?: ReadonlyMap<string, string>;
  /** Produzione scritta: lemmi dell'archivio, esito e scelte sull'esito «da verificare». */
  archive?: readonly Lemma[];
  onProduced?: (outcome: ProductionOutcome, verdict: ProductionVerdict) => void;
  onContest?: () => void;
  onAdmitWrong?: () => void;
  busy?: boolean;
}

const NO_CHARS: readonly string[] = [];
const NO_PINYIN: ReadonlyMap<string, string> = new Map();
const NO_LEMMAS: readonly Lemma[] = [];

const meaning = (l: Lemma) => l.meaningsIt.join('; ');

/** Caratteri, pinyin e significato della risposta (il pinyin segue il pulsante globale). */
function AnswerBlock({ lemma, pinyinAlways }: { lemma: Lemma; pinyinAlways: boolean }) {
  return (
    <div className="exercise__answer">
      <div className="exercise__hanzi hanzi" lang="zh-Hans">
        {lemma.simplified}
      </div>
      {pinyinAlways ? (
        <div className="pinyin exercise__pinyin">{lemma.pinyin}</div>
      ) : (
        <Pinyin text={lemma.pinyin} className="exercise__pinyin" />
      )}
      <p className="exercise__meaning">{meaning(lemma)}</p>
    </div>
  );
}

export function ExerciseCard({
  exercise,
  phase,
  onReveal,
  onChoose,
  onPlay,
  audioProblem,
  onWritten,
  writingPool = NO_CHARS,
  pinyinOf = NO_PINYIN,
  archive = NO_LEMMAS,
  onProduced,
  onContest,
  onAdmitWrong,
  busy = false,
}: Props) {
  const { t } = useTranslation();
  const { competency, lemma, kind, options, cloze } = exercise;
  const answered = phase.kind !== 'question';

  return (
    <div className="exercise" data-competency={competency} data-lemma={lemma.id}>
      <p className="exercise__chip">
        {t(`study.competency.${competency}`)}{' '}
        <span className="muted">· {t(`study.competencyHint.${competency}`)}</span>
      </p>
      <p className="exercise__prompt">{t(`study.prompt.${competency}`)}</p>

      {/* Domanda */}
      {competency === 'recognition' && (
        <div className="exercise__hanzi hanzi" lang="zh-Hans">
          {lemma.simplified}
        </div>
      )}
      {competency === 'production' && exercise.production && (
        <ProductionCard
          key={lemma.id}
          exercise={exercise.production}
          archive={archive}
          onEvaluated={(o, v) => onProduced?.(o, v)}
          onContest={() => onContest?.()}
          onAdmitWrong={() => onAdmitWrong?.()}
          settled={phase.kind === 'produced' ? phase.settled : null}
          busy={busy}
        />
      )}
      {(competency === 'recall' || competency === 'writing') && (
        <>
          <p className="exercise__meaning exercise__meaning--big">{meaning(lemma)}</p>
          {lemma.partOfSpeech && (
            <p className="muted">{t(`pos.${lemma.partOfSpeech}`)}</p>
          )}
        </>
      )}
      {competency === 'listening' && (
        <div>
          <button type="button" className="button exercise__play" onClick={onPlay}>
            <Volume2 aria-hidden="true" /> {t('study.play')}
          </button>
          {audioProblem && (
            <p className="muted" role="status">
              {t('study.audioUnavailable')}
            </p>
          )}
        </div>
      )}
      {competency === 'pinyin' && (
        <div className="exercise__hanzi hanzi" lang="zh-Hans">
          {lemma.simplified}
        </div>
      )}
      {competency === 'cloze' && cloze && (
        <div className="exercise__sentence hanzi" lang="zh-Hans">
          {cloze.segments.map((part, i) => (
            <span key={i}>
              {part}
              {i < cloze.segments.length - 1 &&
                (answered ? (
                  <mark className="exercise__filled">{lemma.simplified}</mark>
                ) : (
                  <span className="exercise__blank" aria-label={t('study.blank')}>
                    ＿＿＿
                  </span>
                ))}
            </span>
          ))}
        </div>
      )}
      {competency === 'cloze' && cloze && (
        <p className="exercise__translation">{cloze.example.translationIt}</p>
      )}

      {competency === 'writing' && (
        <WritingPad
          key={lemma.id}
          word={lemma.simplified}
          wordPinyin={lemma.pinyin}
          poolChars={writingPool}
          pinyinOf={pinyinOf}
          onDone={(o) => onWritten?.(o)}
        />
      )}

      {/* Opzioni */}
      {kind === 'choice' && (
        <ul className="exercise__options" aria-label={t('study.options')}>
          {options.map((o, i) => {
            const chosen = phase.kind === 'chosen' && phase.optionId === o.lemmaId;
            const state =
              phase.kind === 'chosen'
                ? o.correct
                  ? 'correct'
                  : chosen
                    ? 'wrong'
                    : 'idle'
                : 'idle';
            return (
              <li key={o.lemmaId}>
                <button
                  type="button"
                  className={`exercise__option exercise__option--${state}${
                    competency === 'pinyin' ? ' exercise__option--pinyin' : ' hanzi'
                  }`}
                  lang={competency === 'pinyin' ? undefined : 'zh-Hans'}
                  disabled={answered}
                  aria-keyshortcuts={String(i + 1)}
                  onClick={() => onChoose(o)}
                >
                  <span className="exercise__key" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span>{o.label}</span>
                  {state === 'correct' && (
                    <>
                      <Check aria-hidden="true" />
                      <span className="sr-only">{t('study.optionCorrect')}</span>
                    </>
                  )}
                  {state === 'wrong' && (
                    <>
                      <X aria-hidden="true" />
                      <span className="sr-only">{t('study.optionWrong')}</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!answered && competency !== 'writing' && competency !== 'production' && (
        <button
          type="button"
          className="button button--secondary exercise__reveal"
          onClick={onReveal}
          aria-keyshortcuts="Space"
        >
          {t('study.reveal')}
        </button>
      )}

      {/* Risposta */}
      {answered && (
        <div className="exercise__back" role="group" aria-label={t('study.answer')}>
          {competency !== 'cloze' &&
            competency !== 'writing' &&
            competency !== 'production' && (
              <AnswerBlock lemma={lemma} pinyinAlways={competency === 'pinyin'} />
            )}
          {competency === 'cloze' && cloze && (
            <>
              <Pinyin text={cloze.example.pinyin} className="exercise__pinyin" />
              <p className="exercise__meaning">
                <strong className="hanzi" lang="zh-Hans">
                  {lemma.simplified}
                </strong>{' '}
                <Pinyin text={lemma.pinyin} /> — {meaning(lemma)}
              </p>
            </>
          )}
          {competency === 'cloze' && !cloze && (
            <AnswerBlock lemma={lemma} pinyinAlways={false} />
          )}
          <button type="button" className="button button--secondary" onClick={onPlay}>
            <Volume2 aria-hidden="true" /> {t('study.replay')}
          </button>
        </div>
      )}
    </div>
  );
}
