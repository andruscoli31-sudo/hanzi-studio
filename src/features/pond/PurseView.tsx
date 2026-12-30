// Vista «Borsellino»: saldo, come si guadagna e tutti i movimenti con data e motivo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { COINS } from '../../core/pond/coins';
import type { CoinMove } from '../../core/pond/coins';
import type { PondState } from '../../data/pond';
import { Coins } from './Coins';

const PAGE = 20;
const RULES = ['goal', 'allGoals', 'challenge', 'words', 'form', 'welcome'] as const;

export function PurseView({ pond }: { pond: PondState }) {
  const { t, i18n } = useTranslation();
  const [shown, setShown] = useState(PAGE);
  const { moves, balance } = pond;
  const reason = (m: CoinMove): string => {
    const last = m.ref.split(':').at(-1) ?? '';
    switch (m.kind) {
      case 'goal':
      case 'words':
        return t(`pond.purse.move.${m.kind}`, { n: last });
      case 'form':
        return t('pond.purse.move.form', { form: t(`pond.form.${last}`) });
      case 'purchase':
        return t('pond.purse.move.purchase', { item: t(`pond.item.${m.ref}`) });
      default:
        return t(`pond.purse.move.${m.kind}`);
    }
  };
  return (
    <div className="purse">
      <p className="purse__balance">
        <span>{t('pond.purse.balance')}</span>
        <strong data-testid="purse-balance">
          <Coins value={balance} size={40} />
        </strong>
      </p>
      <section className="card" aria-labelledby="how-title">
        <h2 id="how-title">{t('pond.purse.how')}</h2>
        <dl className="purse__rules">
          {RULES.map((r) => (
            <div key={r}>
              <dt>{t(`pond.purse.rule.${r}`)}</dt>
              <dd>
                <Coins value={COINS[r]} plus />
              </dd>
            </div>
          ))}
        </dl>
        <p className="muted small">{t('pond.purse.note')}</p>
      </section>
      <section aria-labelledby="history-title">
        <h2 id="history-title">{t('pond.purse.history')}</h2>
        {moves.length === 0 ? (
          <p className="muted">{t('pond.purse.empty')}</p>
        ) : (
          <ul className="purse__moves">
            {moves.slice(0, shown).map((m) => (
              <li key={m.id} data-kind={m.kind}>
                <span>
                  {reason(m)}
                  <small className="muted">
                    {new Date(m.at).toLocaleDateString(i18n.language, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </small>
                </span>
                <Coins value={m.amount} plus />
              </li>
            ))}
          </ul>
        )}
        {moves.length > shown && (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setShown(shown + PAGE)}
          >
            {t('pond.purse.more')}
          </button>
        )}
      </section>
    </div>
  );
}
