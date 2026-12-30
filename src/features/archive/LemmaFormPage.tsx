// Form di creazione e modifica di un lemma, con validazione accanto ai campi e avviso di duplicato.
import { Loading } from '../../app/Quiet';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData, useRepoQuery } from '../../app/DataContext';
import { cleanHanzi } from '../../core/hanzi';
import { validateLemmaInput } from '../../core/lemmaValidation';
import type { LemmaErrors, LemmaField } from '../../core/lemmaValidation';
import { HSK_LEVELS, PARTS_OF_SPEECH } from '../../core/model';
import type { HskLevel, Lemma, LemmaInput, PartOfSpeech } from '../../core/model';
import { parsePinyin, pinyinNormalize, pinyinToNumeric } from '../../core/pinyin';
import { categoryLabel, categoryTree } from './labels';

interface FormState {
  simplified: string;
  pinyin: string;
  meaningsIt: string;
  meaningsEn: string;
  partOfSpeech: string;
  hskLevel: string;
  notes: string;
  categoryId: string;
  tags: string;
}

const EMPTY: FormState = {
  simplified: '',
  pinyin: '',
  meaningsIt: '',
  meaningsEn: '',
  partOfSpeech: '',
  hskLevel: '',
  notes: '',
  categoryId: '',
  tags: '',
};

const lines = (s: string) =>
  s
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

function toInput(f: FormState): LemmaInput {
  return {
    simplified: cleanHanzi(f.simplified),
    pinyin: f.pinyin.trim(),
    meaningsIt: lines(f.meaningsIt),
    meaningsEn: lines(f.meaningsEn),
    partOfSpeech: (f.partOfSpeech || null) as PartOfSpeech | null,
    hskLevel: f.hskLevel ? (Number(f.hskLevel) as HskLevel) : null,
    notes: f.notes.trim(),
    categoryId: f.categoryId || null,
    tags: f.tags
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  };
}

const FIELD_ORDER: LemmaField[] = ['simplified', 'pinyin', 'meaningsIt', 'hskLevel'];

export function LemmaFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { repo } = useData();
  const navigate = useNavigate();
  const editing = !!id;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [loaded, setLoaded] = useState(!editing);
  const [errors, setErrors] = useState<LemmaErrors>({});
  const [duplicates, setDuplicates] = useState<Lemma[]>([]);
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  const { data: allTags = [] } = useRepoQuery((r) => r.listTags(), []);
  const cats = categories.map((c) => c.category);

  useEffect(() => {
    if (!id) return;
    void repo.getLemma(id).then((d) => {
      if (!d) return;
      const l = d.lemma;
      setForm({
        simplified: l.simplified,
        pinyin: l.pinyin,
        meaningsIt: l.meaningsIt.join('\n'),
        meaningsEn: l.meaningsEn.join('\n'),
        partOfSpeech: l.partOfSpeech ?? '',
        hskLevel: l.hskLevel ? String(l.hskLevel) : '',
        notes: l.notes,
        categoryId: l.categoryId ?? '',
        tags: d.tags.map((x) => x.name).join(', '),
      });
      setLoaded(true);
    });
  }, [id, repo]);

  const update = (key: keyof FormState) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDuplicates([]);
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async (input: LemmaInput) => {
    setSaving(true);
    try {
      const lemma = id
        ? await repo.updateLemma(id, input)
        : await repo.createLemma(input);
      navigate(`/archivio/lemma/${lemma.id}`, { replace: editing });
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const input = toInput(form);
    const found = validateLemmaInput(input);
    setErrors(found);
    const first = FIELD_ORDER.find((f) => found[f]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const dups = await repo.findDuplicates(input.simplified, input.pinyin, id);
    if (dups.length) {
      setDuplicates(dups);
      return;
    }
    await save(input);
  };

  const pinyinInfo = form.pinyin.trim() ? parsePinyin(form.pinyin) : null;
  const err = (field: LemmaField) =>
    errors[field] ? (
      <p id={`${field}-error`} className="field__error">
        {t(errors[field]!)}
      </p>
    ) : null;
  const aria = (field: LemmaField, hint?: string) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby':
      [errors[field] ? `${field}-error` : '', hint ?? ''].join(' ').trim() || undefined,
  });

  if (!loaded) return <Loading />;

  return (
    <section>
      <h1>{editing ? t('lemmaForm.editTitle') : t('lemmaForm.newTitle')}</h1>
      <form
        ref={formRef}
        className="card form"
        onSubmit={(e) => void onSubmit(e)}
        noValidate
      >
        <p className="muted">{t('lemmaForm.requiredNote')}</p>

        <div className="field">
          <label className="field__label" htmlFor="simplified">
            {t('lemma.simplified')} *
          </label>
          <input
            id="simplified"
            name="simplified"
            className="input input--hanzi hanzi"
            lang="zh-CN"
            value={form.simplified}
            onChange={(e) => update('simplified')(e.target.value)}
            onBlur={(e) => update('simplified')(cleanHanzi(e.target.value))}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            required
            {...aria('simplified', 'simplified-hint')}
          />
          <p id="simplified-hint" className="field__hint">
            {t('lemmaForm.simplifiedHint')}
          </p>
          {err('simplified')}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="pinyin">
            {t('lemma.pinyin')} *
          </label>
          <input
            id="pinyin"
            name="pinyin"
            className="input"
            value={form.pinyin}
            onChange={(e) => update('pinyin')(e.target.value)}
            onBlur={(e) => {
              const v = e.target.value;
              if (parsePinyin(v).valid) update('pinyin')(pinyinNormalize(v));
            }}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            required
            {...aria('pinyin', 'pinyin-hint')}
          />
          <p id="pinyin-hint" className="field__hint">
            {t('lemmaForm.pinyinHint')}
            {pinyinInfo?.valid && (
              <>
                {' '}
                <span className="pinyin-preview">
                  {t('lemmaForm.pinyinPreview', {
                    normalized: pinyinNormalize(form.pinyin),
                    numeric: pinyinToNumeric(form.pinyin),
                  })}
                </span>
              </>
            )}
          </p>
          {pinyinInfo?.valid && !pinyinInfo.hasTone && (
            <p className="field__warning">{t('lemmaForm.noToneWarning')}</p>
          )}
          {err('pinyin')}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="meaningsIt">
            {t('lemma.meaningsIt')} *
          </label>
          <textarea
            id="meaningsIt"
            name="meaningsIt"
            className="input"
            rows={3}
            value={form.meaningsIt}
            onChange={(e) => update('meaningsIt')(e.target.value)}
            required
            {...aria('meaningsIt', 'meanings-hint')}
          />
          <p id="meanings-hint" className="field__hint">
            {t('lemmaForm.onePerLine')}
          </p>
          {err('meaningsIt')}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="meaningsEn">
            {t('lemma.meaningsEn')}
          </label>
          <textarea
            id="meaningsEn"
            name="meaningsEn"
            className="input"
            rows={2}
            value={form.meaningsEn}
            onChange={(e) => update('meaningsEn')(e.target.value)}
            aria-describedby="meanings-en-hint"
          />
          <p id="meanings-en-hint" className="field__hint">
            {t('lemmaForm.onePerLine')}
          </p>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor="partOfSpeech">
              {t('lemma.partOfSpeech')}
            </label>
            <select
              id="partOfSpeech"
              className="input"
              value={form.partOfSpeech}
              onChange={(e) => update('partOfSpeech')(e.target.value)}
            >
              <option value="">—</option>
              {PARTS_OF_SPEECH.map((p) => (
                <option key={p} value={p}>
                  {t(`pos.${p}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="hskLevel">
              {t('lemma.hskLevel')}
            </label>
            <select
              id="hskLevel"
              name="hskLevel"
              className="input"
              value={form.hskLevel}
              onChange={(e) => update('hskLevel')(e.target.value)}
              {...aria('hskLevel')}
            >
              <option value="">—</option>
              {HSK_LEVELS.map((l) => (
                <option key={l} value={l}>
                  HSK {l}
                </option>
              ))}
            </select>
            {err('hskLevel')}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="categoryId">
              {t('lemma.category')}
            </label>
            <select
              id="categoryId"
              className="input"
              value={form.categoryId}
              onChange={(e) => update('categoryId')(e.target.value)}
            >
              <option value="">—</option>
              {categoryTree(categories).map(({ category }) => (
                <option key={category.id} value={category.id}>
                  {categoryLabel(cats, category.id)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="tags">
            {t('lemma.tags')}
          </label>
          <input
            id="tags"
            className="input"
            list="tags-list"
            value={form.tags}
            onChange={(e) => update('tags')(e.target.value)}
            autoComplete="off"
            aria-describedby="tags-hint"
          />
          <datalist id="tags-list">
            {allTags.map(({ tag }) => (
              <option key={tag.id} value={tag.name} />
            ))}
          </datalist>
          <p id="tags-hint" className="field__hint">
            {t('lemmaForm.tagsHint')}
          </p>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="notes">
            {t('lemma.notes')}
          </label>
          <textarea
            id="notes"
            className="input"
            rows={3}
            value={form.notes}
            onChange={(e) => update('notes')(e.target.value)}
          />
        </div>

        {!editing && <p className="field__hint">{t('lemmaForm.afterSaveHint')}</p>}

        {duplicates.length > 0 && (
          <div className="alert" role="alert">
            <p>
              <strong>{t('lemmaForm.duplicateTitle')}</strong>{' '}
              {t('lemmaForm.duplicateText')}
            </p>
            <ul>
              {duplicates.map((d) => (
                <li key={d.id}>
                  <Link to={`/archivio/lemma/${d.id}`}>
                    <span className="hanzi" lang="zh-CN">
                      {d.simplified}
                    </span>{' '}
                    {d.pinyin} — {d.meaningsIt[0]}
                    {d.archived ? ` (${t('archive.archived')})` : ''}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="toolbar">
              <button
                type="button"
                className="button"
                disabled={saving}
                onClick={() => void save(toInput(form))}
              >
                {t('lemmaForm.saveAnyway')}
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setDuplicates([])}
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}

        <div className="toolbar">
          <button type="submit" className="button" disabled={saving}>
            {t('common.save')}
          </button>
          <Link
            to={editing ? `/archivio/lemma/${id}` : '/archivio'}
            className="button button--secondary"
          >
            {t('common.cancel')}
          </Link>
        </div>
      </form>
    </section>
  );
}
