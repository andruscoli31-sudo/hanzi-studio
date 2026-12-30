// Route dell'area Archivio: lista, nuovo lemma, scheda, modifica, categorie e tag, import/export, import da Hanzi SRS, grammatica.
import { Navigate, Route, Routes } from 'react-router-dom';
import { ArchiveListPage } from './ArchiveListPage';
import { LemmaFormPage } from './LemmaFormPage';
import { LemmaDetailPage } from './LemmaDetailPage';
import { ManagePage } from './ManagePage';
import { ImportExportPage } from './ImportExportPage';
import { LinkPage } from './LinkPage';
import { HanziSrsImportPage } from './HanziSrsImportPage';
import { HskGridPage } from './HskGridPage';
import { RelationTreePage } from './RelationTreePage';
import { GrammarListPage } from '../grammar/GrammarListPage';
import { CatalogPage } from '../catalog/CatalogPage';
import { CatalogReadingPage } from '../catalog/CatalogReadingPage';
import { GrammarCardPage } from '../grammar/GrammarCardPage';

export function ArchiveRoutes() {
  return (
    <Routes>
      <Route index element={<ArchiveListPage />} />
      <Route path="nuovo" element={<LemmaFormPage />} />
      <Route path="lemma/:id" element={<LemmaDetailPage />} />
      <Route path="lemma/:id/modifica" element={<LemmaFormPage />} />
      <Route path="lemma/:id/rete" element={<RelationTreePage />} />
      <Route path="lemma/:id/collega" element={<LinkPage />} />
      <Route path="gestione" element={<ManagePage />} />
      <Route path="import-export" element={<ImportExportPage />} />
      <Route path="import-hanzi-srs" element={<HanziSrsImportPage />} />
      <Route path="hsk" element={<HskGridPage />} />
      {/* Indirizzi di prima: le pagine sono state unite. */}
      <Route path="bozze" element={<Navigate to="/bozze" replace />} />
      <Route
        path="senza-livello"
        element={<Navigate to="/bozze?vista=livello" replace />}
      />
      <Route path="completa" element={<Navigate to="/bozze?vista=ai" replace />} />
      <Route path="aggiungi" element={<Navigate to="/immersione/nuovo" replace />} />
      <Route path="leggi" element={<Navigate to="/immersione/nuovo" replace />} />
      <Route path="catalogo" element={<CatalogPage />} />
      <Route path="catalogo/:type/:level/:id" element={<CatalogReadingPage />} />
      <Route path="grammatica" element={<GrammarListPage />} />
      <Route path="grammatica/:id" element={<GrammarCardPage />} />
    </Routes>
  );
}
