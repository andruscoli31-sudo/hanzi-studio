// Parti comuni delle pagine di aiuto: titolo con il ritorno e invito a scrivere quando la risposta non c'è.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeading } from '../../app/PageHeading';
import type { ContactKind } from '../../core/support';

export function HelpHead({ title, back }: { title: string; back: string }) {
  const { t } = useTranslation();
  return (
    <PageHeading
      title={title}
      section="settings"
      back={back}
      backLabel={t('common.back')}
    />
  );
}

export function AskUs({ kind }: { kind: ContactKind }) {
  const { t } = useTranslation();
  return (
    <div className="help-ask">
      <p>{t('help.notFound')}</p>
      <Link className="button" to={`/aiuto/${kind}`}>
        {t(`help.contact.${kind}.title`)}
      </Link>
    </div>
  );
}
