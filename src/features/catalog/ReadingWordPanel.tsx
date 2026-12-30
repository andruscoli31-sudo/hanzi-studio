// Scheda di una parola toccata in un dialogo o testo del catalogo: significato e «Salva», senza aprire il lettore.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Plus, X } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { usePreferences } from '../../app/PreferencesProvider';
import type { CatalogLemma } from '../../core/catalogo';
import type { Lemma } from '../../core/model';
import { AddWordPanel } from '../immersion/ReaderView';

interface Props {
  word: string;
  /** La parola in archivio, se c'è già. */
  lemma?: Lemma;
  /** La parola del catalogo, se c'è: si salva già completa. */
  entry?: CatalogLemma;
  archived: boolean;
  onClose: () => void;
}

export function ReadingWordPanel({ word, lemma, entry, archived, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { repo } = useData();
  const { showPinyin } = usePreferences();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);

  if (adding && !lemma)
    return (
      <AddWordPanel word={word} onClose={onClose} onAdded={() => setAdding(false)} />
    );

  const source = lemma ?? entry;
  const meaning = source
    ? (i18n.language.startsWith('en') && source.meaningsEn?.length
        ? source.meaningsEn
        : source.meaningsIt
      ).join('; ')
    : '';
  const save = async () => {
    if (!entry) return setAdding(true);
    setBusy(true);
    setFailed(false);
    try {
      await repo.addCatalogWords([entry]);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside
      className="reader__panel card"
      role="dialog"
      aria-label={t('reader.panel.title', { word })}
      data-testid="reading-word"
    >
      <button
        type="button"
        className="icon-button reader__panel-close"
        onClick={onClose}
        aria-label={t('reader.panel.close')}
      >
        <X aria-hidden="true" />
      </button>
      <p className="reader__panel-hanzi hanzi" lang="zh-CN">
        {word}
      </p>
      {showPinyin && source?.pinyin && <Pinyin text={source.pinyin} />}
      {meaning && <p>{meaning}</p>}
      {lemma ? (
        <>
          <p className="status--ok" role="status">
            <Check aria-hidden="true" size={18} /> {t('catalog.known')}
          </p>
          <Link to={`/archivio/lemma/${lemma.id}`}>{t('reader.panel.open')}</Link>
        </>
      ) : archived ? (
        <p>{t('catalog.knownArchived')}</p>
      ) : (
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => void save()}
        >
          <Plus aria-hidden="true" size={18} /> {t('catalog.saveWord')}
        </button>
      )}
      {failed && <p role="alert">{t('catalog.failed')}</p>}
    </aside>
  );
}
