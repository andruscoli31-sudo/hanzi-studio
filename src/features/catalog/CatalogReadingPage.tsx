// Dialogo o testo del catalogo: battute o capoversi, pinyin e traduzione a richiesta, domande, «Apri nel lettore».
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen } from 'lucide-react';
import { CatalogStatus } from '../../app/CatalogStatus';
import { useData } from '../../app/DataContext';
import { PageHeading } from '../../app/PageHeading';
import { TonedPinyin } from '../../app/Pinyin';
import { usePreferences } from '../../app/PreferencesProvider';
import { useCatalogQuery } from '../../app/useCatalog';
import type {
  CatalogDialogue,
  CatalogLine,
  CatalogQuestion,
  CatalogText,
} from '../../core/catalogo';
import { tr } from '../../core/grammar';
import { catalogUrl, readLevel } from './catalogView';
import { VerifyTag } from './parts';

export function CatalogReadingPage() {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const navigate = useNavigate();
  const params = useParams();
  const type = params.type === 'testi' ? 'testi' : 'dialoghi';
  const level = readLevel(params.level ?? null);
  const { showPinyin } = usePreferences();
  const [pinyin, setPinyin] = useState(showPinyin);
  const [translation, setTranslation] = useState(false);
  const items = useCatalogQuery(
    async (c): Promise<(CatalogDialogue | CatalogText)[]> => c.load(type, level),
    [type, level],
  );
  if (!items.data) return <CatalogStatus query={items} />;
  const item = items.data.find((i) => i.id === params.id);
  if (!item) return <p role="alert">{t('catalog.notFound')}</p>;

  const en = i18n.language.startsWith('en');
  const line = (l: CatalogLine) => (
    <>
      <span className="catalog-line__zh" lang="zh-CN">
        {l.zh}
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
    <article className="catalog catalog-reading" data-level={level}>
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
      </div>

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
          void repo
            .openCatalogText(item)
            .then((text) => navigate(`/immersione/testo/${text.id}`))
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
