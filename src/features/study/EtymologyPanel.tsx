// Anatomia del carattere nell'approfondimento: componenti (semantico e fonetico) con il loro suono, tipo di composizione e fonte.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** [tipo, fonetico, semantico, indizio, decomposizione, pinyin del fonetico] dal dizionario Make Me a Hanzi. */
type Entry = [
  string,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
];
type Index = Record<string, Entry | string>;

let cache: Index | null = null;
let loading: Promise<Index> | null = null;

/** Carica l'indice una sola volta (circa 600 KB, separato dal resto dell'app). */
function loadIndex(): Promise<Index> {
  if (cache) return Promise.resolve(cache);
  loading ??= import('../../data/etymology.generated.json').then((m) => {
    cache = m.default as unknown as Index;
    return cache;
  });
  return loading;
}

/** Caratteri di descrizione della struttura (IDS, U+2FF0–U+2FFF) da togliere. */
const isOperator = (ch: string) => /[\u2FF0-\u2FFF]/.test(ch) || ch === '？';

function Tile({ ch, label, sub }: { ch: string; label: string; sub?: string | null }) {
  return (
    <figure className="anatomy__tile">
      <span className="anatomy__char hanzi" lang="zh-CN">
        {ch}
      </span>
      <figcaption>
        <span className="anatomy__label">{label}</span>
        {sub && <span className="anatomy__sub">{sub}</span>}
      </figcaption>
    </figure>
  );
}

export function EtymologyPanel({ character }: { character: string }) {
  const { t } = useTranslation();
  const [entry, setEntry] = useState<Entry | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    void loadIndex().then((idx) => {
      const e = idx[character];
      if (alive) setEntry(Array.isArray(e) ? e : null);
    });
    return () => {
      alive = false;
    };
  }, [character]);

  if (entry === undefined) return <p className="muted small">{t('common.loading')}</p>;
  if (entry === null) return <p className="muted">{t('deepen.anatomy.none')}</p>;

  const [type, phonetic, semantic, hint, decomposition, phoneticPinyin] = entry;

  return (
    <div className="anatomy" data-testid="anatomy">
      <div className="anatomy__composition">
        {type === 'pictophonetic' && semantic && phonetic ? (
          <>
            <Tile ch={semantic} label={t('deepen.anatomy.semantic')} />
            <span className="anatomy__op" aria-hidden="true">
              +
            </span>
            <Tile
              ch={phonetic}
              label={t('deepen.anatomy.phonetic')}
              sub={phoneticPinyin}
            />
          </>
        ) : type === 'ideographic' && decomposition ? (
          [...decomposition]
            .filter((c) => !isOperator(c))
            .map((c, i) => (
              <Tile key={`${c}-${i}`} ch={c} label={t('deepen.anatomy.part')} />
            ))
        ) : (
          <Tile ch={character} label={t('deepen.anatomy.pictogram')} />
        )}
      </div>

      <p className="anatomy__type">
        <span className="anatomy__chip">{t(`deepen.anatomy.types.${type}`)}</span>
        {hint && (
          <span className="anatomy__hint">{t('deepen.anatomy.hint', { hint })}</span>
        )}
      </p>

      <p className="anatomy__source small muted">{t('deepen.anatomy.source')}</p>
    </div>
  );
}
