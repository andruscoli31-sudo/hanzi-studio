// Genera src/data/etymology.generated.json dal dizionario di Make Me a Hanzi (dictionary.txt, passato come argomento).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const input = process.argv[2];
if (!input) {
  console.error('Uso: node scripts/genera-etimologia.mjs percorso/dictionary.txt');
  process.exit(1);
}
const out = {};
const pinyinOf = {};
const lines = readFileSync(resolve(input), 'utf8')
  .split('\n')
  .filter((l) => l.trim());
for (const line of lines) {
  const d = JSON.parse(line);
  if (d.pinyin?.[0]) pinyinOf[d.character] = d.pinyin[0];
}
for (const line of lines) {
  const d = JSON.parse(line);
  const e = d.etymology;
  if (!e) continue;
  // [tipo, fonetico, semantico, indizio, decomposizione, pinyin del fonetico]
  // Il pinyin del fonetico (se c'è) si prende dalla sua voce: è il suggerimento di suono.
  out[d.character] = [
    e.type,
    e.phonetic ?? null,
    e.semantic ?? null,
    e.hint ?? null,
    d.decomposition ?? null,
    pinyinOf[e.phonetic] ?? null,
  ];
}
writeFileSync(
  resolve('src/data/etymology.generated.json'),
  JSON.stringify({
    _fonte: 'Make Me a Hanzi (dictionary.txt), vedi docs/fonti-etimologia.md',
    ...out,
  }),
);
console.log(`Caratteri con etimologia: ${Object.keys(out).length}`);
