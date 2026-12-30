<!-- Istruzioni per tutte le future sessioni di Claude Code su questo progetto. -->

# CLAUDE.md — istruzioni per Claude Code

## Il progetto in tre righe

Hanzi Studio è un'app (PWA, offline-first) per lo studio del cinese mandarino, rivolta a studenti adulti italofoni da A1 a C1, con caratteri semplificati.
È un sistema adattivo che misura la competenza reale per ogni lemma e abilità, non un insieme di flashcard.
Il riferimento del progetto è `docs/specifica.md`: non va reinterpretato né modificato; se una scelta lo contraddice, fermarsi e chiedere conferma.

## Principi non negoziabili (dalla specifica)

1. **Il lemma è l'unità centrale.** Un lemma ha una sola identità e stati separati per ogni competenza; le flashcard sono solo viste generate dalle schede.
2. **La padronanza si misura per competenza e per trasferimento**, mai per numero di ripassi completati.
3. **Nessuno stato SRS viene modificato da contenuti generati dall'AI** senza una prestazione osservabile dello studente.
4. **Ogni dato ha origine tracciabile:** nessuno stato è riscritto senza un evento immutabile che lo giustifichi.

## Stack scelto in fase 0

Vite + React + TypeScript, React Router, react-i18next (it predefinito, en), vite-plugin-pwa, lucide-react, Vitest, ESLint + Prettier, CSS semplice con variabili (niente Tailwind né librerie di componenti), font locali in `public/fonts`.

Aggiunte in fase 1: Dexie (IndexedDB), @supabase/supabase-js (backup e login), Playwright (test end-to-end).
Aggiunta in fase 2: ts-fsrs (MIT) per la programmazione dei ripassi.
Aggiunte in fase 5: hanzi-writer (MIT) per la scrittura a mano e hanzi-writer-data (dati dei tratti, Arphic Public License) per i tratti dei caratteri.

**Non cambiarlo senza chiedere conferma.** Motivo: lo stack è stato scelto per restare leggero, offline-first, senza server e compatibile con Capacitor (app mobile in una fase successiva). Un cambio di libreria può rompere queste garanzie.

## Decisioni della fase 1 (da rispettare)

- **Storage locale**: IndexedDB con Dexie è la copia usata dall'interfaccia. Schema in `src/data/db.ts` (versione 1); ogni modifica allo schema è una nuova versione Dexie con migrazione testata (`src/data/migrations.ts`).
- **Repository unico**: tutto l'accesso ai dati passa da `ArchiveRepository` (`src/data/repository.ts`). Nessun componente React usa Dexie o Supabase direttamente (si usano `useData()` e `useRepoQuery()`). Un altro motore (per esempio SQLite nativo) sarà un'altra implementazione della stessa interfaccia.
- **Backup remoto**: Supabase, unidirezionale (dispositivo → server), una riga per backup nella tabella `backups` con il JSON completo; ritardo di 30 s, coda persistente offline, ultimi 30 backup. Il backup resta una copia di sicurezza a parte: la sincronizzazione è descritta sotto. Chiavi solo da `import.meta.env.VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`; mai la chiave `service_role`. Senza variabili l'app funziona e mostra "Backup remoto non attivo".
- **Lemma con id stabile**: UUID generato alla creazione, mai cambiato; la parola cinese non è mai una chiave. Deduplica dell'import: per id, poi per caratteri + pinyin numerico.
- **Cancellazioni logiche**: un lemma eliminato è `archived: true` e resta nel log. L'eliminazione definitiva esiste solo in Impostazioni, con doppia conferma, e lascia comunque gli eventi.
- **Eventi immutabili**: ogni modifica dell'archivio scrive un evento in `events` (tipo, entità, payload, data, dispositivo), nella stessa transazione. Il ripristino aggiunge eventi, non ne cancella.
- **Categoria**: un solo campo `categoryId` sul lemma (niente tabella di collegamento); categorie con un solo livello padre-figlio.
- **Pinyin**: si salva in tre forme (diacritici, numerica con `v` per ü e `5` per il neutro, senza toni per la ricerca) con le funzioni pure di `src/core/pinyin.ts`.
- **Preferenze di visualizzazione** (tema, lingua, pinyin visibile, dimensione del testo) in localStorage per applicarle prima del disegno; le impostazioni dell'archivio (dispositivo, backup, promemoria) nella tabella `settings`.
- Dati del vecchio progetto: l'unico ingresso è l'import del backup JSON di Hanzi SRS della fase 4 (vedi sotto); niente altri import automatici.

## Decisioni della fase 2 (da rispettare)

- **SRS per competenza**: uno stato per ogni coppia lemma-competenza (`srsStates`, indice univoco `[lemmaId+competency]`), che esiste solo dopo la prima risposta. Cinque competenze: riconoscimento, recupero, ascolto, pinyin, frase con lacuna (dalla fase 5 anche scrittura). Nessuna aggregazione in un solo "stato del lemma".
- **Parametri**: `ts-fsrs` con i pesi di default e senza casualità sugli intervalli (`enable_fuzz: false`), uguali per tutte le competenze finché non ci sono dati per differenziarli. La versione è in `SRS_PARAMS_VERSION` (`src/core/srs.ts`) e va salvata in ogni stato; se cambia qualcosa, cambiarla. Il calcolo accetta l'orologio (`now`) per i test.
- **Scrittura atomica**: ogni risposta scrive stato, riga in `reviews` (con `previousState`), contatore della sessione ed evento `review.answered` nella stessa transazione (`recordReview`). L'annullamento (`undoReview`) ripristina `previousState`, cancella la riga e scrive `review.undone`: il log degli eventi non perde mai nulla. Si annulla solo l'ultima risposta della coppia.
- **Schema Dexie v3**: la v2 è vuota (identica alla v1) solo per allineare il numero a quello della specifica della fase; le migrazioni v1→v3 e v2→v3 sono testate. Lo schema vive in `src/data/db.ts` (`SCHEMA_V3`; dalla fase 4 `SCHEMA_V4`).
- **Coda** (`src/core/studyQueue.ts`): ordine lessicografico trasparente, senza pesi numerici: 1) scaduti, 2) errori recenti non corretti (ultima risposta della coppia nelle ultime 24 ore = Again), 3) stati fragili (stabilità < 2 giorni e scadenza entro 24 ore) e modalità mai provate di lemmi introdotti prima di oggi, 4) nuovi lemmi nel limite giornaliero (si parte dalla categoria scelta, poi dal livello HSK più basso). La priorità decide **quali** elementi entrano; l'ordine nella sessione alterna le modalità, non ripete il lemma e tiene ogni modalità sotto il 40% (la quota sale solo se le modalità disponibili non bastano). La coda si costruisce a inizio sessione, non a ogni tocco.
- **Nuovi lemmi**: il limite è sui lemmi (la prima risposta di un lemma è di oggi), non sulle carte. Un lemma nuovo parte dal riconoscimento; le altre modalità arrivano dal giorno dopo.
- **Il limite vale per ogni strada** (0.12.1): anche i giri di accoppiamento usano parole mai viste solo se la sessione le introduce già (`introducing` in `matchingPool`); il conto del giorno guarda tutto l'archivio, non solo i filtri.
- **Valutazione**: Again=1, Hard=2, Good=3, Easy=4. Una scelta sbagliata nelle modalità a scelta vale Again e si registra subito; da corretta si sceglie il voto.
- **Pinyin negli esercizi**: nascosto nella domanda, visibile dopo la risposta e solo se il pulsante globale lo permette (la sola eccezione sono le opzioni della modalità Pinyin, che sono la risposta). Lo stato del pulsante è la preferenza di visualizzazione in localStorage (non c'è una seconda impostazione «pinyin di default» nella tabella `settings`).
- **Limite dei ripassi** (0.13.0): `ui.settings.revPerDay` (100, 0 = nessun limite) vale per la sessione di oggi e conta le risposte del giorno su parole già incontrate, in tutto l'archivio; non tocca le parole nuove né le date FSRS. Raggiunto il limite, «Continua lo stesso» (`oltre=1`) lo toglie per quella sessione.
- **Un solo numero in Home** (0.13.0): Home e sessione usano la stessa `buildSessionQueue` (`src/core/sessionQueue.ts`), così il numero grande è la lunghezza vera della sessione. Niente altri totali di carte in Home.
- **Registro delle Impostazioni** (`src/core/settingsRegistry.ts`): contiene solo voci che hanno un effetto; una voce nuova si aggiunge insieme al codice che la usa. Aspetto e suoni si applicano in `src/app/look.ts`.
- **Impostazioni del ripasso** nella tabella `settings`: `srs.newCardsPerDay`, `srs.sessionMinutes`, `srs.enableSwipe`, `srs.competencies`.
- **Nessun contenuto generato dall'AI** tocca gli stati SRS: solo risposte osservate dello studente.

## Decisioni della fase 4 (da rispettare)

- **Import da Hanzi SRS** (`src/core/hanziSrs.ts`, pagina `/archivio/import-hanzi-srs`): parser e piano puri, tutto nel browser; mappatura e casi ambigui in `docs/migrazione-hanzi-srs.md`. Anteprima senza scritture; conferma = copia di sicurezza locale (`src/app/safetyCopy.ts`) + una sola transazione Dexie (`applyHanziSrsImport`, che ricalcola il piano dentro la transazione).
- **legacyId**: ogni elemento importato conserva l'id originale con prefisso `hanzisrs:` (lemmi, frasi, stati, risposte). Schema Dexie v4 (`SCHEMA_V4`) con indice `legacyId`; migrazione v3→v4 in `src/data/migrations.ts`, testata. Il `legacyId` sopravvive alla modifica del lemma e ai ripassi successivi (passato da `modifyLemma` e `recordReview`, senza toccare il calcolo di `scheduleReview`). La seconda importazione non duplica nulla.
- **Competenza fissa**: tutti gli stati e tutti i ripassi importati vanno alla competenza **riconoscimento** (`LEGACY_COMPETENCY` in `src/core/hanziSrs.ts`). Nessuna deduzione da `set.faces`, nessuna scelta nell'anteprima. Le altre competenze partono come nuove.
- **Voti fissi**: 0 → 1 (Ancora); 1, 2, 3, 4 invariati; 5 → 4 (Facile). Il voto vuoto (assente, `null` o testo vuoto) viene escluso e segnalato. Altri valori non interpretabili scartano la risposta e vengono segnalati (`legacyGrade`).
- **Niente valori inventati**: un campo SRS non interpretabile lascia la competenza nuova; una data non valida scarta la risposta; un `k` sconosciuto (per esempio e, i, t, c) importa la risposta com'è in `review.legacy`, senza interpretarlo, e il riepilogo conta i casi.
- `ret` e `rate` della vecchia app sono registrati in `settings` (`import.hanziSrs.settings`) ma **non applicati**: il ripasso resta quello della fase 2.
- **Dati reali mai nel repository**: solo la fixture sintetica `src/test/fixtures/hanzi-srs-sintetico.json`; il `.gitignore` esclude `*backup*.json` e `*hanzisrs*.json` (senza distinguere maiuscole e minuscole).
- Dalla fase 5 le categorie HSK del backup seguono il modello HSK 3.0 (vedi sotto e `docs/migrazione-hanzi-srs.md`).

## Decisioni della fase 5 (da rispettare)

- **Solo HSK 3.0** (`docs/modello-hsk.md`): `hskLevel` da 1 a 9 o `null` (`HSK_LEVELS`), con `hskLevelSource` = `backup`, `manual` o `ai`, presente solo se c'è un livello. I livelli HSK 2.0 non sono livelli: diventano il tag `hsk2.0-n`. Schema Dexie v5 (`SCHEMA_V5`, stessi indici della v4) con migrazione `upgradeV4toV5` (livelli salvati → `null` + tag, con eventi); anche il ripristino di backup con `schemaVersion < 5` converte allo stesso modo. Nessun codice riempie i livelli mancanti: sarà uno strumento di una fase successiva.
- **Import da Hanzi SRS**: «HSK 3.0/n» (1–9) → livello con fonte `backup`; «HSK1»…«HSK6» → tag `hsk2.0-n`; fuori scala o conflitti segnalati; l'anteprima conta livello 3.0, solo tag 2.0, senza livello.
- **Scrittura a mano** (`docs/scrittura-a-mano.md`): competenza `writing` (sesta), con il proprio stato SRS come le altre. Motore: hanzi-writer in modalità quiz, verifica tratto per tratto con ordine e direzione (specifica, sezione Caratteri). Errori di ordine e direzione = errore grafico. Funzioni pure in `src/core/handwriting.ts` (classificazione degli errori, 3 candidati in locale, esito). Corretto = tutti i caratteri completati, senza errori di ordine o direzione e senza suggerimenti; sbagliato = Again registrato subito.
- **Nessun tratto salvato**: l'esito va nel campo facoltativo `review.writing` (conteggi, candidati, tempo), non indicizzato; nessuna nuova versione Dexie per la scrittura.
- **Dati dei tratti**: `npm run strokes` copia `hanzi-writer-data` in `public/strokes/` (escluso dal repository, servito dallo stesso sito, mai da server esterni); la licenza Arphic PL è in `licenses/ARPHICPL.TXT` e accanto ai dati. Il service worker li tiene alla prima lettura (non sono nella precache).

## Decisioni della fase 6 (da rispettare)

- **Ripasso infinito** (`docs/ripasso-infinito-e-scrittura.md`, decisione A): `buildExtraQueue` prende solo carte con stato e non scadute; di default ogni risposta scrive solo l'evento `review.extra` (nessuna riga in `reviews`, nessuna modifica in `srsStates`); `srs.extraUpdatesState` (spenta) la fa passare da `recordReview`; limite `srs.extraPerDay` (50); annullamento con `review.extra.undone`; conteggi separati nel riepilogo e in Statistiche.
- **Scrittura (produzione)** (decisione B): competenza `production` (settima), distinta da `writing`. Valutazione locale in `src/core/production.ts` con risposte accettate (lemma, frasi, `acceptedAnswers`); errore (significato, carattere, pinyin) solo se certo, altrimenti «da verificare»: «Contesto: è giusta» registra `production.contest` e aggiunge l'alternativa, «Era sbagliata» vale Again. Esito in `review.production`. Nessuna AI.
- Nessuna nuova versione Dexie in fase 6: i nuovi campi sono facoltativi e non indicizzati.

## Decisioni della fase 7 (da rispettare)

- **7a Lettore** (`docs/fase-7a-lettore.md`): testi dell'utente nella tabella `texts` (schema Dexie v6, `upgradeV5toV6`), con fonte obbligatoria; divisione in parole con corrispondenza più lunga sull'archivio, senza dizionari esterni (CC-CEDICT è CC BY-SA: consentita per decisione del titolare, con attribuzione e licenza annotata); il lettore non modifica gli stati SRS; la pressione prolungata crea un lemma senza stati («non ancora studiato»), con il tag `da-completare` se mancano pinyin o significato; parola «nota» = stabilità media ≥ soglia (`reader.knownThresholdDays`, 7).
- **7b Ascolto** (`docs/fase-7b-ascolto.md`): voce sintetica dichiarata come tale; nessun audio presentato come registrazione reale; la competenza ascolto usa gli audio importati dall'utente, con fonte e licenza obbligatorie, e dove mancano la voce sintetica del dispositivo e le registrazioni distribuite con l'app (`audioSource`: `imported`, `recorded` o `tts`; poche parole nuove al giorno, mai al posto delle scadute) (anche CC BY-NC: i file restano sul dispositivo) e parlante per le licenze con attribuzione; nessun file audio dell'utente nel repository (ammesse dal titolare solo le registrazioni libere di `docs/registrazioni.md`), nei backup o nell'export JSON (solo metadati); limite `audio.maxTotalMB` (200); schema Dexie v7 (`exampleId`, `upgradeV6toV7` con `needsMetadata` per gli audio di prima); dettato nella stessa competenza, esito in `review.listening`; test solo con toni sintetici generati dal test.
- **7c Grammatica** (`docs/fase-7c-grammatica.md`): 12 schede statiche, ora in `public/catalogo/grammatica/` con lo stesso id (it/en, cinese sempre con pinyin, `status: 'toVerify'` finché una fonte non le verifica); competenza `grammar` con stato per struttura in `grammarStates` e cronologia in `grammarReviews` (schema Dexie v8, `upgradeV7toV8`), fuori da `COMPETENCIES` dei lemmi e con lo stesso calcolo `scheduleReview`; sequenza riconoscimento → riordino → traduzione → produzione libera; un errore vale Again; categorie d'errore order/particle/logic/classifier registrate nell'evento `grammar.answered`.

## Ponte con Interactive e sincronizzazione (versione 0.9.0, da rispettare)

- **Contratto comune** (`docs/ponte.md`): `src/ponte/` e `supabase/hanzi-comune.sql` sono identici nel repository `interactive-hanzi`. Si cambiano insieme, con lo stesso esempio di prova; qui sono esclusi da Prettier.
- **Interactive non tocca mai lemmi o stati**: scrive arrivi in sola aggiunta. Studio li trasforma in propri eventi solo quando l'utente accetta (`src/data/bridge.ts`, `acceptArrivals`). Guardare o ascoltare non è un ripasso. L'inglese del dizionario non diventa mai la traduzione italiana.
- **Sincronizzazione** (`docs/sincronizzazione.md`): più dispositivi alla pari; le risposte si sommano e gli stati si ricalcolano (`src/core/reviewMerge.ts`, `src/data/sync/`). Ogni nuova tabella dell'archivio va aggiunta a `portaStudio` con un test; ogni nuova chiave di `settings` va classificata in `settingsClassification.ts`.
- **Preferenze comuni** (`src/app/commonPrefs.ts`): tema, pinyin e dimensione del testo valgono nelle due app, se l'utente non le separa.
- **Collegamenti**: sempre con `InteractiveLink` (porta il ritorno al punto esatto; dalla sessione salva la coda con `resumeSession.ts`).

## Catalogo di partenza (versione 0.10.0, da rispettare)

- **Contenuti = file** (`docs/catalogo.md`): JSON di sola lettura in `public/catalogo/`, con manifest generato da `npm run catalogo`. Aggiungere contenuti non richiede modifiche al codice né ai test (che usano il catalogo sintetico in `src/test/fixtures/catalogo`).
- **Fuori dall'archivio**: nessuna tabella Dexie, niente backup, export, sincronizzazione o eventi per il catalogo. Si legge solo da `CatalogSource` (`src/data/catalogo.ts`); parsing e validazione puri in `src/core/catalogo.ts`; si scrive solo con `ArchiveRepository`.
- **Dal catalogo all'archivio** (`src/core/catalogoArchivio.ts`): eventi normali, nessuno stato SRS, nessun doppione per caratteri + pinyin numerico anche tra gli archiviati, si riempiono solo campi vuoti. Se il catalogo non risponde, la griglia HSK e l'aggiunta automatica lavorano come prima (tag `da-completare`). In coda di grammatica: le 12 iniziali, quelle scelte (`srs.grammarActive`) e quelle con uno stato.
- **Interfaccia** (`src/features/catalog/`): pagina `/archivio/catalogo` con livello, tipo e ricerca nell'indirizzo; elenchi virtualizzati o a pagine; ogni voce `toVerify` porta l'etichetta «da verificare»; una frase sbagliata è sempre scritta come tale.
- **Id stabili**: mai cambiati né riusati; una voce si ritira con `retired`. Le 12 schede di grammatica iniziali (`INITIAL_GRAMMAR_IDS`) conservano l'id di prima, a cui sono legati stati e cronologia.

## Resoconto per il tutor (da rispettare)

- **Contratto** (`docs/resoconto-tutor.md`): un solo file Markdown con blocco JSON finale, `schemaVersion: 3`; se cambia il significato o il nome di un campo, la versione sale. Calcoli in `src/core/dailyReport.ts`, testo in `src/core/dailyReportMarkdown.ts`, dati da `loadDailyReportData()`.
- **Privacy**: solo conteggi, impostazioni di studio e parole di studio con i loro esiti. Sole eccezioni, ammesse dal titolare e che si possono togliere una per una prima di copiare: le risposte ai contenuti dell'AI e la nota scritta per il resoconto. Niente testi del lettore, testo dei materiali IA, audio, note delle schede, risposte scritte negli esercizi, identificativi di dispositivo o account.
- **Due misure, un solo nome ciascuna** (`src/core/outcomes.ts`): `retention` = voto ≥ 2, `quality` = voto ≥ 3. Mai «accuratezza» da sola.

## Accoglienza e pagine unite (versione 0.14.0, da rispettare)

- **Barra**: Home, Allenamento, Immersione, Archivio, Statistiche. Le Bozze si raggiungono dall'avviso «Da completare» in Archivio (`ToCompleteNotice`), che compare solo se manca qualcosa.
- **Primo avvio** (`src/features/today/FirstRun.tsx`): solo ad archivio vuoto. Livello (`srs.startLevel`, da cui parte anche l'aggiunta automatica), parole nuove al giorno, poi la sessione con `primo=1`: una riga di spiegazione, niente filtri e niente accoppiamento.
- **Una pagina per ogni scopo**, con le viste in `?vista=` (`src/app/ViewTabs.tsx`): `/brain` (La tua AI: prepara, contenuti, su misura), `/bozze` (bozze, completa con AI, senza livello), `/immersione/nuovo` (ogni nuovo testo). Gli indirizzi di prima rimandano qui: non toglierli. `/bozze?vista=arrivi` fa parte del contratto del ponte.
- **Statistiche**: in alto quattro numeri e un grafico, il resto in gruppi chiusi (`Fold`) che si calcolano solo se aperti. Una misura nuova va in un gruppo, non nella sintesi.
- **Interactive in Home**: un riquadro solo (`InteractiveCard`), con l'invito alle novità dentro. La prova comune `ponte` vuole consiglio e invito visibili insieme.

## Aiuto e feedback (versione 0.15.0, da rispettare)

- **Pagina `/aiuto`** (`src/features/help/`), da Impostazioni: controllo rapido, soluzioni, domande frequenti, quattro tipi di messaggio (problema, idea, domanda, feedback). Indirizzo e oggetto in un solo file (`src/core/support.ts`), nella stessa forma di Instant Rhythm: `[Nome app - Tipo]`.
- **L'app non invia nulla**: apre solo l'app di posta della persona. I dati tecnici si vedono prima e si possono cancellare; mai contenuti dell'archivio, salvo la parola segnalata dalla sua scheda.
- **Istruzioni vere**: se cambia il nome di un pulsante o di una sezione citati in `help.*`, si aggiornano anche lì, in italiano e in inglese.
- **Errori di pagina**: `CrashGuard` (`src/app/CrashGuard.tsx`) attorno alle pagine e all'app intera; mai lo schermo bianco.

## Parole simili e confuse (da rispettare)

- **Solo l'ordine** (`docs/parole-simili.md`): `spaceSimilar` distanzia le parole simili dopo che la coda è scelta; non cambia mai quali carte entrano né le date FSRS. Niente esercizi di confronto tra parole simili.
- **Confusione**: `review.confusedWith` (id del lemma) sulla risposta, evento `review.confused`; il voto resta quello dato.

## Contenuti dell'AI (da rispettare)

- **Copia e incolla** (`docs/contenuti-ai.md`): nessuna chiamata a servizi AI. Formato `hanzi-studio/import@2` in `src/core/activityImport.ts`, istruzioni in `src/core/tutorPrompt.ts` (l'esempio è provato dai test: cambiano insieme). La versione 1 resta leggibile.
- **Contenuto e risposte separati**: `activities` e `activityProgress` (schema Dexie v13). Reimportare non crea doppioni e non tocca le risposte date. Le risposte non modificano mai FSRS.
- **Dati non fidati**: sempre testo, mai HTML.
- **Un solo confine di giorno**: `src/core/day.ts`, mezzanotte del dispositivo.

## Punti e dinastie (da rispettare)

- **Strumento parallelo**: i punti sono ammessi, ma non modificano mai FSRS o la padronanza, non sostituiscono le statistiche e si possono nascondere dalle impostazioni.
- **Calcolati, non accumulati** (`docs/punti.md`): i punti vengono dalle risposte registrate (`scoreAnswers`); nella tabella `days` si salva solo ciò che dopo non si ricostruisce (scadute a inizio giornata, obiettivo, punti dei giorni chiusi).
- **Si azzerano ogni giorno**, senza perdite, colpe o punizioni; resta la collezione delle dinastie. Valori e regole in un solo file (`src/core/points.ts`); scala in `src/core/dynasties.ts`.
- **La collezione non diminuisce mai** (`docs/dinastie.md`): conta punti e obiettivo salvati di ogni giorno. Sfide e traguardi in `src/core/challenges.ts`; nessuna sfida chiede parole nuove; i traguardi contano le parole consolidate, non i ripassi.
- **Disegni originali** in `src/features/points/dynastyArt.tsx`, colori fissi nei due temi in `src/styles/dinastie.css`; fatti storici con fonte in `dynastyCards.ts`.

## Mascotte, monete e obiettivi (versione 0.16.0, da rispettare)

- **Richiesta del titolare** (`docs/mascotte.md`): prevale su `docs/specifica.md`, che il titolare considera da rifare; la specifica non va comunque modificata.
- **Parallela allo studio**: niente di `src/core/pond/`, `src/data/pond.ts` e `src/features/pond/` scrive in FSRS, risposte, padronanza o coda (lo prova `src/data/pond.test.ts`). La mascotte non è mai triste, non rimprovera, non notifica.
- **Registro delle monete** (`coinMoves`): a sola aggiunta, id deterministici (`COIN_IDS`), saldo = somma. Si scrive solo da `repo.pond`.
- **Schema Dexie v14**: `dailyPlans`, `mascots`, `coinMoves`. Due dispositivi si fondono (`mergePlans`, `mergeGenerations`) e la sincronizzazione ignora le eliminazioni di queste tabelle.
- **Accrediti e feste**: si passa sempre da `settlePond` (`src/features/pond/settling.ts`); nei test end-to-end `seed` crea la mascotte già nata, con `legend: true` si vede la leggenda.
- **Obiettivi del giorno** (`src/core/pond/goals.ts`): fissi da quando si creano a mezzanotte, si calcolano dalle risposte registrate; il ripasso infinito non conta. Danno monete, mai punti.

## Elimina tutto (versione 0.17.0, da rispettare)

- **Unica eccezione agli eventi immutabili**, richiesta dal titolare (`docs/elimina-tutto.md`): `eraseEverything` cancella archivio, eventi e copie di questo dispositivo.
- **Prima si esce dall'account e si dimenticano le impronte, poi si cancella**: la cancellazione non deve mai propagarsi al server o agli altri dispositivi. Un nuovo database locale va aggiunto anche lì.
- **Schermata**: 30 secondi di lettura, conferme e parola non si accorciano; i numeri sono veri e i testi dicono che cosa resta online.

## Regole di lavoro

1. Leggere `docs/specifica.md` prima di lavorare. Se una scelta la contraddice, fermarsi e chiedere conferma.
2. Non lavorare direttamente su `main`: usare un ramo di lavoro. Il merge su `main` è autonomo: pull request piccole, squash merge appena i controlli sono verdi, poi verifica della pubblicazione (autorizzazione del titolare).
3. Commit piccoli e frequenti, messaggi in italiano nel formato `tipo: descrizione` (es. `feat: aggiunge shell di navigazione`, `chore: configura eslint`).
4. Dipendenze e dati: si possono usare librerie e dati di qualsiasi licenza, scelti dal titolare del progetto. Obblighi da rispettare: citare fonte e autori nell'app; per i dati con condivisione allo stesso modo (CC BY-SA) il materiale derivato resta sotto la stessa licenza; la licenza di ogni fonte va annotata in `docs/` accanto all'uso. Nessun dato dell'utente viene inviato a servizi esterni. Restano le eccezioni già in uso: Wikimedia Commons per le immagini delle parole (vedi `docs/decisioni-porting.md`), e Arphic Public License per i dati dei tratti (licenza in `licenses/ARPHICPL.TXT`).
5. Nessuna chiave API, nessun Supabase, nessuna chiamata a modelli di intelligenza artificiale finché la specifica non lo prevede (backend e AI non esistono in fase 0).
6. Ogni file nuovo inizia con un commento di una riga che dice a cosa serve (per i file JSON, che non ammettono commenti, vale una chiave `_commento` dove è possibile).
7. Le route devono funzionare anche da file statici; i font non si caricano da servizi esterni.
8. Testi dell'interfaccia sempre tradotti (`src/i18n/it.json` e `en.json` con le stesse chiavi).

## Comando da eseguire prima di ogni commit

```bash
npm run lint && npm run typecheck && npm run test
```

Prima di una consegna eseguire anche `npm run build`, `npm run format:check` e `npm run test:e2e`.
Nota: Vite 8 non avvia due server di sviluppo per lo stesso progetto; chiudere `npm run dev` prima di `npm run test:e2e`.
