<!-- Opzioni di design proposte per le schermate secondarie: scelte fatte e varianti scartate, da cui ripartire. -->

# Opzioni di design: schermate secondarie

Ogni sezione mostra le tre varianti proposte (A, B, C, da sinistra a destra nell'immagine), quale è stata realizzata e che cosa cambiare per passare a un'altra. Le immagini sono in `docs/design-opzioni/`. Per chiedere una modifica basta indicare la schermata e la variante («grammatica, elenco: passa a C»).

## Scelte già fatte dal titolare

| Schermata          | Variante realizzata                                                                 |
| ------------------ | ----------------------------------------------------------------------------------- |
| Scheda del lemma   | B «Poster» (testata d'inchiostro, carattere enorme)                                 |
| Fine sessione      | A «Sigillo» (timbro 完, conteggi 2×2, azioni impilate)                              |
| Griglia HSK        | A «Quaderno» (田字格, livelli 一…六, caselle vuote tenui)                           |
| Grammatica, scheda | A «Trattato» (formula a blocchi, sezioni 一…八, differenze evidenziate, bollo ocra) |

## Scelte fatte in autonomia (senza domande, a fine lavoro)

| Schermata                                                                                                                               | Variante realizzata                                                                                                                                                                | Alternative                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Grammatica, elenco                                                                                                                      | A «Indice» (righe numerate per livello)                                                                                                                                            | B «Tessere» 2×2, C «Formule» (blocchi rossi con le parole fisse) |
| Grammatica, coda in Allenamento                                                                                                         | A «Indice» (numero grande, pulsante di avvio, righe)                                                                                                                               | B «Tessere», C «Formule»                                         |
| Grammatica, esercizi                                                                                                                    | sequenza a quattro tacche 一…四, opzioni squadrate, voti nei colori di terra, categorie d'errore come etichette                                                                    | nessuna alternativa disegnata                                    |
| Moduli e pagine di servizio (nuovo lemma, categorie, import/export, ascolto, scrittura, nuovo testo, completa, senza livello, aggiungi) | stile comune «Modulo»: carte piatte tra filetti, etichette in maiuscoletto, campi squadrati con fuoco vermiglio, pulsante «Scegli file» squadrato, link di ritorno in maiuscoletto | nessuna alternativa disegnata                                    |
| Lettore / Immersione                                                                                                                    | solo lo stile comune (link di ritorno, pulsanti, campi); impaginazione invariata                                                                                                   | da progettare                                                    |

## Fine sessione

![Fine sessione: A Sigillo, B Colophon, C Diario](design-opzioni/fine-sessione.png)

- **A «Sigillo»** (realizzata): timbro 完 inclinato, quattro conteggi in griglia 2×2.
- **B «Colophon»**: blocco nero con «12 carte viste» in grande e le altre voci in elenco.
- **C «Diario»**: colonna verticale 今日功课 in corsivo accanto all'elenco.

## Griglia HSK

![Griglia HSK: A Quaderno, B Sigilli, C Inchiostro](design-opzioni/griglia-hsk.png)

- **A «Quaderno»** (realizzata): livelli come fila 一…六 · 七–九, caselle a 田字格, iniziate in inchiostro.
- **B «Sigilli»**: numero del livello gigante, iniziate in vermiglio, scheda della parola come pannello nero.
- **C «Inchiostro»**: griglia su fondo nero, aggiunte in ocra, livelli con avanzamento «iniziate/totale».

## Grammatica: scheda della struttura

![Scheda, parte alta](design-opzioni/grammatica-scheda-1.png)
![Scheda, parte bassa](design-opzioni/grammatica-scheda-2.png)

- **A «Trattato»** (realizzata): sezioni numerate 一…八 e formula a blocchi.
- **B «Poster»**: testata nera con la struttura enorme, formula su una riga.
- **C «Fascicolo»**: formula a due frasi (fatto → conclusione) e indice a linguette per saltare alle sezioni.

La formula si genera da sola dal campo `pattern` di ogni scheda (`src/core/grammarView.ts`, `parsePattern`): parole cinesi = blocchi rossi con pinyin, parole latine = parti da riempire, parentesi = facoltativo. Le coppie sbagliato/giusto sottolineano da sole ciò che cambia (`diffSentences`). Nuove schede non richiedono lavoro di grafica.

## Grammatica: elenco e coda

![Elenco](design-opzioni/grammatica-elenco.png)
![Coda](design-opzioni/grammatica-coda.png)

- **A «Indice»** (realizzata): righe numerate per livello HSK.
- **B «Tessere»**: schede 2×2, striscia rossa se da ripassare.
- **C «Formule»**: ogni struttura mostra le sue parole fisse in blocchi rossi.

## Come cambiare variante

Le tre varianti usano gli stessi dati. Per passare a un'altra serve cambiare solo il markup del componente e il suo blocco di CSS in `src/styles/editoriale.css` (le sezioni sono commentate per schermata): `SessionSummary.tsx`, `HskGridPage.tsx`, `GrammarCardPage.tsx`, `GrammarListPage.tsx`, `GrammarTrainPage.tsx`. I test end-to-end usano nomi accessibili e `data-testid`, non le classi di stile.
