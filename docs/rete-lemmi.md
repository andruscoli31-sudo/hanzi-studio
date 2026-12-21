# Rete di parole

## Passo 1: collegamenti calcolati (in uso)

Tre punti di accesso, tutti senza modifiche al database e senza righe nuove in `events`. I collegamenti si calcolano al volo dall'archivio e non si salvano.

- **Scheda lemma** (`/archivio/lemma/:id`): riepilogo compatto, un conteggio per tipo, e il pulsante «Apri la rete». Non elenca le parole, per non occupare spazio.
- **Pagina albero** (`/archivio/lemma/:id/rete`, `RelationTreePage` e `RelationTree`): la parola al centro; i vicini si aprono un livello alla volta con «Mostra legami» / «Nascondi». Filtri per tipo (pulsanti con `aria-pressed`, «Tutti» per ripristinare). Ogni collegamento è una freccia colorata con i chip del tipo. «Centra» rende un vicino la radice, «Scheda» apre la scheda. Un percorso non torna su parole già nel ramo.
- **Scheda del mazzo di carte** (durante lo studio): pulsante «Rete» accanto ad «Approfondisci», che apre lo stesso albero in un pannello (`RelationSheet`, Esc chiude).

I colori dei tipi stanno in `src/features/archive/networkColors.ts` (un modulo senza componenti, per il refresh veloce di Vite).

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
- I componenti vengono dall'indice dell'etimologia, caricato solo quando si apre la scheda, l'albero o il pannello (`src/data/etymologyIndex.ts`). Mentre carica, mostra «Caricamento».
- Ogni tipo ha un colore fisso, dai colori di competenza e di sezione già presenti nei token CSS.

Limiti noti:

- I componenti semantici sono in forma radicale (氵). Un lemma che è esso stesso radicale (水) non si collega con 氵: la corrispondenza tra forma piena e forma radicale è un lavoro a parte.
- Il componente fonetico è solo quello indicato dalla fonte: per i caratteri ideografici la fonte non ne dà uno.

## Passi successivi (non ancora fatti)

2. Relazioni salvate (sinonimo, contrario, derivata, confusa con): tabella `lemmaRelations`, schema Dexie successivo, eventi `relation.create` e `relation.archive`, backup ed export.
3. Proposte dell'AI con copia e incolla, come il completamento, con stato «da verificare».
4. Pagina «Mappa» navigabile in SVG.
5. Uso delle relazioni negli esercizi (distrattori dello stesso campo, coppie di contrari).
