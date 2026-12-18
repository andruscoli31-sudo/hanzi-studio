// Anatomia del carattere nell'approfondimento: una casella per carattere della parola; toccandola si vedono componenti e significato.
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
  const e = index[ch];
  const entry = Array.isArray(e) ? e : null;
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

export function EtymologyPanel({ word }: { word: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState<Index | null>(cache);
  const [script, setScript] = useState<'simp' | 'trad'>('simp');
  const [picked, setPicked] = useState(0);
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
  // Niente sezione se il carattere non ha dati: nessuna schermata vuota.
  const probe = chars[Math.min(picked, chars.length - 1)];
  if (!Array.isArray(index[toTraditional(probe)]) && !Array.isArray(index[probe]))
    return null;

  const i = Math.min(picked, chars.length - 1);
  const current = chars[i];
  const shown = (c: string) => (script === 'trad' ? toTraditional(c) : c);
  // La storia del carattere sta spesso nella forma tradizionale: se esiste, quella ha la voce.
  const traditionalForm = toTraditional(current);
  const e = Array.isArray(index[traditionalForm])
    ? index[traditionalForm]
    : index[current];
  const entry = Array.isArray(e) ? e : null;
  const [type, phonetic, semantic, hint, decomposition, pinyin, definition] = entry ?? [];

  const parts =
    type === 'ideographic' && decomposition
      ? [...decomposition].filter((c) => !isStructure(c) && /\p{Script=Han}/u.test(c))
      : [];

  return (
    <div className="anatomy" data-testid="anatomy">
      <h2 className="deepen__h">{t('deepen.anatomy.title')}</h2>
      <div className="anatomy__toolbar">
        <div
          className="anatomy__boxes"
          role="group"
          aria-label={t('deepen.anatomy.boxes')}
        >
          {chars.map((c, k) => (
            <Casella
              key={`${c}-${k}`}
              ch={shown(c)}
              active={k === i}
              onPick={() => setPicked(k)}
            />
          ))}
        </div>
        <div
          className="anatomy__script"
          role="group"
          aria-label={t('deepen.anatomy.script')}
        >
          <button
            type="button"
            aria-pressed={script === 'simp'}
            onClick={() => setScript('simp')}
          >
            {t('deepen.anatomy.simplified')}
          </button>
          <button
            type="button"
            aria-pressed={script === 'trad'}
            onClick={() => setScript('trad')}
          >
            {t('deepen.anatomy.traditional')}
          </button>
        </div>
      </div>

      <div className="anatomy__head">
        <span className="anatomy__big hanzi" lang="zh-CN">
          {shown(current)}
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
              {index[phonetic] &&
                Array.isArray(index[phonetic]) &&
                (index[phonetic] as Entry)[5] && (
                  <em> {(index[phonetic] as Entry)[5]}</em>
                )}
            </figcaption>
          </figure>
          <span className="anatomy__eq-op">=</span>
          <figure className="anatomy__eq-result">
            <span className="hanzi" lang="zh-CN">
              {shown(current)}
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

      <p className="anatomy__source small muted">
        {t('deepen.anatomy.source')}{' '}
        <Link to="/impostazioni#licenze">{t('deepen.anatomy.readLicenses')}</Link>
      </p>
    </div>
  );
}
