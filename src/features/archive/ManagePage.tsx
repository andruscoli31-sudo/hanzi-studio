// Gestione di categorie (un livello padre-figlio) e tag: creare, rinominare, eliminare con conferma.
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pencil, Trash2 } from 'lucide-react';
import { useData, useRepoQuery } from '../../app/DataContext';
import { categoryTree } from './labels';

function RenameForm({
  initial,
  label,
  onSave,
  onCancel,
}: {
  initial: string;
  label: string;
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  return (
    <form
      className="inline-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return setError(t('errors.nameRequired'));
        onSave(value).catch((err: Error) =>
          setError(
            err.message === 'TAG_EXISTS' ? t('errors.tagExists') : t('errors.generic'),
          ),
        );
      }}
    >
      <input
        className="input"
        aria-label={label}
        value={value}
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={error ? true : undefined}
      />
      <button type="submit" className="button">
        {t('common.save')}
      </button>
      <button type="button" className="button button--secondary" onClick={onCancel}>
        {t('common.cancel')}
      </button>
      {error && (
        <span className="field__error" role="alert">
          {error}
        </span>
      )}
    </form>
  );
}

export function ManagePage() {
  const { t } = useTranslation();
  const { repo } = useData();
  const { data: categories = [] } = useRepoQuery((r) => r.listCategories(), []);
  const { data: tags = [] } = useRepoQuery((r) => r.listTags(), []);
  const [editing, setEditing] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catParent, setCatParent] = useState('');
  const [tagName, setTagName] = useState('');
  const [error, setError] = useState<{ cat?: string; tag?: string }>({});

  const addCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return setError({ cat: t('errors.nameRequired') });
    await repo.createCategory(catName, catParent || null);
    setCatName('');
    setError({});
  };
  const addTag = async (e: FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return setError({ tag: t('errors.nameRequired') });
    await repo.createTag(tagName);
    setTagName('');
    setError({});
  };

  return (
    <section>
      <p>
        <Link className="back-link" to="/archivio">
          ← {t('lemma.backToArchive')}
        </Link>
      </p>
      <h1>{t('manage.title')}</h1>

      <section className="card" aria-labelledby="cat-title">
        <h2 id="cat-title">{t('manage.categories')}</h2>
        <p className="muted">{t('manage.categoriesHint')}</p>
        {categories.length === 0 && <p className="muted">{t('manage.noCategories')}</p>}
        <ul className="plain-list manage-list">
          {categoryTree(categories).map(({ category, count, depth }) => (
            <li key={category.id} className={depth ? 'manage-list__child' : ''}>
              {editing === category.id ? (
                <RenameForm
                  initial={category.name}
                  label={t('manage.renameCategory', { name: category.name })}
                  onCancel={() => setEditing(null)}
                  onSave={async (name) => {
                    await repo.renameCategory(category.id, name);
                    setEditing(null);
                  }}
                />
              ) : (
                <>
                  <span>
                    {category.name}{' '}
                    <span className="muted small">
                      ({t('manage.lemmaCount', { count })})
                    </span>
                  </span>
                  <span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('manage.renameCategory', { name: category.name })}
                      onClick={() => setEditing(category.id)}
                    >
                      <Pencil aria-hidden="true" size={18} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('manage.deleteCategory', { name: category.name })}
                      onClick={() => {
                        if (
                          window.confirm(
                            t('manage.confirmDeleteCategory', {
                              name: category.name,
                              count,
                            }),
                          )
                        ) {
                          void repo.deleteCategory(category.id);
                        }
                      }}
                    >
                      <Trash2 aria-hidden="true" size={18} />
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
        <form className="inline-form" onSubmit={(e) => void addCategory(e)} noValidate>
          <label className="sr-only" htmlFor="new-cat">
            {t('manage.newCategory')}
          </label>
          <input
            id="new-cat"
            className="input"
            placeholder={t('manage.newCategory')}
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            aria-invalid={error.cat ? true : undefined}
          />
          <label className="sr-only" htmlFor="new-cat-parent">
            {t('manage.parent')}
          </label>
          <select
            id="new-cat-parent"
            className="input"
            value={catParent}
            onChange={(e) => setCatParent(e.target.value)}
          >
            <option value="">{t('manage.noParent')}</option>
            {categories
              .filter((c) => !c.category.parentId)
              .map(({ category }) => (
                <option key={category.id} value={category.id}>
                  {t('manage.insideOf', { name: category.name })}
                </option>
              ))}
          </select>
          <button type="submit" className="button">
            {t('manage.add')}
          </button>
          {error.cat && (
            <span className="field__error" role="alert">
              {error.cat}
            </span>
          )}
        </form>
      </section>

      <section className="card" aria-labelledby="tag-title">
        <h2 id="tag-title">{t('manage.tags')}</h2>
        <p className="muted">{t('manage.tagsHint')}</p>
        {tags.length === 0 && <p className="muted">{t('manage.noTags')}</p>}
        <ul className="plain-list manage-list">
          {tags.map(({ tag, count }) => (
            <li key={tag.id}>
              {editing === tag.id ? (
                <RenameForm
                  initial={tag.name}
                  label={t('manage.renameTag', { name: tag.name })}
                  onCancel={() => setEditing(null)}
                  onSave={async (name) => {
                    await repo.renameTag(tag.id, name);
                    setEditing(null);
                  }}
                />
              ) : (
                <>
                  <span>
                    #{tag.name}{' '}
                    <span className="muted small">
                      ({t('manage.lemmaCount', { count })})
                    </span>
                  </span>
                  <span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('manage.renameTag', { name: tag.name })}
                      onClick={() => setEditing(tag.id)}
                    >
                      <Pencil aria-hidden="true" size={18} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('manage.deleteTag', { name: tag.name })}
                      onClick={() => {
                        if (
                          window.confirm(
                            t('manage.confirmDeleteTag', { name: tag.name, count }),
                          )
                        ) {
                          void repo.deleteTag(tag.id);
                        }
                      }}
                    >
                      <Trash2 aria-hidden="true" size={18} />
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
        <form className="inline-form" onSubmit={(e) => void addTag(e)} noValidate>
          <label className="sr-only" htmlFor="new-tag">
            {t('manage.newTag')}
          </label>
          <input
            id="new-tag"
            className="input"
            placeholder={t('manage.newTag')}
            value={tagName}
            onChange={(e) => setTagName(e.target.value)}
            aria-invalid={error.tag ? true : undefined}
          />
          <button type="submit" className="button">
            {t('manage.add')}
          </button>
          {error.tag && (
            <span className="field__error" role="alert">
              {error.tag}
            </span>
          )}
        </form>
      </section>
    </section>
  );
}
