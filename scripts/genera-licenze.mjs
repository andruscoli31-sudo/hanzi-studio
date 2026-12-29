// Genera src/data/licenses.generated.json: licenze delle dipendenze dirette e dei dati usati (lette da node_modules e dalla lista manuale).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve('.');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
// Solo le dipendenze che entrano nell'app: strumenti di sviluppo e test non sono distribuiti.
const names = Object.keys(pkg.dependencies ?? {}).sort();

const fromPackages = names.map((name) => {
  const p = resolve(root, 'node_modules', name, 'package.json');
  if (!existsSync(p))
    return { name, version: '?', license: 'da verificare', kind: 'pacchetto' };
  const j = JSON.parse(readFileSync(p, 'utf8'));
  const license =
    typeof j.license === 'string' ? j.license : (j.license?.type ?? 'da verificare');
  const raw =
    typeof j.repository === 'string'
      ? j.repository
      : (j.repository?.url ?? j.homepage ?? '');
  const url = raw
    .replace(/^git\+/, '')
    .replace(/^git@github\.com:/, 'github.com/')
    .replace(/\.git$/, '')
    .replace(/^https?:\/\//, '');
  const licenseText = /SEE LICENSE IN ARPHICPL/i.test(license)
    ? 'Arphic Public License'
    : license;
  return { name, version: j.version, license: licenseText, url, kind: 'pacchetto' };
});

// Dati e fonti non pacchetti npm: dichiarati a mano, da aggiornare quando cambiano.
const manual = [
  {
    name: 'Make Me a Hanzi (dictionary.txt)',
    version: 'master',
    license: 'GNU LGPL v3 o successiva (dictionary.txt, verificato nel file COPYING)',
    url: 'https://github.com/skishore/makemeahanzi',
    kind: 'dato',
  },
  {
    name: 'Catalogo di partenza (parole, frasi, grammatica, errori, dialoghi e testi)',
    version: '—',
    license: 'contenuti originali, tutti i diritti riservati al titolare di Hanzi Studio',
    url: '',
    kind: 'dato',
  },
  {
    name: 'complete-hsk-vocabulary di Yanis Zafirópulos (lista HSK 3.0)',
    version: '—',
    license: 'MIT',
    url: 'https://github.com/drkameleon/complete-hsk-vocabulary',
    kind: 'dato',
  },
  {
    name: 'hsk30 di Ivan Krasilnikov, con dati di Shawky e Pleco (letture della lista HSK 3.0)',
    version: '—',
    license: 'MIT',
    url: 'https://github.com/ivankra/hsk30',
    kind: 'dato',
  },
  {
    name: 'CC-CEDICT (significati inglesi della lista HSK 3.0)',
    version: '—',
    license: 'CC BY-SA 4.0 (materiale derivato sotto la stessa licenza)',
    url: 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict',
    kind: 'dato',
  },
  {
    name: 'Arphic PL (dati dei tratti)',
    version: '—',
    license: 'Arphic Public License',
    url: 'licenses/ARPHICPL.TXT',
    kind: 'dato',
  },
  {
    name: 'Wiktionary edizione cinese (coppie sinonimo e contrario, estrazione kaikki.org)',
    version: 'estrazione 2026-10-01',
    license: 'CC BY-SA 4.0 (Wiktionary, materiale derivato sotto la stessa licenza)',
    url: 'https://kaikki.org/dictionary/rawdata.html',
    kind: 'dato',
  },
  {
    name: 'Audio-CMN di Chen Wang, Yue Tan, Nicolas Vion e Hugo Pierre Lopez (registrazioni delle parole)',
    version: '2015',
    license: 'CC BY-SA 4.0 (materiale derivato sotto la stessa licenza)',
    url: 'https://github.com/hugolpz/audio-cmn',
    kind: 'dato',
  },
  {
    name: 'Kokoro v1.1-zh di hexgrad (voce sintetica delle parole senza registrazione)',
    version: '1.1-zh',
    license: 'Apache-2.0',
    url: 'https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh',
    kind: 'dato',
  },
  {
    name: 'Wikimedia Commons (immagini delle parole)',
    version: '—',
    license: 'licenza e autore mostrati per ogni immagine',
    url: 'https://commons.wikimedia.org',
    kind: 'servizio',
  },
  {
    name: 'Fraunces (font dei titoli, The Fraunces Project Authors)',
    version: '—',
    license: 'SIL Open Font License 1.1',
    url: 'fonts/LICENSE-Fraunces.txt',
    kind: 'dato',
  },
  {
    name: 'Noto Serif SC (font di sigilli e riquadri, Google Inc.)',
    version: '—',
    license: 'SIL Open Font License 1.1',
    url: 'fonts/LICENSE-NotoSerifSC.txt',
    kind: 'dato',
  },
  {
    name: 'Liu Jian Mao Cao (font calligrafico ornamentale, The Liu Jian Mao Cao Project Authors)',
    version: '—',
    license: 'SIL Open Font License 1.1',
    url: 'fonts/LICENSE-LiuJianMaoCao.txt',
    kind: 'dato',
  },
  {
    name: 'Zhi Mang Xing (corsivo da pennello delle Statistiche, The Zhi Mang Xing Project Authors)',
    version: '—',
    license: 'SIL Open Font License 1.1',
    url: 'fonts/LICENSE-ZhiMangXing.txt',
    kind: 'dato',
  },
];

writeFileSync(
  resolve(root, 'src/data/licenses.generated.json'),
  JSON.stringify(
    {
      _fonte: 'generato da scripts/genera-licenze.mjs',
      items: [...manual, ...fromPackages],
    },
    null,
    1,
  ),
);
console.log(`Licenze: ${manual.length + fromPackages.length}`);
