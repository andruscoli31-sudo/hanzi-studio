// Un'attività con i suoi salvataggi: passo, risposte, punto esatto, parole e voce. Si usa nella pagina e nella sessione.
import { Loading } from '../../app/Quiet';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { usePreferences } from '../../app/PreferencesProvider';
import { recordingOf, speakWord } from '../../app/wordRecordings';
import { speakSynthetic, stopSpeaking, useVoiceStatus } from '../../app/speech';
import { emptyProgress } from '../../core/activities';
import type { ActivityProgress } from '../../core/activities';
import { errorMessage } from '../../core/errorMessage';
import { PLAYBACK_RATE } from '../../core/listening';
import { ActivityPlayer } from './ActivityPlayer';
import type { OpenWord } from './ActivityPlayer';
import { WordSheet } from './WordSheet';
import type { WordInfo } from './WordSheet';
import { useActivityWords } from './useActivityWords';
import { readPlace, savePlace } from './place';

export function ActivityRunner({
  id,
  onLater,
  closing,
}: {
  id: string;
  /** Dopo «Più tardi oggi»; assente se l'attività non è tra quelle di oggi. */
  onLater?: () => void;
  closing: (progress: ActivityProgress) => ReactNode;
}) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { showPinyin } = usePreferences();
  const { data: row } = useRepoQuery((r) => r.getActivity(id), [id]);
  const { data: rate } = useRepoQuery((r) => r.getSetting<number>('audio.rate'), []);
  const voice = useVoiceStatus();
  const words = useActivityWords(row?.activity);
  const [error, setError] = useState('');
  // Ultimo stato scritto: si mostra subito, senza aspettare la rilettura.
  const [own, setOwn] = useState<ActivityProgress | null>(null);
  const [place] = useState(() => readPlace(id));
  useEffect(() => stopSpeaking, []);

  if (row === undefined || !words.ready) return <Loading />;
  if (row === null) return <p role="alert">{t('activities.notFound')}</p>;
  const { activity } = row;
  const progress = own ?? row.progress ?? emptyProgress(id, activity.importedAt);

  const save = async (work: Promise<ActivityProgress>) => {
    try {
      setError('');
      const next = await work;
      setOwn(next);
      if (next.completedAt) savePlace(id, null);
    } catch (e) {
      setError(t('study.errorSave', { message: errorMessage(e) }));
    }
  };

  return (
    <>
      {error && (
        <p role="alert" className="field__error">
          {error}
        </p>
      )}
      <ActivityPlayer
        activity={activity}
        progress={progress}
        tools={words.tools}
        pinyinDefault={showPinyin}
        place={place}
        onPlace={(p) => savePlace(id, p)}
        speak={
          voice === 'ready'
            ? (text) => void speakSynthetic(text, { rate: rate ?? PLAYBACK_RATE.default })
            : undefined
        }
        onStep={(step, ms) => {
          stopSpeaking();
          void save(repo.setActivityStep(id, step, ms));
        }}
        onAnswer={(a) => void save(repo.answerActivity(id, a))}
        onSelfGrade={(q, g) => void save(repo.gradeActivityReason(id, q, g))}
        onLater={
          onLater &&
          (() => {
            stopSpeaking();
            void repo.postponeActivity(id).then(onLater);
          })
        }
        closing={closing(progress)}
        wordSheet={(word, close) => (
          <LiveWordSheet
            key={`${word.lineIndex}|${word.token.start}`}
            word={word}
            words={words}
            onSpeak={
              voice === 'ready' || recordingOf(word.token.text)
                ? () => speakWord(word.token.text, { rate: rate ?? 1 })
                : undefined
            }
            onClose={close}
          />
        )}
      />
    </>
  );
}

/** Scheda che si completa con il catalogo se né l'archivio né il testo danno un significato. */
function LiveWordSheet({
  word,
  words,
  onSpeak,
  onClose,
}: {
  word: OpenWord;
  words: ReturnType<typeof useActivityWords>;
  onSpeak?: () => void;
  onClose: () => void;
}) {
  const [found, setFound] = useState<Partial<WordInfo> | null>(null);
  const base = words.info(word);
  const asked = useRef(false);
  const { lookUp } = words;
  const missing = !base.meaning;
  useEffect(() => {
    if (!missing || asked.current) return;
    asked.current = true;
    void lookUp(word.token.text).then((l) => {
      if (l?.meaningsIt?.length)
        setFound({
          meaning: l.meaningsIt.join('; '),
          origin: 'catalog',
          hskLevel: l.level,
          ...(base.pinyin ? {} : { pinyin: l.pinyin }),
        });
    });
  }, [missing, lookUp, word.token.text, base.pinyin]);
  const info: WordInfo = { ...base, ...(missing ? found : {}) };
  return (
    <WordSheet
      word={info}
      sentence={word.line.it}
      onAdd={() => words.addDraft(info)}
      onSpeak={onSpeak}
      onClose={onClose}
    />
  );
}
