// Route dell'area Archivio: lista, nuovo lemma, scheda, modifica, categorie e tag, import/export.
import { Route, Routes } from 'react-router-dom';
import { ArchiveListPage } from './ArchiveListPage';
import { LemmaFormPage } from './LemmaFormPage';
import { LemmaDetailPage } from './LemmaDetailPage';
import { ManagePage } from './ManagePage';
import { ImportExportPage } from './ImportExportPage';

export function ArchiveRoutes() {
  return (
    <Routes>
      <Route index element={<ArchiveListPage />} />
      <Route path="nuovo" element={<LemmaFormPage />} />
      <Route path="lemma/:id" element={<LemmaDetailPage />} />
      <Route path="lemma/:id/modifica" element={<LemmaFormPage />} />
      <Route path="gestione" element={<ManagePage />} />
      <Route path="import-export" element={<ImportExportPage />} />
    </Routes>
  );
}
