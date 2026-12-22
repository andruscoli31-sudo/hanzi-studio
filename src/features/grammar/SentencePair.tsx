// Coppia frase sbagliata / frase corretta, con le sole differenze sottolineate; la sbagliata è sempre segnata come tale.
import { useTranslation } from 'react-i18next';
import { diffSentences } from '../../core/grammarView';
import { Marked } from './Marked';

export function SentencePair({
  pair,
  labels = false,
}: {
  pair: { wrong: string; wrongPinyin: string; right: string; rightPinyin: string };
  /** Mostra anche a schermo «Sbagliato» e «Corretto» (gli screen reader li leggono sempre). */
  labels?: boolean;
}) {
  const { t } = useTranslation();
  const diff = diffSentences(pair.wrong, pair.right);
  const row = (kind: 'wrong' | 'right', mark: string, pinyin: string) => (
    <div className={`grammar-pair__row grammar-pair__row--${kind}`}>
      <span className="grammar-pair__mark" aria-hidden="true">
        {mark}
      </span>
      {!labels && <span className="sr-only">{t(`grammar.${kind}Sentence`)}: </span>}
      <div>
        {labels && (
          <span className="grammar-pair__label">{t(`grammar.${kind}Sentence`)}</span>
        )}
        <span lang="zh" className="grammar-pair__zh">
          <Marked
            segments={diff[kind]}
            className={`grammar-diff grammar-diff--${kind}`}
          />
        </span>
        <span className="pinyin grammar-pair__py" lang="zh-Latn-pinyin">
          {pinyin}
        </span>
      </div>
    </div>
  );
  return (
    <>
      {row('wrong', '✗', pair.wrongPinyin)}
      {row('right', '✓', pair.rightPinyin)}
    </>
  );
}
