<!-- Origine, licenze e controllo dei file della lista ufficiale HSK 3.0 usata dall'app. -->

# Lista HSK 3.0

| File                           | Che cos'è                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `hsk30.js`                     | 10.969 parole: `livello<TAB>caratteri semplificati<TAB>pinyin<TAB>significato inglese`, in ordine di livello e frequenza. Generato: non si modifica a mano. |
| `hsk30-build.py`               | Script che genera il file dalle due fonti: `python3 -I hsk30-build.py complete.min.json hsk30-expanded.csv > hsk30.js`. Dopo, aggiornare `SHA256SUMS`. |
| `LICENSE-hsk30.txt`            | Licenza MIT delle letture ufficiali: hsk30 di Ivan Krasilnikov (<https://github.com/ivankra/hsk30>), dai dati di Shawky e Pleco. |
| `LICENSE-hsk-vocabulary.txt`   | Licenza MIT della fonte: complete-hsk-vocabulary di Yanis Zafirópulos (<https://github.com/drkameleon/complete-hsk-vocabulary>). |
| `LICENSE-CEDICT.txt`           | Licenza CC BY-SA 4.0 dei significati inglesi, che nella fonte vengono da CC-CEDICT.                                     |
| `SHA256SUMS`                   | Controllo dei file: `sha256sum -c SHA256SUMS` da questa cartella (e un test automatico lo verifica).                    |

## Scelta della lettura e del significato (0.10.1)

Fino alla 0.10.0 il file era identico a quello della vecchia app e prendeva sempre la prima lettura della fonte, che spesso è un cognome o una variante rara (还 «Huán», 便宜 «biàn yí», 鸟 «diǎo»). Ora lo script:

1. sceglie la lettura della lista ufficiale HSK 3.0 (`hsk30-expanded.csv`). Se la lista ne ammette più di una, come 干 gān e gàn, resta quella che c'era; se le due fonti differiscono solo per un tono neutro o una pronuncia alternativa, resta quella di prima;
2. dentro la lettura preferisce il nome comune al nome proprio e salta «surname», «variant of», «abbr.»;
3. applica le eccezioni scritte a mano in `LETTURE` e `SIGNIFICATI`.

Parole, livelli e ordine non sono cambiati. Sono cambiate 420 letture (181 per suono o tono, le altre solo per la maiuscola del cognome) e 155 significati a parità di lettura. Impronte delle fonti usate: `complete.min.json` 52d8e64b…, `hsk30-expanded.csv` 62c428c1….

I lemmi già presenti negli archivi non vengono modificati.

## Livelli

I livelli sono quelli ufficiali dell'HSK 3.0: 1–6 separati, e **7–9 in un'unica fascia** (la lista non li distingue, per questo nel file compaiono con il livello `7`). Conteggi: 506, 750, 953, 972, 1.059, 1.123 e 5.606 per la fascia 7–9.

## Uso nell'app

Il file non è nel pacchetto del primo avvio: si carica solo quando serve (`src/data/hskList.ts`, importazione dinamica). Il parser è in `src/core/hskList.ts`.

## Attenzione alle licenze

I significati inglesi derivano da CC-CEDICT (CC BY-SA 4.0), che `CLAUDE.md` non ammette tra le dipendenze. Il file è tenuto perché richiesto esplicitamente per questo blocco; vedi la domanda aperta nella pull request.
