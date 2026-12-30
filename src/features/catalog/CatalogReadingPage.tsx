// Dialogo o testo del catalogo: battute o capoversi, pinyin e traduzione a richiesta, domande, «Apri nel lettore».
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react';
import { CatalogStatus } from '../../app/CatalogStatus';
import { useData, useRepoQuery } from '../../app/DataContext';
import { PageHeading } from '../../app/PageHeading';
import { TonedPinyin } from '../../app/Pinyin';
import { usePreferences } from '../../app/PreferencesProvider';
import { TextZoom } from '../../app/TextZoom';
import { useReadingZoom } from '../../app/useReadingZoom';
import { useCatalogQuery } from '../../app/useCatalog';
import { useWordSplitter } from '../../app/useWordSplitter';
import type {
  CatalogDialogue,
  CatalogLemma,
  CatalogLine,
  CatalogQuestion,
  CatalogText,
} from '../../core/catalogo';
import { CATALOG_LEVELS } from '../../core/catalogo';
import { ArchiveWords } from '../../core/catalogoArchivio';
import { tr } from '../../core/grammar';
import { buildWordIndex, segmentText } from '../../core/reader';
import { DEFAULT_SEARCH } from '../../core/search';
import { catalogUrl, readLevel } from './catalogView';
import { VerifyTag } from './parts';
import { ReadingWordPanel } from './ReadingWordPanel';

export function CatalogReadingPage() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const navigate = useNavigate();
  const params = useParams();
  const type = params.type === 'testi' ? 'testi' : 'dialoghi';
  const level = readLevel(params.level ?? null);
  // Lo stesso stato del pulsante in alto: cambiarlo qui o lì ha lo stesso effetto.
  const { showPinyin: pinyin, setShowPinyin: setPinyin } = usePreferences();
  const { pathname, search } = useLocation();
  const [zoom, setZoom] = useReadingZoom();
  const [word, setWord] = useState<string | null>(null);
  const [translation, setTranslation] = useState(false);
  const items = useCatalogQuery(
    async (c): Promise<(CatalogDialogue | CatalogText)[]> => c.load(type, level),
    [type, level],
  );
  // Parole del catalogo fino a questo livello: servono a dividere le righe e a salvarle già complete.
  const lemmi = useCatalogQuery(
    async (c) => {
      const lists = await Promise.all(
        CATALOG_LEVELS.filter((l) => l <= level).map((l) =>
          c.load('lemmi', l).catch((): CatalogLemma[] => []),
        ),
      );
      return new Map(lists.flat().map((w) => [w.simplified, w]));
    },
    [level],
  );
  const { data: archive } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'all' }),
    [],
  );
  const lemmas = useMemo(() => (archive ?? []).map((i) => i.lemma), [archive]);
  const index = useMemo(() => buildWordIndex(lemmas), [lemmas]);
  const known = useMemo(() => new ArchiveWords(lemmas), [lemmas]);
  const splitter = useWordSplitter();
  if (!items.data) return <CatalogStatus query={items} />;
  const item = items.data.find((i) => i.id === params.id);
  if (!item) return <p role="alert">{t('catalog.notFound')}</p>;

  const en = i18n.language.startsWith('en');
  const customWords = [
    ...(lemmi.data?.keys() ?? []),
    ...('words' in item ? item.words : []),
  ];
  const tappable = (zh: string) =>
    segmentText(zh, index, { customWords }, splitter)
      .flatMap((s) => s.tokens)
      .map((tok) =>
        tok.kind === 'other' ? (
          tok.text
        ) : (
          <button
            key={tok.start}
            type="button"
            className="tap-word"
            data-saved={index.has(tok.text) || undefined}
            aria-pressed={word === tok.text}
            onClick={() => setWord(tok.text)}
          >
            {tok.text}
          </button>
        ),
      );
  const line = (l: CatalogLine) => (
    <>
      <span className="catalog-line__zh" lang="zh-CN">
        {tappable(l.zh)}
      </span>
      {pinyin && (
        <span className="pinyin" lang="zh-Latn-pinyin">
          <TonedPinyin text={l.pinyin} />
        </span>
      )}
      {translation && <span className="catalog-line__tr">{(en && l.en) || l.it}</span>}
    </>
  );
  const speakers = 'turns' in item ? [...new Set(item.turns.map((x) => x.speaker))] : [];

  return (
    <article
      className="catalog catalog-reading"
      data-level={level}
      style={{ '--reading-zoom': zoom } as CSSProperties}
    >
      <PageHeading
        title={t(`catalog.type.${type}`)}
        section="dict"
        back={catalogUrl(level, type)}
        backLabel={t('catalog.back')}
      />
      <header className="catalog-reading__head">
        <p className="catalog-reading__kicker">
          HSK {level === 7 ? '7–9' : level} <VerifyTag source={item.source} />
        </p>
        <h2 lang="zh-CN">{item.title.zh}</h2>
        {pinyin && (
          <p className="pinyin" lang="zh-Latn-pinyin">
            <TonedPinyin text={item.title.pinyin} />
          </p>
        )}
        <p className="catalog-reading__sub">{(en && item.title.en) || item.title.it}</p>
        {'scenario' in item && <p>{tr(item.scenario, i18n.language)}</p>}
      </header>
      <div className="catalog-toggles" role="group" aria-label={t('catalog.show')}>
        <button type="button" aria-pressed={pinyin} onClick={() => setPinyin(!pinyin)}>
          {t('catalog.pinyin')}
        </button>
        <button
          type="button"
          aria-pressed={translation}
          onClick={() => setTranslation(!translation)}
        >
          {t('catalog.translation')}
        </button>
        <TextZoom zoom={zoom} onChange={setZoom} />
      </div>
      <p className="muted small">{t('catalog.tapHint')}</p>

      {'turns' in item ? (
        <ol className="plain-list catalog-turns">
          {item.turns.map((x, i) => (
            <li
              key={i}
              className="catalog-turn"
              data-side={speakers.indexOf(x.speaker) % 2 ? 'right' : 'left'}
            >
              <b className="catalog-turn__who">{x.speaker}</b>
              <span className="catalog-line catalog-turn__text">{line(x)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="catalog-paragraphs">
          {item.paragraphs.map((p, i) => (
            <p key={i} className="catalog-line">
              {line(p)}
            </p>
          ))}
        </div>
      )}

      <button
        type="button"
        className="button catalog-reading__open"
        onClick={() =>
          void repo.openCatalogText(item).then((text) =>
            navigate(`/immersione/testo/${text.id}`, {
              state: { from: pathname + search },
            }),
          )
        }
      >
        <BookOpen aria-hidden="true" size={18} /> {t('catalog.openReader')}
      </button>
      <p className="muted small">{t('catalog.openReaderHint')}</p>

      {!!item.questions?.length && (
        <section className="catalog-questions" aria-labelledby="catalog-questions">
          <h2 id="catalog-questions">{t('catalog.questions')}</h2>
          {item.questions.map((q) => (
            <Question key={q.q} question={q} />
          ))}
        </section>
      )}
      {word && (
        <ReadingWordPanel
          key={word}
          word={word}
          lemma={index.get(word)}
          entry={lemmi.data?.get(word)}
          archived={
            !!lemmi.data?.get(word) && !!known.find(lemmi.data.get(word)!)?.archived
          }
          onClose={() => setWord(null)}
        />
      )}
    </article>
  );
}

/** Domanda di comprensione: la risposta non si registra e non tocca il ripasso. */
function Question({ question }: { question: CatalogQuestion }) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <fieldset className="catalog-question">
      <legend>{question.q}</legend>
      <div className="catalog-question__options">
        {question.options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={answer === o}
            data-result={
              answer === null
                ? undefined
                : o === question.answer
                  ? 'right'
                  : o === answer
                    ? 'wrong'
                    : undefined
            }
            onClick={() => setAnswer(o)}
          >
            {o}
          </button>
        ))}
      </div>
      <div role="status">
        {answer !== null && (
          <p>
            <b>{t(answer === question.answer ? 'catalog.right' : 'catalog.wrong')}</b>{' '}
            {question.why}
          </p>
        )}
      </div>
    </fieldset>
  );
}
