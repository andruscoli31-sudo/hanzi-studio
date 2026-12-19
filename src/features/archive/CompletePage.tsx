// Completa con AI (copia e incolla): sceglie un blocco di parole incomplete, copia il prompt numerato, legge la risposta e applica solo i campi vuoti.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRepoQuery, useData } from '../../app/DataContext';
import { copyText } from '../../app/clipboard';
import { DEFAULT_SEARCH } from '../../core/search';
import {
  completionPrompt,
  incompleteLemmas,
  parseCompletion,
  planCompletion,
  type CompletionChange,
} from '../../core/completion';
import type { Example } from '../../core/model';
import type { LemmaInput } from '../../core/model';

const SIZES = [10, 25, 50, 100] as const;

export function CompletePage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const [size, setSize] = useState<(typeof SIZES)[number]>(25);
  const [raw, setRaw] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);
  const { data: items } = useRepoQuery(
    (r) => r.search({ ...DEFAULT_SEARCH, archived: 'active' }),
    [version],
  );
  const { data: examples } = useRepoQuery((r) => r.listAllExamples(), [version]);

  const examplesBy = useMemo(() => {
    const map = new Map<string, Example[]>();
    for (const e of examples ?? [])
      for (const id of e.lemmaIds) map.set(id, [...(map.get(id) ?? []), e]);
    return map;
  }, [examples]);
  const tagsBy = useMemo(
    () => new Map((items ?? []).map((i) => [i.lemma.id, i.tags.map((x) => x.name)])),
    [items],
  );
  const list = useMemo(
    () =>
      incompleteLemmas(
        (items ?? []).map((i) => i.lemma),
        (id) => examplesBy.get(id) ?? [],
      ),
    [items, examplesBy],
  );
  const batch = list.slice(0, size);

  const parsed = useMemo(
    () => (raw.trim() ? parseCompletion(raw, batch.length) : null),
    [raw, batch.length],
  );
  const plan: CompletionChange[] = useMemo(
    () => (parsed ? planCompletion(parsed.rows, batch) : []),
    [parsed, batch],
  );

  const copy = async () => {
    const ok = await copyText(completionPrompt(batch));
    setCopied(ok);
  };

  const apply = async () => {
    setBusy(true);
    setMessage('');
    try {
      const byId = new Map((items ?? []).map((i) => [i.lemma.id, i.lemma]));
      for (const c of plan) {
        const l = byId.get(c.lemmaId);
        if (!l) continue;
        if (Object.keys(c.set).length) {
          const input: LemmaInput = {
            simplified: l.simplified,
            pinyin: c.set.pinyin ?? l.pinyin,
            meaningsIt: c.set.meaningsIt ?? l.meaningsIt,
            meaningsEn: l.meaningsEn,
            partOfSpeech: l.partOfSpeech,
            hskLevel: c.set.hskLevel ?? l.hskLevel,
            hskLevelSource: c.set.hskLevel !== undefined ? 'ai' : l.hskLevelSource,
            notes: l.notes,
            categoryId: l.categoryId,
            tags: tagsBy.get(l.id) ?? [],
          };
          await repo.updateLemma(l.id, input);
        }
        if (c.example) {
          await repo.addExample({ lemmaIds: [l.id], ...c.example });
        }
      }
      setMessage(t('complete.applied', { count: plan.length }));
      setRaw('');
      setVersion((v) => v + 1);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h1>{t('complete.title')}</h1>
      <p className="muted">{t('complete.intro', { count: list.length })}</p>

      <div className="card">
        <label className="field__label" htmlFor="complete-size">
          {t('complete.size')}
        </label>
        <select
          id="complete-size"
          value={size}
          onChange={(e) => setSize(Number(e.target.value) as (typeof SIZES)[number])}
        >
          {SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <ol className="plain-list" data-testid="complete-batch">
          {batch.map(({ lemma, missing }) => (
            <li key={lemma.id}>
              <span lang="zh">{lemma.simplified}</span>{' '}
              <span className="muted small">{missing.join(', ')}</span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="button"
          onClick={() => void copy()}
          disabled={!batch.length}
        >
          {t('complete.copy')}
        </button>
        {copied && <p role="status">{t('complete.copied')}</p>}
      </div>

      <div className="card">
        <label className="field__label" htmlFor="complete-answer">
          {t('complete.paste')}
        </label>
        <textarea
          id="complete-answer"
          rows={8}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
        />
        {parsed && parsed.issues.length > 0 && (
          <ul className="plain-list" role="alert">
            {parsed.issues.map((i) => (
              <li key={i.line}>{t('complete.issue', { line: i.line, text: i.text })}</li>
            ))}
          </ul>
        )}
        {parsed && (
          <>
            <p>{t('complete.preview', { count: plan.length })}</p>
            <ul className="plain-list" data-testid="complete-plan">
              {plan.map((c) => (
                <li key={c.lemmaId}>
                  <span lang="zh">{c.simplified}</span> {Object.keys(c.set).join(', ')}
                  {c.example ? ' + frase' : ''}
                  {c.kept.length > 0 && (
                    <span className="muted small">
                      {' '}
                      · {t('complete.kept', { fields: c.kept.join(', ') })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="button"
              onClick={() => void apply()}
              disabled={busy || plan.length === 0}
            >
              {t('complete.apply')}
            </button>
          </>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </section>
  );
}
