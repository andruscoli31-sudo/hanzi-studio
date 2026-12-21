<!-- Mappatura dell'import dal backup JSON di Hanzi SRS (vecchia app) verso Hanzi Studio: regole, decisioni, casi non gestiti. -->

# Migrazione da Hanzi SRS

L'app importa il backup JSON della vecchia app Hanzi SRS da **Archivio → Importa ed esporta → Importa da Hanzi SRS** (`/archivio/import-hanzi-srs`).

- Il file viene letto solo nel browser e non lascia il dispositivo.
- Prima della conferma c'è un'anteprima che non scrive nulla.
- Alla conferma l'app salva e scarica una copia di sicurezza dell'archivio attuale, poi importa tutto in una sola transazione Dexie: o tutto o niente.

Codice:

- `src/core/hanziSrs.ts`: lettura, conversione e piano; funzioni pure.
- `src/data/dexieRepository.ts`: `previewHanziSrsImport` e `applyHanziSrsImport`.
- `src/features/archive/HanziSrsImportPage.tsx`: la pagina.

Test:

- `src/core/hanziSrs.test.ts` e `src/data/hanziSrsImport.test.ts`: test unitari e sul repository.
- `e2e/hanzi-srs.spec.ts`: test end-to-end.
- Dati di prova: solo la fixture sintetica `src/test/fixtures/hanzi-srs-sintetico.json`, inventata e anonima.

**I backup reali non vanno mai nel repository.** Il `.gitignore` esclude `*backup*.json` e `*hanzisrs*.json`, anche con le maiuscole.

## Verifica del file

Il file è valido se è un oggetto JSON con `dict`, `cards` e `log` come array e `srs` come oggetto. `set` è facoltativo ma, se c'è, deve essere un oggetto. Messaggi chiari per:

- file non JSON;
- JSON che non è un oggetto;
- sezioni mancanti o con il tipo sbagliato;
- backup di Hanzi Studio, da ripristinare invece da Archivio → Importa ed esporta.

Gli elementi illeggibili (non oggetti o senza `id`) si saltano e si contano nel riepilogo.

## Mappatura

### Rapporto tra `dict` e `cards`

Il dizionario (`dict`) è l'elenco delle voci. Le schede (`cards`) sono le voci messe in ripasso e puntano alla voce con `dictId`.

Lo stato di ripasso (`srs`) e lo storico (`log`) sono legati alla **scheda** (chiave e campo `id`), non alla voce.

Il lemma è l'unità centrale della nuova app, quindi:

| Origine                                                     | Diventa                                                               | legacyId                                |
| ----------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------- |
| voce `dict` con `cat: "Vocaboli"` (o categoria sconosciuta) | un **lemma**, arricchito dalla sua scheda                             | `hanzisrs:dict:<id>`                    |
| scheda senza `dictId`, o con un `dictId` che non esiste     | un **lemma** con i dati della scheda                                  | `hanzisrs:card:<id>`                    |
| voce `dict` con `cat: "Frasi"`                              | una **frase d'esempio**, collegata ai lemmi che contiene              | `hanzisrs:dict:<id>`                    |
| voce `dict` con `cat: "Testi"`                              | niente: contata nel riepilogo (rinviata)                              | —                                       |
| `exIt` / `exPy` di una scheda                               | una **frase d'esempio** del lemma della scheda                        | `hanzisrs:card:<id>:ex`                 |
| `srs[<idScheda>]`                                           | lo **stato di ripasso** del lemma nella competenza **riconoscimento** | `hanzisrs:srs:<idScheda>`               |
| ogni voce di `log`                                          | una **risposta** nello storico (`reviews`)                            | `hanzisrs:log:<idScheda>:<t>:<k>[:<n>]` |

Esempio inventato. Nel backup ci sono:

- la voce `{ id: "d1", zh: "书", py: "shū", it: "libro", cat: "Vocaboli" }`;
- la scheda `{ id: "c1", dictId: "d1", cats: ["Scuola"], tags: ["base"], exIt: "Leggo un libro.", exPy: "我看书。", src: "Lezione 1" }`;
- lo stato `srs.c1 = { D: 5.2, S: 12.5, reps: 3, … }`.

Nell'app diventano:

- il lemma 书 _shū_ «libro», categoria «Scuola», tag `base`, nota «Fonte: Lezione 1», `legacyId: hanzisrs:dict:d1`;
- la frase 我看书。 «Leggo un libro.» collegata a 书;
- lo stato di riconoscimento di 书 con stabilità 12,5 giorni e difficoltà 5,2.

La voce `{ id: "f1", zh: "我喝水。", cat: "Frasi" }` diventa una frase d'esempio collegata ai lemmi 喝 e 水.

Perché le Frasi sono frasi d'esempio e non lemmi:

- la specifica dice che le frasi sono entità proprie, collegate a più lemmi;
- la validazione del lemma accetta solo caratteri cinesi, senza punteggiatura.

Conseguenza: lo stato di ripasso di una scheda di frase non si importa, perché le frasi non hanno ripasso. Viene segnalato.

### Campi del lemma

- **Caratteri**: `zh` della voce, altrimenti della scheda, ripuliti come nell'inserimento manuale. Se non sono solo caratteri cinesi la voce viene scartata e segnalata.
- **Pinyin**: `py` della voce, altrimenti della scheda.
  - Accetta diacritici e numeri; viene salvato nelle tre forme della fase 1.
  - Se manca o non è riconosciuto, il lemma viene importato comunque **incompleto**. Il pinyin originale non valido resta nelle note.
- **Significato**: `it` della voce, altrimenti della scheda, come un solo significato. Non si divide su separatori che non conosciamo. Se manca, il lemma è **incompleto**.
- **Incompleti**: hanno il tag `da-completare`, così si filtrano in Archivio, e sono elencati nell'anteprima.
- **Livello HSK** (modello HSK 3.0, regole complete in `docs/modello-hsk.md`): l'app usa solo l'HSK 3.0, a nove livelli. Dalle `cats` della scheda:
  - **«HSK 3.0/n»** con n da 1 a 9 → `hskLevel = n` con `hskLevelSource = backup`. Il confronto ignora maiuscole e spazi (`hsk 3.0 / 4` vale). La voce non diventa una categoria.
  - **«HSK1»…«HSK6»** sono livelli dell'HSK 2.0: diventano il tag **`hsk2.0-n`**, senza livello. Non diventano categorie. Se la scheda ha anche un «HSK 3.0/n», il lemma ha il livello 3.0 e tiene il tag 2.0.
  - **Nessuna categoria HSK** → il lemma resta senza livello: è una lacuna da completare in seguito (non la riempie l'import).
  - **Fuori scala** (per esempio «HSK 3.0/0» o «HSK 3.0/10») → nessun livello; la voce resta una categoria com'era ed è segnalata come «Categorie HSK 3.0 fuori scala». «HSK7» non è un livello in nessuna delle due scale e resta una categoria qualsiasi.
  - **Due livelli 3.0 diversi** nella stessa scheda → nessun livello, caso segnalato come «Schede con due livelli HSK 3.0 diversi».
  - Se la voce del dizionario ha più schede, il livello viene dalla prima scheda, come per la categoria. Un lemma già presente nell'archivio non cambia.
  - L'anteprima conta i tre casi: **livello 3.0 assegnato**, **solo tag 2.0**, **senza livello**.
- **Categoria e tag**: un lemma ha una sola categoria. Dalle `cats` si tolgono le voci HSK riconosciute; il primo elemento rimasto diventa la categoria (creata se manca), gli altri diventano tag, scritti in minuscolo come nella nuova app.
  - Esempio inventato: `cats: ["HSK 3.0/3", "Natura"]` → livello 3 (fonte backup), categoria «Natura»; `cats: ["HSK2", "Cibo"]` → nessun livello, tag `hsk2.0-2`, categoria «Cibo»; `cats: ["Cibo"]` → senza livello.
  - Nella fixture sintetica: 3 lemmi con livello 3.0, 1 con solo il tag 2.0, 12 senza livello.
- **Note**: «Fonte: `src`» della scheda e «Testo: `tit`» della voce.
- **Data di creazione**: `added` della scheda o `ts` della voce, se sono millisecondi plausibili; altrimenti il momento dell'import.
- **Parte del discorso, significati in inglese**: vuoti, perché il backup non li contiene.

### Deduplica

L'ordine è quello della specifica e dell'import CSV:

1. **legacyId**: un elemento già importato non si importa di nuovo. Vale per lemmi, frasi, stati e risposte, quindi una seconda importazione dello stesso file non aggiunge nulla.
2. **caratteri + pinyin numerico** (solo lemmi): se l'archivio ha già lo stesso lemma, anche creato a mano, non se ne crea un altro. Frasi, stato e storico vengono collegati a quello esistente.
3. **Nello stesso file**: due voci con la stessa forma diventano un solo lemma e i tag si uniscono. Più schede sulla stessa voce: lo stato si prende dalla prima, le altre sono segnalate.

Un lemma che ha già uno stato nella stessa competenza, nato nella nuova app, lo **tiene**: lo stato importato non lo sovrascrive e il conflitto viene segnalato.

Il `legacyId` resta anche dopo la modifica del lemma e dopo i ripassi fatti nella nuova app.

### Competenza (regola fissa)

**Tutti gli stati e tutti i ripassi della vecchia app vanno alla competenza «riconoscimento».** La regola è fissa: non si deduce più da `set.faces` e non si sceglie nell'anteprima. Le altre competenze (recupero, ascolto, pinyin, frase con lacuna) restano disponibili nella nuova app e partono come nuove, come per ogni lemma.

Conseguenze:

- l'anteprima mostra sempre stati e ripassi, se il file li contiene;
- `set.faces` non influisce più sull'import: resta nei non migrati;
- il riepilogo ricorda la regola nella sezione «Cosa verrà importato».

### Conversione dei campi SRS (verso ts-fsrs)

| Vecchia app               | Nuova app                      | Regola; se non è rispettata la competenza resta nuova e viene segnalata                                                         |
| ------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `D`                       | `difficulty`                   | numero in [1, 10] (scala di FSRS)                                                                                               |
| `S`                       | `stability`                    | numero maggiore di 0 (giorni, al massimo 100 anni)                                                                              |
| `due` (ms)                | `due`                          | millisecondi tra il 2000 e il 2100                                                                                              |
| `last` (ms)               | `lastReview`                   | come sopra, e non dopo `due`                                                                                                    |
| `reps`                    | `reps`                         | intero ≥ 0; `0` vuol dire mai ripassata, quindi nessuno stato                                                                   |
| `lapses`                  | `lapses`                       | intero ≥ 0                                                                                                                      |
| `first` (ms)              | `createdAt`                    | data della prima risposta, che conta per il limite dei nuovi lemmi; se manca si usa `last`                                      |
| —                         | `state`                        | sempre `2` (Review): la vecchia app non salva la fase                                                                           |
| —                         | `scheduledDays`                | giorni tra `last` e `due`, arrotondati                                                                                          |
| —                         | `elapsedDays`, `learningSteps` | `0`: non sono nel backup e ts-fsrs li ricalcola dal ripasso successivo                                                          |
| —                         | `paramsVersion`                | `hanzi-srs-legacy-1`: S e D sono stati calcolati dalla vecchia app; il primo ripasso nella nuova app scrive la versione attuale |
| `lg`, `u`, `cons`, `eerr` | —                              | senza equivalente; restano nei dati grezzi dell'evento di import                                                                |

I numeri scritti come stringhe sono accettati. I secondi al posto dei millisecondi non lo sono: sarebbe un'interpretazione.

### Storico (`log`)

Ogni voce diventa una riga di `reviews`, senza sessione e senza `previousState`, nella competenza riconoscimento:

| Vecchia app         | Nuova app    | Regola                                                                                     |
| ------------------- | ------------ | ------------------------------------------------------------------------------------------ |
| `t`                 | `answeredAt` | millisecondi; se non sono validi la risposta viene scartata e segnalata                    |
| `g`                 | `rating`     | vedi la tabella dei voti qui sotto                                                         |
| `ms`                | `responseMs` | intero ≥ 0, altrimenti 0                                                                   |
| `k`, `g`, `ok`, `n` | `legacy`     | salvati **come sono**, senza interpretazione (il voto originale resta anche se convertito) |

**Voti (regola fissa):**

| Voto nel file                            | Diventa                   | Nel riepilogo                            |
| ---------------------------------------- | ------------------------- | ---------------------------------------- |
| `0`                                      | `1` (Ancora)              | conteggiato come «voto 0 → 1»            |
| `1`, `2`, `3`, `4`                       | invariato                 | —                                        |
| `5`                                      | `4` (Facile)              | conteggiato come «voto 5 → 4»            |
| vuoto (assente, `null`, testo vuoto)     | escluso, nessuna risposta | segnalato come «Risposte senza voto»     |
| altro (per esempio `6`, `2.5`, `"good"`) | escluso, nessuna risposta | segnalato come «voto non interpretabile» |

- **Tipi `k` sconosciuti** (per esempio `e`, `i`, `t`, `c`): la risposta viene **importata**, con il valore originale in `legacy.k`, senza interpretarlo. Nel riepilogo compaiono il numero totale di risposte con tipo sconosciuto e il numero di casi per ogni tipo. Il solo valore riconosciuto è `s`.
- **Esito `ok`**: se contraddice il voto convertito (fallita = solo «Di nuovo»), vale il voto e la risposta è segnalata.
- **Altre risposte scartate e segnalate**: quelle di schede che non esistono e quelle di schede di frasi.
- **Annullamento**: le risposte importate non si possono annullare, perché l'annullamento riguarda solo la sessione in corso. Non entrano negli errori recenti della coda, che guarda solo le ultime 24 ore. Contano invece nelle Statistiche.

### Chiavi `d_` di `srs`

Non corrispondono a una scheda. Non vengono importate e sono elencate nel riepilogo. Se il resto della chiave è l'id di una voce del dizionario, il riepilogo lo indica (`dict:<id>`).

### Impostazioni (`set`)

- **`ret` e `rate`**: salvate in `settings` sotto `import.hanziSrs.settings`, ma **non applicate**. La nuova app usa la ritenzione di default di ts-fsrs, uguale per tutte le competenze (fase 2), e una velocità di sintesi vocale fissa. Applicarle cambierebbe la logica del ripasso.
- **Tema**: un tema con equivalente (`theme`: light/dark/system, o `dark: true/false`) viene applicato.
- **Il resto** (`faces`, `keys`, `sel`, …) è elencato come «non migrato». `faces` non influisce più sulla competenza, che è fissa.

### Non migrati (decisione dell'utente)

- `notes`, `writes`, `prompts`, `sents`, `del`: contati nel riepilogo, non importati.
- Testi lunghi (`dict` con `cat: "Testi"`): contati, non importati. Sono rinviati a una fase successiva.

## Tracciabilità

Nella stessa transazione dell'import si scrivono questi eventi immutabili:

- un evento `import` per ogni lemma, frase e stato di ripasso; quello dello stato contiene anche i valori originali;
- un evento riepilogativo con conteggi (compresi voti convertiti e risposte con tipo sconosciuto), competenza fissa, valori di `k` e `g`, elementi non migrati e gli id delle risposte create.

L'anteprima permette di scaricare il riepilogo completo in JSON. Resta sul dispositivo.

## Casi non gestiti o da verificare con il file reale

1. **Scala dei voti**: la conversione fissa (0 → 1, 5 → 4) è una decisione dell'utente. Se il file reale usa altre scale, i conteggi «voto 0 → 1» e «voto 5 → 4» nell'anteprima lo mostrano; in quel caso va rivista la regola prima di confermare.
2. **Tipi di ripasso sconosciuti**: restano nel campo `legacy.k` senza interpretazione. Il loro significato va chiarito con l'autore della vecchia app prima di dar loro un valore nella nuova.
3. **Livelli HSK non attesi**: solo «HSK 3.0/1»…«HSK 3.0/9» diventano un livello e solo «HSK1»…«HSK6» un tag 2.0. Altre forme restano categorie: se il tuo backup scrive i livelli in un altro modo, va aggiunto alla regola prima di confermare. L'anteprima mostra i tre conteggi (livello 3.0, solo tag 2.0, senza livello).
4. **Stato già presente nella nuova app**: se la competenza riconoscimento di quel lemma ha già uno stato creato nella nuova app, lo stato importato non lo sovrascrive e il conflitto è segnalato.
5. **`exPy` senza caratteri**: il backup ha solo `exIt` ed `exPy`. Se `exPy` contiene caratteri cinesi è la frase; altrimenti la frase viene salvata con il solo pinyin e segnalata.
6. **`it` con più significati in una stringa**: resta un solo significato, che si può dividere a mano dalla scheda.
7. **Più schede sulla stessa voce**: si importa solo lo stato della prima. Lo storico di tutte le schede finisce sullo stesso lemma.
8. **Fase FSRS**: gli stati importati sono sempre in fase Review, anche se la vecchia app era a metà di un riapprendimento. Il primo ripasso nella nuova app li ricalcola da S e D.
9. **Testi lunghi, note, scritture, prompt, frasi della vecchia app, elementi cancellati**: fuori da questa fase.
