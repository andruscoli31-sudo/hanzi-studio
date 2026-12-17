// Selezione di testo: sopra una parola cinese selezionata compare «Aggiungi alle bozze», ovunque nell'app.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from './DataContext';
import {
  findExisting,
  MAX_SELECTION_CHARS,
  selectionCandidate,
} from '../core/selectionDraft';
import type { SelectionCandidate } from '../core/selectionDraft';

interface Selected {
  candidate: SelectionCandidate;
  x: number;
  y: number;
}

export function SelectionDraft() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [sel, setSel] = useState<Selected | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      const s = window.getSelection();
      if (!s || s.isCollapsed || s.rangeCount === 0) return setSel(null);
      const candidate = selectionCandidate(s.toString());
      if (candidate.kind === 'none') return setSel(null);
      const rect = s.getRangeAt(0).getBoundingClientRect();
      setSel({ candidate, x: rect.left + rect.width / 2, y: rect.top });
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  if (!sel) return null;

  const add = async () => {
    if (sel.candidate.kind !== 'word') return;
    const zh = sel.candidate.zh;
    const existing = findExisting(zh, await repo.findLemmasInText(zh));
    if (existing) return setMessage(t('selection.alreadyThere', { zh }));
    await repo.createLemma({
      simplified: zh,
      pinyin: '',
      meaningsIt: [],
      meaningsEn: [],
      partOfSpeech: null,
      hskLevel: null,
      notes: '',
      categoryId: null,
      tags: [],
    });
    setMessage(t('selection.added', { zh }));
  };

  const hint =
    sel.candidate.kind === 'word'
      ? null
      : sel.candidate.kind === 'tooLong'
        ? t('selection.tooLong', { max: MAX_SELECTION_CHARS })
        : t('selection.none');

  return (
    <div
      className="selection-draft card"
      style={{ left: sel.x, top: sel.y }}
      role="region"
      aria-label={t('selection.addDraft')}
    >
      {sel.candidate.kind === 'word' && (
        <button
          type="button"
          className="button"
          // Il tocco non deve cancellare la selezione prima del clic.
          onMouseDown={(e) => e.preventDefault()}
          onClick={add}
        >
          {t('selection.addDraft')}
        </button>
      )}
      {hint && <p className="muted small">{hint}</p>}
      {message && (
        <p role="status" className="small">
          {message}
        </p>
      )}
    </div>
  );
}
