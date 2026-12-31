// Produzione scritta: domanda (traduzione, completamento, dal significato), risposta digitata, valutazione e contestazione.
import { meaningText } from '../../core/lemmaText';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TappableZh } from '../../app/TappableZh';
import { Pinyin } from '../../app/Pinyin';
import { evaluateProduction } from '../../core/production';
import type {
  ProductionExercise,
  ProductionOutcome,
  ProductionVerdict,
} from '../../core/production';
import type { Lemma } from '../../core/model';

interface Props {
  exercise: ProductionExercise;
  /** Lemmi dell'archivio: servono a riconoscere un'altra parola scritta al posto di quella attesa. */
  archive: readonly Lemma[];
  /** Chiamato una volta, quando la risposta è valutata. */
  onEvaluated: (outcome: ProductionOutcome, verdict: ProductionVerdict) => void;
  /** Esito «da verificare»: lo studente contesta (è giusta) o ammette l'errore. */
  onContest: () => void;
  onAdmitWrong: () => void;
  /** Esito già deciso dal runner (dopo una contestazione o un'ammissione): nasconde i pulsanti. */
  settled: 'contested' | 'admitted' | null;
  busy: boolean;
}

const meaning = (l: Lemma) => meaningText(l);

/** Spiegazione dell'errore, con la distinzione tra significato, carattere e pinyin. */
function Explanation({
  v,
  lemma,
}: {
  v: Extract<ProductionVerdict, { verdict: 'wrong' }>;
  lemma: Lemma;
}) {
  const { t } = useTranslation();
  return (
    <p
      className="production__why"
      data-testid="production-why"
      data-error={v.errorKind ?? 'none'}
    >
      {v.errorKind && <strong>{t(`production.errorKind.${v.errorKind}`)}: </strong>}
      {t(`production.reason.${v.reason}`, {
        written: v.other?.written ?? '',
        expected: v.other?.expected ?? '',
        word: lemma.simplified,
      })}
    </p>
  );
}

export function ProductionCard({
  exercise,
  archive,
  onEvaluated,
  onContest,
  onAdmitWrong,
  settled,
  busy,
}: Props) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<ProductionVerdict | null>(null);
  const { kind, lemma, example, segments } = exercise;
  const answered = verdict !== null;

  const submit = (text: string) => {
    if (answered) return;
    const v = evaluateProduction(text, exercise, archive);
    setVerdict(v);
    onEvaluated(
      {
        kind,
        answer: text.trim(),
        verdict: v.verdict,
        ...(v.verdict === 'wrong' ? { errorKind: v.errorKind, reason: v.reason } : {}),
      },
      v,
    );
  };

  /** Risposta attesa, con pinyin (che segue il pulsante globale) e significato. */
  const expected =
    kind === 'translate' && example ? (
      <div className="production__expected">
        <p className="hanzi production__sentence" lang="zh-Hans">
          <TappableZh
            text={example.chinese}
            translation={example.translationIt}
            highlight={lemma.simplified}
          />
        </p>
        <Pinyin text={example.pinyin} className="exercise__pinyin" />
        <p className="muted small">
          <span className="hanzi" lang="zh-Hans">
            {lemma.simplified}
          </span>{' '}
          <Pinyin text={lemma.pinyin} /> — {meaning(lemma)}
        </p>
      </div>
    ) : (
      <div className="production__expected">
        <p className="exercise__hanzi hanzi" lang="zh-Hans">
          {lemma.simplified}
        </p>
        <Pinyin text={lemma.pinyin} className="exercise__pinyin" />
        <p className="exercise__meaning">{meaning(lemma)}</p>
        {example && kind === 'complete' && (
          <>
            <p className="hanzi" lang="zh-Hans">
              <TappableZh
                text={example.chinese}
                translation={example.translationIt}
                highlight={lemma.simplified}
              />
            </p>
            <Pinyin text={example.pinyin} />
          </>
        )}
      </div>
    );

  return (
    <div className="production" data-kind={kind} data-testid="production">
      <p className="exercise__prompt">{t(`production.prompt.${kind}`)}</p>

      {/* Domanda: nessun pinyin né carattere della risposta. */}
      {kind === 'fromMeaning' && (
        <>
          <p className="exercise__meaning exercise__meaning--big">{meaning(lemma)}</p>
          {lemma.partOfSpeech && (
            <p className="muted">{t(`pos.${lemma.partOfSpeech}`)}</p>
          )}
        </>
      )}
      {kind === 'complete' && segments && example && (
        <>
          <div className="exercise__sentence hanzi" lang="zh-Hans">
            {segments.map((part, i) => (
              <span key={i}>
                <TappableZh text={part} translation={example.translationIt} />
                {i < segments.length - 1 && (
                  <span className="exercise__blank" aria-label={t('study.blank')}>
                    ＿＿＿
                  </span>
                )}
              </span>
            ))}
          </div>
          <p className="exercise__translation">{example.translationIt}</p>
        </>
      )}
      {kind === 'translate' && (
        <p className="exercise__meaning exercise__meaning--big">
          {example ? example.translationIt : meaning(lemma)}
        </p>
      )}

      <form
        className="production__form"
        onSubmit={(e) => {
          e.preventDefault();
          submit(answer);
        }}
      >
        <label className="field__label" htmlFor="production-answer">
          {t('production.answerLabel')}
        </label>
        <input
          id="production-answer"
          className="input hanzi"
          lang="zh-Hans"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={answer}
          readOnly={answered}
          onChange={(e) => setAnswer(e.target.value)}
        />
        {!answered && (
          <div className="toolbar">
            <button type="submit" className="button" disabled={!answer.trim()}>
              {t('production.check')}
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
          className="production__result"
          role="group"
          aria-label={t('study.answer')}
          data-testid="production-result"
          data-verdict={verdict.verdict}
        >
          {verdict.verdict === 'correct' && (
            <p>
              <strong>{t('production.correct')}</strong>
            </p>
          )}
          {verdict.verdict === 'wrong' && (
            <>
              <p>
                <strong>{t('production.wrong')}</strong>
              </p>
              <Explanation v={verdict} lemma={lemma} />
            </>
          )}
          {verdict.verdict === 'unverified' && (
            <>
              <p>
                <strong>{t('production.unverified')}</strong>{' '}
                {t('production.unverifiedHint')}
              </p>
              {settled === null && (
                <div className="toolbar">
                  <button
                    type="button"
                    className="button"
                    onClick={onContest}
                    disabled={busy}
                  >
                    {t('production.contest')}
                  </button>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={onAdmitWrong}
                    disabled={busy}
                  >
                    {t('production.admitWrong')}
                  </button>
                </div>
              )}
              {settled === 'contested' && (
                <p role="status">{t('production.contested')}</p>
              )}
            </>
          )}
          <p className="muted small">{t('production.expected')}</p>
          {expected}
        </div>
      )}
    </div>
  );
}
