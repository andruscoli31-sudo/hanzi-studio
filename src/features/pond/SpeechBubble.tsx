// Fumetto della mascotte: una frase breve in cinese con pinyin e traduzione.
import { useTranslation } from 'react-i18next';
import { Pinyin } from '../../app/Pinyin';
import type { PhraseId } from './phrases';

export function SpeechBubble({
  phrase,
  className = '',
}: {
  phrase: PhraseId;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <p className={`bubble ${className}`} key={phrase} data-testid="mascot-says">
      <span lang="zh-CN" className="bubble__zh">
        {t(`pond.say.${phrase}.zh`)}
      </span>
      <Pinyin text={t(`pond.say.${phrase}.py`)} className="bubble__py" />
      <span className="bubble__tr">{t(`pond.say.${phrase}.tr`)}</span>
    </p>
  );
}
