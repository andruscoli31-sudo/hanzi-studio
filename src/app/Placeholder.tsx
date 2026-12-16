// Componente di segnaposto per le aree non ancora implementate (titolo + "In arrivo nella fase X").
import { useTranslation } from 'react-i18next';

interface PlaceholderProps {
  area: 'today' | 'train' | 'immersion' | 'archive' | 'stats';
  phase: number;
}

export function Placeholder({ area, phase }: PlaceholderProps) {
  const { t } = useTranslation();
  return (
    <section>
      <h1>{t(`nav.${area}`)}</h1>
      <div className="card">
        <h2>{t('placeholder.comingSoon', { phase })}</h2>
        <p>{t(`placeholder.${area}`)}</p>
      </div>
    </section>
  );
}
