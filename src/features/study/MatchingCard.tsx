// Scheda di accoppiamento: sei parole a sinistra, sei risposte a destra; ogni coppia viene valutata a sé.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { evaluateMatching } from '../../core/matching';
import type { MatchingOutcome, MatchingRound } from '../../core/matching';

interface Props {
  round: MatchingRound;
  /** Dopo «Continua» restituisce l'esito di ogni coppia. */
  onDone: (outcomes: MatchingOutcome[]) => void;
}

export function MatchingCard({ round, onDone }: Props) {
  const { t } = useTranslation();
  // answer[i] = indice nella colonna di destra abbinato alla parola i (null se libera).
  const [answer, setAnswer] = useState<(number | null)[]>(() =>
    round.left.map(() => null),
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  // Terza voce della coppia appena abbinata, visibile per un secondo.
  const [popup, setPopup] = useState<{ key: number; text: string } | null>(null);
  const popupSeq = useRef(0);

  useEffect(() => {
    if (!popup) return;
    const timer = window.setTimeout(() => setPopup(null), 1000);
    return () => window.clearTimeout(timer);
  }, [popup]);

  const allPaired = answer.every((a) => a !== null);
  const outcomes = useMemo(
    () => (checked ? evaluateMatching(round, answer) : null),
    [checked, round, answer],
  );
  const usedRight = new Map<number, number>();
  answer.forEach((r, l) => {
    if (r !== null) usedRight.set(r, l);
  });

  const pickLeft = (i: number) => {
    if (checked) return;
    if (answer[i] !== null && selected === null) {
      // Toccare una parola già abbinata la scioglie.
      setAnswer((a) => a.map((v, k) => (k === i ? null : v)));
      return;
    }
    setSelected(selected === i ? null : i);
  };

  const pickRight = (j: number) => {
    if (checked || selected === null) return;
    setAnswer((a) => {
      const next = a.map((v) => (v === j ? null : v));
      next[selected] = j;
      return next;
    });
    popupSeq.current += 1;
    setPopup({ key: popupSeq.current, text: round.left[selected].other });
    setSelected(null);
  };

  const variant = round.variant === 'meaning' ? 'meaning' : 'pinyin';

  return (
    <div className={`matching matching--${variant}`} data-testid="matching-card">
      <p className="matching__variant">{t(`study.matching.variant.${variant}`)}</p>
      <p className="matching__hint">{t('study.matching.hint')}</p>
      <div className="matching__grid">
        <ul className="matching__col" aria-label={t('study.matching.leftLabel')}>
          {round.left.map((item, i) => {
            const ok = outcomes ? outcomes[i].correct : null;
            const cls = [
              'matching__item',
              'matching__item--char',
              selected === i && 'matching__item--selected',
              answer[i] !== null && !checked && 'matching__item--paired',
              ok === true && 'matching__item--ok',
              ok === false && 'matching__item--bad',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <li key={item.lemmaId}>
                <button
                  type="button"
                  className={cls}
                  onClick={() => pickLeft(i)}
                  disabled={checked}
                >
                  <span className="matching__text">{item.text}</span>
                  {ok === false && answer[i] !== null && (
                    <span className="matching__expected">
                      {t('study.matching.expected', {
                        text: round.right.find((r) => r.lemmaId === item.lemmaId)?.text,
                      })}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="matching__col" aria-label={t('study.matching.rightLabel')}>
          {round.right.map((item, j) => {
            const l = usedRight.get(j);
            const ok = outcomes && l !== undefined ? outcomes[l].correct : null;
            const cls = [
              'matching__item',
              'matching__item--answer',
              l !== undefined && !checked && 'matching__item--paired',
              ok === true && 'matching__item--ok',
              ok === false && 'matching__item--bad',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <li key={item.lemmaId + j}>
                <button
                  type="button"
                  className={cls}
                  onClick={() => pickRight(j)}
                  disabled={checked || selected === null}
                >
                  <span className="matching__text">{item.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="matching__popup-slot" aria-live="polite">
        {popup && (
          <div className="matching__popup" key={popup.key}>
            <span className="matching__popup-label">
              {t(`study.matching.other.${variant === 'meaning' ? 'pinyin' : 'meaning'}`)}
            </span>
            <span className="matching__popup-text">{popup.text}</span>
          </div>
        )}
      </div>
      <div className="matching__actions">
        {!checked ? (
          <button
            type="button"
            className="btn btn--primary"
            disabled={!allPaired}
            onClick={() => setChecked(true)}
          >
            {t('study.matching.check')}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => outcomes && onDone(outcomes)}
          >
            {t('study.matching.next')}
          </button>
        )}
      </div>
    </div>
  );
}
