// Anteprima di un testo prima di salvarlo: le parole che non sono ancora in archivio sono evidenziate.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useRepoQuery } from '../../app/DataContext';
import { useWordSplitter } from '../../app/useWordSplitter';
import { buildWordIndex, segmentText } from '../../core/reader';
import { newWordsOf } from '../../core/textImport';

export function NewWordsPreview({ text }: { text: string }) {
  const { t } = useTranslation();
  const splitter = useWordSplitter();
  const { data: index } = useRepoQuery(
    async (r) => buildWordIndex(await r.findLemmasInText(text)),
    [text],
  );
  const sentences = useMemo(
    () => (index ? segmentText(text, index, {}, splitter) : []),
    [text, index, splitter],
  );
  const words = useMemo(() => newWordsOf(sentences), [sentences]);
  return (
    <div className="card">
      <h2>{t('archiveTools.read.newCount', { count: words.length })}</h2>
      <p className="hanzi" lang="zh-Hans" data-testid="read-text">
        {sentences.map((s) => (
          <span key={s.index}>
            {s.tokens.map((tok, i) =>
              tok.kind === 'word' && tok.lemmaId === null ? (
                <mark key={i} className="word-new" data-testid="word-new">
                  {tok.text}
                </mark>
              ) : (
                <span key={i}>{tok.text}</span>
              ),
            )}
          </span>
        ))}
      </p>
      <p className="muted small">{t('archiveTools.read.limit')}</p>
    </div>
  );
}
