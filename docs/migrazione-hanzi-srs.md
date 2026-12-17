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
- backup di Hanzi Studio, da ripristinare invece da Impostazioni.

Gli elementi illeggibili (non oggetti o senza `id`) si saltano e si contano nel riepilogo.

## Mappatura

### Rapporto tra `dict` e `cards`

Il dizionario (`dict`) è l'elenco delle voci. Le schede (`cards`) sono le voci messe in ripasso e puntano alla voce con `dictId`.

Lo stato di ripasso (`srs`) e lo storico (`log`) sono legati alla **scheda** (chiave e campo `id`), non alla voce.

Il lemma è l'unità centrale della nuova app, quindi:

| Origine                                                     | Diventa                                                   | legacyId                                |
| ----------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------- |
| voce `dict` con `cat: "Vocaboli"` (o categoria sconosciuta) | un **lemma**, arricchito dalla sua scheda                 | `hanzisrs:dict:<id>`                    |
| scheda senza `dictId`, o con un `dictId` che non esiste     | un **lemma** con i dati della scheda                      | `hanzisrs:card:<id>`                    |
| voce `dict` con `cat: "Frasi"`                              | una **frase d'esempio**, collegata ai lemmi che contiene  | `hanzisrs:dict:<id>`                    |
| voce `dict` con `cat: "Testi"`                              | niente: contata nel riepilogo (rinviata)                  | —                                       |
| `exIt` / `exPy` di una scheda                               | una **frase d'esempio** del lemma della scheda            | `hanzisrs:card:<id>:ex`                 |
| `srs[<idScheda>]`                                           | lo **stato di ripasso** del lemma nella competenza scelta | `hanzisrs:srs:<idScheda>`               |
| ogni voce di `log`                                          | una **risposta** nello storico (`reviews`)                | `hanzisrs:log:<idScheda>:<t>:<k>[:<n>]` |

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
- **Categoria e tag**: un lemma ha una sola categoria, quindi il primo elemento di `cats` diventa la categoria (creata se manca). Gli altri elementi di `cats` e i `tags` diventano tag, scritti in minuscolo come nella nuova app.
- **Note**: «Fonte: `src`» della scheda e «Testo: `tit`» della voce.
- **Data di creazione**: `added` della scheda o `ts` della voce, se sono millisecondi plausibili; altrimenti il momento dell'import.
- **Livello HSK, parte del discorso, significati in inglese**: vuoti, perché il backup non li contiene.

### Deduplica

L'ordine è quello della specifica e dell'import CSV:

1. **legacyId**: un elemento già importato non si importa di nuovo. Vale per lemmi, frasi, stati e risposte, quindi una seconda importazione dello stesso file non aggiunge nulla.
2. **caratteri + pinyin numerico** (solo lemmi): se l'archivio ha già lo stesso lemma, anche creato a mano, non se ne crea un altro. Frasi, stato e storico vengono collegati a quello esistente.
3. **Nello stesso file**: due voci con la stessa forma diventano un solo lemma e i tag si uniscono. Più schede sulla stessa voce: lo stato si prende dalla prima, le altre sono segnalate.

Un lemma che ha già uno stato nella stessa competenza, nato nella nuova app, lo **tiene**: lo stato importato non lo sovrascrive e il conflitto viene segnalato.

Il `legacyId` resta anche dopo la modifica del lemma e dopo i ripassi fatti nella nuova app.

### Competenza

La vecchia app ha un solo stato per scheda, quindi una sola competenza. Viene dedotta da `set.faces`:

- domanda con i caratteri (con o senza pinyin) → **riconoscimento**;
- domanda con il significato → **recupero**;
- più direzioni, lati sconosciuti o `faces` assente → **nessuna deduzione**.

Il campo `k` del log non serve alla deduzione: nei dati visti vale solo `s` e non indica un lato.

Nell'anteprima si può confermare o cambiare la competenza, oppure scegliere di non importare stato e storico. Senza competenza si importano solo lemmi e frasi. Le altre competenze del lemma partono nuove, come per ogni lemma.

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

Ogni voce diventa una riga di `reviews`, senza sessione e senza `previousState`:

| Vecchia app         | Nuova app    | Regola                                                                        |
| ------------------- | ------------ | ----------------------------------------------------------------------------- |
| `t`                 | `answeredAt` | millisecondi; se non sono validi la risposta viene scartata e segnalata       |
| `g`                 | `rating`     | solo 1, 2, 3, 4; altri valori (per esempio 0) scartano la risposta, segnalata |
| `ms`                | `responseMs` | intero ≥ 0, altrimenti 0                                                      |
| `k`, `g`, `ok`, `n` | `legacy`     | salvati **come sono**, senza interpretazione                                  |

- **Tipi `k`**: il solo valore riconosciuto è `s`. Ogni altro valore viene contato, mostrato nell'anteprima e salvato com'è in `legacy.k`.
- **Esito `ok`**: se contraddice il voto (fallita = solo «Di nuovo»), vale il voto e la risposta è segnalata.
- **Altre risposte scartate e segnalate**: quelle di schede che non esistono e quelle di schede di frasi.
- **Annullamento**: le risposte importate non si possono annullare, perché l'annullamento riguarda solo la sessione in corso. Non entrano negli errori recenti della coda, che guarda solo le ultime 24 ore. Contano invece nelle Statistiche.

### Chiavi `d_` di `srs`

Non corrispondono a una scheda. Non vengono importate e sono elencate nel riepilogo. Se il resto della chiave è l'id di una voce del dizionario, il riepilogo lo indica (`dict:<id>`).

### Impostazioni (`set`)

- **`ret` e `rate`**: salvate in `settings` sotto `import.hanziSrs.settings`, ma **non applicate**. La nuova app usa la ritenzione di default di ts-fsrs, uguale per tutte le competenze (fase 2), e una velocità di sintesi vocale fissa. Applicarle cambierebbe la logica del ripasso.
- **Tema**: un tema con equivalente (`theme`: light/dark/system, o `dark: true/false`) viene applicato.
- **Il resto** (`faces`, `keys`, `sel`, …) è elencato come «non migrato». `faces` serve solo a dedurre la competenza.

### Non migrati (decisione dell'utente)

- `notes`, `writes`, `prompts`, `sents`, `del`: contati nel riepilogo, non importati.
- Testi lunghi (`dict` con `cat: "Testi"`): contati, non importati. Sono rinviati a una fase successiva.

## Tracciabilità

Nella stessa transazione dell'import si scrivono questi eventi immutabili:

- un evento `import` per ogni lemma, frase e stato di ripasso; quello dello stato contiene anche i valori originali;
- un evento riepilogativo con conteggi, competenza, valori di `k` e `g`, elementi non migrati e gli id delle risposte create.

L'anteprima permette di scaricare il riepilogo completo in JSON. Resta sul dispositivo.

## Casi non gestiti o da verificare con il file reale

1. **Formato di `faces`**: la deduzione riconosce una stringa, un array (il primo elemento è la domanda), un oggetto con `front`/`f`/`q`/`question`, o un array di direzioni. Se il file reale usa un'altra forma, l'anteprima dice «non univoca» e la scelta è manuale.
2. **Significato di `k`**: solo `s` è riconosciuto. Se compaiono altri valori, l'anteprima li elenca: vanno chiariti prima di dar loro un significato.
3. **Scala dei voti `g`**: si assume 1–4 come FSRS. Se il file usa 0–3, gli 0 vengono scartati e gli altri voti sarebbero spostati di uno. L'anteprima mostra la distribuzione dei voti: se compaiono degli 0, non confermare e segnalarlo.
4. **`exPy` senza caratteri**: il backup ha solo `exIt` ed `exPy`. Se `exPy` contiene caratteri cinesi è la frase; altrimenti la frase viene salvata con il solo pinyin e segnalata.
5. **`it` con più significati in una stringa**: resta un solo significato, che si può dividere a mano dalla scheda.
6. **Più schede sulla stessa voce**: si importa solo lo stato della prima. Lo storico di tutte le schede finisce sullo stesso lemma.
7. **Fase FSRS**: gli stati importati sono sempre in fase Review, anche se la vecchia app era a metà di un riapprendimento. Il primo ripasso nella nuova app li ricalcola da S e D.
8. **Testi lunghi, note, scritture, prompt, frasi della vecchia app, elementi cancellati**: fuori da questa fase.
