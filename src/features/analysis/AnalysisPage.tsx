// Documento d'analisi: schermata di arrivo dal buco nero su Oggi; il contenuto arriva in una fase successiva.
import { useTranslation } from 'react-i18next';

export function AnalysisPage() {
  const { t } = useTranslation();
  return (
    <section>
      <h1>{t('analysis.title')}</h1>
      <div className="card">
        <p>{t('analysis.soon')}</p>
      </div>
    </section>
  );
}
