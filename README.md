<!-- Guida all'uso del progetto, scritta per chi non è uno sviluppatore esperto. -->

# Hanzi Studio

App per studiare il cinese mandarino. Funziona nel browser, si può installare come una vera app (PWA) e, dopo la prima apertura, funziona anche senza internet.

La specifica completa del progetto è in [docs/specifica.md](docs/specifica.md).

## Cosa fa l'app (fasi 1 e 2)

L'area **Archivio** è il tuo archivio personale di parole cinesi (lemmi), utilizzabile ogni giorno:

- crei, modifichi e archivi i lemmi (caratteri, pinyin, significati, livello HSK, categoria, tag, note);
- cerchi per caratteri, pinyin (con o senza toni) o significato, con filtri e ordinamenti;
- ogni lemma ha una scheda con frasi d'esempio, audio (sintesi vocale o registrazione tua) e la cronologia delle modifiche;
- esporti e importi l'archivio in CSV (anche con Excel) e in JSON;
- se lo configuri, fai il backup su Supabase;
- ogni parola ha il livello **HSK 3.0** dalla lista ufficiale (o «fuori lista»); la **griglia HSK** mostra cosa hai già e cosa manca, e le **Bozze** raccolgono le parole da completare (anche con l'aiuto di un'AI: copi un prompt, incolli la risposta e controlli l'anteprima);
- **ripassi** i lemmi ogni giorno, in cinque modalità, con un piano nella schermata **Oggi** (vedi «Come funziona il ripasso»).

L'area **Statistiche** mostra padronanza, andamento, retention e quality dei ripassi e carico previsto; l'area **Immersione** raccoglie i tuoi testi e il lettore. I dati restano **sul dispositivo** (nel browser): nessun server è necessario per studiare.

## Cosa serve prima di iniziare

Serve **Node.js** (versione 20 o più recente, consigliata la 22). Si scarica da <https://nodejs.org> (versione "LTS"). Per controllare che sia installato, apri un terminale e scrivi `node -v`: deve comparire un numero di versione.

## Come installare

Nel terminale, entra nella cartella del progetto e scrivi:

```bash
npm install
```

Scarica le librerie necessarie. Serve farlo una volta sola (e di nuovo se cambiano le dipendenze).

## Come avviare in locale

```bash
npm run dev
```

Poi apri nel browser l'indirizzo che compare nel terminale, di solito **http://localhost:5173/**. Per fermare l'app premi `Ctrl + C` nel terminale.

## Come generare la build

```bash
npm run build
```

Crea la cartella `dist` con l'app pronta per la pubblicazione. Per provarla in locale come se fosse online, usa `npm run preview` e apri l'indirizzo mostrato.

Altri comandi utili: `npm run lint` (controllo del codice), `npm run typecheck` (controllo dei tipi), `npm run test` (test automatici), `npm run test:e2e` (test nel browser), `npm run format` (formattazione).

## Come creare un lemma

1. Apri **Archivio** e premi **Nuovo lemma**.
2. Compila i campi obbligatori (con l'asterisco):
   - **Caratteri semplificati**: solo caratteri cinesi; puoi anche incollarli da un'altra app.
   - **Pinyin**: con i segni dei toni (`yǐngxiǎng`) oppure con i numeri (`ying3xiang3`). Per la ü scrivi `v` o `u:` (`lv4` diventa `lǜ`). Il tono neutro è `5` o nessun segno.
   - **Significati in italiano**: uno per riga.
3. Gli altri campi sono facoltativi. I tag si separano con una virgola.
4. Premi **Salva**. Se esiste già un lemma con gli stessi caratteri e lo stesso pinyin, l'app te lo segnala e ti chiede se vuoi salvarlo comunque.
5. Nella scheda del lemma puoi aggiungere frasi d'esempio e audio, e premere **Ascolta**.

Il pulsante **Pinyin** in alto mostra o nasconde il pinyin in tutta l'app. La dimensione del testo si cambia in Impostazioni.

**Archiviare non cancella**: il lemma sparisce dalla lista ma resta (filtro "Archiviati"). L'eliminazione definitiva dei lemmi archiviati si fa solo da **Impostazioni**, con doppia conferma.

## Come funziona il ripasso

**Oggi** è la schermata iniziale. Mostra il piano del giorno: quanti ripassi sono in scadenza (per modalità), quanti lemmi nuovi puoi introdurre, il tempo stimato e, in una riga, perché la sessione contiene quello che contiene. Il pulsante **Inizia ripasso** apre la sessione. Se l'archivio è vuoto, ti invita a inserire il primo lemma.

**Le cinque modalità.** Ogni lemma ha uno stato di memoria _separato_ per ogni modalità: puoi essere solido nel riconoscimento e fragile nell'ascolto.

| Modalità         | Che cosa fai                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Riconoscimento   | Vedi i caratteri, pensi al significato, rivela e valuta.                                                              |
| Recupero         | Vedi il significato e scegli i caratteri tra 4 opzioni (oppure rivela e valuta).                                      |
| Ascolto          | Senti la parola dall'audio che hai importato tu, poi la scegli tra 4 opzioni o la scrivi. Solo per i lemmi con audio. |
| Pinyin           | Vedi i caratteri e scegli il pinyin con i toni tra 4 opzioni.                                                         |
| Frase con lacuna | Una frase d'esempio con la parola tolta: scegli la parola. Solo per i lemmi con una frase che contiene la parola.     |

Le opzioni sbagliate sono altri lemmi dell'archivio dello stesso livello HSK o della stessa categoria, non parole a caso. Il **pinyin resta nascosto** durante la domanda e compare dopo la risposta; il pulsante **Pinyin** in alto lo nasconde sempre.

**I quattro voti.** Dopo ogni risposta dici com'è andata, e il programma decide quando ripresentarti la parola (algoritmo FSRS):

- **Di nuovo** (1): non la ricordavi. Tornerà presto.
- **Difficile** (2): l'hai ricordata con fatica.
- **Bene** (3): l'hai ricordata come previsto.
- **Facile** (4): nessuno sforzo; il prossimo ripasso sarà molto più lontano.

Nelle modalità a scelta, una scelta sbagliata vale **Di nuovo** e viene registrata subito: l'app ti mostra la risposta giusta e che cosa avevi scelto.

**Annullare.** Se tocchi per sbaglio, **Annulla ultima risposta** (o Ctrl+Z / Cmd+Z) rimette lo stato com'era e cancella quella risposta. Si può ripetere per tornare indietro di più risposte. Funziona anche subito dopo l'ultima carta.

**Girare la carta e votare in fretta.** Un tocco sulla carta la gira (non c'è un pulsante «Mostra»). Poi si vota in uno di questi modi, con lo stesso risultato:

- **Swipe in diagonale** (acceso di default): in basso a sinistra = Di nuovo, in alto a sinistra = Difficile, in basso a destra = Bene, in alto a destra = Facile. Direzioni e sensibilità si cambiano in Impostazioni → Ripasso.
- **Pulsanti** sotto la carta.
- **Tastiera**: Spazio o Invio girano la carta, 1–4 scelgono un'opzione o danno il voto, Backspace o Z annullano l'ultimo voto (anche Ctrl+Z / Cmd+Z).

La carta successiva compare subito dopo il voto; il salvataggio sul dispositivo avviene in sottofondo e, se fallisce, l'app avvisa e riprova. Vale anche per il ripasso infinito.

**Cosa contiene la sessione.** In quest'ordine: ripassi scaduti, errori recenti non ancora corretti (ultime 24 ore), stati fragili e modalità poco esercitate, nuovi lemmi (fino al limite giornaliero; si parte dalla categoria scelta o dai livelli HSK più bassi). Mai lo stesso lemma due volte di seguito, modalità alternate, nessuna modalità oltre il 40%. Le altre modalità di un lemma appena introdotto compaiono dal giorno dopo. La durata massima e il tempo di risposta medio limitano il numero di carte. Puoi **Saltare** una carta (torna in fondo) o **Terminare** quando vuoi; a fine sessione vedi solo conteggi, mai un punteggio.

**Allenamento** apre la stessa sessione scegliendo le modalità da esercitare (anche una sola); le risposte contano per lo stato di quella modalità.

**Impostazioni → Ripasso**: nuovi lemmi al giorno (1–50), durata della sessione (5–60 minuti; predefinita 15 sul telefono e 30 altrove), modalità attive (scrittura a mano, scrittura con la tastiera e dettato compaiono solo se attivi), swipe (acceso, sensibilità e voto di ogni direzione), e **Reimposta lo stato di ripasso** (doppia conferma: azzera stati e storico delle risposte, non l'archivio).

## Come esportare (e importare)

1. Apri **Archivio** → **Importa / esporta**.
2. **Esporta CSV** scarica un file che si apre con Excel o Fogli Google. **Esporta JSON** contiene tutto l'archivio: parole, frasi, testi, ripassi, cronologia e preferenze. Degli audio contiene **solo i dati descrittivi** (nome, fonte, licenza), non i file. **Esporta JSON con gli audio** aggiunge anche i file: la dimensione è scritta sotto i pulsanti.
3. Per importare scegli un file CSV: prima vedi un'**anteprima** (nuovi, aggiornati, scartati e perché), poi confermi. Alla fine puoi scaricare il **report** con l'esito di ogni riga.
   - Colonne obbligatorie: `simplified`, `pinyin`, `meanings_it`. Più valori in una cella si separano con `|`.
   - Reimportare un tuo export **non crea duplicati**: ogni lemma ha un identificativo stabile (colonna `id`). Senza `id`, l'app riconosce i lemmi uguali da caratteri e pinyin.
4. **Ripristina da un file JSON** sostituisce l'archivio con quello del file. Il file viene controllato (versione, conteggi, codice di controllo) e vedi un'anteprima; niente cambia finché non confermi. Un file danneggiato o fatto da una versione più recente dell'app viene rifiutato senza toccare nulla.
5. **Copie di sicurezza**: prima di ogni ripristino e di ogni import da Hanzi SRS l'app salva una copia dell'archivio, audio compresi. Da qui puoi ripristinarla, scaricarla o eliminarla. Le copie occupano spazio sul dispositivo e non si cancellano da sole.

Ogni 7 giorni senza export compare un promemoria: "Scarica un backup del tuo archivio".

## Resoconto per il tutor

In **Archivio → Importa / esporta → Resoconto per il tutor** scegli il giorno e premi **Scarica il resoconto** (un file `hanzi-studio-report-AAAA-MM-GG.md`) o **Copia resoconto**. Contiene solo conteggi, impostazioni di studio e parole con i loro esiti: niente note, testi, audio o account. Definizioni e limiti in [docs/resoconto-tutor.md](docs/resoconto-tutor.md).

## Backup remoto (Supabase)

Il backup remoto è **facoltativo**. Copia l'archivio dal dispositivo a un tuo progetto Supabase (gratuito) e permette di ripristinarlo. È a senso unico. La sincronizzazione tra dispositivi è un'altra funzione: vedi [docs/sincronizzazione.md](docs/sincronizzazione.md).

### Configurazione (una volta sola)

1. Crea un progetto su <https://supabase.com>.
2. Nel progetto apri **SQL Editor**, incolla il contenuto del file `supabase/migrations/0001_backups.sql` ed eseguilo: crea la tabella `backups`, protetta in modo che ognuno veda solo i propri backup. Poi fai lo stesso con `supabase/migrations/0003_backups_device.sql`, che distingue i backup dei tuoi dispositivi: finché non lo esegui, i backup funzionano ma i più vecchi non vengono mai tolti.
3. In **Authentication → URL Configuration** aggiungi tra i _Redirect URLs_:
   - `http://localhost:5173/impostazioni` (per provare in locale);
   - `https://TUO-UTENTE.github.io/hanzi-studio/impostazioni` (per il sito pubblicato).
4. In **Project Settings → API** copia _Project URL_ e la chiave **anon public**. **Non usare mai la chiave `service_role`.**
5. **In locale**: nella cartella del progetto copia il file `.env.example` in un nuovo file `.env.local` e scrivi i due valori dopo `VITE_SUPABASE_URL=` e `VITE_SUPABASE_ANON_KEY=`. Il file `.env.local` non viene mai caricato su GitHub. Riavvia `npm run dev`.
6. **Per il sito pubblicato**: su GitHub apri il repository → _Settings_ → _Secrets and variables_ → _Actions_ → _New repository secret_, e crea due secret con i nomi `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Al deploy successivo il backup sarà attivo.

### Uso

1. Apri **Impostazioni** → **Backup remoto**, scrivi la tua email e premi **Invia il link di accesso**.
2. Apri il link ricevuto **dallo stesso dispositivo**: sei dentro.
3. Da quel momento, dopo ogni modifica il backup parte da solo entro 30 secondi. Puoi anche premere **Esegui backup ora**. Per ogni dispositivo si conservano gli ultimi 30 backup e l'ultimo di ognuno degli ultimi 30 giorni in cui ne ha fatto uno; un dispositivo non cancella mai i backup di un altro.
4. Senza rete il backup resta in coda (anche se chiudi l'app) e parte appena torna la connessione.
5. Per ripristinare, scegli un backup dall'elenco e premi **Ripristina da questo backup**. Prima di sostituire l'archivio l'app salva una copia di sicurezza, che trovi in Archivio → Importa / esporta, e la scarica in JSON.

Nota: gli audio personali non vengono inviati al backup remoto (solo i loro dati descrittivi). Per conservarli usa **Esporta JSON con gli audio**.

### Se vedi "Backup remoto non attivo"

Vuol dire che le due variabili `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` non sono state impostate. **L'app funziona lo stesso**: i dati restano sul dispositivo. Per attivare il backup segui la configurazione qui sopra. Nel frattempo scarica spesso un **export JSON** da Archivio → Importa / esporta e conservalo in un posto sicuro.

### Memoria persistente

In **Impostazioni → Memoria del dispositivo** vedi se il browser garantisce di non cancellare i dati ("Memoria persistente attiva") oppure no ("Non garantita dal browser"), e quanto spazio usi. Se non è garantita, installare l'app nella schermata Home e fare export frequenti riduce il rischio.

## Test

- `npm run test` — test unitari (pinyin, CSV, ricerca, repository, migrazioni, backup, SRS, coda di ripasso, esercizi, prestazioni).
- `npm run test:e2e` — test end-to-end nel browser (archivio, ripasso, prestazioni con 5.000 lemmi). Con `E2E_PREVIEW=1` provano la build di produzione. La prima volta può servire `npx playwright install chromium`.
- Le prove manuali da fare sul telefono sono in [docs/test-plan.md](docs/test-plan.md).

## Come verificare il deploy

Il sito si pubblica da solo su **GitHub Pages** ogni volta che il codice arriva sul ramo `main`.

**Una sola volta**, su GitHub: apri il repository → _Settings_ → _Pages_ → in _Build and deployment_ scegli come _Source_ **GitHub Actions**.

Poi:

1. Apri la scheda _Actions_ del repository e controlla che il flusso "Deploy" sia verde.
2. Apri il sito, all'indirizzo `https://TUO-UTENTE.github.io/hanzi-studio/` (sostituisci `TUO-UTENTE` con il nome utente GitHub). **Questo indirizzo è da verificare dopo il primo deploy**: l'indirizzo definitivo compare nel flusso "Deploy" e in _Settings → Pages_.
3. Controlla che le cinque aree si aprano e che in Impostazioni compaiano versione e commit.

## Provare l'app offline

1. Apri l'app e lasciala caricare.
2. Nel browser (Chrome: _F12_ → scheda _Network_ → "Offline") disattiva la rete.
3. Ricarica la pagina: l'app deve aprirsi e le cinque aree devono restare navigabili.

## Come funziona l'aggiornamento

Quando esce una nuova versione compare un avviso "Nuova versione disponibile, ricarica". L'app non si aggiorna mai da sola mentre la usi.

## Struttura delle cartelle

- `docs/` — la specifica del progetto
- `src/app/` — shell, router, tema, lingua
- `src/features/` — le schermate (una cartella per area)
- `src/core/` — logica pura: pinyin, CSV, ricerca, validazione, SRS, coda di ripasso, esercizi
- `src/data/` — accesso ai dati: IndexedDB con Dexie e backup su Supabase
- `supabase/migrations/` — SQL della tabella dei backup
- `e2e/` — test end-to-end
- `src/i18n/` — traduzioni italiano e inglese
- `src/styles/` — colori, spaziature, font
- `public/` — icone e font, copiati così come sono nell'app
