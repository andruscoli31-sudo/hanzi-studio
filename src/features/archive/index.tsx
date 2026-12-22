// Route dell'area Archivio: lista, nuovo lemma, scheda, modifica, categorie e tag, import/export, import da Hanzi SRS, grammatica.
import { Route, Routes } from 'react-router-dom';
import { ArchiveListPage } from './ArchiveListPage';
import { LemmaFormPage } from './LemmaFormPage';
import { LemmaDetailPage } from './LemmaDetailPage';
import { ManagePage } from './ManagePage';
import { ImportExportPage } from './ImportExportPage';
import { LinkPage } from './LinkPage';
import { HanziSrsImportPage } from './HanziSrsImportPage';
import { HskGridPage } from './HskGridPage';
import { DraftsPage } from './DraftsPage';
import { AddPage } from './AddPage';
import { NoLevelPage } from './NoLevelPage';
import { CompletePage } from './CompletePage';
import { ReadPage } from './ReadPage';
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
      <Route path="bozze" element={<DraftsPage />} />
      <Route path="senza-livello" element={<NoLevelPage />} />
      <Route path="completa" element={<CompletePage />} />
      <Route path="aggiungi" element={<AddPage />} />
      <Route path="leggi" element={<ReadPage />} />
      <Route path="catalogo" element={<CatalogPage />} />
      <Route path="catalogo/:type/:level/:id" element={<CatalogReadingPage />} />
      <Route path="grammatica" element={<GrammarListPage />} />
      <Route path="grammatica/:id" element={<GrammarCardPage />} />
    </Routes>
  );
}
