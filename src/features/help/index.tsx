// Aiuto e feedback: controllo rapido, soluzioni, domande frequenti e quattro modi di scriverci.
import { Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpenCheck, Fish, Wrench } from 'lucide-react';
import { CONTACT_KINDS } from '../../core/support';
import { useMascotOn } from '../pond/usePond';
import { ContactPage } from './ContactPage';
import { CONTACT_LOOK } from './contacts';
import { FaqPage } from './FaqPage';
import { HelpHead } from './HelpParts';
import { HelpRow } from './HelpRow';
import { QuickCheck } from './QuickCheck';
import { SolutionsPage } from './SolutionsPage';

export function HelpRoutes() {
  return (
    <Routes>
      <Route index element={<HelpPage />} />
      <Route path="soluzioni" element={<SolutionsPage />} />
      <Route path="domande" element={<FaqPage />} />
      <Route path=":kind" element={<ContactPage />} />
      <Route path="*" element={<Navigate to="/aiuto" replace />} />
    </Routes>
  );
}

function HelpPage() {
  const { t } = useTranslation();
  const mascot = useMascotOn();
  return (
    <section className="help">
      <HelpHead title={t('help.title')} back="/impostazioni" />
      <h2 className="help__group">{t('help.answers')}</h2>
      <HelpRow
        to="/aiuto/soluzioni"
        icon={Wrench}
        tint="var(--tea)"
        title={t('help.solutions.title')}
        text={t('help.solutions.short')}
      />
      <HelpRow
        to="/aiuto/domande"
        icon={BookOpenCheck}
        tint="var(--comp-recall)"
        title={t('help.faq.title')}
        text={t('help.faq.short')}
      />
      {mascot && (
        <HelpRow
          to="/stagno?leggenda=1"
          icon={Fish}
          tint="var(--jade)"
          title={t('help.legend.title')}
          text={t('help.legend.short')}
        />
      )}
      <h2 className="help__group">{t('help.write')}</h2>
      {CONTACT_KINDS.map((k) => (
        <HelpRow
          key={k}
          to={`/aiuto/${k}`}
          {...CONTACT_LOOK[k]}
          title={t(`help.contact.${k}.title`)}
          text={t(`help.contact.${k}.short`)}
        />
      ))}
      <QuickCheck />
    </section>
  );
}
