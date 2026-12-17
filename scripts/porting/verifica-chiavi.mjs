// Controlla che ogni chiave di traduzione usata nelle Impostazioni esista sia in it.json sia in en.json.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const dirs = ['src/features/settings', 'src/app'];
const files = dirs.flatMap((d) =>
  readdirSync(d)
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(d, f)),
);
const used = new Set();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/t\(\s*[`'"]([a-zA-Z0-9_.${}]+)[`'"]/g)) {
    if (!m[1].includes('${')) used.add(m[1]);
  }
  if (statSync(f).size < 0) console.log(f);
}
const flat = (o, p = '') =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`],
  );
const it = new Set(flat(JSON.parse(readFileSync('src/i18n/it.json', 'utf8'))));
const en = new Set(flat(JSON.parse(readFileSync('src/i18n/en.json', 'utf8'))));
const missing = [...used].filter((k) => !it.has(k) || !en.has(k)).sort();
console.log(JSON.stringify(missing, null, 1));
