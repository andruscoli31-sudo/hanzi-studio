# Rete di parole

## Passo 1: collegamenti calcolati (in uso)

Nella scheda lemma, sezione «Rete di parole». I collegamenti si calcolano al volo dall'archivio e non si salvano: nessuna modifica al database, nessuna riga nuova in `events`.

Tipi di collegamento (`src/core/relations.ts`):

| Tipo                           | Regola                                                                         | Fonte                     |
| ------------------------------ | ------------------------------------------------------------------------------ | ------------------------- |
| Stesso carattere               | i due lemmi hanno un carattere in comune (学 → 学生)                           | testo del lemma           |
| Stesso componente semantico    | un carattere di ciascuno ha lo stesso componente semantico (河, 海, 洗 con 氵) | Make Me a Hanzi, indice 2 |
| Stesso componente fonetico     | come sopra, con il componente fonetico (indice 1)                              | Make Me a Hanzi           |
| Omofoni                        | stesso pinyin numerico, quindi stessa sillaba e stesso tono                    | lemma                     |
| Stessa pronuncia, tono diverso | stesse sillabe senza tono, toni diversi (买 mǎi, 卖 mài)                       | lemma                     |
| Stesso campo                   | tag che inizia con `campo:` (per esempio `campo:cibo`)                         | tag                       |
| Stessi tag                     | altri tag in comune                                                            | tag                       |
| Stessa categoria               | stesso `categoryId`                                                            | categoria                 |

Decisioni:

- **Campo semantico = tag `campo:…`**, non una tabella a parte. Un campo è un gruppo di parole, e il tag lo esprime già senza nuove strutture.
- Una parola può comparire in più gruppi: la rete è un insieme di collegamenti, non una classificazione.
- Solo lemmi attivi (non archiviati). Il lemma stesso è escluso.
- I componenti vengono dall'indice dell'etimologia, caricato solo quando si apre la sezione (`src/data/etymologyIndex.ts`). Mentre carica, la sezione mostra i gruppi che non dipendono dall'indice.
- Tutti i gruppi hanno un colore fisso per tipo, dai colori di competenza e di sezione già presenti nei token CSS.

Limiti noti:

- I componenti semantici sono in forma radicale (氵). Un lemma che è esso stesso radicale (水) non si collega con 氵: la corrispondenza tra forma piena e forma radicale è un lavoro a parte.
- Il componente fonetico è solo quello indicato dalla fonte: per i caratteri ideografici la fonte non ne dà uno.

## Passi successivi (non ancora fatti)

2. Relazioni salvate (sinonimo, contrario, derivata, confusa con): tabella `lemmaRelations`, schema Dexie successivo, eventi `relation.create` e `relation.archive`, backup ed export.
3. Proposte dell'AI con copia e incolla, come il completamento, con stato «da verificare».
4. Pagina «Mappa» navigabile in SVG.
5. Uso delle relazioni negli esercizi (distrattori dello stesso campo, coppie di contrari).
