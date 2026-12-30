import { Loading } from '../../app/Quiet';
import { useWordSplitter } from '../../app/useWordSplitter';
// Lettore: testo diviso in parole colorate per conoscenza, pinyin per frase, scheda laterale e aggiunta con pressione prolungata.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { usePreferences } from '../../app/PreferencesProvider';
import { TextZoom } from '../../app/TextZoom';
import { useReadingZoom } from '../../app/useReadingZoom';
import { isValidHanzi } from '../../core/hanzi';
import type { Lemma } from '../../core/model';
import { parsePinyin } from '../../core/pinyin';
import {
  KNOWN_THRESHOLD,
  buildWordIndex,
  groupStates,
  knowledgeOf,
  segmentText,
  textMetadata,
} from '../../core/reader';
import type { Knowledge, Token } from '../../core/reader';

export type ReaderMode = 'intensive' | 'extensive';
export const SETTING_READER_MODE = 'reader.mode';
export const SETTING_READER_THRESHOLD = 'reader.knownThresholdDays';
/** Durata della pressione prolungata che aggiunge la parola all'archivio. */
export const LONG_PRESS_MS = 550;

interface Props {
  body: string;
  customWords?: string[];
  splitWords?: string[];
  /** Divisione a mano delle parole; assente nei testi che non si salvano (frasi d'esempio). */
  onSegmentation?: (next: { customWords: string[]; splitWords: string[] }) => void;
}

const NONE: string[] = [];

type Selected = { token: Extract<Token, { kind: 'word' }>; next: string | null };

export function ReaderView({
  body,
  customWords = NONE,
  splitWords = NONE,
  onSegmentation,
}: Props) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { showPinyin } = usePreferences();
  const { data } = useRepoQuery((r) => r.loadStudyData(), []);
  const { data: saved } = useRepoQuery(
    async (r) => ({
      mode: (await r.getSetting<ReaderMode>(SETTING_READER_MODE)) ?? 'intensive',
      threshold:
        (await r.getSetting<number>(SETTING_READER_THRESHOLD)) ?? KNOWN_THRESHOLD.default,
    }),
    [],
  );
  const [modeChoice, setModeChoice] = useState<ReaderMode | null>(null);
  const [thresholdChoice, setThresholdChoice] = useState<number | null>(null);
  const mode = modeChoice ?? saved?.mode ?? 'intensive';
  const threshold = thresholdChoice ?? saved?.threshold ?? KNOWN_THRESHOLD.default;
  // Pinyin per frase: parte dalla preferenza globale; ogni frase si può attivare o disattivare.
  const [pinyinToggled, setPinyinToggled] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<Selected | null>(null);
  const [zoom, setZoom] = useReadingZoom();
  // Il pulsante pinyin in alto vale per tutte le frasi: le scelte fatte frase per frase si azzerano.
  const [globalPinyin, setGlobalPinyin] = useState(showPinyin);
  if (globalPinyin !== showPinyin) {
    setGlobalPinyin(showPinyin);
    setPinyinToggled(new Set());
  }
  const [adding, setAdding] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const lemmas = useMemo(() => data?.lemmas ?? [], [data]);
  const index = useMemo(() => buildWordIndex(lemmas), [lemmas]);
  const lemmaById = useMemo(() => new Map(lemmas.map((l) => [l.id, l])), [lemmas]);
  const statesByLemma = useMemo(() => groupStates(data?.states ?? []), [data]);
  const splitter = useWordSplitter();
  const sentences = useMemo(
    () => segmentText(body, index, { customWords, splitWords }, splitter),
    [body, index, customWords, splitWords, splitter],
  );
  const meta = useMemo(
    () => textMetadata(sentences, lemmaById, statesByLemma, threshold),
    [sentences, lemmaById, statesByLemma, threshold],
  );

  const sentenceHasPinyin = (i: number) => showPinyin !== pinyinToggled.has(i);
  const toggleSentence = (i: number) =>
    setPinyinToggled((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const changeMode = (m: ReaderMode) => {
    setModeChoice(m);
    setSelected(null);
    void repo.setSetting(SETTING_READER_MODE, m);
  };
  const changeThreshold = (n: number) => {
    setThresholdChoice(n);
    void repo.setSetting(SETTING_READER_THRESHOLD, n);
  };

  const openAdd = useCallback(
    (word: string) => {
      setSelected(null);
      if (index.has(word)) {
        setMessage(t('reader.alreadyInArchive', { word }));
        return;
      }
      setMessage('');
      setAdding(word);
    },
    [index, t],
  );

  if (!data || !saved) return <Loading />;

  const selectedLemma = selected?.token.lemmaId
    ? lemmaById.get(selected.token.lemmaId)
    : null;

  return (
    <div className={`reader reader--${mode}`}>
      <dl className="reader__meta card" aria-label={t('reader.meta.title')}>
        <div>
          <dt>{t('reader.meta.level')}</dt>
          <dd data-testid="meta-level">
            {meta.estimatedLevel
              ? `HSK ${meta.estimatedLevel}`
              : t('reader.meta.noLevel')}
          </dd>
        </div>
        <div>
          <dt>{t('reader.meta.length')}</dt>
          <dd data-testid="meta-length">
            {t('reader.meta.chars', { count: meta.length })}
          </dd>
        </div>
        <div>
          <dt>{t('reader.meta.newLemmas')}</dt>
          <dd data-testid="meta-new">{meta.newLemmas}</dd>
        </div>
        <div>
          <dt>{t('reader.meta.known')}</dt>
          <dd data-testid="meta-known">{meta.knownPercent}%</dd>
        </div>
      </dl>

      <div className="reader__controls card">
        <fieldset className="segmented">
          <legend className="field__label">{t('reader.mode.label')}</legend>
          {(['intensive', 'extensive'] as const).map((m) => (
            <label key={m}>
              <input
                type="radio"
                name="reader-mode"
                checked={mode === m}
                onChange={() => changeMode(m)}
              />
              {t(`reader.mode.${m}`)}
            </label>
          ))}
        </fieldset>
        <p className="muted small">{t(`reader.mode.${mode}Hint`)}</p>
        <label className="field">
          <span className="field__label">
            {t('reader.threshold', { count: threshold })}
          </span>
          <input
            type="range"
            min={KNOWN_THRESHOLD.min}
            max={KNOWN_THRESHOLD.max}
            value={threshold}
            onChange={(e) => changeThreshold(Number(e.target.value))}
          />
        </label>
        <ul className="reader__legend" aria-label={t('reader.legend')}>
          {(['unknown', 'new', 'learning', 'known'] as const).map((k) => (
            <li key={k}>
              <span className={`word word--${k}`}>字</span> {t(`reader.knowledge.${k}`)}
            </li>
          ))}
        </ul>
      </div>

      <p role="status" aria-live="polite">
        {message}
      </p>

      <TextZoom zoom={zoom} onChange={setZoom} />

      <div
        className="reader__text hanzi"
        lang="zh-Hans"
        style={{ fontSize: `${1.5 * zoom}rem` }}
      >
        {sentences.map((s) => {
          const withPinyin = sentenceHasPinyin(s.index);
          return (
            <p key={s.index} className="reader__sentence">
              <button
                type="button"
                className="reader__pinyin-toggle"
                aria-pressed={withPinyin}
                aria-label={t('reader.sentencePinyin', { n: s.index + 1 })}
                onClick={() => toggleSentence(s.index)}
              >
                拼
              </button>
              {s.tokens.map((tok, i) =>
                tok.kind === 'other' ? (
                  <span key={i}>{tok.text}</span>
                ) : (
                  <Word
                    key={i}
                    token={tok}
                    knowledge={knowledgeOf(tok.lemmaId, statesByLemma, threshold)}
                    pinyin={
                      withPinyin
                        ? (tok.lemmaId && lemmaById.get(tok.lemmaId)?.pinyin) || '?'
                        : null
                    }
                    selected={selected?.token.start === tok.start}
                    onTap={() => {
                      const after = s.tokens.slice(i + 1).find((x) => x.kind === 'word');
                      setAdding(null);
                      setSelected({ token: tok, next: after?.text ?? null });
                    }}
                    onLongPress={() => openAdd(tok.text)}
                  />
                ),
              )}
            </p>
          );
        })}
      </div>

      {selected && (
        <WordPanel
          mode={mode}
          selected={selected}
          lemma={selectedLemma ?? null}
          knowledge={knowledgeOf(selected.token.lemmaId, statesByLemma, threshold)}
          onClose={() => setSelected(null)}
          onAdd={() => openAdd(selected.token.text)}
          onMerge={
            onSegmentation && selected.next
              ? () => {
                  const word = selected.token.text + selected.next;
                  onSegmentation({
                    customWords: [...customWords, word],
                    splitWords: splitWords.filter((w) => w !== word),
                  });
                  setSelected(null);
                }
              : undefined
          }
          onSplit={
            onSegmentation && [...selected.token.text].length > 1
              ? () => {
                  const word = selected.token.text;
                  onSegmentation({
                    customWords: customWords.filter((w) => w !== word),
                    splitWords: [...splitWords, word],
                  });
                  setSelected(null);
                }
              : undefined
          }
        />
      )}
      {adding && (
        <AddWordPanel
          word={adding}
          onClose={() => setAdding(null)}
          onAdded={(l) => {
            setAdding(null);
            setMessage(t('reader.added', { word: l.simplified }));
          }}
        />
      )}
    </div>
  );
}

function Word({
  token,
  knowledge,
  pinyin,
  selected,
  onTap,
  onLongPress,
}: {
  token: Extract<Token, { kind: 'word' }>;
  knowledge: Knowledge;
  pinyin: string | null;
  selected: boolean;
  onTap: () => void;
  onLongPress: () => void;
}) {
  const { t } = useTranslation();
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  const cancel = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      type="button"
      className={`word word--${knowledge}${selected ? ' word--selected' : ''}`}
      data-knowledge={knowledge}
      aria-label={`${token.text}, ${t(`reader.knowledge.${knowledge}`)}`}
      onPointerDown={() => {
        fired.current = false;
        cancel();
        timer.current = window.setTimeout(() => {
          fired.current = true;
          onLongPress();
        }, LONG_PRESS_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (fired.current) {
          fired.current = false;
          return;
        }
        onTap();
      }}
    >
      {pinyin !== null ? (
        <ruby>
          {token.text}
          <rt lang="zh-Latn-pinyin">{pinyin}</rt>
        </ruby>
      ) : (
        token.text
      )}
    </button>
  );
}

function WordPanel({
  mode,
  selected,
  lemma,
  knowledge,
  onClose,
  onAdd,
  onMerge,
  onSplit,
}: {
  mode: ReaderMode;
  selected: Selected;
  lemma: Lemma | null;
  knowledge: Knowledge;
  onClose: () => void;
  onAdd: () => void;
  onMerge?: () => void;
  onSplit?: () => void;
}) {
  const { t } = useTranslation();
  const { showPinyin } = usePreferences();
  const extensive = mode === 'extensive';
  return (
    <aside
      className={`reader__panel card${extensive ? ' reader__panel--compact' : ''}`}
      role="dialog"
      aria-label={t('reader.panel.title', { word: selected.token.text })}
      data-testid="word-panel"
    >
      <button
        type="button"
        className="icon-button reader__panel-close"
        onClick={onClose}
        aria-label={t('reader.panel.close')}
      >
        <X aria-hidden="true" />
      </button>
      <p className="reader__panel-hanzi hanzi" lang="zh-Hans">
        {selected.token.text}
      </p>
      {lemma ? (
        <>
          {showPinyin && <p className="pinyin">{lemma.pinyin}</p>}
          <p>{lemma.meaningsIt.join('; ')}</p>
          {!extensive && (
            <>
              <p className="muted small">
                {t(`reader.knowledge.${knowledge}`)}
                {lemma.hskLevel ? ` · HSK ${lemma.hskLevel}` : ''}
              </p>
              <Link to={`/archivio/lemma/${lemma.id}`}>{t('reader.panel.open')}</Link>
            </>
          )}
        </>
      ) : (
        <>
          <p>{t('reader.panel.notInArchive')}</p>
          <button type="button" className="button button--secondary" onClick={onAdd}>
            {t('reader.panel.add')}
          </button>
          <p className="muted small">{t('reader.panel.longPressHint')}</p>
        </>
      )}
      {!extensive && (onMerge || onSplit) && (
        <div className="toolbar">
          {onMerge && (
            <button type="button" className="button button--secondary" onClick={onMerge}>
              {t('reader.panel.merge', {
                word: selected.token.text + (selected.next ?? ''),
              })}
            </button>
          )}
          {onSplit && (
            <button type="button" className="button button--secondary" onClick={onSplit}>
              {t('reader.panel.split')}
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

/** Aggiunta rapida: caratteri già inseriti, pinyin e significato facoltativi (altrimenti tag «da-completare»). */
export function AddWordPanel({
  word,
  onClose,
  onAdded,
}: {
  word: string;
  onClose: () => void;
  onAdded: (lemma: Lemma) => void;
}) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [pinyin, setPinyin] = useState('');
  const [meaning, setMeaning] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!isValidHanzi(word)) return setError(t('errors.simplifiedInvalid'));
    if (pinyin.trim() && !parsePinyin(pinyin).valid)
      return setError(t('errors.pinyinInvalid'));
    setBusy(true);
    try {
      const incomplete = !pinyin.trim() || !meaning.trim();
      const lemma = await repo.createLemma({
        simplified: word,
        pinyin: pinyin.trim(),
        meaningsIt: meaning.trim() ? [meaning.trim()] : [],
        meaningsEn: [],
        partOfSpeech: null,
        hskLevel: null,
        notes: '',
        categoryId: null,
        tags: incomplete ? ['da-completare'] : [],
      });
      onAdded(lemma);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside
      className="reader__panel card"
      role="dialog"
      aria-label={t('reader.add.title', { word })}
      data-testid="add-panel"
    >
      <button
        type="button"
        className="icon-button reader__panel-close"
        onClick={onClose}
        aria-label={t('reader.panel.close')}
      >
        <X aria-hidden="true" />
      </button>
      <h2>{t('reader.add.title', { word })}</h2>
      <p className="muted small">{t('reader.add.hint')}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="field">
          <span className="field__label">{t('reader.add.pinyin')}</span>
          <input
            className="input"
            value={pinyin}
            onChange={(e) => setPinyin(e.target.value)}
            lang="zh-Latn-pinyin"
          />
        </label>
        <label className="field">
          <span className="field__label">{t('reader.add.meaning')}</span>
          <input
            className="input"
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="button" disabled={busy}>
          {t('reader.add.save')}
        </button>
      </form>
    </aside>
  );
}
