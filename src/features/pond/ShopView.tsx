// Vista «Negozio»: si tocca un oggetto per provarlo addosso, si conferma l'acquisto, si indossa o si toglie.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Gift } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { Pinyin } from '../../app/Pinyin';
import {
  ITEMS,
  SLOTS,
  isWorn,
  itemById,
  purchaseProblem,
  toggleItem,
} from '../../core/pond/shop';
import type { ItemId, Look, PondItem } from '../../core/pond/shop';
import { playUiSound } from '../../core/uiSounds';
import type { PondState } from '../../data/pond';
import { SCENE_ART, isFish, smallArt } from './art';
import type { ArtName } from './artBoxes';
import { Coins } from './Coins';
import { Art } from './Mascot';
import type { Occasion } from './phrases';

const onScene = (item: PondItem) => item.slot === 'decor' || item.slot === 'scene';

function itemArt(item: PondItem, look: Look): ArtName {
  if (item.slot === 'livery') return smallArt('carp', { ...look, livery: item.id });
  return SCENE_ART[item.id] ?? (item.id as ArtName);
}

export function ShopView({
  pond,
  onTry,
  onSpeak,
}: {
  pond: PondState;
  onTry: (trying: { look: Look; onScene: boolean } | null) => void;
  onSpeak: (occasion: Occasion) => void;
}) {
  const { t } = useTranslation();
  const { repo } = useData();
  const { look, owned, balance } = pond;
  const [picked, setPicked] = useState<ItemId | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const item = picked ? itemById(picked) : undefined;
  const name = (i: PondItem) => t(`pond.item.${i.id}`);

  // Anteprima: l'oggetto toccato si vede addosso o nello stagno, anche se non è ancora comprato.
  useEffect(() => {
    onTry(item ? { look: toggleItem(look, item, true), onScene: onScene(item) } : null);
  }, [item, look, onTry]);
  useEffect(() => () => onTry(null), [onTry]);

  const pick = (id: ItemId) => {
    setPicked((p) => (p === id ? null : id));
    setAsking(false);
    setMessage('');
  };
  const buy = async (i: PondItem) => {
    setBusy(true);
    try {
      await repo.pond.buy(i.id);
      await repo.pond.setLook(toggleItem(look, i, true));
      playUiSound('correct');
      setMessage(t('pond.shop.bought', { item: name(i) }));
      onSpeak('gift');
    } catch {
      setMessage(t('pond.shop.failed'));
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };
  const toggle = (i: PondItem) => {
    const on = !isWorn(look, i);
    void repo.pond.setLook(toggleItem(look, i, on));
    if (!on) setPicked(null);
  };

  const actions = (i: PondItem) => {
    const problem = purchaseProblem(i, owned, balance);
    if (problem === 'owned')
      return (
        <button type="button" className="button" onClick={() => toggle(i)}>
          {t(
            isWorn(look, i)
              ? 'pond.shop.takeOff'
              : onScene(i)
                ? 'pond.shop.place'
                : 'pond.shop.wear',
          )}
        </button>
      );
    if (problem === 'notForSale') return <p>{t('pond.shop.prizeText')}</p>;
    const amount = i.price.kind === 'coins' ? i.price.amount : 0;
    if (problem === 'coins')
      return (
        <p data-testid="coins-missing">
          {t('pond.shop.missing', { count: amount - balance })}
        </p>
      );
    return asking ? (
      <>
        <p>{t('pond.shop.confirm', { item: name(i) })}</p>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => void buy(i)}
        >
          {t('pond.shop.yes')} <Coins value={-amount} />
        </button>
        <button
          type="button"
          className="button button--secondary"
          disabled={busy}
          onClick={() => setAsking(false)}
        >
          {t('pond.shop.no')}
        </button>
      </>
    ) : (
      <button type="button" className="button" onClick={() => setAsking(true)}>
        {t('pond.shop.buy')} <Coins value={amount} />
      </button>
    );
  };

  return (
    <div className="shop">
      <div className="shop__bar" data-testid="shop-bar">
        {item ? (
          <>
            {!asking && (
              <p className="shop__picked">
                <span lang="zh-CN" className="hanzi">
                  {item.zh}
                </span>
                <span>{name(item)}</span>
              </p>
            )}
            <div className="shop__actions">{actions(item)}</div>
          </>
        ) : (
          <p className="muted">{t('pond.shop.hint')}</p>
        )}
        <p role="status" className="shop__message">
          {message}
        </p>
      </div>
      {item?.slot === 'livery' && !isFish(pond.progress.form) && (
        <p className="muted small">{t('pond.shop.fishOnly')}</p>
      )}
      {SLOTS.map((slot) => (
        <section key={slot} aria-labelledby={`slot-${slot}`}>
          <h3 id={`slot-${slot}`} className="shop__slot">
            {t(`pond.shop.slot.${slot}`)}
          </h3>
          <ul className="shop__grid">
            {ITEMS.filter((i) => i.slot === slot && i.price.kind !== 'money').map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  className="shop__item"
                  data-slot={slot}
                  data-locked={i.price.kind === 'prize' && !owned.has(i.id)}
                  aria-pressed={picked === i.id}
                  onClick={() => pick(i.id)}
                >
                  <span className="shop__art">
                    <Art name={itemArt(i, look)} />
                  </span>
                  <span lang="zh-CN" className="hanzi shop__zh">
                    {i.zh}
                  </span>
                  <Pinyin text={i.pinyin} />
                  <span className="shop__name">{name(i)}</span>
                  <span className="shop__price">
                    {owned.has(i.id) ? (
                      <>
                        <Check aria-hidden="true" size={16} />
                        {t(isWorn(look, i) ? 'pond.shop.on' : 'pond.shop.owned')}
                      </>
                    ) : i.price.kind === 'coins' ? (
                      <Coins value={i.price.amount} />
                    ) : (
                      <>
                        <Gift aria-hidden="true" size={16} /> {t('pond.shop.prize')}
                      </>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
