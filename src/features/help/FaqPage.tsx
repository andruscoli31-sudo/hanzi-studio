// Domande frequenti: come funziona l'app, in parole semplici.
import { useTranslation } from 'react-i18next';
import { AskUs, HelpHead } from './HelpParts';

export function FaqPage() {
  const { t } = useTranslation();
  const items = t('help.faq.items', { returnObjects: true }) as {
    q: string;
    a: string;
  }[];
  return (
    <section className="help">
      <HelpHead title={t('help.faq.title')} back="/aiuto" />
      {items.map((x) => (
        <details key={x.q} className="help-faq">
          <summary>{x.q}</summary>
          <p>{x.a}</p>
        </details>
      ))}
      <AskUs kind="domanda" />
    </section>
  );
}
