// Copia i dati dei tratti (hanzi-writer-data, licenza Arphic PL) in public/strokes/, con il file di licenza.
// Un file JSON per carattere, servito dallo stesso sito dell'app: nessuna richiesta a server esterni.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = join(root, 'node_modules', 'hanzi-writer-data');
const dest = join(root, 'public', 'strokes');

const files = readdirSync(src).filter((f) => f.endsWith('.json') && f !== 'package.json');
mkdirSync(dest, { recursive: true });
const present = new Set(existsSync(dest) ? readdirSync(dest) : []);
let copied = 0;
for (const f of files) {
  if (present.has(f)) continue;
  copyFileSync(join(src, f), join(dest, f));
  copied += 1;
}
// La licenza Arphic PL va tenuta, inalterata, accanto ai dati.
copyFileSync(join(src, 'ARPHICPL.TXT'), join(dest, 'ARPHICPL.TXT'));
console.log(
  `Dati dei tratti: ${files.length} caratteri (${copied} copiati ora) in public/strokes/`,
);
