<!-- Guida all'uso del progetto, scritta per chi non è uno sviluppatore esperto. -->

# Hanzi Studio

App per studiare il cinese mandarino. Funziona nel browser, si può installare come una vera app (PWA) e, dopo la prima apertura, funziona anche senza internet.

La specifica completa del progetto è in [docs/specifica.md](docs/specifica.md).

## Cosa fa l'app in questa fase (fase 1)

L'area **Archivio** è il tuo archivio personale di parole cinesi (lemmi), utilizzabile ogni giorno:

- crei, modifichi e archivi i lemmi (caratteri, pinyin, significati, livello HSK, categoria, tag, note);
- cerchi per caratteri, pinyin (con o senza toni) o significato, con filtri e ordinamenti;
- ogni lemma ha una scheda con frasi d'esempio, audio (sintesi vocale o registrazione tua) e la cronologia delle modifiche;
- esporti e importi l'archivio in CSV (anche con Excel) e in JSON;
- se lo configuri, fai il backup su Supabase.

Oggi, Allenamento, Immersione e Statistiche sono ancora segnaposto. I dati restano **sul dispositivo** (nel browser): nessun server è necessario per studiare.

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

## Come esportare (e importare)

1. Apri **Archivio** → **Importa / esporta**.
2. **Esporta CSV** scarica un file che si apre con Excel o Fogli Google. **Esporta JSON completo** contiene anche frasi, audio e cronologia: è la copia più completa.
3. Per importare scegli un file CSV: prima vedi un'**anteprima** (nuovi, aggiornati, scartati e perché), poi confermi. Alla fine puoi scaricare il **report** con l'esito di ogni riga.
   - Colonne obbligatorie: `simplified`, `pinyin`, `meanings_it`. Più valori in una cella si separano con `|`.
   - Reimportare un tuo export **non crea duplicati**: ogni lemma ha un identificativo stabile (colonna `id`). Senza `id`, l'app riconosce i lemmi uguali da caratteri e pinyin.

Ogni 7 giorni senza export compare un promemoria: "Scarica un backup del tuo archivio".

## Backup remoto (Supabase)

Il backup remoto è **facoltativo**. Copia l'archivio dal dispositivo a un tuo progetto Supabase (gratuito) e permette di ripristinarlo. È a senso unico: non sincronizza più dispositivi.

### Configurazione (una volta sola)

1. Crea un progetto su <https://supabase.com>.
2. Nel progetto apri **SQL Editor**, incolla il contenuto del file `supabase/migrations/0001_backups.sql` ed eseguilo: crea la tabella `backups`, protetta in modo che ognuno veda solo i propri backup.
3. In **Authentication → URL Configuration** aggiungi tra i _Redirect URLs_:
   - `http://localhost:5173/impostazioni` (per provare in locale);
   - `https://TUO-UTENTE.github.io/hanzi-studio/impostazioni` (per il sito pubblicato).
4. In **Project Settings → API** copia _Project URL_ e la chiave **anon public**. **Non usare mai la chiave `service_role`.**
5. **In locale**: nella cartella del progetto copia il file `.env.example` in un nuovo file `.env.local` e scrivi i due valori dopo `VITE_SUPABASE_URL=` e `VITE_SUPABASE_ANON_KEY=`. Il file `.env.local` non viene mai caricato su GitHub. Riavvia `npm run dev`.
6. **Per il sito pubblicato**: su GitHub apri il repository → _Settings_ → _Secrets and variables_ → _Actions_ → _New repository secret_, e crea due secret con i nomi `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Al deploy successivo il backup sarà attivo.

### Uso

1. Apri **Impostazioni** → **Backup remoto**, scrivi la tua email e premi **Invia il link di accesso**.
2. Apri il link ricevuto **dallo stesso dispositivo**: sei dentro.
3. Da quel momento, dopo ogni modifica il backup parte da solo entro 30 secondi. Puoi anche premere **Esegui backup ora**. Si conservano gli ultimi 30 backup.
4. Senza rete il backup resta in coda (anche se chiudi l'app) e parte appena torna la connessione.
5. Per ripristinare, scegli un backup dall'elenco e premi **Ripristina da questo backup**. Prima di sostituire l'archivio l'app scarica una copia di sicurezza in JSON.

Nota: gli audio personali non vengono inviati al backup remoto (solo i loro dati descrittivi). Per conservarli usa **Esporta JSON completo**.

### Se vedi "Backup remoto non attivo"

Vuol dire che le due variabili `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` non sono state impostate. **L'app funziona lo stesso**: i dati restano sul dispositivo. Per attivare il backup segui la configurazione qui sopra. Nel frattempo scarica spesso un **export JSON** da Archivio → Importa / esporta e conservalo in un posto sicuro.

### Memoria persistente

In **Impostazioni → Memoria del dispositivo** vedi se il browser garantisce di non cancellare i dati ("Memoria persistente attiva") oppure no ("Non garantita dal browser"), e quanto spazio usi. Se non è garantita, installare l'app nella schermata Home e fare export frequenti riduce il rischio.

## Test

- `npm run test` — test unitari (pinyin, CSV, ricerca, repository, migrazioni, backup, prestazioni).
- `npm run test:e2e` — test end-to-end nel browser (creazione e ricerca, export, import). La prima volta può servire `npx playwright install chromium`.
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
- `src/core/` — logica pura: pinyin, CSV, ricerca, validazione
- `src/data/` — accesso ai dati: IndexedDB con Dexie e backup su Supabase
- `supabase/migrations/` — SQL della tabella dei backup
- `e2e/` — test end-to-end
- `src/i18n/` — traduzioni italiano e inglese
- `src/styles/` — colori, spaziature, font
- `public/` — icone e font, copiati così come sono nell'app
