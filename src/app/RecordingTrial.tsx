// Registrazioni distribuite con l'app: quante sono, alcune da provare con un tocco, autori e licenze.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import { NO_RECORDINGS } from '../core/recordings';
import type { RecordingIndex } from '../core/recordings';
import { loadRecordings, speakWord, stopWord } from './wordRecordings';

const SHOWN = 20;

export function RecordingTrial() {
  const { t } = useTranslation();
  const [index, setIndex] = useState<RecordingIndex>(NO_RECORDINGS);
  const words = [...index.person].filter((w) => !index.readings.has(w)).slice(0, SHOWN);
  const [problem, setProblem] = useState<'blocked' | 'failed' | null>(null);
  useEffect(() => {
    let alive = true;
    void loadRecordings().then((all) => {
      if (alive) setIndex(all);
    });
    return () => {
      alive = false;
      stopWord();
    };
  }, []);
  if (!words.length) return null;
  return (
    <div className="voice-check" data-testid="recording-trial">
      <p>
        <strong>{t('voice.trial.title')}</strong>{' '}
        {t('voice.trial.text', {
          person: index.person.size,
          generated: index.generated.size,
        })}
      </p>
      <div className="recording-trial__words">
        {words.map((w) => (
          <button
            key={w}
            type="button"
            className="button button--secondary"
            lang="zh-Hans"
            onClick={() => {
              setProblem(null);
              speakWord(w, { onProblem: setProblem });
            }}
          >
            <Volume2 aria-hidden="true" size={16} /> {w}
          </button>
        ))}
      </div>
      {problem && <p role="status">{t(`voice.${problem}`)}</p>}
      <p className="muted small">{t('voice.trial.credit')}</p>
    </div>
  );
}
