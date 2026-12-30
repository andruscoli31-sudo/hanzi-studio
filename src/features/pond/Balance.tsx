// Il saldo delle monete, ovunque compaia: un tocco apre il borsellino.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Coins } from './Coins';

export function Balance({ value }: { value: number }) {
  const { t } = useTranslation();
  return (
    <Link
      to="/stagno?vista=borsellino"
      className="balance"
      title={t('pond.purse.open')}
      data-testid="balance"
    >
      <span className="visually-hidden">{t('pond.purse.balance')}: </span>
      <Coins value={value} size={20} />
    </Link>
  );
}
