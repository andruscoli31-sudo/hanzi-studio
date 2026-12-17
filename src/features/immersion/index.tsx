// Area Immersione (fase 7a): elenco dei testi, nuovo testo o importazione, lettore e frasi dei lemmi ripassati.
import { Route, Routes } from 'react-router-dom';
import { TextListPage } from './TextListPage';
import { TextFormPage } from './TextFormPage';
import { ReaderPage } from './ReaderPage';
import { ExamplesReadingPage } from './ExamplesReadingPage';

export function ImmersionPage() {
  return (
    <Routes>
      <Route index element={<TextListPage />} />
      <Route path="nuovo" element={<TextFormPage />} />
      <Route path="testo/:id" element={<ReaderPage />} />
      <Route path="testo/:id/modifica" element={<TextFormPage />} />
      <Route path="frasi" element={<ExamplesReadingPage />} />
    </Routes>
  );
}
