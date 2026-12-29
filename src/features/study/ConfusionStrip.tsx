// Striscia facoltativa dopo «Di nuovo»: un tocco per dire con quale parola si è confusa la precedente. Non ferma il ripasso.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { Lemma } from '../../core/model';
import { pinyinPlain } from '../../core/pinyin';

interface Props {
  lemma: Lemma;
  candidates: readonly Lemma[];
  archive: readonly Lemma[];
  onPick: (other: Lemma) => void;
  onClose: () => void;
}

export function ConfusionStrip({ lemma, candidates, archive, onPick, onClose }: Props) {
  const { t } = useTranslation();
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState('');
  const found = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (!q) return [];
    const plain = pinyinPlain(q);
    return archive
      .filter(
        (l) =>
          l.id !== lemma.id &&
          !l.archived &&
          (l.simplified.includes(q) || (!!plain && l.pinyinPlain.startsWith(plain))),
      )
      .slice(0, 6);
  }, [text, archive, lemma.id]);
  const list = searching ? found : candidates;
  return (
    <aside className="confusion" data-testid="confusion-strip">
      <p className="confusion__ask">
        <span className="hanzi" lang="zh-Hans">
          {lemma.simplified}
        </span>{' '}
        {t('confusion.ask')}
      </p>
      <button
        type="button"
        className="confusion__close"
        aria-label={t('confusion.close')}
        onClick={onClose}
      >
        <X aria-hidden="true" size={18} />
      </button>
      {searching && (
        <input
          className="input"
          autoFocus
          value={text}
          aria-label={t('confusion.search')}
          placeholder={t('confusion.searchHint')}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      <div className="confusion__words">
        {list.map((l) => (
          <button
            key={l.id}
            type="button"
            className="confusion__word hanzi"
            lang="zh-Hans"
            onClick={() => onPick(l)}
          >
            {l.simplified}
          </button>
        ))}
        {!searching && (
          <button
            type="button"
            className="confusion__word confusion__word--other"
            onClick={() => setSearching(true)}
          >
            {t('confusion.other')}
          </button>
        )}
      </div>
    </aside>
  );
}
