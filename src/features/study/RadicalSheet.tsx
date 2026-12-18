// Scheda di un radicale in sovraimpressione: caratteri che lo contengono, parole del tuo archivio che lo usano, salvataggio di un carattere nell'archivio.
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { TonedPinyin } from '../../app/Pinyin';
import { DEFAULT_SEARCH } from '../../core/search';
import { meaningText } from '../../core/lemmaText';
import { parsePinyin } from '../../core/pinyin';
import { radicalColor, radicalTint } from '../../core/radicals';
import type { Lemma } from '../../core/model';

interface RadicalEntry {
  p: string | null;
  d: string | null;
  c: [string, string | null, string | null][];
}
type RadicalIndex = Record<string, RadicalEntry>;

let cache: RadicalIndex | null = null;
let loading: Promise<RadicalIndex> | null = null;
function loadRadicals(): Promise<RadicalIndex> {
  if (cache) return Promise.resolve(cache);
  loading ??= import('../../data/radicals.generated.json').then((m) => {
    cache = (m.default as unknown as { radicali: RadicalIndex }).radicali;
    return cache;
  });
  return loading;
}

interface Props {
  radical: string;
  onClose: () => void;
}

export function RadicalSheet({ radical, onClose }: Props) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [entry, setEntry] = useState<RadicalEntry | null | undefined>(undefined);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [words, setWords] = useState<Lemma[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    void loadRadicals().then(async (idx) => {
      const found = idx[radical] ?? null;
      if (!alive) return;
      setEntry(found);
      if (!found) return;
      const chars = found.c.map((x) => x[0]).join('');
      const [inArchive, hits] = await Promise.all([
        repo.findLemmasInText(chars),
        repo.search({ ...DEFAULT_SEARCH, query: radical }),
      ]);
      if (!alive) return;
      setKnown(new Set(inArchive.map((l) => l.simplified)));
      setWords(
        hits
          .map((h) => h.lemma)
          .filter((l) => l.simplified.includes(radical))
          .sort((a, b) => b.simplified.length - a.simplified.length),
      );
    });
    return () => {
      alive = false;
    };
  }, [radical, repo, version]);

  const color = radicalColor(radical);
  const style = { '--rad': color, '--rad-tint': radicalTint(radical) } as CSSProperties;

  const save = async (ch: string, pinyin: string | null, def: string | null) => {
    setBusy(true);
    setError('');
    try {
      await repo.createLemma({
        simplified: ch,
        pinyin: pinyin && parsePinyin(pinyin).valid ? pinyin : '',
        meaningsIt: [],
        meaningsEn: def ? [def] : [],
        partOfSpeech: null,
        hskLevel: null,
        notes: '',
        categoryId: null,
        tags: ['da-completare'],
      });
      setVersion((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const body = (
    <div className="radical-backdrop" onClick={onClose}>
      <div
        className="radical"
        role="dialog"
        aria-modal="true"
        aria-label={t('radical.title')}
        style={style}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="radical__head">
          <span className="radical__glyph hanzi" lang="zh-CN">
            {radical}
          </span>
          <div className="radical__meta">
            <span className="radical__label">{t('radical.title')}</span>
            {entry?.p && <TonedPinyin text={entry.p} />}
            {entry?.d && <p className="radical__def">{entry.d}</p>}
          </div>
          <button
            type="button"
            className="radical__close"
            onClick={onClose}
            aria-label={t('radical.close')}
          >
            <X size={18} />
          </button>
        </header>

        {entry === undefined && <p className="muted small">{t('common.loading')}</p>}
        {entry === null && <p className="muted">{t('radical.empty')}</p>}

        {entry && (
          <>
            <h3 className="radical__h">
              {t('radical.chars')}{' '}
              <span className="radical__count">{entry.c.length}</span>
            </h3>
            <div className="radical__grid">
              {entry.c.map(([ch, py, def]) => {
                const inArchive = known.has(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    className={`radical__tile${selected === ch ? ' radical__tile--on' : ''}${inArchive ? ' radical__tile--known' : ''}`}
                    onClick={() => setSelected(ch)}
                    aria-pressed={selected === ch}
                  >
                    <span className="radical__tile-char hanzi" lang="zh-CN">
                      {ch}
                    </span>
                    {py && <span className="radical__tile-py">{py}</span>}
                    {def && <span className="radical__tile-def">{def}</span>}
                  </button>
                );
              })}
            </div>

            {selected &&
              (() => {
                const row = entry.c.find((x) => x[0] === selected);
                if (!row) return null;
                const [ch, py, def] = row;
                const inArchive = known.has(ch);
                return (
                  <div className="radical__detail">
                    <span className="radical__detail-char hanzi" lang="zh-CN">
                      {ch}
                    </span>
                    <div className="radical__detail-text">
                      {py && <TonedPinyin text={py} />}
                      {def && <p className="radical__def">{def}</p>}
                    </div>
                    {inArchive ? (
                      <span className="radical__saved">{t('radical.alreadySaved')}</span>
                    ) : (
                      <button
                        type="button"
                        className="radical__save"
                        disabled={busy}
                        onClick={() => save(ch, py, def)}
                      >
                        {t('radical.save')}
                      </button>
                    )}
                  </div>
                );
              })()}
            {error && <p className="error small">{error}</p>}

            <h3 className="radical__h">{t('radical.words')}</h3>
            {words.length === 0 ? (
              <p className="muted small">{t('radical.noWords')}</p>
            ) : (
              <ul className="radical__words">
                {words.map((w) => (
                  <li key={w.id} className="radical__word">
                    <span className="hanzi" lang="zh-CN">
                      {w.simplified}
                    </span>
                    <span className="radical__word-py">{w.pinyin}</span>
                    <span className="radical__word-def">{meaningText(w)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );

  return createPortal(body, document.body);
}
