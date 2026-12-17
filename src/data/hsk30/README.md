<!-- Origine, licenze e controllo dei file della lista ufficiale HSK 3.0 usata dall'app. -->

# Lista HSK 3.0

| File                           | Che cos'è                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `hsk30.js`                     | 10.969 parole: `livello<TAB>caratteri semplificati<TAB>pinyin<TAB>primo significato inglese`, in ordine di livello e frequenza. Copia identica del file `vendor/hsk30.js` della vecchia app (Hanzi SRS). |
| `hsk30-build.py`               | Script che ha generato il file dalla fonte (`python3 -I hsk30-build.py complete.min.json > hsk30.js`).                  |
| `LICENSE-hsk-vocabulary.txt`   | Licenza MIT della fonte: complete-hsk-vocabulary di Yanis Zafirópulos (<https://github.com/drkameleon/complete-hsk-vocabulary>). |
| `LICENSE-CEDICT.txt`           | Licenza CC BY-SA 4.0 dei significati inglesi, che nella fonte vengono da CC-CEDICT.                                     |
| `SHA256SUMS`                   | Controllo dei file: `sha256sum -c SHA256SUMS` da questa cartella (e un test automatico lo verifica).                    |

## Livelli

I livelli sono quelli ufficiali dell'HSK 3.0: 1–6 separati, e **7–9 in un'unica fascia** (la lista non li distingue, per questo nel file compaiono con il livello `7`). Conteggi: 506, 750, 953, 972, 1.059, 1.123 e 5.606 per la fascia 7–9.

## Uso nell'app

Il file non è nel pacchetto del primo avvio: si carica solo quando serve (`src/data/hskList.ts`, importazione dinamica). Il parser è in `src/core/hskList.ts`.

## Attenzione alle licenze

I significati inglesi derivano da CC-CEDICT (CC BY-SA 4.0), che `CLAUDE.md` non ammette tra le dipendenze. Il file è tenuto perché richiesto esplicitamente per questo blocco; vedi la domanda aperta nella pull request.
