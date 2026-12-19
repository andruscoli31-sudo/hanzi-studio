# Fonti per l'etimologia

## Make Me a Hanzi (`dictionary.txt`)

- Autore: skishore, repository github.com/skishore/makemeahanzi.
- Uso: tipo di composizione, componenti fonetico e semantico, indizio di significato, decomposizione, pinyin del fonetico.
- Licenza: GNU LGPL versione 3 o successiva per `dictionary.txt` (verificato nel file COPYING del repository, controllato il 18 dicembre 2026). Il file dichiara come fonti Unihan e CJKlib; la licenza Unihan (Unicode) non è stata ancora verificata e va controllata prima di un rilascio.
- Obblighi LGPL: mantenere l'avviso di licenza e l'attribuzione; il file derivato `etymology.generated.json` è una modifica del dato, quindi il sorgente delle modifiche resta disponibile sotto LGPL (lo script `scripts/genera-etimologia.mjs` è il sorgente della trasformazione).
- Il file generato `src/data/etymology.generated.json` viene prodotto da `scripts/genera-etimologia.mjs` a partire dal file scaricato (non incluso nel repository).
- Obbligo: citare la fonte nell'app (riga nella scheda e nella pagina crediti).
