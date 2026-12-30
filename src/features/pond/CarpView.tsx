// Vista «Carpa»: nome, forma, avanzamento con le perle, traguardo, oggetti indossati e, da drago, l'avannotto nuovo.
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pencil, X } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import {
  FORM_INFO,
  MASCOT_NAME,
  PEARLS,
  canRetarget,
  cleanName,
} from '../../core/pond/mascot';
import type { MascotForm, TargetLevel } from '../../core/pond/mascot';
import { ITEMS, isWorn, toggleItem } from '../../core/pond/shop';
import type { PondState } from '../../data/pond';
import { accessoryArt } from './art';
import { LevelPicker } from './LevelPicker';
import { Art } from './Mascot';
import type { Occasion } from './phrases';
import { useLevelName } from './usePond';

interface Props {
  pond: PondState;
  onSpeak: (occasion: Occasion) => void;
}

export function CarpView({ pond, onSpeak }: Props) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { current, progress, look } = pond;
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(current.name);
  const info = FORM_INFO[progress.form];
  const worn = ITEMS.filter((i) => !['decor', 'scene'].includes(i.slot)).filter((i) =>
    isWorn(look, i),
  );

  const rename = async (e: FormEvent) => {
    e.preventDefault();
    const clean = cleanName(name);
    if (!clean) return;
    if (clean !== current.name) {
      await repo.pond.rename(clean);
      onSpeak('gift');
    }
    setRenaming(false);
  };

  return (
    <div className="carp-view">
      <header className="carp-view__head">
        {renaming ? (
          <form className="carp-view__rename" onSubmit={(e) => void rename(e)}>
            <label className="field">
              <span>{t('pond.carp.name')}</span>
              <input
                className="input"
                value={name}
                maxLength={MASCOT_NAME.max}
                autoComplete="off"
                autoFocus
                aria-describedby="name-hint"
                onChange={(e) => setName(e.target.value)}
              />
              <small id="name-hint" className="muted">
                {t('pond.carp.nameHint')}
              </small>
            </label>
            <div className="toolbar">
              <button type="submit" className="button" disabled={!cleanName(name)}>
                {t('pond.carp.save')}
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => {
                  setName(current.name);
                  setRenaming(false);
                }}
              >
                {t('pond.carp.cancel')}
              </button>
            </div>
          </form>
        ) : (
          <h2>
            {current.name}
            <button
              type="button"
              className="icon-button"
              aria-label={t('pond.carp.rename')}
              title={t('pond.carp.rename')}
              onClick={() => setRenaming(true)}
            >
              <Pencil aria-hidden="true" size={18} />
            </button>
          </h2>
        )}
        <p className="carp-view__form">
          <span lang="zh-CN" className="hanzi">
            {info.zh}
          </span>
          <Pinyin text={info.pinyin} />
          <span>{t(`pond.form.${progress.form}`)}</span>
        </p>
      </header>

      <ProgressBox pond={pond} />
      {pond.hatch.length > 0 && <Hatch pond={pond} onSpeak={onSpeak} />}
      <Target pond={pond} />

      <section className="card" aria-labelledby="worn-title">
        <h3 id="worn-title">{t('pond.carp.worn')}</h3>
        {worn.length ? (
          <ul className="worn">
            {worn.map((item) => (
              <li key={item.id}>
                {item.slot === 'livery' ? null : (
                  <Art name={accessoryArt(item.id, 'carp')} />
                )}
                <span>
                  <span lang="zh-CN" className="hanzi">
                    {item.zh}
                  </span>{' '}
                  {t(`pond.item.${item.id}`)}
                </span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t('pond.carp.remove', { item: t(`pond.item.${item.id}`) })}
                  onClick={() => void repo.pond.setLook(toggleItem(look, item, false))}
                >
                  <X aria-hidden="true" size={18} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('pond.carp.nothing')}</p>
        )}
        <Link to="/stagno?vista=negozio">{t('pond.carp.toShop')}</Link>
      </section>
    </div>
  );
}

const MARKS: MascotForm[] = ['carp', 'whiskered', 'dragon'];

/** Le venti perle, con un segno dove cambia la forma. */
export function PearlBar({ pearls }: { pearls: number }) {
  const marks = new Set(MARKS.map((f) => Math.round(FORM_INFO[f].share * PEARLS)));
  return (
    <span className="pearls" aria-hidden="true">
      {Array.from({ length: PEARLS }, (_, i) => (
        <span key={i} data-on={i < pearls} data-mark={marks.has(i + 1)} />
      ))}
    </span>
  );
}

function ProgressBox({ pond }: { pond: PondState }) {
  const { t } = useTranslation();
  const { progress } = pond;
  const { form, next, missing } = progress;
  const line = !next
    ? t(form === 'gold' ? 'pond.carp.arrivedGold' : 'pond.carp.arrived')
    : next === 'gold' && missing === 0
      ? t('pond.carp.goldWait')
      : t('pond.carp.missing', { count: missing, form: t(`pond.form.${next}`) });
  return (
    <section className="card carp-progress" aria-labelledby="progress-title">
      <h3 id="progress-title" className="visually-hidden">
        {t('pond.carp.progress')}
      </h3>
      <p className="carp-progress__line" data-testid="carp-missing">
        {line}
      </p>
      <PearlBar pearls={progress.pearls} />
      <p className="muted small">
        {t('pond.carp.share', { best: progress.best, size: progress.size })}
        <span className="visually-hidden">
          {' '}
          · {t('pond.carp.pearls', { count: progress.pearls })}
        </span>
      </p>
      <p className="muted small">{t('pond.carp.what')}</p>
    </section>
  );
}

function Target({ pond }: { pond: PondState }) {
  const { t } = useTranslation();
  const { repo } = useData();
  const levelName = useLevelName();
  const { current, levels } = pond;
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<TargetLevel>(current.level);
  const options = levels.filter(
    (o) => o.level === current.level || (o.allowed && canRetarget(current, o.level)),
  );
  const fry = pond.progress.form === 'fry';
  return (
    <section className="card" aria-labelledby="target-title">
      <h3 id="target-title">{t('pond.carp.target')}</h3>
      <p className="carp-target">{levelName(current.level)}</p>
      <p className="muted small">
        {t(
          options.length < 2
            ? 'pond.carp.noHigher'
            : fry
              ? 'pond.carp.targetFry'
              : 'pond.carp.targetUp',
        )}
      </p>
      {open ? (
        <>
          <LevelPicker
            options={options.map((o) => ({ ...o, allowed: true }))}
            value={level}
            current={current.level}
            onChange={setLevel}
          />
          <div className="toolbar">
            <button
              type="button"
              className="button"
              disabled={level === current.level}
              onClick={() => void repo.pond.setLevel(level).then(() => setOpen(false))}
            >
              {t('pond.carp.save')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => {
                setLevel(current.level);
                setOpen(false);
              }}
            >
              {t('pond.carp.cancel')}
            </button>
          </div>
        </>
      ) : (
        options.length > 1 && (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => {
              setLevel(current.level);
              setOpen(true);
            }}
          >
            {t('pond.carp.change')}
          </button>
        )
      )}
    </section>
  );
}

/** Da drago: nasce un avannotto con un traguardo più alto. Si può rimandare quanto si vuole. */
function Hatch({ pond, onSpeak }: Props) {
  const { t } = useTranslation();
  const { repo } = useData();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<TargetLevel>(pond.hatch[0].level);
  const [name, setName] = useState<string>(MASCOT_NAME.default);
  const [busy, setBusy] = useState(false);
  const hatch = async () => {
    setBusy(true);
    try {
      await repo.pond.hatch({ name: cleanName(name) ?? undefined, level });
      onSpeak('greet');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card hatch" aria-labelledby="hatch-title">
      <h3 id="hatch-title">{t('pond.hatch.title')}</h3>
      <p>{t('pond.hatch.text', { name: pond.current.name })}</p>
      {open ? (
        <>
          <LevelPicker options={pond.hatch} value={level} onChange={setLevel} />
          <label className="field">
            <span>{t('pond.hatch.name')}</span>
            <input
              className="input"
              value={name}
              maxLength={MASCOT_NAME.max}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="toolbar">
            <button
              type="button"
              className="button"
              disabled={busy || !cleanName(name)}
              onClick={() => void hatch()}
            >
              {t('pond.hatch.confirm')}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setOpen(false)}
            >
              {t('pond.carp.cancel')}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="button" onClick={() => setOpen(true)}>
          {t('pond.hatch.start')}
        </button>
      )}
    </section>
  );
}
