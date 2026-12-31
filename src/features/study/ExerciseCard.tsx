import { playUiSound } from '../../core/uiSounds';
// Scheda di un esercizio: domanda, opzioni, risposta rivelata e spiegazione, per ciascuna delle modalità.
import { meaningText } from '../../core/lemmaText';
import { Check, X } from 'lucide-react';
import { AudioPlayer } from '../../app/AudioPlayer';
import { DictationCard } from './DictationCard';
import type { ListeningOutcome } from '../../core/listening';
import type { MediaAsset } from '../../core/model';
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import { TappableZh } from '../../app/TappableZh';
import { SyntheticPlayer } from '../../app/SyntheticPlayer';
import { SyntheticVoiceButton } from '../../app/SyntheticVoiceButton';
import type { Exercise, ExerciseOption } from '../../core/exercises';
import type { WritingOutcome } from '../../core/handwriting';
import type { Example, Lemma } from '../../core/model';
import { WritingArea } from './WritingArea';
import { ProductionCard } from './ProductionCard';
import type { ProductionOutcome, ProductionVerdict } from '../../core/production';

/** Fase dell'esercizio: domanda, risposta rivelata (voto libero), scelta fatta (giusta o sbagliata). */
export type Phase =
  | { kind: 'question' }
  /** Carta girata: `front` true = di nuovo il fronte (si può girare avanti e indietro senza cambiare il voto). */
  | { kind: 'revealed'; front?: boolean }
  | { kind: 'chosen'; optionId: string; correct: boolean }
  | { kind: 'written'; outcome: WritingOutcome }
  /** Dettato (fase 7b): esito della verifica. */
  | { kind: 'dictated'; outcome: ListeningOutcome }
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
  /** Audio importato della parola (per riascoltarla dopo la risposta); null = il lemma non ha audio. */
  wordAudio?: MediaAsset | null;
  /** Ascolto: ogni riproduzione, con la velocità. */
  onPlayed?: (rate: number) => void;
  /** Ascolto e dettato: velocità e ascolti fatti. */
  playback?: () => { rate: number; plays: number };
  onDictated?: (outcome: ListeningOutcome) => void;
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
  /** Riproduzione automatica della parola (Impostazioni, Audio): `front`, `back` o spenta. */
  autoPlay?: string;
}

const NO_CHARS: readonly string[] = [];
const NO_PINYIN: ReadonlyMap<string, string> = new Map();
const NO_LEMMAS: readonly Lemma[] = [];

const meaning = (l: Lemma) => meaningText(l);

/** Caratteri, pinyin e significato della risposta (il pinyin segue il pulsante globale). */
/**
 * Retro della carta: solo ciò che sul fronte non c'è. `hanzi` e `pinyin` decidono cosa mostrare.
 * Riconoscimento: pinyin e significato. Pinyin: il pinyin giusto. Recupero: carattere e frase d'esempio.
 */
function AnswerBlock({
  lemma,
  face,
  example,
}: {
  lemma: Lemma;
  face: 'reading' | 'pinyin' | 'recall';
  example?: Example | null;
}) {
  if (face === 'pinyin') {
    return (
      <div className="exercise__answer">
        <Pinyin text={lemma.pinyin} className="exercise__pinyin exercise__pinyin--big" />
      </div>
    );
  }
  if (face === 'recall') {
    return (
      <div className="exercise__answer">
        <div className="exercise__hanzi hanzi" lang="zh-Hans">
          {lemma.simplified}
        </div>
        <Pinyin text={lemma.pinyin} className="exercise__pinyin" />
        {example && (
          <p className="exercise__example hanzi" lang="zh-Hans">
            <TappableZh
              text={example.chinese}
              translation={example.translationIt}
              highlight={lemma.simplified}
            />
            <span className="exercise__example-tr">{example.translationIt}</span>
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="exercise__answer">
      <Pinyin text={lemma.pinyin} className="exercise__pinyin exercise__pinyin--big" />
      <p className="exercise__meaning exercise__meaning--big">{meaning(lemma)}</p>
    </div>
  );
}

/**
 * Sul fronte, sotto il carattere: l'audio della parola se c'è. Altrimenti l'emoji 🔊 per la voce del
 * dispositivo, dichiarata come tale nel nome accessibile (mai presentata come registrazione).
 */
function FrontAudio({
  audio,
  text,
  pinyin,
  autoPlay = false,
}: {
  audio: MediaAsset | null;
  text: string;
  pinyin: string;
  autoPlay?: boolean;
}) {
  if (audio) {
    return (
      <div className="exercise__speaker">
        <AudioPlayer
          key={audio.id}
          blob={audio.blob}
          label={audio.name}
          autoPlay={autoPlay}
        />
      </div>
    );
  }
  return (
    <div className="exercise__speaker">
      <SyntheticVoiceButton
        text={text}
        pinyin={pinyin}
        variant="icon"
        autoPlay={autoPlay}
      />
    </div>
  );
}

export function ExerciseCard({
  exercise,
  phase,
  onReveal,
  onChoose,
  wordAudio = null,
  onPlayed,
  playback = () => ({ rate: 1, plays: 0 }),
  onDictated,
  onWritten,
  writingPool = NO_CHARS,
  pinyinOf = NO_PINYIN,
  archive = NO_LEMMAS,
  onProduced,
  onContest,
  onAdmitWrong,
  busy = false,
  autoPlay = 'off',
}: Props) {
  const { t } = useTranslation();
  const { competency, lemma, kind, options, cloze } = exercise;
  const showFront = phase.kind === 'revealed' && phase.front === true;
  const answered = phase.kind !== 'question' && !showFront;
  // «Sul fronte» dove il fronte non può parlare senza dire la risposta: allora si sente sul retro.
  const speakBack =
    autoPlay === 'back' || (autoPlay === 'front' && competency !== 'recognition');

  return (
    <div className="exercise" data-competency={competency} data-lemma={lemma.id}>
      <p className="exercise__chip">
        <span className="session__pill">{t(`study.competency.${competency}`)}</span>
        <span className="exercise__prompt">{t(`study.prompt.${competency}`)}</span>
      </p>

      {/* Domanda */}
      {competency === 'recognition' && !answered && (
        <>
          <div className="exercise__entry">
            <div className="exercise__hanzi hanzi" lang="zh-Hans">
              {lemma.simplified}
            </div>
            <EntryMeta level={lemma.hskLevel} />
          </div>
          <FrontAudio
            key={lemma.id}
            audio={wordAudio}
            text={lemma.simplified}
            pinyin={lemma.pinyin}
            autoPlay={autoPlay === 'front' && phase.kind === 'question'}
          />
        </>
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
      {(competency === 'recall' || competency === 'writing') && !answered && (
        <>
          <p className="exercise__meaning exercise__meaning--big">{meaning(lemma)}</p>
          {lemma.partOfSpeech && (
            <p className="muted">{t(`pos.${lemma.partOfSpeech}`)}</p>
          )}
        </>
      )}
      {competency === 'listening' &&
        (exercise.listening ? (
          <div data-listening={exercise.listening.kind}>
            {exercise.listening.asset ? (
              <AudioPlayer
                key={exercise.listening.asset.id}
                blob={exercise.listening.asset.blob}
                label={exercise.listening.asset.name}
                autoPlay
                onPlayed={onPlayed}
              />
            ) : (
              <SyntheticPlayer
                key={lemma.id}
                text={exercise.listening.target.chinese}
                pinyin={exercise.listening.target.pinyin}
                autoPlay
                onPlayed={onPlayed}
              />
            )}
            {exercise.listening.kind === 'dictation' && (
              <DictationCard
                key={lemma.id}
                exercise={exercise.listening}
                playback={playback}
                onDone={(o) => onDictated?.(o)}
              />
            )}
          </div>
        ) : (
          <p role="status">{t('listening.noAudio')}</p>
        ))}
      {competency === 'pinyin' && (
        <>
          <div className="exercise__entry">
            <div className="exercise__hanzi hanzi" lang="zh-Hans">
              {lemma.simplified}
            </div>
            <EntryMeta level={lemma.hskLevel} />
          </div>
          {!answered && (
            <FrontAudio audio={wordAudio} text={lemma.simplified} pinyin={lemma.pinyin} />
          )}
        </>
      )}
      {competency === 'cloze' && cloze && (
        <div className="exercise__sentence hanzi" lang="zh-Hans">
          {cloze.segments.map((part, i) => (
            <span key={i}>
              <TappableZh text={part} translation={cloze.example.translationIt} />
              {i < cloze.segments.length - 1 &&
                (answered ? (
                  <mark className="exercise__filled">
                    <TappableZh
                      text={lemma.simplified}
                      translation={cloze.example.translationIt}
                    />
                  </mark>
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
        <WritingArea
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
                  onClick={() => {
                    playUiSound(o.correct ? 'correct' : 'wrong');
                    onChoose(o);
                  }}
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

      {!answered &&
        competency !== 'writing' &&
        competency !== 'production' &&
        exercise.listening?.kind !== 'dictation' && (
          <>
            {/* Un tocco sulla carta la gira: niente pulsante visibile. Resta un pulsante solo per i lettori di schermo. */}
            <p className="exercise__hint muted small" aria-hidden="true">
              {t('study.flipHint')}
            </p>
            <button
              type="button"
              className="sr-only"
              onClick={onReveal}
              aria-keyshortcuts="Space Enter"
            >
              {t('study.reveal')}
            </button>
          </>
        )}

      {/* Risposta: il retro mostra solo ciò che non è sul fronte. */}
      {answered && (
        <div className="exercise__back" role="group" aria-label={t('study.answer')}>
          {competency === 'recognition' && <AnswerBlock lemma={lemma} face="reading" />}
          {competency === 'pinyin' && <AnswerBlock lemma={lemma} face="pinyin" />}
          {competency === 'recall' && (
            <AnswerBlock lemma={lemma} face="recall" example={cloze?.example ?? null} />
          )}
          {competency === 'writing' && (
            <div className="exercise__answer">
              <div className="exercise__hanzi hanzi" lang="zh-Hans">
                {lemma.simplified}
              </div>
              <Pinyin text={lemma.pinyin} className="exercise__pinyin" />
            </div>
          )}
          {competency === 'listening' && exercise.listening?.kind !== 'dictation' && (
            <Pinyin text={lemma.pinyin} className="exercise__pinyin" />
          )}
          {competency === 'listening' && exercise.listening?.kind === 'dictation' && (
            <div className="exercise__answer">
              <div className="exercise__hanzi hanzi" lang="zh-Hans">
                {exercise.listening.target.chinese}
              </div>
              <Pinyin
                text={exercise.listening.target.pinyin}
                className="exercise__pinyin"
              />
            </div>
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
            <AnswerBlock lemma={lemma} face="reading" />
          )}
          {competency !== 'listening' &&
            competency !== 'production' &&
            (wordAudio ? (
              <AudioPlayer
                key={wordAudio.id}
                blob={wordAudio.blob}
                label={wordAudio.name}
                autoPlay={speakBack}
              />
            ) : (
              <FrontAudio
                audio={null}
                text={lemma.simplified}
                pinyin={lemma.pinyin}
                autoPlay={speakBack}
              />
            ))}
        </div>
      )}
    </div>
  );
}

/** Colonna laterale della voce (impaginazione da dizionario): livello HSK, se c'è. */
function EntryMeta({ level }: { level: number | null | undefined }) {
  if (!level) return null;
  return (
    <p className="exercise__meta">
      <span>HSK</span>
      <b>{level}</b>
    </p>
  );
}
