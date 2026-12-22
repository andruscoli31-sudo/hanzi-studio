// Catalogo di partenza: valida tutti i file e scrive il manifest. Con --check non scrive e fallisce se il manifest è vecchio.
// Uso: npm run catalogo [-- --check] [-- --dir <cartella>] [-- --tutti]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const check = args.includes('--check');
const all = args.includes('--tutti');
const dirArg = args.indexOf('--dir');
const dir = join(root, dirArg >= 0 ? args[dirArg + 1] : 'public/catalogo');

// La validazione è la stessa dell'app: si carica il TypeScript con Vite, senza una seconda copia delle regole.
const load = async (file) =>
  (await runnerImport(join(root, file), { root, configFile: false, logLevel: 'error' }))
    .module;
const catalogo = await load('src/core/catalogo.ts');
const { sha256Hex } = await load('src/core/sha256.ts');
const { parseHsk30 } = await load('src/core/hskList.ts');

const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => join(e.parentPath, e.name))
  .map((full) => ({ full, path: relative(dir, full).split(sep).join('/') }))
  .filter((f) => f.path !== catalogo.CATALOG_MANIFEST)
  .map((f) => ({ path: f.path, text: readFileSync(f.full, 'utf-8') }));
const hsk = parseHsk30(readFileSync(join(root, 'src/data/hsk30/hsk30.js'), 'utf-8'));

const issues = catalogo.validateCatalog(files, hsk);
const errors = issues.filter((i) => i.severity === 'error');
const warnings = issues.filter((i) => i.severity === 'warning');
const shown = all ? warnings : warnings.slice(0, 20);
for (const w of shown) console.warn(`avviso  ${catalogo.formatIssue(w)}`);
if (shown.length < warnings.length)
  console.warn(
    `avviso  … altri ${warnings.length - shown.length} (npm run catalogo -- --tutti)`,
  );
for (const e of errors) console.error(`ERRORE  ${catalogo.formatIssue(e)}`);
if (errors.length) {
  console.error(
    `\nCatalogo non valido: ${errors.length} errori, ${warnings.length} avvisi.`,
  );
  process.exit(1);
}

const manifest = await catalogo.buildManifest(files, sha256Hex);
const text = catalogo.manifestText(manifest);
const target = join(dir, catalogo.CATALOG_MANIFEST);
const current = existsSync(target) ? readFileSync(target, 'utf-8') : '';
const total = manifest.files.reduce((n, f) => n + f.count, 0);
const summary = `${total} voci in ${files.length} file, versione ${manifest.version}, ${warnings.length} avvisi`;
if (check && current !== text) {
  console.error(
    'Manifest del catalogo non aggiornato: eseguire «npm run catalogo» e aggiungere il file al commit.',
  );
  process.exit(1);
}
if (!check && current !== text) writeFileSync(target, text);
console.log(`Catalogo valido: ${summary}.`);
