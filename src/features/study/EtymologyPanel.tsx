// Anatomia del carattere nell'approfondimento: caselle per carattere della parola; per ciascuno si vedono la scomposizione semplificata e, se esiste, quella tradizionale.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as OpenCC from 'opencc-js';
import { TonedPinyin } from '../../app/Pinyin';

/** [tipo, fonetico, semantico, indizio, decomposizione, pinyin, significato] per carattere (Make Me a Hanzi). */
type Entry = [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
];
type Index = Record<string, Entry | string>;

let cache: Index | null = null;
let loading: Promise<Index> | null = null;

/** L'indice (circa 1 MB) si carica una sola volta, quando si apre la sezione. */
function loadIndex(): Promise<Index> {
  if (cache) return Promise.resolve(cache);
  loading ??= import('../../data/etymology.generated.json').then((m) => {
    cache = m.default as unknown as Index;
    return cache;
  });
  return loading;
}

const toTraditional = OpenCC.Converter({ from: 'cn', to: 't' });
/** Caratteri di descrizione della struttura (IDS, U+2FF0–U+2FFF) e segnaposto da togliere. */
const isStructure = (ch: string) => /[\u2FF0-\u2FFF]/.test(ch) || ch === '？';
const entryOf = (index: Index, ch: string): Entry | null => {
  const e = index[ch];
  return Array.isArray(e) ? e : null;
};

function Casella({
  ch,
  active,
  onPick,
}: {
  ch: string;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={`anatomy__box hanzi${active ? ' anatomy__box--on' : ''}`}
      lang="zh-CN"
      aria-pressed={active}
      onClick={onPick}
    >
      {ch}
    </button>
  );
}

/** Un componente con il suo carattere, il pinyin e il significato dall'indice. */
function Parte({
  ch,
  index,
  role,
  explain,
}: {
  ch: string;
  index: Index;
  role: string;
  explain: string;
}) {
  const entry = entryOf(index, ch);
  return (
    <div className="anatomy__part">
      <span className="anatomy__part-char hanzi" lang="zh-CN">
        {ch}
      </span>
      <div className="anatomy__part-text">
        <span className="anatomy__label">{role}</span>
        {entry?.[5] && <span className="anatomy__sub">{entry[5]}</span>}
        {entry?.[6] && <span className="anatomy__def">{entry[6]}</span>}
        <span className="anatomy__explain muted small">{explain}</span>
      </div>
    </div>
  );
}

/** Scomposizione di una singola forma (semplificata o tradizionale). */
function Forma({
  label,
  ch,
  entry,
  index,
}: {
  label: string;
  ch: string;
  entry: Entry;
  index: Index;
}) {
  const { t } = useTranslation();
  const [type, phonetic, semantic, hint, decomposition, pinyin, definition] = entry;
  const parts =
    type === 'ideographic' && decomposition
      ? [...decomposition].filter((c) => !isStructure(c) && /\p{Script=Han}/u.test(c))
      : [];

  return (
    <section className="anatomy__forma" aria-label={label}>
      <span className="anatomy__forma-label">{label}</span>
      <div className="anatomy__head">
        <span className="anatomy__big hanzi" lang="zh-CN">
          {ch}
        </span>
        <div>
          {pinyin && <TonedPinyin text={pinyin} />}
          {definition && <p className="anatomy__def">{definition}</p>}
        </div>
      </div>

      {type === 'pictophonetic' && semantic && phonetic && (
        <div className="anatomy__equation" aria-label={t('deepen.anatomy.equation')}>
          <figure className="anatomy__eq-part anatomy__eq-part--sem">
            <span className="hanzi" lang="zh-CN">
              {semantic}
            </span>
            <figcaption>{t('deepen.anatomy.semantic')}</figcaption>
          </figure>
          <span className="anatomy__eq-op">+</span>
          <figure className="anatomy__eq-part anatomy__eq-part--pho">
            <span className="hanzi" lang="zh-CN">
              {phonetic}
            </span>
            <figcaption>
              {t('deepen.anatomy.phonetic')}
              {entryOf(index, phonetic)?.[5] && <em> {entryOf(index, phonetic)?.[5]}</em>}
            </figcaption>
          </figure>
          <span className="anatomy__eq-op">=</span>
          <figure className="anatomy__eq-result">
            <span className="hanzi" lang="zh-CN">
              {ch}
            </span>
          </figure>
        </div>
      )}

      <h3 className="anatomy__h">{t('deepen.anatomy.components')}</h3>
      <div className="anatomy__parts">
        {type === 'pictophonetic' && semantic && phonetic && (
          <>
            <Parte
              ch={semantic}
              index={index}
              role={t('deepen.anatomy.semantic')}
              explain={t('deepen.anatomy.semanticExplain')}
            />
            <Parte
              ch={phonetic}
              index={index}
              role={t('deepen.anatomy.phonetic')}
              explain={t('deepen.anatomy.phoneticExplain')}
            />
          </>
        )}
        {parts.map((c, k) => (
          <Parte
            key={`${c}-${k}`}
            ch={c}
            index={index}
            role={t('deepen.anatomy.part')}
            explain={t('deepen.anatomy.partExplain')}
          />
        ))}
        {type === 'pictographic' && (
          <p className="muted">{t('deepen.anatomy.pictographic')}</p>
        )}
      </div>

      {type && (
        <p className="anatomy__type">
          <span className="anatomy__chip">{t(`deepen.anatomy.types.${type}`)}</span>
          {hint && (
            <span className="anatomy__hint">{t('deepen.anatomy.hint', { hint })}</span>
          )}
        </p>
      )}
    </section>
  );
}

export function EtymologyPanel({ word }: { word: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState<Index | null>(cache);
  const [picked, setPicked] = useState(0);
  const [script, setScript] = useState<'simp' | 'trad'>('simp');
  const chars = useMemo(() => [...word].filter((c) => /\p{Script=Han}/u.test(c)), [word]);

  useEffect(() => {
    let alive = true;
    void loadIndex().then((idx) => {
      if (alive) setIndex(idx);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (chars.length === 0) return null;
  if (!index) return <p className="muted small">{t('common.loading')}</p>;
  const i = Math.min(picked, chars.length - 1);
  const current = chars[i];
  const trad = toTraditional(current);
  const simpEntry = entryOf(index, current);
  const tradEntry = trad !== current ? entryOf(index, trad) : null;
  // Niente sezione se il carattere non ha dati in nessuna delle due forme.
  if (!simpEntry && !tradEntry) return null;

  return (
    <div className="anatomy" data-testid="anatomy">
      <h2 className="deepen__h">{t('deepen.anatomy.title')}</h2>
      <div className="anatomy__boxes" role="group" aria-label={t('deepen.anatomy.boxes')}>
        {chars.map((c, k) => (
          <Casella
            key={`${c}-${k}`}
            ch={c}
            active={k === i}
            onPick={() => setPicked(k)}
          />
        ))}
      </div>

      {tradEntry && (
        <div
          className="anatomy__switch"
          role="group"
          aria-label={t('deepen.anatomy.script')}
        >
          <button
            type="button"
            className={`anatomy__switch-btn${script === 'simp' ? ' anatomy__switch-btn--on' : ''}`}
            aria-pressed={script === 'simp'}
            onClick={() => setScript('simp')}
          >
            {t('deepen.anatomy.simplified')}
          </button>
          <button
            type="button"
            className={`anatomy__switch-btn${script === 'trad' ? ' anatomy__switch-btn--on' : ''}`}
            aria-pressed={script === 'trad'}
            onClick={() => setScript('trad')}
          >
            {t('deepen.anatomy.traditional')}
          </button>
        </div>
      )}
      {script === 'trad' && tradEntry ? (
        <Forma
          label={t('deepen.anatomy.traditional')}
          ch={trad}
          entry={tradEntry}
          index={index}
        />
      ) : (
        simpEntry && (
          <Forma
            label={t('deepen.anatomy.simplified')}
            ch={current}
            entry={simpEntry}
            index={index}
          />
        )
      )}

      <p className="anatomy__source small muted">
        {t('deepen.anatomy.source')}{' '}
        <Link to="/impostazioni#licenze">{t('deepen.anatomy.readLicenses')}</Link>
      </p>
    </div>
  );
}
