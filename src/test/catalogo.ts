// Aiuti per i test sul catalogo: file del catalogo vero e di quello sintetico, schede di grammatica già lette.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { readCatalogItems } from '../core/catalogo';
import type { CatalogFile, CatalogGrammar } from '../core/catalogo';

export const REAL_CATALOG = 'public/catalogo';
export const TEST_CATALOG = 'src/test/fixtures/catalogo';

export function catalogFiles(dir: string): CatalogFile[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name !== 'manifest.json' && !e.name.startsWith('.'))
    .map((e) => join(e.parentPath, e.name))
    .map((full) => ({
      path: relative(dir, full).replaceAll('\\', '/'),
      text: readFileSync(full, 'utf-8'),
    }));
}

export function grammarCardsOf(dir: string): CatalogGrammar[] {
  return catalogFiles(dir)
    .filter((f) => f.path.startsWith('grammatica/'))
    .flatMap((f) => readCatalogItems('grammatica', f.text));
}
