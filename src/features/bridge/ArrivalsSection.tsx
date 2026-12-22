// «In arrivo da Interactive»: parole e frasi incontrate, da accettare, completare o scartare, anche tutte insieme.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Pencil, X } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import { useBridgeQuery } from '../../app/useBridge';
import { errorMessage } from '../../core/errorMessage';
import type { ArrivalEdit } from '../../core/bridge';
import { meaningText } from '../../core/lemmaText';
import { parsePinyin } from '../../core/pinyin';
import type { PendingArrival } from '../../data/bridge';
import { MoonGate } from './InteractiveLink';
import { SourceLine } from './SourceLine';

const FIRST_PAGE = 20;
interface Done {
  text: string;
  /** Arrivi scartati, per poterli riprendere. */
  undo?: string[];
}

export function ArrivalsSection({ focus }: { focus: boolean }) {
  const { t } = useTranslation();
  const { bridge } = useData();
  const pending = useBridgeQuery((b) => b.pending(), []);
  const [edits, setEdits] = useState<Record<string, Partial<ArrivalEdit>>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [limit, setLimit] = useState(FIRST_PAGE);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState('');
  const ref = useRef<HTMLElement>(null);

  const ready = pending !== undefined;
  // Arrivando da Interactive si apre direttamente qui.
  useEffect(() => {
    if (focus && ready) ref.current?.scrollIntoView({ block: 'start' });
  }, [focus, ready]);

  if (!pending) return null;
  if (!pending.length && !done && !focus) return null;

  const editOf = (p: PendingArrival): ArrivalEdit => ({
    ...p.proposal,
    ...edits[p.group.chiave],
  });
  const change = (key: string, patch: Partial<ArrivalEdit>) =>
    setEdits((e) => ({ ...e, [key]: { ...e[key], ...patch } }));

  const act = async (work: () => Promise<Done>) => {
    setBusy(true);
    setError('');
    try {
      setDone(await work());
      setPicked({});
    } catch (e) {
      setError(t('bridge.arrivals.error', { message: errorMessage(e) }));
    } finally {
      setBusy(false);
    }
  };
  const accept = (items: PendingArrival[], asExample = false) =>
    act(async () => {
      await bridge.accept(
        items.map((arrival) => ({ arrival, edit: editOf(arrival), asExample })),
      );
      return {
        text:
          items.length === 1
            ? t(
                items[0].match || asExample
                  ? 'bridge.arrivals.doneContext'
                  : 'bridge.arrivals.doneOne',
                { zh: items[0].group.zh },
              )
            : t('bridge.arrivals.doneMany', { count: items.length }),
      };
    });
  const discard = (items: PendingArrival[]) =>
    act(async () => {
      const undo = items.flatMap((p) => p.group.arrivi.map((a) => a.id));
      await bridge.discard(undo);
      return { text: t('bridge.arrivals.discarded', { count: items.length }), undo };
    });

  const chosen = pending.filter((p) => picked[p.group.chiave]);
  const target = chosen.length ? chosen : pending;

  return (
    <section
      ref={ref}
      className="arrivals"
      aria-labelledby="arrivals-title"
      data-testid="arrivals"
    >
      <header className="arrivals__head">
        <MoonGate size={34} />
        <div>
          <h2 id="arrivals-title">
            {t('bridge.arrivals.title')} <b>{pending.length}</b>
          </h2>
          <p className="muted small">
            {t(pending.length ? 'bridge.arrivals.intro' : 'bridge.arrivals.empty')}
          </p>
        </div>
      </header>

      {pending.length > 1 && (
        <div className="arrivals__all">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => void accept(target)}
          >
            <Check aria-hidden="true" size={18} />{' '}
            {chosen.length
              ? t('bridge.arrivals.acceptSome', { count: chosen.length })
              : t('bridge.arrivals.acceptAll')}
          </button>
          <button
            type="button"
            className="button button--secondary"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  t('bridge.arrivals.confirmDiscard', { count: target.length }),
                )
              )
                void discard(target);
            }}
          >
            {chosen.length
              ? t('bridge.arrivals.discardSome', { count: chosen.length })
              : t('bridge.arrivals.discardAll')}
          </button>
        </div>
      )}

      <div role="status" aria-live="polite" className="arrivals__status">
        {done && (
          <p>
            {done.text}{' '}
            {done.undo && (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  const ids = done.undo as string[];
                  void bridge.restore(ids).then(() => setDone(null));
                }}
              >
                {t('bridge.arrivals.undo')}
              </button>
            )}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="field__error">
          {error}
        </p>
      )}

      <ul className="plain-list arrivals__list">
        {pending.slice(0, limit).map((p) => {
          const { group, match, inSentence } = p;
          const key = group.chiave;
          const edit = editOf(p);
          const gloss = group.arrivi.find((a) => a.glossaEn)?.glossaEn;
          const badPinyin = edit.pinyin.trim() !== '' && !parsePinyin(edit.pinyin).valid;
          const phrase = group.tipo === 'frase';
          return (
            <li key={key} className="arrival" data-testid="arrival">
              <div className="arrival__top">
                {pending.length > 1 && (
                  <input
                    type="checkbox"
                    aria-label={t('bridge.arrivals.select', { zh: group.zh })}
                    checked={!!picked[key]}
                    onChange={(e) => setPicked({ ...picked, [key]: e.target.checked })}
                  />
                )}
                <div className="arrival__word">
                  <h3 className={`hanzi${phrase ? ' arrival__phrase' : ''}`} lang="zh-CN">
                    {group.zh}
                  </h3>
                  {edit.pinyin && !badPinyin && <Pinyin text={edit.pinyin} />}
                  {match ? (
                    <p className="arrival__known">
                      {t('bridge.arrivals.known')}{' '}
                      <Link to={`/archivio/lemma/${match.id}`}>
                        {meaningText(match) || t('bridge.arrivals.openCard')}
                      </Link>
                    </p>
                  ) : (
                    <>
                      {edit.meaning && <p className="arrival__it">{edit.meaning}</p>}
                      {gloss && !edit.meaning && (
                        <p className="arrival__en">
                          <span className="arrival__lang">
                            {t('bridge.arrivals.english')}
                          </span>{' '}
                          <span lang="en">{gloss}</span>
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              {open[key] && !match && (
                <div className="arrival__edit">
                  <label className="field">
                    <span className="field__label">{t('bridge.arrivals.pinyin')}</span>
                    <input
                      className="input"
                      value={edit.pinyin}
                      autoCapitalize="none"
                      aria-invalid={badPinyin}
                      onChange={(e) => change(key, { pinyin: e.target.value })}
                    />
                    {badPinyin && (
                      <span className="field__error">{t('errors.pinyinInvalid')}</span>
                    )}
                  </label>
                  <label className="field">
                    <span className="field__label">{t('bridge.arrivals.meaning')}</span>
                    <input
                      className="input"
                      value={edit.meaning}
                      placeholder={t('bridge.arrivals.meaningHint')}
                      onChange={(e) => change(key, { meaning: e.target.value })}
                    />
                  </label>
                </div>
              )}

              {group.arrivi.map((a) => (
                <SourceLine key={a.id} arrival={a} word={group.zh} />
              ))}

              <div className="arrival__actions">
                <button
                  type="button"
                  className="button"
                  disabled={busy || badPinyin}
                  onClick={() => void accept([p])}
                >
                  <Check aria-hidden="true" size={18} />{' '}
                  {t(match ? 'bridge.arrivals.addContext' : 'bridge.arrivals.accept')}
                </button>
                {phrase && !match && inSentence.length > 0 && (
                  <button
                    type="button"
                    className="button button--secondary"
                    disabled={busy}
                    onClick={() => void accept([p], true)}
                  >
                    {t('bridge.arrivals.asExample', {
                      words: inSentence
                        .slice(0, 3)
                        .map((l) => l.simplified)
                        .join('、'),
                    })}
                  </button>
                )}
                {!match && (
                  <button
                    type="button"
                    className="button button--secondary"
                    aria-expanded={!!open[key]}
                    onClick={() => setOpen({ ...open, [key]: !open[key] })}
                  >
                    <Pencil aria-hidden="true" size={16} /> {t('bridge.arrivals.edit')}
                  </button>
                )}
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={busy}
                  onClick={() => void discard([p])}
                >
                  <X aria-hidden="true" size={16} /> {t('bridge.arrivals.discard')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {pending.length > limit && (
        <button
          type="button"
          className="button button--secondary"
          onClick={() => setLimit(limit + FIRST_PAGE)}
        >
          {t('bridge.arrivals.showMore', { count: pending.length - limit })}
        </button>
      )}
    </section>
  );
}
