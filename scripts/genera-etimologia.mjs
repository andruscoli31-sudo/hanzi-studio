// Genera src/data/etymology.generated.json dal dizionario di Make Me a Hanzi (dictionary.txt, passato come argomento).
// Per ogni carattere: [tipo, fonetico, semantico, indizio, decomposizione, pinyin, significato].
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const input = process.argv[2];
if (!input) {
  console.error('Uso: node scripts/genera-etimologia.mjs percorso/dictionary.txt');
  process.exit(1);
}
const lines = readFileSync(resolve(input), 'utf8')
  .split('\n')
  .filter((l) => l.trim());
const entries = lines.map((l) => JSON.parse(l));
const out = {};
for (const d of entries) {
  const e = d.etymology ?? {};
  out[d.character] = [
    e.type ?? null,
    e.phonetic ?? null,
    e.semantic ?? null,
    e.hint ?? null,
    d.decomposition ?? null,
    d.pinyin?.[0] ?? null,
    d.definition ?? null,
  ];
}
writeFileSync(
  resolve('src/data/etymology.generated.json'),
  JSON.stringify({
    _fonte: 'Make Me a Hanzi (dictionary.txt), vedi docs/fonti-etimologia.md',
    ...out,
  }),
);
console.log(`Caratteri nell'indice: ${Object.keys(out).length}`);
