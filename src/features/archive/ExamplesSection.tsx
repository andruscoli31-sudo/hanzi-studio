// Frasi d'esempio del lemma: elenco, aggiunta (anche collegata ad altri lemmi presenti nella frase) e rimozione.
import { ZhNote } from '../../app/ZhNote';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { containsHanzi } from '../../core/hanzi';
import type { Lemma } from '../../core/model';
import { parsePinyin } from '../../core/pinyin';

export function ExamplesSection({ lemma }: { lemma: Lemma }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data: examples } = useRepoQuery((r) => r.listExamples(lemma.id), [lemma.id]);
  const [chinese, setChinese] = useState('');
  const [pinyin, setPinyin] = useState('');
  const [translation, setTranslation] = useState('');
  const [extra, setExtra] = useState<string[]>([]);
  const [error, setError] = useState('');
  const { data: others = [] } = useRepoQuery(
    async (r) =>
      chinese.trim()
        ? (await r.findLemmasInText(chinese)).filter((l) => l.id !== lemma.id)
        : [],
    [chinese, lemma.id],
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!containsHanzi(chinese)) {
      setError(t('errors.exampleChinese'));
      return;
    }
    if (pinyin.trim() && !parsePinyin(pinyin).valid) {
      setError(t('errors.pinyinInvalid'));
      return;
    }
    setError('');
    await repo.addExample({
      lemmaIds: [lemma.id, ...extra.filter((id) => others.some((o) => o.id === id))],
      chinese,
      pinyin,
      translationIt: translation,
    });
    setChinese('');
    setPinyin('');
    setTranslation('');
    setExtra([]);
  };

  return (
    <section className="card" aria-labelledby="examples-title">
      <h2 id="examples-title">
        {t('examples.title')} <ZhNote text="例句" />
      </h2>
      {examples && examples.length === 0 && <p className="muted">{t('examples.none')}</p>}
      <ul className="plain-list">
        {examples?.map((ex) => (
          <li key={ex.id} className="example">
            <div>
              <p className="example__zh hanzi" lang="zh-CN">
                {highlight(ex.chinese, lemma.simplified)}
              </p>
              <Pinyin text={ex.pinyin} />
              {ex.translationIt && <p className="example__it">{ex.translationIt}</p>}
              {ex.lemmaIds.length > 1 && (
                <p className="muted small">
                  {t('examples.linked', { count: ex.lemmaIds.length })}
                </p>
              )}
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label={t('examples.delete')}
              onClick={() => {
                if (window.confirm(t('examples.confirmDelete')))
                  void repo.deleteExample(ex.id);
              }}
            >
              <Trash2 aria-hidden="true" size={18} />
            </button>
          </li>
        ))}
      </ul>

      <form className="form form--compact" onSubmit={(e) => void onSubmit(e)} noValidate>
        <h3>{t('examples.add')}</h3>
        <div className="field">
          <label className="field__label" htmlFor="ex-chinese">
            {t('examples.chinese')} *
          </label>
          <input
            id="ex-chinese"
            className="input hanzi"
            lang="zh-CN"
            value={chinese}
            onChange={(e) => setChinese(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'ex-error' : undefined}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ex-pinyin">
            {t('examples.pinyin')}
          </label>
          <input
            id="ex-pinyin"
            className="input"
            value={pinyin}
            onChange={(e) => setPinyin(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ex-translation">
            {t('examples.translation')}
          </label>
          <input
            id="ex-translation"
            className="input"
            value={translation}
            onChange={(e) => setTranslation(e.target.value)}
          />
        </div>
        {others.length > 0 && (
          <fieldset className="field">
            <legend className="field__label">{t('examples.alsoLink')}</legend>
            {others.slice(0, 20).map((o) => (
              <label key={o.id} className="checkbox">
                <input
                  type="checkbox"
                  checked={extra.includes(o.id)}
                  onChange={(e) =>
                    setExtra((xs) =>
                      e.target.checked ? [...xs, o.id] : xs.filter((x) => x !== o.id),
                    )
                  }
                />
                <span className="hanzi" lang="zh-CN">
                  {o.simplified}
                </span>{' '}
                {o.pinyin} — {o.meaningsIt[0]}
              </label>
            ))}
          </fieldset>
        )}
        {error && (
          <p id="ex-error" className="field__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button">
          {t('examples.save')}
        </button>
      </form>
    </section>
  );
}

/** Evidenzia la parola del lemma dentro la frase (solo presentazione: il testo resta identico). */
function highlight(sentence: string, word: string) {
  if (!word || !sentence.includes(word)) return sentence;
  const parts = sentence.split(word);
  return parts.flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <mark key={i} className="example__mark">
            {word}
          </mark>,
          part,
        ],
  );
}
