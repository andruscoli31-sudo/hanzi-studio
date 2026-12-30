# Mascotte, monete, stagno e obiettivi del giorno (0.16.0)

Richiesta del titolare del 30 dicembre 2026. **Prevale su `docs/specifica.md`**, che il titolare considera da
rifare: in particolare sul principio 5 («nessuna funzione decorativa»). La specifica non è stata modificata.

## Principio

È intrattenimento parallelo allo studio. Si guadagna studiando, ma niente di ciò che succede qui modifica
FSRS, padronanza, coda di studio o statistiche. Lo dimostra `src/data/pond.test.ts` («lo studio non cambia»):
ogni scrittura sulle tabelle di studio, durante le funzioni nuove, fa fallire il test.

La mascotte non è mai triste, affamata o delusa, non rimprovera e non manda notifiche.

Fuori da questa versione: test di livello, riconoscimento dello studio fatto prima, esercizi sui toni, account
al primo avvio, lezioni per principianti, percorso HSK, pagamenti veri (`docs/negozio-futuro.md`).

## Dove sta che cosa

| Parte                      | File                             |
| -------------------------- | -------------------------------- |
| Forme, traguardo, stirpe   | `src/core/pond/mascot.ts`        |
| Obiettivi del giorno       | `src/core/pond/goals.ts`         |
| Monete e accrediti         | `src/core/pond/coins.ts`         |
| Catalogo e abbigliamento   | `src/core/pond/shop.ts`          |
| Pagamenti (solo contratto) | `src/core/pond/payments.ts`      |
| Lettura e scrittura        | `src/data/pond.ts` (`repo.pond`) |

## Dati (schema Dexie 14)

| Tabella      | Una riga per                     | Con due dispositivi                                                                                                             |
| ------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `dailyPlans` | giorno                           | vale il piano creato prima; gli obiettivi completati si sommano                                                                 |
| `mascots`    | generazione                      | vince la nascita più vecchia, con il suo elenco di partenza; nome e traguardo cambiati dopo valgono; forme e massimi si sommano |
| `coinMoves`  | movimento, con id deterministico | si sommano; lo stesso id è lo stesso movimento                                                                                  |

Ciò che si indossa sta nelle impostazioni (`ui.settings.mascot.look`): vale l'ultima scelta. Gli oggetti
posseduti non si salvano: si ricavano dagli acquisti nel registro e, per i premi, dalle forme raggiunte.

Le tre tabelle entrano in backup, esportazione, ripristino e sincronizzazione. Il SQL condiviso non cambia:
accetta già qualunque tabella. **Da qui niente si elimina**: un dispositivo con una versione precedente
dell'app non conosce queste tabelle e le segnalerebbe come sparite; la porta di sincronizzazione ignora
quelle eliminazioni e rimanda le righe (test in `portaStudio.test.ts`).

Ogni cambiamento scrive un evento: `goals.planned`, `goal.completed`, `mascot.born`, `mascot.target`,
`mascot.renamed`, `mascot.form`, `coins.moved`, `text.read`.

## Regole

**Consolidata** = la stessa misura dei traguardi: stabilità media di almeno 7 giorni. Le parole si
confrontano per caratteri, quindi l'elenco di partenza resta valido anche quando due schede si uniscono.

**Traguardo** = parole HSK fino al livello scelto, non consolidate alla nascita. Soglie: carpa 25%, lunghi baffi
60%, drago 90%. Vale il massimo mai raggiunto. Una perla ogni 5%; dentro una forma la carpa cresce fino al 12%.

**Monete**: i valori sono in `COINS` (`src/core/pond/coins.ts`).

**Quando si accredita**: all'apertura dell'app, al ritorno in Home e a fine sessione. Si controllano oggi,
ieri, questa settimana e la scorsa.

## Decisioni prese durante il lavoro

1. **Obiettivo di ripasso in carte, non in parole.** Una parola può scadere in più modalità. Il conto è lo stesso
   del limite giornaliero (risposte su parole incontrate prima di oggi), così l'obiettivo si può sempre
   raggiungere senza superarlo.
2. **Il giorno dell'attivazione conta per intero** per gli obiettivi: chi comincia oggi finisce la prima sessione
   prima di vedere la leggenda, e un obiettivo barrato senza monete sembrerebbe un errore. Le sfide della
   settimana già complete prima di quel giorno invece non danno monete.
3. **Non più di tre sfide pagate alla settimana**, anche se si cambiano le competenze attive.
4. **Se manca un punto debole fattibile** (per esempio il primo giorno), al suo posto entra un secondo obiettivo
   vario. Se in un giorno gli obiettivi possibili sono meno di tre, il premio «tutti» arriva completando quelli.
5. **«Un testo o dialogo» si completa** con le attività dell'AI già esistenti oppure con «Ho finito di leggere» in
   fondo al lettore. È solo un evento: non dà punti e non tocca nessuno stato.
6. **Accoppiamento fuori dal gioco** se è spento nelle impostazioni.
7. **Drago d'oro**: drago con traguardo 7–9 e, nello stesso momento, il 90% di tutte le parole HSK consolidate.
8. **Chi sa quasi tutto** e non ha nessun livello con 50 parole mancanti può scegliere comunque il 7–9.
9. **Forme saltate**: se la carpa supera due soglie insieme arrivano le monete di tutte e due, ma si festeggia solo
   l'ultima.
10. **Saldo sotto zero** (due acquisti senza rete): si mostra 0 e le monete successive coprono prima la differenza.

## Predisposto per il test di livello

`reached` ricorda se una forma viene dallo studio o da un `test`, e il registro ammette movimenti `test`.
Nessuna interfaccia e nessun codice li scrive.

## Arte (fase 3, rivista nella 0.18.0)

- **Stile**: paesaggio a china in verde giada (cime nella nebbia, lago, bambù, scogliera con sentiero di pietre). Le quattro scene, gli arredi e il loto sono i disegni approvati dal titolare. Mascotte e accessori sono quelli di prima, portati allo stesso stile: contorni più fini nel verde inchiostro `#1a2b23` e colori un poco meno saturi.
- **Solo SVG finali** in `src/features/pond/arte/`, ripassati con SVGO (una cifra decimale): circa 170 KB compressi, sotto il limite di 200 KB di `art.test.ts`, tenuti offline dal service worker.
- **Un file per ogni parte che si muove** (coda, pinna, occhi, baffi, testa del drago, perla, nuvola) e un disegno unico `_piccola` per le misure piccole. Ogni SVG è un'immagine a parte: gli id di sfumature e ritagli non possono confondersi tra loro.
- **Acqua, nebbia e bambù**: livelli sopra la scena, sotto la mascotte (`riflessi.svg`, `fronda_sx.svg`, `fronda_dx.svg` e un banco di nebbia in CSS, del colore di ogni scena). Le scene restano intere: nel negozio e nelle anteprime si vedono anche senza i livelli.
- **Movimento**: solo `transform` e opacità in CSS (`src/styles/stagno.css`). Fermo con le animazioni ridotte (del telefono o dell'app) e con «Animazioni della mascotte» spenta (`data-mascot="still"`).
- **Tema scuro**: il paesaggio si abbassa di luminosità (`--pond-dim`); mascotte, fumetto e saldo restano pieni.
- **Fascia e pagina**: un doppio filo, inchiostro e giada, come la montatura di un rotolo. Da 48rem la fascia è alta 15rem e inquadra dalla cima del padiglione all'acqua; lanterne (in cima alla scena) e, sugli schermi larghi, il loto (in basso) si vedono solo nello stagno.
- **Ancoraggi**: tre corporature (avannotto, carpa, drago). Un accessorio ha un disegno per corporatura (`occhiali_oro_drago`), altrimenti vale quello della carpa. `art.test.ts` prova ogni forma con ogni oggetto.

## Leggenda, stagno e negozio (fase 4)

- **Leggenda** (`Legend.tsx`, `LegendGate.tsx`): si apre da sola solo in Home, con parole in archivio, mascotte accesa, carpa non ancora nata e nessun altro foglio aperto. Chi è nuovo la vede quindi al ritorno dalla prima sessione. «È già vista» non è un'impostazione: vale se la carpa esiste, così un secondo dispositivo non la ripete. Saltare, premere Indietro o Esc valgono come «Salta».
- **Stagno** (`PondPage.tsx`): quattro viste in `?vista=`; `?leggenda=1` riapre la leggenda senza regalo.
- **Negozio**: toccare un oggetto lo prova nello stagno, anche senza comprarlo; la «telecamera» scende sulla carpa o sale sulle decorazioni. L'acquisto chiede sempre conferma, e l'oggetto comprato si indossa subito.
- **Frasi** (`phrases.ts`, testi in `pond.say`): 24, mai la stessa due volte di fila.

## La mascotte nell'app (fase 5)

- **Home**: `HomePond.tsx`, fascia alta 8,6rem (15rem sugli schermi larghi) con la scena comprata; tutta la fascia apre lo stagno, il saldo apre il borsellino. Numero e pulsante del ripasso restano visibili senza scorrere a 390×844 (lo prova `e2e/mascotte.spec.ts`).
- **Saluto**: una volta al giorno per dispositivo (`localStorage`, non nell'archivio).
- **Festa degli obiettivi**: `settling.ts` tiene da parte ciò che è successo mentre nessuna schermata poteva festeggiarlo (per esempio durante la grammatica) e lo consegna alla prossima.
- **Fine sessione**: `SessionFinish` accredita subito; con la mascotte spenta lo fa in silenzio.
- **Tuffo**: 580 ms dentro l'intestazione, senza prendere tocchi; la carta si carica intanto.
- **Forma nuova**: `CeremonyGate` in Home, a fine sessione e nello stagno; dopo «Continua» non si ripete da sola.
- **Attese e schermate vuote**: `src/app/Quiet.tsx`.
