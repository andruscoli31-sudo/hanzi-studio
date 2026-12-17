# Modello HSK 3.0

<!-- Regole del livello HSK dei lemmi dalla fase 5: scala HSK 3.0, tag per l'HSK 2.0, provenienza del livello. -->

## Decisione

L'app usa **solo l'HSK 3.0**, che ha **nove livelli**. I livelli dell'HSK 2.0 (sei livelli) non compaiono più come livello: si conservano come tag, così l'informazione non va persa e la scala resta una sola.

## Campi del lemma

| Campo            | Valori                         | Significato                                                           |
| ---------------- | ------------------------------ | --------------------------------------------------------------------- |
| `hskLevel`       | intero da 1 a 9, oppure `null` | livello HSK 3.0; `null` se non è noto                                 |
| `hskLevelSource` | `backup`, `manual`, `ai`       | provenienza del livello; presente solo quando `hskLevel` non è `null` |

- La costante `HSK_LEVELS` (`src/core/model.ts`) vale `[1, 2, 3, 4, 5, 6, 7, 8, 9]`. La validazione rifiuta ogni altro valore (0, 10, decimali).
- `backup`: preso dal backup importato (Hanzi SRS, categorie «HSK 3.0/n»).
- `manual`: inserito dall'utente (modulo del lemma, import CSV). Se l'utente modifica un lemma senza cambiare il livello, la provenienza resta quella di prima; se cambia il livello, diventa `manual`; se lo toglie, la provenienza sparisce.
- `ai`: riservato allo strumento di una fase successiva che riempirà i livelli mancanti. In questa fase nessun codice scrive `ai`, e nessun livello mancante viene riempito.

## Livelli HSK 2.0 → tag

Un lemma che nel vecchio sistema era «HSK 2.0 livello n» ha `hskLevel = null` e il tag **`hsk2.0-n`** (n da 1 a 6). Il tag si filtra in Archivio come ogni altro tag.

### Migrazione dei dati esistenti (Dexie v5)

Fino alla versione 0.5.0 il campo `hskLevel` conteneva livelli HSK 2.0 (1–6), per esempio quelli dei lemmi importati da CSV. La versione 5 dello schema (`upgradeV4toV5` in `src/data/migrations.ts`, funzione pura `convertHsk2Levels` in `src/core/hskModel.ts`):

- ogni lemma con un livello lo perde (`hskLevel = null`, nessuna provenienza) e riceve il tag `hsk2.0-n` (creato se manca, riusato se esiste);
- i lemmi con `hskLevel = null` restano identici;
- nella stessa transazione scrive un evento `update` per ogni lemma cambiato (`reason: migration.hsk3`, livello di prima) e un evento `create` per ogni tag nuovo: nessuno stato si riscrive senza traccia;
- gli indici non cambiano.

Anche il **ripristino** di un backup completo creato prima della v5 (`schemaVersion < 5`) applica la stessa conversione, così un vecchio backup non reintroduce livelli 2.0 nella scala 3.0. L'evento `restore` elenca i lemmi convertiti.

## Import da Hanzi SRS

Le regole complete sono in `docs/migrazione-hanzi-srs.md`. In breve, dalle categorie della scheda:

| Categoria               | Risultato                                                   |
| ----------------------- | ----------------------------------------------------------- |
| «HSK 3.0/n», n da 1 a 9 | `hskLevel = n`, `hskLevelSource = backup`                   |
| «HSK1»…«HSK6»           | tag `hsk2.0-n`, nessun livello                              |
| nessuna categoria HSK   | nessun livello: lacuna da completare in una fase successiva |
| «HSK 3.0/n» fuori scala | nessun livello, categoria tenuta, caso segnalato            |
| due «HSK 3.0/n» diversi | nessun livello, caso segnalato                              |

L'anteprima conta i lemmi nuovi per caso: livello 3.0 assegnato, solo tag 2.0, senza livello.

## Statistiche

La pagina Statistiche mostra le righe HSK 1–9 più quella dei lemmi senza livello.
